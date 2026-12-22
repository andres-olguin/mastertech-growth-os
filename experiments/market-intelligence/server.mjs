// Interfaz local: servidor HTTP solo en 127.0.0.1, sin dependencias. Protecciones: validación de Host (anti DNS-rebinding),
// token por sesión en cabecera para toda escritura (anti CSRF), CSP estricta, sin CORS, el cliente usa textContent (sin XSS por datos importados).
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parseCsv } from "./csv.mjs";
import { importRows, resolveId, setStage, setContact, setOpportunity, addFollowup, completeFollowup, dueFollowups, payForecast, select, rescore, STAGES, CHANNELS } from "./store.mjs";
import { ADAPTERS } from "./adapters.mjs";
import { DECISOR } from "./scoring.mjs";
import { CATALOG, isOffered, isSellable } from "./catalog.mjs";
import { exportCsv, exportJson } from "./export.mjs";
import { templateDraft } from "./drafts.mjs";
import { geminiConfig, draftWithGemini, geminiUsage } from "./gemini.mjs";
import { auditSite, applyAudit } from "./webaudit.mjs";
import { has, maySee, permissions, ROLE_NAMES } from "./team-auth.mjs";
import { discoverOsm, CATEGORIES, WEBSITE, SUGGESTED_COMMUNES, OSM_ATTRIBUTION } from "./discover.mjs";
import { partnerOverview, upsertPartner, addReferral, setReferralStatus } from "./partners.mjs";

const here = dirname(fileURLToPath(import.meta.url));
// Only allow these public, static brand assets, never arbitrary file paths.
const BRAND = new Map([
  ["mastertech-lockup-dark-v1-480.png", "image/png"],
  ["mastertech-m-v1-32.png", "image/png"],
  ["mastertech-m-v1-192.png", "image/png"],
  ["mastertech-m-v1-512.png", "image/png"],
  ["montserrat-latin-var.woff2", "font/woff2"],
  ["partner-gran-royal.png", "image/png"],
  ["partner-resonance-solutions.png", "image/png"],
  ["partner-resonance-reels.png", "image/png"],
]);
const MANIFEST = { name: "MasterTech OS · Comercial", short_name: "MasterTech OS", lang: "es", start_url: "/", scope: "/", display: "standalone", background_color: "#071229", theme_color: "#071229",
  icons: [192, 512].map(n => ({ src: "/brand/mastertech-m-v1-"+n+".png", sizes: n+"x"+n, type: "image/png", purpose: "any" })) };
const MAX_BODY = 25 * 1024 * 1024;
const FINAL = new Set(["ganado", "perdido", "no_contactar"]);
const summary = c => ({ id: c.id, name: c.name, country: c.country, region: c.region, city: c.city, industry: c.industry, size: c.size, domain: c.domain, stage: c.stage,
  score: c.scoring.score, priority: c.scoring.priority, confidence: c.scoring.confidence, scoreFactors: c.scoring.factors.map(({ factor, points, max, reason }) => ({ factor, points, max, reason })), services: c.scoring.services.map(s => s.service), doNotContact: c.doNotContact,
  next: c.followups.filter(f => !f.done).map(f => f.date).sort()[0] || "", payDate: c.opp?.payDate || "", webAudited: !!c.web });

