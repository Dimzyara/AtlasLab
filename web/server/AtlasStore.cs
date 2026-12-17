using System.Security.Principal;
using Npgsql;

public sealed record AtlasUser(string Sid, string Name);
public sealed record ProjectInfo(string Id, string Name, string Role, long Revision, string UpdatedAt);
public sealed record Revision(long Number, string Author, string CreatedAt, string Operation, long? RestoredFrom);
public sealed record Member(string Sid, string Name, string Role);

public interface IProjectRepository
{
    Task InitializeAsync();
    Task<List<ProjectInfo>> ListAsync(AtlasUser user);
    Task<(ProjectInfo Info, string Payload)> ReadAsync(string id, AtlasUser user, long? revision = null);
    Task RequireEditAsync(string id, AtlasUser user);
    Task RequireRevisionAsync(string id, AtlasUser user, long expected);
    Task<ProjectInfo> CreateAsync(AtlasUser user, string name, string payload, string operation);
    Task<ProjectInfo> SaveAsync(string id, AtlasUser user, long expected, string? name, string? payload, long? restore = null);
    Task<List<Revision>> HistoryAsync(string id, AtlasUser user, long before);
    Task<List<Member>> MembersAsync(string id, AtlasUser user);
    Task UpdateMemberAsync(string id, AtlasUser user, string account, string role);
    Task RemoveMemberAsync(string id, AtlasUser user, string sid);
    Task<List<object>> AuditAsync(string id, AtlasUser user);
}

/// <summary>Хранит проекты, версии, права доступа и события в PostgreSQL.</summary>
internal sealed class AtlasStore(NpgsqlDataSource source) : IProjectRepository
{
    public async Task InitializeAsync()
    {
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync();
        using var schema = Command(db, tx, """
            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, owner_sid TEXT NOT NULL, owner_name TEXT NOT NULL,
                revision BIGINT NOT NULL, updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS revisions (
                project_id TEXT NOT NULL REFERENCES projects(id), number BIGINT NOT NULL,
                payload TEXT NOT NULL, author_sid TEXT NOT NULL, author_name TEXT NOT NULL,
                created_at TEXT NOT NULL, operation TEXT NOT NULL, restored_from BIGINT,
                PRIMARY KEY(project_id, number)
            );
            CREATE TABLE IF NOT EXISTS members (
                project_id TEXT NOT NULL REFERENCES projects(id), sid TEXT NOT NULL,
                name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('reader', 'editor')), PRIMARY KEY(project_id, sid)
            );
            CREATE INDEX IF NOT EXISTS member_projects ON members(sid, project_id);
            CREATE TABLE IF NOT EXISTS audit (
                id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id),
                actor_sid TEXT NOT NULL, actor_name TEXT NOT NULL, created_at TEXT NOT NULL,
                action TEXT NOT NULL, target TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS project_audit ON audit(project_id, id DESC);
            """);
        await schema.ExecuteNonQueryAsync();
        await tx.CommitAsync();
    }

    private static NpgsqlCommand Command(NpgsqlConnection db, NpgsqlTransaction? tx, string sql,
        params (string Key, object? Value)[] parameters)
    {
        var command = db.CreateCommand();
        command.Transaction = tx;
        command.CommandText = sql;
        foreach (var (key, value) in parameters) command.Parameters.AddWithValue(key, value ?? DBNull.Value);
        return command;
    }

    private static ProjectInfo ProjectRow(NpgsqlDataReader reader) =>
        new(reader.GetString(0), reader.GetString(1), reader.GetString(2), reader.GetInt64(3), reader.GetString(4));

    private static async Task<ProjectInfo> AccessAsync(NpgsqlConnection db, NpgsqlTransaction tx, string id, AtlasUser user, string minimum = "reader")
    {
        using var query = Command(db, tx, """
            SELECT p.id, p.name, CASE WHEN p.owner_sid=@sid THEN 'owner' ELSE m.role END, p.revision, p.updated_at
            FROM projects p LEFT JOIN members m ON m.project_id=p.id AND m.sid=@sid
            WHERE p.id=@id AND (p.owner_sid=@sid OR m.sid IS NOT NULL)
            """, ("@id", id), ("@sid", user.Sid));
        await using var reader = await query.ExecuteReaderAsync();
        if (!await reader.ReadAsync()) throw new AtlasError(404, "Проект не найден или доступ закрыт.");
        var info = ProjectRow(reader);
        if ((minimum == "owner" && info.Role != "owner") || (minimum == "editor" && info.Role == "reader"))
            throw new AtlasError(403, "У вашей роли нет прав на это действие.");
        return info;
    }

