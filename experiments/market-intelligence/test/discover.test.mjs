// Búsqueda de empresas reales en OpenStreetMap: consulta segura, solo modo real, sin contactos personales, con atribución y pausa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildOverpassQuery, discoverOsm } from "../discover.mjs";
import { openStore } from "../storage.mjs";
import { createApp } from "../server.mjs";
import { createTeamAuth } from "../team-auth.mjs";

const OVERPASS = { elements: [
  { type: "node", id: 1, tags: { name: "Ferretería Real Uno", shop: "hardware", website: "https://ferreteria-uno.example", phone: "+56 9 1111 1111", email: "dueno@example.com", "addr:city": "Viña del Mar" } },
  { type: "way", id: 2, tags: { name: "Café Sin Web", amenity: "cafe" } },
  { type: "node", id: 5, tags: { name: "Restaurante Con Url", amenity: "restaurant", url: "www.conurl.example" } },
  { type: "node", id: 3, tags: { shop: "bakery" } }, // sin nombre: se ignora
  { type: "node", id: 4, tags: { name: "Jumbo", shop: "supermarket", brand: "Jumbo", "brand:wikidata": "Q6310864", website: "https://www.jumbo.cl/" } } // cadena: se excluye
] };
const fakeFetch = (calls = []) => async (url, init) => { calls.push({ url, init }); return { ok: true, status: 200, text: async () => JSON.stringify(OVERPASS) }; };

test("consulta Overpass: comuna escapada, rubro y filtro de sitio web; rechaza entradas inválidas", () => {
  const q = buildOverpassQuery({ commune: "Viña del Mar", category: "comercio", website: "con", limit: 30 });
  assert.match(q, /^\[out:json\]\[timeout:25\];area\["name"="Viña del Mar"\]\["boundary"="administrative"\]\["admin_level"="8"\]->\.a;/);
  assert.match(q, /nwr\(area\.a\)\["name"\]\["shop"\]\["website"\];/); assert.match(q, /out tags center 60;$/);
  assert.match(buildOverpassQuery({ commune: "Concón", website: "sin" }), /\[!"website"\]\[!"contact:website"\]\[!"url"\]/);
  assert.equal(buildOverpassQuery({ commune: "Ñuñoa", limit: 9999 }).endsWith("out tags center 300;"), true);
  for (const bad of ['Viña"];out;', "", "x", "<script>", "Viña\\"]) assert.throws(() => buildOverpassQuery({ commune: bad }), /Comuna/);
  assert.throws(() => buildOverpassQuery({ commune: "Viña del Mar", category: "armas" }), /Rubro/);
  assert.throws(() => buildOverpassQuery({ commune: "Viña del Mar", website: "talvez" }), /sitio/);
});

