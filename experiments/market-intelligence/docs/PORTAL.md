# Growth OS — evolución a portal empresarial
**16-12-2026 · MTS-ENG-001 · Propuesta de producto y primera entrega local; no es un despliegue.**

## Dirección
MasterTech es la organización principal, propietaria del núcleo de inteligencia comercial y automatización. Gran Royal es candidato a piloto separado; Resonance es un asociado independiente cuya incorporación requiere acuerdo. Cada negocio mantiene sus clientes, marca, presupuestos, catálogo, permisos, datos y reglas de atribución. Reportes agregados solo autorizados. No se asume un acuerdo comercial adicional.

El referente funcional descrito por Dirección es una plataforma que organiza negocios territorialmente y automatiza comunicaciones y respuestas. No se conoce su arquitectura ni se dispone de código o evidencia suficiente para afirmar superioridad actual. Growth OS se desarrolla con diseño propio. Objetivo: mejorar cobertura geográfica, calidad de prospectos, trazabilidad, control de costos, productividad, experiencia móvil y conversión medida.

## Entrega incremental
| Fase | Alcance | Criterio de aceptación |
|---|---|---|
| P0 — local funcional | Ficha, borrador Gemini/plantilla, cuota, navegación, panel ejecutivo, marca, responsive y manifest | Sin errores de ficha; flujo completo con datos sintéticos; sin envío externo ni facturación |
| P1 — prospección | Importación autorizada por país/región/ciudad, deduplicación, auditoría web y scoring explicable; primeras muestras reales segregadas | Fuente, fecha, licencia, evidencia y calidad verificadas; 10 prospectos manualmente calificados |
| P2 — CRM | Kanban, historial, tareas, responsables, reuniones, cotizaciones aprobadas, embudo y cobros conciliados | Un prospecto sigue todo el ciclo sin pérdida de contexto ni inventar precios; KPIs con denominadores |
| P3 — portal seguro | Evolucionar apps/api y Prisma del repositorio, API versionada, autenticación, roles, tenants con aislamiento server-side, auditoría y backups. HTTPS y entorno de staging; revisión de permisos y seguridad | Acceso cross-tenant denegado; pruebas de roles/backup; aprobación de Dirección antes de producción |
| P4 — aplicación | Web responsive instalable sobre HTTPS, PWA sin caché de datos privados; después Android/iOS según necesidad real (evaluar Capacitor) | Pruebas en 320/360/390/768/1366 px, Redmi y Samsung; gestión de sesión y revocación |
| P5 — automatización comercial | Investigación y generación IA con adaptadores; bandeja de aprobación; correo y WhatsApp Business mediante API oficiales, opt-out, consentimiento, límites, respuestas, handoff humano | Automatización no envía fuera del permiso y no decide precios, pagos o contratos; métricas de conversión y coste |
| P6 — ecosistema | Piloto Gran Royal, después evaluar Resonance; configuración y atribución de referidos por tenant; medios/contenidos y marketing conectados por API | Acuerdo, aislamiento, trazabilidad de oportunidades, atribución y resultados separados |

Prioridad inmediata: resolver el flujo UI + generación **real** con Gemini en base sintética; comprobar cuota y facturación en AI Studio; iniciar prospección autorizada en mercados Chile y México y preparar España/ampliación. No comprar infraestructura, créditos o herramientas sin aprobación.

## Identidad y límites
Recursos oficiales de `andres-olguin/mastertech-website` (rama main): `images/brand/mastertech-lockup-dark-v1-480.png`, `mastertech-m-v1-{32,192,512}.png`, `public/fonts/montserrat-latin-var.woff2` y `Montserrat-OFL.txt`; tokens de `public/mt3.css` (#071229, #0a1838, #2bc8f5, Montserrat). Archivos locales, sin llamadas externas de marca. El manifest expresa identidad y modo standalone; aún no hay app móvil distribuida, HTTPS remoto, autenticación ni multiusuario. El servicio conserva 127.0.0.1, nonce, token, CSP y no-store en API. No abrir puerto a LAN ni publicar el servidor experimental. No se implementa service worker ni cache de CRM.

## Handoff del P0
- Base: PR #12, HEAD anterior `5a6e2c9`; alcance `experiments/market-intelligence/` únicamente. Sin modificar contratos de negocio, facturación ni datos.
- Defecto: UI buscaba `S.gemini.blockers`; API expone `S.gemini.bloqueos`. Lanzaba TypeError al construir botón, dejando la ficha en blanco. Corregido + manejo de carga/error, selección asíncrona, control de doble clic en borrador y actualización cuota.
- Panel resumen basado en API (no KPIs inventados); filtros/listado/seguimientos/cobros/importación conservados. Marca, favicon, assets y manifest servidos por whitelist.
- Pruebas: suite Node y prueba de integración de script DOM mínimo con servidor HTTP + Gemini simulado. Chromium no ejecutable en entorno; QA de navegador y dispositivos físicos **pendiente**. No se realizó generación real con la clave de Dirección ni se verificaron cargos.
- Siguiente paso de Dirección: actualizar rama sin merges, ejecutar tests, iniciar `-GeminiGratuito -Sintetico`, abrir Transportes Demo, generar un solo borrador, observar fuente/tokens/cuota. Si se confirma, registrar resultado en PR. No contactar empresa real.
