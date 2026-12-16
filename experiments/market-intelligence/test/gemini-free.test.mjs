// Modo gratuito de Gemini: compuertas propias, confidencialidad y gestión de 429/503.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { emptyDb, importCsv } from "../store.mjs";
import { geminiConfig, draftWithGemini, geminiUsage, spentThisMonth, buildAnonymousPrompt, anonymousFacts, identifierLeak, FREE_MODEL } from "../gemini.mjs";

const FREE = { GEMINI_ENABLED: "1", GEMINI_API_KEY: "clave-falsa", GEMINI_TIER: "free", GEMINI_NO_BILLING_CONFIRMED: "1" };
const PAID = { GEMINI_ENABLED: "1", GEMINI_API_KEY: "clave-falsa", GEMINI_CREDITS_VERIFIED: "1", GEMINI_BUDGET_USD: "1", GEMINI_PRICE_IN_PER_M: "0.3", GEMINI_PRICE_OUT_PER_M: "2.5" };
const TEXTO = "Hola {EMPRESA}, somos MasterTech. Vimos que su operación podría simplificar cotizaciones y seguimiento. ¿Les parece una llamada breve de diagnóstico? Pueden pedirnos no recibir más mensajes.";
const sample = () => { const db = emptyDb(); importCsv(db, readFileSync(new URL("../data/synthetic.csv", import.meta.url), "utf8")); return [db, Object.values(db.companies).find(c => c.name.includes("Eventos"))]; };
const okFetch = (texto = TEXTO, usage = { promptTokenCount: 11, candidatesTokenCount: 7 }) => {
  const calls = [];
  const f = async (url, opts) => { calls.push({ url, body: JSON.parse(opts.body) }); return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: texto }] } }], usageMetadata: usage }) }; };
  f.calls = calls; return f;
};
const errFetch = (status, headers) => { const f = async () => { f.n++; return { ok: false, status, headers: { get: k => headers?.[k] ?? null } }; }; f.n = 0; return f; };

// --- 1. Compuertas separadas por modo ---
test("gratuito: compuertas propias; sin confirmación de Dirección no se activa", () => {
  assert.equal(geminiConfig({ ...FREE, GEMINI_NO_BILLING_CONFIRMED: "" }).enabled, false);
  assert.match(geminiConfig({ ...FREE, GEMINI_NO_BILLING_CONFIRMED: "" }).blockers.join(" "), /facturación/);
  const g = geminiConfig(FREE);
  assert.equal(g.enabled, true); assert.equal(g.tier, "free"); assert.equal(g.budgetUsd, 0); assert.equal(g.anonymous, true);
  assert.equal(g.model, FREE_MODEL); assert.equal(g.model, "gemini-3.5-flash-lite");
  for (const k of ["GEMINI_ENABLED", "GEMINI_API_KEY"]) assert.equal(geminiConfig({ ...FREE, [k]: "" }).enabled, false, k);
});
test("gratuito: no admite presupuesto > 0; el modo de pago conserva sus compuertas financieras", () => {
  const conPresupuesto = geminiConfig({ ...FREE, GEMINI_BUDGET_USD: "5" });
  assert.equal(conPresupuesto.enabled, false); assert.match(conPresupuesto.blockers.join(" "), /no admite presupuesto/);
  const pago = geminiConfig(PAID);
  assert.equal(pago.enabled, true); assert.equal(pago.tier, "paid"); assert.equal(pago.anonymous, false);
  assert.equal(geminiConfig({ ...PAID, GEMINI_BUDGET_USD: "0" }).enabled, false, "pago sin presupuesto sigue bloqueado");
  assert.equal(geminiConfig({ ...PAID, GEMINI_CREDITS_VERIFIED: "" }).enabled, false, "pago sin créditos verificados sigue bloqueado");
  // La confirmación de no facturación no sirve para saltarse las compuertas de pago.
  assert.equal(geminiConfig({ ...PAID, GEMINI_BUDGET_USD: "0", GEMINI_NO_BILLING_CONFIRMED: "1" }).enabled, false);
});

