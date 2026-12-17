param(
    [ValidateSet('Run','Reader','Worker','Browser')][string]$Mode = 'Run',
    [string]$PostgresBin = "$env:ProgramFiles\PostgreSQL\13\bin",
    [string]$DotNet = 'dotnet',
    [int]$Port = 55843
)
$ErrorActionPreference = 'Stop'
$root = Join-Path $env:LOCALAPPDATA 'AtlasLab\stand'
$cluster = Join-Path $root 'pgdata'
$key = Join-Path $root 'account.xml'
$site = Join-Path $PSScriptRoot 'web\release'
$tests = Join-Path $PSScriptRoot 'web\tests\bin\Release\net10.0-windows\Atlas.A2.Tests.dll'
if (!(Test-Path "$PostgresBin\pg_ctl.exe")) { throw 'Specify PostgreSQL bin with -PostgresBin' }
if (!(Test-Path $DotNet) -and (Test-Path "$env:TEMP\atlas-dotnet-10.0.404\dotnet.exe") -and $DotNet -eq 'dotnet') {
    $DotNet = "$env:TEMP\atlas-dotnet-10.0.404\dotnet.exe"
}
New-Item -ItemType Directory -Force $root | Out-Null
if (!(Test-Path $key)) {
    if (Test-Path $cluster) { throw 'Existing cluster has no matching local credential.' }
    $random = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
    $secure = ConvertTo-SecureString $random -AsPlainText -Force
    [pscredential]::new('atlaslab',$secure) | Export-Clixml $key
}
$credential = Import-Clixml $key
$secret = $credential.GetNetworkCredential().Password
if (!(Test-Path "$cluster\PG_VERSION")) {
    $pwfile = Join-Path $root ([guid]::NewGuid().ToString())
    try {
        Set-Content -LiteralPath $pwfile -Value $secret -Encoding ascii
        & "$PostgresBin\initdb.exe" -D $cluster -U atlaslab -A scram-sha-256 "--pwfile=$pwfile" -E UTF8 --locale=C
        if ($LASTEXITCODE) { throw 'initdb failed' }
    } finally { Remove-Item -LiteralPath $pwfile -ErrorAction SilentlyContinue }
}
$started = $false
$testSchema = $null
$prior = @{}
foreach ($name in 'PGPASSWORD','ConnectionStrings__Atlas','Atlas__AllowLoopbackHttp','Atlas__DataDirectory') {
    $prior[$name] = [Environment]::GetEnvironmentVariable($name)
}
try {
    & "$PostgresBin\pg_ctl.exe" -D $cluster -l "$root\postgres.log" -o "-h 127.0.0.1 -p $Port" -w start
    if ($LASTEXITCODE) { throw "Cannot start isolated database. See $root\postgres.log" }
    $started = $true
    $env:PGPASSWORD = $secret
    $options = @('-h','127.0.0.1','-U','atlaslab','-p',"$Port",'-w')
    $found = & "$PostgresBin\psql.exe" @options -X -d postgres -Atc "SELECT 1 FROM pg_database WHERE datname='atlaslab'"
    if ($LASTEXITCODE) { throw 'Local PostgreSQL check failed' }
    if ($found -ne '1') {
        & "$PostgresBin\createdb.exe" @options atlaslab
        if ($LASTEXITCODE) { throw 'Cannot create training database' }
    }
    $env:PGPASSWORD = $null
    $env:ConnectionStrings__Atlas = "Host=127.0.0.1;Port=$Port;Database=atlaslab;Username=atlaslab;Password=$secret"
    $env:Atlas__AllowLoopbackHttp = 'true'
    if ($Mode -eq 'Browser') {
        $testSchema = 'browser_' + [guid]::NewGuid().ToString('N')
        $env:PGPASSWORD = $secret
        & "$PostgresBin\psql.exe" @options -X -d atlaslab -c "CREATE SCHEMA $testSchema"
        if ($LASTEXITCODE) { throw 'Cannot isolate browser session' }
        $env:PGPASSWORD = $null
        $env:ConnectionStrings__Atlas += ";Search Path=$testSchema"
    }
    $env:Atlas__DataDirectory = Join-Path $root 'imports'
    if ($Mode -eq 'Reader') {
        & $DotNet $tests "$PSScriptRoot\CRM — моделирование отказов.satlas" --reader
    } elseif ($Mode -eq 'Worker') {
        & $DotNet $tests "$PSScriptRoot\CRM — происхождение данных.satlas"
    } else {
        Push-Location $site
        try {
            $address = 'http://127.0.0.1:18080'
            if ($Mode -eq 'Browser') {
                $server = Start-Process -FilePath $DotNet -ArgumentList 'Atlas.Web.dll','--urls',$address -WorkingDirectory $site -WindowStyle Hidden -PassThru -RedirectStandardOutput "$root\http.log" -RedirectStandardError "$root\errors.log"
                try {
                    $env:ConnectionStrings__Atlas = $null
                    for ($attempt=0; $attempt -lt 40; $attempt++) {
                        if ($server.HasExited) { throw "Server failed. See $root\errors.log" }
                        try {
                            Invoke-WebRequest $address -TimeoutSec 2 | Out-Null
                            break
                        } catch { Start-Sleep -Milliseconds 250 }
                    }
                    if ($attempt -eq 40 -or $server.HasExited) { throw 'Training site unavailable' }
                    & node "$PSScriptRoot\web\tests\browser.cjs"
                } finally {
                    if (!$server.HasExited) { Stop-Process -InputObject $server }
                }
            } else {
                & $DotNet Atlas.Web.dll --urls $address
            }
        } finally { Pop-Location }
    }
    if ($LASTEXITCODE) { throw "AtlasLab $Mode failed" }
} finally {
    if ($started -and $testSchema) {
        $env:PGPASSWORD = $secret
        & "$PostgresBin\psql.exe" @options -X -d atlaslab -c "DROP SCHEMA IF EXISTS $testSchema CASCADE"
    }
    foreach ($name in $prior.Keys) { [Environment]::SetEnvironmentVariable($name,$prior[$name]) }
    if ($started) { & "$PostgresBin\pg_ctl.exe" -D $cluster -m fast -w stop }
}
