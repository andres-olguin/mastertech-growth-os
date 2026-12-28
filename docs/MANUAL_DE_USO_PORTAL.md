# Manual de uso del portal comercial MasterTech OS

Este manual explica cómo usar el portal paso a paso. Las contraseñas se entregan en privado y no aparecen en este documento.

## 1. Antes de empezar

Necesitas tres datos:

- **Dirección del portal:** la que te entregue quien administra el servidor.
- **Empresa:** el identificador de tu empresa, en minúsculas y sin espacios. Por ejemplo `mastertech`, `gran-royal` o `resonance`.
- **Usuario y contraseña:** los que te entregó tu responsable.

## 2. Entrar al portal

1. Abre la dirección del portal en tu navegador.
2. Escribe la **Empresa**, tu **Usuario** y tu **Contraseña**.
3. Pulsa **Iniciar sesión**.
4. Debe aparecer la pantalla **Mi día** con el saludo "Hola".

**Si aparece "Indique la empresa":** escribe el campo Empresa antes de entrar.

**Si el acceso falla:** revisa que la empresa esté bien escrita (sin mayúsculas ni espacios), que el usuario sea el correcto y que la contraseña no tenga errores.

**Sesión:** la sesión se cierra sola si no usas el portal durante 2 horas. También puedes cerrarla tú (paso 3).

## 3. Cerrar sesión

1. Haz clic en el círculo con tus iniciales, arriba a la derecha.
2. Elige **Salir**.

## 4. Menú principal

En la columna izquierda aparecen estas secciones:

| Sección | Para qué sirve |
|---|---|
| Mi día | Resumen: empresas por revisar, oportunidades, seguimientos de hoy |
| Prioridades | Empresas ordenadas por puntaje. Haz clic en una fila para abrir su ficha |
| Empresas | Toda la cartera, con filtros por país, industria, etapa y servicio |
| Embudo | Empresas agrupadas por etapa |
| Seguimientos | Próximos contactos agendados |
| Cobros posibles | Montos estimados registrados por Dirección |
| Alianzas | Aliados del ecosistema y derivaciones |
| Equipo | Personas del equipo e invitaciones |
| Auditoría | Historial de acciones |
| Configuración | Estado del asistente de IA |

## 5. Buscar y abrir una empresa

1. Haz clic en **Empresas**.
2. Para buscar, escribe el nombre en el cuadro **Buscar nombre, dominio, ciudad…**.
3. Para filtrar, usa los desplegables (País, Región, Ciudad, Industria, Tamaño, Etapa).
4. Haz clic en el **nombre** de la empresa para abrir su ficha.

**Importante:** haz clic en el nombre, no en la casilla de la izquierda. La casilla solo selecciona la fila para exportarla.

## 6. Ficha de una empresa

La ficha tiene estas secciones:

### 6.1 Responsable

1. En **Responsable**, elige una persona en el desplegable.
2. Pulsa **Asignar**.
3. El campo muestra el responsable asignado. Si no cambia, vuelve a abrir la ficha y revisa el campo otra vez.

### 6.2 Cómo contactar

Antes de cambiar una empresa a la etapa **Contactado**, debes completar esta sección.

1. Elige el **canal** de contacto (por ejemplo, formulario web, referido o WhatsApp entrante).
2. Escribe en **De dónde viene el contacto** (por ejemplo, "formulario público de su web").
3. Elige el tipo de **decisor**, si se conoce.
4. Pulsa **Guardar**.

### 6.3 Cambiar la etapa

1. En **Etapa y seguimiento**, elige la nueva etapa en el desplegable.
2. Escribe una nota que explique el cambio.
3. Pulsa **Cambiar**.

**Regla:** si no registraste la base de contacto y el canal (paso 6.2), la aplicación rechaza el cambio a "Contactado" con el mensaje "antes de 'contactado' registre base de licitud y canal".

Las etapas son: Nuevo, Calificado, Borrador listo, Contactado, Respondió, Diagnóstico, Propuesta, Ganado, Perdido y No contactar.

### 6.4 Agendar un seguimiento

1. En **Etapa y seguimiento**, usa el selector de fecha (el icono de calendario) y elige la fecha.
2. En **próxima acción**, escribe qué harás (por ejemplo, "llamar para presentar el servicio").
3. Pulsa **Agendar**.
4. El seguimiento aparece en **Seguimientos**.

### 6.5 Oportunidad y cobro estimado

Esta sección es privada y la usa Dirección para registrar montos estimados. Otros roles no la ven.

## 7. Alianzas

### 7.1 Agregar un aliado

1. Haz clic en **Alianzas**.
2. Pulsa **+ Agregar aliado**.
3. Escribe el nombre y completa los campos que correspondan (qué hace, qué aporta, estado del acuerdo).
4. Pulsa **Guardar**.

### 7.2 Registrar una derivación

1. En la sección **Alianzas** de la ficha de una empresa, elige el **aliado**.
2. Elige el **tipo de derivación**: MasterTech deriva al aliado, el aliado deriva a MasterTech, o propuesta conjunta.
3. Escribe **qué se deriva** y, si quieres, una nota.
4. Pulsa **Registrar derivación**.

## 8. Equipo e invitaciones

**Solo para roles con permiso de equipo (normalmente Dirección).**

1. Haz clic en **Equipo**.
2. En **Invitar colaborador**, elige el rol: Operaciones, Recursos humanos, Comercial o Lector.
3. Pulsa **Generar invitación**.
4. Aparece un código de uso único, válido durante 24 horas.
5. Entrega el código por un canal privado. La persona lo usa para crear su cuenta y define su propia contraseña.

El código solo se muestra una vez. Si se pierde, genera una nueva invitación.

## 9. Auditoría

1. Haz clic en **Auditoría**.
2. Verás las acciones realizadas: cambios de etapa, asignaciones, seguimientos, invitaciones e importaciones, con usuario y fecha.

## 10. Preguntas frecuentes

- **¿Por qué no veo una empresa?** Solo ves las empresas de tu propia empresa. Si una empresa no aparece, confirma con tu responsable.
- **¿Por qué no puedo abrir una ficha?** Solo se abren las empresas de tu empresa. Si intentas una ajena, no aparece.
- **¿Por qué no aparece el botón de invitar?** Solo lo ven los roles con permiso de equipo.
- **¿Qué significa "Sin asignar"?** Es la primera opción de la lista de responsables. Si la empresa tiene responsable, el campo muestra su nombre.

---

## Anexo técnico: cómo levantar el portal (para el equipo técnico)

Requisitos: Node.js y npm instalados.

```
npm ci
npx prisma db push --schema packages/database/prisma/schema.prisma
export SEED_PASSWORD_MASTERTECH='...'
export SEED_PASSWORD_GRAN_ROYAL='...'
export SEED_PASSWORD_RESONANCE='...'
npm run seed:tenants
npm run dev:api
```

Las contraseñas deben tener al menos 14 caracteres y se definen en el entorno de cada persona. No se guardan en el repositorio.

**Autopilot:** está apagado por defecto. Para encenderlo, el servidor debe tener `AUTOPILOT_ENABLED=1`. No lo enciendas hasta revisar la fijación a Gran Royal y el contenido de las campañas.

**Un solo proceso:** cada empresa guarda sus datos en archivos cargados en memoria. Corre una sola instancia del servidor.

**Acceso:** usa `localhost`. Si entras por una IP de red, el navegador no guardará la sesión porque la cookie es segura.
