// Normalización y clasificación. Solo clasifica con dato explícito: si no hay, devuelve "sin_dato".
import { createHash } from "node:crypto";
export const NA = "sin_dato";
export const fold = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const COUNTRIES = {
  CL: ["cl", "chile"], MX: ["mx", "mexico"], AR: ["ar", "argentina"], PE: ["pe", "peru"],
  CO: ["co", "colombia"], ES: ["es", "espana", "spain"], UY: ["uy", "uruguay"], EC: ["ec", "ecuador"],
  US: ["us", "usa", "estados unidos", "united states"], BR: ["br", "brasil", "brazil"],
};
export function normCountry(v) {
  const f = fold(v); if (!f) return NA;
  for (const [code, aliases] of Object.entries(COUNTRIES)) if (aliases.includes(f)) return code;
  return NA; // país no reconocido: no se adivina
}
const INDUSTRIES = {
  comercio_minorista: ["retail", "comercio", "tienda", "minorista", "ferreteria", "boutique"],
  gastronomia: ["restaurant", "gastronomia", "cafeteria", "panaderia", "hoteleria"],
  salud: ["salud", "clinica", "dental", "kinesiolog", "veterinaria"],
  construccion: ["construccion", "inmobiliaria", "arquitectura"],
  educacion: ["educacion", "colegio", "academia", "capacitacion"],
  logistica: ["logistica", "transporte", "distribucion"],
  servicios_profesionales: ["contabilidad", "legal", "abogado", "consultoria", "servicios profesionales"],
  eventos_turismo: ["evento", "turismo", "produccion", "agencia de viajes"],
  manufactura: ["manufactura", "industria", "fabrica", "agro"],
};
export function normIndustry(v) {
  const f = fold(v); if (!f) return NA;
  for (const [k, kws] of Object.entries(INDUSTRIES)) if (kws.some(w => f.includes(w))) return k;
  return "otra";
}
export function normSize(employees) {
  const n = Number.parseInt(String(employees ?? "").replace(/\D/g, ""), 10);
  if (!Number.isFinite(n) || n <= 0) return NA;
  return n < 10 ? "micro" : n < 50 ? "pequena" : n < 200 ? "mediana" : "grande";
}
export function normDomain(v) {
  let s = fold(v); if (!s) return "";
  s = s.replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(s) ? s : "";
}
const LEGAL = /\b(spa|s\.a\.|sa|ltda|limitada|srl|sas|s\.l\.|sl|inc|llc|eirl|de c\.?v\.?)\b/g;
export function normName(v) {
  return fold(v).replace(LEGAL, " ").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}
export const titleCase = s => String(s ?? "").trim().replace(/\s+/g, " ");
export const companyId = key => "emp_" + createHash("sha256").update(key).digest("hex").slice(0, 10);
