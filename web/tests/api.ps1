param([ValidateSet('owner','reader','editor','revoked')][string]$Phase)

$ErrorActionPreference = 'Stop'
$base = 'http://127.0.0.1:18080/api'
$fixture = 'C:\AtlasWebQA\project.json'
function Call-Atlas($route, $status, $method = 'GET', $body = $null, $version = $null, $origin = $null, $auth = $true, $proof = $true) {
    $headers = @{}
    if ($proof) { $headers['X-Atlas-Request'] = '1' }
    if ($version) { $headers['If-Match'] = '"' + $version + '"' }
    if ($origin) { $headers['Origin'] = $origin }
    $params = @{Uri="$base/$route"; Method=$method; UseBasicParsing=$true; TimeoutSec=20; Headers=$headers }
    if ($auth) { $params.UseDefaultCredentials = $true }
    if ($null -ne $body) { $params.ContentType = 'application/json; charset=utf-8'; $params.Body = ConvertTo-Json -InputObject $body -Depth 90 -Compress }
    try { $response = Invoke-WebRequest @params; $actual = [int]$response.StatusCode }
    catch { if (!$_.Exception.Response) {throw}; $actual = [int]$_.Exception.Response.StatusCode }
    if ($actual -ne $status) { throw "$method $route expected $status, got $actual" }
    [Console]::WriteLine("$method $route -> $actual")
    if ($response -and $response.Content) {
        $parsed = ConvertFrom-Json -InputObject $response.Content
        foreach ($item in $parsed) { $item }
    }
}

$me = Call-Atlas 'session' 200
if ($Phase -eq 'owner') {
    Call-Atlas 'session' 401 -auth $false
    $model = @{format='service-atlas'; version=1; name=('QA Atlas '+[guid]::NewGuid().ToString('N').Substring(0,7)); objects=@(); relations=@(); views=@(@{id='home';name='Overview';placements=@();relationIds=@()});scenarios=@()}
    Call-Atlas 'projects' 403 'POST' $model -proof $false
    Call-Atlas 'projects' 403 'POST' $model -origin 'https://example.invalid'
    Call-Atlas 'projects' 400 'POST' @{name='Invalid model'}
    $created = Call-Atlas 'projects' 201 'POST' $model
    $path = 'projects/' + $created.id
    $model.name += ' edited'
    $next = Call-Atlas $path 200 'PUT' $model 1
    if ($next.revision -ne 2) {throw 'Wrong saved revision'}
    Call-Atlas $path 409 'PUT' $model 1
    Call-Atlas $path 428 'PUT' $model
    $first = Call-Atlas "$path/versions/1" 200
    if ($first.project.name -eq $model.name) {throw 'Previous version changed'}
    $restored = Call-Atlas "$path/versions/1/restore" 200 'POST' -version 2
    if ($restored.revision -ne 3 -or $restored.name -ne $first.project.name) {throw 'Version restore failed'}
    Call-Atlas "$path/members" 204 'PUT' @{account=($env:COMPUTERNAME+'\sstest');role='reader'}
    $member = @(Call-Atlas "$path/members" 200) | Where-Object {$_.role -eq 'reader'}
    if (@($member).Count -ne 1 -or !$member.sid) {throw 'Reader not listed'}
    $audit = @(Call-Atlas "$path/audit" 200)
    if (@($audit.action) -notcontains 'restore' -or @($audit.action) -notcontains 'grant') {throw 'Missing audit records'}
    @{id=$created.id;sid=$member.sid} | ConvertTo-Json | Set-Content -LiteralPath $fixture -Encoding Ascii
    Write-Output ('QA_PROJECT='+$created.id)
    return
}

if ($me.name -notmatch '\\sstest$') {throw 'Expected the existing second test account'}
$test = Get-Content -Raw -LiteralPath $fixture | ConvertFrom-Json
$path = 'projects/' + $test.id
$list = @(Call-Atlas 'projects' 200)
if ($Phase -eq 'revoked') {
    if ($list.id -contains $test.id) {throw 'Revoked project is still visible'}
    Call-Atlas $path 404
    Call-Atlas "$path/versions/1" 404
    return
}
if ($list.id -notcontains $test.id) {throw 'Shared project missing from catalog'}
$document = Call-Atlas $path 200
if ($document.info.role -ne $Phase) {throw 'Wrong project role'}
Call-Atlas "$path/versions" 200 | Out-Null
Call-Atlas "$path/members" 403
Call-Atlas "$path/audit" 403
Call-Atlas "$path/versions/1/restore" 403 'POST' -version $document.info.revision
if ($Phase -eq 'reader') { Call-Atlas $path 403 'PUT' $document.project $document.info.revision }
else {
    $document.project.name += ' by editor'
    $newVersion = Call-Atlas $path 200 'PUT' $document.project $document.info.revision
    if ($newVersion.revision -ne $document.info.revision + 1) {throw 'Editor save failed'}
}
