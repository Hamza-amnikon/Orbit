$ErrorActionPreference = 'Stop'
$expectedWorkspace = 'C:\JenkinsAgent-v2\workspace\Spark-Frontend-Main'
if (-not $env:WORKSPACE -or [IO.Path]::GetFullPath($env:WORKSPACE).TrimEnd([char[]]@('\','/')) -ine $expectedWorkspace) { throw 'Unexpected cache destination workspace.' }
$source = 'C:\JenkinsAgent-v2\workspace\Spark-Frontend@4\frontend\node_modules'
$destination = Join-Path $expectedWorkspace 'frontend\node_modules'
if (Test-Path -LiteralPath $destination) { Write-Host 'Current workspace already has a dependency cache.'; exit 0 }
if (-not (Test-Path -LiteralPath $source -PathType Container)) { Write-Host 'No previous dependency cache; a locked install will run.'; exit 0 }
if ([IO.Path]::GetFullPath($source) -ine 'C:\JenkinsAgent-v2\workspace\Spark-Frontend@4\frontend\node_modules' -or [IO.Path]::GetFullPath($destination) -ine 'C:\JenkinsAgent-v2\workspace\Spark-Frontend-Main\frontend\node_modules') { throw 'Cache paths failed validation.' }
foreach ($directory in @($source, (Split-Path -Parent $source), (Split-Path -Parent $destination))) {
    if ((Get-Item -LiteralPath $directory).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Linked cache paths are not supported.' }
}
# The previous job must be disabled and idle before this one-time same-volume rename.
[IO.Directory]::Move($source, $destination)
Write-Host 'Moved the dependency cache into the independent fresh-job workspace.'
