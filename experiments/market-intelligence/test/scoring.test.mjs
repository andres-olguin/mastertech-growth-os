import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreCompany } from "../scoring.mjs";
import { emptyDb, importRows, setContact, setOpportunity, payForecast, setStage } from "../store.mjs";

const base = o => ({ needs: [], needMeta: {}, country: "CL", size: "pequena", domain: "x.example", opp: {}, decisorAccess: "sin_dato", ...o });
const meta = (n, kind) => Object.fromEntries(n.map(x => [x, { kind }]));
const fcts = s => Object.fromEntries(s.factors.map(f => [f.factor, f]));

test("hecho puntúa más que inferencia para la misma necesidad", () => {
  const n = ["sin_sitio_web"];
  const h = scoreCompany(base({ needs: n, needMeta: meta(n, "hecho") })), i = scoreCompany(base({ needs: n, needMeta: meta(n, "inferencia") }));
  assert.ok(h.score > i.score); assert.ok(h.confidence > i.confidence);
  assert.equal(fcts(i).necesidad_observable.kind, "inferencia"); assert.equal(fcts(h).necesidad_observable.kind, "hecho");
});
test("acceso al decisor y plazo manuales suben el score y se marcan como manual", () => {
  const n = ["cotizacion_manual"]; const c = base({ needs: n, needMeta: meta(n, "declarado") });
  const s0 = scoreCompany(c, { ...{ targetCountries: ["CL"], extendedCountries: [], idealSizes: [], today: "2026-12-14" } });
  const s1 = scoreCompany({ ...c, decisorAccess: "referido", opp: { decisionDate: "2026-12-20" } }, { targetCountries: ["CL"], extendedCountries: [], idealSizes: [], today: "2026-12-14" });
  assert.equal(fcts(s1).acceso_decisor.points, 12); assert.equal(fcts(s1).plazo_contratacion.points, 10); assert.equal(fcts(s1).plazo_contratacion.kind, "manual");
  assert.ok(s1.score > s0.score + 15);
});
test("fecha de decisión vencida no suma plazo", () => {
  const s = scoreCompany(base({ needs: ["sin_sitio_web"], opp: { decisionDate: "2026-01-01" } }), { targetCountries: ["CL"], extendedCountries: [], idealSizes: [], today: "2026-12-14" });
  assert.equal(fcts(s).plazo_contratacion.points, 0);
});
test("prestaciones solo piloto rinden menos encaje y lo explican; país sin dato penaliza", () => {
  const ofer = scoreCompany(base({ needs: ["sin_sitio_web"] })), pil = scoreCompany(base({ needs: ["sin_redes_enlazadas"] }));
  assert.ok(fcts(ofer).encaje_comercial.points > fcts(pil).encaje_comercial.points); assert.match(fcts(pil).encaje_comercial.reason, /Dirección/);
  assert.ok(fcts(scoreCompany(base({ needs: ["sin_sitio_web"], country: "sin_dato" }))).encaje_comercial.points < fcts(ofer).encaje_comercial.points);
});
test("sin necesidades: encaje 0, puntos acotados, suma consistente", () => {
  const s = scoreCompany(base()); assert.equal(fcts(s).encaje_comercial.points, 0); assert.ok(s.score <= 100);
  assert.equal(s.score, s.factors.reduce((a, f) => a + f.points, 0)); assert.ok(s.factors.every(f => f.points <= f.max && f.reason && f.kind));
});
const dbWith = () => { const db = emptyDb(); importRows(db, [{ nombre: "Demo Cobro SpA", sitio_web: "democobro.example", pais: "Chile", fuente: "sintetico", necesidades: "sin_sitio_web" }]); return [db, Object.keys(db.companies)[0]]; };
test("contacto: canal válido, sin WhatsApp en frío; 'contactado' exige base y canal", () => {
  const [db, id] = dbWith();
  assert.throws(() => setContact(db, id, { channel: "whatsapp_frio" }), /canal no permitido/);
  assert.throws(() => setStage(db, id, "contactado"), /licitud/);
  setContact(db, id, { basis: "referido por cliente", channel: "referido", decisorAccess: "referido" });
  setStage(db, id, "contactado"); assert.equal(db.companies[id].stage, "contactado");
});
test("oportunidad: valida prestación ofrecible, fechas y moneda; cobros posibles suman por moneda", () => {
  const [db, id] = dbWith();
  assert.throws(() => setOpportunity(db, id, { service: "S02" }), /no ofrecible/); assert.throws(() => setOpportunity(db, id, { service: "T01", amount: 100 }), /moneda/);
  assert.throws(() => setOpportunity(db, id, { payDate: "28-12-2026" }), /inválida/);
  setOpportunity(db, id, { service: "T01", amount: "150000", currency: "CLP", decisionDate: "2026-12-20", payDate: "2026-12-28" });
  const p = payForecast(db); assert.equal(p.rows.length, 1); assert.equal(p.totals.CLP, 150000); assert.match(p.note, /no son ingresos/);
  setStage(db, id, "perdido"); assert.equal(payForecast(db).rows.length, 0);
});
