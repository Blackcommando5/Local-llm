@echo off
title Portable AI - Fast Web Chat
color 0B

echo ===================================================
echo     Portable AI - Fast Web Chat Mode
echo ===================================================
echo.
echo  Launches the AI engine + browser chat UI.
echo  All chats auto-save to the USB drive.
echo.

:: Node runtime used for the Next.js UI. Bump this to upgrade.
set "NODE_VERSION=v24.19.0"
set "NODE_PKG=node-%NODE_VERSION%-win-x64"

:: Track what this window actually started, so shutdown only tears down its own
:: services. Without this a second launcher window closing kills the first
:: window's engine, and the reused UI is left pointing at a dead backend.
set "STARTED_ENGINE=0"
set "STARTED_API=0"
set "STARTED_WEB=0"

:: One-second sleep used by the wait loops below.
:: Not `timeout` - it aborts with "Input redirection is not supported" whenever
:: stdin isn't a console, which would make every wait loop fall through instantly.
:: Full path so a PATH carrying git-bash/GnuWin32 tools can't shadow it.
set "SLEEP1=%SystemRoot%\System32\ping.exe -n 2 127.0.0.1"

:: Set paths to USB Shared Folder
set "OLLAMA_MODELS=%~dp0..\Shared\models\ollama_data"
set "OLLAMA_ORIGINS=*"
set "OLLAMA_HOST=127.0.0.1:11434"

:: -------------------------------------------------------
:: Find Python: prefer portable USB copy, then system
:: -------------------------------------------------------
set "PYTHON_CMD="

:: Check for portable Python bundled on USB
if exist "%~dp0..\Shared\python\python.exe" (
    set "PYTHON_CMD=%~dp0..\Shared\python\python.exe"
    echo [OK] Using portable Python from USB drive.
    goto :PythonReady
)

:: Check for system-installed Python
python --version >nul 2>&1
if %errorlevel%==0 (
    set "PYTHON_CMD=python"
    echo [OK] Using system Python.
    goto :PythonReady
)

:: Python not found anywhere
echo ===================================================
echo  ERROR: Python not found!
echo ===================================================
echo.
echo  Downloading portable Python to USB drive...
echo  (This only happens once, ~11MB download)
echo.

curl -L "https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip" -o "%~dp0..\Shared\python-embed.zip"
if %errorlevel% neq 0 (
    echo Download failed. Please check your internet connection.
    pause
    exit
)

echo Extracting...
powershell -Command "Expand-Archive -Path '%~dp0..\Shared\python-embed.zip' -DestinationPath '%~dp0..\Shared\python' -Force"
del "%~dp0..\Shared\python-embed.zip" >nul 2>&1

if exist "%~dp0..\Shared\python\python.exe" (
    set "PYTHON_CMD=%~dp0..\Shared\python\python.exe"
    echo [OK] Portable Python installed on USB successfully!
) else (
    echo Failed to extract Python. Please try again.
    pause
    exit
)

:PythonReady

:: -------------------------------------------------------
:: Find Node: prefer portable USB copy, then system.
:: The Next.js UI in Shared\webui needs a Node runtime.
:: -------------------------------------------------------
set "NODE_CMD="

if exist "%~dp0..\Shared\node\node.exe" (
    set "NODE_CMD=%~dp0..\Shared\node\node.exe"
    echo [OK] Using portable Node from USB drive.
    goto :NodeReady
)

node --version >nul 2>&1
if %errorlevel%==0 (
    set "NODE_CMD=node"
    echo [OK] Using system Node.
    goto :NodeReady
)

echo ===================================================
echo  Node.js not found - installing to USB drive
echo ===================================================
echo.
echo  Downloading portable Node %NODE_VERSION%...
echo  (This only happens once, ~30MB download)
echo.

curl -L "https://nodejs.org/dist/%NODE_VERSION%/%NODE_PKG%.zip" -o "%~dp0..\Shared\node.zip"
if %errorlevel% neq 0 (
    echo Download failed. Please check your internet connection.
    pause
    exit
)

echo Extracting...
powershell -Command "Expand-Archive -Path '%~dp0..\Shared\node.zip' -DestinationPath '%~dp0..\Shared\node-tmp' -Force"
powershell -Command "Move-Item -Path '%~dp0..\Shared\node-tmp\%NODE_PKG%' -Destination '%~dp0..\Shared\node' -Force"
rmdir /s /q "%~dp0..\Shared\node-tmp" >nul 2>&1
del "%~dp0..\Shared\node.zip" >nul 2>&1

