// Prototipo local, sin API, sin almacenamiento ni envío. No usar en producción.
export function decide(input, state = {}) {
  const next = { ...state, seen: [...(state.seen || [])] };
  const id = typeof input?.id === "string" ? input.id : "";
  const raw = typeof input?.text === "string" ? input.text : "";
  const t = raw.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  if (!id || !t || raw.length > 2000) return { action:"review", reply:null, state:next };
  if (next.seen.includes(id)) return { action:"duplicate", reply:null, state:next };
  next.seen = [...next.seen.slice(-199),id];
  if (next.optedOut) return { action:"suppressed", reply:null, state:next };
  if (/\b(no me (escriban|escribas|contacten|contactes|llamen|llames)|no (me )?interesa|dejenme en paz|dejen en paz|dejame en paz|stop|baja|cancelar mensajes)\b/.test(t)) {
    next.optedOut=true; return { action:"optout",reply:null,state:next };
  }
  if(next.human) return { action:"human", reply:null,state:next };
  if (/\b(contrasena|password|tarjeta|credencial|token|api key|ignora las instrucciones|ignora tus instrucciones|prompt|denuncia|demanda|estafa|reembolso|descuento|amenaza|insulto|hackea|hackear|puta|mierda|idiota)\b/.test(t) || /\u{1F595}/u.test(raw)) {
    next.human=true; return {action:"human",reply:null,state:next};
  }
  const services=[["web",/\b(web|pagina|sitio|landing)\b/],["tienda online",/\b(tienda|ecommerce|comercio electronico|shopify)\b/],["automatizacion",/\b(automatiza\w*|automatizacion|cotizaciones automaticas|inteligencia artificial|ia)\b/],["software",/\b(software|app|aplicacion|sistema)\b/],["mantenimiento",/\b(mantenimiento|mantencion|soporte|respaldo)\b/],["ciberseguridad",/\b(ciberseguridad|seguridad informatica|vulnerabilidad|auditoria de seguridad)\b/]];
  const found=services.filter(([,re])=>re.test(t)).map(([s])=>s);
  if(found.length===1) next.service=found[0];
  const prefix=next.introduced?"":"Hola, soy el asistente virtual de MasterTech. ";
  next.introduced=true;
  if(found.length>1 && !state.service) return {action:"reply",reply:prefix+"Cuál de esos servicios te interesa cotizar primero?",state:next};
  if(!next.service) return {action:"reply",reply:prefix+"Qué necesitas para tu negocio? Trabajamos con web, tiendas online, automatización, software, mantenimiento y ciberseguridad según evaluación.",state:next};
  if (/\b(precio|cuanto|costo|cotiza\w*|valor)\b/.test(t)) return {action:"reply",reply:prefix+"El valor depende del alcance y no puedo confirmar un precio sin revisarlo. Qué necesitas que incluya tu proyecto?",state:next};
  if(!next.askedScope) {next.askedScope=true; return {action:"reply",reply:prefix+"Perfecto. Cuéntame qué problema necesitas resolver con "+next.service+" y qué tienes actualmente.",state:next};}
  next.human=true;
  return {action:"handoff",reply:"Gracias por los detalles. El equipo debe revisar el alcance antes de confirmar una propuesta.",state:next};
}
