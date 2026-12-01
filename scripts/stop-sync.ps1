# Stop Auto Git Sync for MEND
try {
    $processes = Get-WmiObject Win32_Process -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -like "*auto-git-sync.ps1*" }
    if ($processes) {
        foreach ($proc in $processes) {
            Stop-Process -Id $proc.ProcessId -Force
            Write-Host "Successfully stopped Auto-Sync Process (PID: $($proc.ProcessId))" -ForegroundColor Green
        }
    } else {
        Write-Host "No active MEND Auto-Sync background processes found." -ForegroundColor Yellow
    }
} catch {
    Write-Host "Error stopping process: $_" -ForegroundColor Red
}
