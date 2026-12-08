$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot -Parent
$deployment = Get-Content (Join-Path $project 'deployment.json') -Raw | ConvertFrom-Json
$protected = [IO.File]::ReadAllText((Join-Path $env:LOCALAPPDATA 'ManaBiblico\admin-key.dpapi'))
$secure = ConvertTo-SecureString $protected
$key = (New-Object System.Net.NetworkCredential('', $secure)).Password
Start-Process ($deployment.admin_url + '#access=' + [uri]::EscapeDataString($key))
