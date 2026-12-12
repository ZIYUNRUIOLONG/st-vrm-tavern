#!/bin/bash
cd "$(dirname "$0")"
if ! command -v python3 >/dev/null; then echo "没找到 python3，先装 Python 3"; read -r; exit 1; fi
python3 -m pip install --upgrade edge-tts || pip3 install --upgrade edge-tts
echo "TTS 已启动：http://127.0.0.1:8777/v1   这个窗口别关"
python3 server.py 8777
