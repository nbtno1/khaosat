$ErrorActionPreference='Stop'
$receipt=Get-Item -LiteralPath "$PSScriptRoot\backup-status\last-success.json"
if($receipt.LastWriteTimeUtc -lt [DateTime]::UtcNow.AddHours(-25)){throw 'Backup overdue'}
Get-Content -LiteralPath $receipt.FullName
