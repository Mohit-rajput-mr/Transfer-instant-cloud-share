#!/usr/bin/env bash
# One-shot setup for the Orbi film kit (Ubuntu/Debian; run as root or with sudo). Safe to run twice.
#   bash tools/setup.sh            → render + sound + photo tools (≈3 min)
#   VOICE=1 bash tools/setup.sh    → also the voice stack (Chatterbox + Whisper, CPU, ≈2 GB, ≈10 min) in /tmp/cb
set -e
SUDO=$([ "$(id -u)" = 0 ] || echo sudo)
$SUDO apt-get update -qq -o Acquire::Retries=3
$SUDO apt-get install -y -qq ffmpeg python3 python3-pip python3-venv curl ca-certificates fonts-dejavu >/dev/null
command -v node >/dev/null && node -e "process.exit(+process.versions.node.split('.')[0] < 20)" || {
  curl -fsSL https://deb.nodesource.com/setup_22.x | $SUDO bash - >/dev/null && $SUDO apt-get install -y -qq nodejs >/dev/null; }
pip3 install -q --break-system-packages numpy scipy pillow 2>/dev/null || pip3 install -q numpy scipy pillow
# headless Chromium for the renderer (kit/render.cjs requires "playwright" from NODE_PATH or the film folder)
mkdir -p ~/pw && cd ~/pw && [ -f package.json ] || npm init -y >/dev/null
npm i -s playwright@1.49.1 >/dev/null && npx playwright install --with-deps chromium >/dev/null
echo 'export NODE_PATH=$HOME/pw/node_modules' >> ~/.bashrc; export NODE_PATH=$HOME/pw/node_modules
if [ -n "$VOICE" ]; then
  python3 -m venv /tmp/cb && /tmp/cb/bin/pip install -q --extra-index-url https://download.pytorch.org/whl/cpu \
    chatterbox-tts faster-whisper jiwer soundfile librosa "setuptools<81"
fi
cd - >/dev/null
echo "OK. Test: cd examples/engine-film && ln -sfn ../../kit kit && node engines_json.cjs >/dev/null && echo layouts-ok"
