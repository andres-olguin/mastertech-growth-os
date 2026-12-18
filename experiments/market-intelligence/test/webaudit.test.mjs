import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { analyzeHtml, auditSite, applyAudit, parseRobots, assertPublicTarget, extractPublicProfile } from "../webaudit.mjs";

const GOOD = `<!doctype html><html lang="es"><head><title>Ferretería Demo Uno - Herramientas</title><meta name="description" content="Venta de herramientas y materiales de construcción en Viña del Mar."><meta name="viewport" content="width=device-width"><link rel="canonical" href="/"><meta property="og:title" content="x"></head><body><h1>Ferretería Demo</h1><img src="a.jpg" alt="a"><a href="mailto:hola@demo.example">Escríbanos</a><form><label for="n">Nombre</label><input id="n"></form><a href="https://instagram.com/demo">ig</a><footer>© 2026 Demo</footer></body></html>`;
const BAD = `<html><head></head><body><img src="a.jpg"><img src="b.jpg"><input name="q"><footer>© 2019 Demo</footer></body></html>`;
let srv, base, hits;
before(async () => { hits = []; srv = createServer((req, res) => { hits.push(req.url + "|" + req.headers["user-agent"]);
  if (req.url === "/robots.txt") { res.end(req.headers.host && base && req.headers["x-t"] ? "" : (globalThis.__robots || "")); return; }
  const m = { "/good/": GOOD, "/bad/": BAD }[req.url.split("?")[0]];
  if (req.url.startsWith("/loop")) { res.statusCode = 302; res.setHeader("location","/loop"); return res.end(); }
  if (req.url.startsWith("/err")) { res.statusCode = 503; return res.end("x"); }
  res.setHeader("content-type", "text/html"); res.end(m ?? GOOD); });
  await new Promise(r => srv.listen(0, "127.0.0.1", r)); base = `http://127.0.0.1:${srv.address().port}`; });
after(() => srv.close());

test("sitio bien hecho: solo observaciones menores (sin necesidades críticas)", () => {
  const r = analyzeHtml(GOOD, { finalUrl: "https://demo.example/", ttfbMs: 200, totalMs: 500, headers: { "strict-transport-security": "x" }, year: 2026 });
  assert.deepEqual(r.observations.filter(o => o.need), []); assert.equal(r.summary.platform, "desconocida");
});
test("sitio deficiente: necesidades observables con evidencia y tipo", () => {
  const r = analyzeHtml(BAD, { finalUrl: "http://demo.example/", ttfbMs: 100, totalMs: 200, industry: "comercio_minorista", year: 2026 });
  const needs = Object.fromEntries(r.observations.filter(o => o.need).map(o => [o.need, o.kind]));
  assert.equal(needs.sitio_sin_https, "hecho"); assert.equal(needs.sitio_sin_adaptacion_movil, "hecho"); assert.equal(needs.seo_basico_ausente, "hecho");
  assert.equal(needs.accesibilidad_deficiente, "hecho"); assert.equal(needs.sin_contacto_visible, "hecho"); assert.equal(needs.sin_redes_enlazadas, "hecho");
  assert.equal(needs.sin_tienda_online, "inferencia"); assert.equal(needs.sitio_desactualizado, "inferencia");
  assert.ok(r.observations.every(o => o.evidencia));
});
test("lentitud y HTTP 5xx se registran como hechos", () => {
  assert.ok(analyzeHtml(GOOD, { finalUrl: "https://a.example", ttfbMs: 2500, totalMs: 3000 }).observations.some(o => o.need === "sitio_caido_o_lento"));
  assert.ok(analyzeHtml("", { finalUrl: "https://a.example", status: 503 }).observations.some(o => o.id === "http_error"));
});
test("robots.txt: reglas por agente, longest-match y allow", () => {
  assert.equal(parseRobots("User-agent: *\nDisallow: /")("/"), false);
  assert.equal(parseRobots("User-agent: *\nDisallow: /privado\nAllow: /privado/ok")("/privado/ok"), true);
  assert.equal(parseRobots("User-agent: *\nDisallow:")("/"), true); assert.equal(parseRobots("")("/"), true);
  assert.equal(parseRobots("User-agent: MasterTechGrowthOS-Audit\nDisallow: /\nUser-agent: *\nAllow: /")("/"), false);
});
test("destinos locales/privados se bloquean por defecto", async () => {
  for (const u of ["http://localhost:3000", "http://127.0.0.1/", "http://192.168.1.10/", "http://[::1]/", "ftp://x.example"]) await assert.rejects(() => assertPublicTarget(u));
  assert.equal((await auditSite("http://10.0.0.5/")).skipped, "destino_no_permitido");
});
test("auditSite real contra servidor local: 2 peticiones máx, UA identificable, resultado aplicable", async () => {
  globalThis.__robots = ""; hits.length = 0;
  const a = await auditSite(base + "/bad/", { allowLocal: true, industry: "comercio_minorista" });
  assert.equal(hits.length, 2); assert.ok(hits.every(h => h.includes("MasterTechGrowthOS-Audit")));
  assert.ok(a.needs.some(n => n.need === "sitio_sin_https"));
  const c = { needs: ["sin_sitio_web", "cotizacion_manual"], needMeta: { sin_sitio_web: { kind: "inferencia" }, cotizacion_manual: { kind: "declarado" } } };
  applyAudit(c, a);
  assert.ok(!c.needs.includes("sin_sitio_web") && c.needs.includes("cotizacion_manual") && c.needs.includes("seo_basico_ausente"));
  assert.equal(c.needMeta.seo_basico_ausente.source, "webaudit"); assert.equal(c.web.reachable, true);
  applyAudit(c, await auditSite(base + "/good/", { allowLocal: true })); // reemplaza hallazgos previos
  assert.ok(!c.needs.includes("seo_basico_ausente") && c.needs.includes("cotizacion_manual"));
});
test("robots.txt que prohíbe: no se pide la portada", async () => {
  globalThis.__robots = "User-agent: *\nDisallow: /"; hits.length = 0;
  const a = await auditSite(base + "/good/", { allowLocal: true });
  assert.equal(a.skipped, "robots_txt"); assert.equal(hits.length, 1); globalThis.__robots = "";
});
test("error del servidor y sitio inalcanzable producen hechos, no excepciones", async () => {
  const a = await auditSite(base + "/err", { allowLocal: true }); assert.equal(a.reachable, false); assert.ok(a.needs.some(n => n.need === "sitio_caido_o_lento"));
  const b = await auditSite("http://127.0.0.1:1/", { allowLocal: true, limits: { timeoutMs: 1500, maxBytes: 1000 } }); assert.equal(b.reachable, false); assert.equal(b.observations[0].id, "sin_respuesta");
});