if exist "%~dp0..\Shared\node\node.exe" (
    set "NODE_CMD=%~dp0..\Shared\node\node.exe"
    echo [OK] Portable Node installed on USB successfully!
) else (
    echo Failed to extract Node. Please try again.
    pause
    exit
)

:NodeReady

:: -------------------------------------------------------
:: Verify the built UI is present
:: -------------------------------------------------------
if not exist "%~dp0..\Shared\webui\server.js" (
    echo.
    echo ===================================================
    echo  ERROR: Chat UI Not Built!
    echo ===================================================
    echo.
    echo  Shared\webui is missing. Build it from the WebUI
    echo  folder on a machine with Node installed:
    echo.
    echo      cd WebUI
    echo      npm install
    echo      npm run bundle
    echo.
    pause
    exit
)

:: -------------------------------------------------------
:: Start Ollama Engine
:: -------------------------------------------------------
if not exist "%~dp0..\Shared\bin-v10280\ollama-windows.exe" (
    echo.
    echo ===================================================
    echo  ERROR: Ollama Engine Not Found!
    echo ===================================================
    echo.
    echo  It looks like the AI engine hasn't been set up yet.
    echo  Please double-click "install.bat" in the Windows
    echo  folder first to safely download the components!
    echo.
    pause
    exit
)

:: Check if Ollama is already running
curl -s http://127.0.0.1:11434/api/tags >nul 2>&1
if %errorlevel%==0 (
    echo [OK] Ollama engine is already running!
    goto :StartChat
)

echo Starting Ollama Engine...
:: bin-v10280 = upstream llama.cpp b10280 runner (fixes multi-image clip.cpp crash).
:: Original ollama build preserved in ..\Shared\bin (rollback: change bin-v10280 back to bin).
start /b "" "%~dp0..\Shared\bin-v10280\ollama-windows.exe" serve
set "STARTED_ENGINE=1"

echo Waiting for engine to initialize...
set /a ENGINE_TRIES=0
:WaitLoop
%SLEEP1% >nul
curl -s http://127.0.0.1:11434/api/tags >nul 2>&1
if %errorlevel%==0 goto :EngineReady
set /a ENGINE_TRIES+=1
if %ENGINE_TRIES% lss 60 goto :WaitLoop
echo.
echo ===================================================
echo  ERROR: AI engine did not start on port 11434.
echo ===================================================
echo.
echo  The engine failed to launch within 60 seconds.
echo  Try running install.bat again to repair it.
echo.
pause
exit /b 1
:EngineReady
echo [OK] Engine is online!

:: -------------------------------------------------------
:: Start the API server (Python) and the UI server (Node).
::
::   Node   :3000  serves the Next.js UI and forwards /api
::                 and /ollama through to Python
::   Python :3333  chat persistence, settings, hardware
::                 stats, Ollama proxy
:: -------------------------------------------------------
:StartChat

set "PROBE=%TEMP%\portable-ai-probe.txt"

:: --- Chat API (Python, port 3333) ---
:: The UI build has this port baked into its rewrites, so unlike the web port
:: it cannot move. Identify what is there rather than trusting a bare 200.
curl -s -m 3 -o "%PROBE%" http://127.0.0.1:3333/api/stats 2>nul
if %errorlevel% neq 0 goto :StartApi
findstr /C:"cpu_percent" "%PROBE%" >nul 2>&1
if %errorlevel%==0 (
    echo [OK] Chat API is already running!
    goto :FindWebPort
)
echo.
echo ===================================================
echo  ERROR: Port 3333 is used by another program.
echo ===================================================
echo.
echo  The chat API must run on port 3333 - the web UI has
echo  that address compiled into it. Close whatever else is
echo  using the port, then run this script again.
echo.
echo  To find it:  netstat -ano ^| findstr :3333
echo.
pause
exit /b 1

:StartApi
echo Starting chat API server...
start /b "" %PYTHON_CMD% "%~dp0..\Shared\chat_server.py" --no-browser
set "STARTED_API=1"

echo Waiting for chat API...
set /a API_TRIES=0
:WaitApi
%SLEEP1% >nul
curl -s -m 3 http://127.0.0.1:3333/api/stats >nul 2>&1
if %errorlevel%==0 goto :ApiReady
set /a API_TRIES+=1
if %API_TRIES% lss 30 goto :WaitApi
echo.
echo ===================================================
echo  ERROR: Chat API did not start on port 3333.
echo ===================================================
echo.
echo  Python failed to start. Check for an error above.
echo.
pause
exit /b 1
:ApiReady
echo [OK] Chat API is online!