test("discoverOsm: agente identificable, sin teléfonos ni correos, marca las que no tienen sitio y traduce errores", async () => {
  const calls = []; const r = await discoverOsm({ commune: "Viña del Mar", fetchImpl: fakeFetch(calls) });
  assert.equal(calls[0].url, "https://ovp.dresel.systems/api-sa/interpreter"); assert.equal(r.chains, 1); assert.ok(!r.rows.some(x => x.nombre === "Jumbo")); assert.match(calls[0].init.headers["user-agent"], /MasterTechGrowthOS/);
  assert.ok(!calls.some(c => c.url.includes("overpass-api.de"))); // política: no apps ni uso comercial
  assert.equal(r.rows.length, 3); assert.match(r.attribution, /OpenStreetMap/); assert.equal(r.rows.find(x => x.nombre === "Restaurante Con Url").sitio_web, "www.conurl.example");
  const txt = JSON.stringify(r.rows); assert.ok(!txt.includes("1111") && !txt.includes("dueno@"));
  const cafe = r.rows.find(x => x.nombre === "Café Sin Web"); assert.equal(cafe.ciudad, "Viña del Mar"); assert.match(cafe.nota, /no registra sitio web/);
  // Un 200 con página HTML de error (como private.coffee caído) o «runtime error» pasa al siguiente servidor.
  const seq2 = []; const htmlThenOk = async (url, init) => { seq2.push(url); if (seq2.length === 1) return { ok: true, status: 200, text: async () => "<html><p><strong>Error</strong>: runtime error: open64</p></html>" };
    if (seq2.length === 2) return { ok: true, status: 200, text: async () => JSON.stringify({ elements: [], remark: "runtime error: Query timed out" }) }; return fakeFetch()(url, init); };
  assert.equal((await discoverOsm({ commune: "Viña del Mar", fetchImpl: htmlThenOk })).rows.length, 3); assert.equal(seq2.length, 3);
  await assert.rejects(discoverOsm({ commune: "Viña del Mar", fetchImpl: async () => ({ ok: true, status: 200, text: async () => "<html>error</html>" }) }), /respuesta inválida/);
  // Respaldo: si el primer servidor responde 502 y el segundo falla la conexión, usa el tercero.
  const seq = []; let n = 0;
  const flaky = async (url, init) => { seq.push(url); n++; if (n === 1) return { ok: false, status: 502 }; if (n === 2) throw Error("net"); return fakeFetch()(url, init); };
  const rr = await discoverOsm({ commune: "Viña del Mar", fetchImpl: flaky }); assert.equal(rr.rows.length, 3); assert.equal(seq.length, 3); assert.equal(new Set(seq).size, 3);
  await assert.rejects(discoverOsm({ commune: "Viña del Mar", fetchImpl: async () => ({ ok: false, status: 429 }) }), /ocupados \(último error 429\)/);
  let tries = 0; await assert.rejects(discoverOsm({ commune: "Viña del Mar", fetchImpl: async () => { tries++; return { ok: false, status: 400 }; } }), /no fue aceptada/); assert.equal(tries, 1);
  await assert.rejects(discoverOsm({ commune: "Viña del Mar", fetchImpl: async () => { throw Error("net"); } }), /conectar/);
});

test("HTTP: con datos reales y cuentas importa empresas cifradas; en demo se rechaza; pausa entre búsquedas", async () => {
  const dir = mkdtempSync(join(tmpdir(), "growth-disc-")); const env = { MI_PASSPHRASE: "frase-de-prueba-larga" };
  const store = openStore({ real: true, path: join(dir, "real.json"), env });
  const auth = createTeamAuth({ file: join(dir, "accounts.json"), bootstrapCode: "code-real" });
  const app = createApp({ store, auth, env: {}, fetchImpl: fakeFetch() }); const demo = createApp({ store: openStore({ path: join(dir, "demo.json") }), env: {}, fetchImpl: fakeFetch() });
  try {
    const port = await app.listen(); const origin = "http://127.0.0.1:" + port;
    const post = (path, body, cookie) => fetch(origin + path, { method: "POST", headers: { "content-type": "application/json", "x-mi-token": app.token, ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
    const setup = await post("/api/auth/setup", { code: "code-real", username: "andres", name: "Andrés", password: "clave-larga-de-prueba" }); assert.equal(setup.status, 200);
    const ceo = setup.headers.get("set-cookie").split(";")[0];
    const status = await (await fetch(origin + "/api/status", { headers: { cookie: ceo } })).json();
    assert.equal(status.mode, "real"); assert.ok(status.discover.communes.includes("Viña del Mar"));
    const r = await (await post("/api/discover/osm", { commune: "Viña del Mar", category: "todas", website: "todas" }, ceo)).json();
    assert.equal(r.found, 3); assert.equal(r.added, 3); assert.equal(r.chains, 1); assert.match(r.attribution, /OpenStreetMap/);
    assert.equal((await post("/api/discover/osm", { commune: "Viña del Mar" }, ceo)).status, 429);
    const raw = readFileSync(join(dir, "real.json"), "utf8"); assert.ok(!raw.includes("Ferretería Real Uno")); // cifrado en disco
    assert.equal(Object.values(store.load().companies).filter(c => c.name.includes("Real Uno")).length, 1);
    const dport = await demo.listen(); const d = await fetch("http://127.0.0.1:" + dport + "/api/discover/osm", { method: "POST", headers: { "content-type": "application/json", "x-mi-token": demo.token }, body: JSON.stringify({ commune: "Viña del Mar" }) });
    assert.equal(d.status, 400); assert.match((await d.json()).error, /datos reales/);
  } finally { await app.close(); await demo.close(); rmSync(dir, { recursive: true, force: true }); }
});
