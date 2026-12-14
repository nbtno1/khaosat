[CmdletBinding(SupportsShouldProcess)]
param()
$ErrorActionPreference='Stop'
$version=(Get-Content -LiteralPath "$PSScriptRoot\active.txt" -Raw).Trim()
if($version -notmatch '^[A-Za-z0-9_-]{1,60}$'){throw 'Invalid release'}
$script="$PSScriptRoot\releases\$version\snapshot.cjs"
$cfg="$PSScriptRoot\backup.env"
if(!(Test-Path -LiteralPath $script) -or !(Test-Path -LiteralPath $cfg)){throw 'Missing backup script or backup.env'}
if($PSCmdlet.ShouldProcess($version,'Encrypted backup')){
  $dir=Join-Path $PSScriptRoot 'backup-status'
  if(!(Test-Path -LiteralPath $dir)){throw 'Provision backup-status directory for the backup account'}
  $result=& "$env:ProgramFiles\nodejs\node.exe" "--env-file=$cfg" $script backup
  if($LASTEXITCODE){throw 'Backup failed'}
  $msg=$result | ConvertFrom-Json
  if($msg.event -ne 'backup.ok'){throw 'Missing confirmation'}
  Set-Content -LiteralPath "$dir\last-success.json" -Value $result -Encoding Ascii
}
