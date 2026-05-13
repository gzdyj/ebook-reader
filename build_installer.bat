@echo off
cd /d C:\Users\SmithGz\CodeBuddy\automation-20260512225406
set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
set ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/
:: 快速打包便携版，跳过NSIS（跳过winCodeSign符号链接问题）
echo Running electron-builder --win --dir ...
set PATH=C:\Users\SmithGz\.workbuddy\binaries\node\versions\20.18.0\node-v20.18.0-win-x64;%PATH%
node node_modules\electron-builder\cli.js --win --dir --config.directories.output=release_v3
echo Exit code: %ERRORLEVEL%
