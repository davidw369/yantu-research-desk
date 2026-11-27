$ErrorActionPreference = 'Stop'
$target = Join-Path $PSScriptRoot '..\app\impact_factor_jcr.tsv.gz'
if (Test-Path $target) {
    Write-Host 'JCR data already present.'
    exit 0
}
$url = 'https://raw.githubusercontent.com/lerongnovelmusic/litcrawler/main/litcrawler/resources/impact_factor_jcr.tsv.gz'
Write-Host 'Downloading JCR impact factor data...'
Invoke-WebRequest -Uri $url -OutFile $target -UseBasicParsing
Write-Host ('Saved: ' + $target)
