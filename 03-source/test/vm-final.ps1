$atlasProcesses = @(Get-Process -Name ServiceAtlas -ErrorAction SilentlyContinue)
$atlasHashes = Get-FileHash -Algorithm SHA256 -LiteralPath 'C:\ServiceAtlasQA\app\ServiceAtlas.exe','C:\ServiceAtlasQA\app\resources\app\electron\main.cjs','C:\ServiceAtlasQA\app\resources\app\electron\storage.cjs'
@{Processes=$atlasProcesses.Count; Hashes=@($atlasHashes | Select-Object Hash,Path); GuestOS=(Get-CimInstance Win32_OperatingSystem).Caption} | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath 'C:\ServiceAtlasQA\final.json' -Encoding UTF8
