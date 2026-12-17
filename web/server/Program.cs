using System.Net;
using System.Security.Principal;
using System.Text;
using Microsoft.AspNetCore.Http.Features;

var backup = args is ["backup", _];
var builder = WebApplication.CreateBuilder(backup ? [] : args);
var dataDirectory = Path.GetFullPath(builder.Configuration["Atlas:DataDirectory"]
    ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), "ServiceAtlas", "Data"));
var relativeData = Path.GetRelativePath(builder.Environment.ContentRootPath, dataDirectory);
if (!Path.IsPathRooted(relativeData) && relativeData != ".." && !relativeData.StartsWith(".." + Path.DirectorySeparatorChar))
    throw new InvalidOperationException("Atlas data must be outside the deployed application directory.");

Directory.CreateDirectory(dataDirectory);
var store = new AtlasStore(Path.Combine(dataDirectory, "atlas.db"));
if (args is ["backup", var destination])
{
    destination = Path.GetFullPath(destination);
    var backupPath = destination + "." + Guid.NewGuid().ToString("N") + ".tmp";
    if (!File.Exists(Path.Combine(dataDirectory, "atlas.db"))) throw new FileNotFoundException("Atlas database does not exist.");
    if (File.Exists(destination)) throw new IOException("The backup destination already exists.");
    try { store.Backup(backupPath); File.Move(backupPath, destination); }
    finally { File.Delete(backupPath); }
    return;
}
store.Initialize();

const int maxRequestBytes = ProjectModel.MaxBytes + 1024 * 1024;
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = maxRequestBytes);
builder.Services.Configure<IISServerOptions>(options => options.MaxRequestBodySize = maxRequestBytes);
builder.Services.Configure<FormOptions>(options => options.MultipartBodyLengthLimit = ProjectModel.MaxBytes);
var app = builder.Build();

app.Use(async (context, next) =>
{
    var request = context.Request;
    context.Response.Headers.XContentTypeOptions = "nosniff";
    context.Response.Headers["Referrer-Policy"] = "same-origin";
    context.Response.Headers.XFrameOptions = "DENY";
    context.Response.Headers["Content-Security-Policy"] = "frame-ancestors 'none'; form-action 'self'";
    var loopback = request.Host.Host is "127.0.0.1" or "localhost" or "[::1]"
        && context.Connection.RemoteIpAddress is { } remote && IPAddress.IsLoopback(remote);
    if (!request.IsHttps && !(loopback && builder.Configuration.GetValue<bool>("Atlas:AllowLoopbackHttp")))
    {
        context.Response.StatusCode = 400;
        await context.Response.WriteAsync("HTTPS is required.");
        return;
    }
    if (!request.Path.StartsWithSegments("/api")) { await next(); return; }

    context.Response.Headers.CacheControl = "no-store";
    try
    {
        if (context.User.Identity is not WindowsIdentity { IsAuthenticated: true, User: { } sid } identity)
            throw new AtlasError(401, "Требуется вход через Windows.");
        var allowedGroup = builder.Configuration["Atlas:AllowedWindowsGroup"];
        if (!string.IsNullOrWhiteSpace(allowedGroup) && !new WindowsPrincipal(identity).IsInRole(allowedGroup))
            throw new AtlasError(403, "Ваша учётная запись не входит в группу доступа Service Atlas.");
        context.Items[typeof(AtlasUser)] = new AtlasUser(sid.Value, identity.Name);
        if (!HttpMethods.IsGet(request.Method) && !HttpMethods.IsHead(request.Method))
        {
            var origin = request.Headers.Origin.ToString();
            var expectedOrigin = $"{request.Scheme}://{request.Host.ToUriComponent()}";
            if (request.Headers["X-Atlas-Request"] != "1" ||
                (origin.Length > 0 && !origin.Equals(expectedOrigin, StringComparison.OrdinalIgnoreCase)))
                throw new AtlasError(403, "Запрос должен выполняться со страницы Service Atlas.");
        }
        await next();
    }
    catch (AtlasError error) { await Error(context, error.Status, error.Message); }
    catch (BadHttpRequestException error) { await Error(context, error.StatusCode, "Не удалось обработать запрос."); }
    catch (InvalidDataException) { await Error(context, 400, "Не удалось прочитать загруженный файл."); }
    catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested) { }
    catch (Exception error) when (!context.Response.HasStarted)
    {
        app.Logger.LogError(error, "Atlas request failed ({Method} {Path})", request.Method, request.Path);
        await Error(context, 500, "Сервер не смог выполнить запрос. Попробуйте ещё раз.");
    }
});

app.UseDefaultFiles();
var types = new Microsoft.AspNetCore.StaticFiles.FileExtensionContentTypeProvider();
types.Mappings[".webm"] = "video/webm";
app.UseStaticFiles(new StaticFileOptions
{
    ContentTypeProvider = types,
    OnPrepareResponse = file => file.Context.Response.Headers.CacheControl = file.File.Name == "index.html"
        ? "no-store" : "public, max-age=86400",
});

var api = app.MapGroup("/api");
api.MapGet("/session", (HttpContext ctx) => Results.Ok(new { User(ctx).Name }));
api.MapGet("/projects", (HttpContext ctx) => Results.Ok(store.List(User(ctx))));
api.MapGet("/projects/{id:guid}", (Guid id, HttpContext ctx) => Document(store.Read(Key(id), User(ctx))));
api.MapGet("/projects/{id:guid}/versions", (Guid id, long? before, HttpContext ctx) =>
    Results.Ok(store.History(Key(id), User(ctx), before ?? long.MaxValue)));
