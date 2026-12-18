# MasterTech OS · Investigación empresarial verificable y ventas asistidas

**17-12-2026 · Contrato funcional v0.1 · En desarrollo, no publicado.**

## Objetivo operativo
Cada empresa descubierta por Growth OS debe convertirse en una **ficha comercial respaldada por fuentes**, no en un perfil fabricado. El usuario podrá investigar, contrastar, explicar por qué sería cliente objetivo, preparar una gestión comercial permitida y registrar todo su seguimiento desde el navegador. **«Todos los datos» significa todos los datos relevantes, disponibles y obtenidos lícitamente; no es posible garantizar datos inexistentes, privados o de acceso restringido.**

## Funcionamiento real por fuente

| Conector | Qué aporta | Regla |
|---|---|---|
| OpenStreetMap / listas propias | Descubrimiento, clasificación, sitio web y ubicación cuando conste | Origen, licencia, fecha y duplicados. No inferir que no tiene web si OSM no la registra. |
| Sitio oficial (parcialmente implementado) | Portada, descripción, enlaces sociales, página de contacto, imagen OG del mismo origen, observaciones técnicas | Solo páginas públicas, robots.txt, límites de tamaño/tiempo/redirecciones; mostrar fuente, fecha y evidencia. Sin copiar fotos al repo ni extraer teléfonos/correos personales. |
| Google Places API (pendiente de credenciales/aprobación) | Búsqueda por nombre/ubicación, información reciente del negocio, enlaces y fotografías autorizadas por Google | Solo mediante API oficial y consulta solicitada, con field masks, cuotas y atribuciones. **No integrar datos protegidos de Google en una base persistente de prospección ni derivar score a partir de contenido de Google sin evaluar términos.** No almacenar fotos o sus nombres en caché; place ID tiene excepción. |
| Buscador web configurable (pendiente) | Noticias, menciones y páginas oficiales adicionales | Proveedor contratado/autorizado, fuente y fecha por hallazgo, filtros de licencia y calidad; no scraping de resultados de Google. Custom Search JSON API requiere transición anunciada para 01-01-2027. |
| IA (parcial) | Análisis e hipótesis comerciales y borrador | Entradas con datos pertinentes autorizados; cada afirmación debe apuntar a evidencia o aparecer explícitamente como hipótesis. No inventar clientes, facturación, necesidades, decisores o precios. |

## Modelo de ficha

- **Identidad:** nombre, país/comuna y sitio o «No verificado», rubro, descripción publicada, fuente y última comprobación.
- **Presencia digital:** sitio, página de contacto, redes enlazadas desde el sitio, imágenes originales solo como referencias permitidas, señales técnicas comprobadas.
- **Diagnóstico:** hallazgo, categoría, severidad, fecha, evidencia, grado (hecho/inferencia), limitación de la prueba.
- **Encaje comercial:** prestaciones habilitadas del catálogo oficial, correspondencia con hallazgos, criterios económicos conocidos vs desconocidos, razón de priorización y factores de incertidumbre. **Sin probabilidad inventada de compra.**
- **CRM:** estado, propietario, canal autorizado, base de contacto, mensaje aprobado, fecha de interacción, respuesta, próximo seguimiento, bloqueo, rechazo/opt-out y resultados reales.
- **Auditoría:** creador, fuente, fecha de cada cambio, verificación, errores de API y costo del conector cuando se habilite.

## Reglas de contacto

1. **El sistema prepara, no envía automáticamente por defecto.** El colaborador revisa y aprueba; Dirección controla campañas, precios, contratos y pagos.
2. Correos, formularios y WhatsApp solo mediante canales oficiales/permitidos, con legitimidad documentada, límites, opt-out e historial de consentimientos cuando corresponda.
3. No se adquieren listas de datos personales, no se eluden bloqueos, no se obtienen credenciales de empresas ni se automatiza spam.
4. Una oportunidad no se marca «ganada» sin evidencia de aceptación. Un «cobro posible» no equivale a pago conciliado.
5. Los datos de clientes/aliados permanecen en sus respectivos espacios, salvo derivaciones expresamente autorizadas.

## Seguridad e integración

- Motor de investigación en backend, no navegador con llaves API. Restricciones DNS/SSRF, redirecciones, robots.txt y límites de consulta. No rastrear toda Internet sin límites.
- Google Places y servicios de búsqueda requieren aprobación de credenciales, facturación y cuota; claves exclusivamente en almacén de secretos fuera de Git.
- Acceso interno a través de una infraestructura central con cuentas individuales y permisos por proyecto/cliente. No publicar el servidor local como producción.
- Información de Google debe mostrarse conforme a políticas y atribuciones vigentes: https://developers.google.com/maps/documentation/places/web-service/policies
- Revisar legislación chilena vigente antes de ampliar tratamiento de datos personales: Ley 21.855 (23-11-2026) modificó la entrada en vigor de Ley 21.719 al 15-10-2027; siguen aplicando las reglas vigentes en cada fecha/jurisdicción. No es asesoría jurídica.

## Entrega incremental, con verificación

**E1 — En desarrollo:** registro real sin etiqueta sintética; enriquecer la ficha desde el sitio registrado con enlaces, imagen y evidencia; mostrar la razón concreta de oportunidad; permitir abrir búsquedas manuales en Google y Google Maps sin API ni extracción de resultados; testear rutas y límites.

**E2 — Pendiente:** investigación ampliada bajo demanda con proveedores web autorizados, control de fuentes y discrepancias; administración de cuotas/costos y resultados parciales.

**E3 — Pendiente:** Google Places en modo lectura en vivo, con credenciales corporativas aprobadas, atribuciones y almacenamiento compatible con condiciones; integración visual según diseño oficial.

**E4 — Pendiente:** bandeja comercial con canales de contacto autorizados, seguimiento desde la aplicación, tareas y responsables compartidos. Automatización de envíos solo tras consentimientos, políticas y controles.

**E5 — Pendiente:** despliegue seguro en `ops.mastertechg.com`, monitoreo, cuentas remotas, backups/restauración y pruebas de roles, móvil y permisos entre organizaciones.

**Prueba de aceptación:** 20 empresas auténticas de Viña del Mar/Valparaíso. Para cada una: fuente, fecha, ficha real y vacíos claramente identificados; diagnóstico cuando tiene web; justificación revisable; borrador; contacto humano con licitud y seguimiento. Evaluar cuántos datos efectivamente se pudieron comprobar, no inventar para completar tarjetas.

**Referencias oficiales:** https://developers.google.com/maps/documentation/places/web-service/text-search · https://developers.google.com/maps/documentation/places/web-service/place-photos · https://developers.google.com/custom-search/v1/overview · https://www.bcn.cl/leychile/navegar?idNorma=1230520
