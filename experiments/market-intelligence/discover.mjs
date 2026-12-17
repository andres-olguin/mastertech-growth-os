// Descubrimiento de empresas reales en OpenStreetMap (Overpass API) por comuna y rubro.
// Solo etiquetas de empresa (nombre, rubro, sitio web, ciudad); el adaptador osm descarta teléfonos y correos.
// Datos © colaboradores de OpenStreetMap (ODbL 1.0): uso interno, sin republicar la base.
// Servidores Overpass públicos que admiten uso por aplicaciones (wiki OSM, revisado 17-12-2026). No se usa overpass-api.de:
// su política desaconseja el uso desde aplicaciones y el uso comercial. Agente identificable, una consulta a la vez,
// límite de resultados y respaldo automático al siguiente servidor si uno está saturado o caído.
import { osm } from "./adapters.mjs";

export const OVERPASS_ENDPOINTS = Object.freeze([
  "https://ovp.dresel.systems/api-sa/interpreter",      // Sudamérica, 4 consultas simultáneas por IP (verificado con Viña del Mar, 17-12-2026)
  "https://overpass.private.coffee/api/interpreter",   // global, sin límite de solicitudes (caído el 17-12-2026)
  "https://maps.vk.com/osm/tools/overpass/api/interpreter" // global, sin límite informado
]);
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
  const web = website === "con" ? '["website"]' : website === "sin" ? '[!"website"][!"contact:website"][!"url"]' : "";
  const esc = name.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return `[out:json][timeout:25];area["name"="${esc}"]["boundary"="administrative"]["admin_level"="8"]->.a;(` +
    cat.filters.map(f => `nwr(area.a)["name"]${f}${web};`).join("") + `);out tags center ${Math.min(300, n * 2)};`; // el doble: luego se excluyen cadenas
}

export async function discoverOsm({ commune, category = "todas", website = "todas", limit = 60, country = "CL", fetchImpl = globalThis.fetch, timeoutMs = 35000, endpoints = OVERPASS_ENDPOINTS } = {}) {
  const query = buildOverpassQuery({ commune, category, website, limit });
  let r = null, last = "";
  for (const url of endpoints) {
    try {
      r = await fetchImpl(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "MasterTechGrowthOS/0.5 (contacto@mastertechg.com)" },
        body: "data=" + encodeURIComponent(query), signal: AbortSignal.timeout(timeoutMs) });
    } catch { r = null; last = "conexión"; continue; }
    if (r.ok) {
      // Algunos servidores responden 200 con una página HTML de error o un JSON con «runtime error»: cuenta como falla.
      let json = null; try { json = JSON.parse(await r.text()); } catch { json = null; }
      if (json && Array.isArray(json.elements) && !/runtime error/i.test(String(json.remark || ""))) { r = json; break; }
      last = "respuesta inválida"; r = null; continue;
    }
    if (r.status === 400) throw Error("La consulta no fue aceptada por OpenStreetMap. Revisa el nombre de la comuna.");
    last = String(r.status); r = null; // 429, 5xx u otro: probar el siguiente servidor
  }
  if (!r) throw Error(last === "conexión" ? "No se pudo conectar con OpenStreetMap. Revisa tu conexión e intenta de nuevo en un minuto."
    : "Los servidores de OpenStreetMap están ocupados (último error " + last + "). Intenta de nuevo en uno o dos minutos.");
  // Las cadenas con marca nacional (Jumbo, Lider, farmacias de cadena…) no son prospectos realistas: se excluyen.
  const chains = r.elements.filter(e => e.tags?.brand || e.tags?.["brand:wikidata"]).length;
  const own = { elements: r.elements.filter(e => !(e.tags?.brand || e.tags?.["brand:wikidata"])) };
  let rows;
  try { rows = osm(JSON.stringify(own), { country, source: "osm" }); } catch { throw Error("Respuesta de OpenStreetMap no válida."); }
  const city = String(commune).trim();
  for (const row of rows) {
    if (!row.ciudad) row.ciudad = city;
    if (!row.sitio_web) row.nota = "OpenStreetMap no registra sitio web: verificar antes de ofrecer.";
  }
  return { rows: rows.slice(0, Number(limit) || 60), chains, attribution: OSM_ATTRIBUTION };
}
