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
    & node.exe scripts/Verify-LockedDependencies.cjs
    $cacheValid = $LASTEXITCODE -eq 0
    if (-not $cacheValid) {
        if ($VerifyOnly) { throw 'The installed cache does not match package-lock.json.' }
        $verb = if (Test-Path -LiteralPath 'node_modules' -PathType Container) { 'install' } else { 'ci' }
        # Install and audit sequentially: the mandatory full audit below is the single audit step.
        & npm.cmd $verb --prefer-offline --maxsockets=1000 --timing --loglevel=info --fetch-timeout=60000 --fetch-retries=2 --no-audit
        if ($LASTEXITCODE -ne 0) { throw "npm $verb failed with exit code $LASTEXITCODE." }
        & node.exe scripts/Verify-LockedDependencies.cjs
        if ($LASTEXITCODE -ne 0) { throw 'Installed packages do not match the lock file.' }
    }
    if ((Get-LockDigest) -cne $before) { throw 'npm changed package-lock.json. Refusing unreviewed dependency changes.' }
    & npm.cmd ls --all --json > dependency-tree.json
    if ($LASTEXITCODE -ne 0) { throw 'Dependency tree is invalid. See dependency-tree.json.' }
    if (-not $VerifyOnly) {
        # Keep the full audit; run it independently from npm's stalled reify phase.
        & npm.cmd audit --json --maxsockets=1000 --fetch-timeout=60000 --fetch-retries=2 > npm-audit.json
        $auditExit = $LASTEXITCODE
        if ($auditExit -notin @(0, 1)) { throw "Dependency audit failed with exit code $auditExit." }
        $report = Get-Content -Raw -LiteralPath npm-audit.json | ConvertFrom-Json
        if ($report.error -or -not $report.metadata -or -not $report.metadata.vulnerabilities) {
            throw 'Dependency audit did not return a valid report.'
        }
        Write-Host ('Dependency audit completed. Report: npm-audit.json; findings: {0}' -f $report.metadata.vulnerabilities.total)
        if ($auditExit -eq 1) { Write-Warning 'npm reported dependency advisories. Review npm-audit.json (same non-gating advisory behavior as npm install).' }
    }
    $global:LASTEXITCODE = 0
    Write-Host 'Locked dependencies and dependency tree verified; package-lock.json is unchanged.'
} finally { Pop-Location }
