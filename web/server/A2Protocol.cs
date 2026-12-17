using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

internal static class A2Protocol
{
    private const int Version = 1;
    private const int MaxItems = 4096;
    private const int MaxText = 4096;
    private static readonly JsonSerializerOptions Json = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
        AllowDuplicateProperties = false,
        RespectRequiredConstructorParameters = true,
        RespectNullableAnnotations = true,
        MaxDepth = 8,
    };

    public static Job ReadJob(byte[] input)
    {
        Job? job;
        try { job = JsonSerializer.Deserialize<Job>(input, Json); }
        catch (JsonException) { throw InvalidJob(); }
        if (job is null || job.ProtocolVersion != Version || job.Operation != "analyze-crm" || job.ModelVersion != 2
            || job.Profile != "crm" || !Text(job.JobId) || !Text(job.BaseId)) throw InvalidJob();

        var data = job.Data;
        if (!TryUtcDate(data.AsOf, out _)
            || !Rows(data.Bindings, row => Text(row.Id) && Text(row.SourceId) && Entity(row.EntityKey))
            || !Rows(data.Snapshots, row => Text(row.Id) && Text(row.SourceId) && TryUtcDate(row.ImportedAt, out var imported)
                && (row.ObservedAt is null || TryUtcDate(row.ObservedAt, out var observed) && observed <= imported))
            || !Rows(data.Rules, row => Text(row.Id) && row.TtlDays is >= 1 and <= 36500 && TextSet(row.Priority))
            || !Rows(data.Observations, row => Text(row.Id) && Text(row.BindingId) && Text(row.SnapshotId)
                && Text(row.Field) && Text(row.Value) && row.Certainty is "confirmed" or "hypothesis" or "unknown")
            || !Rows(data.Decisions, row => Text(row.EntityKey) && Text(row.Field) && Text(row.Value) && TryUtcDate(row.DecidedAt, out _))
            || !Unique(data.Bindings.Select(row => row.Id)) || !Unique(data.Snapshots.Select(row => row.Id))
            || !Unique(data.Rules.Select(row => row.Id)) || !Unique(data.Observations.Select(row => row.Id)))
            throw InvalidJob();
        return job;
    }

    public static void ValidateResult(byte[] output, Job job)
    {
        Result? result;
        try { result = JsonSerializer.Deserialize<Result>(output, Json); }
        catch (JsonException) { throw InvalidResult(); }
        if (result is null || result.ProtocolVersion != Version || result.JobId != job.JobId || result.BaseId != job.BaseId
            || !Rows(result.Proposals, row => Entity(row.EntityKey) && Text(row.Field) && Text(row.Value)
                && Text(row.Reason) && row.Basis.Length > 0 && TextSet(row.Basis))
            || !Rows(result.Conflicts, row => Entity(row.EntityKey) && Text(row.Field) && row.Values.Length > 1
                && TextSet(row.Values) && row.Basis.Length > 0 && TextSet(row.Basis))
            || !Rows(result.Errors, row => Text(row.RecordId) && row.Code is
                "unknown-binding" or "unknown-snapshot" or "unknown-field" or "source-mismatch"))
            throw InvalidResult();

        var stats = result.Stats;
        var data = job.Data;
        if (stats.Records != data.Observations.Length || stats.Proposed != result.Proposals.Length
            || stats.Conflicts != result.Conflicts.Length || stats.Errors != result.Errors.Length
            || !Unique(result.Proposals.Select(row => (row.EntityKey, row.Field))
                .Concat(result.Conflicts.Select(row => (row.EntityKey, row.Field))))
            || !Unique(result.Errors.Select(row => row.RecordId))) throw InvalidResult();

        var bindings = data.Bindings.ToDictionary(row => row.Id, StringComparer.Ordinal);
        var observations = data.Observations.ToDictionary(row => row.Id, StringComparer.Ordinal);
        var observationsWithErrors = result.Errors.Select(row => row.RecordId).ToHashSet(StringComparer.Ordinal);
        var decisions = data.Decisions.ToLookup(row => (row.EntityKey, row.Field));
        Observation? Basis(string id, string entityKey, string field)
        {
            return !observationsWithErrors.Contains(id) && observations.TryGetValue(id, out var fact) && fact.Field == field
                && bindings.TryGetValue(fact.BindingId, out var binding) && binding.EntityKey == entityKey ? fact : null;
        }

        if (result.Errors.Any(row => !observations.ContainsKey(row.RecordId))) throw InvalidResult();
        foreach (var row in result.Proposals)
        {
            if (decisions.Contains((row.EntityKey, row.Field))
                || row.Basis.Any(id => Basis(id, row.EntityKey, row.Field) is not { Certainty: "confirmed" } fact
                || fact.Value != row.Value)) throw InvalidResult();
        }
        foreach (var row in result.Conflicts)
        {
            var supported = decisions[(row.EntityKey, row.Field)].Select(decision => decision.Value).ToHashSet(StringComparer.Ordinal);
            foreach (var id in row.Basis)
            {
                var fact = Basis(id, row.EntityKey, row.Field) ?? throw InvalidResult();
                supported.Add(fact.Value);
            }
            if (row.Values.Any(value => !supported.Contains(value))) throw InvalidResult();
        }
    }

    private static bool Text(string? value) => value is { Length: > 0 and <= MaxText } && !string.IsNullOrWhiteSpace(value);
    private static bool Entity(string? value) => Text(value) && value!.Length > 2 && value[1] == ':' && value[0] is 'o' or 'r';
    private static bool TryUtcDate(string value, out DateTimeOffset result)
    {
        result = default;
        return value.Length is 20 or 24 or 25 or 29
            && (value.EndsWith('Z') || value.EndsWith("+00:00", StringComparison.Ordinal))
            && DateTimeOffset.TryParseExact(value, ["yyyy-MM-dd'T'HH:mm:ssK", "yyyy-MM-dd'T'HH:mm:ss.fffK"],
                CultureInfo.InvariantCulture, DateTimeStyles.None, out result);
    }
    private static bool Rows<T>(T[] items, Func<T, bool> valid) where T : class =>
        items.Length <= MaxItems && items.All(item => item is not null && valid(item));
    private static bool TextSet(string[] values) => Rows(values, Text) && Unique(values);
    private static bool Unique<T>(IEnumerable<T> values) => values.All(new HashSet<T>().Add);
    private static AtlasError InvalidJob() => new(400, "Задание анализа содержит неподдерживаемые поля или значения.");
    private static AtlasError InvalidResult() => new(502, "Обработчик вернул результат, который не соответствует заданию.");

    internal sealed record Job(int ProtocolVersion, string JobId, string BaseId, string Operation, int ModelVersion,
        string Profile, Projection Data);
    internal sealed record Projection(string AsOf, Binding[] Bindings, Snapshot[] Snapshots, Rule[] Rules,
        Observation[] Observations, Decision[] Decisions);
    internal sealed record Binding(string Id, string SourceId, string EntityKey);
    internal sealed record Snapshot(string Id, string SourceId, string? ObservedAt, string ImportedAt);
    internal sealed record Rule(string Id, string[] Priority, int TtlDays);
    internal sealed record Observation(string Id, string BindingId, string SnapshotId, string Field, string Value, string Certainty);
    internal sealed record Decision(string EntityKey, string Field, string Value, string DecidedAt);
    private sealed record Result(int ProtocolVersion, string JobId, string BaseId, Proposal[] Proposals, Conflict[] Conflicts,
        Statistics Stats, RecordError[] Errors);
    private sealed record Proposal(string EntityKey, string Field, string Value, string[] Basis, string Reason);
    private sealed record Conflict(string EntityKey, string Field, string[] Values, string[] Basis);
    private sealed record Statistics(int Records, int Proposed, int Conflicts, int Errors);
    private sealed record RecordError(string RecordId, string Code);
}
