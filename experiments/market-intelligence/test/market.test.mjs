import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, readFileSync as rf } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseCsv } from "../csv.mjs";
import { normCountry, normSize, normDomain, normName, normIndustry } from "../normalize.mjs";
import { emptyDb, importCsv, setStage, addFollowup, dueFollowups, select, resolveId } from "../store.mjs";
import { scoreCompany } from "../scoring.mjs";
import { exportCsv } from "../export.mjs";
import { templateDraft } from "../drafts.mjs";
import { geminiConfig, draftWithGemini, validateOutput, buildPrompt } from "../gemini.mjs";
import { main } from "../cli.mjs";

const csv = readFileSync(new URL("../data/synthetic.csv", import.meta.url), "utf8");
const fresh = () => { const db = emptyDb(); const rep = importCsv(db, csv); return { db, rep }; };
const byName = (db, s) => Object.values(db.companies).find(c => c.name.includes(s));

test("csv: comillas, BOM y separador ;", () => {
  const r = parseCsv('\uFEFFa;b\n"x;1";"di ""hola"""\n');
  assert.deepEqual(r, [{ a: "x;1", b: 'di "hola"' }]);
});
test("normalización de país, tamaño, dominio y nombre", () => {
  assert.equal(normCountry("México"), "MX"); assert.equal(normCountry("Narnia"), "sin_dato");
  assert.equal(normSize("8"), "micro"); assert.equal(normSize(""), "sin_dato"); assert.equal(normSize(300), "grande");
  assert.equal(normDomain("https://www.Ejemplo.cl/ruta?x=1"), "ejemplo.cl"); assert.equal(normDomain("no es dominio"), "");
  assert.equal(normName("Ferretería  Demo SpA"), "ferreteria demo"); assert.equal(normIndustry("Boutique"), "comercio_minorista");
});
test("importación: duplicados por dominio/nombre se fusionan", () => {
  const { db, rep } = fresh();
  assert.equal(rep.rows, 12); assert.equal(rep.duplicatesInFile, 1); assert.equal(rep.merged, 0);
  assert.equal(Object.keys(db.companies).length, 10);
  const f = byName(db, "Ferretería");
  assert.equal(f.sources.length, 2); assert.ok(f.needs.includes("catalogo_solo_en_redes") && f.needs.includes("sin_tienda_online"));
});
test("reimportar es idempotente", () => {
  const { db } = fresh(); const n = Object.keys(db.companies).length;
  const rep = importCsv(db, csv); assert.equal(Object.keys(db.companies).length, n); assert.equal(rep.added, 0);
});
test("fuente no autorizada se rechaza", () => {
  const { db, rep } = fresh();
  assert.equal(rep.rejected.length, 1); assert.match(rep.rejected[0].reason, /no autorizada/);
  assert.equal(byName(db, "Scrapeada"), undefined);
});
test("datos de contacto personal se descartan", () => {
  const { db, rep } = fresh();
  assert.ok(rep.warnings.some(w => /contacto personal/.test(w)));
  assert.ok(!JSON.stringify(db).includes("persona@correo") && !JSON.stringify(db).includes("1234 5678"));
});
test("sin dato verificable no se inventa clasificación", () => {
  const { db } = fresh(); const b = byName(db, "Boutique");
  assert.equal(b.country, "sin_dato"); assert.equal(b.size, "sin_dato");
  assert.match(b.scoring.factors.find(f => f.factor === "encaje_comercial").reason, /sin_dato/);
});
test("scoring explicable: puntos suman y cada factor tiene razón", () => {
  const { db } = fresh(); const c = byName(db, "Eventos");
  assert.equal(c.scoring.score, c.scoring.factors.reduce((a, f) => a + f.points, 0));
  assert.ok(c.scoring.factors.every(f => f.reason && f.points <= f.max));
  assert.ok(c.scoring.score <= 100);
});
test("scoring: empresa sin necesidades puntúa menos que una con necesidades", () => {
  const { db } = fresh();
  assert.ok(byName(db, "Colegio").scoring.score < byName(db, "Eventos").scoring.score);
  assert.equal(byName(db, "Colegio").scoring.services.length, 0);
});
test("exportación selecciona por score y no incluye contactos", () => {
  const { db } = fresh(); const sel = select(db, { minScore: 50 });
  const out = exportCsv(sel);
  assert.ok(sel.length > 0 && sel.length < 10); assert.match(out.split("\n")[0], /^id,empresa,pais/);
  assert.ok(!/@correo|\+56/.test(out));
});
test("borrador: personalizado, con aviso y opt-out; bloquea sin base o no_contactar", () => {
  const { db } = fresh(); const c = byName(db, "Eventos"); const d = templateDraft(c);
  assert.ok(d.ok && d.text.includes(c.name) && /no recibir mensajes/.test(d.text) && /BORRADOR/.test(d.disclaimer));
  assert.equal(templateDraft(byName(db, "Colegio")).ok, false);
  setStage(db, c.id, "no_contactar"); assert.equal(templateDraft(c).ok, false);
});
test("etapas: validación, no_contactar bloquea y limpia seguimientos, finales no se reabren", () => {
  const { db } = fresh(); const c = byName(db, "Dental");
  assert.throws(() => setStage(db, c.id, "inventada"), /inválida/);
  addFollowup(db, c.id, "2026-12-20", "llamar"); assert.throws(() => addFollowup(db, c.id, "20-12-2026"), /fecha/);
  setStage(db, c.id, "no_contactar", "pidió baja");
  assert.equal(dueFollowups(db, "2027-01-01").length, 0);
  assert.throws(() => setStage(db, c.id, "contactado"), /no_contactar/);
  assert.throws(() => addFollowup(db, c.id, "2026-12-30"), /no_contactar/);
  assert.equal(select(db, {}).some(x => x.id === c.id), false);
});
test("seguimientos vencidos se ordenan por fecha", () => {
  const { db } = fresh(); addFollowup(db, byName(db, "Eventos").id, "2026-12-18"); addFollowup(db, byName(db, "Café").id, "2026-12-16");
  assert.deepEqual(dueFollowups(db, "2026-12-17").map(f => f.date), ["2026-12-16"]);
  assert.equal(dueFollowups(db, "2026-12-31").length, 2);
});
test("resolveId: ambiguo y no encontrado", () => {
  const { db } = fresh(); assert.throws(() => resolveId(db, "emp_"), /ambiguo/); assert.throws(() => resolveId(db, "zzz"), /no encontrada/);
});

