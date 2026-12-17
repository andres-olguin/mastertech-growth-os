# MasterTech OS — Plataforma unificada de operaciones e intranet

**Tipo:** decisión de dirección de producto · **Fecha:** 17-12-2026 · **Versión:** 0.1 · **Estado:** visión aprobada por Dirección; implementación parcial y todavía experimental.

## 1. Decisión

**MasterTech OS** es el nombre del **producto empresarial completo** y de la futura **intranet privada de MasterTech**. **Growth OS NO es un segundo producto independiente**: constituye el **módulo de inteligencia y operación comercial** dentro de MasterTech OS.

El proyecto debe reutilizar el trabajo existente en `andres-olguin/mastertech-growth-os`, especialmente `experiments/market-intelligence/`. No duplicar CRM, autenticación, modelos de empresa ni integraciones mientras se define la migración. El nombre histórico del repositorio se conserva temporalmente; una futura renominación o reestructuración requiere evaluación de rutas, CI, deploys, scripts y PR activos.

No interpretar la unificación de producto como una fusión automática de ramas Git. Ningún cambio en `main`, merge, publicación o operación crítica sin aprobación del responsable.

## 2. Objetivo

Una plataforma que permita que Dirección y los colaboradores autorizados de MasterTech trabajen desde **una cuenta individual** en un espacio privado: información útil del día, tareas, horarios/disponibilidad, proyectos, entregables, repositorios GitHub, operaciones comerciales, clientes, reportes y comunicaciones internas.

Es una **intranet de trabajo colaborativo**, no solo un panel de supervisión del CEO: cada miembro actualiza sus tareas, registra entregables, explica bloqueos y consulta lo que le corresponde.

**Acceso propuesto:** `ops.mastertechg.com` (no desplegado). Sitio público `mastertechg.com` independiente, con integración futura por identidad y APIs autorizadas. Priorizar navegador responsive y PWA sin almacenar datos privados indiscriminadamente; aplicación nativa solo con demanda justificada.

## 3. Un producto, módulos separados

| Área de MasterTech OS | Función | Estado a 17-12-2026 |
|---|---|---|
| **Mi espacio** | Resumen personal, 5 tareas del día, agenda, avisos y pendientes | Vista comercial «Mi día» en Growth OS; no agenda global |
| **Proyectos** | Proyecto, cliente interno/externo, alcance, hitos, tareas, entregables, aprobaciones, cronograma | **Planificado** |
| **Equipo** | Miembros, roles, disponibilidad, horarios, asignaciones, carga de trabajo | Demo local de cuentas por rol; horarios y disponibilidad **planificados** |
| **Desarrollo** | Enlaces a repos GitHub, issues, PR, CI, evidencias y bloqueos por proyecto | **Planificado**; GitHub sigue siendo fuente de verdad |
| **Comercial · Growth OS** | Empresas, prospección autorizada, análisis web, puntuación, borradores, etapas, seguimiento y alianzas | **MVP local en desarrollo**, con datos ficticios/reales segregados; no producción |
| **Dirección** | Riesgos, estado de proyectos, métricas verificables, reportes y aprobaciones críticas | Métricas comerciales experimentales; vista global **planificada** |
| **Clientes externos** | Consulta autorizada de entregables, tickets o estado contractual | **Futuro**, fuera del MVP intranet |

**Vistas según permisos, no aplicaciones duplicadas.** Los módulos pueden evolucionar por separado sin crear silos de usuarios, empresas o proyectos.

## 4. Accesos y separaciones obligatorias

- Identidad individual por usuario e invitación; permisos **aplicados en servidor** a cada objeto y acción, no solo al menú.
- Dirección administra el espacio corporativo; responsables gestionan sus proyectos; colaboradores ven sus tareas/entregables; comerciales ven su cartera autorizada; invitados tienen acceso restringido.
- El miembro puede participar en varios proyectos sin acceder automáticamente a clientes, presupuestos, repositorios o información financiera ajenos.
- Diferenciar proyecto interno, proyecto para cliente y producto propio. Una oportunidad comercial puede apuntar a un proyecto/producto, pero no todo proyecto necesita CRM.
- Gran Royal y Resonance mantienen sus negocios, marcas, clientes, presupuestos y permisos **independientes**. Una alianza o derivación no crea acceso a sus bases de datos. Si usan el SaaS futuro, requieren organizaciones y acuerdos separados.
- Preparar entidades `Organization`, `Membership`, `Project`, `Task`, `Assignment`, `Availability`, `RepositoryLink`, `Company`, `Opportunity`, `FollowUp` y `AuditEvent` como **contratos propuestos**, no tablas ya construidas.
- Fechas con zona horaria y disponibilidad declarada; no convertir indisponibilidad o falta de commits en incumplimiento automático.
- Tarea completa solo cuando cumple su criterio de aceptación y revisión exigida. Un commit no prueba entrega ni la ausencia de commits prueba inactividad.

