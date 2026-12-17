# Growth OS: qué hace hoy

**Estado: prototipo local, 17-12-2026.** Ayuda a MasterTech a elegir empresas a las que ofrecer servicios y a registrar los siguientes pasos. No es una plataforma pública ni envía mensajes automáticamente.

## Flujo completo

1. **Consigue empresas.** En modo real, abre **+ Nuevo → Importar** y busca negocios por comuna y rubro con OpenStreetMap, o carga un CSV/JSON autorizado. También puedes crear un prospecto manualmente desde **+ Nuevo**. El sistema evita duplicados y no importa teléfonos ni correos personales.
2. **Comprueba necesidades.** En la ficha de cada empresa, usa **Analizar sitio web**. Revisa señales observables (por ejemplo, errores o problemas básicos del sitio) y distingue hechos de inferencias. No presupone que una empresa necesita comprar.
3. **Prioriza.** **Prioridades** muestra empresas ordenadas por puntaje, con factores explicados. El puntaje **no es una probabilidad de venta**; requiere juicio comercial.
4. **Prepara una propuesta de contacto.** La ficha genera un **borrador** con plantilla o, si está habilitado, Gemini. Revísalo y apruébalo tú antes de cualquier contacto. El programa **no lo envía**.
5. **Registra el resultado.** Define cómo contactar de forma legítima, anota canal y fecha, mueve la empresa por el **Embudo** y programa un **Seguimiento**. Puedes registrar oportunidades y cobros posibles, que **no son pagos confirmados**.
6. **Revisa el día.** **Mi día** resume hasta cinco acciones concretas. **Empresas** permite buscar y filtrar la cartera. Las cuentas por rol están en prueba local; cada usuario solo debe ver lo autorizado.

## Qué todavía no hace

No envía WhatsApp ni correos, no negocia ni cierra ventas solo, no inventa precios, no verifica ingresos bancarios y no garantiza clientes. No está listo para que todo el equipo acceda desde Internet: faltan despliegue seguro, MFA, recuperación de cuenta y pruebas en producción. La puntuación aún no está calibrada con conversiones reales.

## De dónde obtener empresas reales

| Fuente | Cómo incorporarla |
|---|---|
| **Lista propia** de negocios, referidos o contactos autorizados | Completa un CSV con nombre, ciudad, rubro y sitio web. En **+ Nuevo → Importar** elige el adaptador genérico; la fuente queda como `csv_manual`. |
| **OpenStreetMap** | En modo real, usa **Buscar empresas reales** por comuna desde la interfaz. También admite un archivo OSM autorizado. Respeta la atribución y licencia ODbL. |
| **DENUE (INEGI, México)** | Obtén un archivo oficial y cárgalo con el adaptador `denue`; su importación real todavía requiere validación de campo. |
| **OCDS (compras públicas)** | Importa archivos autorizados con `ocds`, solo después de confirmar las condiciones de reutilización de la fuente. |

**Prueba de aceptación inmediata:** carga 20 empresas reales de Viña del Mar y Valparaíso, analiza sus sitios, revisa el orden de prioridad, prepara borradores, registra contactos y agenda seguimientos **desde la interfaz**. Trabaja con datos comerciales permitidos, sin agregar información personal innecesaria ni enviarla a GitHub.
