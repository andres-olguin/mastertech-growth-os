# Inicia la interfaz local en modo REAL. La frase de cifrado se pide por pantalla y vive solo en este proceso.
# Uso:  powershell -ExecutionPolicy Bypass -File experiments\market-intelligence\scripts\iniciar.ps1 [-Sintetico] [-Puerto 4310]
# Compatible con Windows PowerShell 5.1 y PowerShell 7.
param([switch]$Sintetico, [int]$Puerto = 4310)
$ErrorActionPreference = "Stop"

function Read-Passphrase([string]$Mensaje) {
  $sec = Read-Host $Mensaje -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

$mi = Split-Path -Parent $PSScriptRoot
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Node.js no está instalado (se requiere v20 o superior)." }

$argumentos = @("cli.mjs", "serve", "--port", $Puerto)
$fraseLaPusoElScript = $false
if (-not $Sintetico) {
  if (-not $env:MI_PASSPHRASE) { $env:MI_PASSPHRASE = Read-Passphrase "Frase de cifrado (12+ caracteres)"; $fraseLaPusoElScript = $true }
  $argumentos += "--real"
}

$url = "http://127.0.0.1:$Puerto"
Write-Host "Interfaz en $url  (Ctrl+C para cerrar)"
# Abre el navegador unos segundos después, sin bloquear. ArgumentList: válido en 5.1 y en 7 ($using: no admite expresiones).
try { Start-Job -ScriptBlock { param($u) Start-Sleep -Seconds 2; Start-Process $u } -ArgumentList $url | Out-Null }
catch { Write-Host "No se pudo abrir el navegador automáticamente; abra $url a mano." }

Push-Location $mi
try { & node @argumentos }
finally {
  Pop-Location
  if ($fraseLaPusoElScript) { Remove-Item Env:MI_PASSPHRASE -ErrorAction SilentlyContinue }
  Get-Job | Where-Object { $_.Command -like "*Start-Process*" } | Remove-Job -Force -ErrorAction SilentlyContinue
}
