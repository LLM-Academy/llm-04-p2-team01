@echo off
if not exist "%~dp0server.ps1" (
  echo Please extract the ZIP file first, then run start.bat in the extracted folder.
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
pause
