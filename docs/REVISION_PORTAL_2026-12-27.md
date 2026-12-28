# Revisión del portal comercial — 27 de diciembre de 2026

Rama: `feat/backend-auth-multitenant-2026-12-19` (sin fusionar).

## 1. Contexto

Al probar el portal, dos empresas (MasterTech y Gran Royal) veían la misma cartera de prospectos. Este documento resume las correcciones hechas, las pruebas realizadas y lo que queda pendiente.

## 2. Cambios en el código

Commits en la rama (ya subidos a GitHub):

| Commit | Descripción |
|---|---|
| `5a64af8` | Aislamiento por empresa, acceso con empresa, cookies seguras, cierre por inactividad, autopilot manual |
| `8213a67` | Script `npm run seed:tenants` para crear las empresas de prueba y su CEO |

Cambio pendiente de revisión (sin commit):

- Interruptor del autopilot: `AUTOPILOT_ENABLED=1` es necesario para encenderlo. Sin esa variable, `POST /api/autopilot/start` responde 423.
- Archivos: `apps/api/src/autopilot.ts`, `apps/api/src/index.ts`, `apps/api/test/autopilot.test.ts`.

## 3. Pruebas automáticas

| Suite | Resultado |
|---|---|
| Módulo comercial (`experiments/market-intelligence`) | 109 pasan, 0 fallan |
| API (`apps/api/test`) | 20 pasan, 0 fallan |

Las pruebas de API cubren: acceso con empresa, cuentas con el mismo nombre en dos empresas, cierre de sesión por inactividad y límite de 8 horas, equipo, invitaciones, auditoría y autopilot.

## 4. Prueba manual del portal

Entorno: servidor de demostración (puerto 4000), con datos de prueba. Cuentas de prueba (la contraseña se comparte en privado, no está en este documento):

| Empresa (campo "Empresa") | Usuario |
|---|---|
| `mastertech` | `ceo-mastertech` |
| `gran-royal` | `ceo-gran-royal` |
| `resonance` | `ceo-resonance` |

| Revisión | MasterTech | Gran Royal | Resonance |
|---|---|---|---|
| Inicio de sesión con su empresa | Sí | Sí | Sí |
| Menús (Mi día, Prioridades, Embudo, Seguimientos, Cobros, Alianzas, Equipo, Auditoría, Configuración) | Cargan | Cargan | Cargan |
| Lista de Empresas | Alfa Norte, Beta Centro, Comun Prueba | Comun Prueba, Delta Sur, Epsilon Mar | Omega Chile, Zeta Andes |
| Equipo | Solo su CEO | Solo su equipo | Solo su CEO |
| Auditoría | Su cambio de etapa | Solo su importación | Sin acciones ajenas |

Acciones realizadas:

- Abrir la ficha de Alfa Norte Ltda (MasterTech): correcto.
- Cambiar su etapa de "Nuevo" a "Calificado" con una nota: correcto, quedó en auditoría.

Verificación entre empresas (API, 31 comprobaciones): todas pasan. Ninguna empresa abre la ficha de un prospecto ajeno, ni cambia su etapa, ni ve el equipo de otra.

## 5. Incidentes durante la prueba

1. **Prueba mal planteada:** una prueba de escritura se envió sin el token de seguridad. Se rehízo con el token.
2. **Cambio accidental de un prospecto de prueba:** en el servidor de prueba del puerto 4001, la etapa de *Comun Prueba Ltda* de MasterTech cambió de "nuevo" a "perdido". Se restauró editando su archivo de datos, con respaldo. El registro de auditoría conserva la acción.

## 6. Pruebas completadas después (MasterTech, puerto 4000)

| Acción | Resultado | Verificación |
|---|---|---|
| Asignar responsable a Alfa Norte Ltda (CEO MasterTech) | Correcto | El servidor guarda el responsable; auditoría `company.assign` |
| Agendar seguimiento para el 5 de enero de 2027 con nota | Correcto | El servidor guarda el seguimiento; auditoría `company.followup` |
| Generar invitación de rol vendedor desde Equipo | Correcto | Aparece como invitación activa que vence en 24 horas; auditoría `invite.create` |
| Revisar Alianzas | Carga | Muestra 0 acuerdos, 0 derivaciones y la lista de aliados |
| Revisar Auditoría | Carga | Registra cada acción, con usuario y hora |

