@echo off
cd /d "%~dp0"
title NetShield Firewall Dashboard
color 0b

echo ===================================================================
echo   NetShield: Privacy-Focused Local Firewall ^& Network Controller
echo ===================================================================
echo.

:: Check for Administrator Privileges
net session >nul 2>&1
if %errorLevel% == 0 (
    echo [SUCCESS] Running with elevated Administrator privileges.
    echo           Firewall and hosts file rules will be applied instantly.
    echo.
) else (
    echo [WARNING] Running in Standard User mode.
    echo           Modifying firewall rules will trigger Windows UAC prompts.
    echo           For a seamless experience, close this window, right-click 
    echo           run.bat, and select "Run as administrator".
    echo.
)

echo Starting NetShield Core Engine...
echo Binding exclusively to 127.0.0.1 (localhost)...
echo.

:: Launch the browser to the local dashboard url
echo Launching NetShield Web Dashboard...
start http://127.0.0.1:3010

:: Launch the server
call npm run start

pause
