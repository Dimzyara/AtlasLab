using System.Text;
using System.Text.Json.Nodes;
using Microsoft.Data.Sqlite;

var readerOnly = args.Length == 2 && args[1] == "--reader";
if (!readerOnly && args.Length != 1) throw new ArgumentException("Pass the path to the training CRM .satlas file.");
var work = Directory.CreateTempSubdirectory("AtlasA2-");
var database = Path.Combine(work.FullName, "atlas.db");
var runtime = Path.Combine(AppContext.BaseDirectory, "a2");
var workerScript = Path.Combine(runtime, "analyze.py");
var original = readerOnly ? Array.Empty<byte>() : File.ReadAllBytes(workerScript);
var markerName = ".test-started-" + Guid.NewGuid().ToString("N");
var marker = Path.Combine(runtime, markerName);
var executable = Path.Combine(runtime, "atlas-a2.exe");
var hiddenExecutable = executable + ".test-unavailable";

try
{
    var model = await ProjectModel.Validate(ProjectModel.ReadSatlas(args[0]), CancellationToken.None);
    var store = new AtlasStore(database);
    store.Initialize();
    var owner = new AtlasUser("test-owner", "Owner");
    var reader = new AtlasUser("test-reader", "Reader");
    var editor = new AtlasUser("test-editor", "Editor");
    var outsider = new AtlasUser("test-outsider", "Outsider");
    var project = store.Create(owner, model.Name, model.Payload, "create");
    using (var connection = new SqliteConnection($"Data Source={database}"))
    {
        connection.Open();
        using var seed = connection.CreateCommand();
        seed.CommandText = "INSERT INTO members VALUES($id,$reader,'Reader','reader'),($id,$editor,'Editor','editor')";
        seed.Parameters.AddWithValue("$id", project.Id);
        seed.Parameters.AddWithValue("$reader", reader.Sid);
        seed.Parameters.AddWithValue("$editor", editor.Sid);
        seed.ExecuteNonQuery();
    }

    if (readerOnly)
    {
        var privateProject = store.Create(outsider, model.Name, model.Payload, "create");
        Require(store.List(reader).Count == 1, "Only the shared project is listed");
        Require(store.Read(project.Id, reader, 1).Payload == model.Payload, "Reader sees the selected revision");
        await Expect(404, () => Task.FromResult(store.Read(privateProject.Id, reader)));
        await Expect(404, () => Task.FromResult(store.Read(privateProject.Id, reader, 1)));
        await Expect(403, () => Task.FromResult(store.Save(project.Id, reader, 1, model.Name, model.Payload)));
        Console.WriteLine("A8 READER CHECKS PASSED");
        return;
    }
    var job = CrmJob(model.Payload);
    Task<byte[]> Analyze(AtlasUser user, long revision = 1, JsonObject? data = null, CancellationToken token = default)
    {
        var request = new DefaultHttpContext().Request;
        var bytes = Encoding.UTF8.GetBytes((data ?? job).ToJsonString());
        request.ContentType = "application/json";
        request.ContentLength = bytes.Length;
        request.Body = new MemoryStream(bytes, writable: false);
        return A2Worker.AnalyzeProject(store, project.Id, user, revision, request, token);
    }

    var first = await Analyze(owner);
    var result = JsonNode.Parse(first)!;
    Require(result["jobId"]!.GetValue<string>() == "crm-test" && result["baseId"]!.GetValue<string>() == "training-copy", "Result identifiers");
    Require(result["stats"]!.ToJsonString() == "{\"records\":6,\"proposed\":2,\"conflicts\":1,\"errors\":0}", "CRM result counts");
    Require(result["proposals"]!.AsArray().Select(row => row!["entityKey"]!.GetValue<string>())
        .SequenceEqual(new[] { "o:sql", "o:test-sql" }), "Distinct production and test entities");
    Require(result["conflicts"]![0]!["field"]!.GetValue<string>() == "owner", "Existing owner decision conflict");
    foreach (var member in new[] { owner, reader, editor })
    {
        var repeat = await Analyze(member);
        Require(first.SequenceEqual(repeat), $"Deterministic output for {member.Name}");
    }
    await Expect(403, () => Task.FromResult(store.Save(project.Id, reader, 1, model.Name, model.Payload)));
    await Expect(404, () => Analyze(outsider));
    await Expect(409, () => Analyze(owner, 2));
    var malformed = job.DeepClone().AsObject();
    malformed["data"]!["foreignField"] = true;
    await Expect(400, () => Analyze(owner, data: malformed));
    malformed["data"]!["foreignField"] = new string('x', 512 * 1024);
    await Expect(413, () => Analyze(owner, data: malformed));

    File.Move(executable, hiddenExecutable);
    try { await Expect(503, () => Analyze(owner)); }
    finally { File.Move(hiddenExecutable, executable); }
    Require(store.Read(project.Id, owner).Payload == model.Payload, "Project can be read without worker");
    File.WriteAllText(workerScript, "raise SystemExit(2)\n");
    await Expect(502, () => Analyze(owner));
    File.WriteAllText(workerScript, "print('invalid JSON')\n");
    await Expect(502, () => Analyze(owner));
    File.WriteAllText(workerScript, "import sys\nsys.stdout.buffer.write(b'x' * (1024*1024+1))\n");
    await Expect(502, () => Analyze(owner));
    File.WriteAllText(workerScript, "import time\ntime.sleep(60)\n");
    await Expect(504, () => Analyze(owner));

    void SlowWorker(int seconds)
    {
        File.Delete(marker);
        File.WriteAllText(workerScript, $"import time\nopen('{markerName}', 'w').close()\ntime.sleep({seconds})\n" + Encoding.UTF8.GetString(original));
    }

    async Task WaitForWorker()
    {
        using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(8));
        while (!File.Exists(marker)) await Task.Delay(20, deadline.Token);
    }

    SlowWorker(60);
    using (var cancel = new CancellationTokenSource())
    {
        var canceled = Analyze(owner, token: cancel.Token);
        await WaitForWorker();
        cancel.Cancel();
        try { await canceled; throw new Exception("Canceled analysis returned a result."); }
        catch (OperationCanceledException) when (cancel.IsCancellationRequested) { Console.WriteLine("Cancellation"); }
    }
    Require(store.Read(project.Id, owner) == (project, model.Payload), "Processing leaves project state unchanged");

    SlowWorker(2);
    var revoked = Analyze(reader);
    await WaitForWorker();
    store.RemoveMember(project.Id, owner, reader.Sid);
    await Expect(404, () => revoked);
    SlowWorker(2);
    var concurrent = Analyze(editor);
    await WaitForWorker();
    var saved = store.Save(project.Id, editor, 1, model.Name, model.Payload);
    await Expect(409, () => concurrent);
    var after = store.Read(project.Id, owner);
    Require(saved.Revision == 2 && after.Info.Revision == 2 && after.Payload == model.Payload, "Only the editor's save changed the revision");
    Console.WriteLine("A2 SERVER CHECKS PASSED");
}
finally
{
    if (!readerOnly)
    {
        File.WriteAllBytes(workerScript, original);
        File.Delete(marker);
    }
    SqliteConnection.ClearAllPools();
    foreach (var file in new[] { database, database + "-wal", database + "-shm" }) File.Delete(file);
    work.Delete();
}

