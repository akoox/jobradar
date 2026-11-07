$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Install Node.js 24+ from https://nodejs.org/ first.' }
    if (-not (Test-Path -LiteralPath '.env')) {
        Copy-Item -LiteralPath '.env.example' -Destination '.env'
        Write-Host 'Fill TELEGRAM_BOT_TOKEN in .env, then run this script again.'
        Start-Process -FilePath notepad.exe -ArgumentList '.env'
        return
    }
    if (-not (Test-Path -LiteralPath 'node_modules')) {
        & npm.cmd install
        if ($LASTEXITCODE -ne 0) { throw 'Dependency installation failed.' }
    }
    & node --env-file=.env src/main.js
    if ($LASTEXITCODE -ne 0) { throw 'Bot stopped. Check the message above.' }
} finally { Pop-Location }
