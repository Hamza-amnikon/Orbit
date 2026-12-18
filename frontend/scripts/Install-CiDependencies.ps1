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
    & node.exe scripts/Verify-LockedDependencies.cjs --check-cache-stamp
    $cacheValid = $LASTEXITCODE -eq 0
    if (-not $cacheValid) {
        if ($VerifyOnly) { throw 'The installed cache does not match package-lock.json.' }
        if (Test-Path -LiteralPath '.ci/dependencies-verified.json') { Remove-Item -LiteralPath '.ci/dependencies-verified.json' -Force }
        $verb = 'ci'
        # Install and audit sequentially: the mandatory full audit below is the single audit step.
        & npm.cmd $verb --prefer-offline --maxsockets=1000 --timing --loglevel=info --fetch-timeout=60000 --fetch-retries=2 --no-audit
        if ($LASTEXITCODE -ne 0) { throw "npm $verb failed with exit code $LASTEXITCODE." }
        & node.exe scripts/Verify-LockedDependencies.cjs
        if ($LASTEXITCODE -ne 0) { throw 'Installed packages do not match the lock file.' }
    }
    $nativeReport = & node.exe scripts/Verify-NativeDependencies.cjs --report
    $parsedNative = $nativeReport | ConvertFrom-Json
    $invalidNative = @()
    foreach ($package in $parsedNative) { $invalidNative += [string]$package }
    if ($LASTEXITCODE -ne 0) { throw 'Could not check native build modules.' }
    if ($invalidNative.Count) {
        if ($VerifyOnly) { throw 'Native build modules require repair.' }
        $root = [IO.Path]::GetFullPath((Get-Location).Path)
        $modulesRoot = [IO.Path]::GetFullPath((Join-Path $root 'node_modules'))
        $quarantine = [IO.Path]::GetFullPath((Join-Path $root ('.ci/native-cache-' + [guid]::NewGuid().ToString('N'))))
        if (-not $quarantine.StartsWith($root + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Invalid quarantine path.' }
        New-Item -ItemType Directory -Path $quarantine -Force | Out-Null
        foreach ($name in $invalidNative) {
            if ($name -notmatch '^(@rolldown/binding-win32-(x64|arm64)-msvc|@oxlint/binding-win32-(x64|arm64|ia32)-msvc|lightningcss-win32-(x64|arm64)-msvc)$') { throw 'Unexpected native package.' }
            $packagePath = [IO.Path]::GetFullPath((Join-Path $modulesRoot $name))
            if (-not $packagePath.StartsWith($modulesRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Package path escaped node_modules.' }
            if (Test-Path -LiteralPath $packagePath) {
                if ((Get-Item -LiteralPath $packagePath).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Refusing linked native package.' }
                Move-Item -LiteralPath $packagePath -Destination (Join-Path $quarantine ($name.Replace('/','_').Replace('@','')))
            }
        }
        Write-Host ('Reinstalling locked native modules: ' + ($invalidNative -join ', '))
        & npm.cmd install --include=optional --prefer-offline --no-audit --fetch-timeout=60000 --fetch-retries=2
        if ($LASTEXITCODE -ne 0) { throw 'Native dependency repair failed.' }
    }
    & node.exe scripts/Verify-NativeDependencies.cjs
    if ($LASTEXITCODE -ne 0) { throw 'Native modules still cannot load after repair.' }
    & node.exe scripts/Verify-LockedDependencies.cjs
    if ($LASTEXITCODE -ne 0) { throw 'Repaired dependencies differ from the lock file.' }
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
