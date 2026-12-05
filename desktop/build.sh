#!/usr/bin/env sh
# Build the Windows .exe (works on Windows Git Bash, macOS or Linux with Go 1.24+ installed).
set -e
cd "$(dirname "$0")"
rm -rf web && cp -r ../site web
mkdir -p ../dist
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-H windowsgui -s -w" -o "../dist/Advance Tax Studio.exe" .
echo "Built ../dist/Advance Tax Studio.exe"
