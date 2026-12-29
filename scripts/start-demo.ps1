[CmdletBinding()]
param(
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$composeFile = Join-Path $projectRoot 'compose.yaml'
$demoUrl = 'http://127.0.0.1:5173/'
$dockerDesktop = 'C:\Program Files\Docker\Docker\Docker Desktop.exe'

function Test-DemoSite {
  try {
    $response = Invoke-WebRequest -Uri $demoUrl -UseBasicParsing -TimeoutSec 2
    return $response.StatusCode -eq 200 -and $response.Content -match '<title>GSAI Project Manager</title>'
  } catch {
    return $false
  }
}

function Test-DockerEngine {
  $previousErrorActionPreference = $ErrorActionPreference
  $ErrorActionPreference = 'SilentlyContinue'
  try {
    & docker info *> $null
    return $LASTEXITCODE -eq 0
  } finally {
    $ErrorActionPreference = $previousErrorActionPreference
  }
}

if (Test-DemoSite) {
  Write-Host "Demo is already running: $demoUrl" -ForegroundColor Green
  if (-not $NoBrowser) {
    Start-Process $demoUrl
  }
  return
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw 'Docker was not found. Install Docker Desktop and run start-demo again.'
}

if (-not (Test-DockerEngine)) {
  if (-not (Test-Path -LiteralPath $dockerDesktop)) {
    throw 'Docker Engine is not running and Docker Desktop was not found.'
  }

  Write-Host 'Docker Desktop is not running. Starting it now...' -ForegroundColor Yellow
  Start-Process -FilePath $dockerDesktop -WindowStyle Hidden

  $ready = $false
  for ($attempt = 1; $attempt -le 45; $attempt++) {
    Start-Sleep -Seconds 2
    if (Test-DockerEngine) {
      $ready = $true
      break
    }
    Write-Progress -Activity 'Waiting for Docker Desktop' -Status "Check $attempt of 45" -PercentComplete (($attempt / 45) * 100)
  }
  Write-Progress -Activity 'Waiting for Docker Desktop' -Completed

  if (-not $ready) {
    throw 'Docker Desktop did not become ready. Open it and complete any required setup.'
  }
}

Write-Host 'Building and starting the GSAI Project Manager Demo...' -ForegroundColor Cyan
Push-Location $projectRoot
try {
  & docker compose -f $composeFile up --build --detach
  if ($LASTEXITCODE -ne 0) {
    throw 'Container startup failed. Make sure port 5173 is available.'
  }
} finally {
  Pop-Location
}

$siteReady = $false
for ($attempt = 1; $attempt -le 30; $attempt++) {
  if (Test-DemoSite) {
    $siteReady = $true
    break
  }
  Start-Sleep -Seconds 1
}

if (-not $siteReady) {
  throw 'The container started but the site health check failed. Run docker compose logs demo.'
}

Write-Host "Demo is ready: $demoUrl" -ForegroundColor Green
Write-Host 'When Docker Desktop starts with Windows, the Demo container will restart automatically.'

if (-not $NoBrowser) {
  Start-Process $demoUrl
}
