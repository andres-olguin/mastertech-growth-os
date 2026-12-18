// Cloudflare Access: el portal publicado solo responde con un JWT RS256 válido (firma, audiencia, emisor y vencimiento).
import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { request } from "node:http";
import { createAccessVerifier } from "../access.mjs";
import { createApp } from "../server.mjs";
import { openStore } from "../storage.mjs";
import { importCsv } from "../store.mjs";
import { createTeamAuth } from "../team-auth.mjs";

const AUD = "a".repeat(64), TEAM = "mastertech.cloudflareaccess.com", NOW = 1_800_000_000_000;
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const other = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256", use: "sig" };
const enc = o => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (claims = {}, key = privateKey, kid = "k1") => { const h = enc({ alg: "RS256", kid, typ: "JWT" }), p = enc({ aud: [AUD], iss: "https://" + TEAM, email: "Andres@Example.com", exp: NOW / 1000 + 600, iat: NOW / 1000, ...claims });
  return h + "." + p + "." + sign("RSA-SHA256", Buffer.from(h + "." + p), key).toString("base64url"); };
let certCalls = 0;
const fetchCerts = async url => { certCalls++; assert.equal(url, "https://" + TEAM + "/cdn-cgi/access/certs"); return { ok: true, json: async () => ({ keys: [jwk] }) }; };
const verifier = () => createAccessVerifier({ teamDomain: "mastertech", aud: AUD, fetchImpl: fetchCerts, now: () => NOW });

test("Access: acepta JWT válido y rechaza firma, audiencia, emisor, vencimiento y formato incorrectos", async () => {
  const v = verifier();
  assert.deepEqual(await v.check(jwt()), { email: "andres@example.com" });
  assert.equal(await v.check(jwt({}, other.privateKey)), null);
  assert.equal(await v.check(jwt({ aud: ["b".repeat(64)] })), null);
  assert.equal(await v.check(jwt({ iss: "https://otro.cloudflareaccess.com" })), null);
  assert.equal(await v.check(jwt({ exp: NOW / 1000 - 1 })), null);
  assert.equal(await v.check(jwt({}, privateKey, "desconocida")), null);
  assert.equal(await v.check("no.es-un.jwt-valido"), null);
  assert.equal(await v.check(""), null);
  const h = enc({ alg: "none", kid: "k1" }), p = enc({ aud: [AUD], iss: "https://" + TEAM, exp: NOW / 1000 + 60 });
  assert.equal(await v.check(h + "." + p + "."), null);
});

test("Access: valida configuración y cachea las llaves", async () => {
  assert.throws(() => createAccessVerifier({ teamDomain: "mal dominio", aud: AUD }), /Equipo/);
  assert.throws(() => createAccessVerifier({ teamDomain: "mastertech", aud: "corto" }), /AUD/);
  certCalls = 0; const v = verifier();
  await v.check(jwt()); await v.check(jwt()); assert.equal(certCalls, 1);
});

const call = (port, { host, headers = {}, method = "GET", path = "/", body } = {}) => new Promise((resolve, reject) => {
  const r = request({ host: "127.0.0.1", port, path, method, headers: { host: host || "portal.mastertechg.com", ...headers } }, res => { let t = ""; res.on("data", c => t += c); res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, text: t })); });
  r.on("error", reject); if (body) r.write(body); r.end(); });

test("portal: sin JWT de Access no entrega nada; con JWT funciona, acepta el origen https y marca la cookie Secure", async () => {
  const dir = mkdtempSync(join(tmpdir(), "mi-access-")); const store = openStore({ path: join(dir, "db.json") }); const db = store.load();
  importCsv(db, readFileSync(new URL("../data/synthetic.csv", import.meta.url), "utf8")); store.save(db);
  const auth = createTeamAuth({ file: join(dir, "accounts.json"), bootstrapCode: "setup-portal" });
  assert.throws(() => createApp({ store, access: { ...verifier(), publicHost: "portal.mastertechg.com" } }), /requiere cuentas/);
  const app = createApp({ store, auth, env: {}, access: { ...verifier(), publicHost: "portal.mastertechg.com" } });
  try {
    const port = await app.listen();
    for (const headers of [{}, { "cf-access-jwt-assertion": jwt({}, other.privateKey) }, { "cf-access-jwt-assertion": jwt({ exp: NOW / 1000 - 5 }) }]) {
      const r = await call(port, { headers }); assert.equal(r.status, 403); assert.ok(!r.text.includes(app.token)); }
    assert.equal((await call(port, { path: "/brand/mastertech-m-v1-32.png" })).status, 403);
    assert.equal((await call(port, { host: "evil.example", headers: { "cf-access-jwt-assertion": jwt() } })).status, 403);
    const ok = { "cf-access-jwt-assertion": jwt() };
    const page = await call(port, { headers: ok }); assert.equal(page.status, 200); assert.ok(page.text.includes(app.token));
    assert.equal((await call(port, { host: "localhost:" + port, headers: ok })).status, 200);
    const body = JSON.stringify({ name: "Andrés", username: "andres", password: "clave-larga-de-portal", code: "setup-portal" });
    const bad = await call(port, { method: "POST", path: "/api/auth/setup", body, headers: { ...ok, "content-type": "application/json", "x-mi-token": app.token, origin: "https://evil.example" } });
    assert.equal(bad.status, 403);
    const setup = await call(port, { method: "POST", path: "/api/auth/setup", body, headers: { ...ok, "content-type": "application/json", "x-mi-token": app.token, origin: "https://portal.mastertechg.com" } });
    assert.equal(setup.status, 200, setup.text); assert.match(String(setup.headers["set-cookie"]), /HttpOnly/); assert.match(String(setup.headers["set-cookie"]), /; Secure/);
  } finally { await app.close(); rmSync(dir, { recursive: true, force: true }); }
});

test("la intranet nunca es indexable: X-Robots-Tag, meta robots y robots.txt", async () => {
  const { openStore } = await import("../storage.mjs"); const { mkdtempSync } = await import("node:fs"); const { tmpdir } = await import("node:os"); const { join: j } = await import("node:path");
  const app = createApp({ store: openStore({ path: j(mkdtempSync(j(tmpdir(), "mi-robots-")), "db.json") }), env: {} }); const port = await app.listen();
  try {
    const home = await fetch(`http://127.0.0.1:${port}/`); assert.match(home.headers.get("x-robots-tag"), /noindex/); assert.match(await home.text(), /name="robots" content="noindex/);
    const rb = await fetch(`http://127.0.0.1:${port}/robots.txt`); assert.equal(rb.status, 200); assert.match(await rb.text(), /Disallow: \//);
  } finally { await app.close(); }
});
