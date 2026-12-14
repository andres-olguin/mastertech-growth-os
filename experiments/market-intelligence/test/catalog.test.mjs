import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG, CATALOG_SOURCE, NEED_TO_SERVICES, matchServices, isOffered, isSellable } from "../catalog.mjs";
import { templateDraft } from "../drafts.mjs";

test("catálogo completo N04: 18 prestaciones + CY restringido, sin precios", () => {
  const codes = Object.keys(CATALOG);
  for (const c of ["T01","T07","M01","M04","C01","C02","S01","S02","MS01","MS03"]) assert.ok(codes.includes(c), c);
  assert.equal(codes.filter(c => c !== "CY").length, 18);
  assert.ok(!JSON.stringify(CATALOG).match(/\$|CLP|MXN|\bprecio\s*:/i));
  assert.equal(CATALOG_SOURCE.estadoDocumento, "EN_REVISION");
});
test("decisión operativa Fénix: estados por prestación; restringidas nunca se ofrecen", () => {
  const est = c => CATALOG[c].estado;
  for (const c of ["T01","T02","T03","T04","T05","T06","T07"]) assert.equal(est(c), "ofertable", c);
  for (const c of ["M01","M03","M04","C01","C02"]) assert.equal(est(c), "habilitado", c);
  for (const c of ["M02","MS01","MS02","S01"]) assert.equal(est(c), "evaluacion", c);
  for (const c of ["MS03","S02","CY"]) { assert.equal(est(c), "restringido", c); assert.equal(isOffered(c), false, c); }
  for (const c of ["T01","M01","M02","S01"]) assert.equal(isOffered(c), true, c);
  assert.equal(isSellable("habilitado"), true); assert.equal(isSellable("evaluacion"), false);
  for (const [need, codes] of Object.entries(NEED_TO_SERVICES)) assert.ok(codes.every(c => CATALOG[c]), need);
  assert.deepEqual(matchServices(["necesita_auditoria_seguridad"]), []);
});
test("matchServices prioriza prestaciones vendibles sobre las de evaluación y elige la primera prestación ofrecible", () => {
  const m = matchServices(["sin_redes_enlazadas", "sin_sitio_web"]);
  assert.equal(m[0].service, "T01"); assert.equal(m[1].service, "M03"); assert.equal(m[1].estado, "habilitado");
  const e = matchServices(["servicios_digitales_dispersos", "sin_soporte_ti"]); assert.deepEqual(e.map(x => x.service).sort(), ["MS01", "MS02"]);
  assert.ok(!matchServices(["sitio_sin_https"]).some(x => x.service === "MS03"), "MS03 restringido no se sugiere");
});
test("borradores: habilitada exige capacidad/alcance/precio; en evaluación exige evaluación individual", () => {
  const mk = n => ({ name: "X", city: "Y", doNotContact: false, stage: "calificado", scoring: { services: matchServices([n]) } });
  const h = templateDraft(mk("sin_redes_enlazadas")); assert.ok(h.ok); assert.equal(h.service, "M03"); assert.match(h.disclaimer, /habilitada.*precio/);
  const e = templateDraft(mk("servicios_digitales_dispersos")); assert.ok(e.ok); assert.equal(e.service, "MS02"); assert.match(e.disclaimer, /EVALUACIÓN INDIVIDUAL/);
});
