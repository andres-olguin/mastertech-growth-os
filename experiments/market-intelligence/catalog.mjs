// Catálogo comercial de MasterTech: copia de trabajo de MTS-STR-PM-001-N04 v0.2 (corporate-governance, 2026-11-25)
// y estados de N03 v0.2. El documento fuente está EN_REVISION: este archivo NO es un catálogo aprobado ni vigente.
// SIN precios (las referencias internas de N04 §3-4 son "NO publicar"). Alcance, precio y plazo los define Dirección.
//
// estado operativo. Decisión operativa de Dirección para Operación Fénix (2026-12-14): NO es una ratificación general de N04.
//   ofertable   Technology (T01-T07): "oferta prioritaria; validar capacidad y alcance por proyecto".
//   habilitado  M01, M03, M04, C01, C02: habilitación comercial para Fénix, sujeta a capacidad, alcance y precio confirmados por Dirección.
//   evaluacion  M02, MS01, MS02, S01: condicionadas a evaluación individual (se sugieren con aviso; no se priorizan como venta directa).
//   restringido MS03, S02 y Ciberseguridad (CY): nunca se ofrecen ni se sugieren (CY exige evaluación técnica y autorización específica).
export const CATALOG_SOURCE = Object.freeze({ doc: "MTS-STR-PM-001-N04", version: "v0.2", fecha: "2026-11-25", estadoDocumento: "EN_REVISION", complementa: "N03 v0.2" });
const S = (code, division, label, estado, pitch, puerta) => [code, { code, division, label, estado, pitch, puerta }];
export const CATALOG = Object.freeze(Object.fromEntries([
  S("T01", "Technology", "Web Start / landing", "ofertable", "una página clara que presente sus servicios y facilite el contacto", "Dominio/hosting, ecommerce y contenido extenso aparte"),
  S("T02", "Technology", "Web corporativa", "ofertable", "un sitio multipágina que ordene sus líneas de servicio", "Alcance y contenido aprobados"),
  S("T03", "Technology", "Catálogo digital / cotizador", "ofertable", "un catálogo digital con solicitudes de cotización estructuradas", "Sin precios automáticos definitivos ni sincronización no validada"),
  S("T04", "Technology", "Tienda online", "ofertable", "una tienda online para vender sin depender solo de canales manuales", "Licencias, pasarela, impuestos, operación y stock según acuerdo"),
  S("T05", "Technology", "Automatización e IA", "ofertable", "automatizar tareas repetitivas como formularios, cotizaciones y seguimiento, con control humano", "Datos autorizados, pruebas, revisión humana y factibilidad de API"),
  S("T06", "Technology", "Software a medida", "ofertable", "una herramienta a medida para ordenar su operación", "Descubrimiento previo; sin precio ni plazo estándar"),
  S("T07", "Technology", "Mantenimiento web", "ofertable", "mantenimiento, revisiones y respaldos de su sitio", "Accesos autorizados; límites y frecuencia definidos"),
  S("M01", "Marketing", "Perfil de Google", "habilitado", "revisar y completar su ficha de Google para ser encontrado localmente", "Acceso del propietario; sin reseñas falsas ni ranking garantizado"),
  S("M02", "Marketing", "Campaña publicitaria piloto", "evaluacion", "una campaña piloto acotada con medición", "Presupuesto de plataforma separado; ejecutor validado; sin garantía de resultados"),
  S("M03", "Marketing", "Gestión de contenido y redes", "habilitado", "un calendario de contenidos acordado para su presencia digital", "Publicación autorizada; cantidad y frecuencia por escrito"),
  S("M04", "Marketing", "SEO y medición", "habilitado", "un diagnóstico y mejoras iniciales de SEO con métricas acordadas", "No prometer posiciones; acceso y alcance verificables"),
  S("C01", "Creative", "Diseño comercial", "habilitado", "piezas gráficas para una promoción o lanzamiento", "Revisiones, licencias y alcance acordados"),
  S("C02", "Creative", "Reels y edición", "habilitado", "video corto a partir de material autorizado", "Grabación presencial, licencias y extras aparte"),
  S("S01", "Sales", "Organización comercial", "evaluacion", "ordenar su embudo comercial y su seguimiento de oportunidades", "Piloto condicionado; no se ofrece fuerza de ventas externa"),
  S("S02", "Sales", "Generación de oportunidades y reuniones", "restringido", "", "Solo tras validar proceso interno, consentimiento, normativa, costos y métricas"),
  S("MS01", "Managed Services", "Soporte TI remoto y mesa de ayuda", "evaluacion", "soporte TI remoto en horario pactado para su equipo", "Sin atención ilimitada, presencial ni 24/7"),
  S("MS02", "Managed Services", "Administración de servicios digitales", "evaluacion", "ordenar dominio, hosting, correo y usuarios en un solo responsable", "Licencias aparte; acceso delegado y MFA; sin prometer migraciones"),
  S("MS03", "Managed Services", "Continuidad y mantenimiento gestionado", "restringido", "revisiones y supervisión de respaldos con reporte periódico", "No garantizar disponibilidad ni recuperación universal"),
  S("CY", "Cybersecurity", "Ciberseguridad (auditorías autorizadas)", "restringido", "", "Requiere evaluación técnica y autorización específica; unidad planificada (N03): solo con competencias y alcance escrito"),
]));
export const SELLABLE = new Set(["ofertable", "habilitado"]);          // se priorizan como venta
export const OFFERABLE = new Set(["ofertable", "habilitado", "evaluacion"]); // se pueden sugerir (evaluacion con aviso)
export const isSellable = estado => SELLABLE.has(estado);
const RANK = { ofertable: 0, habilitado: 1, evaluacion: 2 };
export const isOffered = code => OFFERABLE.has(CATALOG[code]?.estado);

