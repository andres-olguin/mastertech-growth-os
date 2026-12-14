// Importación, deduplicación y estado comercial sobre un archivo JSON local (sin base de datos ni red).
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from "node:fs";
import { dirname } from "node:path";
import { parseCsv } from "./csv.mjs";
import { isOffered } from "./catalog.mjs";
import { SOURCES, allowedFor } from "./sources.mjs";
import { NA, normCountry, normIndustry, normSize, normDomain, normName, titleCase, companyId, fold } from "./normalize.mjs";
import { scoreCompany, DEFAULT_CONFIG, DECISOR } from "./scoring.mjs";

export const STAGES = ["nuevo", "calificado", "borrador_listo", "contactado", "respondio", "diagnostico", "propuesta", "ganado", "perdido", "no_contactar"];
const FORWARD_BLOCKED = new Set(["ganado", "perdido", "no_contactar"]); // etapas finales
// Fuentes autorizadas por defecto: solo datos sintéticos o cargados manualmente por MasterTech.
export const DEFAULT_SOURCES = allowedFor(false);
const EMAIL = /[^\s@,;]+@[^\s@,;]+\.[a-z]{2,}/i;
const PHONE = /(?:\+?\d[\s().-]?){8,}/;

export const emptyDb = () => ({ version: 1, companies: {}, events: [], usage: {} });
export function loadDb(path) { return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : emptyDb(); }
export function saveDb(path, db) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = path + ".tmp"; writeFileSync(tmp, JSON.stringify(db, null, 2)); renameSync(tmp, path);
}
const keysOf = c => [c.domain && "d:" + c.domain, c.nameKey && c.country !== NA && `n:${c.nameKey}|${c.country}`, c.nameKey && !c.domain && c.country === NA && `n:${c.nameKey}|?`].filter(Boolean);

function sanitize(v, warnings, field) {
  if (EMAIL.test(v) || PHONE.test(v)) { warnings.push(`dato de contacto personal descartado en "${field}"`); return ""; }
  return v;
}
function fromRow(r, allowed, nowIso) {
  const warnings = [];
  const name = titleCase(sanitize(r.nombre || r.name || "", warnings, "nombre"));
  if (!name) return { error: "sin nombre" };
  const source = fold(r.fuente || r.source);
  if (!source || !allowed.includes(source)) return { error: `fuente no autorizada o ausente (${source || "vacía"})`, name };
  if (fold(r.fuente_autorizada || "si") === "no") return { error: "fuente marcada como no autorizada", name };
  const needMeta = {}; const needs = [];
  for (const tok of (r.necesidades || "").split(/[|;]/)) { const [n, k] = fold(tok).split(":"); const id = (n || "").trim().replace(/\s+/g, "_"); if (!id) continue;
    needs.push(id); needMeta[id] = { kind: k === "inferencia" ? "inferencia" : "declarado", evidence: k === "inferencia" ? "inferido a partir de la fuente (campo vacío)" : "declarado por la fuente", source }; }
  const social = {};
  for (const p of (r.redes || "").split("|")) { const [k, ...v] = p.split("="); const val = v.join("=").trim(); if (k && val) social[fold(k)] = sanitize(val, warnings, "redes"); }
  const c = {
    name, nameKey: normName(name), domain: normDomain(r.sitio_web || r.web),
    country: normCountry(r.pais), region: titleCase(r.region) || NA, city: titleCase(r.ciudad) || NA,
    industry: normIndustry(r.industria), size: normSize(r.empleados),
    needs: [...new Set(needs)], needMeta, social,
    sources: [{ name: source, url: r.fuente_url || "", note: sanitize(r.nota || "", warnings, "nota"), license: SOURCES[source]?.licencia || "", retrievedAt: nowIso }],
    stage: "nuevo", followups: [], doNotContact: false,
    decisorAccess: "sin_dato", contactBasis: "", contactChannel: "", opp: { service: "", amount: null, currency: "", decisionDate: "", payDate: "" },
  };
  return { company: c, warnings };
}
function merge(base, inc) {
  for (const k of ["domain", "region", "city"]) if (!base[k] || base[k] === NA) base[k] = inc[k];
  for (const k of ["country", "industry", "size"]) if (base[k] === NA) base[k] = inc[k];
  base.needs = [...new Set([...base.needs, ...inc.needs])]; base.needMeta = { ...inc.needMeta, ...(base.needMeta || {}) };
  base.social = { ...inc.social, ...base.social };
  for (const s of inc.sources) if (!base.sources.some(x => x.name === s.name && x.url === s.url)) base.sources.push(s);
}
export function rescore(c, cfg = DEFAULT_CONFIG) { c.scoring = scoreCompany(c, cfg); return c; }