:: -------------------------------------------------------
:: Pick a port for the web UI.
::
:: Port 3000 is a busy default (Vite, CRA, Grafana...), so don't assume it is
:: ours. Probe upward: take the first port that is either free, or already
:: answering with our own UI. Anything else on the port belongs to someone
:: else and gets skipped.
:: -------------------------------------------------------
:FindWebPort
set "WEB_PORT="
set "WEB_REUSED=0"
set /a PORT_TRY=3000

:ProbePort
if %PORT_TRY% gtr 3010 goto :NoWebPort
curl -s -m 3 -o "%PROBE%" http://127.0.0.1:%PORT_TRY%/ 2>nul
if %errorlevel% neq 0 goto :WebPortFree
findstr /C:"Portable AI" "%PROBE%" >nul 2>&1
if %errorlevel%==0 goto :WebPortOurs
echo  Port %PORT_TRY% is used by another program - trying the next one...
set /a PORT_TRY+=1
goto :ProbePort

:WebPortFree
set "WEB_PORT=%PORT_TRY%"
goto :GotWebPort

:WebPortOurs
set "WEB_PORT=%PORT_TRY%"
set "WEB_REUSED=1"
goto :GotWebPort

:NoWebPort
del "%PROBE%" >nul 2>&1
echo.
echo ===================================================
echo  ERROR: No free port between 3000 and 3010.
echo ===================================================
echo.
echo  Close some of the programs using those ports and
echo  run this script again.
echo.
pause
exit /b 1

:GotWebPort
del "%PROBE%" >nul 2>&1

if "%WEB_REUSED%"=="1" (
    echo [OK] Web UI is already running on port %WEB_PORT% - reusing it.
    goto :WebReady
)

echo Starting web UI on port %WEB_PORT%...
set "PORT=%WEB_PORT%"
set "HOSTNAME=0.0.0.0"
pushd "%~dp0..\Shared\webui"
start /b "" "%NODE_CMD%" server.js
popd
set "STARTED_WEB=1"

echo Waiting for web UI...
set /a WEB_TRIES=0
:WaitWeb
%SLEEP1% >nul
curl -s -m 3 http://127.0.0.1:%WEB_PORT%/ >nul 2>&1
if %errorlevel%==0 goto :WebReady
set /a WEB_TRIES+=1
if %WEB_TRIES% lss 30 goto :WaitWeb
echo.
echo ===================================================
echo  ERROR: Web UI did not start on port %WEB_PORT%.
echo ===================================================
echo.
echo  See the Node error above.
echo.
pause
exit /b 1

:WebReady

:: Best-effort LAN address so phones on the same network can connect.
:: Routed via a temp file rather than for /f: inside for /f the ^ escapes on the
:: pipes are passed through literally and PowerShell fails to parse them.
set "LAN_IP="
powershell -NoProfile -Command "(Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null } | Select-Object -First 1).IPv4Address.IPAddress" > "%TEMP%\portable-ai-lanip.txt" 2>nul
if exist "%TEMP%\portable-ai-lanip.txt" set /p LAN_IP=<"%TEMP%\portable-ai-lanip.txt"
del "%TEMP%\portable-ai-lanip.txt" >nul 2>&1

echo.
echo ===================================================
echo  AI ENGINE IS RUNNING
echo  Local Access:    http://localhost:%WEB_PORT%
if defined LAN_IP echo  Network Access:  http://%LAN_IP%:%WEB_PORT%   ^<-- Use this on phone/other PC!
echo  Close this window to shut down everything.
echo ===================================================
echo.

start "" http://localhost:%WEB_PORT%

echo Press any key to shut down...
pause >nul

echo Shutting down...
if "%STARTED_ENGINE%"=="1" taskkill /f /im ollama-windows.exe >nul 2>&1
if "%STARTED_WEB%"=="1" wmic process where "name='node.exe' and commandline like '%%webui%%'" delete >nul 2>&1
if "%STARTED_API%"=="1" wmic process where "name='python.exe' and commandline like '%%chat_server.py%%'" delete >nul 2>&1
if "%STARTED_ENGINE%%STARTED_API%%STARTED_WEB%"=="000" echo  (Nothing to stop - everything was already running.)
echo Done. Goodbye!
pause