test("perfil de sitio real conserva fuente, contacto y redes corporativas sin extraer datos personales", () => {
  const html = '<html><head><meta name="description" content="Servicios de mantencion &amp; reparacion">'
    + '<meta property="og:image" content="/images/portada.webp"></head><body>'
    + '<a href="/contacto">Contacto</a><a href="https://www.instagram.com/empresa/">Instagram</a>'
    + '<a href="mailto:persona@example.com">Correo</a></body></html>';
  const p = extractPublicProfile(html,{finalUrl:"https://ejemplo.cl/"});
  assert.equal(p.sourceUrl,"https://ejemplo.cl/");
  assert.equal(p.description,"Servicios de mantencion & reparacion");
  assert.equal(p.imageUrl,"https://ejemplo.cl/images/portada.webp");
  assert.equal(p.contactUrl,"https://ejemplo.cl/contacto");
  assert.deepEqual(p.socialLinks.map(s=>s.network),["instagram"]);
  assert.ok(!JSON.stringify(p).includes("persona@example.com"));
});
test("metadatos de imágenes de terceros, URLs javascript y red local no se muestran como imagen corporativa", () => {
  const html = '<meta property="og:image" content="https://tercero.example/copia.png">'
    + '<a href="javascript:alert(1)">Contacto</a><a href="/contacto">Contacto oficial</a>';
  const p = extractPublicProfile(html,{finalUrl:"https://empresa.example"});
  assert.equal(p.imageUrl,null);
  assert.equal(p.contactUrl,"https://empresa.example/contacto");
  assert.equal(p.socialLinks.length,0);
  const other=extractPublicProfile('<meta property="og:image" content="http://empresa.example/banner.jpg">',{finalUrl:"https://empresa.example/"});
  assert.equal(other.imageUrl,null);
});

test("auditoría corta redirecciones excesivas sin seguirlas indefinidamente", async () => {
  globalThis.__robots="";hits.length=0;
  const a=await auditSite(base+"/loop",{allowLocal:true});
  assert.equal(a.reachable,false);
  assert.match(a.observations[0].evidencia,/Demasiadas redirecciones/);
  assert.ok(hits.filter(x=>x.startsWith("/loop")).length<=4);
});

test("el enlace visible a una pagina de contacto evita falso diagnostico de falta de contacto", () => {
  const html='<html lang="es"><head><title>Ferretería local</title><meta name="viewport" content="width=device-width"></head>'
    +'<body><h1>Servicios de ferretería</h1><a href="/contacto">Contacto</a></body></html>';
  const report=analyzeHtml(html,{finalUrl:"https://empresa.example/"});
  assert.ok(!report.observations.some(x=>x.id==="sin_contacto"));
  assert.equal(report.summary.publicProfile.contactUrl,"https://empresa.example/contacto");
});
