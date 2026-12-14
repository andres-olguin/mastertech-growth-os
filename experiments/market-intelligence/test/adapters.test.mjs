import { test } from "node:test";
import assert from "node:assert/strict";
import { denue, ocds, osm, genericCsv, stratumToEmployees } from "../adapters.mjs";
import { emptyDb, importRows } from "../store.mjs";

const realDb = () => { const d = emptyDb(); d.mode = "real"; return d; };
const DENUE_CSV = `id,nom_estab,raz_social,nombre_act,per_ocu,entidad,municipio,telefono,correoelec,sitio_internet
1001,Taller Demo Uno,,Reparación mecánica,6 a 10 personas,Jalisco,Guadalajara,3312345678,dueno@demo.example,www.tallerdemo1.example
1002,Papelería Demo Dos,,Comercio al por menor de papelería,0 a 5 personas,Jalisco,Zapopan,,,`;
test("DENUE: mapea campos, descarta teléfono/correo e infiere sin sitio como INFERENCIA", () => {
  const rows = denue(DENUE_CSV);
  assert.equal(rows.length, 2); assert.equal(rows[0].pais, "México"); assert.equal(rows[0].empleados, "6");
  assert.ok(!JSON.stringify(rows).includes("3312345678") && !JSON.stringify(rows).includes("dueno@"));
  assert.equal(rows[1].necesidades, "sin_sitio_web:inferencia");
  const db = realDb(); importRows(db, rows);
  const c = Object.values(db.companies).find(x => x.name.includes("Papelería"));
  assert.equal(c.needMeta.sin_sitio_web.kind, "inferencia"); assert.equal(c.country, "MX"); assert.equal(c.size, "micro");
  assert.equal(c.sources[0].license, "Términos de libre uso de la información del INEGI");
});
test("DENUE: acepta JSON de la API con claves en mayúscula", () => {
  const rows = denue(JSON.stringify([{ Nombre: "Demo API", Estrato: "11 a 30 personas", Sitio_internet: "https://x.example" }]));
  assert.equal(rows[0].nombre, "Demo API"); assert.equal(rows[0].empleados, "11"); assert.equal(rows[0].necesidades, "");
});
test("estrato -> límite inferior", () => { assert.equal(stratumToEmployees("251 y más personas"), "251"); assert.equal(stratumToEmployees("0 a 5 personas"), "1"); assert.equal(stratumToEmployees(""), ""); });
test("OCDS: solo proveedores/oferentes, sin duplicar, país desde opción", () => {
  const pkg = { releases: [{ ocid: "ocds-1", parties: [{ name: "Comprador Público", roles: ["buyer"] }, { name: "Proveedor Demo SpA", roles: ["supplier"], identifier: { scheme: "CL-RUT", id: "76.000.000-0" }, address: { region: "Valparaíso", locality: "Viña del Mar" } }] },
    { ocid: "ocds-2", parties: [{ name: "Proveedor Demo SpA", roles: ["tenderer"], identifier: { scheme: "CL-RUT", id: "76.000.000-0" } }] }] };
  const rows = ocds(JSON.stringify(pkg), { country: "CL" }); assert.equal(rows.length, 1);
  assert.equal(rows[0].nombre, "Proveedor Demo SpA"); assert.equal(rows[0].pais, "CL"); assert.equal(rows[0].ciudad, "Viña del Mar");
});
test("OSM: etiquetas de empresa, industria, sin phone/email", () => {
  const rows = osm(JSON.stringify({ elements: [{ type: "node", id: 7, tags: { name: "Clínica Dental Demo", amenity: "dentist", website: "https://dentaldemo.example", phone: "+34 600000000", email: "a@b.example", "addr:city": "Sevilla", "addr:country": "ES" } }, { type: "node", id: 8, tags: { shop: "hardware" } }] }));
  assert.equal(rows.length, 1); assert.equal(rows[0].industria, "salud"); assert.equal(rows[0].pais, "ES");
  assert.ok(!JSON.stringify(rows).includes("600000000") && !JSON.stringify(rows).includes("a@b"));
  const db = realDb(); importRows(db, rows); assert.equal(Object.values(db.companies)[0].industry, "salud");
});
test("genérico: mapa de columnas y fuente configurable", () => {
  const rows = genericCsv("Empresa;Pagina;Pais\nDemo Uno;demo1.example;Chile", { map: { nombre: "Empresa", sitio_web: "Pagina", pais: "Pais" } });
  assert.equal(rows[0].nombre, "Demo Uno"); assert.equal(rows[0].fuente, "csv_manual");
});
test("no se mezclan datos reales y sintéticos", () => {
  const synth = emptyDb(); synth.mode = "synthetic";
  const r1 = importRows(synth, denue(DENUE_CSV)); assert.equal(r1.rejected.length, 2); assert.match(r1.rejected[0].reason, /no autorizada/);
  const r2 = importRows(realDb(), [{ nombre: "X Demo", fuente: "sintetico" }]); assert.equal(r2.rejected.length, 1);
});

// --- Etapa 3: selección DENUE, minimización y exportación real ---
const DENUE_41 = `id,nom_estab,raz_social,codigo_act,nombre_act,per_ocu,entidad,municipio,localidad,telefono,correoelec,www
1,Clinica Demo,JUAN PEREZ DEMO,621111,Servicios médicos,11 a 30 personas,Jalisco,Zapopan,Zapopan,3300000000,a@demo.example,www.clinicademo.example
2,Despacho Demo,,541110,Servicios jurídicos,0 a 5 personas,Nuevo León,Monterrey,Monterrey,,,
3,Fonda Demo,,722511,Restaurantes,6 a 10 personas,Jalisco,Guadalajara,Guadalajara,,,`;
test("DENUE: filtros por estado, SCIAN, tamaño y web; no lee raz_social", () => {
  assert.equal(denue(DENUE_41).length, 3);
  assert.deepEqual(denue(DENUE_41, { filter: { estado: "jalisco" } }).map(r => r.nombre), ["Clinica Demo", "Fonda Demo"]);
  assert.deepEqual(denue(DENUE_41, { filter: { scian: "54,72" } }).map(r => r.nombre), ["Despacho Demo", "Fonda Demo"]);
  assert.deepEqual(denue(DENUE_41, { filter: { minEmpleados: 6, soloConWeb: true } }).map(r => r.nombre), ["Clinica Demo"]);
  assert.ok(!JSON.stringify(denue(DENUE_41)).match(/JUAN|3300000000|a@demo/));
  assert.equal(denue("id,raz_social\n9,PERSONA DEMO").map(r => r.nombre)[0], "");
});

import { exportCsv, exportJson, toExportRows } from "../export.mjs";
import { parseCsv } from "../csv.mjs";
test("exportación: cada fila de origen INEGI lleva la atribución con fecha; sintéticas no", () => {
  const db = realDb(); importRows(db, denue(DENUE_41), { now: new Date("2026-12-14T10:00:00Z") });
  const list = Object.values(db.companies);
  const rows = parseCsv(exportCsv(list)); assert.equal(rows.length, 3);
  for (const r of rows) assert.match(r.atribucion, /^Fuente: INEGI, Directorio Estadístico Nacional de Unidades Económicas \(DENUE\), importado 2026-12-14$/);
  assert.ok(JSON.parse(exportJson(list)).every(r => r.atribucion.includes("INEGI")));
  const syn = emptyDb(); importRows(syn, [{ nombre: "Demo Sintetica", pais: "Chile", fuente: "sintetico" }]);
  assert.equal(toExportRows(Object.values(syn.companies))[0].atribucion, "");
});
