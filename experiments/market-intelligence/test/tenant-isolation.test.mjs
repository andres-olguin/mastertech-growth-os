import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync, readFileSync, rmSync, existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {openStore} from "../storage.mjs";
import {createApp} from "../server.mjs";

const USERS = [
  {id:"u-mt-ceo", username:"ceo-mastertech", name:"CEO MasterTech", role:"ceo", tenantId:"mastertech"},
  {id:"u-mt-seller", username:"vendedor-mastertech", name:"Vendedor MasterTech", role:"seller", tenantId:"mastertech"},
  {id:"u-gr-ceo", username:"ceo-gran-royal", name:"CEO Gran Royal", role:"ceo", tenantId:"gran-royal"},
  {id:"u-rs-ceo", username:"ceo-resonance", name:"CEO Resonance", role:"ceo", tenantId:"resonance"}
];
const CEO = {mastertech: "ceo-mastertech", "gran-royal": "ceo-gran-royal", resonance: "ceo-resonance"};
const SEED = {
  mastertech: ["Alfa Norte Ltda", "Comun Prueba Ltda"],
  "gran-royal": ["Delta Sur Ltda", "Comun Prueba Ltda"],
  resonance: ["Omega Chile Ltda"]
};
const SHARED = "Comun Prueba Ltda";

const view = u => ({id: u.id, tenantId: u.tenantId, username: u.username, name: u.name, role: u.role, roleLabel: u.role, active: true});
// Adaptador de cuentas de prueba: devuelve TODOS los usuarios a propósito; el servidor debe filtrar por tenant.
const fakeAuth = () => ({
  needsSetup: false,
  bootstrapCode: null,
  current: req => {
    const u = USERS.find(x => x.username === req.headers["x-test-user"]);
    return u ? view(u) : null;
  },
  list: () => USERS.map(view),
  invites: () => [],
  audit: () => [],
  record() {},
  logout: () => "growthos_session=; Max-Age=0"
});

async function setup() {
  const dir = mkdtempSync(join(tmpdir(), "mi-tenants-"));
  const app = createApp({storeFor: tenantId => openStore({path: join(dir, tenantId + ".json")}), auth: fakeAuth(), env: {}});
  const port = await app.listen();
  const origin = `http://127.0.0.1:${port}`;
  const call = async (who, path, body) => {
    const r = await fetch(origin + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {"x-test-user": who, ...(body === undefined ? {} : {"content-type": "application/json", "x-mi-token": app.token})},
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    return {status: r.status, body: await r.text()};
  };
  const json = async (who, path) => {
    const r = await call(who, path);
    assert.equal(r.status, 200, `${path}: ${r.body}`);
    return JSON.parse(r.body);
  };
  for (const [tenant, names] of Object.entries(SEED)) {
    const text = "nombre,pais,ciudad,industria,empleados,fuente,nota\n" + names.map(n => `${n},Chile,Santiago,Comercio,8,sintetico,Dato sintético`).join("\n") + "\n";
    const r = await call(CEO[tenant], "/api/import", {text, adapter: "csv"});
    assert.equal(r.status, 200, r.body);
  }
  const names = async who => (await json(who, "/api/companies")).items.map(c => c.name).sort();
  const cleanup = async () => { await app.close(); rmSync(dir, {recursive: true, force: true}); };
  return {app, dir, call, json, names, cleanup};
}

test("cada empresa solo ve su propia cartera, incluso con el mismo nombre de prospecto", async () => {
  const t = await setup();
  try {
    for (const [tenant, names] of Object.entries(SEED)) assert.deepEqual(await t.names(CEO[tenant]), [...names].sort(), tenant);
  } finally { await t.cleanup(); }
});

test("una empresa ajena no se puede leer, modificar ni asignar", async () => {
  const t = await setup();
  try {
    const foreign = (await t.json(CEO["gran-royal"], "/api/companies")).items.find(c => c.name === "Delta Sur Ltda").id;
    assert.equal((await t.call(CEO.mastertech, `/api/company/${foreign}`)).status, 404);
    assert.equal((await t.call(CEO.mastertech, `/api/company/${foreign}/stage`, {stage: "perdido"})).status, 404);
    assert.equal((await t.call(CEO.mastertech, `/api/company/${foreign}/assign`, {ownerId: "u-mt-seller"})).status, 404);
    assert.equal((await t.call(CEO.mastertech, `/api/company/${foreign}/followup`, {date: "2026-12-30", note: "x"})).status, 404);
    const after = await t.json(CEO["gran-royal"], `/api/company/${foreign}`);
    assert.equal(after.stage, "nuevo");
    assert.notEqual(after.ownerId, "u-mt-seller");
  } finally { await t.cleanup(); }
});

test("prioridades, seguimientos, cobros, exportación y alianzas no mezclan empresas", async () => {
  const t = await setup();
  try {
    const all = Object.values(SEED).flat().filter(n => n !== SHARED);
    for (const [tenant, names] of Object.entries(SEED)) {
      const others = all.filter(n => !names.includes(n));
      const paths = ["/api/status", "/api/priority", "/api/followups?due=9999-12-31", "/api/cobros", "/api/partners", "/api/export?format=json", "/api/companies"];
      for (const path of paths) {
        const r = await t.call(CEO[tenant], path);
        assert.equal(r.status, 200, `${tenant} ${path}`);
        for (const name of others) assert.ok(!r.body.includes(name), `${tenant} ${path} muestra "${name}" de otra empresa`);
      }
    }
  } finally { await t.cleanup(); }
});

test("el equipo y la asignación solo incluyen personas de la misma empresa", async () => {
  const t = await setup();
  try {
    const team = await t.json(CEO.mastertech, "/api/team");
    assert.deepEqual(team.users.map(u => u.username).sort(), ["ceo-mastertech", "vendedor-mastertech"]);
    const own = (await t.json(CEO.mastertech, "/api/companies")).items[0].id;
    assert.equal((await t.call(CEO.mastertech, `/api/company/${own}/assign`, {ownerId: "u-gr-ceo"})).status, 400);
    assert.equal((await t.call(CEO.mastertech, `/api/company/${own}/assign`, {ownerId: "u-mt-seller"})).status, 200);
  } finally { await t.cleanup(); }
});

test("cada empresa guarda su base en un archivo propio", async () => {
  const t = await setup();
  try {
    for (const tenant of Object.keys(SEED)) assert.ok(existsSync(join(t.dir, tenant + ".json")), tenant);
    const mt = readFileSync(join(t.dir, "mastertech.json"), "utf8");
    assert.ok(mt.includes("Alfa Norte Ltda"));
    assert.ok(!mt.includes("Delta Sur Ltda") && !mt.includes("Omega Chile Ltda"));
  } finally { await t.cleanup(); }
});
