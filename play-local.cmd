@echo off
rem Starts the game and its API on this computer: http://localhost:5175
rem The npm copy of bun is a .cmd wrapper that Node cannot spawn, so the real bun.exe goes first on PATH.
set "PATH=%APPDATA%\npm\node_modules\bun\bin;%PATH%"
cd /d "%~dp0"
bun run dev:all