// --- 2. Modelo y consumo ---
test("gratuito: llama a gemini-3.5-flash-lite, cuenta tokens y no gasta USD", async () => {
  const [db, c] = sample(); const f = okFetch();
  const r = await draftWithGemini(c, { cfg: geminiConfig(FREE), db, fetchImpl: f, today: "2026-12-15" });
  assert.equal(r.source, "gemini"); assert.equal(r.tier, "free"); assert.equal(r.model, "gemini-3.5-flash-lite");
  assert.match(f.calls[0].url, /models\/gemini-3\.5-flash-lite:generateContent/);
  assert.deepEqual(r.tokens, { in: 11, out: 7 });
  assert.equal(db.usage["2026-12-15"].tokensIn, 11); assert.equal(db.usage["2026-12-15"].tokensOut, 7);
  assert.equal(spentThisMonth(db, "2026-12-15"), 0, "el nivel gratuito nunca acumula gasto");
});

// --- 3. Confidencialidad ---
test("gratuito: no envía nombre, dominio, ciudad ni notas; el nombre se inserta en local", async () => {
  const [db, c] = sample(); const f = okFetch();
  c.sources[0].note = "Referido por contacto privado";
  const enviado = buildAnonymousPrompt(c, "T01");
  for (const secreto of [c.name, c.domain, c.city, c.region, "Referido por contacto privado"]) assert.ok(!enviado.includes(secreto), "no debe viajar: " + secreto);
  assert.deepEqual(Object.keys(anonymousFacts(c, "T01")).sort(), ["industria", "observaciones", "pais", "servicio", "tamano"]);
  assert.equal(identifierLeak(enviado, c), null);
  const r = await draftWithGemini(c, { cfg: geminiConfig(FREE), db, fetchImpl: f, today: "d" });
  const cuerpo = JSON.stringify(f.calls[0].body);
  assert.ok(!cuerpo.includes(c.name) && !cuerpo.includes(c.domain), "el cuerpo HTTP no lleva identificadores");
  assert.ok(!/clave-falsa/.test(cuerpo), "la clave nunca viaja en el cuerpo");
  assert.ok(r.text.includes(c.name) && !r.text.includes("{EMPRESA}"), "el nombre se inserta en local tras validar");
});
test("gratuito: si un identificador se colara, cae a la plantilla sin llamar a la red", async () => {
  const [db, c] = sample();
  c.industry = c.name; // la anonimización deja de ser posible: el nombre aparecería en un atributo
  let calls = 0;
  const r = await draftWithGemini(c, { cfg: geminiConfig(FREE), db, fetchImpl: () => { calls++; }, today: "d" });
  assert.equal(calls, 0); assert.equal(r.source, "plantilla"); assert.match(r.fallbackReason, /no se pudo anonimizar/);
  assert.match(identifierLeak("texto con " + c.name, c), /nombre/);
  assert.match(identifierLeak("escriba a ventas@demo.example", c), /contacto/);
  assert.match(identifierLeak("llame al +56 9 1234 5678", c), /teléfono/);
});
test("gratuito con datos reales: conserva la compuerta de aprobación de envío", async () => {
  const [db, c] = sample(); db.mode = "real"; let calls = 0;
  const r = await draftWithGemini(c, { cfg: geminiConfig(FREE), db, fetchImpl: () => { calls++; }, today: "d" });
  assert.equal(calls, 0); assert.match(r.fallbackReason, /GEMINI_DATA_APPROVED/);
  const f = okFetch();
  const r2 = await draftWithGemini(c, { cfg: geminiConfig({ ...FREE, GEMINI_DATA_APPROVED: "1" }), db, fetchImpl: f, today: "d" });
  assert.equal(r2.source, "gemini"); assert.equal(f.calls.length, 1);
});

