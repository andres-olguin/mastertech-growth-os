# Fuentes empresariales — investigación (2026-12-14)

> Investigación **de escritorio** (búsquedas web del 2026-12-14). **No es dictamen legal**. Cada fuente debe revisarse con los términos vigentes antes de cargar datos reales; el estado "verificado" aquí significa "leído en resultado de búsqueda", no "validado con asesoría". Marco interno: MTS-PRIV-001 (Ley 19.628 vigente; Ley 21.719 con entrada en vigor prevista 1-dic-2026 y prórroga en trámite al 3-nov), MTS-POL-004, MTS-POL-012, Operación Fénix v0.3 §6 y adenda (prohibido: scraping prohibido, compra de listas, evasión de restricciones, spam; WhatsApp en frío detenido por incidencia #49).

## Principios de uso (válidos para toda fuente)
1. **Empresa, no persona.** El importador descarta teléfonos y correos; no se almacenan datos de contacto de personas. Los negocios de persona natural pueden contener datos personales (nombre del titular): se tratan como datos personales y solo en la base real cifrada.
2. **Ninguna fuente es permiso de contacto.** Estar en un directorio no habilita contactar. Antes de pasar a `contactado` hay que registrar base de licitud y canal (`contacto`), y respetar opt-out.
3. **Sin scraping masivo.** Los adaptadores leen archivos que el usuario obtuvo legítimamente (descarga oficial, API con su propia clave, exportación). El análisis web (`webaudit`) hace una petición por sitio, respeta `robots.txt` y no rastrea.
4. **Procedencia siempre**: cada registro guarda fuente, licencia y fecha de importación.

## Resultados por país

| País | Fuente | Qué aporta | Licencia / condiciones (hallazgo) | Estado | Adaptador |
|---|---|---|---|---|---|
| México | **DENUE – INEGI** (API con token y descargas) | Establecimientos: nombre, actividad, estrato de personal, ubicación, sitio de internet cuando existe (+ teléfono/correo, que **no** se leen) | "Términos de libre uso": copiar, distribuir, adaptar y reordenar, **citando a INEGI** y sin alterar metadatos; INEGI puede modificar los términos. No se confirmó texto explícito que vincule la API a esos términos ni límites de consulta | **Mejor fuente inicial.** Parcial | `denue` |
| Chile | **ChileCompra / Mercado Público (OCDS)** | Empresas que **ya venden al Estado** (proveedores/oferentes), región/comuna | OCDS bajo CC0 según Open Contracting Partnership (tercero); **no** confirmado en página oficial. API reportada lenta; en transición a nueva API (2025–26) | Pendiente de confirmar licencia oficial. Sesgo: solo proveedores del Estado | `ocds` |
| Chile | Registro de Empresas y Sociedades (Min. Economía) | Solo se halló **informes estadísticos PDF mensuales**; no se halló dataset por empresa ni licencia en datos.gob.cl | Sin conjunto utilizable verificado | **No usar** hasta verificar | — |
| Chile | SII | No se investigó el detalle: en general publica estadísticas agregadas; **no** asumir lista por empresa | Pendiente | Pendiente | — |
| España | **DIRCE – INE** | Solo datos **agregados** (nº de empresas por actividad/tamaño/provincia); la Ley 12/1989 impide difundir datos personales | Estadística: sirve para dimensionar mercado, **no** como lista de prospectos | No es fuente de leads | — |
| España | **BORME – BOE** (API REST `/datosabiertos/api/borme/sumario/{fecha}`, JSON/XML) | Actos inscritos en el Registro Mercantil (constituciones, etc.) desde 2009 | "Cualquier reutilización implica aceptar la licencia publicada en la sede electrónica": **texto no leído** | Pendiente: leer licencia y validar formato antes de construir adaptador | — (futuro) |
| Global (todas las Américas y España) | **OpenStreetMap** (exportación Overpass) | Negocios mapeados con `name`, `website`, ciudad, categoría. Cobertura muy irregular | **ODbL**: atribución "© OpenStreetMap contributors"; uso interno sin republicar la base está permitido; si se publicara una base derivada, debe ser ODbL. Política de uso de Overpass **no leída**: usar consultas pequeñas | Parcial | `osm` |
| Todos | **Relaciones propias, referidos y entrantes** (CSV propio) | Los mejores leads: ya existe relación o interés | Responsabilidad de quien carga: base de licitud y opt-out por empresa | Permitido | `generic` / `csv` |

**Ampliación a toda América:** el adaptador `ocds` es reutilizable donde el gobierno publique contrataciones en formato OCDS (varios países de la región lo hacen: verificar caso a caso), y `osm` es global. Para cada país nuevo, repetir: fuente oficial → licencia → campos → adaptador/mapa.

## Recomendación operativa para los próximos días
1. **Primero** cargar relaciones existentes, prospectos con interés y referidos (CSV propio): son contactables con base clara.
2. **México (DENUE):** descargar una ciudad/actividad concreta (p. ej. una entidad + actividades de comercio/servicios), importar con `--adapter denue --limit`, y filtrar por los que tienen sitio web → `webaudit`.
3. **Chile:** `ocds` (proveedores del Estado por región) tras confirmar licencia; complementar con relaciones propias.
4. **España:** `osm` por ciudad/categoría para comenzar; BORME solo tras leer su licencia.
5. Mantener la meta en perspectiva: Fénix pide ~20 oportunidades/día con 10 contactos **autorizados**; se prefiere calidad y evidencia sobre volumen.

## Fuentes consultadas
- INEGI, API del DENUE: https://www.inegi.org.mx/servicios/api_denue.html · Términos de uso: https://www.inegi.org.mx/inegi/terminos.html
- ChileCompra, datos abiertos/API OCDS: https://www.chilecompra.cl/datos-de-licitaciones-para-el-desarrollo-de-aplicaciones/ · Open Contracting (CC0 reportado): https://data.open-contracting.org/en/publication/144
- Min. Economía, informes RES: https://www.economia.gob.cl (PDF mensuales)
- BOE, datos abiertos BORME: https://boe.es/datosabiertos/faq/borme.php · https://www.boe.es/datosabiertos/documentos/APIsumarioBORME.pdf
- INE, DIRCE: https://ine.es/dynt3/metadatos/es/RespuestaDatos.htm?oe=30203
- OpenStreetMap, licencia y atribución: https://www.openstreetmap.org/copyright · https://osmfoundation.org/wiki/Licence_and_Legal_FAQ
