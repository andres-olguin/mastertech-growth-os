import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { request } from "node:http";
import { readFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.mjs";
import { openStore } from "../storage.mjs";
import { importCsv } from "../store.mjs";

let app, port, T; const get = (p, o = {}) => fetch(`http://127.0.0.1:${port}${p}`, o);
const post = (p, body, token = T) => fetch(`http://127.0.0.1:${port}${p}`, { method: "POST", headers: { "content-type": "application/json", ...(token ? { "x-mi-token": token } : {}) }, body: JSON.stringify(body) });
before(async () => {
  const store = openStore({ path: join(mkdtempSync(join(tmpdir(), "mi-ui-")), "db.json") }); const db = store.load();
  importCsv(db, readFileSync(new URL("../data/synthetic.csv", import.meta.url), "utf8")); store.save(db);
  const page = "<html lang=es><head><title>Ferretería</title></head><body><h1>x</h1></body></html>";
  const fakeFetch = async u => ({ ok: true, status: 200, url: String(u), headers: new Map(), text: async () => String(u).endsWith("robots.txt") ? "" : page });
  app = createApp({ store, fetchImpl: fakeFetch, allowLocalAudit: true, now: () => new Date("2026-12-14T12:00:00Z") }); port = await app.listen(0); T = app.token;
});
after(() => app.close());
const first = async q => (await (await get("/api/companies?" + q)).json()).items;

test("la página no contiene datos de empresas, trae CSP estricta y token", async () => {
  const r = await get("/"); const t = await r.text(); const csp = r.headers.get("content-security-policy");
  assert.match(csp, /default-src 'none'/); assert.match(csp, /script-src 'nonce-/); assert.ok(t.includes(T)); assert.ok(!t.includes("Ferretería Demo"));
});
test("rechaza Host ajeno (DNS rebinding) y escrituras sin token", async () => {
  const code = await new Promise(r => request({ host: "127.0.0.1", port, path: "/api/status", headers: { host: "evil.example" } }, res => r(res.statusCode)).end());
  assert.equal(code, 403);
  assert.equal((await post("/api/import", { text: "" }, null)).status, 403); assert.equal((await post("/api/import", { text: "" }, "x")).status, 403);
});
test("listado con búsqueda, filtros por país/industria/oportunidad y facetas", async () => {
  const all = await first(""); assert.ok(all.length >= 9); assert.ok(all.every((c, i) => i === 0 || all[i - 1].score >= c.score));
  assert.ok((await first("country=CL")).every(c => c.country === "CL"));
  assert.ok((await first("q=dental")).length === 1); assert.ok((await first("service=T04")).every(c => c.services.includes("T04")));
  const d = await (await get("/api/companies")).json(); assert.ok(d.facets.country.CL > 0 && d.facets.industry);
  assert.ok((await first("min=9999")).length === 0);
});
test("prioritarias: solo prestación ofertable y con acción sugerida", async () => {
  const l = await (await get("/api/priority")).json(); assert.ok(l.length > 0 && l.every(c => c.services.length && c.action));
});
test("flujo: contacto → oportunidad → etapa → seguimiento → cobro → export", async () => {
  const c = (await first("q=eventos"))[0], b = "/api/company/" + c.id;
  assert.equal((await post(b + "/stage", { stage: "contactado" })).status, 422);
  assert.equal((await post(b + "/contact", { basis: "referido", channel: "whatsapp_frio" })).status, 422);
  assert.equal((await post(b + "/contact", { basis: "referido por cliente", channel: "referido", decisorAccess: "referido" })).status, 200);
  assert.equal((await post(b + "/opportunity", { service: "T05", amount: 200000, currency: "CLP", decisionDate: "2026-12-18", payDate: "2026-12-30" })).status, 200);
  assert.equal((await post(b + "/opportunity", { service: "S02" })).status, 422);
  assert.equal((await post(b + "/stage", { stage: "contactado" })).status, 200);
  assert.equal((await post(b + "/followup", { date: "2026-12-16", note: "llamar" })).status, 200);
  assert.equal((await (await get("/api/followups?due=2026-12-31")).json()).length, 1);
  const cob = await (await get("/api/cobros")).json(); assert.equal(cob.totals.CLP, 200000);
  const csv = await (await get("/api/export?ids=" + c.id)).text(); assert.match(csv, /Eventos Demo/); assert.match(csv, /2026-12-30/); assert.equal(csv.trim().split("\n").length, 2);
  const full = await (await get(b)).json(); assert.ok(full.scoring.factors.find(f => f.factor === "acceso_decisor").points === 12);
});
test("borrador por API (plantilla) y Gemini desactivado explica por qué", async () => {
  const c = (await first("q=transportes"))[0]; const r = await (await post(`/api/company/${c.id}/draft`, { gemini: true })).json();
  assert.equal(r.source, "plantilla"); assert.match(r.fallbackReason, /desactivado/);
  assert.equal((await (await get("/api/status")).json()).gemini.enabled, false);
});
test("análisis web por API aplica necesidades observadas", async () => {
  const c = (await first("q=ferreter"))[0]; const r = await (await post(`/api/company/${c.id}/audit`, {})).json();
  assert.equal(r.reachable, true); assert.ok(r.needs.some(n => n.need === "sitio_sin_adaptacion_movil"));
  assert.equal((await (await get("/api/company/" + c.id)).json()).web.reachable, true);
});
test("importación por API respeta separación sintético/real y adaptadores", async () => {
  const bad = await (await post("/api/import", { adapter: "denue", text: "nom_estab,entidad\nTaller X,Jalisco" })).json(); assert.equal(bad.rejected.length, 1);
  const ok = await (await post("/api/import", { adapter: "csv", text: "nombre,pais,fuente\nNueva Demo,Chile,sintetico" })).json(); assert.equal(ok.added, 1);
  assert.equal((await post("/api/import", { adapter: "nada", text: "" })).status, 400);
});


test("recursos oficiales locales: favicon, logo, tipografía y manifest sin ampliar acceso a archivos", async () => {
  const r = await get("/"); const html = await r.text();
  assert.match(html, /rel="icon"/); assert.match(html, /rel="manifest"/); assert.match(r.headers.get("content-security-policy"), /font-src 'self'; manifest-src 'self'/);
  for (const [path,type] of [["/favicon.ico","image/png"],["/brand/mastertech-lockup-dark-v1-480.png","image/png"],["/brand/montserrat-latin-var.woff2","font/woff2"],["/brand/mastertech-m-v1-192.png","image/png"],["/brand/mastertech-m-v1-512.png","image/png"]]) {
    const asset = await get(path); assert.equal(asset.status,200); assert.equal(asset.headers.get("content-type"),type); assert.ok((await asset.arrayBuffer()).byteLength>100);
  }
  const man = await (await get("/manifest.webmanifest")).json(); assert.equal(man.display,"standalone"); assert.equal(man.icons.length,2);
  assert.equal((await get("/brand/../server.mjs")).status,404); assert.equal((await get("/brand/no-existe")).status,404);
});

test("puntaje mostrado en listados tiene factores verificables", async () => {
  const companies = await first("");
  assert.ok(companies.length > 0);
  for (const c of companies) {
    assert.ok(Array.isArray(c.scoreFactors) && c.scoreFactors.length > 0);
    assert.equal(c.scoreFactors.reduce((sum, f) => sum + f.points, 0), c.score);
    assert.ok(c.scoreFactors.every(f => typeof f.factor === "string" && typeof f.reason === "string" && Number.isFinite(f.max)));
  }
});