export const importCsv = (db, csvText, opts = {}) => importRows(db, parseCsv(csvText), opts);
export function importRows(db, rows, { allowedSources, config = DEFAULT_CONFIG, now = new Date(), limit } = {}) {
  allowedSources ||= allowedFor(db.mode === "real");
  if (limit) rows = rows.slice(0, limit);
  const rep = { rows: rows.length, added: 0, merged: 0, duplicatesInFile: 0, rejected: [], warnings: [] };
  const index = new Map();
  for (const c of Object.values(db.companies)) for (const k of keysOf(c)) index.set(k, c.id);
  const touched = new Set(); const seenInFile = new Set();
  rows.forEach((r, i) => {
    const res = fromRow(r, allowedSources, now.toISOString());
    if (res.error) { rep.rejected.push({ line: i + 2, name: res.name || "", reason: res.error }); return; }
    res.warnings.forEach(w => rep.warnings.push(`línea ${i + 2}: ${w}`));
    const c = res.company; const hit = keysOf(c).map(k => index.get(k)).find(Boolean);
    if (hit) {
      if (seenInFile.has(hit)) rep.duplicatesInFile++; else rep.merged++;
      merge(db.companies[hit], c); touched.add(hit); seenInFile.add(hit);
      for (const k of keysOf(db.companies[hit])) index.set(k, hit);
    } else {
      c.id = companyId(c.domain || `${c.nameKey}|${c.country}`); c.createdAt = now.toISOString();
      if (db.companies[c.id]) c.id = companyId(c.id + i); // colisión improbable
      db.companies[c.id] = c; touched.add(c.id); seenInFile.add(c.id); rep.added++;
      for (const k of keysOf(c)) index.set(k, c.id);
    }
  });
  for (const id of touched) { const c = rescore(db.companies[id], config); if (c.stage === "nuevo" && c.scoring.score >= 40 && c.scoring.services.length) c.stage = "calificado"; }
  db.events.push({ at: now.toISOString(), type: "import", added: rep.added, merged: rep.merged, rejected: rep.rejected.length });
  return rep;
}
export function resolveId(db, prefix) {
  const m = Object.keys(db.companies).filter(id => id === prefix || id.startsWith(prefix));
  if (m.length !== 1) throw new Error(m.length ? `id ambiguo: ${prefix}` : `empresa no encontrada: ${prefix}`);
  return m[0];
}
export function setStage(db, id, stage, note = "", now = new Date()) {
  const c = db.companies[id]; if (!c) throw new Error("empresa no encontrada");
  if (!STAGES.includes(stage)) throw new Error(`etapa inválida: ${stage}. Válidas: ${STAGES.join(", ")}`);
  if (c.doNotContact && stage !== "no_contactar" && stage !== "perdido") throw new Error("empresa marcada no_contactar: no se puede avanzar");
  if (FORWARD_BLOCKED.has(c.stage) && c.stage !== stage) throw new Error(`etapa final (${c.stage}): no se reabre automáticamente`);
  if (stage === "contactado" && !(c.contactBasis && c.contactChannel)) throw new Error("antes de 'contactado' registre base de licitud y canal (comando: contacto)");
  const from = c.stage; c.stage = stage;
  if (stage === "no_contactar") { c.doNotContact = true; c.followups = c.followups.filter(f => f.done); }
  db.events.push({ at: now.toISOString(), type: "stage", id, from, to: stage, note });
  return c;
}
export const CHANNELS = ["formulario_web", "correo_corporativo_generico", "linkedin_manual", "referido", "entrante", "whatsapp_entrante", "telefono_comercial", "presencial"];
const ISO = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
export function setContact(db, id, { basis, channel, decisorAccess }) {
  const c = db.companies[id]; if (!c) throw new Error("empresa no encontrada");
  if (channel !== undefined) { if (!CHANNELS.includes(channel)) throw new Error(`canal no permitido: ${channel}. Válidos: ${CHANNELS.join(", ")} (no hay prospección en frío por WhatsApp)`); c.contactChannel = channel; }
  if (basis !== undefined) c.contactBasis = String(basis).slice(0, 300);
  if (decisorAccess !== undefined) { if (!(decisorAccess in DECISOR)) throw new Error("acceso al decisor inválido: " + Object.keys(DECISOR).join(", ")); c.decisorAccess = decisorAccess; }
  rescore(c); return c;
}
export function setOpportunity(db, id, o) {
  const c = db.companies[id]; if (!c) throw new Error("empresa no encontrada");
  const n = { ...c.opp };
  if (o.service !== undefined) { if (o.service && !isOffered(o.service)) throw new Error("prestación no ofrecible (bloqueada, planificada o inexistente): " + o.service); n.service = o.service; }
  if (o.amount !== undefined) { const a = o.amount === null || o.amount === "" ? null : Number(o.amount); if (a !== null && !(Number.isFinite(a) && a >= 0)) throw new Error("monto inválido"); n.amount = a; }
  if (o.currency !== undefined) { if (o.currency && !["CLP", "MXN", "EUR", "USD"].includes(o.currency)) throw new Error("moneda inválida"); n.currency = o.currency; }
  for (const k of ["decisionDate", "payDate"]) if (o[k] !== undefined) { if (o[k] && !ISO(o[k])) throw new Error(k + " inválida (AAAA-MM-DD)"); n[k] = o[k]; }
  if (n.amount !== null && !n.currency) throw new Error("indique la moneda del monto estimado");
  c.opp = n; rescore(c); return c;
}
// Cobros posibles: estimaciones MANUALES de oportunidades vivas; no son ingresos ni pronósticos.
export function payForecast(db) {
  const live = c => !["perdido", "no_contactar"].includes(c.stage) && c.opp?.payDate;
  const rows = Object.values(db.companies).filter(live).map(c => ({ id: c.id, name: c.name, stage: c.stage, service: c.opp.service, payDate: c.opp.payDate, amount: c.opp.amount, currency: c.opp.currency, reconcile: c.stage === "ganado" }))
    .sort((a, b) => a.payDate.localeCompare(b.payDate));
  const totals = {}; for (const r of rows) if (r.amount != null) totals[r.currency] = (totals[r.currency] || 0) + r.amount;
  return { rows, totals, note: "Estimaciones registradas manualmente; no son ingresos ni cobros confirmados. Los cobros reales se concilian en el registro privado." };
}
export function addFollowup(db, id, date, note = "") {
  const c = db.companies[id]; if (!c) throw new Error("empresa no encontrada");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw new Error("fecha inválida (AAAA-MM-DD)");
  if (c.doNotContact) throw new Error("empresa marcada no_contactar: no se agendan seguimientos");
  c.followups.push({ date, note, done: false }); return c;
}
export function completeFollowup(db, id, date) {
  const f = db.companies[id]?.followups.find(x => x.date === date && !x.done); if (!f) throw new Error("seguimiento no encontrado");
  f.done = true; return f;
}
export function dueFollowups(db, upTo) {
  return Object.values(db.companies).flatMap(c => c.followups.filter(f => !f.done && f.date <= upTo).map(f => ({ id: c.id, name: c.name, stage: c.stage, ...f })))
    .sort((a, b) => a.date.localeCompare(b.date));
}
export function select(db, { minScore = 0, country, industry, stage, top, ids } = {}) {
  let l = Object.values(db.companies).filter(c => !c.doNotContact && c.scoring.score >= minScore &&
    (!country || c.country === country) && (!industry || c.industry === industry) && (!stage || c.stage === stage) && (!ids || ids.includes(c.id)));
  l.sort((a, b) => b.scoring.score - a.scoring.score || a.name.localeCompare(b.name));
  return top ? l.slice(0, top) : l;
}