Nota: después de asignar, el campo de responsable muestra correctamente al CEO asignado. Lo verifiqué en la misma sesión (sin recargar) y al volver a abrir la ficha. La opción "Sin asignar" es solo la primera de la lista desplegable.

## 7. Acciones de Alianzas y escritura con Gran Royal y Resonance

| Acción | Cuenta | Resultado | Verificación |
|---|---|---|---|
| Agregar aliado "Aliado Prueba MT" | MasterTech | Correcto | Aparece en la lista de aliados |
| Registrar derivación de Alfa Norte al aliado | MasterTech | Correcto | Aparece en la ficha de la empresa y en las estadísticas del aliado (1 activa) |
| Registrar base de contacto y canal en Delta Sur | Gran Royal | Correcto | Se guarda; auditoría `company.contact` |
| Cambiar etapa de Delta Sur a "Contactado" | Gran Royal | Correcto | Etapa guardada; auditoría `company.stage` |
| Registrar base de contacto y canal en Omega Chile | Resonance | Correcto | Se guarda; auditoría `company.contact` |
| Cambiar etapa de Omega Chile a "Contactado" | Resonance | Correcto | Etapa guardada; auditoría `company.stage` |

**Regla de negocio observada:** la aplicación no deja pasar a "Contactado" si antes no se registra la base de contacto y el canal. Al intentarlo, muestra el mensaje "antes de 'contactado' registre base de licitud y canal". Es el comportamiento esperado.

**Aislamiento de escritura:** la auditoría de Resonance muestra solo sus propias acciones; no aparecen las de otras empresas.

## 7b. Lo que sigue sin probar

- Pruebas en el servidor del equipo con sus cuentas reales (esto debe hacerlo tu equipo).
- Reproducir el error de la etiqueta "Sin asignar" en el equipo. No pude reproducirlo: el campo muestra el responsable asignado. Si el equipo lo ve, necesitamos los pasos exactos y una captura.

## 8. Hallazgo en Alianzas

La lista de aliados (Gran Royal, Resonance) viene del código del proyecto (`partners.mjs`). Por eso **todas las empresas ven la misma lista de aliados**. No son prospectos ajenos, pero el equipo debe decidir si esa lista debe ser común o si cada empresa debe ver solo sus propios aliados.

## 9. Cartera anterior y migración

**Qué se encontró:**

- En el proyecto no hay un archivo de cartera real anterior. El archivo local `market-intel.json` está vacío.
- En la base de la API (tabla `Lead`, en `packages/database/prisma/dev.db`) hay 20 prospectos de Gran Royal, creados el 19 de diciembre de 2026 entre las 19:46 y las 21:16.
- Se crearon en el mismo periodo que la oferta de "Fiestas Patrias 2026" y 200 campañas. Todo lo indica un proceso automático (autopilot), no una persona.
- El rastreador busca en la API pública de Wikipedia por categoría y ciudad.
- Los correos de contacto (19 de 20 con el patrón `contacto@nombre.cl`) los genera el código a partir del nombre. No están verificados.

**Decisiones pendientes:**

1. ¿Los 20 prospectos pasan a MasterTech?
2. ¿Quién aprueba su uso, dado que su origen es una búsqueda automática?
3. ¿Las 200 campañas y la oferta de Fiestas Patrias se migran? (Recomendación: no, están vencidas.)

**Propuesta de migración (si se aprueba):**

1. Respaldar los archivos de datos y la base.
2. Simular la migración sin escribir nada.
3. Migrar a la empresa aprobada, sin correos personales y dejando registrado el origen.
4. Verificar que los conteos coincidan y que las demás empresas no vean esos prospectos.

## 10. Autopilot

- Está apagado por defecto desde el interruptor `AUTOPILOT_ENABLED`.
- Antes de volver a usarlo, hay que quitar la fijación a Gran Royal y revisar el contenido vencido y el rastreo de datos.

## 11. Pendientes para dejar el portal operativo

1. Decidir sobre los 20 prospectos y la cartera anterior.
2. Revisar y confirmar el interruptor del autopilot.
3. Probar en el servidor del equipo con sus cuentas.
4. Crear Gran Royal y Resonance en la base real del equipo, y cambiar la contraseña compartida de demostración.
5. Documentar el uso en un solo proceso del servidor, y el acceso por `localhost` (la cookie segura no se guarda por IP).
