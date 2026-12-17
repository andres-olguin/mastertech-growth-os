// Descubrimiento de empresas reales en OpenStreetMap (Overpass API) por comuna y rubro.
// Solo etiquetas de empresa (nombre, rubro, sitio web, ciudad); el adaptador osm descarta teléfonos y correos.
// Datos © colaboradores de OpenStreetMap (ODbL 1.0): uso interno, sin republicar la base. Respeta la política de uso de Overpass
// (agente identificable, una consulta a la vez, límite de resultados).
import { osm } from "./adapters.mjs";

export const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
export const OSM_ATTRIBUTION = "Datos © colaboradores de OpenStreetMap (ODbL)";
export const CATEGORIES = Object.freeze({
  todas: { label: "Todos los rubros", filters: ['["shop"]', '["office"]', '["craft"]', '["amenity"~"^(restaurant|cafe|fast_food|bar|pub|ice_cream|dentist|clinic|doctors|pharmacy|veterinary)$"]', '["tourism"~"^(hotel|hostel|guest_house|motel|apartment)$"]', '["healthcare"]'] },
  comercio: { label: "Comercio y tiendas", filters: ['["shop"]'] },
  gastronomia: { label: "Restaurantes y cafés", filters: ['["amenity"~"^(restaurant|cafe|fast_food|bar|pub|ice_cream)$"]'] },
  salud: { label: "Salud (clínicas, dentistas, farmacias, veterinarias)", filters: ['["amenity"~"^(dentist|clinic|doctors|pharmacy|veterinary)$"]', '["healthcare"]'] },
  servicios: { label: "Oficinas y servicios profesionales", filters: ['["office"]'] },
  turismo: { label: "Hoteles y alojamiento", filters: ['["tourism"~"^(hotel|hostel|guest_house|motel|apartment)$"]'] },
  talleres: { label: "Talleres y oficios", filters: ['["craft"]'] }
});
export const WEBSITE = Object.freeze({ todas: "Con y sin sitio web", con: "Solo con sitio web (se pueden analizar)", sin: "Solo sin sitio web registrado (posible necesidad de web)" });
export const SUGGESTED_COMMUNES = Object.freeze(["Viña del Mar", "Valparaíso", "Concón", "Quilpué", "Villa Alemana", "Limache", "Olmué", "Quillota", "La Calera", "Los Andes", "San Felipe", "San Antonio", "Casablanca", "Santiago", "Providencia", "Las Condes", "Ñuñoa"]);

const COMMUNE = /^[\p{L}][\p{L} .'-]{1,47}$/u;

export function buildOverpassQuery({ commune, category = "todas", website = "todas", limit = 60 } = {}) {
  const name = String(commune || "").trim().replace(/\s+/g, " ");
  if (!COMMUNE.test(name)) throw Error("Comuna inválida: escribe solo el nombre (ej.: Viña del Mar).");
  const cat = CATEGORIES[category]; if (!cat) throw Error("Rubro inválido.");
  if (!Object.hasOwn(WEBSITE, website)) throw Error("Filtro de sitio web inválido.");
  const n = Math.max(1, Math.min(150, Number(limit) || 60));
  const web = website === "con" ? '["website"]' : website === "sin" ? '[!"website"][!"contact:website"]' : "";
  const esc = name.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `[out:json][timeout:25];area["name"="${esc}"]["boundary"="administrative"]["admin_level"="8"]->.a;(` +
    cat.filters.map(f => `nwr(area.a)["name"]${f}${web};`).join("") + `);out tags center ${n};`;
}

export async function discoverOsm({ commune, category = "todas", website = "todas", limit = 60, country = "CL", fetchImpl = globalThis.fetch, timeoutMs = 40000 } = {}) {
  const query = buildOverpassQuery({ commune, category, website, limit });
  let r;
  try {
    r = await fetchImpl(OVERPASS_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "MasterTechGrowthOS/0.4 (contacto@mastertechg.com)" },
      body: "data=" + encodeURIComponent(query), signal: AbortSignal.timeout(timeoutMs) });
  } catch { throw Error("No se pudo conectar con OpenStreetMap. Revisa tu conexión e intenta de nuevo en un minuto."); }
  if (r.status === 429 || r.status === 504) throw Error("OpenStreetMap está ocupado en este momento. Intenta de nuevo en uno o dos minutos.");
  if (!r.ok) throw Error("OpenStreetMap respondió con un error (" + r.status + ").");
  const text = await r.text();
  let rows;
  try { rows = osm(text, { country, source: "osm" }); } catch { throw Error("Respuesta de OpenStreetMap no válida."); }
  const city = String(commune).trim();
  for (const row of rows) {
    if (!row.ciudad) row.ciudad = city;
    if (!row.sitio_web) row.nota = "OpenStreetMap no registra sitio web: verificar antes de ofrecer.";
  }
  return { rows: rows.slice(0, Number(limit) || 60), attribution: OSM_ATTRIBUTION };
}
