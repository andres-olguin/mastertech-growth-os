# Inteligencia comercial internacional — MVP local

Herramienta local de línea de comandos (Node ≥ 20, **sin dependencias**) para ordenar y priorizar empresas, relacionarlas con el catálogo autorizado de MasterTech y llevar el seguimiento comercial. Sigue el patrón de `experiments/commercial-assistant` (módulos `.mjs` + `node --test`). Contexto: issues #6, #8, #9, #11.

> **Prototipo.** Solo datos **sintéticos** (`data/synthetic.csv`, dominios `.example`). No se guardan credenciales ni datos personales. **No envía mensajes**: los borradores son texto para revisión humana. No es evidencia de ventas, demanda ni de aislamiento multi-tenant.

## Uso

```bash
cd experiments/market-intelligence
node cli.mjs import data/synthetic.csv      # importa, normaliza, deduplica, puntúa
node cli.mjs list --min-score 70 --country CL
node cli.mjs show <id>                       # score explicado factor por factor
node cli.mjs draft <id>                      # borrador (plantilla); --gemini para opcional
node cli.mjs stage <id> contactado --note "contacto manual aprobado"
node cli.mjs followup <id> 2026-12-20 --note "enviar diagnóstico"
node cli.mjs followups --due 2026-12-31 ; node cli.mjs done <id> 2026-12-20
node cli.mjs export --min-score 70 --out seleccion.csv   # o .json, --ids a,b, --top N
node cli.mjs report
npm test equivalente:  node --test test/market.test.mjs
```

El estado vive en `.data/market-intel.json` (ignorado por Git; cambiar con `--db`).

## Qué hace

| Requisito | Implementación |
|---|---|
| Importar CSV / fuentes autorizadas | `store.mjs`: solo filas con `fuente` en la lista autorizada (`sintetico`, `csv_manual`, `directorio_publico_autorizado`); el resto se rechaza con motivo. No hay scraping. |
| Duplicados | Por dominio normalizado, o nombre sin sufijo legal + país. Fusiona fuentes, necesidades y campos faltantes; reimportar es idempotente. |
| Clasificación | País (ISO), región, ciudad, industria (vocabulario), tamaño por empleados. Sin dato explícito → `sin_dato`; nunca se adivina. |
| Presencia digital, fuentes, necesidades | Dominio, redes, fuentes con URL/nota y necesidades de vocabulario controlado (`catalog.mjs`). |
| Catálogo MasterTech | Solo los 6 servicios ya listados en el sandbox: web, tienda online, automatización, software, mantenimiento, ciberseguridad. Sin precios ni plazos. |
| Scoring explicable | `scoring.mjs`: 5 factores (necesidades 35, brecha digital 15, tamaño 15, mercado 15, evidencia 20) con puntos y razón; sin dato = 0. Heurístico, no predictivo. |
| Exportación | CSV/JSON con explicación del score; excluye `no_contactar`. |
| Borradores | `drafts.mjs`: breves, personalizados con necesidades observadas, con opt-out y aviso de revisión; se bloquean sin necesidad vinculada al catálogo o si la empresa es `no_contactar`. |
| Etapas y seguimientos | `nuevo → calificado → borrador_listo → contactado → respondio → diagnostico → propuesta → ganado/perdido/no_contactar`. `no_contactar` cancela seguimientos y es irreversible; las etapas finales no se reabren. |

Protecciones de privacidad: el importador descarta correos y teléfonos hallados en cualquier campo (con aviso) y el modelo de datos solo guarda información de empresa.

## Gemini (opcional, desactivado)

Activación explícita: `GEMINI_ENABLED=1` **y** `GEMINI_API_KEY` en el entorno, más `--gemini` en `draft`. Sin eso no hay llamadas de red.
Límites: `GEMINI_MAX_CALLS_RUN` (5), `GEMINI_MAX_CALLS_DAY` (20, contado en el estado local antes de llamar), `GEMINI_MAX_OUTPUT_TOKENS` (256), entrada ≤ 1200 caracteres, timeout 15 s. `GEMINI_MODEL` configurable (por defecto `gemini-2.5-flash`; **no verificado contra la API real**).
Solo se envían atributos de clasificación y necesidades observadas (sin contactos, URLs ni notas). La salida se valida (longitud; sin enlaces, precios, porcentajes ni promesas) y ante cualquier fallo se usa la plantilla. La clave nunca se guarda ni se imprime.

## Resultados verificados

- `node --test test/market.test.mjs` en Node v24.12.0: **22/22 pasan** (CSV, normalización, duplicados, idempotencia, fuente no autorizada, descarte de contactos, scoring, exportación, borradores, etapas/seguimientos, límites y fallbacks de Gemini con `fetch` simulado, flujo CLI completo).
- Importación de ejemplo: 12 filas → 10 empresas, 1 duplicado fusionado, 1 rechazada por fuente no autorizada, 1 aviso por contacto personal descartado.

## Límites y bloqueadores

1. **Gemini no probado contra la API real**: solo con `fetch` simulado; falta clave autorizada, confirmar modelo/cuotas y revisión de datos enviados.
2. **Pesos del scoring sin calibrar**: son supuestos de partida; requieren contraste con resultados reales (hoy 0 prospectos calificados en #9).
3. **Fuentes autorizadas**: solo hay un allowlist local. Falta definir cuáles fuentes externas están realmente permitidas (términos de uso, licencias, base legal de tratamiento por país) antes de importar datos reales.
4. **Datos reales**: requieren almacenamiento privado, acceso mínimo y política de retención (issue #6); este MVP guarda JSON en claro, solo para sintéticos.
5. **Sin multi-tenant, autenticación ni UI**; no integrado con API/Prisma de `apps/api` (decisión deliberada para el MVP: la API actual no tiene pruebas ni aislamiento verificado).
6. Clasificación de industria por palabras clave y vocabulario de necesidades acotado; borradores en español genérico, sin localización por país.
7. Contactar empresas sigue siendo manual y requiere aprobación; no hay envíos ni automatizaciones.
