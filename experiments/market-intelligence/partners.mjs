// Alianzas del ecosistema MasterTech: aliados (Gran Royal, Resonance…) y derivaciones de empresas entre MasterTech y cada aliado.
// Registro interno de MasterTech: los aliados NO acceden a estos datos. Los detalles reales (contraparte, acuerdo, reglas) se completan
// en la aplicación y quedan en la base local, no en el repositorio. Sin montos: la atribución económica se define por acuerdo escrito.

export const AGREEMENTS = Object.freeze({ por_definir: "Por definir", conversacion: "En conversación", acuerdo_verbal: "Acuerdo verbal", acuerdo_escrito: "Acuerdo escrito", pausada: "Pausada" });
export const RELATIONS = Object.freeze({ aliado: "Aliado estratégico", cliente_aliado: "Cliente y aliado", proveedor: "Proveedor", referidor: "Referidor" });
export const DIRECTIONS = Object.freeze({ a_aliado: "MasterTech deriva al aliado", desde_aliado: "El aliado deriva a MasterTech", conjunta: "Propuesta conjunta" });
export const REFERRAL_STATES = Object.freeze({ propuesta: "Propuesta", aceptada: "Aceptada", en_curso: "En curso", ganada: "Ganada", perdida: "Perdida" });

// Identidad visual de cada aliado (logo y colores tomados de sus perfiles públicos). Solo presentación.
export const BRANDS = Object.freeze({
  "gran-royal": { logo: "/brand/partner-gran-royal.png", bg: "#0a0806", surface: "#16120c", primary: "#c8a05d", accent: "#f2d078", text: "#f3ebdd", font: "serif" },
  "resonance-solutions": { logo: "/brand/partner-resonance-solutions.png", bg: "#111214", surface: "#1b1c20", primary: "#c62b32", accent: "#e55869", text: "#f4f4f5", font: "sans" },
  "resonance-reels": { logo: "/brand/partner-resonance-reels.png", bg: "#111214", surface: "#1b1c20", primary: "#c93236", accent: "#e5484d", text: "#f4f4f5", font: "sans" }
});

// Perfil público investigado (fuentes abiertas, con fecha). Es información de referencia, no acuerdos.
export const PROFILES = Object.freeze({
  "gran-royal": { reviewed: "2026-12-16",
    tagline: "Producción integral de eventos · Región de Valparaíso",
    summary: "Productora de eventos con producción integral, banquetería de autor, montaje y coordinación en terreno. Se presenta como una oferta de alta gama, con discreción, cercanía y coordinación anticipada.",
    offer: [["Eventos empresariales", "Brunch corporativo desde 10 personas, coffee break, seminarios, congresos y fiestas de fin de año (con solicitud formal de propuesta)."],
            ["Eventos familiares", "Matrimonios, graduaciones, cumpleaños y bautizos (cotización por WhatsApp)."],
            ["Servicios", "Gastronomía y banquetería (coctelería, coffee break, tablas gourmet), montaje y ambientación, coordinación en terreno."]],
    coverage: "Región de Valparaíso, sujeto a factibilidad: Viña del Mar, Valparaíso, Concón, Quilpué, Villa Alemana, Limache, Olmué, Quillota y Los Andes. No anunciar otras regiones.",
    presence: [["Sitio", "granroyal.cl", "https://granroyal.cl"], ["Instagram", "@granroyalproducciones · 256 seguidores", "https://www.instagram.com/granroyalproducciones"]],
    facts: ["En Instagram destaca «Más de 10 años de experiencia y compromiso».", "El sitio tiene secciones de galería, salones de eventos, opiniones de clientes y «Únete al Staff»."],
    ideas: ["Derivar a Gran Royal las empresas de la cartera que organizan fin de año, seminarios o coffee break.", "Ofrecer a sus clientes corporativos piezas digitales de MasterTech (landing del evento, inscripción, fotos y reels).", "Medir en Growth OS cuántas derivaciones llegan y se ganan en ambas direcciones."],
    sources: [["granroyal.cl", "https://granroyal.cl"], ["Instagram @granroyalproducciones (captura del 16-12-2026)", "https://www.instagram.com/granroyalproducciones"]] },
  "resonance-solutions": { reviewed: "2026-12-16",
    tagline: "Webs y apps · Placilla, Valparaíso",
    summary: "Desarrollo de páginas web, tiendas online y apps para negocios que quieren vender más, más automatización y soporte informático.",
    offer: [["Desarrollo", "Páginas web, tiendas online y apps."], ["Operación", "Automatización y soporte informático."]],
    coverage: "Placilla, Valparaíso (según su perfil).",
    presence: [["Instagram", "@resonancesolutions.cl · 24 seguidores", "https://www.instagram.com/resonancesolutions.cl"]],
    facts: ["Destacados del perfil: Servicios, Contacto, Cómo trabaja, Pagos y Proyectos.", "Usa la misma línea de WhatsApp que Resonance Reels: todo indica que es el mismo equipo.", "No se encontró sitio web propio ni resultados en buscadores (16-12-2026)."],
    ideas: ["Sus servicios centrales coinciden con MasterTech Technology: acordar por escrito cómo se reparten clientes antes de derivar.", "Posible socio de capacidad: subcontratar desarrollo en peaks de demanda, con calidad y plazos acordados.", "Coordinar con Resonance Reels como una sola conversación, ya que comparten equipo."],
    sources: [["Instagram @resonancesolutions.cl (captura del 16-12-2026)", "https://www.instagram.com/resonancesolutions.cl"]] },
  "resonance-reels": { reviewed: "2026-12-16",
    tagline: "Productora de reels para negocios locales · Placilla · Valparaíso · Viña",
    summary: "Reels para locales con la marca del cliente: la idea, el montaje, la música y los textos. Planes mensuales; en los planes Vitrina y Total pueden además gestionar el Instagram del cliente.",
    offer: [["Producción", "Reels y piezas gráficas con la marca del negocio."], ["Gestión de redes", "Publicación en Instagram por el cliente (adicional en Vitrina y Total)."]],
    plans: [["Doble", "Hasta 2 reels al mes · solo videos", "$59.990 CLP"], ["Vitrina", "Hasta 5 reels al mes", "$99.990 CLP"], ["Total", "Hasta 10 reels al mes · recomendado", "$169.990 CLP"], ["Gestión de redes", "Adicional en Vitrina y Total", "+ $149.990 CLP"]],
    plansNote: "Precios publicados por mes, IVA incluido (16-12-2026).",
    coverage: "Placilla, Valparaíso y Viña del Mar (según su perfil).",
    presence: [["Instagram", "@resonancereels · 11 seguidores", "https://www.instagram.com/resonancereels"]],
    facts: ["Destacados del perfil: Portafolio, Cómo funciona, Planes y Contacto.", "Su portafolio muestra piezas para «Don Filo» (barbería), «Fogón» y «Bruma» (café); no se pudo verificar si son clientes reales o ejemplos.", "Usa la misma línea de WhatsApp que Resonance Solutions."],
    ideas: ["Complemento natural de una web de MasterTech: el cliente que estrena sitio necesita contenido para redes.", "Se cruza con las divisiones Media, Creative y Marketing de MasterTech: definir quién ofrece reels y gestión de redes a cada cliente.", "Sus precios públicos sirven de referencia para no competir por precio entre aliados."],
    sources: [["Instagram @resonancereels (captura del 16-12-2026)", "https://www.instagram.com/resonancereels"]] }
});

