import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOG, CATALOG_SOURCE, NEED_TO_SERVICES, matchServices, isOffered } from "../catalog.mjs";
import { templateDraft } from "../drafts.mjs";

test("catálogo completo N04: 18 prestaciones + CY planificado, sin precios", () => {
  const codes = Object.keys(CATALOG);
  for (const c of ["T01","T07","M01","M04","C01","C02","S01","S02","MS01","MS03"]) assert.ok(codes.includes(c), c);
  assert.equal(codes.filter(c => c !== "CY").length, 18);
  assert.ok(!JSON.stringify(CATALOG).match(/\$|CLP|MXN|\bprecio\s*:/i));
  assert.equal(CATALOG_SOURCE.estadoDocumento, "EN_REVISION");
});
test("estados operativos: bloqueado y planificado nunca se ofrecen", () => {
  assert.equal(isOffered("T01"), true); assert.equal(isOffered("M02"), true);
  assert.equal(isOffered("S02"), false); assert.equal(isOffered("CY"), false);
  for (const [need, codes] of Object.entries(NEED_TO_SERVICES)) assert.ok(codes.every(c => CATALOG[c]), need);
  assert.deepEqual(matchServices(["necesita_auditoria_seguridad"]), []);
});
test("matchServices prioriza ofertable sobre piloto y elige la primera prestación ofrecible", () => {
  const m = matchServices(["sin_redes_enlazadas", "sin_sitio_web"]);
  assert.equal(m[0].service, "T01"); assert.equal(m[1].service, "M03"); assert.equal(m[1].estado, "piloto");
});
test("borrador de prestación en piloto advierte que requiere confirmación de Dirección", () => {
  const c = { name: "X", city: "Y", doNotContact: false, stage: "calificado", scoring: { services: matchServices(["sin_redes_enlazadas"]) } };
  const d = templateDraft(c); assert.ok(d.ok); assert.match(d.disclaimer, /PILOTO/); assert.equal(d.service, "M03");
});
