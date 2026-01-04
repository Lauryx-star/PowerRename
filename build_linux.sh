#!/usr/bin/env bash
set -euo pipefail

rm -rf node_modules package-lock.json
npm install
npm run tauri build
