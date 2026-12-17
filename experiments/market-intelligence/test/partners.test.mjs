// Alianzas: aliados iniciales por completar, edición solo Dirección, derivaciones con historial y permisos por rol.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStore } from "../storage.mjs";
import { importCsv } from "../store.mjs";
import { createTeamAuth } from "../team-auth.mjs";
import { createApp } from "../server.mjs";
import { ensurePartners, upsertPartner, addReferral, setReferralStatus, partnerOverview } from "../partners.mjs";

const PASSWORD = "synthetic-long-password";
const demoDb = () => { const db = { companies: {}, events: [] }; importCsv(db, readFileSync(new URL("../data/synthetic.csv", import.meta.url), "utf8")); return db; };

test("alianzas: siembra Gran Royal, Resonance Solutions y Resonance Reels marcados por completar, sin datos inventados", () => {
  const db = demoDb(); const p = ensurePartners(db);
  assert.deepEqual(Object.keys(p), ["gran-royal", "resonance-solutions", "resonance-reels"]);
  for (const x of Object.values(p)) { assert.equal(x.needsReview, true); assert.equal(x.agreement, "por_definir"); assert.equal(x.contact, ""); }
  assert.ok(p["resonance-reels"].focus.includes("reels")); // perfil público investigado, sin acuerdos inventados
  const again = ensurePartners(db); assert.equal(again, p); // no se resiembra
});

