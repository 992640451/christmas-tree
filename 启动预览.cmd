@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 需要 Node.js 才能使用此启动器。也可使用其他静态 HTTP 服务器打开本目录。
  pause
  exit /b 1
)
echo 启动后请打开 http://127.0.0.1:8732/
node server.mjs
pause
