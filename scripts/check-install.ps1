# Run in a clean Windows CI profile to exercise file association registration and uninstall.
$ErrorActionPreference = 'Stop'
$installer = @(Get-ChildItem -LiteralPath release -File -Filter '*.exe')
if ($installer.Count -ne 1) { throw 'Expected one Windows installer.' }
$target = Join-Path $env:RUNNER_TEMP ('FinalCopyInstall-' + [guid]::NewGuid().ToString('N'))
$process = Start-Process -FilePath $installer[0].FullName -ArgumentList @('/S', '/currentuser', ('/D=' + $target)) -PassThru -Wait -WindowStyle Hidden
if ($process.ExitCode -ne 0) { throw "Installer failed ($($process.ExitCode))." }
$exe = Join-Path $target 'Final Copy.exe'
if (!(Test-Path -LiteralPath $exe)) { throw 'Installed executable missing.' }
node scripts/desktop-smoke.mjs "$exe"
if ($LASTEXITCODE -ne 0) { throw 'Installed app did not pass desktop checks.' }
$uninstaller = @(Get-ChildItem -LiteralPath $target -Filter 'Uninstall*.exe')
if ($uninstaller.Count -ne 1) { throw 'Expected one uninstaller.' }
$process = Start-Process -FilePath $uninstaller[0].FullName -ArgumentList @('/S','/currentuser',('_?=' + $target)) -Wait -PassThru -WindowStyle Hidden
if ($process.ExitCode -ne 0 -or (Test-Path -LiteralPath $exe)) { throw 'Uninstall failed.' }

