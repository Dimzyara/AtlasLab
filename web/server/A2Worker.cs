using System.ComponentModel;
using System.Diagnostics;

internal static class A2Worker
{
    private const int MaxInput = 512 * 1024;
    private const int MaxOutput = 1024 * 1024;
    private const int MaxErrorOutput = 64 * 1024;
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(15);
    private static readonly SemaphoreSlim Slots = new(2);

    public static async Task<byte[]> AnalyzeProject(IProjectRepository store, string projectId, AtlasUser user, long expected,
        HttpRequest request, CancellationToken cancellationToken)
    {
        await store.RequireRevisionAsync(projectId, user, expected);
        var output = await Analyze(request, cancellationToken);
        cancellationToken.ThrowIfCancellationRequested();
        await store.RequireRevisionAsync(projectId, user, expected);
        return output;
    }

    private static async Task<byte[]> Analyze(HttpRequest request, CancellationToken cancellationToken)
    {
        if (!request.HasJsonContentType()) throw new AtlasError(415, "Ожидается задание анализа в формате JSON.");
        if (request.ContentLength > MaxInput) throw InputTooLarge();
        var executable = Path.Combine(AppContext.BaseDirectory, "a2", "atlas-a2.exe");
        if (!File.Exists(executable)) throw Unavailable();
        if (!Slots.Wait(0, cancellationToken)) throw new AtlasError(429, "Обработчик занят. Повторите анализ чуть позже.");

        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        deadline.CancelAfter(Timeout);
        try
        {
            var input = await ReadLimited(request.Body, MaxInput, InputTooLarge, deadline.Token, capture: true)
                .WaitAsync(deadline.Token);
            var job = A2Protocol.ReadJob(input);
            deadline.Token.ThrowIfCancellationRequested();
            var output = await Execute(executable, input, deadline.Token);
            A2Protocol.ValidateResult(output, job);
            deadline.Token.ThrowIfCancellationRequested();
            return output;
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            throw new AtlasError(504, "Время анализа истекло. Повторите попытку.");
        }
        finally { Slots.Release(); }
    }

    private static async Task<byte[]> Execute(string executable, byte[] input, CancellationToken cancellationToken)
    {
        var settings = new ProcessStartInfo
        {
            FileName = executable,
            WorkingDirectory = Path.GetDirectoryName(executable)!,
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
        };
        settings.Environment.Clear();
        foreach (var name in new[] { "SystemRoot", "TEMP", "TMP" })
        {
            if (Environment.GetEnvironmentVariable(name) is { } value) settings.Environment[name] = value;
        }

        using var process = new Process { StartInfo = settings };
        try
        {
            if (!process.Start()) throw Unavailable();
        }
        catch (Win32Exception) { throw Unavailable(); }

        var output = ReadLimited(process.StandardOutput.BaseStream, MaxOutput, InvalidWorkerOutput, cancellationToken, capture: true);
        var errors = ReadLimited(process.StandardError.BaseStream, MaxErrorOutput, InvalidWorkerOutput, cancellationToken, capture: false);
        var write = WriteInput(process.StandardInput.BaseStream, input, cancellationToken);
        var exit = process.WaitForExitAsync(cancellationToken);
        var pending = new List<Task> { output, errors, write, exit };
        try
        {
            // Handle overflow or a broken pipe without waiting for the other pipes to close.
            while (pending.Count != 0)
            {
                var finished = await Task.WhenAny(pending).WaitAsync(cancellationToken);
                await finished;
                pending.Remove(finished);
            }
            if (process.ExitCode != 0) throw InvalidWorkerOutput();
            return await output;
        }
        catch (IOException) { throw InvalidWorkerOutput(); }
        finally
        {
            if (pending.Count != 0)
            {
                try { process.Kill(entireProcessTree: true); }
                catch (InvalidOperationException) { }
                catch (Win32Exception) when (process.HasExited) { }
                try { await Task.WhenAll(pending).WaitAsync(TimeSpan.FromSeconds(2)); }
                catch (Exception error) when (error is IOException or OperationCanceledException or AtlasError or TimeoutException) { }
            }
        }
    }

    private static async Task WriteInput(Stream target, byte[] input, CancellationToken cancellationToken)
    {
        await using (target)
            await target.WriteAsync(input, cancellationToken);
    }

    private static async Task<byte[]> ReadLimited(Stream stream, int limit, Func<AtlasError> overflow,
        CancellationToken cancellationToken, bool capture)
    {
        using var collected = capture ? new MemoryStream() : null;
        var buffer = new byte[8192];
        var length = 0;
        while (true)
        {
            var read = await stream.ReadAsync(buffer, cancellationToken);
            if (read == 0) return collected?.ToArray() ?? [];
            length += read;
            if (length > limit) throw overflow();
            collected?.Write(buffer, 0, read);
        }
    }

    private static AtlasError InputTooLarge() => new(413, "Задание анализа превышает 512 КиБ.");
    private static AtlasError Unavailable() => new(503, "Обработчик анализа недоступен. Проект можно открыть и редактировать.");
    private static AtlasError InvalidWorkerOutput() => new(502, "Обработчик завершился с ошибкой или вернул некорректный результат.");
}
