param([switch]$VerifyOnly)
$ErrorActionPreference = 'Stop'
Push-Location (Split-Path -Parent $PSScriptRoot)
try {
    function Get-LockDigest {
        $text = [IO.File]::ReadAllText((Join-Path (Get-Location) 'package-lock.json')).Replace("`r`n", "`n").Trim()
        $hash = [Security.Cryptography.SHA256]::Create()
        try { [Convert]::ToBase64String($hash.ComputeHash([Text.Encoding]::UTF8.GetBytes($text))) }
        finally { $hash.Dispose() }
    }
    $before = Get-LockDigest
    if (-not $VerifyOnly) {
        # Reuse complete or interrupted cached installs. Never change the lock file.
        # Audit and package lifecycle scripts retain npm's existing defaults.
        $verb = if (Test-Path -LiteralPath 'node_modules' -PathType Container) { 'install' } else { 'ci' }
        Write-Host "Running lock-verified npm $verb with the existing cache."
        & npm.cmd $verb --prefer-offline --maxsockets=1000 --timing --loglevel=info --fetch-timeout=60000 --fetch-retries=2
        if ($LASTEXITCODE -ne 0) { throw "npm $verb failed with exit code $LASTEXITCODE." }
    }
    if ((Get-LockDigest) -cne $before) { throw 'npm changed package-lock.json. Refusing to build unreviewed dependency changes.' }
    & npm.cmd ls --all --json > dependency-tree.json
    if ($LASTEXITCODE -ne 0) { throw 'Installed dependencies do not satisfy the locked dependency tree. See dependency-tree.json.' }
    Write-Host 'Dependency tree verified; package-lock.json is unchanged.'
} finally { Pop-Location }