export function createApp({ store, storeFor = null, now = () => new Date(), env = process.env, fetchImpl = globalThis.fetch, allowLocalAudit = false, auth = null, access = null } = {}) {
  if(access && (!auth || typeof access.verifyRequest !== "function" || !access.publicHost))throw Error("El modo portal requiere cuentas (--team), un dominio público y Cloudflare Access.");
  const token = randomBytes(24).toString("hex"); let port = 0; let chain = Promise.resolve(); let lastDiscover = 0;
  // Cada tenant tiene su propia base: las empresas, seguimientos, alianzas y uso de IA nunca se mezclan entre organizaciones.
  // Las solicitudes van en cadena (chain), así que el tenant activo se fija al inicio de cada solicitud.
  const loaded = new Map(); let db = null; let curStore = store;
  const storeOf = tenantId => { if (storeFor) return storeFor(tenantId); if (tenantId !== "local" || !store) throw Object.assign(Error("Empresa no configurada."), {statusCode:403}); return store; };
  const useTenant = user => {
    const tenantId = auth ? user?.tenantId : "local";
    if (!tenantId) throw Object.assign(Error("Permiso insuficiente."),{statusCode:403});
    if (!loaded.has(tenantId)) { const s = storeOf(tenantId); loaded.set(tenantId, { store: s, db: s.load() }); }
    const entry = loaded.get(tenantId); curStore = entry.store; db = entry.db;
  };
  if (!auth) useTenant(null);
  const html = readFileSync(join(here, "ui.html"), "utf8");
  const persist = () => curStore.save(db);
  const today = () => now().toISOString().slice(0, 10);
  const allowed = (user,p) => !auth || has(user,p);
  const requirePermission = (user,p) => { if(!allowed(user,p))throw Object.assign(Error("Permiso insuficiente."),{statusCode:403}); };
  const scoped = user => Object.values(db.companies).filter(c=>!auth||maySee(user,c));
  const scopeDb = user => ({...db,companies:Object.fromEntries(scoped(user).map(c=>[c.id,c]))});
  const summaryFor = (c,user) => {const result=summary(c);if(!allowed(user,"finance"))delete result.payDate;if(auth&&allowed(user,"assign"))result.ownerId=c.ownerId||null;return result};
  const detailFor=(c,user)=>{if(!auth||allowed(user,"finance"))return c;
    const {opp,contactBasis,contactChannel,decisorAccess,followups,sources,social,registeredBy,ownerId,referrals,...rest}=c;
    return {...rest,referrals:allowed(user,"alliances")?referrals:undefined,opp:{service:opp?.service||"",decisionDate:opp?.decisionDate||""},followups:allowed(user,"edit")?followups:[],contactBasis:allowed(user,"edit")?contactBasis:"",contactChannel:allowed(user,"edit")?contactChannel:"",decisorAccess:allowed(user,"edit")?decisorAccess:"sin_dato"};
  };
  const getCompany=(id,user)=>{try{return db.companies[resolveId(scopeDb(user),id)]}catch(e){if(!auth)throw e;throw Object.assign(Error("Empresa no disponible."),{statusCode:404})}};
  const filter = (q,user) => {
    let l = scoped(user).filter(c => (!q.get("country") || c.country === q.get("country")) && (!q.get("region") || c.region === q.get("region")) && (!q.get("city") || c.city === q.get("city")) &&
      (!q.get("industry") || c.industry === q.get("industry")) && (!q.get("size") || c.size === q.get("size")) && (!q.get("stage") || c.stage === q.get("stage")) &&
      (!q.get("service") || c.scoring.services.some(s => s.service === q.get("service"))) && c.scoring.score >= Number(q.get("min") || 0));
    const t = (q.get("q") || "").toLowerCase().trim(); if (t) l = l.filter(c => [c.name, c.domain, c.city, c.region].join(" ").toLowerCase().includes(t));
    return l.sort((a, b) => b.scoring.score - a.scoring.score || a.name.localeCompare(b.name));
  };
  const facets = user => { const f = { country: {}, region: {}, city: {}, industry: {}, size: {}, stage: {}, service: {} };
    for (const c of scoped(user)) { for (const k of ["country", "region", "city", "industry", "size", "stage"]) f[k][c[k]] = (f[k][c[k]] || 0) + 1; for (const s of c.scoring.services) f.service[s.service] = (f.service[s.service] || 0) + 1; } return f; };
  const status = user => { const g = geminiConfig(env),usage=geminiUsage(db,g,today()); return { mode: curStore.mode, companies: scoped(user).length, user:auth?user:null, teamMode:!!auth, permissions:auth?permissions(user.role):permissions("ceo"), today:today(), gemini: allowed(user,"settings") ? { enabled: g.enabled, ...usage } : { enabled:false, available:g.enabled && !usage.pausaHasta && usage.restantes.porDia>0 },

    stages: STAGES, channels: CHANNELS, decisor: Object.keys(DECISOR), adapters: Object.keys(ADAPTERS), discover: { categories: Object.fromEntries(Object.entries(CATEGORIES).map(([k, v]) => [k, v.label])), website: WEBSITE, communes: SUGGESTED_COMMUNES, attribution: OSM_ATTRIBUTION }, catalog: Object.values(CATALOG).map(s => ({ code: s.code, label: s.label, division:s.division, estado: s.estado, ofrecible: isOffered(s.code) })) }; };
  const priority = user => scoped(user).filter(c => !c.doNotContact && !FINAL.has(c.stage) && c.scoring.services.length && c.scoring.services.some(s => isSellable(s.estado)))
    .sort((a, b) => b.scoring.score - a.scoring.score).slice(0, 25).map(c => ({ ...summaryFor(c,user), action: nextAction(c) }));
  const nextAction = c => !c.web && c.domain ? "Analizar sitio web" : !c.contactBasis ? "Registrar base de licitud y canal" : c.decisorAccess === "sin_dato" ? "Identificar acceso al decisor" :
    !c.opp?.service ? "Definir prestación a ofrecer" : c.stage === "calificado" || c.stage === "nuevo" ? "Generar y revisar borrador" : c.followups.some(f => !f.done) ? "Cumplir seguimiento" : "Agendar próximo seguimiento";

  async function route(req, res, url) {
    const q = url.searchParams; const p = url.pathname; const m = req.method;
    const send = (code, obj, type = "application/json", extra = {}) => { res.writeHead(code, { "content-type": type + "; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...extra }); res.end(type === "application/json" ? JSON.stringify(obj) : obj); };
    if (m === "GET" && p === "/") { const nonce = randomBytes(12).toString("base64"); return send(200, html.replaceAll("{{NONCE}}", nonce).replaceAll("{{TOKEN}}", token), "text/html",
      { "content-security-policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data: https:; font-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` }); }
    if (m === "GET" && p === "/manifest.webmanifest") return send(200, JSON.stringify(MANIFEST), "application/manifest+json");
    if (m === "GET" && (p === "/favicon.ico" || p.startsWith("/brand/"))) {
      const name = p === "/favicon.ico" ? "mastertech-m-v1-32.png" : p.slice("/brand/".length);
      if (!BRAND.has(name)) return send(404, { error: "recurso no encontrado" });
      const asset = readFileSync(join(here, "assets", name));
      res.writeHead(200, {"content-type": BRAND.get(name), "cache-control": "public, max-age=86400", "x-content-type-options": "nosniff"});
      return res.end(asset);
    }
    const user=auth?.current(req)||null;
    if(m==="GET"&&p==="/api/session")return send(200,{teamMode:!!auth,needsSetup:!!auth?.needsSetup,user});
    const authRoute=m==="POST"&&["/api/auth/setup","/api/auth/login","/api/auth/claim","/api/auth/logout"].includes(p);
    if(authRoute){
      if(!auth)return send(404,{error:"Cuentas desactivadas."});
      if(p.endsWith("/logout")){if(user)auth.record(user,"session.logout","");return send(200,{ok:true},"application/json",{"set-cookie":auth.logout(req)})}
      let text="";for await(const ch of req){text+=ch;if(text.length>8192)return send(413,{error:"Solicitud demasiado grande."})}
      const input=JSON.parse(text||"{}");const r=p.endsWith("/setup")?auth.setup(input):p.endsWith("/claim")?auth.claim(input):auth.login(input);return send(200,{user:r.user},"application/json",{"set-cookie":r.cookie});
    }
    if(auth&&!user)return send(401,{error:"Inicie sesión."});
    if(auth)useTenant(user);
    const teamOf = actor => auth.list(actor).filter(u=>u.tenantId===actor.tenantId);
    if(m==="GET"&&p==="/api/team"){if(!auth)return send(404,{error:"Cuentas desactivadas."});if(!has(user,"team")&&!has(user,"directory")&&!has(user,"assign"))return send(403,{error:"Permiso insuficiente."});return send(200,{users:teamOf(user),roles:ROLE_NAMES,...(has(user,"team")?{invites:auth.invites()}: {})})}
    if(m==="GET"&&p==="/api/audit"){requirePermission(user,"audit");return auth?send(200,auth.audit()):send(404,{error:"Cuentas desactivadas."})}
    if (m === "GET" && p === "/api/status") return send(200, status(user));
    if (m === "GET" && p === "/api/companies") {requirePermission(user,"portfolio");return send(200,{items:filter(q,user).map(c=>summaryFor(c,user)),facets:facets(user)})}
    if (m === "GET" && p === "/api/priority"){requirePermission(user,"portfolio");return send(200,priority(user))}
    if (m === "GET" && p === "/api/followups"){requirePermission(user,"edit");return send(200,dueFollowups(scopeDb(user),q.get("due")||"9999-12-31"))}
    if (m === "GET" && p === "/api/partners"){requirePermission(user,"alliances");return send(200,partnerOverview(db,scoped(user)))}
    if (m === "GET" && p === "/api/cobros"){requirePermission(user,"finance");return send(200,payForecast(scopeDb(user)))}
    let mm;
    if (m === "GET" && (mm = p.match(/^\/api\/company\/([\w-]+)$/))) { requirePermission(user,"portfolio");const c=getCompany(mm[1],user);return send(200,detailFor(c,user)); }
    if (m === "GET" && p === "/api/export") { requirePermission(user,"export");const ids = q.get("ids") ? q.get("ids").split(",").map(s => resolveId(db, s)) : undefined; const list = ids ? select(db, { ids }) : filter(q,user).filter(c => !c.doNotContact);
      const json = q.get("format") === "json"; return send(200, json ? exportJson(list) : exportCsv(list), json ? "application/json" : "text/csv", { "content-disposition": `attachment; filename="oportunidades-${today()}.${json ? "json" : "csv"}"` }); }
    if (m !== "POST") return send(404, { error: "no encontrado" });
    let body = ""; for await (const ch of req) { body += ch; if (body.length > MAX_BODY) return send(413, { error: "cuerpo demasiado grande" }); }
    const b = body ? JSON.parse(body) : {};
    if(p==="/api/team/invite"||p==="/api/team/deactivate"||p==="/api/team/revoke-invite"){
      if(!auth)return send(404,{error:"Cuentas desactivadas."});requirePermission(user,"team");if(p.endsWith("/invite"))return send(201,auth.invite(user,b.role));if(p.endsWith("/deactivate"))return send(200,auth.deactivate(user,b.id));auth.revokeInvite(user,b.id);return send(200,{ok:true});
    }
    if(p==="/api/register"){
      if(!auth)return send(404,{error:"Use importar en modo local."});requirePermission(user,"register");
      const clean={};for(const k of ["nombre","sitio_web","pais","region","ciudad","industria","empleados","necesidades"]){if(typeof b[k]!=="string"&&typeof b[k]!=="number"&&b[k]!==undefined)return send(400,{error:"Campo inválido."});clean[k]=String(b[k]??"").slice(0,250)}
      clean.fuente=db.mode==="real"?"csv_manual":"sintetico";clean.nota="Registro manual desde MasterTech OS; verificar la empresa y la fuente antes del contacto.";const candidate=structuredClone(db);const r=importRows(candidate,[clean],{now:now()});
      if(r.added!==1||r.rejected.length)return send(409,{error:"No se pudo registrar: datos insuficientes o empresa duplicada."});
      const c=Object.values(candidate.companies).find(c=>!Object.hasOwn(db.companies,c.id));c.ownerId=user.id;c.registeredBy=user.id;db.companies=candidate.companies;db.events=candidate.events;persist();auth.record(user,"company.register",c.id);return send(201,summaryFor(c,user));
    }
    if(p==="/api/partners"){requirePermission(user,"alliances_admin");const r=upsertPartner(db,b,{by:user?.username||"local",now:now()});persist();if(auth)auth.record(user,"partner.update",r.id);return send(200,r)}
    if (p === "/api/discover/osm") { requirePermission(user, "import");
      if (curStore.mode !== "real") return send(400, { error: "La búsqueda de empresas reales solo está disponible con datos reales (inicie sin -Sintetico)." });
      const t = Date.now(); if (t - lastDiscover < 20000) return send(429, { error: "Espera unos segundos entre búsquedas (política de uso de OpenStreetMap)." }); lastDiscover = t;
      const found = await discoverOsm({ commune: b.commune, category: b.category, website: b.website, limit: b.limit, fetchImpl });
      const r = importRows(db, found.rows, { now: now() }); persist(); if (auth) auth.record(user, "company.discover", String(b.commune || "") + ":" + r.added);
      return send(200, { ...r, found: found.rows.length, chains: found.chains, attribution: found.attribution }); }
    if (p === "/api/import") {requirePermission(user,"import"); const text = String(b.text || ""); const ad = b.adapter || "csv"; if (!(ad in ADAPTERS)) return send(400, { error: "adaptador desconocido" });
      const rows = ad === "csv" ? parseCsv(text) : ADAPTERS[ad](text, { country: b.pais || "", map: b.map, source: b.source }); const r = importRows(db, rows, { now: now(), limit: b.limit && Number(b.limit) }); persist(); if(auth)auth.record(user,"company.import",String(r.added)); return send(200, r); }
    if (!(mm = p.match(/^\/api\/company\/([\w-]+)\/(stage|contact|opportunity|followup|followup-done|draft|audit|assign|referral|referral-status)$/))) return send(404, { error: "no encontrado" });
    requirePermission(user,"portfolio");const c=getCompany(mm[1],user),id=c.id;
    if(mm[2]==="assign"){if(!auth)return send(404,{error:"Cuentas desactivadas."});requirePermission(user,"assign");const assignee=teamOf(user).find(u=>u.id===b.ownerId&&u.active&&["coo","seller","ceo"].includes(u.role));if(b.ownerId&&!assignee)return send(400,{error:"Responsable inválido."});c.ownerId=assignee?.id||null;persist();auth.record(user,"company.assign",id);return send(200,{ok:true,company:summaryFor(c,user)})}
    if(mm[2]==="referral"||mm[2]==="referral-status"){requirePermission(user,"alliances");const by=user?.username||"local";
      const r=mm[2]==="referral"?addReferral(db,id,b,{by,now:now()}):setReferralStatus(db,id,String(b.id||""),b.status,{by,now:now()});persist();if(auth)auth.record(user,"company."+mm[2],id);return send(200,{ok:true,referral:r})}
    requirePermission(user,"edit");
    if(mm[2]==="stage"&&["ganado","perdido"].includes(b.stage))requirePermission(user,"close");
    if(mm[2]==="opportunity"&&!allowed(user,"price")&&["amount","currency","payDate"].some(k=>Object.hasOwn(b,k)))return send(403,{error:"Solo Dirección puede fijar datos financieros."});
    if(mm[2]==="draft"&&b.gemini)requirePermission(user,"ai");
    switch (mm[2]) {
      case "stage": setStage(db, id, b.stage, b.note || "", now()); break;
      case "contact": setContact(db, id, { basis: b.basis, channel: b.channel || undefined, decisorAccess: b.decisorAccess || undefined }); break;
      case "opportunity": setOpportunity(db, id, { service: b.service, amount: b.amount, currency: b.currency, decisionDate: b.decisionDate, payDate: b.payDate }); break;
      case "followup": addFollowup(db, id, b.date, b.note || ""); break;
      case "followup-done": completeFollowup(db, id, b.date); break;
      case "audit": { if (!c.domain) throw new Error("la empresa no tiene dominio"); const a = await auditSite(c.domain, { industry: c.industry, now: now(), fetchImpl, allowLocal: allowLocalAudit }); applyAudit(c, a); rescore(c, { targetCountries: ["CL", "MX"], extendedCountries: ["ES"], idealSizes: ["pequena", "mediana"], today: today() }); persist(); if(auth)auth.record(user,"company.audit",id); return send(200, { skipped: a.skipped || null, reachable: a.reachable ?? null, needs: a.needs }); }
      case "draft": { const r = b.gemini ? await draftWithGemini(c, { cfg: geminiConfig(env), db, today: today(), fetchImpl }) : templateDraft(c); if (r.ok && ["nuevo", "calificado"].includes(c.stage)) setStage(db, id, "borrador_listo", "borrador generado", now()); persist(); if(auth)auth.record(user,"company.draft",id); return send(200, r); }
    }
    persist(); if(auth)auth.record(user,"company."+mm[2],id); return send(200,{ok:true,company:summaryFor(c,user)});
  }
  const server = createServer(async (req, res) => {
    // Intranet privada: que ningún buscador la indexe (la página pública de acceso vive en mastertechg.com).
    res.setHeader("x-robots-tag", "noindex, nofollow, noarchive");
    if (req.method === "GET" && (req.url || "").split("?")[0] === "/robots.txt") { res.writeHead(200, { "content-type": "text/plain; charset=utf-8" }); return res.end("User-agent: *\nDisallow: /\n"); }
    const host = (req.headers.host || ""); const okHost = [`127.0.0.1:${port}`, `localhost:${port}`].includes(host) || (!!access && host === access.publicHost);
    if (!okHost) { res.writeHead(403); return res.end("host no permitido"); }
    // Modo portal: TODA solicitud debe venir de Cloudflare Access con JWT válido, también la página y los recursos de marca.
    if (access) { let who = null; try { who = await access.verifyRequest(req); } catch { who = null; }
      if (!who) { res.writeHead(403, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" }); return res.end("Acceso solo a través de Cloudflare Access (" + access.publicHost + ")."); } }
    const url = new URL(req.url, `http://${host}`);
    const origins = [`http://${host}`, ...(access ? [`https://${access.publicHost}`] : [])];
    if(req.method!=="GET"&&req.headers.origin&&!origins.includes(req.headers.origin)){res.writeHead(403,{"content-type":"application/json"});return res.end(JSON.stringify({error:"Origen no permitido."}))}
    if (access) { const set = res.setHeader.bind(res), wh = res.writeHead.bind(res); const secure = v => [].concat(v).map(c => /;\s*Secure/i.test(c) ? c : c + "; Secure");
      res.writeHead = (code, ...rest) => { const h = rest.find(x => x && typeof x === "object"); if (h) for (const k of Object.keys(h)) if (k.toLowerCase() === "set-cookie") h[k] = secure(h[k]); return wh(code, ...rest); };
      res.setHeader = (k, v) => set(k, String(k).toLowerCase() === "set-cookie" ? secure(v) : v); }
    if (req.method !== "GET" && req.headers["x-mi-token"] !== token) { res.writeHead(403, { "content-type": "application/json" }); return res.end(JSON.stringify({ error: "token inválido" })); }
    chain = chain.then(() => route(req, res, url)).catch(e => { if (!res.headersSent) res.writeHead(e.statusCode || (e instanceof SyntaxError ? 400 : 422), { "content-type": "application/json" }); res.end(JSON.stringify({ error: e.message })); });
  });
  const dispatch = (req, res, u) => { chain = chain.then(() => route(req, res, u)).catch(e => { if (!res.headersSent) res.writeHead(e.statusCode || (e instanceof SyntaxError ? 400 : 422), { "content-type": "application/json" }); res.end(JSON.stringify({ error: e.message })); }); return chain; };
  return { server, get db() { return db; }, token, dispatch, listen: (p = 0) => new Promise((r,reject) => { const fail=e=>reject(e);server.once("error",fail);server.listen(p,"127.0.0.1",()=>{server.removeListener("error",fail);port=server.address().port;r(port)}) }), close: () => new Promise(r => server.close(r)) };
}

