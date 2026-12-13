<#
  MyDoc: запуск демо одной командой. База, API и Expo. Телефон в той же Wi-Fi сети, что и компьютер.
    powershell -ExecutionPolicy Bypass -File .\start-demo.ps1          обычный запуск
    powershell -ExecutionPolicy Bypass -File .\start-demo.ps1 -Seed    плюс заново заполнить базу (изменения демо-данных пропадут)
    powershell -ExecutionPolicy Bypass -File .\start-demo.ps1 -Public  открыть сервер и приложение всему интернету через Cloudflare quick tunnel
  -Public: по ссылке войти под демо-учётками сможет любой. Нужен cloudflared.
  Окно не закрывать: вместе с ним остановятся API, туннели и Expo. Пока окно открыто, компьютер сам не засыпает.
  QR-код и ссылка для Expo Go выводятся в конце; адрес может меняться при каждом запуске.
#>
param([switch]$Seed, [switch]$Public)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$logs = Join-Path $env:TEMP 'mydoc-demo'
New-Item -ItemType Directory -Force $logs | Out-Null
$started = @()

function Start-Part($name, $dir, $command) {
  # cmd пишет вывод в файл: так процесс не зависит от окна и журнал можно читать на ходу
  $log = Join-Path $logs "$name.log"
  Set-Content $log '' -Encoding ascii
  $p = Start-Process cmd.exe -ArgumentList "/c $command > `"$log`" 2>&1" -WorkingDirectory $dir -WindowStyle Hidden -PassThru
  $script:started += $p
  return $p
}
function Wait-For($what, $seconds, [scriptblock]$test) {
  for ($i = 0; $i -lt $seconds; $i++) {
    $r = & $test
    if ($r) { return $r }
    Start-Sleep 1
  }
  throw "Не дождались: $what. Журналы: $logs"
}
function Test-Url($url) {
  try { return (Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 10).StatusCode -eq 200 } catch { return $false }
}
function Start-Tunnel($name, $port) {
  Start-Part $name $root "cloudflared tunnel --no-autoupdate --url http://localhost:$port" | Out-Null
  return Wait-For "адрес туннеля $name" 60 {
    $m = Select-String -Path (Join-Path $logs "$name.log") -Pattern 'https://[a-z0-9]+(-[a-z0-9]+)+\.trycloudflare\.com' | Select-Object -First 1
    if ($m) { $m.Matches[0].Value }
  }
}

try {
  foreach ($port in 4000, 8081, 8082) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Порт $port занят. Остановите прежний запуск MyDoc и повторите." }
  }
  if ($Public -and -not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
    throw 'Нужен cloudflared: winget install --id Cloudflare.cloudflared, затем откройте новое окно PowerShell.'
  }

  Write-Host '1/4 База данных...'
  $api = Join-Path $root 'apps\api'
  Push-Location $api
  $ErrorActionPreference = 'Continue' # prisma пишет обычные сообщения в stderr
  npx.cmd prisma dev --name mydoc --detach | Out-Null
  npx.cmd prisma migrate deploy | Select-Object -Last 1
  if ($LASTEXITCODE) { throw 'Не удалось подготовить базу. Проверьте DATABASE_URL в apps\api\.env' }
  if ($Seed) { npm.cmd run db:seed | Select-Object -Last 1; if ($LASTEXITCODE) { throw 'Не удалось заполнить базу' } }
  $ErrorActionPreference = 'Stop'
  Pop-Location

  Write-Host '2/4 Сервер API...'
  Start-Part 'api' $api 'npm.cmd run dev' | Out-Null
  Wait-For 'API на порту 4000' 90 { Test-Url 'http://localhost:4000/api/v1/health' } | Out-Null

  $expoArgs = '--lan'
  if ($Public) {
    Write-Host '3/4 Адреса в интернете...'
    $apiUrl = Start-Tunnel 'tunnel-api' 4000
    Start-Part 'proxy' $root 'node demo-proxy.js' | Out-Null # наружу — только сборка приложения
    $appUrl = Start-Tunnel 'tunnel-app' 8082
    $env:EXPO_PUBLIC_API_URL = "$apiUrl/api/v1"
    $env:EXPO_PACKAGER_PROXY_URL = $appUrl
    $expoArgs = '--localhost --no-dev --minify --clear' # --clear: адрес API вшит в сборку, старый кэш не годится
  }

  Write-Host '4/4 Приложение (первая сборка занимает пару минут)...'
  $env:CI = '1' # без интерактивного меню и без слежения за файлами
  Start-Part 'expo' (Join-Path $root 'apps\mobile') "npx.cmd --no-install expo start --port 8081 $expoArgs" | Out-Null
  Wait-For 'Expo на порту 8081' 120 { Test-Url 'http://localhost:8081/status' } | Out-Null

  if (-not $Public) {
    $ip = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway } | Select-Object -First 1).IPv4Address.IPAddress
    $link = "exp://${ip}:8081"
  } else {
    $link = $appUrl -replace '^https', 'exps'
    Wait-For 'ответ API через интернет' 90 { Test-Url "$apiUrl/api/v1/health" } | Out-Null
    # Собираем обе версии заранее, чтобы первый телефон не ждал
    foreach ($os in 'android', 'ios') {
      $m = Invoke-RestMethod $appUrl -Headers @{ 'expo-platform' = $os; Accept = 'application/expo+json,application/json' } -TimeoutSec 120
      if ($m -isnot [psobject] -or -not $m.launchAsset) { throw "Expo не отдал описание сборки для $os" }
      $size = (Invoke-WebRequest $m.launchAsset.url -UseBasicParsing -TimeoutSec 600).RawContentLength
      Write-Host ("    сборка {0}: {1:N1} МБ" -f $os, ($size / 1MB))
    }
  }
  Set-Content (Join-Path $logs 'link.txt') $link -Encoding ascii
  $qr = Join-Path $logs 'expo-qr.png'
  Push-Location (Join-Path $root 'apps\mobile')
  node -e "require('qrcode').toFile(process.argv[1], process.argv[2], { width: 600, margin: 3 })" $qr $link
  Pop-Location

  Write-Host ''
  Write-Host "Готово. Ссылка для Expo Go: $link" -ForegroundColor Green
  if ($Public) { Write-Host "API: $apiUrl/api/v1" }
  Write-Host "QR-код: $qr"
  Start-Process $qr
  Write-Host 'Не закрывайте это окно. Остановить: Ctrl+C'

  # Не даём компьютеру уснуть, пока работает скрипт (настройки системы не меняются)
  Add-Type -Name Power -Namespace MyDoc -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'
  while ($true) {
    [MyDoc.Power]::SetThreadExecutionState([uint32]2147483649) | Out-Null
    Start-Sleep 30
    if (-not (Test-Url 'http://localhost:4000/api/v1/health') -and -not (Get-NetTCPConnection -LocalPort 4000 -State Listen -ErrorAction SilentlyContinue)) {
      Write-Host "$(Get-Date -Format T) API остановился, запускаю снова" -ForegroundColor Yellow
      Start-Part 'api' $api 'npm.cmd run dev' | Out-Null
      Start-Sleep 30
    }
    foreach ($p in $started | Select-Object -Skip 1) {
      if ($p.HasExited -and -not $p.Reported) {
        Write-Host "$(Get-Date -Format T) Остановилась одна из частей. Журналы: $logs. Если приложение не открывается, запустите скрипт заново: адрес изменится" -ForegroundColor Red
        $p | Add-Member Reported $true
      }
    }
  }
} finally {
  foreach ($p in $started) { if (-not $p.HasExited) { taskkill.exe /PID $p.Id /T /F | Out-Null } }
}
