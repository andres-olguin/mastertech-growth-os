# Growth OS — evolución a portal empresarial
**16-12-2026 · MTS-ENG-001 · Propuesta de producto y primera entrega local; no es un despliegue.**

> **Actualización de Dirección (17-12-2026):** el modo sintético descrito en las entregas históricas de este documento queda **retirado del uso operativo**. MasterTech OS utiliza exclusivamente cuentas individuales y datos reales cifrados. Las instrucciones vigentes están en [QUE-HACE.md](QUE-HACE.md) y [DESPLIEGUE.md](DESPLIEGUE.md). Las referencias anteriores a `-Sintetico`, bases ficticias y publicación remota son historial de desarrollo, **no procedimientos autorizados para el equipo**. No se ha desplegado la intranet de producción.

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

## P0.1 — laboratorio local de cuentas y experiencia por rol (16-12-2026)
Entrega incremental sobre PR #12. No migrar ni publicar el backend histórico (`apps/api`) sin autenticar y verificar sus rutas y automatizaciones; este laboratorio está limitado al servidor experimental local.

| Rol | Identidad prevista (no creada automáticamente) | Permisos implementados en demo |
|---|---|---|
| CEO / Dirección general | Andrés | Portafolio, registro, edición, asignación, importación/exportación, finanzas, cierres, Gemini, invitaciones, desactivación, auditoría y configuración |
| COO / Operaciones | Isaac | Portafolio, registro, edición comercial sin cambiar montos/moneda/fecha de cobro ni cerrar venta, asignación, importación; cobros de consulta |
| RR. HH. | Rafael | Directorio de cuentas y su estado; sin cartera comercial, importación, configuración o auditoría |
| Comercial | Cada vendedor autorizado | Registro de prospecto propio, edición comercial permitida y seguimiento de su cartera asignada; sin información financiera, exportación, IA o administración de cuentas |
| Lector | Invitados autorizados | Lectura de cartera demo sin campos financieros; sin modificaciones, exportación o administración |

La API controla estos permisos en cada solicitud y scope por propietario, no solo el menú. El registro por usuario rechaza duplicados sin modificar al propietario previo. La asignación se reserva a CEO y COO. La auditoría local registra actor, fecha, acción y objetivo (no contiene contraseñas o códigos). No es un registro inmutable ni de cumplimiento. Las responsabilidades, participación económica y permisos de personas concretas requieren definición final de Dirección; no se generan comisiones.

### Arranque y seguridad
- `iniciar.ps1 -Sintetico -ConCuentas -Puerto 4315` desde la raíz o `node cli.mjs serve --team --port 4315` desde el experimento. Alternativamente habilitar Gemini gratuito con la confirmación habitual. No requiere cambios en la clave guardada.
- Bootstrap CEO mediante código aleatorio del proceso, una sola vez. El CEO puede invitar a otros roles con código aleatorio de uso único, vigencia 24 h, revocable. No hay invitación por correo ni contraseña impuesta.
- Contraseñas con scrypt + sal aleatoria; invitaciones almacenadas como digest; cookie local HttpOnly/SameSite Strict y sesión en memoria de 8 h, invalidadas al reiniciar/desactivar. Límite global de intentos de autenticación. No usar contraseñas reales/reutilizadas en el laboratorio. No dispone de MFA, recuperación de contraseñas o proveedor externo. No se garantiza seguridad de producción.
- `team-demo.json` y `team-accounts.json` se separan de las otras bases y viven fuera de Git en el directorio privado configurado para el modo real. Se restringe la escritura a instancias concurrentes con `team-demo.lock`. No introducir información empresarial real, ni reenviar códigos a usuarios remotos. Son archivos locales de demostración, no una base cifrada de producción. No se abre LAN ni Internet.
- La vista usa navegación lateral, saludo y tareas del día, resumen basado en datos, tabla con etiquetas legibles y score/confianza separados, barra de selección, ficha lateral, búsqueda Ctrl+K, tablero por etapas (sin drag-and-drop), menú móvil y configuración técnica exclusiva para CEO en modo equipo; los botones de próxima acción llevan al formulario correspondiente, no ejecutan comunicaciones. No hay variaciones históricas/minigráficos ficticios.

### P0.2 — orden visual y correcciones (16-12-2026)
- Corregido: el aviso de error (p. ej. contraseña corta) quedaba fijo en el panel después de crear la cuenta. Ahora los avisos son flotantes, se cierran con ×, desaparecen solos y se limpian al iniciar sesión o cambiar de sección.
- Encabezado de 60 px en una sola fila: buscador con ícono y Enter (sin botón «Ir»), estado de la IA y avatar con iniciales que abre un menú con nombre, rol y «Cerrar sesión».
- Menú lateral fijo y agrupado (Comercial, Datos, Administración) con «Registrar prospecto» como botón principal.
- «Mi día» ya no repite la tabla: muestra hasta 5 tareas (seguimientos que vencen primero) con su próximo paso.
- Tabla: etapa sin cortes, ubicación y dominio en una línea, puntaje con color por prioridad, acciones en lenguaje simple («Definir cómo contactar» en vez de «Registrar base de licitud y canal»), país con nombre, tildes.
- Ficha: nombres legibles de factores y necesidades, etapa y puntaje visibles arriba, explicación del puntaje en lenguaje simple.
- QA visual real: capturas con Chrome (Playwright) a 1366×768 y 390×844 para CEO, COO y vendedor; sin errores de consola más allá del 422 esperado de la contraseña corta de prueba. 84/84 pruebas Node v22.
- Nuevo `docs/QUE-HACE.md`: qué hace la herramienta de principio a fin, qué no hace y cómo probarla con 20 empresas reales.

