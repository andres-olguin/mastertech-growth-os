// Alianzas del ecosistema MasterTech: aliados (Gran Royal, Resonance…) y derivaciones de empresas entre MasterTech y cada aliado.
// Registro interno de MasterTech: los aliados NO acceden a estos datos. Los detalles reales (contraparte, acuerdo, reglas) se completan
// en la aplicación y quedan en la base local, no en el repositorio. Sin montos: la atribución económica se define por acuerdo escrito.

export const AGREEMENTS = Object.freeze({ por_definir: "Por definir", conversacion: "En conversación", acuerdo_verbal: "Acuerdo verbal", acuerdo_escrito: "Acuerdo escrito", pausada: "Pausada" });
export const RELATIONS = Object.freeze({ aliado: "Aliado estratégico", cliente_aliado: "Cliente y aliado", proveedor: "Proveedor", referidor: "Referidor" });
export const DIRECTIONS = Object.freeze({ a_aliado: "MasterTech deriva al aliado", desde_aliado: "El aliado deriva a MasterTech", conjunta: "Propuesta conjunta" });
export const REFERRAL_STATES = Object.freeze({ propuesta: "Propuesta", aceptada: "Aceptada", en_curso: "En curso", ganada: "Ganada", perdida: "Perdida" });

// Datos iniciales mínimos y públicos; el resto se completa y confirma en la aplicación (needsReview).
export const SEED_PARTNERS = Object.freeze([
  { id: "gran-royal", name: "Gran Royal Producciones", relation: "cliente_aliado", website: "granroyal.cl", region: "Región de Valparaíso",
    focus: "Producción de eventos y banquetería.", contributes: "", receives: "Sitio web, marketing digital y prospección B2B.", services: ["Eventos corporativos", "Banquetería", "Producción de eventos"] },
  { id: "resonance-solutions", name: "Resonance Solutions", relation: "aliado", website: "", region: "Placilla, Valparaíso",
    focus: "Desarrollo web, apps y automatización.", contributes: "", receives: "", services: ["Desarrollo web", "Apps", "Automatización"],
    rules: "Ofrecen servicios parecidos a los de MasterTech: definir por escrito cómo se reparten clientes y proyectos para no competir entre aliados." },
  { id: "resonance-reels", name: "Resonance Reels", relation: "aliado", website: "", region: "", focus: "", contributes: "", receives: "", services: [] }
]);

const str = (v, max = 400) => { if (v == null) return ""; if (typeof v !== "string" && typeof v !== "number") throw Error("Campo inválido."); return String(v).trim().slice(0, max); };
const slug = s => str(s, 80).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const pick = (v, dict, field) => { if (!Object.hasOwn(dict, v)) throw Error(field + " inválido."); return v; };

export function ensurePartners(db) {
  if (!db.partners || typeof db.partners !== "object") {
    db.partners = Object.fromEntries(SEED_PARTNERS.map(p => [p.id, { contact: "", rules: "", agreement: "por_definir", active: true, ...structuredClone(p), needsReview: true, updatedAt: null, updatedBy: null }]));
  }
  return db.partners;
}

export function upsertPartner(db, input, { by = null, now = new Date() } = {}) {
  ensurePartners(db);
  const id = input.id ? slug(input.id) : slug(input.name);
  if (!id) throw Error("El aliado necesita un nombre.");
  const prev = db.partners[id];
  if (!prev && Object.keys(db.partners).length >= 50) throw Error("Máximo 50 aliados.");
  const name = str(input.name ?? prev?.name, 120); if (!name) throw Error("El aliado necesita un nombre.");
  const services = Array.isArray(input.services) ? input.services : String(input.services ?? (prev?.services || []).join(", ")).split(",");
  const p = { ...(prev || {}), id, name,
    relation: pick(input.relation ?? prev?.relation ?? "aliado", RELATIONS, "Tipo de relación"),
    agreement: pick(input.agreement ?? prev?.agreement ?? "por_definir", AGREEMENTS, "Estado del acuerdo"),
    website: str(input.website ?? prev?.website, 120).replace(/^https?:\/\//, "").replace(/\/.*$/, ""),
    region: str(input.region ?? prev?.region, 120), focus: str(input.focus ?? prev?.focus), contributes: str(input.contributes ?? prev?.contributes),
    receives: str(input.receives ?? prev?.receives), rules: str(input.rules ?? prev?.rules, 800), contact: str(input.contact ?? prev?.contact, 120),
    services: services.map(s => str(s, 60)).filter(Boolean).slice(0, 15), active: input.active === undefined ? prev?.active ?? true : !!input.active,
    needsReview: false, updatedAt: now.toISOString(), updatedBy: by };
  db.partners[id] = p; return p;
}

export function addReferral(db, companyId, input, { by = null, now = new Date() } = {}) {
  ensurePartners(db);
  const c = db.companies[companyId]; if (!c) throw Error("Empresa no encontrada.");
  const partner = db.partners[input.partnerId]; if (!partner || !partner.active) throw Error("Aliado inválido o inactivo.");
  const r = { id: "ref-" + now.getTime().toString(36) + "-" + Math.random().toString(36).slice(2, 6), partnerId: partner.id,
    direction: pick(input.direction ?? "a_aliado", DIRECTIONS, "Dirección"), status: "propuesta", need: str(input.need, 200), note: str(input.note, 400),
    at: now.toISOString(), by, history: [{ status: "propuesta", at: now.toISOString(), by }] };
  if (!r.need) throw Error("Indica qué necesidad o servicio se deriva.");
  c.referrals = [...(c.referrals || []), r]; return r;
}

export function setReferralStatus(db, companyId, referralId, status, { by = null, now = new Date() } = {}) {
  const c = db.companies[companyId]; const r = c?.referrals?.find(x => x.id === referralId); if (!r) throw Error("Derivación no encontrada.");
  r.status = pick(status, REFERRAL_STATES, "Estado"); r.history = [...(r.history || []), { status: r.status, at: now.toISOString(), by }]; return r;
}

export function partnerOverview(db, companies) {
  ensurePartners(db);
  const refs = companies.flatMap(c => (c.referrals || []).map(r => ({ ...r, companyId: c.id, companyName: c.name })));
  const partners = Object.values(db.partners).map(p => { const mine = refs.filter(r => r.partnerId === p.id);
    return { ...p, stats: { total: mine.length, activas: mine.filter(r => !["ganada", "perdida"].includes(r.status)).length, ganadas: mine.filter(r => r.status === "ganada").length,
      haciaAliado: mine.filter(r => r.direction === "a_aliado").length, desdeAliado: mine.filter(r => r.direction === "desde_aliado").length } }; });
  return { partners, referrals: refs.sort((a, b) => b.at.localeCompare(a.at)), agreements: AGREEMENTS, relations: RELATIONS, directions: DIRECTIONS, states: REFERRAL_STATES };
}