// --- Gemini ---
test("gemini desactivado por defecto, incluso con clave sin GEMINI_ENABLED", () => {
  assert.equal(geminiConfig({}).enabled, false);
  assert.equal(geminiConfig({ GEMINI_API_KEY: "k" }).enabled, false);
  assert.equal(geminiConfig({ GEMINI_ENABLED: "1" }).enabled, false);
  assert.equal(geminiConfig({ GEMINI_ENABLED: "1", GEMINI_API_KEY: "k" }).enabled, false); // faltan créditos/presupuesto/precios
  assert.equal(geminiConfig(ON).enabled, true);
  for (const k of ["GEMINI_CREDITS_VERIFIED", "GEMINI_BUDGET_USD", "GEMINI_PRICE_IN_PER_M", "GEMINI_PRICE_OUT_PER_M"]) assert.equal(geminiConfig({ ...ON, [k]: "" }).enabled, false, k);
});
test("gemini desactivado: usa plantilla y NO llama a la red", async () => {
  const { db } = fresh(); let calls = 0;
  const r = await draftWithGemini(byName(db, "Eventos"), { cfg: geminiConfig({}), db, fetchImpl: () => { calls++; } });
  assert.equal(calls, 0); assert.equal(r.source, "plantilla"); assert.match(r.fallbackReason, /desactivado/);
});
const ON = { GEMINI_ENABLED: "1", GEMINI_API_KEY: "clave-falsa", GEMINI_CREDITS_VERIFIED: "1", GEMINI_BUDGET_USD: "1", GEMINI_PRICE_IN_PER_M: "0.3", GEMINI_PRICE_OUT_PER_M: "2.5" };
const cfgOn = (extra = {}) => geminiConfig({ ...ON, ...extra });
const okText = "Hola equipo, somos MasterTech. Vimos que su negocio podría simplificar cotizaciones y seguimiento. ¿Les parece una llamada breve de diagnóstico? Pueden pedirnos no recibir más mensajes.";
const okFetch = text => async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) });
test("gemini activo: usa la respuesta válida y cuenta consumo", async () => {
  const { db } = fresh(); const run = { calls: 0 };
  const r = await draftWithGemini(byName(db, "Eventos"), { cfg: cfgOn(), db, run, fetchImpl: okFetch(okText), today: "2026-12-14" });
  assert.equal(r.source, "gemini"); assert.equal(run.calls, 1); assert.equal(db.usage["2026-12-14"].gemini, 1);
});
test("gemini: límite por ejecución y diario", async () => {
  const { db } = fresh(); const c = byName(db, "Eventos"); let calls = 0; const f = async (...a) => { calls++; return okFetch(okText)(...a); };
  const cfg = cfgOn({ GEMINI_MAX_CALLS_RUN: "2", GEMINI_MAX_CALLS_DAY: "3" }); const run = { calls: 0 };
  for (let i = 0; i < 4; i++) await draftWithGemini(c, { cfg, db, run, fetchImpl: f, today: "d1" });
  assert.equal(calls, 2);
  const r = await draftWithGemini(c, { cfg, db, run: { calls: 0 }, fetchImpl: f, today: "d1" }); assert.equal(calls, 3);
  const r2 = await draftWithGemini(c, { cfg, db, run: { calls: 0 }, fetchImpl: f, today: "d1" });
  assert.equal(calls, 3); assert.match(r2.fallbackReason, /diario/);
});
test("gemini: salida con precio/enlace/promesa se rechaza y cae a plantilla", async () => {
  const { db } = fresh(); const c = byName(db, "Eventos");
  for (const bad of [okText + " Solo $50.000 CLP", okText + " https://x.com", okText + " 20% descuento", "corto"]) {
    const r = await draftWithGemini(c, { cfg: cfgOn(), db, fetchImpl: okFetch(bad), today: "x" + bad.length });
    assert.equal(r.source, "plantilla"); assert.match(r.fallbackReason, /rechazada/);
  }
  assert.equal(validateOutput(okText), null);
});
test("gemini: error HTTP o de red cae a plantilla sin lanzar", async () => {
  const a = fresh().db, b = fresh().db; let red = 0;
  assert.match((await draftWithGemini(byName(a, "Eventos"), { cfg: cfgOn(), db: a, fetchImpl: async () => ({ ok: false, status: 500 }), today: "a" })).fallbackReason, /500/);
  const r = await draftWithGemini(byName(b, "Eventos"), { cfg: cfgOn(), db: b, fetchImpl: async () => { red++; throw new Error("x"); }, today: "b" });
  assert.equal(red, 1); assert.equal(r.source, "plantilla"); assert.match(r.fallbackReason, /red|tiempo/);
});
test("gemini: no envía a empresas no_contactar y el prompt no filtra la clave ni contactos", async () => {
  const { db } = fresh(); const c = byName(db, "Eventos"); let calls = 0;
  assert.ok(!buildPrompt(c, "T05").includes("clave-falsa"));
  assert.ok(!/@|https?:/.test(buildPrompt(c, "T05")));
  setStage(db, c.id, "no_contactar");
  const r = await draftWithGemini(c, { cfg: cfgOn(), db, fetchImpl: () => { calls++; } }); assert.equal(r.ok, false); assert.equal(calls, 0);
});

