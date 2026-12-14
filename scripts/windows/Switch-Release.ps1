[CmdletBinding(SupportsShouldProcess)]
param([Parameter(Mandatory)][ValidatePattern('^[A-Za-z0-9_-]{1,60}$')][string]$Version)
$ErrorActionPreference='Stop'
$file="$PSScriptRoot\active.txt"
$prior=(Get-Content -LiteralPath $file -Raw).Trim()
if($prior -notmatch '^[A-Za-z0-9_-]{1,60}$'){throw 'Invalid active release'}
foreach($v in $prior,$Version){
  foreach($name in 'manifest.json','server.js','cluster.cjs','.next\BUILD_ID'){
    if(!(Test-Path -LiteralPath "$PSScriptRoot\releases\$v\$name")){throw "Incomplete release $v"}
  }
}
function Start-KhaoSatRelease([string]$Target){
  $tmp="$file.$PID.new"
  [IO.File]::WriteAllText($tmp,$Target,[Text.Encoding]::ASCII)
  [IO.File]::Replace($tmp,$file,"$file.$PID.$Target.bak")
  & "$PSScriptRoot\Test-Readiness.ps1" -CheckPort
  Start-Service -Name KhaoSat
  for($i=0;$i -lt 30;$i++){
    Start-Sleep -Seconds 2
    try {
      $health=Invoke-RestMethod -Uri 'http://127.0.0.1:3000/api/health' -TimeoutSec 4
      if($health.status -eq 'HEALTHY' -and $health.release -ceq $Target){
        $login=Invoke-WebRequest -UseBasicParsing -Uri 'http://127.0.0.1:3000/login' -TimeoutSec 5
        if($login.Content -match '(/_next/static/[^" ]+\.js)'){
          $asset=Invoke-WebRequest -UseBasicParsing -Uri ("http://127.0.0.1:3000"+$Matches[1]) -TimeoutSec 6
          if($asset.StatusCode -eq 200){return}
        }
      }
    } catch {continue}
  }
  throw "Failed readiness: $Target"
}
if($PSCmdlet.ShouldProcess("KhaoSat $prior -> $Version",'Switch release')){
  Stop-Service -Name KhaoSat
  try { Start-KhaoSatRelease $Version }
  catch {
    if((Get-Service KhaoSat).Status -ne "Stopped"){Stop-Service -Name KhaoSat}
    Start-KhaoSatRelease $prior
    throw "Rolled back to $prior"
  }
}
