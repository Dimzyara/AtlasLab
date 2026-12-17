using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Negotiate;
using System.Net;
using System.Security.Principal;
using Microsoft.AspNetCore.Http.Features;

var builder = WebApplication.CreateBuilder(args);
var dataDirectory = Path.GetFullPath(builder.Configuration["Atlas:DataDirectory"]
    ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), "AtlasLab", "Imports"));
var relativeData = Path.GetRelativePath(builder.Environment.ContentRootPath, dataDirectory);
if (!Path.IsPathRooted(relativeData) && relativeData != ".." && !relativeData.StartsWith(".." + Path.DirectorySeparatorChar))
    throw new InvalidOperationException("Atlas data must be outside the deployed application directory.");

Directory.CreateDirectory(dataDirectory);
var connection = builder.Configuration.GetConnectionString("Atlas")
    ?? throw new InvalidOperationException("Set ConnectionStrings__Atlas for the training PostgreSQL database.");
builder.Services.AddSingleton(_ => Npgsql.NpgsqlDataSource.Create(connection));
builder.Services.AddSingleton<IProjectRepository, AtlasStore>();
builder.Services.AddSingleton(new ImportDirectory(dataDirectory));
builder.Services.AddScoped<ProjectService>();
builder.Services.AddControllers();
builder.Services.AddAuthentication(NegotiateDefaults.AuthenticationScheme).AddNegotiate();

const int maxRequestBytes = ProjectModel.MaxBytes + 1024 * 1024;
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = maxRequestBytes);
builder.Services.Configure<IISServerOptions>(options => options.MaxRequestBodySize = maxRequestBytes);
builder.Services.Configure<FormOptions>(options => options.MultipartBodyLengthLimit = ProjectModel.MaxBytes);
var app = builder.Build();
await app.Services.GetRequiredService<IProjectRepository>().InitializeAsync();

app.UseAuthentication();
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
        {
            await context.ChallengeAsync();
            return;
        }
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

app.MapControllers();
app.Run();

static async Task Error(HttpContext context, int status, string message)
{
    context.Response.StatusCode = status;
    await context.Response.WriteAsJsonAsync(new { Error = message });
}
