# Inteligencia comercial internacional — herramienta local

Herramienta local (Node ≥ 20, **sin dependencias**) para identificar empresas reales, diagnosticar su presencia digital, relacionarlas con el catálogo de MasterTech, priorizarlas con un score explicable y llevar el seguimiento comercial. Contexto: Operación Fénix (gobierno #66/#67) y Growth OS #6, #8, #9, #11. Sigue el patrón de `experiments/` (módulos `.mjs` + `node --test`).

> **Prototipo.** En GitHub solo hay datos **sintéticos**. Los datos reales viven en un archivo **cifrado fuera del repositorio**. **No envía mensajes ni automatiza contacto**: los borradores son texto para revisión humana. El score es una heurística, no una probabilidad de compra.

## Portal Growth OS
La primera interfaz de portal conserva el servidor local, con resumen, marca oficial, favicon, disposición responsive y manifest standalone. Ver [hoja de ruta y handoff](docs/PORTAL.md). No es todavía una app móvil distribuida ni un portal multiusuario remoto. Se corrigió la ficha vacía causada por la discrepancia `blockers` / `bloqueos`; la regresión se prueba ejecutando el script de la UI con DOM mínimo y API HTTP real, Gemini simulado.

## Uso operativo: solo datos reales

Desde el **17-12-2026**, el portal de MasterTech OS utiliza **únicamente cuentas individuales y una base comercial real cifrada**. Se ha retirado el arranque de demostración. Los datos sintéticos quedan exclusivamente como *fixtures* de pruebas técnicas aisladas; no se cargan al portal ni se consideran prospectos, alianzas, ingresos o actividades reales.

Desde la raíz del repositorio, en PowerShell (Windows):

```powershell
powershell -ExecutionPolicy Bypass -File experiments\market-intelligence\scripts\iniciar.ps1 -Puerto 4315
```

El programa solicitará una frase de cifrado de al menos 12 caracteres y abrirá `http://127.0.0.1:4315`. Al iniciar por primera vez, entrega un código de bootstrap para crear la cuenta de Dirección. La administración puede crear invitaciones individuales desde **Equipo**. Las cuentas persisten en una carpeta privada fuera de Git; **las sesiones no sobreviven a un reinicio** y los datos reales se guardan cifrados.

También puede iniciarse directamente desde este directorio:

```powershell
$env:MI_PASSPHRASE = Read-Host "Frase de cifrado"
node cli.mjs serve --team --real --port 4315
Remove-Item Env:MI_PASSPHRASE
```

Los demás comandos de operación requieren `--real`. Ejemplos:

```powershell
node cli.mjs webaudit --real --limit 20
node cli.mjs report --real
```

**Nunca pegues una frase de cifrado o API key en el chat, terminal compartida o repositorio.** El arranque preferido es `iniciar.ps1`, que pide la frase sin mostrarla.

### Qué es funcional y qué falta

Funciona localmente: registro e importación autorizada de empresas reales; búsqueda OpenStreetMap; análisis de sitio web limitado y no intrusivo; score heurístico explicado; borradores para revisión; etapas, seguimiento e invitaciones/roles locales. No hay envío automático de mensajes ni cierre de ventas.

**No es una intranet compartida de producción**: aún faltan desplegar y validar un servidor siempre disponible, recuperación/MFA, pruebas completas de autorización y respaldo/restauración, monitoreo, UX responsive y módulos de proyectos/tareas/horarios/GitHub. El código tiene un modo experimental detrás de Cloudflare Access, pero **no se autoriza abrirlo a colaboradores con datos reales sin las comprobaciones exigidas**. No hay despliegue verificado en `ops.mastertechg.com`.

Para pruebas automatizadas (sin operaciones comerciales): `npm test` dentro de `experiments/market-intelligence`. Las pruebas conservan fixtures ficticios aislados en carpetas temporales para evitar tocar la cartera real.

## Flujo diario sugerido
1. **Importar** relaciones propias/referidos (`--adapter generic` con mapa de columnas) y/o una fuente abierta (`denue`, `ocds`, `osm`) → ver [docs/FUENTES.md](docs/FUENTES.md) para licencias y límites.
2. **Analizar sitios** (`webaudit` o botón en la ficha): detecta necesidades observables (sin HTTPS, sin viewport, SEO básico, contacto, accesibilidad, lentitud…) como **hecho** con evidencia, o como **inferencia** marcada con `?`.
3. **Priorizar** en la pestaña *Prioritarias* (solo prestaciones *ofertables* y *habilitadas*; las *en evaluación* se señalan y requieren evaluación individual de Dirección; las *restringidas* jamás se sugieren).
4. **Registrar contacto y licitud** (canal permitido + base) y acceso al decisor → habilita `contactado`. No hay WhatsApp en frío.
5. **Oportunidad:** prestación, monto/moneda, fecha de decisión y cobro **estimados** (manuales, privados) → pestaña *Cobros posibles* (no son ingresos).
6. **Borrador** (plantilla o Gemini), **exportar** selección (CSV/JSON), **seguimientos**.

## Componentes
| Archivo | Función |
|---|---|
| `catalog.mjs` | 18 prestaciones de N04 v0.2 + CY, con estado `ofertable/habilitado/evaluacion/restringido` según la decisión operativa de Fénix (N03/N04 **EN_REVISION**, sin precios) |
| `sources.mjs`, `adapters.mjs` | Registro de fuentes (licencia, atribución, verificación) y adaptadores `generic`, `denue`, `ocds`, `osm` (leen archivos; sin red; descartan teléfonos/correos) |
| `storage.mjs` | Modo sintético (JSON en `.data/`) y modo real cifrado fuera del repo |
| `webaudit.mjs` | Análisis web no intrusivo: portada + robots.txt, UA identificable, bloqueo de IP privadas, límites de tiempo/tamaño |
| `scoring.mjs` | Score 0-100: necesidad observable 25 · encaje con catálogo/estado/mercado 20 · capacidad estimada 15 · urgencia 15 · acceso al decisor 15 · plazo 10. Cada factor es `hecho`, `declarado`, `manual` o `inferencia`; la **confianza** es el % de puntos sin inferencias |
| `store.mjs` | Importación, deduplicación (dominio o nombre+país), etapas, licitud, oportunidad, seguimientos, cobros posibles |
| `gemini.mjs` | Gemini opcional (ver abajo) |
| `server.mjs`, `ui.html` | Interfaz local: prioritarias, empresas con filtros (país, región, ciudad, industria, tamaño, etapa, oportunidad, score), seguimiento, cobros, importación, ficha con score explicado |
| `cli.mjs` | `import list show export draft stage contacto oportunidad cobros followup(s) done webaudit serve report` |

Seguridad de la interfaz: solo `127.0.0.1`, validación de `Host`, token por sesión en escrituras, CSP estricta, el cliente escribe con `textContent` (los nombres importados no pueden inyectar HTML).

## Gemini (opcional, dos modos explícitos)
Desactivado por defecto; todo el flujo funciona sin él. `GEMINI_TIER` elige el modo y **nunca se mezclan**.

**Modo gratuito** (`GEMINI_TIER=free`) — nivel gratuito de AI Studio, sin facturación:
`GEMINI_ENABLED=1`, `GEMINI_API_KEY`, `GEMINI_NO_BILLING_CONFIRMED=1` (confirmación explícita de Dirección de que el proyecto **no** tiene facturación habilitada). Presupuesto USD 0: es el único modo que lo permite, y un `GEMINI_BUDGET_USD` > 0 aquí **bloquea** el modo (use el de pago). Modelo por defecto `gemini-3.5-flash-lite`.
**Confidencialidad:** solo se envían atributos anonimizados por lista blanca (país, industria, tamaño, necesidades observables y la prestación). Nunca el nombre, el dominio, la región, la ciudad, contactos ni notas. El nombre se inserta **en local** sustituyendo el marcador `{EMPRESA}` después de validar la salida. Una segunda barrera (`identifierLeak`) revisa el texto antes de enviarlo: si detecta un identificador, no llama a la API y usa la plantilla local.

**Modo de pago** (por defecto): compuertas financieras intactas — `GEMINI_ENABLED=1`, `GEMINI_API_KEY`, `GEMINI_CREDITS_VERIFIED=1`, `GEMINI_BUDGET_USD` > 0 y precios por millón de tokens (`GEMINI_PRICE_IN_PER_M` / `GEMINI_PRICE_OUT_PER_M`, copiados de la tarifa vigente: el código no asume precios). Envía el nombre de la empresa.

**En ambos modos:** con datos reales hace falta además `GEMINI_DATA_APPROVED=1` (MTS-POL-004). Límites conservadores y configurables: `GEMINI_MAX_CALLS_MIN`, `GEMINI_MAX_CALLS_RUN`, `GEMINI_MAX_CALLS_DAY` (gratuito: 4/minuto, 3/ejecución, 20/día; pago: 15/4...5/20). Un **429** (cuota) o **503** (modelo saturado) no detiene nada: se usa la plantilla local y Gemini queda en pausa (60 s y 30 s, o lo que indique `retry-after`, con tope de 15 min). La interfaz muestra modo, modelo, solicitudes disponibles, tokens y motivos de bloqueo.

**Clave local:** `scripts\iniciar.ps1 -ConfigurarGemini` la guarda cifrada con DPAPI (solo este usuario y equipo) fuera del repositorio; no se escribe en claro ni se muestra. Para usarla: `scripts\iniciar.ps1 -GeminiGratuito`, que pide escribir `CONFIRMO` en cada arranque.

## Resultados verificados (2026-12-14, ampliado el 2026-12-15)
- `npm test` (Node v24.12.0): **77/77 PASÓ** — CSV, normalización, deduplicación, fuentes, adaptadores, cifrado, análisis web contra servidor local (robots, 5xx, inalcanzable, destinos privados), catálogo y estados, scoring v2, contacto/licitud, cobros, Gemini (simulado), API de la interfaz (Host, token, flujo completo).
- Interfaz: renderizada en Chrome headless contra datos sintéticos (lista y ficha) — captura revisada por inspección visual; **no hay prueba automatizada de DOM**.
- Modo real de extremo a extremo con un CSV DENUE **ficticio**: importa, cifra (sin texto plano en disco), rechaza clave errónea y rechaza filas sintéticas.
- Modo gratuito de Gemini (15/12/2026): 10 pruebas propias con `fetch` simulado — compuertas separadas, modelo `gemini-3.5-flash-lite`, cero gasto, anonimización, 429/503 con pausa y plantilla local, límite por minuto. Arranque real de `iniciar.ps1 -GeminiGratuito` con clave falsa guardada con DPAPI: la interfaz mostró modo gratuito, modelo y 20/20 solicitudes; sin escribir `CONFIRMO` no arranca.
- **CI: NO EJECUTADO** (el repo no tiene CI). `npm test` de la raíz sigue siendo placeholder.

## Bloqueadores y límites
1. **Ninguna descarga real probada:** el adaptador DENUE usa alias de columnas tolerantes, **no validados con una descarga real de INEGI**; OCDS/OSM probados solo con fixtures. Falta ejecutar una primera importación real y ajustar.
2. **Licencias por confirmar** (ver FUENTES.md): OCDS Chile (CC0 solo por tercero), BORME (texto de licencia sin leer), política de Overpass, términos de la API DENUE. Chile sin fuente por empresa verificada (RES solo estadístico); España sin lista de prospectos abierta (DIRCE agregado).
3. **Gemini:** autenticación y generación reales verificadas por Dirección el 15/12/2026 en PowerShell (ListModels HTTP 200; `gemini-3.5-flash-lite` HTTP 200 con 11 tokens de entrada y 7 de salida; `gemini-4-hydrogen` HTTP 503 por saturación). **Esta herramienta aún no ha llamado a la API real:** sus pruebas usan un `fetch` simulado. El modo de pago sigue sin créditos ni precios cargados.
4. **Base legal de tratamiento** (Ley 19.628/21.719, LFPDPPP, RGPD) no dictaminada: negocios de persona natural pueden contener datos personales. Requiere revisión profesional antes de operar a escala. El score, aunque explicable, no debe usarse para discriminar.
5. **Pesos del scoring sin calibrar** con resultados reales (hoy 0 prospectos calificados en #9). El análisis web es una medición única desde un equipo; no es Lighthouse ni auditoría.
6. Catálogo N04 está **EN_REVISION**: los estados reflejan la decisión operativa de Fénix (2026-12-14), **no** una ratificación general de N04; sin precios (los precios los fija Dirección).
7. Sin multiusuario, autenticación de usuarios ni integración con `apps/api`/Prisma; sin envíos (deliberado).
8. Windows: permisos del `.enc` vía `icacls` en mejor esfuerzo; sin respaldo automático fuera de `.bak`.

