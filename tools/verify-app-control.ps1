$ErrorActionPreference = 'Stop'
$sourcePath = Join-Path $PSScriptRoot '../shared/app-control.ts'
$source = Get-Content -LiteralPath $sourcePath -Raw
$scriptMatch = [regex]::Match($source, 'APP_CONTROL_SCRIPT = String.raw`([\s\S]*?)`;')
if (-not $scriptMatch.Success) { throw 'App control script missing' }
$body = $scriptMatch.Groups[1].Value
$null = [ScriptBlock]::Create($body)
Write-Output 'PASS app-control PowerShell parses without executing any app control'
$nativeMatch = [regex]::Match($body, "(?s)Add-Type @'\r?\n(.*?)\r?\n'@")
if (-not $nativeMatch.Success) { throw 'App window helper missing' }
Add-Type -TypeDefinition $nativeMatch.Groups[1].Value
Write-Output 'PASS app-window helper compiles; no native window methods invoked'
foreach ($fn in @('Get-AppPath','Get-AppCommand','Matches-App')) {
  $matchFunction = [regex]::Match($body, "(?s)function $fn\(.*?\)\{.*?\n\}")
  if (-not $matchFunction.Success) { throw "$fn missing" }
  . ([ScriptBlock]::Create($matchFunction.Value))
}
$data = @{ selector = @{ names = @('Example App'); path = '[\\/]ExampleApp[\\/]' } }
if (-not (Matches-App ([pscustomobject]@{ProcessName='Example App';Path='C:\Apps\ExampleApp\app.exe'}))) { throw 'Matching identity rejected' }
if (Matches-App ([pscustomobject]@{ProcessName='Example App';Path='C:\Apps\Other\app.exe'})) { throw 'Wrong executable accepted' }
if (Matches-App ([pscustomobject]@{ProcessName='Other';Path='C:\Apps\ExampleApp\app.exe'})) { throw 'Wrong process accepted' }
Write-Output 'PASS app identity requires both the configured process and executable path'
$data = @{ selector = @{ names = @('javaw','java'); path = '[\\/]thinkorswim(?:[\\/]|\.exe$)'; title = 'thinkorswim'; commandLine = 'thinkorswim' } }
if (Matches-App ([pscustomobject]@{ProcessName='javaw';Path='C:\Program Files\Java\jre\bin\javaw.exe';Id=0})) { throw 'Generic javaw accepted without thinkorswim identity' }
Write-Output 'PASS generic javaw is rejected without a thinkorswim path, title or command line'
if ($body -notmatch 'foreach\(\$chord in \$chords\)\{Confirm-Target;' -or $body -notmatch 'Confirm-Target;\$element=') { throw 'Per-control foreground guard missing' }
Write-Output 'PASS keyboard chords and menu invokes recheck foreground identity'
if ($source -notmatch 'windowsHide: true' -or $source -notmatch '15000' -or $source -notmatch 'worker.kill\(\)') { throw 'Isolated worker bounds missing' }
Write-Output 'PASS worker runs hidden and stops on timeout'
