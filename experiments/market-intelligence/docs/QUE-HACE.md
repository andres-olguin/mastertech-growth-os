# MasterTech OS · Comercial (Growth OS): qué funciona realmente

**Estado: 17-12-2026 · Laboratorio local, no intranet publicada.** La aplicación operativa ya no ofrece un modo ficticio. **Trabaja con empresas reales autorizadas y cuentas privadas**, pero **no se ha validado el ciclo completo en producción**.

## Qué hace hoy, de principio a fin

1. **Acceder.** Arranca desde `iniciar.ps1`, con frase de cifrado. Dirección activa su cuenta e invita a usuarios desde **Equipo**. La cuenta y los datos permanecen en el computador que ejecuta el servidor; aún no existe disponibilidad remota continua.
2. **Incorporar empresas reales.** Desde **+ Nuevo → Importar** para buscar negocios por comuna y rubro en OpenStreetMap, o subir un CSV/JSON autorizado. También puedes registrar una empresa manualmente desde **+ Nuevo**. El sistema intenta deduplicar y descarta datos de contacto personales.
3. **Analizar.** Abre una ficha y selecciona **Analizar sitio web**. Registra señales comprobables y distingue hechos de inferencias. Si no hay sitio verificable, no inventa un diagnóstico.
4. **Priorizar.** **Prioridades** ordena según seis factores explicables y un puntaje heurístico. No es una probabilidad de compra ni prueba de interés.
5. **Preparar el contacto.** Genera un borrador mediante plantilla o Gemini opcional; una persona verifica, adapta y envía el mensaje **fuera del sistema**. No se envía nada automáticamente.
6. **Registrar gestión.** Actualiza etapa y canal legítimo de contacto, responsable, seguimiento y oportunidad con moneda/fecha/monto **si existen datos proporcionados por el equipo**. «Cobros posibles» refleja previsiones, no dinero recibido.
7. **Alianzas.** Gran Royal Producciones, Resonance Solutions y Resonance Reels (aliados indicados por Dirección) aparecen con su página, logo y **perfil público investigado, con fuentes y fecha**. El acuerdo queda «Por definir» y la ficha marcada «Por confirmar» hasta que Dirección la edite; mientras tanto no se pueden registrar derivaciones con ese aliado. Un perfil público nunca se presenta como acuerdo comercial.
8. **Consultar Mi día.** Muestra hasta cinco acciones comerciales pendientes basadas en registros reales. Sin registros, aparece un estado vacío y un acceso para incorporar empresas.

## Qué NO hace todavía

No es una intranet de colaboración 24/7 en `ops.mastertechg.com`. No tiene todavía gestión integral de proyectos, tareas generales, disponibilidad, horarios ni GitHub vinculados a proyectos. Las cuentas, roles y sesiones actuales requieren revisión de seguridad, MFA, respaldo/restauración y hosting estable antes de poder invitarlas a colaboradores remotos. No envía correos ni WhatsApp ni automatiza cierres. No garantiza una venta ni inventa precios o ingresos.

## Fuentes reales e incorporación

| Fuente | Uso |
|---|---|
| **Lista propia autorizada** | Carga un CSV/JSON con empresa, ciudad, rubro y sitio web usando **Importar** (`csv_manual`). Evita teléfonos y correos personales. |
| **OpenStreetMap** | En **Importar → Buscar empresas reales**, indica comuna y rubro; requiere conexión y consulta los datos públicos disponibles con atribución ODbL. |
| **DENUE (México)** | Importa un archivo obtenido de INEGI (`denue`); la compatibilidad con descargas reales debe comprobarse con una muestra. |
| **OCDS / compras públicas** | Importa datos autorizados (`ocds`) únicamente tras comprobar licencia y formato. |

**Criterio de aceptación próximo:** 20 empresas reales y verificables de Viña del Mar y Valparaíso; importación, análisis, priorización, borrador, contacto manual y seguimiento registrados en la interfaz. Medir errores, calidad de resultados y permisos por rol. **No confundir pruebas técnicas con una implantación comercial terminada.**

Los datos ficticios permanecen exclusivamente en archivos de prueba y jamás se cargan por defecto en el portal empresarial.