### P0.3 — Alianzas y etapas (16-12-2026)
- Módulo **Alianzas** (`partners.mjs`): aliados con relación, estado del acuerdo, aportes mutuos, servicios y reglas de colaboración; derivaciones de empresas entre MasterTech y cada aliado con estado e historial; tareas «Confirmar derivación» en Mi día. Permisos `alliances` (CEO, COO) y `alliances_admin` (CEO). El vendedor no ve aliados ni derivaciones, tampoco dentro de la ficha. Datos iniciales mínimos marcados «Por completar»: los detalles reales se cargan en la app, no en el repositorio.
- Etiqueta de etapa rediseñada: pastilla con punto y color por etapa.
- QA: login fallido seguido de login correcto ya no deja el aviso visible; capturas de Alianzas para CEO y COO. 90/90 pruebas.

### P0.4 — Página propia por aliado (16-12-2026)
- Cada aliado tiene su página con su logo y sus colores (Gran Royal: dorado sobre negro con tipografía serif; Resonance Solutions y Resonance Reels: rojo sobre carbón). Logos recortados de sus perfiles públicos en `assets/partner-*.png`, servidos por la lista cerrada de `/brand/`.
- Perfil público investigado con fecha y fuentes (`PROFILES` en `partners.mjs`): qué hacen, oferta, cobertura, planes publicados, hallazgos e ideas para conversar (marcadas como sugerencias, no acuerdos). Instagram no permite lectura automática: se usaron capturas públicas.
- Los datos iniciales se refrescan con nueva investigación solo mientras nadie los haya editado en la aplicación.
- 91/91 pruebas (incluye logos servidos y rutas no permitidas); QA visual de las tres páginas sin logos rotos.

### P0.5 — Datos reales con cuentas y búsqueda en OpenStreetMap (17-12-2026)
- Las cuentas por rol funcionan con la base real cifrada (`serve --team --real`; en PowerShell, `-ConCuentas` sin `-Sintetico`). Cuentas separadas de la demo (`team-accounts-real.json`); la base real sigue cifrada, fuera de Git y con su frase de cifrado.
- `discover.mjs`: búsqueda de negocios reales por comuna y rubro en Overpass (OpenStreetMap), con filtro por sitio web, agente identificable, máximo 150 resultados, pausa de 20 s entre búsquedas y atribución ODbL. Solo en modo real; el adaptador osm descarta teléfonos y correos. Las que no tienen sitio quedan marcadas para verificar.
- QA en navegador real detectó y corrigió un error del campo de comuna (`list` es de solo lectura). 94/94 pruebas.

### P0.6 — Integración de PR #13, #15 y #16 (17-12-2026)
- Integrados en esta rama: navegación «+ Nuevo» y factores del puntaje (#13), solo datos reales y cuentas individuales (#15), investigación verificable de sitios con enlaces manuales a Google/Maps y protección de redirecciones (#16).
- Decisión de Dirección aplicada: Gran Royal, Resonance Solutions y Resonance Reels se crean también en la base real con su perfil público investigado (fuentes y fecha), acuerdo «Por definir» y ficha «Por confirmar». Se mantiene la regla de #15: no se registran derivaciones con un aliado hasta que Dirección confirme su ficha; la ficha de empresa lo explica en vez de fallar.
- Corregida la prueba de CLI que seguía usando modo ficticio (ahora corre con `--real` y frase temporal). DESPLIEGUE conserva el criterio prudente de #15 y agrega el piloto Cloudflare Tunnel + Access como anexo opcional, con riesgos y autorización de Dirección.
- 103/103 pruebas; QA en navegador real con datos reales cifrados y cuentas.

### Validación y siguientes pasos
- 84/84 pruebas Node v24.24.0; test de integración HTTP del ciclo de cuentas, roles, ámbito del comercial, campos financieros, revocación/sesión, rechazo de modo real y colisión de puerto; ejecución del script UI contra API real usando DOM mínimo. No se ejecutó PowerShell, navegador real/móvil ni Gemini real en esta entrega.
- Antes de acceso remoto: elegir identidad gestionada con invitaciones por email, MFA y recuperación; migrar a PostgreSQL con aislamiento de organizaciones y filas, auditoría durable, HTTPS/cookies Secure, backups/restauración, límites por usuario, pruebas multi-tenant y revisión de seguridad; entorno staging separado y aprobación CEO. MasterTech, Gran Royal y Resonance tendrán organizaciones independientes. No desplegar el laboratorio.
- Después: cotizaciones con plazo de 2 días y aprobación CEO de precio, flujo documental, onboarding/NDA, atribución y porcentajes, moneda y FX fechado, historial por empresa, filtros guardados, importación con vista previa, cola/caché IA y cuotas por rol, experiencia PWA instalada y móvil nativa según necesidad. Estas funciones no están implementadas por esta entrega.