// --- 4. Errores 429 y 503 ---
test("429 y 503 no bloquean la operación: plantilla local y pausa temporal", async () => {
  for (const [status, patron] of [[429, /cuota/], [503, /saturado/]]) {
    const [db, c] = sample(); const f = errFetch(status);
    const r = await draftWithGemini(c, { cfg: geminiConfig(FREE), db, fetchImpl: f, today: "d", nowMs: 1000 });
    assert.equal(r.ok, true); assert.equal(r.source, "plantilla"); assert.ok(r.text.length > 40, "el borrador sigue disponible");
    assert.match(r.fallbackReason, new RegExp(String(status))); assert.match(r.fallbackReason, patron);
    assert.ok(db.usage.cooldownUntil > 1000);
    // Durante la pausa no se vuelve a llamar a la red.
    const r2 = await draftWithGemini(c, { cfg: geminiConfig(FREE), db, fetchImpl: f, today: "d", nowMs: 2000 });
    assert.equal(f.n, 1); assert.match(r2.fallbackReason, /pausa/); assert.equal(r2.source, "plantilla");
    // Pasada la pausa se reintenta.
    const ok = okFetch();
    const r3 = await draftWithGemini(c, { cfg: geminiConfig(FREE), db, fetchImpl: ok, today: "d", nowMs: db.usage.cooldownUntil + 1 });
    assert.equal(r3.source, "gemini"); assert.equal(ok.calls.length, 1);
  }
});
test("429 con retry-after respeta el tiempo indicado por el servidor", async () => {
  const [db, c] = sample();
  await draftWithGemini(c, { cfg: geminiConfig(FREE), db, fetchImpl: errFetch(429, { "retry-after": "120" }), today: "d", nowMs: 0 });
  assert.equal(db.usage.cooldownUntil, 120000);
  const [db2, c2] = sample();
  await draftWithGemini(c2, { cfg: geminiConfig(FREE), db: db2, fetchImpl: errFetch(429, { "retry-after": "99999" }), today: "d", nowMs: 0 });
  assert.equal(db2.usage.cooldownUntil, 15 * 60000, "se acota a 15 minutos");
});

// --- 5. Límite por minuto ---
test("gratuito: límite por minuto configurable; se libera al pasar la ventana", async () => {
  const [db, c] = sample(); const f = okFetch(); const cfg = geminiConfig({ ...FREE, GEMINI_MAX_CALLS_MIN: "2" });
  assert.equal(cfg.limits.maxCallsPerMinute, 2);
  const t = 1_000_000;
  for (const n of [0, 100, 200]) await draftWithGemini(c, { cfg, db, run: { calls: 0 }, fetchImpl: f, today: "d", nowMs: t + n });
  assert.equal(f.calls.length, 2, "la tercera del minuto no sale");
  const r = await draftWithGemini(c, { cfg, db, run: { calls: 0 }, fetchImpl: f, today: "d", nowMs: t + 300 });
  assert.match(r.fallbackReason, /por minuto/);
  await draftWithGemini(c, { cfg, db, run: { calls: 0 }, fetchImpl: f, today: "d", nowMs: t + 61_000 });
  assert.equal(f.calls.length, 3, "pasada la ventana vuelve a salir");
  assert.equal(geminiConfig(FREE).limits.maxCallsPerMinute, 4, "valor conservador por defecto");
});

// --- 6. Estado para la interfaz ---
test("geminiUsage expone modelo, modo, solicitudes disponibles, tokens y bloqueos", async () => {
  const [db, c] = sample();
  await draftWithGemini(c, { cfg: geminiConfig(FREE), db, fetchImpl: okFetch(), today: "2026-12-15", nowMs: 5000 });
  const u = geminiUsage(db, geminiConfig(FREE), "2026-12-15", 6000);
  assert.equal(u.modelo, "gemini-3.5-flash-lite"); assert.equal(u.modo, "gratuito");
  assert.equal(u.restantes.porDia, 19); assert.equal(u.restantes.porMinuto, 3); assert.equal(u.limites.porEjecucion, 3);
  assert.deepEqual(u.tokensHoy, { entrada: 11, salida: 7 }); assert.deepEqual(u.tokensMes, { entrada: 11, salida: 7 });
  assert.equal(u.presupuestoUsd, 0); assert.equal(u.gastoUsd, 0); assert.deepEqual(u.bloqueos, []);
  const apagado = geminiUsage(db, geminiConfig({}), "2026-12-15", 6000);
  assert.ok(apagado.bloqueos.length >= 2); assert.equal(apagado.modo, "de pago");
});
