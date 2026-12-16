# Inicia la interfaz local. La frase de cifrado y la clave de Gemini se piden por pantalla y nunca se muestran ni se guardan en el repositorio.
# Uso:  powershell -ExecutionPolicy Bypass -File experiments\market-intelligence\scripts\iniciar.ps1 [-Sintetico] [-Puerto 4310] [-GeminiGratuito]
#       ...\iniciar.ps1 -ConfigurarGemini     Guarda la API key cifrada (DPAPI, solo este usuario y equipo) fuera del repositorio.
# Compatible con Windows PowerShell 5.1 y PowerShell 7.
#       ...\iniciar.ps1 -Sintetico -ConCuentas -Puerto 4315 -Portal portal.mastertechg.com -AccessEquipo mastertech -AccessAud <AUD>
#                                     Portal vía Cloudflare Tunnel + Access (ver docs/DESPLIEGUE.md). Solo datos sintéticos.
param([switch]$Sintetico, [int]$Puerto = 4310, [switch]$GeminiGratuito, [switch]$ConfigurarGemini, [switch]$ConCuentas,
      [string]$Portal = "", [string]$AccessEquipo = "", [string]$AccessAud = "")
$ErrorActionPreference = "Stop"

function Read-Secreto([string]$Mensaje) {
  $sec = Read-Host $Mensaje -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
function Get-CarpetaPrivada {
  $base = if ($env:MI_DATA_DIR) { $env:MI_DATA_DIR } else { Join-Path $env:LOCALAPPDATA "MasterTechGrowthOS" }
  for ($p = $base; $p; $p = Split-Path -Parent $p) {
    if (Test-Path -LiteralPath (Join-Path $p ".git")) { throw "La carpeta privada ($base) está dentro de un repositorio Git. Use MI_DATA_DIR fuera del repositorio." }
  }
  if (-not (Test-Path -LiteralPath $base)) { New-Item -ItemType Directory -Path $base -Force | Out-Null }
  $base
}
$claveGemini = Join-Path (Get-CarpetaPrivada) "gemini-api-key.dpapi"

if ($ConfigurarGemini) {
  # DPAPI: solo este usuario en este equipo puede descifrarla. La clave no se muestra ni se escribe en claro.
  $sec = Read-Host "Pegue la API key de Gemini (no se mostrará)" -AsSecureString
  if ($sec.Length -lt 20) { throw "La clave parece demasiado corta; no se guardó nada." }
  ConvertFrom-SecureString -SecureString $sec | Set-Content -LiteralPath $claveGemini -Encoding ascii
  try { icacls $claveGemini /inheritance:r /grant:r ("{0}:(R,W)" -f $env:USERNAME) | Out-Null } catch { }
  Write-Host "Clave guardada cifrada en $claveGemini"
  Write-Host "No está en el repositorio y solo este usuario puede descifrarla. Para usarla: iniciar.ps1 -GeminiGratuito"
  return
}

$mi = Split-Path -Parent $PSScriptRoot
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw "Node.js no está instalado (se requiere v20 o superior)." }

$argumentos = @("cli.mjs", "serve", "--port", $Puerto)
if ($ConCuentas) { if (-not $Sintetico) { throw "-ConCuentas requiere -Sintetico; nunca use datos reales en este laboratorio." }; $argumentos += "--team" }
if ($Portal -or $AccessEquipo -or $AccessAud) {
  if (-not $ConCuentas) { throw "-Portal requiere -Sintetico -ConCuentas." }
  if (-not ($Portal -and $AccessEquipo -and $AccessAud)) { throw "-Portal necesita también -AccessEquipo y -AccessAud (ver docs/DESPLIEGUE.md)." }
  $argumentos += @("--public-host", $Portal, "--access-team", $AccessEquipo, "--access-aud", $AccessAud)
}
$fraseLaPusoElScript = $false
$geminiLoPusoElScript = $false
if (-not $Sintetico) {
  if (-not $env:MI_PASSPHRASE) { $env:MI_PASSPHRASE = Read-Secreto "Frase de cifrado (12+ caracteres)"; $fraseLaPusoElScript = $true }
  $argumentos += "--real"
}

if ($GeminiGratuito) {
  if (-not (Test-Path -LiteralPath $claveGemini)) { throw "No hay clave guardada. Ejecute primero: iniciar.ps1 -ConfigurarGemini" }
  # Confirmación explícita de Dirección, en cada arranque y sin dejar rastro en disco.
  $resp = Read-Host "Confirme que el proyecto de Gemini NO tiene facturación habilitada (escriba CONFIRMO)"
  if ($resp -cne "CONFIRMO") { throw "Sin confirmación de Dirección: no se activa el modo gratuito." }
  # El salto de línea final rompe ConvertTo-SecureString: hay que recortarlo.
  $sec = (Get-Content -LiteralPath $claveGemini -Raw).Trim() | ConvertTo-SecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try { $env:GEMINI_API_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
  $env:GEMINI_ENABLED = "1"; $env:GEMINI_TIER = "free"; $env:GEMINI_NO_BILLING_CONFIRMED = "1"
  $geminiLoPusoElScript = $true
  Write-Host "Gemini en modo gratuito (presupuesto USD 0). Solo se enviarán atributos anonimizados."
}

$url = if ($Portal) { "https://$Portal" } else { "http://127.0.0.1:$Puerto" }
if (Get-NetTCPConnection -LocalPort $Puerto -State Listen -ErrorAction SilentlyContinue) { throw "Puerto $Puerto ocupado. Cierre la instancia anterior o elija otro puerto." }
Write-Host "Interfaz en $url  (Ctrl+C para cerrar)"
# Abre el navegador unos segundos después, sin bloquear. ArgumentList: válido en 5.1 y en 7 ($using: no admite expresiones).
try { Start-Job -ScriptBlock { param($u) Start-Sleep -Seconds 2; Start-Process $u } -ArgumentList $url | Out-Null }
catch { Write-Host "No se pudo abrir el navegador automáticamente; abra $url a mano." }

Push-Location $mi
try { & node @argumentos }
finally {
  Pop-Location
  if ($fraseLaPusoElScript) { Remove-Item Env:MI_PASSPHRASE -ErrorAction SilentlyContinue }
  if ($geminiLoPusoElScript) { Remove-Item Env:GEMINI_API_KEY, Env:GEMINI_ENABLED, Env:GEMINI_TIER, Env:GEMINI_NO_BILLING_CONFIRMED -ErrorAction SilentlyContinue }
  Get-Job | Where-Object { $_.Command -like "*Start-Process*" } | Remove-Job -Force -ErrorAction SilentlyContinue
}

