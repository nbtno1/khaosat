[CmdletBinding()]
param([Parameter(Mandatory)][ValidatePattern('^[A-Za-z0-9_-]{1,60}$')][string]$Version,
      [string]$HomeDir='C:\KhaoSat',[switch]$UseExistingBuild)
$ErrorActionPreference='Stop'
$src=(Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$dest=Join-Path $HomeDir "releases\$Version"
if(Test-Path -LiteralPath $dest){throw 'Choose an unused release name'}
Push-Location $src
try {
  if(!$UseExistingBuild){
    if($env:ADMIN_DEMO_LOCAL -eq 'true'){throw 'Use a production build shell'}
    npm.cmd ci
    if($LASTEXITCODE){throw 'npm ci failed'}
    npm.cmd run build
    if($LASTEXITCODE){throw 'Build failed'}
  }
  foreach($p in '.next\standalone\server.js','.next\static','public','scripts\cluster.cjs'){
    if(!(Test-Path -LiteralPath $p)){throw "Missing $p"}
  }
  New-Item -ItemType Directory -Path $dest | Out-Null
  foreach($pair in @(@('.next\standalone',$dest),@('.next\static',"$dest\.next\static"),@('public',"$dest\public"))){
    robocopy.exe $pair[0] $pair[1] /E /XJ /R:1 /W:1 /NFL /NDL /NJH /NJS /NP /XF '.env*' '*.env' '*.key' '*.pfx' '*.pem' /XD '.git' 'backups'
    if($LASTEXITCODE -ge 8){throw 'Release copy failed'}
  }
  Copy-Item -LiteralPath 'scripts\cluster.cjs','scripts\snapshot.cjs' -Destination $dest
  $mode=if($UseExistingBuild){'demo'}else{'production'}
  node "$PSScriptRoot\manifest.cjs" $dest $Version $mode
  if($LASTEXITCODE){throw 'Cannot create manifest'}
  foreach($name in 'Test-Readiness.ps1','start.cjs','KhaoSat.xml','app.env.example','Switch-Release.ps1','Install-Service.ps1','Schedule-Backup.ps1','Run-Backup.ps1','Check-Backup.ps1'){
    if(!(Test-Path -LiteralPath "$HomeDir\$name")){Copy-Item -LiteralPath "$PSScriptRoot\$name" -Destination $HomeDir}
  }
  New-Item -ItemType Directory -Force -Path "$HomeDir\logs" | Out-Null
  if(!(Test-Path -LiteralPath "$HomeDir\active.txt")){Set-Content -LiteralPath "$HomeDir\active.txt" -Encoding Ascii -Value $Version}
  Write-Output "Staged $dest"
} finally {Pop-Location}