static JsonObject CrmJob(string payload)
{
    var project = JsonNode.Parse(payload)!;
    JsonArray Fields(string name, params string[] keys) => new(project[name]!.AsArray().Select(row =>
        (JsonNode)new JsonObject(keys.Select(key => KeyValuePair.Create(key, row![key]?.DeepClone())))).ToArray());
    return new JsonObject
    {
        ["protocolVersion"] = 1, ["jobId"] = "crm-test", ["baseId"] = "training-copy",
        ["operation"] = "analyze-crm", ["modelVersion"] = 2, ["profile"] = "crm",
        ["data"] = new JsonObject
        {
            ["asOf"] = "2026-12-15T10:00:00Z",
            ["bindings"] = Fields("sourceBindings", "id", "sourceId", "entityKey"),
            ["snapshots"] = Fields("factSnapshots", "id", "sourceId", "observedAt", "importedAt"),
            ["rules"] = Fields("fieldRules", "id", "priority", "ttlDays"),
            ["observations"] = Fields("observations", "id", "bindingId", "snapshotId", "field", "value", "certainty"),
            ["decisions"] = Fields("decisions", "entityKey", "field", "value", "decidedAt"),
        },
    };
}

static async Task Expect(int status, Func<Task> action)
{
    try { await action(); }
    catch (AtlasError error) when (error.Status == status) { Console.WriteLine($"Expected {status}"); return; }
    throw new Exception($"Expected AtlasError {status}.");
}

static void Require(bool condition, string name)
{
    if (!condition) throw new Exception(name);
    Console.WriteLine(name);
}
