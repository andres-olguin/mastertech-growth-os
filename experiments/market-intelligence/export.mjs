import { toCsv } from "./csv.mjs";
import { CATALOG } from "./catalog.mjs";
import { SOURCES } from "./sources.mjs";
export const EXPORT_COLUMNS = ["id", "empresa", "pais", "region", "ciudad", "industria", "tamano", "sitio_web", "score", "confianza_pct", "prioridad", "servicios_sugeridos", "necesidades", "fuentes", "etapa", "proximo_seguimiento", "acceso_decisor", "base_contacto", "canal", "fecha_pago_estimada", "explicacion_score", "atribucion"];
// Atribución obligatoria por fuente (p. ej. INEGI: "Fuente: INEGI, DENUE, <fecha>"). Va en cada fila, para que sobreviva a filtros y recortes.
export function attribution(c) {
  const out = new Set();
  for (const src of c.sources) { const a = SOURCES[src.name]?.atribucion; if (a) out.add(a + (src.retrievedAt ? `, importado ${String(src.retrievedAt).slice(0, 10)}` : "")); }
  return [...out].join(" | ");
}
export function toExportRows(list) {
  return list.map(c => ({
    id: c.id, empresa: c.name, pais: c.country, region: c.region, ciudad: c.city, industria: c.industry, tamano: c.size,
    sitio_web: c.domain, score: c.scoring.score, confianza_pct: c.scoring.confidence, prioridad: c.scoring.priority,
    servicios_sugeridos: c.scoring.services.map(s => `${s.service} ${CATALOG[s.service].label} (${s.estado})`).join(" | "),
    necesidades: c.needs.join(" | "), fuentes: c.sources.map(s => s.name).join(" | "), etapa: c.stage,
    proximo_seguimiento: c.followups.filter(f => !f.done).map(f => f.date).sort()[0] || "",
    acceso_decisor: c.decisorAccess, base_contacto: c.contactBasis, canal: c.contactChannel, fecha_pago_estimada: c.opp?.payDate || "",
    explicacion_score: c.scoring.factors.map(f => `${f.factor} ${f.points}/${f.max} [${f.kind}]: ${f.reason}`).join(" ; "),
    atribucion: attribution(c),
  }));
}
// Exporta solo datos de empresa; nunca contactos personales (el importador ya los descarta).
export const exportCsv = list => toCsv(toExportRows(list), EXPORT_COLUMNS);
export const exportJson = list => JSON.stringify(toExportRows(list), null, 2);
