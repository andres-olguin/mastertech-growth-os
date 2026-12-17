# Operación diaria (modo real)

Todo en PowerShell, desde la raíz del repositorio. Los datos reales viven **fuera de Git**, cifrados, en `%LOCALAPPDATA%\MasterTechGrowthOS` (o `MI_DATA_DIR`).

## 1. Iniciar la interfaz
```powershell
powershell -ExecutionPolicy Bypass -File experiments\market-intelligence\scripts\iniciar.ps1
```
Pide la frase de cifrado (12+ caracteres, no se muestra ni se guarda), abre `http://127.0.0.1:4310`. Siempre usa cuentas individuales y datos reales cifrados (el modo de demostración fue retirado). Solo escucha en `127.0.0.1`.

## 2. Importar relaciones, referidos y prospectos propios (prioridad de ventas)
1. Copie `data/plantilla-relaciones.csv` a una carpeta **fuera del repositorio** (p. ej. `%LOCALAPPDATA%\MasterTechGrowthOS\descargas\relaciones.csv`) y rellénela. Una fila por empresa, solo datos de la **empresa**: `nombre` es obligatorio; `pais`, `region`, `ciudad`, `industria`, `empleados`, `sitio_web` ayudan al score. `necesidades` = códigos separados por `;` (p. ej. `sin_tienda_online;cotizacion_manual`); `nota` es libre pero **no** ponga teléfonos, correos ni datos de personas.
2. Importe:
```powershell
$env:MI_PASSPHRASE = Read-Host "Frase" ; cd experiments\market-intelligence
node cli.mjs import "$env:LOCALAPPDATA\MasterTechGrowthOS\descargas\relaciones.csv" --adapter generic --real
```
Si sus columnas tienen otros nombres, use `--map mapa.json` (`{"nombre":"Empresa","ciudad":"Comuna"}`).
3. En la interfaz, en cada ficha: etapa, base de contacto y canal (obligatorios para pasar a `contactado`), oportunidad (servicio, monto, fecha de decisión y de cobro estimada).

## 3. DENUE (México): verificación y primera descarga

**Condiciones de reutilización (verificadas 2026-12-14 en el catálogo INEGI 335, "Términos de libre uso"):** permiten copiar, adaptar y **explotar comercialmente** la información como insumo de otros productos o servicios; obligan a dar crédito (`Fuente: INEGI, Directorio Estadístico Nacional de Unidades Económicas (DENUE), <fecha de descarga>`), a no alterar el sentido de los datos y a no aparentar respaldo oficial del INEGI. No dicen nada sobre mensajería o prospección; el DENUE sí publica teléfono y correo de los establecimientos, por eso **el adaptador nunca los lee** y el contacto se hace solo por canales de la lista permitida. Los términos pueden cambiar: revíselos en la página de descarga el día que descargue.

**Columnas:** el diccionario oficial (41 variables) usa `id, nom_estab, raz_social, codigo_act, nombre_act, per_ocu, entidad, municipio, localidad, telefono, correoelec, www…`; el adaptador ya usa esos nombres. Esa lista proviene del catálogo 2011-2017; **no la he contrastado con el archivo vigente** porque la descarga masiva exige un instalador o reCAPTCHA que no se automatiza ni se salta. Primer paso con su archivo real: importar 5 filas con `--limit 5` y revisar `list`; si algo sale vacío, se ajusta el alias en `adapters.mjs` (una línea).

**Minimización:** no se leen `raz_social` (puede ser el nombre de una persona física), teléfono, correo, domicilio ni coordenadas. Se guarda: nombre del establecimiento, actividad, estrato de personal, estado, municipio, sitio web y el id DENUE. Los negocios unipersonales pueden seguir siendo datos personales: no los contacte sin base legal (ver `contactBasis`).

## 4. Importación inicial de 300 empresas mexicanas
1. En el sitio de INEGI → DENUE → Descarga masiva (o consulta por actividad y entidad), descargue el CSV de **las entidades y actividades que le interesan** a una carpeta fuera del repo (`...\descargas\denue.csv`).
2. Prueba en seco (no guarda nada hasta el `--real`; use una base sintética temporal o `--limit 5` primero):
```powershell
node cli.mjs import "...\descargas\denue.csv" --adapter denue --real --limit 5
node cli.mjs list --real
```
3. Importación de 300, filtrada por ubicación, industria (prefijos SCIAN), tamaño y con sitio web (para poder analizarlo):
```powershell
node cli.mjs import "...\descargas\denue.csv" --adapter denue --real `
  --estado "Jalisco,Nuevo León,Ciudad de México" --scian 54,62,72,81 --min-emp 6 --solo-web --limit 300
