# MasterTech OS · Publicación privada en dominio corporativo

**17-12-2026 · Plan técnico, sin despliegue aprobado ni ejecutado.** La intranet debe terminar siendo accesible en **`https://ops.mastertechg.com`**. El sitio público `mastertechg.com` se mantiene independiente. **No se ha comprobado que el subdominio exista o sirva la aplicación.**

## Política operativa

- **No hay modo ficticio para colaboradores**: los únicos datos operativos permitidos son registros reales, con fuente/fecha/responsable y estados verificables. Los fixtures sintéticos permanecen únicamente en tests técnicos aislados.
- **Una cuenta por persona**, creada por invitación y con permisos comprobados desde el servidor. Prohibido compartir usuarios o claves.
- **Datos privados fuera de GitHub**; cifrado y separación por organización/proyecto, con trazabilidad.
- **No publicar el servidor experimental como producción.** Actualmente escucha en `127.0.0.1` y el almacenamiento es local; un túnel no lo transforma en servicio 24/7.
- Los aliados externos no acceden por defecto a las cuentas, clientes, acuerdos ni proyectos internos de MasterTech.

## Etapas con criterios verificables

### 1. Estabilizar el flujo comercial local real

Iniciar en Windows desde la raíz:

```powershell
powershell -ExecutionPolicy Bypass -File experiments\market-intelligence\scripts\iniciar.ps1 -Puerto 4315
```

El lanzador siempre usa cuentas individuales y almacenamiento real cifrado. Dirección crea la primera cuenta; desde **Equipo** invita a integrantes para ensayos autorizados en ese mismo entorno controlado. No usar claves reutilizadas.

**Aceptar solo si:** se pueden incorporar 20 empresas reales de Viña del Mar/Valparaíso desde la interfaz; analizar el sitio (cuando corresponda), priorizar con justificación, preparar el mensaje, registrar el contacto manual y programar seguimiento. Registrar pruebas, fallos y correcciones. Ningún prospecto, resultado o acuerdo de prueba se hace pasar por real.

### 2. Plataforma compartida de preproducción

Evolucionar el backend y la persistencia a infraestructura accesible sin depender del computador del fundador. Preparar `ops-staging.mastertechg.com` (nombre propuesto, sujeto a configuración real).

**Controles mínimos de salida:** HTTPS, MFA o acceso empresarial equivalente, recuperación y revocación de cuentas, verificación de permisos en todas las rutas, sesiones seguras, auditoría, backups/restauración ensayados, límites de abuso, datos de prueba aislados de datos empresariales reales, supervisión de disponibilidad y pruebas móviles.

La integración con Cloudflare Access o un proveedor equivalente puede servir de capa adicional, pero **no sustituye** los permisos por proyecto ni las pruebas de seguridad. Ni DNS ni Cloudflare están configurados automáticamente por editar este repositorio.

### 3. Intranet en producción

Solo con autorización expresa de Dirección y evidencia de que la etapa anterior pasó: publicar `ops.mastertechg.com`, invitar a colaboradores reales uno a uno, validar inicio/cierre de sesión, proyectos, asignaciones, horarios y trazabilidad compartida desde distintos dispositivos. La web pública no expone datos internos.

La primera versión aceptable debe permitir que una persona autorizada **entre desde su equipo, vea una tarea real, actualice su estado y que Dirección compruebe el cambio desde su propia sesión sin terminal**. Si los módulos de proyecto/tareas/horarios/GitHub aún no existen, la intranet general **no está terminada**.

## Responsabilidad y estado

- **Dirección:** autoriza proveedor, gastos, cuentas, contratos, DNS y publicación.
- **Desarrollo:** implementa cambios en ramas/PR, documenta pruebas, supervisa permisos y backups; no ejecuta despliegues sin aprobación.
- **Equipo:** solo utiliza cuentas propias habilitadas, sin aportar datos personales innecesarios.

**Estado a 17-12-2026:** código comercial local experimental con cuentas por rol y datos reales cifrados; no hay autenticación remota de producción, servidor 24/7 ni intranet integral. El PR documental y los PR funcionales continúan pendientes de integración.
