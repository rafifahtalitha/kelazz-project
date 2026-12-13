$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $root 'backend'
$frontendDir = Join-Path $root 'frontend'
$envFile = Join-Path $frontendDir '.env'
$cloudflaredExe = Join-Path $root 'cloudflared.exe'
$tunnelLog = Join-Path $env:TEMP 'kelazz-tunnel.log'

Write-Host '=== Kelazz Public Mode (Cross-Network) ===' -ForegroundColor Cyan

# 1. Pastikan backend berjalan di port 3000
$listening = netstat -ano | Select-String ':3000\s+.*LISTENING'
if (-not $listening) {
  Write-Host '[1/3] Menyalakan Backend Server (port 3000)...' -ForegroundColor Yellow
  Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$backendDir'; npm start"
  Start-Sleep -Seconds 3
} else {
  Write-Host '[1/3] Backend Server sudah berjalan di port 3000.' -ForegroundColor Green
}

# 2. Jalankan Cloudflare Quick Tunnel (atau fallback localtunnel)
$tunnelErrLog = Join-Path $env:TEMP 'kelazz-tunnel-err.log'
if (Test-Path $tunnelLog) { Remove-Item $tunnelLog -Force }
if (Test-Path $tunnelErrLog) { Remove-Item $tunnelErrLog -Force }
$tunnelProc = $null
$tunnelUrl = $null

if (Test-Path $cloudflaredExe) {
  Write-Host '[2/3] Membuka Cloudflare Quick Tunnel untuk port 3000...' -ForegroundColor Yellow
  $tunnelProc = Start-Process -FilePath $cloudflaredExe `
    -ArgumentList @('tunnel', '--url', 'http://127.0.0.1:3000', '--no-autoupdate') `
    -RedirectStandardOutput $tunnelLog `
    -RedirectStandardError $tunnelErrLog `
    -PassThru -WindowStyle Hidden

  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 1
    $content = (Get-Content $tunnelLog -Raw -ErrorAction SilentlyContinue) + "`n" + (Get-Content $tunnelErrLog -Raw -ErrorAction SilentlyContinue)
    if ($content -match '(https://[a-zA-Z0-9-]+\.trycloudflare\.com)') {
      $tunnelUrl = $Matches[1]
      break
    }
  }
} else {
  Write-Host '[2/3] Membuka localtunnel untuk port 3000...' -ForegroundColor Yellow
  $tunnelProc = Start-Process -FilePath 'cmd.exe' `
    -ArgumentList "/c npx --yes localtunnel --port 3000 > `"$tunnelLog`" 2>&1" `
    -PassThru -WindowStyle Hidden

  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 1
    if (Test-Path $tunnelLog) {
      $content = Get-Content $tunnelLog -Raw -ErrorAction SilentlyContinue
      if ($content -match '(https://[a-zA-Z0-9-]+\.loca\.lt)') {
        $tunnelUrl = $Matches[1]
        break
      }
    }
  }
}

if (-not $tunnelUrl) {
  Write-Host 'Gagal mendapatkan URL tunnel publik. Cek koneksi internet Anda.' -ForegroundColor Red
  if ($tunnelProc -and -not $tunnelProc.HasExited) { Stop-Process -Id $tunnelProc.Id -Force }
  exit 1
}

Write-Host "Tunnel Backend Aktif: $tunnelUrl" -ForegroundColor Green
Set-Content -Path $envFile -Value "EXPO_PUBLIC_API_URL=$tunnelUrl" -Encoding UTF8
Write-Host "Updated $envFile -> EXPO_PUBLIC_API_URL=$tunnelUrl" -ForegroundColor Green

# 3. Jalankan Expo dengan --tunnel agar bisa diakses dari jaringan mana saja
Write-Host '[3/3] Menyalakan Expo Tunnel (npx expo start --tunnel -c)...' -ForegroundColor Yellow
Push-Location $frontendDir
try {
  npx expo start --tunnel -c
} finally {
  Pop-Location
  if ($tunnelProc -and -not $tunnelProc.HasExited) {
    Stop-Process -Id $tunnelProc.Id -Force -ErrorAction SilentlyContinue
  }
}
