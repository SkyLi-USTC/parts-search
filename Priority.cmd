@echo off
setlocal
if not defined CODEX_HOME set "CODEX_HOME=%USERPROFILE%\.codex"
set "pref=%CODEX_HOME%\skills\parts-search\scripts\priority.mjs"
if not exist "%pref%" set "pref=%~dp0scripts\priority.mjs"
if not exist "%pref%" (
 echo Please install parts-search 2.3.0 or later.
 pause
 exit /b 1
)
if /I "%~1"=="--check" (
 node.exe "%pref%" check
 exit /b
)
node.exe "%pref%" gui
if errorlevel 1 pause
