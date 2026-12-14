// Adaptadores: convierten un archivo descargado/exportado desde una fuente al formato de filas del importador.
// No acceden a la red ni hacen scraping: el usuario aporta el archivo obtenido legítimamente. Nunca leen teléfonos ni correos.
import { parseCsv } from "./csv.mjs";
import { fold } from "./normalize.mjs";

const pick = (r, ...keys) => { for (const k of keys) { const v = r[k] ?? r[k.toLowerCase()]; if (v !== undefined && String(v).trim() !== "") return String(v).trim(); } return ""; };
const lower = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.toLowerCase(), v]));

// Genérico: CSV con columnas propias + mapa { campoDestino: columnaOrigen }. Campos destino = columnas de data/synthetic.csv.
export function genericCsv(text, { map = {}, source = "csv_manual", country = "" } = {}) {
  return parseCsv(text).map(r => {
    const g = k => (map[k] ? r[map[k].toLowerCase()] : r[k]) ?? "";
    return { nombre: g("nombre"), sitio_web: g("sitio_web"), pais: g("pais") || country, region: g("region"), ciudad: g("ciudad"), industria: g("industria"),
      empleados: g("empleados"), fuente: source, fuente_url: g("fuente_url"), necesidades: g("necesidades"), redes: g("redes"), nota: "" };
  });
}
// DENUE (INEGI): descarga CSV o respuesta JSON de la API. Alias de columnas tolerantes: NO verificado contra una descarga real.
export function stratumToEmployees(s) {
  const n = String(s ?? "").match(/\d+/); if (!n) return "";
  return String(Math.max(1, Number(n[0]))); // límite inferior del estrato ("0 a 5" -> 1, "251 y más" -> 251)
}
export function denue(text, { source = "denue_inegi" } = {}) {
  const t = text.trim();
  const recs = t.startsWith("[") ? JSON.parse(t).map(lower) : parseCsv(t).map(lower);
  return recs.map(r => ({
    nombre: pick(r, "nom_estab", "nombre", "raz_social", "razon_social"), sitio_web: pick(r, "sitio_internet", "www", "sitio_web"),
    pais: "México", region: pick(r, "entidad", "ent", "entidad_federativa"), ciudad: pick(r, "municipio", "mun", "localidad"),
    industria: pick(r, "nombre_act", "clase_actividad", "clase_actividad"), empleados: stratumToEmployees(pick(r, "per_ocu", "estrato")),
    fuente: source, fuente_url: pick(r, "id", "clee") ? `denue://${pick(r, "id", "clee")}` : "", necesidades: pick(r, "sitio_internet", "www", "sitio_web") ? "" : "sin_sitio_web:inferencia", redes: "", nota: "",
  }));
}
// OCDS (Open Contracting): paquete de releases. Toma partes con rol proveedor/oferente. País: opción o address.countryName.
export function ocds(text, { country = "", source = "ocds" } = {}) {
  const pkg = JSON.parse(text); const releases = pkg.releases || (Array.isArray(pkg) ? pkg : [pkg]);
  const out = new Map();
  for (const rel of releases) for (const p of rel.parties || []) {
    if (!(p.roles || []).some(r => ["supplier", "tenderer"].includes(r)) || !p.name) continue;
    const key = p.identifier ? `${p.identifier.scheme}-${p.identifier.id}` : fold(p.name);
    if (out.has(key)) continue;
    out.set(key, { nombre: p.name, sitio_web: "", pais: p.address?.countryName || country, region: p.address?.region || "", ciudad: p.address?.locality || "", industria: "", empleados: "",
      fuente: source, fuente_url: rel.ocid ? `ocds://${rel.ocid}` : "", necesidades: "", redes: "", nota: "" });
  }
  return [...out.values()];
}
// OpenStreetMap: JSON exportado de Overpass ({elements:[{tags}]}). Solo etiquetas de empresa; descarta phone/email.
const OSM_INDUSTRY = { shop: "comercio", amenity: { restaurant: "gastronomia", cafe: "gastronomia", fast_food: "gastronomia", dentist: "salud", clinic: "salud", doctors: "salud", pharmacy: "salud", veterinary: "salud", school: "educacion" },
  office: { lawyer: "servicios profesionales", accountant: "contabilidad", estate_agent: "inmobiliaria", company: "servicios profesionales" }, craft: "manufactura", tourism: "turismo", building: "construccion" };
export function osm(text, { country = "", source = "osm" } = {}) {
  const els = JSON.parse(text).elements || [];
  return els.filter(e => e.tags?.name).map(e => { const t = e.tags; let ind = "";
    for (const [k, m] of Object.entries(OSM_INDUSTRY)) if (t[k]) { ind = typeof m === "string" ? m : m[t[k]] || ""; if (ind) break; }
    return { nombre: t.name, sitio_web: t.website || t["contact:website"] || "", pais: t["addr:country"] || country, region: t["addr:state"] || t["addr:province"] || "", ciudad: t["addr:city"] || "",
      industria: ind, empleados: "", fuente: source, fuente_url: `osm://${e.type || "el"}/${e.id}`, necesidades: "", redes: "", nota: "" }; });
}
export const ADAPTERS = { csv: null, generic: genericCsv, denue, ocds, osm };
