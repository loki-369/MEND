# Auto Git Sync Script for MEND
# Checks every 120 seconds (2 minutes) for changes and pushes to https://github.com/loki-369/MEND

param (
    [int]$IntervalSeconds = 120,
    [string]$RepoPath = "C:\Desktop\MEND",
    [string]$Branch = "main",
    [string]$Remote = "origin"
)

Set-Location -Path $RepoPath

Write-Host "================================================" -ForegroundColor Cyan
Write-Host " MEND Git Auto-Sync Daemon Started" -ForegroundColor Green
Write-Host " Folder: $RepoPath" -ForegroundColor Gray
Write-Host " Remote: $Remote ($Branch)" -ForegroundColor Gray
Write-Host " Check Interval: $IntervalSeconds seconds (2 minutes)" -ForegroundColor Gray
Write-Host " Press Ctrl+C to stop at any time." -ForegroundColor Yellow
Write-Host "================================================" -ForegroundColor Cyan

while ($true) {
    try {
        $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
        $status = git status --porcelain
        
        if ($status) {
            Write-Host "[$timestamp] Changes detected:" -ForegroundColor Yellow
            $status | ForEach-Object { Write-Host "   $_" -ForegroundColor DarkGray }
            
            Write-Host "[$timestamp] Staging changes..." -ForegroundColor Cyan
            git add -A
            
            $commitMsg = "Auto-sync: $timestamp"
            Write-Host "[$timestamp] Committing: '$commitMsg'..." -ForegroundColor Cyan
            git commit -m $commitMsg
            
            Write-Host "[$timestamp] Pushing to $Remote/$Branch..." -ForegroundColor Cyan
            $pushOutput = git push $Remote $Branch 2>&1
            
            if ($LASTEXITCODE -eq 0) {
                Write-Host "[$timestamp] Successfully pushed changes to GitHub!" -ForegroundColor Green
            } else {
                Write-Host "[$timestamp] Push failed with code $LASTEXITCODE : $pushOutput" -ForegroundColor Red
            }
        } else {
            Write-Host "[$timestamp] No changes detected. Working tree clean." -ForegroundColor DarkGray
        }
    }
    catch {
        Write-Host "[$timestamp] Error during sync check: $_" -ForegroundColor Red
    }
    
    Start-Sleep -Seconds $IntervalSeconds
}