## 5. Seguridad antes de acceso remoto

El servidor experimental actual funciona localmente (127.0.0.1). **No exponerlo directamente a Internet o a la LAN ni reutilizar cuentas de demostración como credenciales de producción.** Antes del despliegue: HTTPS, autenticación robusta/MFA, recuperación y revocación de cuentas, sesiones seguras, validación estricta por rol/organización/proyecto, protección de datos en reposo y tránsito, backups probados, logs de auditoría y pruebas negativas de acceso cruzado. Secretos y datos reales fuera de GitHub.

La apertura de cuentas públicas para visitantes y programas de fidelización de `mastertechg.com` corresponde a la iniciativa web pública, no al MVP de intranet. Una identidad compartida futura **no implica permisos compartidos**.

## 6. Entrega por puertas, no por cantidad de pantallas

**P0 — estabilizar Growth OS (prioridad inmediata):** corregir UX y pruebas visuales; ejecutar con datos reales autorizados el ciclo de **20 empresas de Viña del Mar y Valparaíso** desde la interfaz: importar/registrar → analizar → priorizar → preparar borrador → registrar contacto manual → programar seguimiento. Validar permisos, trazabilidad y resultado sin inventar conversiones. No ampliar módulos funcionales hasta este criterio.

**P1 — núcleo intranet:** modelo de organizaciones/membresías, autenticación segura, roles, tablero personal, proyectos y tareas, disponibilidad y agenda. Definir migración de las cuentas demo y preservación de datos por entorno; no publicar hasta superar revisión de seguridad.

**P2 — conexión técnica:** vincular proyectos con GitHub (solo permisos mínimos, eventos y estados), responsables, entregables, bloqueos, aprobaciones y reportes verificables. Integrar Growth OS mediante contratos de datos compartidos, no duplicación.

**P3 — adopción del equipo:** piloto de MasterTech con colaboradores autorizados, QA funcional y visual (1366×768 y 390×844, además de móviles de prueba), respaldo/restauración y control de costos. Disponibilidad web privada/PWA si se validan los controles.

**P4 — SaaS B2B:** configuración multiempresa y aislamiento probado, pilotos externos, soporte, contratación, política de datos y precios aprobados. No asumir que ya existe un producto vendible.

Los proyectos activos de clientes, flujo de caja y operación comercial mantienen prioridad frente a funciones accesorias.

## 7. Repositorio, integración y trazabilidad

1. **Repositorio actual:** `andres-olguin/mastertech-growth-os` sigue siendo la fuente de código del módulo comercial y el punto inicial de evolución hacia MasterTech OS.
2. **Código actual:** `experiments/market-intelligence/` es laboratorio local; `apps/` y `packages/` contienen arquitectura anterior que requiere auditoría antes de reutilizar o migrar. No conectar directamente el laboratorio a un acceso corporativo público.
3. **Nombre comercial:** MasterTech OS en navegación y documentación general **cuando la plataforma unificada sea funcional**; mientras tanto mostrar «MasterTech OS · Comercial (Growth OS)» con indicación de laboratorio si se adopta una identidad paraguas.
4. **Evolución técnica:** monolito modular al inicio; contratos por dominio, autorización transversal y migraciones versionadas. Evitar microservicios y aplicaciones duplicadas por anticipación.
5. **Ingeniería:** respetar MTS-ENG-001, PR, ramas/worktrees, pruebas y handoffs. Cada avance debe distinguir propuesta, implementación, pruebas locales, despliegue y producción.

## 8. Criterios para llamar «intranet operativa»

- Cada integrante autorizado puede entrar desde su equipo con sesión segura y ver solo su cartera/proyectos.
- Los responsables pueden asignar y aceptar tareas, registrar bloqueos y consultar disponibilidad sin acciones manuales en terminal.
- Cada proyecto tiene estado, entregables y responsables trazables; GitHub se vincula cuando corresponde.
- Growth OS comparte identidad y controles sin exponer datos entre clientes o equipos.
- Pruebas de autorización, restauración, accesibilidad y rendimiento documentadas; aprobación de Dirección antes de abrir acceso remoto.

**Esta decisión consolida el producto; no declara que la intranet esté construida o desplegada.**
