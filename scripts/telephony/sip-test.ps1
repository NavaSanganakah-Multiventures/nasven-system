# ==============================================================================
# NASVEN — PC SIP test (sipexer)
#
# Verifies the Asterisk PBX from a Windows PC: downloads sipexer if missing,
# sends a REGISTER (and optionally an INVITE) and prints the SIP response.
#
# Usage:
#   .\sip-test.ps1 -Extension 1001 -Password "..." -Server 35.209.12.58
#   .\sip-test.ps1 -Extension 1001 -Password "..." -Server 35.209.12.58 -Invite 600
# ==============================================================================
param(
    [Parameter(Mandatory = $true)][string]$Extension,
    [Parameter(Mandatory = $true)][string]$Password,
    [string]$Server = '35.209.12.58',
    [int]$Port = 5060,
    [ValidateSet('udp', 'tcp')][string]$Transport = 'udp',
    [string]$Invite = '',
    [int]$Expires = 60
)

$ErrorActionPreference = 'Stop'

$toolDir = Join-Path $env:TEMP 'nasven-sipexer'
$exe = Join-Path $toolDir 'sipexer.exe'

if (-not (Test-Path $exe)) {
    Write-Host "==> Downloading sipexer v2.1.0 (Windows amd64)"
    New-Item -ItemType Directory -Force -Path $toolDir | Out-Null
    $zip = Join-Path $toolDir 'sipexer.zip'
    Invoke-WebRequest -Uri 'https://github.com/miconda/sipexer/releases/download/v2.1.0/sipexer-v2.1.0-windows-amd64.zip' -OutFile $zip -UseBasicParsing
    Expand-Archive -Path $zip -DestinationPath $toolDir -Force
}

$target = "${Transport}:${Server}:${Port}"

Write-Host "==> REGISTER $Extension@$target"
& $exe -register -vl 1 -ex $Expires -fuser $Extension -au $Extension -cb -ap $Password -sd $target 2>&1 |
    Select-String -Pattern 'SIP/2.0|Server:|error' | ForEach-Object { $_.Line.Trim() }

if ($Invite) {
    Write-Host "==> INVITE to $Invite (dialplan test)"
    & $exe -invite -vl 1 -fuser $Extension -au $Extension -cb -ap $Password "sip:${Invite}@${Server}:${Port}" 2>&1 |
        Select-String -Pattern 'SIP/2.0|Server:|error' | ForEach-Object { $_.Line.Trim() }
}
