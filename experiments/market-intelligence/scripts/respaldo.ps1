# Respaldo verificado de la base cifrada. Copia el .enc a una carpeta EXTERNA (nunca dentro de un repo) y comprueba que se puede abrir.
# Uso:  ...\scripts\respaldo.ps1 -Destino "D:\Respaldos\growth"
param([Parameter(Mandatory)][string]$Destino)
$ErrorActionPreference = "Stop"
$base = if ($env:MI_DATA_DIR) { $env:MI_DATA_DIR } else { Join-Path $env:LOCALAPPDATA "MasterTechGrowthOS" }
$origen = Join-Path $base "real-market-intel.enc"
if (-not (Test-Path $origen)) { throw "No existe la base cifrada en $origen" }
$d = (Resolve-Path -LiteralPath (New-Item -ItemType Directory -Force $Destino)).Path
for ($p = $d; $p; $p = Split-Path -Parent $p) { if (Test-Path (Join-Path $p ".git")) { throw "El destino está dentro de un repositorio Git ($p). Elija otra carpeta." } }
$copia = Join-Path $d ("real-market-intel-{0}.enc" -f (Get-Date -Format "yyyyMMdd-HHmmss"))
Copy-Item -LiteralPath $origen -Destination $copia
if ((Get-FileHash $origen).Hash -ne (Get-FileHash $copia).Hash) { throw "La copia no coincide con el original." }
if (-not $env:MI_PASSPHRASE) { $s = Read-Host "Frase de cifrado (para verificar la copia)" -AsSecureString; $env:MI_PASSPHRASE = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)) }
$mi = Split-Path -Parent $PSScriptRoot
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("mi-verif-" + [guid]::NewGuid())
New-Item -ItemType Directory $tmp | Out-Null
Copy-Item $copia (Join-Path $tmp "real-market-intel.enc")
$previo = $env:MI_DATA_DIR; $env:MI_DATA_DIR = $tmp
Push-Location $mi
try { & node cli.mjs report --real; if ($LASTEXITCODE -ne 0) { throw "La copia NO se pudo abrir con esa frase." } }
finally { Pop-Location; $env:MI_DATA_DIR = $previo; Remove-Item -Recurse -Force $tmp; Remove-Item Env:MI_PASSPHRASE -ErrorAction SilentlyContinue }
Write-Host "Respaldo verificado: $copia"
