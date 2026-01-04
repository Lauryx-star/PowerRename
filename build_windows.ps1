$ErrorActionPreference = "Stop"

if (Test-Path node_modules) { Remove-Item -Recurse -Force node_modules }
if (Test-Path package-lock.json) { Remove-Item -Force package-lock.json }

npm install
npm run tauri build
