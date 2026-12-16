#Requires -Version 7.0
# Personal workstation enrollment. Only a verified token is sealed. No password file.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
if (!$IsWindows) {throw 'Use Windows PowerShell 7 with the current user.'}
$vault=Join-Path $env:LOCALAPPDATA 'Kloudy/Interlink'
$target=Join-Path $vault 'session.dpapi'
$cred=Get-Credential -Message 'Use your existing Interlink account for local BotBar tool checks.'
if(!$cred){return}
try {
    $payload=@{identity=$cred.UserName;password=$cred.GetNetworkCredential().Password} | ConvertTo-Json -Compress
    $response=Invoke-RestMethod -Method Post -ContentType 'application/json' -Uri 'https://interlink-guard.tech/api/collections/users/auth-with-password' -Body $payload -MaximumRedirection 0 -TimeoutSec 12
    if (!$response.token -or $response.token -match '\s') {throw 'No session'}
    $sealed=ConvertTo-SecureString -String $response.token -AsPlainText -Force | ConvertFrom-SecureString
    $null=New-Item -ItemType Directory -Path $vault -Force
    [IO.File]::WriteAllText($target,$sealed)
    Write-Host 'Interlink session saved for this Windows user. Restart the private bot listener.'
} catch {
    throw 'Could not verify the Interlink account. Use the normal sign-in or account recovery process.'
} finally { $payload=$response=$cred=$sealed=$null }
