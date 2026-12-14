// Scoring heurístico y EXPLICABLE (0-100). No es un modelo predictivo ni prueba intención de compra.
// Cada factor entrega puntos + razón; sin dato verificable => 0 puntos y se indica "sin dato".
import { matchServices } from "./catalog.mjs";
export const DEFAULT_CONFIG = { targetCountries: ["CL", "MX"], idealSizes: ["pequena", "mediana"], today: null };
const MAX = { necesidades: 35, brecha_digital: 15, tamano: 15, mercado: 15, evidencia: 20 };

export function scoreCompany(c, cfg = DEFAULT_CONFIG) {
  const f = [];
  const add = (factor, points, reason) => f.push({ factor, points, max: MAX[factor], reason });
  const matches = matchServices(c.needs || []);
  const nNeeds = (c.needs || []).filter(n => matches.some(m => m.needs.includes(n))).length;
  add("necesidades", Math.min(MAX.necesidades, nNeeds * 12),
    nNeeds ? `${nNeeds} necesidad(es) observable(s) con servicio del catálogo: ${matches.map(m => m.service).join(", ")}` : "sin necesidades observables registradas");
  const gap = (c.needs || []).filter(n => ["sin_sitio_web", "sin_tienda_online", "sitio_desactualizado", "catalogo_solo_en_redes"].includes(n)).length;
  const hasDigital = !!(c.domain || Object.keys(c.social || {}).length);
  add("brecha_digital", gap ? Math.min(MAX.brecha_digital, 8 + gap * 4) : 0,
    gap ? "brecha de presencia digital observada" : hasDigital ? "presencia digital sin brechas registradas" : "sin dato de presencia digital");
  add("tamano", c.size === "sin_dato" ? 0 : cfg.idealSizes.includes(c.size) ? MAX.tamano : 6,
    c.size === "sin_dato" ? "sin dato de tamaño" : cfg.idealSizes.includes(c.size) ? `tamaño ${c.size} dentro del perfil objetivo` : `tamaño ${c.size} fuera del perfil ideal`);
  add("mercado", c.country === "sin_dato" ? 0 : cfg.targetCountries.includes(c.country) ? MAX.mercado : 5,
    c.country === "sin_dato" ? "sin dato de país" : cfg.targetCountries.includes(c.country) ? `país ${c.country} es mercado prioritario` : `país ${c.country} fuera de mercados prioritarios`);
  const srcs = (c.sources || []).length;
  const complete = ["country", "region", "city", "industry", "size"].filter(k => c[k] && c[k] !== "sin_dato").length;
  add("evidencia", Math.min(MAX.evidencia, Math.min(srcs, 2) * 5 + complete * 2),
    `${srcs} fuente(s) registrada(s), ${complete}/5 atributos de clasificación verificados`);
  const score = f.reduce((a, x) => a + x.points, 0);
  const priority = score >= 70 ? "alta" : score >= 45 ? "media" : "baja";
  return { score, priority, factors: f, services: matches };
}
