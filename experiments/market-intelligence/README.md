# Inteligencia comercial internacional — herramienta local

Herramienta local (Node ≥ 20, **sin dependencias**) para identificar empresas reales, diagnosticar su presencia digital, relacionarlas con el catálogo de MasterTech, priorizarlas con un score explicable y llevar el seguimiento comercial. Contexto: Operación Fénix (gobierno #66/#67) y Growth OS #6, #8, #9, #11. Sigue el patrón de `experiments/` (módulos `.mjs` + `node --test`).

> **Prototipo.** En GitHub solo hay datos **sintéticos**. Los datos reales viven en un archivo **cifrado fuera del repositorio**. **No envía mensajes ni automatiza contacto**: los borradores son texto para revisión humana. El score es una heurística, no una probabilidad de compra.

## Inicio rápido
```bash
cd experiments/market-intelligence
npm test                                   # 64 pruebas
node cli.mjs import data/synthetic.csv     # demo sintética
node cli.mjs serve                         # interfaz en http://127.0.0.1:4310/
```

### Datos reales (modo `--real`)
```powershell
$env:MI_PASSPHRASE = "frase-larga-de-12+-caracteres"   # solo en el entorno; nunca se guarda
$env:MI_DATA_DIR   = "D:\privado\growth"               # opcional; por defecto %LOCALAPPDATA%\MasterTechGrowthOS
node cli.mjs import C:\descargas\denue_jalisco.csv --adapter denue --real --limit 300
node cli.mjs webaudit --real --limit 20                # 1 petición por sitio, respeta robots.txt
node cli.mjs serve --real
```
La base real es AES-256-GCM (scrypt), se **niega a escribirse dentro de un repositorio Git**, restringe permisos y guarda `.bak`. Las bases real y sintética no se mezclan (cada fuente declara su modo). **Pendiente de ti:** custodiar la frase y hacer respaldo del `.enc`.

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

## Gemini (opcional, desactivado)
Se activa **solo** si concurren: `GEMINI_ENABLED=1`, `GEMINI_API_KEY`, `GEMINI_CREDITS_VERIFIED=1` (alguien confirmó saldo y que no hay recarga automática), `GEMINI_BUDGET_USD` (tope mensual), `GEMINI_PRICE_IN_PER_M` / `GEMINI_PRICE_OUT_PER_M` (tarifa vigente copiada a mano; el código no asume precios) y, con datos reales, `GEMINI_DATA_APPROVED=1` (MTS-POL-004). Límites por ejecución (5) y día (20), tope de tokens, gasto mensual acumulado por `usageMetadata` (o peor caso), validación de salida y fallback a plantilla. Se envían solo atributos de clasificación y necesidades (sin contactos ni URLs). La UI muestra por qué está desactivado.

## Resultados verificados (2026-12-14)
- `npm test` (Node v24.12.0): **64/64 PASÓ** — CSV, normalización, deduplicación, fuentes, adaptadores, cifrado, análisis web contra servidor local (robots, 5xx, inalcanzable, destinos privados), catálogo y estados, scoring v2, contacto/licitud, cobros, Gemini (simulado), API de la interfaz (Host, token, flujo completo).
- Interfaz: renderizada en Chrome headless contra datos sintéticos (lista y ficha) — captura revisada por inspección visual; **no hay prueba automatizada de DOM**.
- Modo real de extremo a extremo con un CSV DENUE **ficticio**: importa, cifra (sin texto plano en disco), rechaza clave errónea y rechaza filas sintéticas.
- **CI: NO EJECUTADO** (el repo no tiene CI). `npm test` de la raíz sigue siendo placeholder.

## Bloqueadores y límites
1. **Ninguna descarga real probada:** el adaptador DENUE usa alias de columnas tolerantes, **no validados con una descarga real de INEGI**; OCDS/OSM probados solo con fixtures. Falta ejecutar una primera importación real y ajustar.
2. **Licencias por confirmar** (ver FUENTES.md): OCDS Chile (CC0 solo por tercero), BORME (texto de licencia sin leer), política de Overpass, términos de la API DENUE. Chile sin fuente por empresa verificada (RES solo estadístico); España sin lista de prospectos abierta (DIRCE agregado).
3. **Gemini real NO ejecutado:** faltan clave, créditos verificados y precios vigentes; modelo por defecto sin verificar.
4. **Base legal de tratamiento** (Ley 19.628/21.719, LFPDPPP, RGPD) no dictaminada: negocios de persona natural pueden contener datos personales. Requiere revisión profesional antes de operar a escala. El score, aunque explicable, no debe usarse para discriminar.
5. **Pesos del scoring sin calibrar** con resultados reales (hoy 0 prospectos calificados en #9). El análisis web es una medición única desde un equipo; no es Lighthouse ni auditoría.
6. Catálogo N04 está **EN_REVISION**: los estados reflejan la decisión operativa de Fénix (2026-12-14), **no** una ratificación general de N04; sin precios (los precios los fija Dirección).
7. Sin multiusuario, autenticación de usuarios ni integración con `apps/api`/Prisma; sin envíos (deliberado).
8. Windows: permisos del `.enc` vía `icacls` en mejor esfuerzo; sin respaldo automático fuera de `.bak`.
