// Scoring v2 heurístico y EXPLICABLE (0-100). No es un modelo predictivo ni prueba intención de compra.
// Cada factor declara su naturaleza: hecho (medido/observado), declarado (dicho por la fuente), manual (registrado por una persona)
// o inferencia (juicio derivado de reglas). La "confianza" es la parte de los puntos que NO proviene de inferencias.
import { matchServices, CATALOG, isSellable } from "./catalog.mjs";
export const DEFAULT_CONFIG = { targetCountries: ["CL", "MX"], extendedCountries: ["ES"], idealSizes: ["pequena", "mediana"], today: null };
const MAX = { necesidad_observable: 25, encaje_comercial: 20, capacidad_estimada: 15, urgencia: 15, acceso_decisor: 15, plazo_contratacion: 10 };
const W = { hecho: 1, declarado: 0.8, manual: 1, inferencia: 0.4 };
export const DECISOR = { sin_dato: 0, canal_generico_publico: 5, referido: 12, contacto_directo_autorizado: 15, entrante: 15 };
const URGENT = { sitio_caido_o_lento: 8, sitio_sin_https: 5, sin_sitio_web: 7, sin_contacto_visible: 6, sitio_sin_adaptacion_movil: 3 };
const QUICK = new Set(["T01", "T07", "M01", "M03", "C01"]);
const kindOf = (c, n) => c.needMeta?.[n]?.kind || "declarado";
const days = (iso, today) => Math.round((Date.parse(iso) - Date.parse(today)) / 864e5);

export function scoreCompany(c, cfg = DEFAULT_CONFIG) {
  const today = (cfg.today || new Date().toISOString()).slice(0, 10);
  const f = []; const add = (factor, points, kind, reason) => f.push({ factor, points: Math.round(Math.min(MAX[factor], points)), max: MAX[factor], kind, reason });
  const services = matchServices(c.needs || []);
  const covered = (c.needs || []).filter(n => services.some(s => s.needs.includes(n)));
  const nk = covered.map(n => kindOf(c, n));
  add("necesidad_observable", covered.reduce((a, n) => a + 9 * W[kindOf(c, n)], 0), nk.includes("hecho") ? "hecho" : nk.includes("declarado") ? "declarado" : nk.length ? "inferencia" : "hecho",
    covered.length ? `${covered.length} necesidad(es) con prestación ofrecible: ` + covered.map(n => `${n} [${kindOf(c, n)}]`).join(", ") : "sin necesidades observables vinculadas a una prestación ofrecible");
  const hasOfertable = services.some(s => isSellable(s.estado));
  const market = cfg.targetCountries.includes(c.country) ? 1 : cfg.extendedCountries.includes(c.country) ? 0.85 : c.country === "sin_dato" ? 0.5 : 0.7;
  const base = !services.length ? 0 : hasOfertable ? 14 : 8; const extra = Math.min(6, Math.max(0, services.length - 1) * 3);
  add("encaje_comercial", (base + extra) * market, "inferencia",
    !services.length ? "ninguna prestación ofrecible coincide" : `prestaciones: ${services.map(s => `${s.service}(${s.estado})`).join(", ")}; mercado ${c.country} ×${market}` + (hasOfertable ? "" : "; solo prestaciones bajo evaluación individual: requiere confirmación de Dirección"));
  const sz = { mediana: 15, pequena: 12, grande: 9, micro: 6 }[c.size] ?? (c.domain ? 4 : 0);
  add("capacidad_estimada", sz, "inferencia", c.size !== "sin_dato" ? `tamaño ${c.size} según la fuente (proxy de capacidad de pago, no un dato financiero)` : c.domain ? "sin tamaño; tiene sitio web (señal débil de actividad)" : "sin dato de tamaño");
  const urg = covered.filter(n => URGENT[n]); const uh = urg.some(n => kindOf(c, n) !== "inferencia");
  add("urgencia", urg.reduce((a, n) => a + URGENT[n] * W[kindOf(c, n)], 0), uh ? "hecho" : urg.length ? "inferencia" : "hecho", urg.length ? "señales de urgencia observadas: " + urg.join(", ") : "sin señales de urgencia observables");
  const dec = DECISOR[c.decisorAccess] ?? 0;
  add("acceso_decisor", dec, "manual", dec ? `acceso al decisor registrado: ${c.decisorAccess}` : "sin dato: nadie ha registrado cómo llegar al decisor");
  const dd = c.opp?.decisionDate;
  if (dd) { const d = days(dd, today); add("plazo_contratacion", d < 0 ? 0 : d <= 14 ? 10 : d <= 30 ? 7 : d <= 60 ? 4 : 1, "manual", `decisión prevista ${dd} (en ${d} días), registrada manualmente`); }
  else { const q = services.length && QUICK.has(services[0].service); add("plazo_contratacion", services.length ? (q ? 3 : 1) : 0, "inferencia", services.length ? (q ? "prestación de entrega corta (supuesto)" : "prestación de entrega larga o sin plazo estándar (supuesto)") : "sin prestación asociada"); }
  const score = f.reduce((a, x) => a + x.points, 0);
  const inferred = f.filter(x => x.kind === "inferencia").reduce((a, x) => a + x.points, 0);
  const confidence = score ? Math.round(100 * (score - inferred) / score) : 0;
  return { score, priority: score >= 65 ? "alta" : score >= 40 ? "media" : "baja", confidence, factors: f, services };
}
export const serviceLabel = code => CATALOG[code]?.label || code;
