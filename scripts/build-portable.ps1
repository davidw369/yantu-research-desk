param(
    [string]$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
)

$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'download-data.ps1')
$app = Join-Path $Root 'app'
$dist = Join-Path $app 'node_modules\electron\dist'
$dest = Join-Path $Root 'yantu-portable'
$zip = Join-Path $Root 'yantu-portable.zip'

if (-not (Test-Path $dist)) {
    throw "Electron runtime not found. Please run: cd app && npm install"
}

New-Item -ItemType Directory -Force -Path (Join-Path $dest 'resources\app') | Out-Null
Copy-Item -Path (Join-Path $dist '*') -Destination $dest -Recurse -Force

$defaultApp = Join-Path $dest 'resources\default_app.asar'
if (Test-Path $defaultApp) { Remove-Item $defaultApp -Force }

$files = @(
    'main.js',
    'preload.js',
    'index.html',
    'styles.css',
    'renderer.js',
    'pet.html',
    'pet-preload.js',
    'package.json',
    'impact_factor_jcr.tsv.gz'
)
foreach ($file in $files) {
    Copy-Item -Path (Join-Path $app $file) -Destination (Join-Path $dest ('resources\app\' + $file)) -Force
}

$electronExe = Join-Path $dest 'electron.exe'
if (Test-Path $electronExe) {
    Move-Item -Path $electronExe -Destination (Join-Path $dest 'yantu.exe') -Force
}

Compress-Archive -Path $dest -DestinationPath $zip -Force
Write-Host ("Built: " + $zip)
