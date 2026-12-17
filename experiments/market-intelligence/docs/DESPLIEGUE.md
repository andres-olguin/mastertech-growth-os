# Growth OS en portal.mastertechg.com — plan y guía paso a paso

**16-12-2026 · Cómo dar acceso privado al equipo con el dominio oficial, por etapas y sin gastar mientras se valida.**

## Resumen
| Etapa | Qué es | Dónde corre | Datos | Costo |
|---|---|---|---|---|
| **1A · Portal con túnel** | `portal.mastertechg.com` abre el Growth OS que corre en el computador de Andrés, detrás de Cloudflare Access | Computador de Andrés (debe estar encendido) | Reales, cifrados en el computador | USD 0 |
| **1B · Portal en la nube** | Mismo portal, 24/7, en Cloudflare Workers con base de datos D1 | Cloudflare | Ficticios, luego reales | USD 0 para empezar; USD 5/mes si se superan los límites gratuitos |
| **2 · Producción** | Datos reales de prospectos, respaldos y revisión legal | Cloudflare | Reales | Según uso |

**Por qué Cloudflare:** el dominio ya está ahí, el plan gratuito de Zero Trust (Access) cubre hasta 50 usuarios, y Workers + D1 tienen plan gratuito sin "dormir" por inactividad. Supabase (Postgres) también tiene plan gratuito, pero pausa los proyectos con poca actividad durante una semana; para evitarlo hay que pagar el plan Pro (desde USD 25/mes). Se puede reconsiderar en la etapa 2.

**Las suscripciones de IA (ChatGPT Plus, Claude Pro, Gemini, Venice) no pagan hosting ni bases de datos.** Son cuentas aparte.

**Regla:** el dominio público `mastertechg.com` sigue siendo la web comercial. El portal vive en un **subdominio** separado, nunca dentro de la web pública.

---

## Etapa 1A · Ensayo con túnel (paso a paso)

**Cómo funciona.** Cloudflare Tunnel conecta tu computador con Cloudflare sin abrir puertos del router. Cloudflare Access se pone delante: antes de ver el portal, cada persona escribe su correo y recibe un código de un solo uso. Solo entran los correos que tú autorices. Después, Growth OS pide su propio usuario y contraseña, que es la segunda capa y define el rol.

**Defensa extra en el código.** En modo portal, el servidor rechaza (403) cualquier solicitud que no traiga la firma válida de Cloudflare Access, incluida la página principal. Si algo queda mal configurado en Cloudflare, el portal no se abre en vez de quedar expuesto.

**Límites de esta etapa:** el portal funciona mientras tu computador y la terminal estén encendidos, y las sesiones se cierran al reiniciar. Con datos reales, la base queda cifrada en tu computador con tu frase de cifrado; quien entra por el portal ve solo lo que su rol permite.

Los nombres de los menús de Cloudflare cambian a veces; si algo no calza, busca el equivalente.

### 1. Activar Zero Trust
1. Entra a dash.cloudflare.com con la cuenta donde está `mastertechg.com`.
2. Abre **Zero Trust** (también aparece como **Cloudflare One**).
3. Elige un **nombre de equipo**, por ejemplo `mastertech`. Tu dominio de equipo será `mastertech.cloudflareaccess.com`. **Anótalo.**
4. Elige el plan **Free** (USD 0, hasta 50 usuarios).

### 2. Activar el inicio de sesión por código al correo
1. En Zero Trust: **Settings → Authentication → Login methods → Add new**.
2. Elige **One-time PIN** y guarda.

### 3. Crear el túnel
1. En Zero Trust: **Networks → Tunnels → Create a tunnel** → tipo **Cloudflared**.
2. Nombre: `growth-os-andres`.
3. Elige **Windows** y copia el comando de instalación que te muestra. Ejecútalo en **PowerShell como administrador**. Ese comando incluye un **token secreto**: no lo compartas, no lo pegues en chats y no lo subas a GitHub.
4. Cuando el conector aparezca como **Healthy**, sigue con **Public hostname** (o **Routes → Published application**):
   - Subdomain: `portal`
   - Domain: `mastertechg.com`
   - Service: **HTTP** → `localhost:4315`