// Necesidades observables (vocabulario controlado) -> prestaciones, en orden de preferencia.
export const NEED_TO_SERVICES = Object.freeze({
  sin_sitio_web: ["T01"],
  sitio_desactualizado: ["T01", "T02", "T07"],
  sitio_sin_adaptacion_movil: ["T01", "T07"],
  sitio_sin_https: ["T07", "MS03"],
  sitio_caido_o_lento: ["T07", "MS03"],
  sin_respaldos_visibles: ["T07", "MS03"],
  sin_tienda_online: ["T04", "T03"],
  catalogo_solo_en_redes: ["T03", "T04"],
  cotizacion_manual: ["T03", "T05"],
  seguimiento_manual: ["T05", "S01"],
  planillas_dispersas: ["T06", "T05"],
  sin_sistema_de_gestion: ["T06"],
  sin_contacto_visible: ["T01"],
  sin_formulario_contacto: ["T01", "T05"],
  seo_basico_ausente: ["M04", "T01"],
  accesibilidad_deficiente: ["T07", "T02"],
  sin_redes_enlazadas: ["M03"],
  servicios_digitales_dispersos: ["MS02"],
  sin_soporte_ti: ["MS01"],
  necesita_piezas_graficas: ["C01"],
});
export const KNOWN_NEEDS = Object.keys(NEED_TO_SERVICES);
// Devuelve, por cada necesidad con prestación, la primera prestación del catálogo que SÍ se puede ofrecer.
export function matchServices(needs) {
  const out = new Map();
  for (const n of needs) {
    const codes = NEED_TO_SERVICES[n]; if (!codes) continue;
    const code = codes.find(isOffered); if (!code) continue;
    const e = out.get(code) || { service: code, estado: CATALOG[code].estado, needs: [] };
    e.needs.push(n); out.set(code, e);
  }
  return [...out.values()].sort((a, b) => RANK[a.estado] - RANK[b.estado] || b.needs.length - a.needs.length);
}
