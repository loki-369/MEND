@echo off
title Stop MEND Auto-Sync
echo Stopping any running MEND Auto-Sync processes...
powershell.exe -ExecutionPolicy Bypass -NoProfile -File "%~dp0scripts\stop-sync.ps1"
pause
