@echo off
cd /d "%~dp0"
echo AtlasLab - http://127.0.0.1:18080/
echo Stop: Ctrl+C
pwsh.exe -NoProfile -File "%~dp0Start-Lab.ps1"
if errorlevel 1 pause
