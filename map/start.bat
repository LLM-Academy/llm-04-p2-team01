@echo off
cd /d "%~dp0"
if not exist config.js echo config.js not found: the basic map will be shown.
set PY=
py -3 --version >nul 2>&1 && set PY=py -3
if not defined PY python --version >nul 2>&1 && set PY=python
if not defined PY (
  echo Python is not installed. Get it from https://www.python.org/downloads/
  pause
  exit /b 1
)
echo Map: http://localhost:8000  (close this window to stop)
start "" http://localhost:8000
%PY% -m http.server 8000 --bind 127.0.0.1
pause
