// Almacenamiento local. Dos modos:
//  - synthetic (por defecto): JSON plano en .data/ (ignorado por Git). SOLO datos sintéticos.
//  - real: archivo CIFRADO (AES-256-GCM, clave derivada con scrypt de MI_PASSPHRASE), ubicado FUERA de cualquier
//    repositorio Git. Los datos reales nunca deben escribirse en el árbol del repositorio.
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, copyFileSync, chmodSync } from "node:fs";
import { dirname, join, resolve, parse, sep } from "node:path";
import { homedir } from "node:os";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { randomBytes, scryptSync, createCipheriv, createDecipheriv } from "node:crypto";
import { emptyDb } from "./store.mjs";

const here = dirname(fileURLToPath(import.meta.url));
export const MIN_PASSPHRASE = 12;

export function insideGitWorkTree(p) {
  let d = resolve(dirname(resolve(p)));
  for (;;) { if (existsSync(join(d, ".git"))) return true; const up = dirname(d); if (up === d || d === parse(d).root) return false; d = up; }
}
// Las exportaciones con datos reales NUNCA se escriben dentro de un árbol Git ni de este repositorio.
export function assertExportOutsideGit(out) {
  const abs = resolve(out);
  if (insideGitWorkTree(abs) || abs.startsWith(resolve(here, "..", "..") + sep))
    throw new Error("exportación con datos reales dentro de un repositorio Git: bloqueada. Use una carpeta externa, p. ej. " + join(dirname(defaultRealPath()), "exports", "oportunidades.csv"));
}
export function defaultRealPath(env = process.env) {
  const base = env.MI_DATA_DIR || (process.platform === "win32" && env.LOCALAPPDATA ? join(env.LOCALAPPDATA, "MasterTechGrowthOS") : join(homedir(), ".mastertech-growth-os"));
  return join(base, "real-market-intel.enc");
}
const key = (pass, salt) => scryptSync(pass, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
export function encryptJson(obj, pass) {
  const salt = randomBytes(16), iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(pass, salt), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
  return JSON.stringify({ v: 1, kdf: "scrypt", alg: "aes-256-gcm", salt: salt.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), ct: ct.toString("base64") });
}
export function decryptJson(text, pass) {
  const f = JSON.parse(text);
  try {
    const d = createDecipheriv("aes-256-gcm", key(pass, Buffer.from(f.salt, "base64")), Buffer.from(f.iv, "base64")); d.setAuthTag(Buffer.from(f.tag, "base64"));
    return JSON.parse(Buffer.concat([d.update(Buffer.from(f.ct, "base64")), d.final()]).toString("utf8"));
  } catch { throw new Error("no se pudo descifrar: clave incorrecta o archivo dañado"); }
}
function restrictPermissions(p) {
  try {
    if (process.platform === "win32") execFileSync("icacls", [p, "/inheritance:r", "/grant:r", `${process.env.USERNAME}:F`], { stdio: "ignore" });
    else chmodSync(p, 0o600);
  } catch { /* mejor esfuerzo: no bloquea */ }
}
export function openStore({ real = false, path, env = process.env } = {}) {
  if (!real) {
    const file = path || join(here, ".data", "market-intel.json");
    return { mode: "synthetic", file,
      load() { const db = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : emptyDb(); db.mode ||= "synthetic"; if (db.mode !== "synthetic") throw new Error("la base indicada contiene datos reales; use --real"); return db; },
      save(db) { db.mode = "synthetic"; mkdirSync(dirname(file), { recursive: true }); const t = file + ".tmp"; writeFileSync(t, JSON.stringify(db, null, 2)); renameSync(t, file); } };
  }
  const pass = env.MI_PASSPHRASE || "";
  if (pass.length < MIN_PASSPHRASE) throw new Error(`modo real: defina MI_PASSPHRASE (mínimo ${MIN_PASSPHRASE} caracteres) en el entorno; no se guarda en disco`);
  const file = resolve(path || defaultRealPath(env));
  if (insideGitWorkTree(file) || file.startsWith(resolve(here, "..", "..") + sep)) throw new Error("modo real: la ruta está dentro de un repositorio Git; use una carpeta externa (MI_DATA_DIR)");
  return { mode: "real", file,
    load() { if (!existsSync(file)) { const db = emptyDb(); db.mode = "real"; return db; }
      const db = decryptJson(readFileSync(file, "utf8"), pass); if (db.mode !== "real") throw new Error("la base cifrada no es de modo real"); return db; },
    save(db) { db.mode = "real"; mkdirSync(dirname(file), { recursive: true });
      if (existsSync(file)) copyFileSync(file, file + ".bak");
      const t = file + ".tmp"; writeFileSync(t, encryptJson(db, pass)); renameSync(t, file); restrictPermissions(file); if (existsSync(file + ".bak")) restrictPermissions(file + ".bak"); } };
}
