using System.Text;

public sealed record ImportDirectory(string Path);

/// <summary>Проверяет входную модель и права перед сохранением проекта.</summary>
public sealed class ProjectService(IProjectRepository store, ImportDirectory directory)
{
    public async Task<ProjectInfo> CreateAsync(AtlasUser user, HttpRequest request, bool import, CancellationToken token)
    {
        var model = import ? await ImportAsync(request, token) : await ReadJson(request, token);
        return await store.CreateAsync(user, model.Name, model.Payload, import ? "import" : "create");
    }

    public async Task<ProjectInfo> SaveAsync(string id, AtlasUser user, long expected, HttpRequest request, CancellationToken token)
    {
        await store.RequireEditAsync(id, user);
        var model = await ReadJson(request, token);
        return await store.SaveAsync(id, user, expected, model.Name, model.Payload);
    }

    private async Task<(string Name, string Payload)> ImportAsync(HttpRequest request, CancellationToken token)
    {
        if (!request.HasFormContentType) throw new AtlasError(415, "Передайте файл проекта в форме.");
        var form = await request.ReadFormAsync(token);
        var file = form.Files.Count == 1 ? form.Files.GetFile("file") : null;
        if (file is null || file.Length == 0) throw new AtlasError(400, "Выберите файл .satlas или JSON.");
        if (file.Length > ProjectModel.MaxBytes) throw new AtlasError(413, "Файл превышает 64 МиБ.");
        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (extension is not (".satlas" or ".json")) throw new AtlasError(400, "Выберите файл .satlas или JSON.");
        string json;
        if (extension == ".satlas")
        {
            var temporary = Path.Combine(directory.Path, Guid.NewGuid().ToString("N") + ".satlas-import");
            try
            {
                await using (var target = File.Open(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                    await file.CopyToAsync(target, token);
                json = ProjectModel.ReadSatlas(temporary);
            }
            finally { File.Delete(temporary); }
        }
        else
        {
            using var reader = new StreamReader(file.OpenReadStream(), Encoding.UTF8);
            json = await reader.ReadToEndAsync(token);
        }
        return await ProjectModel.Validate(json, token);
    }

    private static async Task<(string Name, string Payload)> ReadJson(HttpRequest request, CancellationToken cancellationToken)
    {
        if (!request.HasJsonContentType()) throw new AtlasError(415, "Ожидается модель в формате JSON.");
        if (request.ContentLength > ProjectModel.MaxBytes) throw new AtlasError(413, "Размер модели превышает 64 МиБ.");
        using var reader = new StreamReader(request.Body, Encoding.UTF8);
        return await ProjectModel.Validate(await reader.ReadToEndAsync(cancellationToken), cancellationToken);
    }
}
