@echo off
echo Stopping any running MEND Git Auto-Sync background tasks...
powershell.exe -ExecutionPolicy Bypass -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*auto-git-sync.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force; Write-Host ('[STOPPED] PID ' + $_.ProcessId) }"
echo Auto-sync stopped.
pause
