[CmdletBinding(SupportsShouldProcess)]
param([Parameter(Mandatory)][ValidatePattern('^[A-Za-z0-9_.-]+\\[A-Za-z0-9_.-]+\$$')][string]$BackupGmsa)
$ErrorActionPreference='Stop'
if($PSCmdlet.ShouldProcess('KhaoSat-Backup','Register or update 02:00 backup with catch-up')){
  $action=New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -Argument ('-NoProfile -NonInteractive -File "' + $PSScriptRoot + '\Run-Backup.ps1"') -WorkingDirectory $PSScriptRoot
  $trigger=New-ScheduledTaskTrigger -Daily -At '02:00'
  $settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew
  $user=New-ScheduledTaskPrincipal -UserId $BackupGmsa -LogonType Password
  Register-ScheduledTask -TaskName 'KhaoSat-Backup' -Action $action -Trigger $trigger -Principal $user -Settings $settings -Force
}
