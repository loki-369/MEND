@echo off
title Install MEND Auto-Sync Scheduled Task
echo Creating Windows Scheduled Task: "MEND-Git-AutoSync"
echo This will run the auto-sync script in the background automatically when you log into Windows.

set SCRIPT_DIR=%~dp0
set VBS_PATH=%SCRIPT_DIR%..\start-background-sync.vbs

schtasks /create /tn "MEND-Git-AutoSync" /tr "wscript.exe \"%VBS_PATH%\"" /sc onlogon /f

if %ERRORLEVEL% equ 0 (
    echo.
    echo [SUCCESS] Scheduled task "MEND-Git-AutoSync" created successfully!
    echo It will start automatically every time you log in.
    echo To start it right now without logging out, run start-auto-sync.bat or start-background-sync.vbs.
) else (
    echo.
    echo [ERROR] Failed to register task. Try right-clicking this file and selecting "Run as administrator".
)

pause
