# Respaldo verificado de la base cifrada. Copia el .enc a una carpeta EXTERNA (nunca dentro de un repositorio) y comprueba que se puede abrir.
# Uso:  powershell -ExecutionPolicy Bypass -File experiments\market-intelligence\scripts\respaldo.ps1 -Destino "D:\Respaldos\growth"
# Compatible con Windows PowerShell 5.1 y PowerShell 7.
param([Parameter(Mandatory)][string]$Destino)
$ErrorActionPreference = "Stop"

function Read-Passphrase([string]$Mensaje) {
  $sec = Read-Host $Mensaje -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

$base = if ($env:MI_DATA_DIR) { $env:MI_DATA_DIR } else { Join-Path $env:LOCALAPPDATA "MasterTechGrowthOS" }
$origen = Join-Path $base "real-market-intel.enc"
if (-not (Test-Path -LiteralPath $origen)) { throw "No existe la base cifrada en $origen" }

$d = (Resolve-Path -LiteralPath (New-Item -ItemType Directory -Force -Path $Destino)).Path
for ($p = $d; $p; $p = Split-Path -Parent $p) {
  if (Test-Path -LiteralPath (Join-Path $p ".git")) { throw "El destino está dentro de un repositorio Git ($p). Elija otra carpeta." }
}

# Marca de tiempo con milisegundos: dos respaldos seguidos nunca se sobrescriben entre sí.
$copia = Join-Path $d ("real-market-intel-{0}.enc" -f (Get-Date -Format "yyyyMMdd-HHmmss-fff"))
if (Test-Path -LiteralPath $copia) { throw "Ya existe $copia; reintente en un instante." }
Copy-Item -LiteralPath $origen -Destination $copia
if ((Get-FileHash -LiteralPath $origen).Hash -ne (Get-FileHash -LiteralPath $copia).Hash) { throw "La copia no coincide con el original." }

$fraseLaPusoElScript = $false
if (-not $env:MI_PASSPHRASE) { $env:MI_PASSPHRASE = Read-Passphrase "Frase de cifrado (para verificar la copia)"; $fraseLaPusoElScript = $true }

# Verificación: abre la copia con la frase, en una carpeta temporal aparte (no toca la base en uso).
$mi = Split-Path -Parent $PSScriptRoot
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("mi-verif-" + [guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $tmp | Out-Null
Copy-Item -LiteralPath $copia -Destination (Join-Path $tmp "real-market-intel.enc")
$habiaDataDir = Test-Path Env:MI_DATA_DIR
$previo = $env:MI_DATA_DIR
$env:MI_DATA_DIR = $tmp
Push-Location $mi
try {
  & node cli.mjs report --real
  if ($LASTEXITCODE -ne 0) { throw "La copia NO se pudo abrir con esa frase: $copia" }
}
finally {
  Pop-Location
  if ($habiaDataDir) { $env:MI_DATA_DIR = $previo } else { Remove-Item Env:MI_DATA_DIR -ErrorAction SilentlyContinue }
  if ($fraseLaPusoElScript) { Remove-Item Env:MI_PASSPHRASE -ErrorAction SilentlyContinue }
  Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
Write-Host "Respaldo verificado: $copia"
