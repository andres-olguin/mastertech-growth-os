# Qué hace Growth OS hoy (explicado simple)

**16-12-2026 · Una página para saber qué puedes hacer con la herramienta, qué no hace todavía y cómo probarla con empresas reales.**

## En una frase
Growth OS te ayuda a decidir **a qué empresas venderles primero y qué ofrecerles**. Toma una lista de empresas, revisa sus sitios web, detecta problemas que MasterTech puede resolver, les pone un puntaje explicado y lleva el seguimiento hasta el cobro estimado. Funciona solo en tu computador.

## Lo que hace de principio a fin
1. **Buscar empresas reales.** En «Importar», el botón «Buscar e importar» trae de OpenStreetMap los negocios de una comuna (nombre, rubro y sitio web; nunca teléfonos ni correos). Se puede filtrar por rubro y por si tienen o no sitio web. Solo funciona con datos reales.
1. **Cargar empresas.** Desde un archivo (CSV o JSON) o una por una con «Registrar prospecto». Si una empresa ya existe (mismo dominio, o mismo nombre y país), la fusiona en vez de duplicarla. Descarta teléfonos y correos personales.
2. **Revisar su sitio web.** El botón «Analizar sitio web» visita la portada una sola vez (respeta robots.txt) y anota lo que se puede comprobar: sin HTTPS, no se adapta al celular, lento, con errores, sin contacto visible, SEO básico.
3. **Cruzar con lo que vendemos.** Relaciona esas necesidades con el catálogo de MasterTech (18 servicios). Solo sugiere los que están habilitados para vender.
4. **Ponerle un puntaje de 0 a 100, explicado.** Seis factores: necesidad observable, encaje con nuestros servicios, tamaño, urgencia, acceso al decisor y plazo. En la ficha se ve de dónde sale cada punto y cuánto se apoya en hechos y cuánto en suposiciones (la «confianza»). **No es una probabilidad de compra.**
5. **Decirte qué hacer hoy.** «Mi día» muestra los seguimientos que vencen y las empresas con mejor puntaje, cada una con su próximo paso (analizar el sitio, definir cómo contactar, elegir el servicio, preparar el mensaje…).
6. **Preparar el mensaje.** Genera un borrador con plantilla o con Gemini. A Gemini no se le envía el nombre, el dominio ni la ciudad de la empresa. El texto queda para que tú lo revises y lo envíes; **la herramienta no envía nada**.
7. **Llevar el embudo.** Etapas (nuevo, calificado, contactado, propuesta…), seguimientos con fecha, responsable asignado, oportunidad con servicio, monto, moneda y fecha estimada de cobro. «Cobros posibles» suma esos montos por moneda.
8. **Alianzas del ecosistema.** Ficha de cada aliado (Gran Royal Producciones, Resonance Solutions, Resonance Reels y los que se sumen): qué hace, qué aporta a MasterTech y qué recibe, servicios, estado del acuerdo y reglas para no competir entre aliados. Desde la ficha de una empresa se registra una **derivación** (MasterTech deriva al aliado, el aliado nos deriva o propuesta conjunta) con estado e historial de quién y cuándo. Solo Dirección edita aliados; Operaciones deriva; el vendedor no ve este módulo. Los aliados no tienen acceso.
9. **Cuentas por rol (demo).** CEO, COO, RR. HH., vendedor y lector, cada uno con permisos distintos que se validan en el servidor. Por ejemplo, el vendedor solo ve sus empresas y no ve montos.

## Lo que todavía NO hace
- **No busca empresas por su cuenta.** Hay que darle la lista (archivo o registro manual).
- **No envía correos ni WhatsApp.** Prepara el texto y nada más. Es a propósito.
- **Nadie más puede entrar desde otro computador.** Las cuentas son una demo local con datos ficticios. Para que Isaac entre desde su casa falta publicarla con inicio de sesión seguro, verificación en dos pasos y recuperación de contraseña.
- **No hace cotizaciones** ni aprueba precios, contratos o pagos.
- **El puntaje no está calibrado** con ventas reales. Sus pesos son un punto de partida.

## Fuentes de empresas reales que puede importar
| Fuente | Sirve para | Estado |
|---|---|---|
| **Tu propia lista** (`csv_manual`) | Clientes, referidos, contactos de ferias, empresas que visitaste | La mejor opción para Chile hoy. Usa `data/plantilla-relaciones.csv` como formato |
| **OpenStreetMap** (`osm`) | Negocios con ubicación en una ciudad | Licencia ODbL; uso interno. Hay que descargar el archivo antes |
| **DENUE de INEGI** (`denue`) | Empresas de México por estado, actividad y tamaño | Sin probar todavía con una descarga real |
| **Compras públicas OCDS** (`ocds`) | Proveedores del Estado (ChileCompra y otros) | Licencia por confirmar antes de usarla |

Chile no tiene un directorio abierto de empresas con sitio web que esté verificado. Por eso, para Chile conviene partir con tu propia lista.

## Cómo probarlo con empresas reales (primera prueba sugerida)
1. Copia `data/plantilla-relaciones.csv` **fuera del repositorio** y llena 20 empresas reales de Viña del Mar y Valparaíso que ya conozcas: nombre, sitio web, ciudad e industria. No pongas teléfonos ni correos personales.
2. Inicia el modo real: `powershell -ExecutionPolicy Bypass -File experiments\market-intelligence\scripts\iniciar.ps1 -Puerto 4312` (te pide la frase de cifrado).
3. En **Importar**, elige el adaptador `generic` (marca las filas como lista propia, `csv_manual`), carga el archivo y revisa cuántas entraron y cuántas se rechazaron.
4. En cada empresa usa **Analizar sitio web** y mira si las necesidades detectadas coinciden con lo que tú ves.
5. Revisa **Prioridades**: si el orden te parece razonable, la herramienta sirve; si no, anota qué empresa debería estar más arriba y por qué. Eso sirve para calibrar el puntaje.

## Cómo saber si está funcionando
No por cuántas pantallas tiene, sino por una pregunta: **en una semana, te ayudó a decidir a quién escribir, qué ofrecerle y a no olvidar ningún seguimiento?** Si la respuesta es sí con 20 empresas reales, vale la pena seguir construyendo; si no, primero hay que ajustar lo que ya existe.
