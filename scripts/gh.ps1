[CmdletBinding()]
param(
  [Parameter(ValueFromRemainingArguments = $true)]
  [string[]]$GhArgs
)

$installedGh = Join-Path $env:LOCALAPPDATA 'GitHubCLI\bin\gh.exe'
$projectRoot = Split-Path -Parent $PSScriptRoot
$projectGh = Join-Path $projectRoot '.tools\github-cli\extracted\bin\gh.exe'

if (Test-Path -LiteralPath $installedGh) {
  $ghExecutable = $installedGh
} elseif (Test-Path -LiteralPath $projectGh) {
  $ghExecutable = $projectGh
} else {
  throw '未找到 GitHub CLI。请先安装 gh，或联系项目维护者完成本地工具初始化。'
}

& $ghExecutable @GhArgs
exit $LASTEXITCODE
