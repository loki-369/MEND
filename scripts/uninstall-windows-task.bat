@echo off
title Uninstall MEND Auto-Sync Scheduled Task
echo Removing Windows Scheduled Task: "MEND-Git-AutoSync"...

schtasks /delete /tn "MEND-Git-AutoSync" /f

if %ERRORLEVEL% equ 0 (
    echo.
    echo [SUCCESS] Scheduled task removed.
) else (
    echo.
    echo [INFO] Task was not found or already deleted.
)

pause
