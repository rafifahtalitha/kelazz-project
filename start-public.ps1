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
<<<<<<< HEAD
Get-Process -Name 'cloudflared' -ErrorAction SilentlyContinue |
  Where-Object { $_.Path -eq $cloudflaredExe } |
  Stop-Process -Force -ErrorAction SilentlyContinue
if (Test-Path $tunnelLog) { Remove-Item $tunnelLog -Force -ErrorAction SilentlyContinue }
if (Test-Path $tunnelErrLog) { Remove-Item $tunnelErrLog -Force -ErrorAction SilentlyContinue }
=======
if (Test-Path $tunnelLog) { Remove-Item $tunnelLog -Force }
if (Test-Path $tunnelErrLog) { Remove-Item $tunnelErrLog -Force }
>>>>>>> upstream/main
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
<<<<<<< HEAD
Push-Location $frontendDir
$prevExpoOffline = $env:EXPO_OFFLINE
try {
  $prevErrPref = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  $expoUser = (& npx expo whoami 2>$null | Out-String).Trim()
  $expoLoggedIn = ($LASTEXITCODE -eq 0) -and ($expoUser -ne '') -and ($expoUser -ne 'Not logged in')
  $ErrorActionPreference = $prevErrPref

  if ($expoLoggedIn) {
    Write-Host "[3/3] Menyalakan Expo Tunnel (akun: $expoUser -> npx expo start --tunnel -c)..." -ForegroundColor Yellow
    npx expo start --tunnel -c
  } else {
    Write-Host '[3/3] Belum login Expo; menyalakan Expo Tunnel via ngrok (npx expo start --tunnel ngrok -c)...' -ForegroundColor Yellow
    # Hindari prompt login interaktif saat Expo Go meminta signed manifest (extra.eas.projectId)
    $env:EXPO_OFFLINE = '1'
    npx expo start --tunnel ngrok -c
  }
} finally {
  if ($null -eq $prevExpoOffline) {
    Remove-Item Env:EXPO_OFFLINE -ErrorAction SilentlyContinue
  } else {
    $env:EXPO_OFFLINE = $prevExpoOffline
  }
=======
Write-Host '[3/3] Menyalakan Expo Tunnel (npx expo start --tunnel -c)...' -ForegroundColor Yellow
Push-Location $frontendDir
try {
  npx expo start --tunnel -c
} finally {
>>>>>>> upstream/main
  Pop-Location
  if ($tunnelProc -and -not $tunnelProc.HasExited) {
    Stop-Process -Id $tunnelProc.Id -Force -ErrorAction SilentlyContinue
  }
}
