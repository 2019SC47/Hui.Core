param(
    [string]$EditorPath = 'D:\Tools\Unity\6000.0.30f1\Editor\Unity.exe',
    [switch]$SkipTests
)
$ErrorActionPreference = 'Stop'
$eveProject = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../Unity'))
if (-not (Test-Path -LiteralPath $EditorPath)) { throw "Unity Editor not found: $EditorPath" }
$eveLogs = Join-Path $eveProject 'Logs'
New-Item -ItemType Directory -Force $eveLogs | Out-Null
function Invoke-EveEditor([string]$LogName, [string[]]$ExtraArguments) {
    $eveArguments = @('-batchmode', '-projectPath', ('"' + $eveProject + '"'), '-logFile', ('"' + (Join-Path $eveLogs $LogName) + '"')) + $ExtraArguments
    $eveProcess = Start-Process -FilePath $EditorPath -ArgumentList $eveArguments -WindowStyle Hidden -PassThru
    $eveProcess.WaitForExit()
    if ($eveProcess.ExitCode -ne 0) { throw "Unity failed ($($eveProcess.ExitCode)); see $eveLogs/$LogName" }
}
Invoke-EveEditor 'prepare.log' @('-nographics', '-quit', '-executeMethod', 'ProjectEve.EditorTools.M2DemoBuilder.Build')
if (-not $SkipTests) {
    Invoke-EveEditor 'tests.log' @('-nographics', '-runTests', '-testPlatform', 'EditMode', '-testResults', ('"' + (Join-Path $eveLogs 'editmode-results.xml') + '"'))
    [xml]$eveResults = Get-Content (Join-Path $eveLogs 'editmode-results.xml')
    if ($eveResults.'test-run'.result -ne 'Passed') { throw 'Edit Mode tests did not pass' }
    Invoke-EveEditor 'smoke.log' @('-nographics', '-eveSmoke', '-executeMethod', 'ProjectEve.EditorTools.DemoSmokeCheck.Run')
    if (-not (Select-String -Path (Join-Path $eveLogs 'smoke.log') -Pattern 'PROJECT_EVE_SMOKE_OK' -Quiet)) { throw 'Play Mode smoke check did not finish' }
}
Invoke-EveEditor 'build.log' @('-quit', '-executeMethod', 'ProjectEve.EditorTools.M2DemoBuilder.BuildWindows')
Write-Output "Demo ready: $eveProject/Builds/Windows/ProjectEve.exe"