api.MapGet("/projects/{id:guid}/versions/{number:long:min(1)}", (Guid id, long number, HttpContext ctx) =>
    Document(store.Read(Key(id), User(ctx), number)));
api.MapPost("/projects", async (HttpContext ctx) =>
{
    var model = await ReadJson(ctx.Request, ctx.RequestAborted);
    var info = store.Create(User(ctx), model.Name, model.Payload, "create");
    return Results.Created($"/api/projects/{info.Id}", info);
});
api.MapPost("/projects/import", async (HttpContext ctx) =>
{
    if (!ctx.Request.HasFormContentType) throw new AtlasError(415, "Передайте файл проекта в форме.");
    var form = await ctx.Request.ReadFormAsync(ctx.RequestAborted);
    var file = form.Files.Count == 1 ? form.Files.GetFile("file") : null;
    if (file is null || file.Length == 0) throw new AtlasError(400, "Выберите файл .satlas или JSON.");
    if (file.Length > ProjectModel.MaxBytes) throw new AtlasError(413, "Файл превышает 64 МиБ.");
    var extension = Path.GetExtension(file.FileName).ToLowerInvariant();
    if (extension is not (".satlas" or ".json")) throw new AtlasError(400, "Выберите файл .satlas или JSON.");
    string json;
    if (extension == ".satlas")
    {
        var temporary = Path.Combine(dataDirectory, Guid.NewGuid().ToString("N") + ".satlas-import");
        try
        {
            await using (var target = File.Open(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                await file.CopyToAsync(target, ctx.RequestAborted);
            json = ProjectModel.ReadSatlas(temporary);
        }
        finally { File.Delete(temporary); }
    }
    else
    {
        using var reader = new StreamReader(file.OpenReadStream(), Encoding.UTF8);
        json = await reader.ReadToEndAsync(ctx.RequestAborted);
    }
    var model = await ProjectModel.Validate(json, ctx.RequestAborted);
    var info = store.Create(User(ctx), model.Name, model.Payload, "import");
    return Results.Created($"/api/projects/{info.Id}", info);
});
api.MapPut("/projects/{id:guid}", async (Guid id, HttpContext ctx) =>
{
    var expected = Expected(ctx);
    store.RequireEdit(Key(id), User(ctx));
    var model = await ReadJson(ctx.Request, ctx.RequestAborted);
    return Results.Ok(store.Save(Key(id), User(ctx), expected, model.Name, model.Payload));
});
api.MapPost("/projects/{id:guid}/analysis", async (Guid id, HttpContext ctx) =>
{
    var result = await A2Worker.AnalyzeProject(store, Key(id), User(ctx), Expected(ctx), ctx.Request, ctx.RequestAborted);
    return Results.Bytes(result, "application/json; charset=utf-8");
});
api.MapPost("/projects/{id:guid}/versions/{number:long:min(1)}/restore", (Guid id, long number, HttpContext ctx) =>
    Results.Ok(store.Save(Key(id), User(ctx), Expected(ctx), null, null, number)));
api.MapGet("/projects/{id:guid}/members", (Guid id, HttpContext ctx) => Results.Ok(store.Members(Key(id), User(ctx))));
api.MapPut("/projects/{id:guid}/members", (Guid id, MemberRequest body, HttpContext ctx) =>
{
    store.UpdateMember(Key(id), User(ctx), body.Account?.Trim() ?? "", body.Role ?? "");
    return Results.NoContent();
});
api.MapDelete("/projects/{id:guid}/members/{sid}", (Guid id, string sid, HttpContext ctx) =>
{
    store.RemoveMember(Key(id), User(ctx), sid);
    return Results.NoContent();
});
api.MapGet("/projects/{id:guid}/audit", (Guid id, HttpContext ctx) => Results.Ok(store.Audit(Key(id), User(ctx))));
app.Run();

static AtlasUser User(HttpContext context) => (AtlasUser)context.Items[typeof(AtlasUser)]!;
static string Key(Guid id) => id.ToString("D");
static long Expected(HttpContext context)
{
    var tag = context.Request.Headers.IfMatch.ToString();
    if (tag.Length < 3 || tag[0] != '"' || tag[^1] != '"' || !long.TryParse(tag[1..^1], out var revision) || revision < 1)
        throw new AtlasError(428, "Укажите исходную версию проекта.");
    return revision;
}

static async Task<(string Name, string Payload)> ReadJson(HttpRequest request, CancellationToken cancellationToken)
{
    if (!request.HasJsonContentType()) throw new AtlasError(415, "Ожидается модель в формате JSON.");
    if (request.ContentLength > ProjectModel.MaxBytes) throw new AtlasError(413, "Размер модели превышает 64 МиБ.");
    using var reader = new StreamReader(request.Body, Encoding.UTF8);
    return await ProjectModel.Validate(await reader.ReadToEndAsync(cancellationToken), cancellationToken);
}

static IResult Document((ProjectInfo Info, string Payload) result) => Results.Text(
    $"{{\"info\":{System.Text.Json.JsonSerializer.Serialize(result.Info, System.Text.Json.JsonSerializerOptions.Web)},\"project\":{result.Payload}}}",
    "application/json", Encoding.UTF8);

static async Task Error(HttpContext context, int status, string message)
{
    context.Response.StatusCode = status;
    await context.Response.WriteAsJsonAsync(new { Error = message });
}

internal sealed record MemberRequest(string? Account, string? Role);
