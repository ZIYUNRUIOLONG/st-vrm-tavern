@echo off
chcp 65001 >nul
title VRM 看板娘 TTS
cd /d "%~dp0"
where python >nul 2>nul || (echo 没找到 python，请先装 Python 3.9+ ^(勾选 Add to PATH^) && pause && exit /b 1)
python -m pip install --upgrade edge-tts
if errorlevel 1 (echo 装 edge-tts 失败，检查网络 && pause && exit /b 1)
echo.
echo TTS 已启动：http://127.0.0.1:8777/v1   这个窗口别关
python server.py 8777
pause
