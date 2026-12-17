param(
    [Parameter(Mandatory)][ValidateSet('owner','reader','revoked','failure')][string]$Phase,
    [string]$Base = 'http://127.0.0.1:18080/api',
    [string]$CrmFile,
    [string]$State = 'C:\AtlasWebQA\a2-project.json',
    [string]$ReaderAccount = "$env:COMPUTERNAME\sstest",
    [ValidateSet(502,503,504)][int]$Failure = 503
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Net.Http
$handler = [System.Net.Http.HttpClientHandler]::new()
$handler.UseDefaultCredentials = $true
$client = [System.Net.Http.HttpClient]::new($handler)
$client.Timeout = [TimeSpan]::FromSeconds(25)

function Request-Atlas($Route, $Status, $Method = 'GET', $Body = $null, $Revision = $null,
    [System.Net.Http.HttpContent]$Content = $null) {
    $request = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::new($Method), "$Base/$Route")
    try {
        $request.Headers.Add('X-Atlas-Request', '1')
        if ($null -ne $Revision) { $request.Headers.Add('If-Match', '"' + $Revision + '"') }
        if ($null -ne $Body) {
            $json = ConvertTo-Json -InputObject $Body -Depth 90 -Compress
            $Content = [System.Net.Http.StringContent]::new($json, [Text.Encoding]::UTF8, 'application/json')
        }
        $request.Content = $Content
        $response = $client.SendAsync($request).GetAwaiter().GetResult()
        try {
            $actual = [int]$response.StatusCode
            if ($actual -ne $Status) { throw "$Method $Route expected $Status, got $actual" }
            [Console]::WriteLine("$Method $Route -> $actual")
            $response.Content.ReadAsStringAsync().GetAwaiter().GetResult()
        } finally { $response.Dispose() }
    } finally { $request.Dispose() }
}

function Select-Fields($Rows, [string[]]$Fields) {
    foreach ($row in $Rows) {
        $item = [ordered]@{}
        foreach ($field in $Fields) { $item[$field] = $row.$field }
        $item
    }
}

try {
    if ($Phase -eq 'owner') {
        if (-not $CrmFile) { throw 'Pass the A1 CRM .satlas file as -CrmFile.' }
        $form = [System.Net.Http.MultipartFormDataContent]::new()
        $form.Add([System.Net.Http.StreamContent]::new([IO.File]::OpenRead($CrmFile)), 'file', 'crm.satlas')
        $created = Request-Atlas 'projects/import' 201 'POST' -Content $form | ConvertFrom-Json
        $path = 'projects/' + $created.id
    } else {
        $fixture = Get-Content -Raw -LiteralPath $State | ConvertFrom-Json
        $path = 'projects/' + $fixture.id
    }

    if ($Phase -eq 'revoked') {
        Request-Atlas "$path/analysis" 404 'POST' $fixture.job $fixture.revision | Out-Null
        Request-Atlas $path 404 | Out-Null
        return
    }

    $document = Request-Atlas $path 200 | ConvertFrom-Json
    $project = $document.project
    $revision = $document.info.revision
    if ($project.version -ne 2) { throw 'Expected the CRM A1 model with provenance.' }
    $job = @{
        protocolVersion = 1; jobId = [guid]::NewGuid().ToString(); baseId = [guid]::NewGuid().ToString();
        operation = 'analyze-crm'; modelVersion = 2; profile = 'crm';
        data = @{
            asOf = '2026-12-15T10:00:00Z';
            bindings = @(Select-Fields $project.sourceBindings @('id','sourceId','entityKey'));
            snapshots = @(Select-Fields $project.factSnapshots @('id','sourceId','observedAt','importedAt'));
            rules = @(Select-Fields $project.fieldRules @('id','priority','ttlDays'));
            observations = @(Select-Fields $project.observations @('id','bindingId','snapshotId','field','value','certainty'));
            decisions = @(Select-Fields $project.decisions @('entityKey','field','value','decidedAt'));
        }
    }

    if ($Phase -eq 'failure') {
        Request-Atlas "$path/analysis" $Failure 'POST' $job $revision | Out-Null
    } else {
        $first = Request-Atlas "$path/analysis" 200 'POST' $job $revision
        $response = $first | ConvertFrom-Json
        if ($response.jobId -ne $job.jobId -or $response.baseId -ne $job.baseId -or $response.stats.records -ne 6 `
            -or $response.stats.proposed -ne 2 -or $response.stats.conflicts -ne 1 -or $response.stats.errors -ne 0) {
            throw 'Unexpected CRM analysis result.'
        }
        if (@($response.proposals.entityKey | Sort-Object) -join ',' -ne 'o:sql,o:test-sql' `
            -or $response.conflicts[0].entityKey -ne 'o:sql' -or $response.conflicts[0].field -ne 'owner') {
            throw 'CRM bindings or manual owner decision were not preserved.'
        }
        if ($Phase -eq 'owner') {
            $second = Request-Atlas "$path/analysis" 200 'POST' $job $revision
            if ($first -cne $second) { throw 'Identical jobs returned different results.' }
            Request-Atlas "$path/analysis" 428 'POST' $job | Out-Null
            Request-Atlas "$path/analysis" 409 'POST' $job ($revision + 1) | Out-Null
            Request-Atlas "projects/$([guid]::NewGuid())/analysis" 404 'POST' $job $revision | Out-Null
            $job.data.extra = 'outside the projection'
            Request-Atlas "$path/analysis" 400 'POST' $job $revision | Out-Null
            $job.data.extra = 'x' * (512 * 1024)
            Request-Atlas "$path/analysis" 413 'POST' $job $revision | Out-Null
            $job.data.Remove('extra')
            Request-Atlas "$path/members" 204 'PUT' @{ account = $ReaderAccount; role = 'reader' } | Out-Null
            @{ id = $created.id; revision = $revision; job = $job } |
                ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $State -Encoding UTF8
        } else {
            if ($document.info.role -ne 'reader') { throw 'Expected to run under a reader account.' }
            Request-Atlas $path 403 'PUT' $project $revision | Out-Null
        }
    }

    $after = Request-Atlas $path 200 | ConvertFrom-Json
    if ($after.info.revision -ne $revision -or
        (ConvertTo-Json -InputObject $after.project -Depth 90 -Compress) -cne (ConvertTo-Json -InputObject $project -Depth 90 -Compress)) {
        throw 'Analysis changed the stored project.'
    }
} finally { $client.Dispose() }