5. Guarda. Cloudflare crea solo el registro DNS de `portal.mastertechg.com`.

### 4. Proteger el subdominio con Access
1. En Zero Trust: **Access → Applications → Add an application → Self-hosted**.
2. Nombre: `Growth OS`. Dominio: `portal.mastertechg.com`. Duración de sesión: `24 hours`.
3. Crea una **política**: Action **Allow** → Include **Emails** → tu correo y el de Isaac. Agrega más correos solo cuando corresponda.
4. Guarda. En la pestaña de la aplicación (Overview o Basic information) copia el **Application Audience (AUD) Tag**: una cadena larga de letras y números. Es un identificador, no una contraseña.

### 5. Iniciar Growth OS en modo portal
En la terminal, desde la carpeta del repositorio:
```powershell
powershell -ExecutionPolicy Bypass -File experiments\market-intelligence\scripts\iniciar.ps1 -ConCuentas -Puerto 4315 -Portal portal.mastertechg.com -AccessEquipo mastertech -AccessAud PEGA_AQUI_EL_AUD
```
Te pedirá la frase de cifrado de los datos reales. Puedes agregar `-GeminiGratuito` como siempre. Para un ensayo con datos ficticios, agrega `-Sintetico`.

### 6. Probar
1. Abre `https://portal.mastertechg.com`: debe pedir tu correo y un código de Cloudflare.
2. Después aparece Growth OS: inicia sesión con tu cuenta CEO.
3. En **Equipo**, genera una invitación con rol **Operaciones** y envíale el código a Isaac **por un canal privado**. Él entra a la misma dirección, pasa el código de Cloudflare a su correo y activa su cuenta con el código de invitación.
4. Comprobación de seguridad: abre `http://127.0.0.1:4315` en tu navegador. Debe responder **"Acceso solo a través de Cloudflare Access"**. Si en cambio se abre el portal, detén el servidor y revisa el paso 5.

### Para apagarlo
`Ctrl + C` en la terminal detiene Growth OS. El túnel queda instalado como servicio de Windows; si quieres cortarlo del todo, en Zero Trust → Tunnels puedes desactivarlo o eliminarlo.

---

## Etapa 1B · Portal en la nube (siguiente desarrollo)
Objetivo: que funcione 24/7 sin depender de tu computador, con los datos compartidos al instante entre el equipo.

- **Servidor:** adaptar `server.mjs` al formato de Cloudflare Workers (la lógica de negocio, el puntaje y las pruebas se mantienen).
- **Base de datos:** Cloudflare D1 (SQL). El plan gratuito permite bases de hasta 500 MB y recuperación de hasta 7 días atrás (Time Travel); el plan pagado amplía límites.
- **Inicio de sesión:** Cloudflare Access pasa a ser la identidad principal: el correo verificado se asocia a la cuenta y al rol en Growth OS. Así no hay contraseñas propias que guardar ni recuperar, y se puede sumar inicio con Google más adelante.
- **Publicación automática:** cada cambio aprobado en `main` se publica solo desde GitHub.
- **Antes de pasar:** pruebas de permisos por rol contra la base nueva, respaldos verificados (restaurar una copia de prueba) y un entorno de ensayo separado (`portal-staging.mastertechg.com`).

## Etapa 2 · Producción con datos reales
- Revisión profesional de la base legal del tratamiento de datos de prospectos (Chile y otros países) antes de operar a escala.
- Respaldos automáticos fuera de Cloudflare, registro de auditoría que no se pueda borrar, alertas de acceso.
- Espacios separados para Gran Royal y Resonance si se suman (organizaciones independientes, no cuentas dentro de MasterTech).

## Lo que debe hacer cada uno
| Quién | Qué |
|---|---|
| Andrés | Crear y administrar las cuentas de Cloudflare; aprobar correos autorizados; custodiar el token del túnel; decidir cuándo pasar a 1B y 2 |
| Desarrollo | Mantener el código, las pruebas y esta guía; no publicar datos reales sin aprobación de Dirección |
