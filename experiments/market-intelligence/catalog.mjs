// Catálogo comercial autorizado de MasterTech: SOLO los servicios ya listados en el sandbox
// (experiments/commercial-assistant). Sin precios, plazos ni promesas: el alcance lo define el equipo.
export const CATALOG = Object.freeze({
  web:             { label: "Sitio web / landing", pitch: "un sitio claro que presente sus servicios y facilite el contacto" },
  tienda_online:   { label: "Tienda online", pitch: "una tienda online para vender sin depender solo de canales manuales" },
  automatizacion:  { label: "Automatización de procesos y cotizaciones", pitch: "automatizar tareas repetitivas, como cotizaciones y seguimiento" },
  software:        { label: "Software / aplicaciones a medida", pitch: "una herramienta a medida para ordenar su operación" },
  mantenimiento:   { label: "Mantenimiento y soporte", pitch: "mantenimiento, soporte y respaldos de sus sistemas" },
  ciberseguridad:  { label: "Ciberseguridad (evaluación)", pitch: "una revisión básica de seguridad de sus sistemas" },
});
// Necesidades observables (vocabulario controlado) -> servicio del catálogo.
export const NEED_TO_SERVICE = Object.freeze({
  sin_sitio_web: "web",
  sitio_desactualizado: "web",
  sitio_sin_adaptacion_movil: "web",
  sin_tienda_online: "tienda_online",
  catalogo_solo_en_redes: "tienda_online",
  cotizacion_manual: "automatizacion",
  seguimiento_manual: "automatizacion",
  planillas_dispersas: "software",
  sin_sistema_de_gestion: "software",
  sitio_sin_https: "ciberseguridad",
  sin_respaldos_visibles: "mantenimiento",
  sitio_caido_o_lento: "mantenimiento",
});
export const SERVICE_KEYS = Object.keys(CATALOG);
export function matchServices(needs) {
  const out = new Map();
  for (const n of needs) { const s = NEED_TO_SERVICE[n]; if (s) out.set(s, [...(out.get(s) || []), n]); }
  return [...out].map(([service, needs]) => ({ service, needs }));
}
