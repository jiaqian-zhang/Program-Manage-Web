[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$composeFile = Join-Path $projectRoot 'compose.yaml'

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw 'Docker was not found.'
}

Push-Location $projectRoot
try {
  & docker compose -f $composeFile stop
  if ($LASTEXITCODE -ne 0) {
    throw 'The Demo container could not be stopped.'
  }
} finally {
  Pop-Location
}

Write-Host 'The GSAI Project Manager Demo has stopped. Run start-demo again to restore it.' -ForegroundColor Green
