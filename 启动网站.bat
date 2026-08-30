@echo off
chcp 65001 >nul
title 平行宇宙 · 相遇模拟器
cd /d "%~dp0"

netstat -ano | findstr /C:":8787 " >nul 2>&1
if %errorlevel%==0 (
  echo 服务器已在运行，正在打开浏览器…
  start "" http://localhost:8787/
  exit /b
)

echo ============================================
echo   平行宇宙 · 相遇模拟器 正在启动…
echo   请保持本窗口开启，关闭窗口即停止服务器。
echo ============================================
start "" cmd /c "timeout /t 1 /nobreak >nul && start http://localhost:8787/"
python server.py 8787
pause
