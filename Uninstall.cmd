@echo off
setlocal
chcp 65001 >nul
where node.exe >nul 2>&1 || (echo Please install Node.js 20+ first. & pause & exit /b 1)
choice /C YN /M "Remove parts-search for this account"
if errorlevel 2 exit /b 0
node.exe "%~dp0scripts\setup.cjs" remove
set "rc=%errorlevel%"
if /i not "%~1"=="--quiet" pause
exit /b %rc%