```
Prefijos SCIAN útiles: `54` servicios profesionales, `62` salud, `72` restaurantes y alojamiento, `81` otros servicios, `43/46` comercio, `31-33` manufactura, `23` construcción. Los filtros se aplican **antes** del `--limit`. `--municipio` también acepta lista.
4. `node cli.mjs webaudit --real --limit 50` (una petición por sitio, respeta robots.txt) y revise la pestaña "Prioritarias".

## 5. Exportaciones con datos reales
- Toda fila exportada (CSV y JSON) lleva la columna `atribucion`, p. ej. `Fuente: INEGI, Directorio Estadístico Nacional de Unidades Económicas (DENUE), importado 2026-12-14`. Si comparte o publica datos derivados del DENUE, conserve esa columna.
- `export` en modo real **se niega** a escribir dentro de cualquier carpeta con `.git` o dentro de este repositorio. Use una ruta externa: `node cli.mjs export --real --out "$env:LOCALAPPDATA\MasterTechGrowthOS\exports\oportunidades.csv" --min-score 40`.
- El botón de exportar de la interfaz descarga por el navegador: revise que la carpeta de Descargas **no** esté dentro de un repositorio. Los CSV exportados contienen datos empresariales reales: trátelos como confidenciales.
- Red de seguridad adicional: `.gitignore` excluye `*.enc`, `*.enc.bak`, `private/` y `real-market-intel*`; antes de cada commit ejecute `git status` y no use `git add .` sin mirar.

## 6. Respaldo y recuperación de la base cifrada
**Qué hay que guardar:** (a) el archivo `real-market-intel.enc` y (b) **la frase de cifrado**, por separado (gestor de contraseñas). Sin la frase no hay recuperación posible; no existe puerta trasera.

**Respaldo (haga uno al terminar cada jornada):**
```powershell
powershell -ExecutionPolicy Bypass -File experiments\market-intelligence\scripts\respaldo.ps1 -Destino "D:\Respaldos\growth"
```
Copia el `.enc` con fecha, comprueba el hash y **abre la copia** con la frase para asegurar que es legible. Se niega a escribir dentro de un repositorio. Guarde una segunda copia en otro disco o nube **solo del archivo cifrado**.

**Recuperación:**
1. Cierre la interfaz. Si existe un `.enc` dañado, renómbrelo (`real-market-intel.enc.malo`), no lo borre.
2. Copie el respaldo elegido a `%LOCALAPPDATA%\MasterTechGrowthOS\real-market-intel.enc` (o a `MI_DATA_DIR`).
3. `$env:MI_PASSPHRASE = ...; node cli.mjs report --real`: debe mostrar el número de empresas. Si dice "clave incorrecta o archivo dañado", pruebe con el respaldo anterior.
4. Cada guardado deja además `real-market-intel.enc.bak` (estado previo): sirve si el último cambio fue un error.

**Cambiar la frase:** no hay comando; exporte a una ruta externa, cree una base nueva con otra frase (`MI_DATA_DIR` nuevo) e importe. Rotar la frase es raro; hágalo si sospecha que se filtró.

## 7. Gemini

Desactivado mientras no se configure. Hay dos modos separados; el de pago conserva todas sus compuertas financieras.

**Resultados reales verificados por Dirección (15/12/2026, PowerShell, proyecto "Default Gemini Project", nivel gratuito sin facturación):** ListModels HTTP 200; `gemini-3.5-flash-lite` HTTP 200; una generación con 11 tokens de entrada y 7 de salida; `gemini-4-hydrogen` HTTP 503 por saturación (por eso no es el modelo por defecto).

**Primera vez (guardar la clave, una sola vez por equipo):**
```powershell
powershell -ExecutionPolicy Bypass -File experiments\market-intelligence\scripts\iniciar.ps1 -ConfigurarGemini
```
Pega la clave; no se muestra en pantalla. Queda cifrada con DPAPI (solo su usuario en este equipo) en la carpeta privada, **fuera del repositorio**. Si cambia de equipo o de usuario de Windows, hay que volver a guardarla.

**Cada arranque con Gemini gratuito:**
```powershell
powershell -ExecutionPolicy Bypass -File experiments\market-intelligence\scripts\iniciar.ps1 -GeminiGratuito
```
Pide escribir `CONFIRMO` para confirmar que el proyecto **no** tiene facturación habilitada. Sin eso, no arranca en modo gratuito.

**Qué se envía y qué no.** En modo gratuito viajan solo país, industria, tamaño, necesidades observables y la prestación. **Nunca** el nombre de la empresa, el dominio, la región, la ciudad, teléfonos, correos ni notas. El nombre se inserta en local al final. Con datos reales sigue haciendo falta `GEMINI_DATA_APPROVED=1`. Si por cualquier motivo un identificador llegara al texto a enviar, la llamada no se hace y se usa la plantilla local.

**Cuotas y caídas.** Límites por defecto en gratuito: 4 por minuto, 3 por ejecución, 20 por día; ajústelos con `GEMINI_MAX_CALLS_MIN`, `GEMINI_MAX_CALLS_RUN` y `GEMINI_MAX_CALLS_DAY` según las cuotas que vea en AI Studio. Un 429 o un 503 no interrumpen el trabajo: sale la plantilla local y Gemini queda en pausa unos segundos. La pestaña **Importar** muestra modelo, modo, solicitudes disponibles, tokens consumidos y motivos de bloqueo.

**No active la facturación.** Si algún día se activa, el modo gratuito deja de ser aplicable: hay que pasar a `GEMINI_TIER=paid` con presupuesto y precios vigentes.

## 8. Decisión operativa de catálogo para Operación Fénix (propuesta de Dirección, 2026-12-14)
Habilitación comercial propuesta: **M01, M03, M04, C01, C02**, sujetos a capacidad, alcance y precio confirmado por Dirección. **M02, MS01, MS02, S01**: evaluación individual. **MS03, S02**: restringidos. **Ciberseguridad**: evaluación técnica y autorización específica. Es una decisión operativa de Fénix, **no** una ratificación general del catálogo N04. Ya está reflejada en `catalog.mjs`: `ofertable` (Technology), `habilitado` (M01, M03, M04, C01, C02), `evaluacion` (M02, MS01, MS02, S01; se sugieren con aviso y no se priorizan), `restringido` (MS03, S02, CY; nunca se sugieren).
