import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openStore, encryptJson, decryptJson, insideGitWorkTree } from "../storage.mjs";
import { emptyDb } from "../store.mjs";

const PASS = "una-clave-de-prueba-larga";
const tmp = () => mkdtempSync(join(tmpdir(), "mi-st-"));

test("cifrado ida y vuelta; clave incorrecta falla; el texto plano no aparece", () => {
  const enc = encryptJson({ nombre: "Empresa Secreta Demo" }, PASS);
  assert.ok(!enc.includes("Secreta")); assert.deepEqual(decryptJson(enc, PASS), { nombre: "Empresa Secreta Demo" });
  assert.throws(() => decryptJson(enc, "otra-clave-distinta-1"), /no se pudo descifrar/);
  const t = JSON.parse(enc); t.ct = Buffer.from("x" + Buffer.from(t.ct, "base64").toString("latin1").slice(1), "latin1").toString("base64");
  assert.throws(() => decryptJson(JSON.stringify(t), PASS), /no se pudo descifrar/);
});
test("modo real exige passphrase de longitud mínima", () => {
  assert.throws(() => openStore({ real: true, path: join(tmp(), "a.enc"), env: {} }), /MI_PASSPHRASE/);
  assert.throws(() => openStore({ real: true, path: join(tmp(), "a.enc"), env: { MI_PASSPHRASE: "corta" } }), /MI_PASSPHRASE/);
});
test("modo real: guarda cifrado, relee y no deja datos legibles en disco", () => {
  const file = join(tmp(), "r.enc"), env = { MI_PASSPHRASE: PASS };
  const s = openStore({ real: true, path: file, env }); const db = s.load(); db.companies.x = { name: "Cliente Real Demo" }; s.save(db);
  assert.ok(!readFileSync(file, "utf8").includes("Cliente Real"));
  assert.equal(openStore({ real: true, path: file, env }).load().companies.x.name, "Cliente Real Demo");
  assert.throws(() => openStore({ real: true, path: file, env: { MI_PASSPHRASE: "clave-incorrecta-123" } }).load(), /descifrar/);
});
test("modo real se niega a escribir dentro de un repositorio Git", () => {
  const repoRoot = join(import.meta.dirname, "..", "..", "..");
  assert.equal(insideGitWorkTree(join(repoRoot, "x.enc")), true);
  assert.throws(() => openStore({ real: true, path: join(repoRoot, "datos.enc"), env: { MI_PASSPHRASE: PASS } }), /repositorio Git/);
});
test("una base real no se abre como sintética ni al revés", () => {
  const d = tmp(), plain = join(d, "p.json");
  const real = emptyDb(); real.mode = "real"; writeFileSync(plain, JSON.stringify(real));
  assert.throws(() => openStore({ path: plain }).load(), /datos reales/);
});

import { assertExportOutsideGit } from "../storage.mjs";
import { fileURLToPath } from "node:url";
test("exportación real dentro del repositorio queda bloqueada; fuera se permite", () => {
  assert.throws(() => assertExportOutsideGit(fileURLToPath(new URL("../salida.csv", import.meta.url))), /bloqueada/);
  assert.throws(() => assertExportOutsideGit(fileURLToPath(new URL("../../../x.csv", import.meta.url))), /bloqueada/);
  assert.doesNotThrow(() => assertExportOutsideGit(join(tmpdir(), "mi-export-demo", "x.csv")));
});
