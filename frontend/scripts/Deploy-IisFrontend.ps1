param([switch]$ValidateOnly)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
if (-not $env:WORKSPACE) { throw 'WORKSPACE is required.' }

$workspaceRoot = [IO.Path]::GetFullPath($env:WORKSPACE).TrimEnd([char[]]@('\','/'))
$source = [IO.Path]::GetFullPath((Join-Path $workspaceRoot 'frontend/dist'))
$target = [IO.Path]::GetFullPath('C:/inetpub/wwwroot/spark')
$backup = [IO.Path]::GetFullPath((Join-Path $workspaceRoot '.ci/frontend-backup'))
if (-not $backup.StartsWith($workspaceRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Backup must stay inside the Jenkins workspace.'
}
if ($target -ine 'C:\inetpub\wwwroot\spark') { throw 'Unexpected production target.' }
foreach ($path in @($source, $target, $backup)) {
    if ((Test-Path -LiteralPath $path) -and ((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Refusing a linked deployment directory: $path"
    }
}
$sourceIndex = Join-Path $source 'index.html'
if (-not (Test-Path -LiteralPath $sourceIndex -PathType Leaf)) { throw 'Built index.html is missing.' }
if (-not (Test-Path -LiteralPath (Join-Path $target 'web.config') -PathType Leaf)) {
    throw 'Existing production gateway web.config is missing.'
}
$html = [IO.File]::ReadAllText($sourceIndex)
$asset = [regex]::Match($html, 'src="(?<asset>/assets/index-[A-Za-z0-9_-]+\.js)"').Groups['asset'].Value
if (-not $asset -or -not (Test-Path -LiteralPath (Join-Path $source $asset.TrimStart('/')) -PathType Leaf)) {
    throw 'Built entry-point asset is missing.'
}
if ($ValidateOnly) {
    Write-Host 'Frontend release, production target, gateway configuration and backup paths validated.'
    exit 0
}
function Copy-Release([string]$From, [string]$To) {
    $resolvedTarget = [IO.Path]::GetFullPath($To).TrimEnd([char[]]@('\','/'))
    if ($resolvedTarget -ine $target -and $resolvedTarget -ine $backup) {
        throw 'Refusing to mirror outside the verified deployment and backup directories.'
    }
    New-Item -ItemType Directory -Force -Path $resolvedTarget | Out-Null
    # web.config contains the production gateway routes and stays on the server.
    & robocopy.exe $From $resolvedTarget /MIR /COPY:DAT /DCOPY:DAT /R:2 /W:2 /NP /NFL /NDL /XF web.config
    if ($LASTEXITCODE -gt 7) { throw "Release copy failed with Robocopy exit code $LASTEXITCODE." }
    $global:LASTEXITCODE = 0
}
Copy-Release $target $backup
try {
    Copy-Release $source $target
    if ((Get-FileHash -LiteralPath $sourceIndex -Algorithm SHA256).Hash -ne
        (Get-FileHash -LiteralPath (Join-Path $target 'index.html') -Algorithm SHA256).Hash) {
        throw 'Published index does not match the verified build.'
    }
    $healthy = $false
    for ($attempt = 0; $attempt -lt 5; $attempt++) {
        try {
            $response = Invoke-WebRequest -UseBasicParsing -Uri 'https://spark.amnikontechnologies.com/' -Headers @{'Cache-Control'='no-cache'} -TimeoutSec 15
            if ($response.StatusCode -eq 200 -and $response.Content.Contains($asset)) { $healthy = $true; break }
        } catch { Write-Warning 'Public entry point is not ready yet; retrying.' }
        Start-Sleep -Seconds 2
    }
    if (-not $healthy) { throw 'Public SPARK entry point did not serve the new release.' }
    Write-Host "Verified production frontend release and public asset: $asset"
} catch {
    Copy-Release $backup $target
    Write-Warning 'Restored the previous frontend release.'
    throw
}
$global:LASTEXITCODE = 0
