@echo off
rem Starts the app on this computer (if it is not already running) and opens it in the browser.
cd /d "%~dp0"
netstat -ano | findstr /c:"127.0.0.1:8321 " | findstr LISTENING >nul
if errorlevel 1 (
  start "Stall Khata - keep this window open" /min python tools\serve.py
  timeout /t 2 /nobreak >nul
)
start "" http://localhost:8321/app/
