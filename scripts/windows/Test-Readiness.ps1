[CmdletBinding()]
param([switch]$CheckPort)
$ErrorActionPreference='Stop'
$version=(Get-Content -LiteralPath "$PSScriptRoot\active.txt" -Raw).Trim()
if($version -notmatch '^[A-Za-z0-9_-]{1,60}$'){throw 'Invalid release name'}
$release="$PSScriptRoot\releases\$version"
$node="$env:ProgramFiles\nodejs\node.exe"
foreach($file in @($node,"$PSScriptRoot\KhaoSat.exe","$PSScriptRoot\KhaoSat.xml","$PSScriptRoot\app.env","$PSScriptRoot\start.cjs","$release\server.js","$release\cluster.cjs","$release\.next\BUILD_ID","$release\manifest.json","$release\.next\static","$release\public","$PSScriptRoot\logs")){
 if(!(Test-Path -LiteralPath $file)){throw "Missing $file"}
}
[xml]$configuration=Get-Content -LiteralPath "$PSScriptRoot\KhaoSat.xml" -Raw
if($configuration.service.id -ne 'KhaoSat'){throw 'Wrong service definition'}
if($CheckPort -and (Get-NetTCPConnection -State Listen -LocalPort 3000 -ErrorAction SilentlyContinue)){throw 'Port 3000 is in use'}
if([int](& $node -p "process.versions.node.split('.')[0]") -lt 22){throw 'Node 22 or newer required'}
& $node "--env-file=$PSScriptRoot\app.env" "$PSScriptRoot\start.cjs" --check
if($LASTEXITCODE){throw 'Verify application settings, database TLS and permissions'}
Get-FileHash -Algorithm SHA256 -LiteralPath "$PSScriptRoot\KhaoSat.exe"
Write-Output 'Check the approved WinSW hash, service ACLs and IIS certificate before publishing.'
