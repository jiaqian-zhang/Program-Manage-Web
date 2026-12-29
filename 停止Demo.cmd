@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop-demo.ps1"
if errorlevel 1 (
  echo.
  echo 停止失败，请查看上方提示。
  pause
)
endlocal
