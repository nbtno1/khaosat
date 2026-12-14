[CmdletBinding(SupportsShouldProcess)]
param([Parameter(Mandatory)][ValidatePattern('^[0-9A-Fa-f]{64}$')][string]$WinSWHash)
$ErrorActionPreference='Stop'
foreach($name in 'KhaoSat.exe','KhaoSat.xml','start.cjs','active.txt','app.env'){
  if(!(Test-Path -LiteralPath "$PSScriptRoot\$name")){throw "Missing $name"}
}
if(Get-Service -Name KhaoSat -ErrorAction SilentlyContinue){throw 'Service already exists'}
if($PSCmdlet.ShouldProcess('KhaoSat','Install WinSW service')){
  if((Get-FileHash -Algorithm SHA256 -LiteralPath "$PSScriptRoot\KhaoSat.exe").Hash -ne $WinSWHash){throw 'Verify approved WinSW SHA256'}
  & "$PSScriptRoot\Test-Readiness.ps1" -CheckPort
  & "$PSScriptRoot\KhaoSat.exe" install
  if($LASTEXITCODE){throw 'Installation failed'}
  Start-Service -Name KhaoSat
  $version=(Get-Content -LiteralPath "$PSScriptRoot\active.txt" -Raw).Trim()
  for($i=0;$i -lt 30;$i++){
    Start-Sleep -Seconds 2
    try {
      $result=Invoke-RestMethod http://127.0.0.1:3000/api/health -TimeoutSec 3
      if($result.status -eq 'HEALTHY' -and $result.release -ceq $version){return}
    } catch {continue}
  }
  throw 'Service installed but readiness failed. Inspect service logs.'
}
