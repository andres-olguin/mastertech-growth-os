#!/usr/bin/env node
// Herramienta local de inteligencia comercial. Sin envíos, sin red salvo Gemini opcional y explícito (--gemini).
import { readFileSync, writeFileSync, existsSync, openSync, closeSync, unlinkSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { openStore, assertExportOutsideGit, defaultRealPath } from "./storage.mjs";
import { parseCsv } from "./csv.mjs";
import { auditSite, applyAudit } from "./webaudit.mjs";
import { importRows, rescore, setContact, setOpportunity, payForecast, resolveId, setStage, addFollowup, completeFollowup, dueFollowups, select, STAGES } from "./store.mjs";
import { ADAPTERS } from "./adapters.mjs";
import { SOURCES } from "./sources.mjs";
import { exportCsv, exportJson } from "./export.mjs";
import { templateDraft } from "./drafts.mjs";
import { geminiConfig, draftWithGemini } from "./gemini.mjs";

function parseArgs(argv) {
  const pos = [], opt = {};
  for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith("--")) { const k = argv[i].slice(2); const nx = argv[i + 1]; if (nx && !nx.startsWith("--")) { opt[k] = nx; i++; } else opt[k] = true; } else pos.push(argv[i]); }
  return { pos, opt };
}
const line = c => `${c.id}  ${String(c.scoring.score).padStart(3)}  ${c.scoring.priority.padEnd(5)} ${c.country}  ${c.stage.padEnd(14)} ${c.name}`;
const HELP = `Uso: node cli.mjs <comando> --real [opciones]   (operación real cifrada; requiere MI_PASSPHRASE)
  import <archivo> [--adapter csv|generic|denue|ocds|osm] [--pais CL] [--map mapa.json] [--limit N]
         (denue: --estado "Jalisco,Nuevo León" --municipio X --scian 54,72 --min-emp 6 --solo-web; filtra ANTES del --limit)
                                   Importa, normaliza, deduplica y puntúa (solo fuentes autorizadas)
  list [--country CL] [--min-score N] [--stage X] [--top N]
  show <id>                        Ficha y explicación del score
  export --out archivo.csv|.json [--ids a,b] [--min-score N] [--top N]
  draft <id> [--gemini]            Borrador para revisión humana (no se envía)
  stage <id> <etapa> [--note t]    Etapas: ${STAGES.join(", ")}
  serve --team --real [--port 4310]  Portal privado local: cuentas por rol y datos reales cifrados (obligatorios)
        [--public-host portal.mastertechg.com --access-team EQUIPO --access-aud AUD]
                                   Con --team: portal vía Cloudflare Tunnel; exige JWT válido de Cloudflare Access en cada solicitud
  webaudit [<id>] [--limit N]      Análisis web no intrusivo (1 petición/sitio, respeta robots.txt); "?" = inferencia
  contacto <id> --base "licitud" --canal <canal> [--decisor referido|entrante|contacto_directo_autorizado|canal_generico_publico]
  oportunidad <id> --servicio T01 [--monto N --moneda CLP] [--decision AAAA-MM-DD] [--cobro AAAA-MM-DD] | cobros
  followup <id> <AAAA-MM-DD> [--note t] | followups [--due AAAA-MM-DD] | done <id> <fecha>
  report                           Resumen del pipeline`;

