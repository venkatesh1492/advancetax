# Build the Windows .exe from PowerShell (needs Go 1.24+ from https://go.dev/dl/).
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
if (Test-Path web) { Remove-Item web -Recurse -Force }
Copy-Item ..\site web -Recurse
New-Item -ItemType Directory -Force ..\dist | Out-Null
$env:GOOS = "windows"; $env:GOARCH = "amd64"; $env:CGO_ENABLED = "0"
go build -trimpath -ldflags "-H windowsgui -s -w" -o "..\dist\Advance Tax Studio.exe" .
Write-Host "Built ..\dist\Advance Tax Studio.exe"
