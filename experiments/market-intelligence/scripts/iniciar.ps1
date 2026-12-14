# Inicia la interfaz local en modo REAL. La frase de cifrado se pide por pantalla y vive solo en este proceso.
# Uso:  powershell -ExecutionPolicy Bypass -File experiments\market-intelligence\scripts\iniciar.ps1 [-Sintetico] [-Puerto 4310]
param([switch]$Sintetico, [int]$Puerto = 4310)
$ErrorActionPreference = "Stop"
$mi = Split-Path -Parent $PSScriptRoot
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Node.js no está instalado (se requiere v20 o superior)." }
$args2 = @("cli.mjs", "serve", "--port", $Puerto)
if (-not $Sintetico) {
  if (-not $env:MI_PASSPHRASE) {
    $s = Read-Host "Frase de cifrado (12+ caracteres)" -AsSecureString
    $env:MI_PASSPHRASE = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))
  }
  $args2 += "--real"
}
Write-Host "Interfaz en http://127.0.0.1:$Puerto  (Ctrl+C para cerrar)"
Start-Job { Start-Sleep 2; Start-Process $using:("http://127.0.0.1:$Puerto") } | Out-Null
Push-Location $mi
try { & node @args2 } finally { Pop-Location; if (-not $Sintetico) { Remove-Item Env:MI_PASSPHRASE -ErrorAction SilentlyContinue } }
