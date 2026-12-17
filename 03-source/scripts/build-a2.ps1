param(
    [string]$PythonHome = $env:ATLAS_A2_PYTHON_HOME
)

$ErrorActionPreference = 'Stop'
if (-not $PythonHome) {
    $PythonHome = Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312'
}
$compiler = Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$source = Split-Path -Parent $PSScriptRoot
$output = Join-Path $source 'a2-runtime'
$runtimeFiles = @('python312.dll', 'vcruntime140.dll', 'vcruntime140_1.dll', 'LICENSE.txt')
$library = Join-Path $PythonHome 'Lib'
foreach ($required in $runtimeFiles) {
    if (-not (Test-Path -LiteralPath (Join-Path $PythonHome $required) -PathType Leaf)) {
        throw "Python 3.12 x64 runtime file is missing: $required. Set ATLAS_A2_PYTHON_HOME."
    }
}
$python = Join-Path $PythonHome 'python.exe'
if (-not (Test-Path -LiteralPath $compiler -PathType Leaf) -or -not (Test-Path -LiteralPath $python -PathType Leaf) -or -not (Test-Path -LiteralPath $library -PathType Container)) {
    throw 'Building the A2 runtime requires the local .NET Framework compiler and Python 3.12 standard library.'
}
$pythonStream = [IO.File]::OpenRead((Join-Path $PythonHome 'python312.dll'))
try {
    $reader = [IO.BinaryReader]::new($pythonStream)
    $pythonStream.Position = 0x3c
    $pythonStream.Position = $reader.ReadInt32() + 4
    if ($reader.ReadUInt16() -ne 0x8664) {
        throw 'A2 requires the x64 Python 3.12 runtime used by the desktop package.'
    }
} finally {
    $pythonStream.Dispose()
}

$temporaryRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
$stage = [IO.Path]::GetFullPath((Join-Path $temporaryRoot ('atlas-a2-' + [Guid]::NewGuid().ToString('N'))))
if (-not $stage.StartsWith($temporaryRoot, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Invalid temporary build location.'
}
[IO.Directory]::CreateDirectory($stage) | Out-Null
try {
    $exe = Join-Path $stage 'atlas-a2.exe'
    & $compiler /nologo /target:exe /platform:x64 /optimize+ "/out:$exe" (Join-Path $source 'a2\Launcher.cs')
    if ($LASTEXITCODE -ne 0) {
        throw 'Unable to compile the A2 launcher.'
    }
    foreach ($file in $runtimeFiles) {
        Copy-Item -LiteralPath (Join-Path $PythonHome $file) -Destination $stage
    }
    Copy-Item -LiteralPath (Join-Path $source 'a2\analyze.py') -Destination $stage
    Set-Content -LiteralPath (Join-Path $stage 'python312._pth') -Encoding Ascii -Value @('python312.zip', '.')

    # Keep the library archive uncompressed so it can be imported without zlib.
    $buildLibrary = @'
from pathlib import Path
from sys import argv
from zipfile import ZIP_STORED, ZipFile

library = Path(argv[1])
modules = list(library.glob('*.py'))
for package in ('collections', 'encodings', 'json', 're'):
    modules.extend(library.joinpath(package).glob('*.py'))
with ZipFile(argv[2], 'w', compression=ZIP_STORED) as archive:
    for module in sorted(modules):
        archive.write(module, module.relative_to(library).as_posix())
'@
    & $python -I -B -c $buildLibrary $library (Join-Path $stage 'python312.zip')
    if ($LASTEXITCODE -ne 0) {
        throw 'Unable to package the Python 3.12 standard library.'
    }

    [IO.Directory]::CreateDirectory($output) | Out-Null
    foreach ($file in (Get-ChildItem -LiteralPath $stage -File)) {
        Copy-Item -LiteralPath $file.FullName -Destination $output -Force
    }
} finally {
    if ($stage.StartsWith($temporaryRoot, [StringComparison]::OrdinalIgnoreCase)) {
        Remove-Item -LiteralPath $stage -Recurse -Force
    }
}