    public async Task<List<ProjectInfo>> ListAsync(AtlasUser user)
    {
        await using var db = await source.OpenConnectionAsync();
        using var query = Command(db, null, """
            SELECT p.id, p.name, CASE WHEN p.owner_sid=@sid THEN 'owner' ELSE m.role END, p.revision, p.updated_at
            FROM projects p LEFT JOIN members m ON m.project_id=p.id AND m.sid=@sid
            WHERE p.owner_sid=@sid OR m.sid IS NOT NULL ORDER BY p.updated_at DESC, p.id
            """, ("@sid", user.Sid));
        await using var reader = await query.ExecuteReaderAsync();
        var projects = new List<ProjectInfo>();
        while (await reader.ReadAsync()) projects.Add(ProjectRow(reader));
        return projects;
    }

    public async Task<(ProjectInfo Info, string Payload)> ReadAsync(string id, AtlasUser user, long? revision = null)
    {
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead);
        var project = await AccessAsync(db, tx, id, user);
        return (project, await ReadPayloadAsync(db, tx, id, revision ?? project.Revision));
    }

    public async Task RequireEditAsync(string id, AtlasUser user)
    {
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead);
        await AccessAsync(db, tx, id, user, "editor");
    }

    public async Task RequireRevisionAsync(string id, AtlasUser user, long expected)
    {
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead);
        var current = await AccessAsync(db, tx, id, user);
        if (expected != current.Revision)
            throw new AtlasError(409, "Версия проекта на сервере изменилась. Откройте актуальную версию и повторите анализ.");
    }

    private static async Task<string> ReadPayloadAsync(NpgsqlConnection db, NpgsqlTransaction tx, string id, long revision)
    {
        using var query = Command(db, tx, "SELECT payload FROM revisions WHERE project_id=@id AND number=@number",
            ("@id", id), ("@number", revision));
        return (string?)await query.ExecuteScalarAsync() ?? throw new AtlasError(404, "Версия проекта не найдена.");
    }

    public async Task<ProjectInfo> CreateAsync(AtlasUser user, string name, string payload, string operation)
    {
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync();
        var info = new ProjectInfo(Guid.NewGuid().ToString("D"), name, "owner", 1, Now());
        using (var command = Command(db, tx, "INSERT INTO projects VALUES(@id,@name,@sid,@owner,1,@at)",
            ("@id", info.Id), ("@name", name), ("@sid", user.Sid), ("@owner", user.Name), ("@at", info.UpdatedAt)))
            await command.ExecuteNonQueryAsync();
        await AddRevisionAsync(db, tx, info, user, payload, operation, null);
        await tx.CommitAsync();
        return info;
    }

    // Сериализуем запись и смену прав до проверки роли и номера версии.
    private static async Task LockProjectAsync(NpgsqlConnection db, NpgsqlTransaction tx, string id)
    {
        using var command = Command(db, tx, "SELECT id FROM projects WHERE id=@id FOR UPDATE", ("@id", id));
        await command.ExecuteScalarAsync();
    }

    /// <summary>Сохраняет новую версию и запись журнала за одну транзакцию.</summary>
    public async Task<ProjectInfo> SaveAsync(string id, AtlasUser user, long expected, string? name, string? payload, long? restore = null)
    {
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync();
        await LockProjectAsync(db, tx, id);
        var current = await AccessAsync(db, tx, id, user, restore.HasValue ? "owner" : "editor");
        if (expected != current.Revision) throw new AtlasError(409, $"На сервере уже версия {current.Revision}. Скачайте свои изменения или откройте актуальную версию проекта.");
        if (restore.HasValue)
        {
            payload = await ReadPayloadAsync(db, tx, id, restore.Value);
            using var json = System.Text.Json.JsonDocument.Parse(payload);
            name = json.RootElement.GetProperty("name").GetString()!.Trim();
        }
        var next = current with { Name = name!, Revision = current.Revision + 1, UpdatedAt = Now() };
        using (var command = Command(db, tx, "UPDATE projects SET name=@name, revision=@number, updated_at=@at WHERE id=@id",
            ("@name", name), ("@number", next.Revision), ("@at", next.UpdatedAt), ("@id", id)))
            await command.ExecuteNonQueryAsync();
        await AddRevisionAsync(db, tx, next, user, payload!, restore.HasValue ? "restore" : "save", restore);
        await tx.CommitAsync();
        return next;
    }

    private static async Task AddRevisionAsync(NpgsqlConnection db, NpgsqlTransaction tx, ProjectInfo info, AtlasUser user,
        string payload, string operation, long? restoredFrom)
    {
        using var command = Command(db, tx, "INSERT INTO revisions VALUES(@id,@number,@payload,@sid,@name,@at,@operation,@from)",
            ("@id", info.Id), ("@number", info.Revision), ("@payload", payload), ("@sid", user.Sid), ("@name", user.Name),
            ("@at", info.UpdatedAt), ("@operation", operation), ("@from", restoredFrom));
        await command.ExecuteNonQueryAsync();
        await LogAsync(db, tx, info.Id, user, operation, info.Revision.ToString(System.Globalization.CultureInfo.InvariantCulture));
    }

    public async Task<List<Revision>> HistoryAsync(string id, AtlasUser user, long before)
    {
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead);
        await AccessAsync(db, tx, id, user);
        using var command = Command(db, tx, """
            SELECT number,author_name,created_at,operation,restored_from FROM revisions
            WHERE project_id=@id AND number<@before ORDER BY number DESC LIMIT 50
            """, ("@id", id), ("@before", before));
        await using var reader = await command.ExecuteReaderAsync();
        var result = new List<Revision>();
        while (await reader.ReadAsync()) result.Add(new(reader.GetInt64(0), reader.GetString(1), reader.GetString(2), reader.GetString(3),
            reader.IsDBNull(4) ? null : reader.GetInt64(4)));
        return result;
    }

    public async Task<List<Member>> MembersAsync(string id, AtlasUser user)
    {
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead);
        await AccessAsync(db, tx, id, user, "owner");
        using var command = Command(db, tx, """
            SELECT owner_sid,owner_name,'owner' FROM projects WHERE id=@id
            UNION ALL SELECT sid,name,role FROM members WHERE project_id=@id ORDER BY 3,2
            """, ("@id", id));
        await using var reader = await command.ExecuteReaderAsync();
        var result = new List<Member>();
        while (await reader.ReadAsync()) result.Add(new(reader.GetString(0), reader.GetString(1), reader.GetString(2)));
        return result;
    }

    public async Task UpdateMemberAsync(string id, AtlasUser user, string account, string role)
    {
        await using (var read = await source.OpenConnectionAsync())
        await using (var txRead = await read.BeginTransactionAsync())
            await AccessAsync(read, txRead, id, user, "owner");
        if (role is not ("reader" or "editor") || account.Length > 256 || account.Count(c => c == '\\') != 1)
            throw new AtlasError(400, "Укажите учётную запись в формате ДОМЕН\\пользователь и выберите роль.");
        SecurityIdentifier sid;
        string name;
        try
        {
            sid = (SecurityIdentifier)new NTAccount(account).Translate(typeof(SecurityIdentifier));
            name = sid.Translate(typeof(NTAccount)).Value;
        }
        catch (IdentityNotMappedException) { throw new AtlasError(400, "Учётная запись Windows не найдена."); }
        if (!sid.IsAccountSid() || sid.Value == user.Sid) throw new AtlasError(400, "Выберите учётную запись другого сотрудника.");
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync();
        await LockProjectAsync(db, tx, id);
        await AccessAsync(db, tx, id, user, "owner");
        using var command = Command(db, tx, """
            INSERT INTO members VALUES(@id,@sid,@name,@role) ON CONFLICT(project_id,sid)
            DO UPDATE SET name=excluded.name, role=excluded.role
            """, ("@id", id), ("@sid", sid.Value), ("@name", name), ("@role", role));
        await command.ExecuteNonQueryAsync();
        await LogAsync(db, tx, id, user, "grant", $"{name} ({sid.Value}) · {role}");
        await tx.CommitAsync();
    }

    public async Task RemoveMemberAsync(string id, AtlasUser user, string sid)
    {
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync();
        await LockProjectAsync(db, tx, id);
        await AccessAsync(db, tx, id, user, "owner");
        using var command = Command(db, tx, "DELETE FROM members WHERE project_id=@id AND sid=@sid RETURNING name",
            ("@id", id), ("@sid", sid));
        var name = (string?)await command.ExecuteScalarAsync();
        if (name is null) throw new AtlasError(404, "Участник проекта не найден.");
        await LogAsync(db, tx, id, user, "revoke", $"{name} ({sid})");
        await tx.CommitAsync();
    }

    public async Task<List<object>> AuditAsync(string id, AtlasUser user)
    {
        await using var db = await source.OpenConnectionAsync();
        await using var tx = await db.BeginTransactionAsync(System.Data.IsolationLevel.RepeatableRead);
        await AccessAsync(db, tx, id, user, "owner");
        using var command = Command(db, tx, "SELECT actor_name,created_at,action,target FROM audit WHERE project_id=@id ORDER BY id DESC LIMIT 100", ("@id", id));
        await using var reader = await command.ExecuteReaderAsync();
        var result = new List<object>();
        while (await reader.ReadAsync()) result.Add(new { Author = reader.GetString(0), CreatedAt = reader.GetString(1), Action = reader.GetString(2), Target = reader.GetString(3) });
        return result;
    }

    private static async Task LogAsync(NpgsqlConnection db, NpgsqlTransaction tx, string id, AtlasUser user, string action, string target)
    {
        using var command = Command(db, tx, "INSERT INTO audit(project_id,actor_sid,actor_name,created_at,action,target) VALUES(@id,@sid,@name,@at,@action,@target)",
            ("@id", id), ("@sid", user.Sid), ("@name", user.Name), ("@at", Now()), ("@action", action), ("@target", target));
        await command.ExecuteNonQueryAsync();
    }

    private static string Now() => DateTimeOffset.UtcNow.ToString("O");
}
