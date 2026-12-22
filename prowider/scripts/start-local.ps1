$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$root = (Get-Location).Path
$data = Join-Path $root '.local-mongo'
$logs = Join-Path $root '.local-run'
New-Item -ItemType Directory -Force -Path $data, $logs | Out-Null
if (-not (Test-Path -LiteralPath '.env.local')) {
  function New-ProwiderSecret {
    return [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24)).ToLowerInvariant()
  }
  $passcode = New-ProwiderSecret
  $webhook = New-ProwiderSecret
  $cron = New-ProwiderSecret
  @(
    'MONGODB_URI=mongodb://127.0.0.1:27189/prowider?replicaSet=prowider-rs'
    "TEST_PASSCODE=$passcode"
    "WEBHOOK_SECRET=$webhook"
    "CRON_SECRET=$cron"
    'SUBSCRIPTION_AMOUNT=1000'
  ) | Set-Content -LiteralPath '.env.local' -Encoding utf8
}
$mongo = Get-Process mongod -ErrorAction SilentlyContinue | Where-Object {
  (Get-CimInstance Win32_Process -Filter "ProcessId=$($_.Id)").CommandLine -like "*$data*"
} | Select-Object -First 1
if (-not $mongo) {
  $mongo = Start-Process -FilePath (Get-Command mongod).Source -ArgumentList @(
    '--dbpath', ('"' + $data + '"'), '--port', '27189', '--bind_ip', '127.0.0.1',
    '--replSet', 'prowider-rs', '--logpath', ('"' + (Join-Path $logs 'mongo.log') + '"')
  ) -WindowStyle Hidden -PassThru
  Start-Sleep -Seconds 3
  mongosh 'mongodb://127.0.0.1:27189/?directConnection=true' --quiet --eval 'try { rs.status() } catch(e) { rs.initiate({_id:"prowider-rs",members:[{_id:0,host:"127.0.0.1:27189"}]}) }' | Out-Null
}
$mongo.Id | Set-Content -LiteralPath (Join-Path $logs 'mongo.pid')
Start-Sleep -Seconds 3
npm run seed
if ($LASTEXITCODE -ne 0) { throw 'Provider seed failed' }
$web = Get-Process node -ErrorAction SilentlyContinue | Where-Object {
  (Get-CimInstance Win32_Process -Filter "ProcessId=$($_.Id)").CommandLine -like "*$root*next*dev*"
} | Select-Object -First 1
if (-not $web) {
  $web = Start-Process -FilePath (Get-Command node).Source -ArgumentList @(
    ('"' + (Join-Path $root 'node_modules/next/dist/bin/next') + '"'), 'dev', '--webpack', '-p', '3000'
  ) -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $logs 'next.log') -RedirectStandardError (Join-Path $logs 'next-error.log')
}
$web.Id | Set-Content -LiteralPath (Join-Path $logs 'next.pid')
for ($i = 0; $i -lt 30; $i++) {
  try {
    $response = Invoke-WebRequest 'http://127.0.0.1:3000/api/providers' -UseBasicParsing -TimeoutSec 3
    if ($response.StatusCode -eq 200) { Write-Output 'Prowider is ready at http://localhost:3000/dashboard'; break }
  } catch { Start-Sleep -Seconds 1 }
}
if ($i -eq 30) { throw "Server did not respond. Check $logs" }
