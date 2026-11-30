@echo off
title MEND Git Auto-Sync
echo Starting MEND Auto Git Sync (runs every 2 minutes)...
echo Press Ctrl+C in the PowerShell window to stop at any time.
powershell.exe -ExecutionPolicy Bypass -NoProfile -File "%~dp0scripts\auto-git-sync.ps1"