export async function main(argv, { out = console.log, now = new Date() } = {}) {
  const { pos, opt } = parseArgs(argv); const cmd = pos[0];
  // El modo de demostración queda reservado a pruebas automatizadas del código, nunca al portal.
  if(cmd==="serve" && (!opt.team || !opt.real))throw Error("MasterTech OS requiere serve --team --real: cuentas y datos reales cifrados.");
  if(cmd && cmd!=="help" && !opt.real)throw Error("El modo ficticio fue retirado del uso operativo. Ejecute con --real; los datos de pruebas se usan solo en tests aislados.");
  if(opt.team){
    if(cmd!=="serve"||opt.db)throw Error("--team es exclusivo de serve (base privada independiente).");
    const home=dirname(defaultRealPath()),accounts=join(home,"team-accounts-real.json"),lock=join(home,"team-real.lock");
    assertExportOutsideGit(accounts);mkdirSync(home,{recursive:true});
    let fd;try{fd=openSync(lock,"wx",0o600)}catch{throw Error("Ya existe un bloqueo de Growth OS equipo. Cierre la instancia anterior; no elimine el bloqueo sin verificar el PID.")} 
    writeFileSync(fd,String(process.pid));closeSync(fd);
    let released=false;const release=()=>{if(released)return;released=true;try{unlinkSync(lock)}catch{}};process.once("exit",release);
    try{
     const teamStore=openStore({real:true,env:process.env});
     const {createTeamAuth}=await import("./team-auth.mjs");const auth=createTeamAuth({file:accounts});
     let access=null;const portal=opt["public-host"];
     if(portal||opt["access-team"]||opt["access-aud"]){
      const {createAccessVerifier,PUBLIC_HOST}=await import("./access.mjs");
      if(typeof portal!=="string"||!PUBLIC_HOST.test(portal.toLowerCase()))throw Error("--public-host requiere un dominio, ej.: portal.mastertechg.com");
      access={...createAccessVerifier({teamDomain:opt["access-team"],aud:opt["access-aud"]}),publicHost:portal.toLowerCase()};
     }
     const {createApp}=await import("./server.mjs");const app=createApp({store:teamStore,auth,access});
     const port=await app.listen(Number(opt.port||4310));
     if(access)out("Portal configurado para Cloudflare Access: https://"+access.publicHost+"/ (verificar DNS, túnel, autorización y HTTPS antes de compartir; destino localhost:"+port+")");
     else out("MasterTech OS · Comercial: datos reales cifrados y cuentas privadas en http://127.0.0.1:"+port+"/ (solo este equipo; NO compartir aún).");
     if(auth.needsSetup)out("Código de inicialización CEO (válido en este proceso; no compartir): "+auth.bootstrapCode);
     const stop=()=>{app.close().finally(()=>{release();process.exit(0)})};process.once("SIGINT",stop);process.once("SIGTERM",stop);
     await new Promise(()=>{});
    }catch(e){release();throw e}
    return;
  }
  const store = openStore({ real: !!opt.real, path: opt.db, env: process.env });
  const db = store.load(); let dirty = true;
  const id = () => resolveId(db, pos[1]);
  switch (cmd) {
    case "import": {
      const text = readFileSync(pos[1], "utf8"); const ad = opt.adapter || "csv";
      if (!(ad in ADAPTERS)) throw new Error("adaptador desconocido: " + ad + " (csv, generic, denue, ocds, osm)");
      const map = opt.map ? JSON.parse(readFileSync(opt.map, "utf8")) : undefined;
      const rows = ad === "csv" ? parseCsv(text) : ADAPTERS[ad](text, { country: opt.pais || "", map, source: opt.source,
        filter: ad === "denue" ? { estado: opt.estado, municipio: opt.municipio, scian: opt.scian, minEmpleados: opt["min-emp"], soloConWeb: !!opt["solo-web"] } : undefined });
      const sid = rows[0]?.fuente; if (sid && SOURCES[sid]?.verificacion?.startsWith("pendiente")) out("  AVISO fuente '" + sid + "': " + SOURCES[sid].verificacion);
      const r = importRows(db, rows, { now, limit: opt.limit && Number(opt.limit) });
      out(`Filas: ${r.rows} | nuevas: ${r.added} | fusionadas con existentes: ${r.merged} | duplicadas en archivo: ${r.duplicatesInFile} | rechazadas: ${r.rejected.length}`);
      r.rejected.forEach(x => out(`  rechazada línea ${x.line} (${x.name}): ${x.reason}`)); r.warnings.forEach(w => out("  aviso: " + w)); break; }
    case "list": { dirty = false;
      select(db, { minScore: Number(opt["min-score"] || 0), country: opt.country, industry: opt.industry, stage: opt.stage, top: opt.top && Number(opt.top) }).forEach(c => out(line(c))); break; }
    case "show": { dirty = false; const c = db.companies[id()]; out(line(c));
      out(`  ${c.city}, ${c.region} | industria: ${c.industry} | tamaño: ${c.size} | web: ${c.domain || "sin dato"}`);
      out(`  necesidades: ${c.needs.join(", ") || "-"} | fuentes: ${c.sources.map(s => s.name).join(", ")}`);
      c.scoring.factors.forEach(f => out(`  ${f.factor.padEnd(15)} ${String(f.points).padStart(2)}/${f.max}  ${f.reason}`)); break; }
    case "export": { dirty = false; if (!opt.out) throw new Error("falta --out");
      const list = select(db, { minScore: Number(opt["min-score"] || 0), top: opt.top && Number(opt.top), ids: opt.ids && String(opt.ids).split(",").map(s => resolveId(db, s)) });
      if (db.mode === "real") assertExportOutsideGit(opt.out);
      writeFileSync(opt.out, opt.out.endsWith(".json") ? exportJson(list) : exportCsv(list)); out(`Exportadas ${list.length} oportunidades a ${opt.out}`); break; }
    case "draft": { const c = db.companies[id()];
      const r = opt.gemini ? await draftWithGemini(c, { cfg: geminiConfig(), db, today: now.toISOString().slice(0, 10) }) : templateDraft(c);
      if (!r.ok) { out("Sin borrador: " + r.reason); dirty = false; break; }
      if (c.stage === "calificado" || c.stage === "nuevo") setStage(db, c.id, "borrador_listo", "borrador generado", now);
      out(r.disclaimer); out(r.text); out(`(fuente: ${r.source}${r.fallbackReason ? "; " + r.fallbackReason : ""})`); break; }
    case "serve": { dirty = false; const { createApp } = await import("./server.mjs"); const app = createApp({ store }); const port = await app.listen(Number(opt.port || 4310));
      out(`Interfaz local en http://127.0.0.1:${port}/  (modo ${store.mode}; Ctrl+C para salir)`); await new Promise(() => {}); break; }
    case "webaudit": { // una petición por sitio, con pausa; solo empresas con dominio conocido
      const list = pos[1] ? [db.companies[id()]] : Object.values(db.companies).filter(x => x.domain && !x.doNotContact && !x.web).slice(0, Number(opt.limit || 10));
      for (const c of list) { if (!c.domain) { out(c.name + ": sin dominio"); continue; }
        const a = await auditSite(c.domain, { industry: c.industry, now, fetchImpl: opt.fetchImpl }); applyAudit(c, a); rescore(c);
        out(`${c.name}: ${a.skipped ? "omitido (" + a.skipped + ")" : a.reachable ? "ok" : "sin respuesta"} | necesidades: ${a.needs.map(n => n.need + (n.kind === "inferencia" ? "?" : "")).join(", ") || "-"}`);
        if (list.length > 1) await new Promise(r => setTimeout(r, 1500)); } break; }
    case "contacto": { const i = id(); setContact(db, i, { basis: opt.base, channel: opt.canal, decisorAccess: opt.decisor }); out("Datos de contacto/licitud actualizados."); break; }
    case "oportunidad": { const i = id(); setOpportunity(db, i, { service: opt.servicio, amount: opt.monto, currency: opt.moneda, decisionDate: opt.decision, payDate: opt.cobro }); out("Oportunidad actualizada."); break; }
    case "cobros": { dirty = false; const p = payForecast(db); p.rows.forEach(r => out(`${r.payDate}  ${r.id}  ${r.name}  ${r.service || "-"}  ${r.amount ?? "?"} ${r.currency}  ${r.reconcile ? "[conciliar]" : ""}`)); out(JSON.stringify(p.totals) + "  — " + p.note); break; }
    case "stage": setStage(db, id(), pos[2], opt.note || "", now); out("Etapa actualizada."); break;
    case "followup": addFollowup(db, id(), pos[2], opt.note || ""); out("Seguimiento agendado."); break;
    case "done": completeFollowup(db, id(), pos[2]); out("Seguimiento completado."); break;
    case "followups": { dirty = false; dueFollowups(db, opt.due || now.toISOString().slice(0, 10)).forEach(f => out(`${f.date}  ${f.id}  ${f.stage.padEnd(14)} ${f.name}  ${f.note}`)); break; }
    case "report": { dirty = false; const all = Object.values(db.companies); out(`Empresas: ${all.length}`);
      for (const s of STAGES) { const n = all.filter(c => c.stage === s).length; if (n) out(`  ${s.padEnd(15)} ${n}`); }
      out(`Prioridad alta: ${all.filter(c => c.scoring.priority === "alta").length} | Gemini hoy: ${db.usage?.[now.toISOString().slice(0, 10)]?.gemini || 0}`); break; }
    default: dirty = false; out(HELP);
  }
  if (dirty) store.save(db);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2)).catch(e => { console.error("Error: " + e.message); process.exit(1); });