// Datos iniciales editables; se refrescan mientras nadie los haya editado en la aplicación.
export const SEED_PARTNERS = Object.freeze([
  { id: "gran-royal", name: "Gran Royal Producciones", relation: "cliente_aliado", website: "granroyal.cl", region: "Región de Valparaíso",
    focus: "Producción integral de eventos: banquetería de autor, montaje y coordinación en terreno.", contributes: "",
    receives: "Sitio web granroyal.cl, marketing digital, campañas en Meta y prospección B2B.",
    services: ["Eventos corporativos", "Coffee break", "Banquetería y coctelería", "Matrimonios", "Graduaciones", "Montaje y ambientación"] },
  { id: "resonance-solutions", name: "Resonance Solutions", relation: "aliado", website: "", region: "Placilla, Valparaíso",
    focus: "Páginas web, tiendas online, apps, automatización y soporte informático.", contributes: "", receives: "",
    services: ["Páginas web", "Tiendas online", "Apps", "Automatización", "Soporte informático"],
    rules: "Ofrecen servicios parecidos a los de MasterTech: definir por escrito cómo se reparten clientes y proyectos para no competir entre aliados." },
  { id: "resonance-reels", name: "Resonance Reels", relation: "aliado", website: "", region: "Placilla · Valparaíso · Viña",
    focus: "Productora de reels para negocios locales, con planes mensuales y gestión de Instagram opcional.", contributes: "", receives: "",
    services: ["Reels para negocios", "Imágenes con marca", "Gestión de Instagram"] }
]);

const str = (v, max = 400) => { if (v == null) return ""; if (typeof v !== "string" && typeof v !== "number") throw Error("Campo inválido."); return String(v).trim().slice(0, max); };
const slug = s => str(s, 80).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const pick = (v, dict, field) => { if (!Object.hasOwn(dict, v)) throw Error(field + " inválido."); return v; };

export function ensurePartners(db) {
  // Gran Royal, Resonance Solutions y Resonance Reels son aliados reales indicados por Dirección: se crean una vez
  // (también en la base real) con el acuerdo «Por definir» y la ficha «Por confirmar». Nada de lo que Dirección
  // edite se sobrescribe; solo se refrescan las fichas iniciales que nadie ha tocado.
  if (!db.partners || typeof db.partners !== "object" || Array.isArray(db.partners)) db.partners = {};
  if (!db.partnersSeeded) {
    for (const seed of SEED_PARTNERS) if (!db.partners[seed.id]) db.partners[seed.id] = { contact: "", rules: "", agreement: "por_definir", active: true, ...structuredClone(seed), needsReview: true, updatedAt: null, updatedBy: null };
    db.partnersSeeded = true;
  }
  for (const seed of SEED_PARTNERS) { const cur = db.partners[seed.id]; if (cur && cur.needsReview && !cur.updatedBy) Object.assign(cur, structuredClone(seed)); }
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
  if (db.mode === "real" && partner.needsReview && !partner.updatedBy) throw Error("Confirme la ficha del aliado antes de registrar una derivación real.");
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
    return { ...p, brand: BRANDS[p.id] || null, profile: PROFILES[p.id] || null, stats: { total: mine.length, activas: mine.filter(r => !["ganada", "perdida"].includes(r.status)).length, ganadas: mine.filter(r => r.status === "ganada").length,
      haciaAliado: mine.filter(r => r.direction === "a_aliado").length, desdeAliado: mine.filter(r => r.direction === "desde_aliado").length } }; });
  return { partners, referrals: refs.sort((a, b) => b.at.localeCompare(a.at)), agreements: AGREEMENTS, relations: RELATIONS, directions: DIRECTIONS, states: REFERRAL_STATES };
}