// --- CLI de extremo a extremo ---
test("CLI: import → list → draft → stage → followup → export → report", async (t) => {
  // La CLI operativa solo acepta datos reales cifrados: el fixture se reetiqueta como lista propia (csv_manual) en una carpeta temporal.
  const dir = mkdtempSync(join(tmpdir(), "mi-")); const db = join(dir, "db.json"); const lines = []; const out = s => lines.push(s);
  const prev = process.env.MI_PASSPHRASE; process.env.MI_PASSPHRASE = "frase-de-prueba-cli-larga"; t.after(() => { if (prev === undefined) delete process.env.MI_PASSPHRASE; else process.env.MI_PASSPHRASE = prev; });
  const csv = join(dir, "lista.csv"); writeFileSync(csv, rf(new URL("../data/synthetic.csv", import.meta.url), "utf8").replace(/,sintetico,/g, ",csv_manual,"));
  const run = (...a) => main([...a, "--real", "--db", db], { out, now: new Date("2026-12-14T12:00:00Z") });
  await assert.rejects(() => main(["list", "--db", db], { out }), /modo ficticio/);
  await run("import", csv);
  await run("list", "--min-score", "40");
  const id = lines.find(l => l.includes("Eventos Demo")).split(" ")[0];
  await run("draft", id); assert.ok(lines.some(l => /BORRADOR/.test(l)));
  await assert.rejects(() => run("stage", id, "contactado"), /licitud/);
  await run("contacto", id, "--base", "interés previo registrado", "--canal", "formulario_web", "--decisor", "referido");
  await run("stage", id, "contactado", "--note", "contacto manual aprobado");
  await run("followup", id, "2026-12-15", "--note", "enviar diagnóstico"); await run("followups", "--due", "2026-12-20");
  assert.ok(lines.some(l => l.startsWith("2026-12-15")));
  const exp = join(dir, "o.csv"); await run("export", "--ids", id, "--out", exp);
  assert.match(rf(exp, "utf8"), /Eventos Demo Nueve/); await run("report"); assert.ok(lines.some(l => /contactado\s+1/.test(l)));
});
