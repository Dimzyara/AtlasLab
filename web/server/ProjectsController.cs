using Microsoft.AspNetCore.Mvc;
using System.Text;

public sealed record MemberRequest(string? Account, string? Role);

/// <summary>Контракт JSON для браузерного редактора и совместной работы.</summary>
[ApiController]
[Route("api")]
public sealed class ProjectsController(IProjectRepository store, ProjectService service) : ControllerBase
{
    private AtlasUser Actor => (AtlasUser)HttpContext.Items[typeof(AtlasUser)]!;
    private CancellationToken Token => HttpContext.RequestAborted;

    [HttpGet("session")]
    public IResult Session() => Results.Ok(new { Actor.Name });

    [HttpGet("projects")]
    public async Task<IResult> List() => Results.Ok(await store.ListAsync(Actor));

    [HttpGet("projects/{id:guid}")]
    public async Task<IResult> Read(Guid id) => Document(await store.ReadAsync(Key(id), Actor));

    [HttpGet("projects/{id:guid}/versions")]
    public async Task<IResult> History(Guid id, long? before) =>
        Results.Ok(await store.HistoryAsync(Key(id), Actor, before ?? long.MaxValue));

    [HttpGet("projects/{id:guid}/versions/{number:long:min(1)}")]
    public async Task<IResult> Version(Guid id, long number) =>
        Document(await store.ReadAsync(Key(id), Actor, number));

    [HttpPost("projects")]
    public Task<IResult> Create() => CreateProject(false);

    [HttpPost("projects/import")]
    public Task<IResult> Import() => CreateProject(true);

    private async Task<IResult> CreateProject(bool import)
    {
        var info = await service.CreateAsync(Actor, Request, import, Token);
        return Results.Created($"/api/projects/{info.Id}", info);
    }

    [HttpPut("projects/{id:guid}")]
    public async Task<IResult> Save(Guid id) =>
        Results.Ok(await service.SaveAsync(Key(id), Actor, Expected(HttpContext), Request, Token));

    [HttpPost("projects/{id:guid}/analysis")]
    public async Task<IResult> Analyze(Guid id)
    {
        var result = await A2Worker.AnalyzeProject(store, Key(id), Actor, Expected(HttpContext), Request, Token);
        return Results.Bytes(result, "application/json; charset=utf-8");
    }

    [HttpPost("projects/{id:guid}/versions/{number:long:min(1)}/restore")]
    public async Task<IResult> Restore(Guid id, long number) =>
        Results.Ok(await store.SaveAsync(Key(id), Actor, Expected(HttpContext), null, null, number));

    [HttpGet("projects/{id:guid}/members")]
    public async Task<IResult> Members(Guid id) => Results.Ok(await store.MembersAsync(Key(id), Actor));

    [HttpPut("projects/{id:guid}/members")]
    public async Task<IResult> Grant(Guid id, MemberRequest body)
    {
        await store.UpdateMemberAsync(Key(id), Actor, body.Account?.Trim() ?? "", body.Role ?? "");
        return Results.NoContent();
    }

    [HttpDelete("projects/{id:guid}/members/{sid}")]
    public async Task<IResult> Revoke(Guid id, string sid)
    {
        await store.RemoveMemberAsync(Key(id), Actor, sid);
        return Results.NoContent();
    }

    [HttpGet("projects/{id:guid}/audit")]
    public async Task<IResult> Audit(Guid id) => Results.Ok(await store.AuditAsync(Key(id), Actor));

    private static string Key(Guid id) => id.ToString("D");
    private static long Expected(HttpContext context)
    {
        var tag = context.Request.Headers.IfMatch.ToString();
        if (tag.Length < 3 || tag[0] != '"' || tag[^1] != '"' || !long.TryParse(tag[1..^1], out var revision) || revision < 1)
            throw new AtlasError(428, "Укажите исходную версию проекта.");
        return revision;
    }

    private static IResult Document((ProjectInfo Info, string Payload) result) => Results.Text(
        $"{{\"info\":{System.Text.Json.JsonSerializer.Serialize(result.Info, System.Text.Json.JsonSerializerOptions.Web)},\"project\":{result.Payload}}}",
        "application/json", Encoding.UTF8);
}