test("alianzas: la investigación refresca solo aliados no editados; cada aliado trae marca y perfil con fuentes", () => {
  const db = demoDb(); ensurePartners(db);
  db.partners["resonance-reels"].focus = "texto viejo";
  upsertPartner(db, { id: "gran-royal", focus: "Escrito por Andrés" }, { by: "andres" });
  ensurePartners(db);
  assert.notEqual(db.partners["resonance-reels"].focus, "texto viejo");
  assert.equal(db.partners["gran-royal"].focus, "Escrito por Andrés");
  const o = partnerOverview(db, Object.values(db.companies));
  for (const id of ["gran-royal", "resonance-solutions", "resonance-reels"]) {
    const x = o.partners.find(p => p.id === id);
    assert.match(x.brand.logo, /^\/brand\/partner-[a-z-]+\.png$/); assert.match(x.brand.primary, /^#[0-9a-f]{6}$/);
    assert.ok(x.profile.sources.length >= 1 && x.profile.reviewed);
  }
  upsertPartner(db, { name: "Aliado Nuevo" });
  const n = partnerOverview(db, []).partners.find(p => p.id === "aliado-nuevo"); assert.equal(n.brand, null); assert.equal(n.profile, null);
});

test("alianzas: edición valida campos, derivación exige aliado activo y necesidad, el estado guarda historial", () => {
  const db = demoDb(); const now = new Date("2026-12-16T12:00:00Z"); const id = Object.keys(db.companies)[0];
  assert.throws(() => upsertPartner(db, { name: "" }), /nombre/);
  assert.throws(() => upsertPartner(db, { id: "gran-royal", agreement: "firmadisimo" }), /acuerdo/);
  const gr = upsertPartner(db, { id: "gran-royal", agreement: "conversacion", services: "Eventos, Banquetería, ", contributes: "Eventos corporativos" }, { by: "andres", now });
  assert.equal(gr.name, "Gran Royal Producciones"); assert.deepEqual(gr.services, ["Eventos", "Banquetería"]); assert.equal(gr.needsReview, false); assert.equal(gr.updatedBy, "andres");
  const nuevo = upsertPartner(db, { name: "Productora Ñandú" }); assert.equal(nuevo.id, "productora-nandu");
  assert.throws(() => addReferral(db, id, { partnerId: "no-existe", need: "x" }), /Aliado/);
  assert.throws(() => addReferral(db, id, { partnerId: "gran-royal", need: "" }), /necesidad/);
  upsertPartner(db, { id: "resonance-reels", active: false });
  assert.throws(() => addReferral(db, id, { partnerId: "resonance-reels", need: "reel" }), /inactivo/);
  const r = addReferral(db, id, { partnerId: "gran-royal", direction: "a_aliado", need: "Evento de fin de año" }, { by: "isaac", now });
  setReferralStatus(db, id, r.id, "aceptada", { by: "andres", now });
  assert.throws(() => setReferralStatus(db, id, r.id, "inventado"), /Estado/);
  const o = partnerOverview(db, Object.values(db.companies));
  assert.equal(o.referrals.length, 1); assert.deepEqual(o.referrals[0].history.map(h => h.status), ["propuesta", "aceptada"]);
  assert.deepEqual(o.partners.find(p => p.id === "gran-royal").stats, { total: 1, activas: 1, ganadas: 0, haciaAliado: 1, desdeAliado: 0 });
});

test("alianzas HTTP: Dirección edita, Operaciones deriva, el vendedor no ve aliados ni derivaciones; queda en auditoría", async () => {
  const dir = mkdtempSync(join(tmpdir(), "growth-ali-"));
  const store = openStore({ path: join(dir, "db.json") }); const d = store.load(); importCsv(d, readFileSync(new URL("../data/synthetic.csv", import.meta.url), "utf8")); store.save(d);
  const auth = createTeamAuth({ file: join(dir, "accounts.json"), bootstrapCode: "test-code" });
  const app = createApp({ store, auth, env: {} }); const port = await app.listen();
  try {
    const origin = "http://127.0.0.1:" + port;
    const req = (path, body, cookie) => fetch(origin + path, { method: body === undefined ? "GET" : "POST", headers: { ...(body === undefined ? {} : { "content-type": "application/json", "x-mi-token": app.token }), ...(cookie ? { cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const login = async r => { assert.equal(r.status, 200); return r.headers.get("set-cookie").split(";")[0]; };
    const ceo = await login(await req("/api/auth/setup", { code: "test-code", username: "andres", name: "Andrés", password: PASSWORD }));
    const as = async role => { const inv = await (await req("/api/team/invite", { role }, ceo)).json(); return login(await req("/api/auth/claim", { code: inv.code, username: role + "1", name: role, password: PASSWORD })); };
    const coo = await as("coo"), seller = await as("seller"), hr = await as("hr");
    assert.equal((await req("/api/partners")).status, 401);
    for (const f of ["partner-gran-royal.png", "partner-resonance-solutions.png", "partner-resonance-reels.png"]) {
      const r = await req("/brand/" + f); assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "image/png"); }
    assert.equal((await req("/brand/partners.mjs")).status, 404); // solo recursos permitidos
    for (const c of [seller, hr]) assert.equal((await req("/api/partners", undefined, c)).status, 403);
    const ov = await (await req("/api/partners", undefined, coo)).json(); assert.equal(ov.partners.length, 3);
    assert.equal((await req("/api/partners", { id: "gran-royal", agreement: "acuerdo_escrito" }, coo)).status, 403);
    assert.equal((await req("/api/partners", { id: "gran-royal", agreement: "conversacion", focus: "Eventos" }, ceo)).status, 200);
    const company = (await (await req("/api/companies", undefined, ceo)).json()).items[0].id;
    assert.equal((await req("/api/company/" + company + "/referral", { partnerId: "gran-royal", need: "Evento" }, seller)).status, 404); // no es suya
    const sellerId = (await (await req("/api/team", undefined, ceo)).json()).users.find(u => u.role === "seller").id;
    await req("/api/company/" + company + "/assign", { ownerId: sellerId }, ceo);
    assert.equal((await req("/api/company/" + company + "/referral", { partnerId: "gran-royal", need: "Evento" }, seller)).status, 403); // suya, pero sin permiso
    const r = await (await req("/api/company/" + company + "/referral", { partnerId: "gran-royal", direction: "desde_aliado", need: "Sitio web nuevo" }, coo)).json();
    assert.equal(r.referral.by, "coo1");
    assert.equal((await req("/api/company/" + company + "/referral-status", { id: r.referral.id, status: "ganada" }, ceo)).status, 200);
    const after = await (await req("/api/partners", undefined, ceo)).json();
    assert.equal(after.partners.find(p => p.id === "gran-royal").stats.ganadas, 1);
    assert.equal(after.partners.find(p => p.id === "gran-royal").needsReview, false);
    // El vendedor asignado ve la empresa, pero no sus derivaciones
    const seen = await (await req("/api/company/" + company, undefined, seller)).json();
    assert.equal(seen.id, company); assert.equal(seen.referrals, undefined);
    const audit = await (await req("/api/audit", undefined, ceo)).json();
    for (const a of ["partner.update", "company.referral", "company.referral-status"]) assert.ok(audit.some(x => x.action === a), a);
    // Persistencia: la base guarda aliados y derivaciones
    const saved = store.load(); assert.equal(saved.partners["gran-royal"].agreement, "conversacion"); assert.equal(saved.companies[company].referrals.length, 1);
  } finally { await app.close(); rmSync(dir, { recursive: true, force: true }); }
});

test("modo real: aliados indicados por Dirección con perfil público, por confirmar; sin derivaciones hasta confirmar; sin sobrescribir ediciones", () => {
  const db = { mode: "real", companies: { e1: { id: "e1", name: "Empresa Real", referrals: [] } }, events: [] };
  const p = ensurePartners(db);
  assert.deepEqual(Object.keys(p), ["gran-royal", "resonance-solutions", "resonance-reels"]);
  for (const x of Object.values(p)) { assert.equal(x.needsReview, true); assert.equal(x.agreement, "por_definir"); assert.equal(x.contact, ""); assert.equal(x.contributes, ""); }
  const o = partnerOverview(db, Object.values(db.companies));
  assert.equal(o.partners.length, 3); assert.ok(o.partners.every(x => x.profile && x.profile.sources.length && x.profile.reviewed));
  assert.throws(() => addReferral(db, "e1", { partnerId: "gran-royal", need: "Evento" }), /Confirme la ficha/);
  upsertPartner(db, { id: "gran-royal", agreement: "conversacion", focus: "Editado por Dirección" }, { by: "andres" });
  assert.equal(addReferral(db, "e1", { partnerId: "gran-royal", need: "Evento corporativo" }, { by: "andres" }).status, "propuesta");
  ensurePartners(db); assert.equal(db.partners["gran-royal"].focus, "Editado por Dirección");
  // Bases reales creadas cuando los aliados no se precargaban: se agregan una sola vez.
  const legacy = { mode: "real", companies: {}, events: [], partners: {} }; ensurePartners(legacy); assert.equal(Object.keys(legacy.partners).length, 3); assert.equal(legacy.partnersSeeded, true);
  const confirmed = upsertPartner(legacy, { name: "Aliado verificado", agreement: "acuerdo_escrito", focus: "Acuerdo documentado" }, { by: "ceo" });
  assert.equal(partnerOverview(legacy, []).partners.find(x => x.id === confirmed.id).profile, null); // sin perfil investigado
});
