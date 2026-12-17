using System.Text;
using System.Text.Json;
using Jint;
using Microsoft.Data.Sqlite;

internal static class ProjectModel
{
    public const int MaxBytes = 64 * 1024 * 1024;
    private static readonly string Validator = LoadValidator();
    private static readonly SemaphoreSlim ValidationSlots = new(2);

    private static string LoadValidator()
    {
        using var source = typeof(ProjectModel).Assembly.GetManifestResourceStream("Atlas.Model")!;
        using var reader = new StreamReader(source);
        return "var module = { exports: {} };\n" + reader.ReadToEnd()
            + "\nfunction checkProject(json) { module.exports.validate(JSON.parse(json)); }";
    }

    public static async Task<(string Name, string Payload)> Validate(string json, CancellationToken cancellationToken)
    {
        if (Encoding.UTF8.GetByteCount(json) > MaxBytes)
            throw new AtlasError(413, "Размер модели превышает 64 МиБ.");

        await ValidationSlots.WaitAsync(cancellationToken);
        try
        {
            using var document = JsonDocument.Parse(json);
            var root = document.RootElement;
            var name = root.GetProperty("name").GetString()?.Trim();
            if (string.IsNullOrEmpty(name) || name.Length > 240)
                throw new AtlasError(400, "Укажите название проекта длиной до 240 символов.");

            var engine = new Engine(options => options.TimeoutInterval(TimeSpan.FromSeconds(8))
                .LimitMemory(512L * 1024 * 1024).LimitRecursion(160));
            engine.Execute(Validator);
            engine.Invoke("checkProject", json);
            return (name, json);
        }
        catch (Exception error) when (error is JsonException or InvalidOperationException or KeyNotFoundException
            || error.GetType().Namespace?.StartsWith("Jint", StringComparison.Ordinal) == true)
        {
            throw new AtlasError(400, "Файл содержит некорректную модель Service Atlas.");
        }
        finally { ValidationSlots.Release(); }
    }

    public static string ReadSatlas(string file)
    {
        try
        {
            using var connection = new SqliteConnection(new SqliteConnectionStringBuilder
            {
                DataSource = file, Mode = SqliteOpenMode.ReadOnly, Pooling = false, DefaultTimeout = 3,
            }.ToString());
            connection.Open();
            using var command = connection.CreateCommand();
            command.CommandText = """
                PRAGMA trusted_schema = OFF;
                SELECT CASE WHEN typeof(payload) = 'text' AND length(CAST(payload AS BLOB)) <= $max THEN payload END
                FROM project WHERE id = 1 AND format = 1 AND EXISTS (
                    SELECT 1 FROM sqlite_schema WHERE name = 'project' AND type = 'table'
                    AND upper(ltrim(sql)) LIKE 'CREATE TABLE %');
                """;
            command.Parameters.AddWithValue("$max", MaxBytes);
            return command.ExecuteScalar() as string ?? throw new AtlasError(400, "Неподдерживаемый файл .satlas.");
        }
        catch (SqliteException) { throw new AtlasError(400, "Не удалось прочитать файл .satlas."); }
    }
}

internal sealed class AtlasError(int status, string message) : Exception(message)
{
    public int Status { get; } = status;
}
