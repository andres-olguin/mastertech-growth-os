import { toCsv } from "./csv.mjs";
import { CATALOG } from "./catalog.mjs";
export const EXPORT_COLUMNS = ["id", "empresa", "pais", "region", "ciudad", "industria", "tamano", "sitio_web", "score", "prioridad", "servicios_sugeridos", "necesidades", "fuentes", "etapa", "proximo_seguimiento", "explicacion_score"];
export function toExportRows(list) {
  return list.map(c => ({
    id: c.id, empresa: c.name, pais: c.country, region: c.region, ciudad: c.city, industria: c.industry, tamano: c.size,
    sitio_web: c.domain, score: c.scoring.score, prioridad: c.scoring.priority,
    servicios_sugeridos: c.scoring.services.map(s => CATALOG[s.service].label).join(" | "),
    necesidades: c.needs.join(" | "), fuentes: c.sources.map(s => s.name).join(" | "), etapa: c.stage,
    proximo_seguimiento: c.followups.filter(f => !f.done).map(f => f.date).sort()[0] || "",
    explicacion_score: c.scoring.factors.map(f => `${f.factor} ${f.points}/${f.max}: ${f.reason}`).join(" ; "),
  }));
}
// Exporta solo datos de empresa; nunca contactos personales (el importador ya los descarta).
export const exportCsv = list => toCsv(toExportRows(list), EXPORT_COLUMNS);
export const exportJson = list => JSON.stringify(toExportRows(list), null, 2);
