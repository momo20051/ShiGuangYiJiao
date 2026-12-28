@echo off
setlocal
cd /d "%~dp0"
title 时光一角 · 照片墙
set "PORT=5177"
set "URL=http://127.0.0.1:%PORT%/"
set "NODE="
where node >nul 2>nul && set "NODE=node"
if not defined NODE if exist "%LOCALAPPDATA%\pi-node\current\node.exe" set "NODE=%LOCALAPPDATA%\pi-node\current\node.exe"
if not defined NODE goto :nonode
echo.
echo   时光一角 · 照片墙
echo   正在启动：%URL%
echo   浏览器会自动打开；关闭这个窗口即停止服务。
echo.
start "" "%URL%"
"%NODE%" server.js
if errorlevel 1 pause
exit /b 0

:nonode
echo.
echo   没有找到 Node.js，改为直接用浏览器打开 index.html。
echo   所有功能都能用，只有离线缓存不可用。
echo.
start "" "%~dp0index.html"
pause
exit /b 0
