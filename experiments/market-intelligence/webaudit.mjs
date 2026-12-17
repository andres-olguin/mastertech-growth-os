// Análisis NO intrusivo de la página de inicio de un sitio corporativo.
// Reglas: 1 petición GET a la portada (+ robots.txt); respeta robots.txt; sin rastreo, sin formularios, sin autenticación,
// sin ejecutar JavaScript; User-Agent identificable; límite de tamaño y tiempo; bloquea destinos locales/privados.
// Cada observación es un HECHO medido (con evidencia) o una INFERENCIA (marcada como tal). Medición única: no es una prueba de carga.
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
export const UA = "MasterTechGrowthOS-Audit/1.0 (+https://mastertechg.com; auditoria no intrusiva, 1 peticion por sitio)";
const LIMITS = { timeoutMs: 10000, maxBytes: 1_500_000, slowTtfbMs: 1500, slowTotalMs: 4000 };

const privateIp = ip => /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|fc|fd|fe80)/i.test(ip);
export async function assertPublicTarget(url, { allowLocal = false } = {}) {
  const u = new URL(url); if (!/^https?:$/.test(u.protocol)) throw new Error("solo http/https");
  if (allowLocal) return u;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("destino local no permitido");
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map(a => a.address);
  if (ips.some(privateIp)) throw new Error("destino de red privada no permitido");
  return u;
}
export function parseRobots(txt, ua = "mastertechgrowthos-audit") {
  const groups = []; let cur = null;
  for (const raw of String(txt).split(/\r?\n/)) { const l = raw.replace(/#.*/, "").trim(); const m = l.match(/^([a-z-]+)\s*:\s*(.*)$/i); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === "user-agent") { if (!cur || cur.rules.length) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(v.toLowerCase()); }
    else if (cur && (k === "disallow" || k === "allow")) cur.rules.push([k, v]); }
  const g = groups.find(x => x.agents.some(a => a !== "*" && ua.includes(a))) || groups.find(x => x.agents.includes("*"));
  return path => { if (!g) return true; let best = null;
    for (const [k, v] of g.rules) if (v && path.startsWith(v) && (!best || v.length >= best[1].length)) best = [k, v];
    return !best || best[0] === "allow"; };
}
const tag = (html, re) => (html.match(re) || [])[1];
const attr = (t, a) => (t.match(new RegExp(`\\b${a}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i")) || []).slice(2).find(x => x !== undefined);


// Perfil descriptivo obtenido SOLAMENTE de la portada oficial visitada por auditSite.
// No es una búsqueda general ni acredita propiedad de las redes, imágenes o enlaces.
// No recolecta correos, teléfonos ni identidades de personas.
const cleanPublicText = value => String(value || "").replace(/<[^>]+>/g," ")
  .replace(/&(amp|quot|apos|lt|gt|nbsp);/gi, (_,n)=>({amp:"&",quot:'"',apos:"'",lt:"<",gt:">",nbsp:" "}[n.toLowerCase()]))
  .replace(/\s+/g," ").trim().slice(0,450);
const publicUrl = (value, base, onlySameOrigin = false) => {
  try {
    if (!value || !base) return null;
    const u = new URL(String(value).replace(/&amp;/gi,"&"), base);
    if (!["http:","https:"].includes(u.protocol) || u.username || u.password || u.href.length > 1000) return null;
    if (onlySameOrigin && u.origin !== new URL(base).origin) return null;
    return u.href;
  } catch { return null; }
};
export function extractPublicProfile(html, { finalUrl = "" } = {}) {
  const sourceUrl = publicUrl(finalUrl, finalUrl);
  if (!sourceUrl) return {sourceUrl:null, description:"", imageUrl:null, contactUrl:null, socialLinks:[]};
  const metas = String(html || "").match(/<meta\b[^>]*>/gi) || [];
  const meta = (...names) => {
    const m = metas.find(t => names.includes(String(attr(t,"property") || attr(t,"name") || "").toLowerCase()));
    return m ? cleanPublicText(attr(m,"content")) : "";
  };
  const description = meta("description","og:description","twitter:description");
  const rawImage = meta("og:image","twitter:image");
  const img = publicUrl(rawImage, sourceUrl, true);
  // No reproducir recursos de terceros, esquemas inseguros o imagenes sin HTTPS.
  const imageUrl = img && new URL(img).protocol === "https:" ? img : null;
  const socialHosts = {instagram:["instagram.com"],facebook:["facebook.com","fb.com"],linkedin:["linkedin.com"],tiktok:["tiktok.com"],youtube:["youtube.com","youtu.be"],x:["x.com","twitter.com"]};
  const socialLinks = [], seen = new Set();
  let contactUrl = null;
  const anchors = String(html || "").match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
  for (const a of anchors.slice(0,300)) {
    const url = publicUrl(attr(a,"href"), sourceUrl);
    if (!url) continue;
    const host = new URL(url).hostname.replace(/^www\./i,"").toLowerCase();
    const network = Object.entries(socialHosts).find(([,hosts]) => hosts.some(h=>host===h || host.endsWith("."+h)))?.[0];
    if (network && !seen.has(network) && socialLinks.length < 8) {
      seen.add(network); socialLinks.push({network,url,sourceUrl});
    }
    const same = publicUrl(url, sourceUrl, true);
    const label = cleanPublicText(a.replace(/^<a\b[^>]*>/i,"").replace(/<\/a>$/i,""));
    if (!contactUrl && same && same!==sourceUrl && /(?:contact|contacto|contato|cotiz|presupuesto|reserv|agenda)/i.test(new URL(same).pathname+" "+label)) contactUrl=same;
  }
  return {sourceUrl,description,imageUrl,contactUrl,socialLinks};
}

export function analyzeHtml(html, { finalUrl, status = 200, ttfbMs = 0, totalMs = 0, headers = {}, industry = "", year = new Date().getFullYear() } = {}) {
  const obs = []; const add = (categoria, id, kind, evidencia, severidad, need) => obs.push({ categoria, id, kind, evidencia, severidad, need });
  const h = html || "";
  if (finalUrl && finalUrl.startsWith("http://")) add("seguridad", "sin_https", "hecho", `la portada termina en ${finalUrl} (HTTP sin cifrado)`, "alta", "sitio_sin_https");
  if (status >= 400) add("rendimiento", "http_error", "hecho", `la portada respondió HTTP ${status}`, "alta", "sitio_caido_o_lento");
  if (ttfbMs > LIMITS.slowTtfbMs || totalMs > LIMITS.slowTotalMs) add("rendimiento", "lento", "hecho", `tiempo al primer byte ${ttfbMs} ms, descarga total ${totalMs} ms (medición única)`, "media", "sitio_caido_o_lento");
  const bytes = Buffer.byteLength(h); const scripts = (h.match(/<script\b/gi) || []).length; const imgs = h.match(/<img\b[^>]*>/gi) || [];
  if (bytes > 700_000 || scripts > 25) add("rendimiento", "pesado", "hecho", `HTML ${Math.round(bytes / 1024)} KB, ${scripts} etiquetas script`, "baja");
  const viewport = /<meta\b[^>]*name\s*=\s*["']viewport["']/i.test(h);
  if (!viewport) add("rendimiento", "sin_viewport", "hecho", "no declara meta viewport (probable mala visualización móvil)", "media", "sitio_sin_adaptacion_movil");
  const title = (tag(h, /<title[^>]*>([\s\S]*?)<\/title>/i) || "").trim();
  const desc = /<meta\b[^>]*name\s*=\s*["']description["'][^>]*content\s*=\s*["'][^"']{20,}/i.test(h) || /<meta\b[^>]*content\s*=\s*["'][^"']{20,}["'][^>]*name\s*=\s*["']description["']/i.test(h);
  const h1 = (h.match(/<h1\b/gi) || []).length;
  const seoMiss = [!title || title.length < 10 ? "título" : "", !desc ? "meta description" : "", h1 === 0 ? "H1" : ""].filter(Boolean);
  if (seoMiss.length) add("seo", "seo_basico", "hecho", `falta o es insuficiente: ${seoMiss.join(", ")}`, seoMiss.length >= 2 ? "alta" : "media", seoMiss.length >= 2 ? "seo_basico_ausente" : undefined);
  if (h1 > 1) add("seo", "multiples_h1", "hecho", `${h1} etiquetas H1`, "baja");
  if (!/<link\b[^>]*rel\s*=\s*["']canonical["']/i.test(h)) add("seo", "sin_canonical", "hecho", "sin enlace canonical", "baja");
  if (!/property\s*=\s*["']og:/i.test(h)) add("seo", "sin_open_graph", "hecho", "sin etiquetas Open Graph (previsualización en redes)", "baja");
  const lang = /<html\b[^>]*\blang\s*=/i.test(h);
  const noAlt = imgs.filter(t => attr(t, "alt") === undefined).length;
  const inputs = (h.match(/<input\b[^>]*>/gi) || []).filter(t => !/type\s*=\s*["']?(hidden|submit|button|image)/i.test(t));
  const unlabeled = inputs.filter(t => !attr(t, "aria-label") && !attr(t, "placeholder") && !(attr(t, "id") && new RegExp(`for\\s*=\\s*["']${attr(t, "id")}["']`, "i").test(h))).length;
  const a11y = [!lang ? "sin atributo lang" : "", imgs.length && noAlt / imgs.length > 0.5 ? `${noAlt}/${imgs.length} imágenes sin alt` : "", unlabeled ? `${unlabeled} campo(s) sin etiqueta` : ""].filter(Boolean);
  if (a11y.length) add("accesibilidad", "a11y_basica", "hecho", a11y.join("; "), a11y.length >= 2 ? "media" : "baja", a11y.length >= 2 ? "accesibilidad_deficiente" : undefined);
  const contact = /href\s*=\s*["'](mailto:|tel:|https?:\/\/(wa\.me|api\.whatsapp\.com))/i.test(h);
  const form = /<form\b/i.test(h);
  if (!contact && !form) add("presencia", "sin_contacto", "hecho", "no se encontró correo, teléfono, WhatsApp ni formulario en la portada", "alta", "sin_contacto_visible");
  else if (!form) add("presencia", "sin_formulario", "hecho", "sin formulario de contacto en la portada", "baja", "sin_formulario_contacto");
  const social = [...new Set((h.match(/https?:\/\/(?:www\.)?(facebook|instagram|linkedin|tiktok|youtube|twitter|x)\.com\/[^\s"'<>]+/gi) || []).map(u => u.match(/(facebook|instagram|linkedin|tiktok|youtube|twitter|x)\.com/i)[1].toLowerCase()))];
  if (!social.length) add("presencia", "sin_redes", "hecho", "la portada no enlaza redes sociales", "baja", "sin_redes_enlazadas");
  const platform = /cdn\.shopify|Shopify\.theme/i.test(h) ? "shopify" : /wp-content|wp-json/i.test(h) ? "wordpress" : /wixstatic|wix\.com/i.test(h) ? "wix" : /squarespace/i.test(h) ? "squarespace" : /woocommerce/i.test(h) ? "woocommerce" : "desconocida";
  const shop = /add[-_ ]to[-_ ]cart|carrito|woocommerce|cdn\.shopify|checkout/i.test(h);
  if (!shop && industry === "comercio_minorista") add("presencia", "sin_tienda_senal", "inferencia", "comercio minorista sin señales de carrito/checkout en la portada (puede vender por otra vía)", "media", "sin_tienda_online");
  const years = [...h.matchAll(/(?:©|&copy;|copyright)\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/gi)].map(m => Number(m[1])).filter(y => y > 1995 && y <= year);
  if (years.length && Math.max(...years) <= year - 3) add("contenido", "posible_desactualizado", "inferencia", `el pie indica © ${Math.max(...years)} (puede ser solo un texto sin actualizar)`, "baja", "sitio_desactualizado");
  const hsts = !!headers["strict-transport-security"]; if (finalUrl?.startsWith("https://") && !hsts) add("seguridad", "sin_hsts", "hecho", "sin cabecera Strict-Transport-Security", "baja");
  return { observations: obs, summary: { title, platform, social, bytes, scripts, images: imgs.length, hasViewport: viewport, hasForm: form, status, ttfbMs, totalMs, publicProfile: extractPublicProfile(h,{finalUrl}) } };
}

export async function auditSite(url, { fetchImpl = globalThis.fetch, allowLocal = false, industry = "", now = new Date(), limits = LIMITS } = {}) {
  const base = { url, auditedAt: now.toISOString() };
  let u;
  try { u = await assertPublicTarget(/^[a-z]+:\/\//i.test(url) ? url : "https://" + url, { allowLocal }); } catch (e) { return { ...base, skipped: "destino_no_permitido", error: e.message, observations: [], needs: [] }; }
  const get = async (target, max) => {
    const t0 = performance.now();
    let current = target, res;
    for (let redirects = 0; redirects <= 3; redirects++) {
      // Validar cada redirección: fetch() con redirect:follow podría saltar a IPs privadas.
      await assertPublicTarget(current,{allowLocal});
      res = await fetchImpl(current, {redirect:"manual",headers:{"user-agent":UA,accept:"text/html,*/*;q=0.5"},signal:AbortSignal.timeout(limits.timeoutMs)});
      if (![301,302,303,307,308].includes(res.status)) {
        const ttfb = Math.round(performance.now()-t0);
        const reader = res.body?.getReader?.();let buf=Buffer.alloc(0);
        if (reader) {for(;;){const {done,value}=await reader.read();if(done)break;buf=Buffer.concat([buf,value]);if(buf.length>=max){await reader.cancel();break}}}
        else buf=Buffer.from(await res.text());
        return {res,text:buf.toString("utf8"),ttfb,total:Math.round(performance.now()-t0),finalUrl:current};
      }
      const next = res.headers?.get?.("location");
      if (!next) throw Error("Redirección web sin destino.");
      current = new URL(next,current).href;
    }
    throw Error("Demasiadas redirecciones web.");
  };
  try { const r = await get(new URL("/robots.txt", u).href, 100_000);
    if (r.res.ok && !parseRobots(r.text)(u.pathname || "/")) return { ...base, skipped: "robots_txt", error: "robots.txt no permite acceder a la portada", observations: [], needs: [] }; } catch { /* sin robots: se continúa */ }
  let page; try { page = await get(u.href, limits.maxBytes); } catch (e) {
    const ob = [{ categoria: "rendimiento", id: "sin_respuesta", kind: "hecho", evidencia: `no se pudo obtener la portada (${e.name === "TimeoutError" ? "tiempo agotado" : e.cause?.code || e.message}); medición única`, severidad: "alta", need: "sitio_caido_o_lento" }];
    return { ...base, reachable: false, observations: ob, needs: needsOf(ob) }; }
  const finalUrl = page.finalUrl || page.res.url || u.href; const headers = Object.fromEntries(page.res.headers?.entries?.() || []);
  const a = analyzeHtml(page.text, { finalUrl, status: page.res.status, ttfbMs: page.ttfb, totalMs: page.total, headers, industry, year: now.getFullYear() });
  return { ...base, finalUrl, reachable: page.res.status < 400, ...a, needs: needsOf(a.observations) };
}
const needsOf = obs => { const m = new Map(); for (const o of obs) if (o.need && !m.has(o.need)) m.set(o.need, { need: o.need, kind: o.kind, evidence: o.evidencia }); return [...m.values()]; };

// Aplica el resultado a una empresa: reemplaza necesidades de auditorías previas y limpia inferencias que el hecho contradice.
export function applyAudit(c, audit) {
  if (audit.skipped) return c;
  c.needMeta ||= {};
  for (const n of [...c.needs]) if (c.needMeta[n]?.source === "webaudit") { c.needs = c.needs.filter(x => x !== n); delete c.needMeta[n]; }
  if (audit.reachable) { c.needs = c.needs.filter(n => !(n === "sin_sitio_web" && c.needMeta[n]?.kind === "inferencia")); delete c.needMeta.sin_sitio_web; }
  for (const n of audit.needs) { if (!c.needs.includes(n.need)) c.needs.push(n.need); c.needMeta[n.need] = { kind: n.kind, evidence: n.evidence, source: "webaudit", at: audit.auditedAt }; }
  c.web = { url: audit.finalUrl || audit.url, auditedAt: audit.auditedAt, reachable: !!audit.reachable, summary: audit.summary || null, observations: audit.observations };
  return c;
}
