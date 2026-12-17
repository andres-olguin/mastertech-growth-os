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

---

## Anexo · Piloto opcional: acceso remoto con Cloudflare Tunnel + Access

**Solo con autorización expresa de Dirección.** No es la etapa 2 ni producción: sirve para que una persona autorizada (por ejemplo, Operaciones) entre a `ops.mastertechg.com` mientras se construye la plataforma compartida.

**Qué protege el código hoy:** en modo portal, cada solicitud (también la página y los recursos) debe traer un JWT válido de Cloudflare Access (firma RS256 con las llaves del equipo, AUD, emisor y vencimiento); sin él responde 403, así que un error de configuración en Cloudflare no deja el portal abierto. Además se exige la cuenta individual de MasterTech OS, cookie `Secure` y origen `https://ops.mastertechg.com`. Ver `access.mjs` y `test/access.test.mjs`.

**Riesgos y límites que Dirección acepta al habilitarlo:** depende del computador del fundador (encendido y con la terminal abierta); sesiones en memoria (se cierran al reiniciar); sin MFA propio de la aplicación (el código de Access por correo actúa como segundo factor); sin respaldo remoto automático; datos reales cifrados en ese computador; el token del conector de Cloudflare es secreto. Autorizar solo los correos necesarios y revocarlos al terminar.

Los nombres de los menús de Cloudflare pueden variar.

#### 1. Activar Zero Trust
1. Entra a dash.cloudflare.com con la cuenta donde está `mastertechg.com`.
2. Abre **Zero Trust** (también aparece como **Cloudflare One**).
3. Elige un **nombre de equipo**, por ejemplo `mastertech`. Tu dominio de equipo será `mastertech.cloudflareaccess.com`. **Anótalo.**
4. Elige el plan **Free** (USD 0, hasta 50 usuarios).

#### 2. Activar el inicio de sesión por código al correo
1. En Zero Trust: **Settings → Authentication → Login methods → Add new**.
2. Elige **One-time PIN** y guarda.

#### 3. Crear el túnel
1. En Zero Trust: **Networks → Tunnels → Create a tunnel** → tipo **Cloudflared**.
2. Nombre: `growth-os-andres`.
3. Elige **Windows** y copia el comando de instalación que te muestra. Ejecútalo en **PowerShell como administrador**. Ese comando incluye un **token secreto**: no lo compartas, no lo pegues en chats y no lo subas a GitHub.
4. Cuando el conector aparezca como **Healthy**, sigue con **Public hostname** (o **Routes → Published application**):
   - Subdomain: `ops`
   - Domain: `mastertechg.com`
   - Service: **HTTP** → `localhost:4315`
5. Guarda. Cloudflare crea solo el registro DNS de `ops.mastertechg.com`.

#### 4. Proteger el subdominio con Access
1. En Zero Trust: **Access → Applications → Add an application → Self-hosted**.
2. Nombre: `Growth OS`. Dominio: `ops.mastertechg.com`. Duración de sesión: `24 hours`.
3. Crea una **política**: Action **Allow** → Include **Emails** → tu correo y el de Isaac. Agrega más correos solo cuando corresponda.
4. Guarda. En la pestaña de la aplicación (Overview o Basic information) copia el **Application Audience (AUD) Tag**: una cadena larga de letras y números. Es un identificador, no una contraseña.

#### 5. Iniciar MasterTech OS en modo portal
En la terminal, desde la carpeta del repositorio:
```powershell
powershell -ExecutionPolicy Bypass -File experiments\market-intelligence\scripts\iniciar.ps1 -Puerto 4315 -Portal ops.mastertechg.com -AccessEquipo mastertech -AccessAud PEGA_AQUI_EL_AUD
```
Te pedirá la frase de cifrado de los datos reales. Puedes agregar `-GeminiGratuito` como siempre.

#### 6. Probar
1. Abre `https://ops.mastertechg.com`: debe pedir tu correo y un código de Cloudflare.
2. Después aparece MasterTech OS: inicia sesión con tu cuenta CEO.
3. En **Equipo**, genera una invitación con rol **Operaciones** y envíale el código a Isaac **por un canal privado**. Él entra a la misma dirección, pasa el código de Cloudflare a su correo y activa su cuenta con el código de invitación.
4. Comprobación de seguridad: abre `http://127.0.0.1:4315` en tu navegador. Debe responder **"Acceso solo a través de Cloudflare Access"**. Si en cambio se abre el portal, detén el servidor y revisa el paso 5.

#### Para apagarlo
`Ctrl + C` detiene MasterTech OS. En Zero Trust → Tunnels puedes desactivar o eliminar el túnel, y en Access → Applications quitar correos autorizados.
