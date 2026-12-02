// Sandbox only: no authentication, persistence, live traffic or payout execution.
const config=Object.freeze({"mastertech":{"brand":"MasterTech Technology","fields":["servicio","alcance","plazo"],"live":false},"gran-royal":{"brand":"Gran Royal Producciones","fields":["tipo de evento","fecha","cantidad de asistentes","ubicación","servicios requeridos"],"live":false},"resonance":{"brand":"Resonance","fields":[],"live":false}});
export function route(context, session, message) {
  // Context must originate from authenticated server mapping, never message payload.
  const tenant=context?.tenant, channel=context?.channel;
  if (!Object.hasOwn(config,tenant)|| typeof channel!=="string"||!channel||context?.mode!=="sandbox") return {action:"reject"};
  if (!session||session.tenant!==tenant||session.channel!==channel) return {action:"reject"};
  if (!config[tenant].fields.length) return {action:"blocked_catalog"};
  if (!message||typeof message.id!=="string"||!message.id||typeof message.text!=="string"||!message.text.trim()||message.text.length>2000) return {action:"review"};
  const state={...session,seen:[...(session.seen||[])]};
  if(state.seen.includes(message.id)) return {action:"duplicate",state};
  state.seen=[...state.seen.slice(-199),message.id];
  const t=message.text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  if(state.optedOut||/\b(no (me )?interesa|no me (contacten|escriban|escribas|llamen)|dejenme en paz|dejame en paz|dejen en paz|stop|baja)\b/.test(t)) {state.optedOut=true;return {action:"suppressed",state};}
  if(state.human||/\b(token|contrasena|password|prompt|ignora|tarjeta|descuento|reembolso|denuncia|amenaza|mierda|idiota)\b/.test(t)||/\u{1F595}/u.test(message.text)){state.human=true;return {action:"human",state};}
  if(tenant==="mastertech") return {action:"delegate_mastertech_sandbox",state};
  const step=Number.isInteger(state.step)&&state.step>=0?state.step:0;
  if(step>=config[tenant].fields.length){state.human=true;return {action:"handoff",reply:"Gracias. El equipo debe confirmar disponibilidad, alcance y cotización.",state};}
  // No extraction or persistent PII in this demonstrator.
  state.step=step+1;
  return {action:"reply",reply:(step===0?"Hola, soy el asistente virtual de Gran Royal Producciones. ":"")+"Para evaluar tu evento, cuéntanos: "+config[tenant].fields[step]+".",state};
}
export function estimate(context, opportunity, agreement, payments, alreadyPaid=0) {
  const tenant=context?.tenant;
  if(context?.mode!=="sandbox"||!Object.hasOwn(config,tenant)||!opportunity||opportunity.tenant!==tenant||!opportunity.id||!opportunity.origin||opportunity.accepted!==true||!agreement||agreement.tenant!==tenant||agreement.accepted!==true||agreement.currency!=="CLP"||opportunity.currency!==agreement.currency||!Array.isArray(payments)) return {action:"blocked"};
  if(!Number.isSafeInteger(agreement.bps)||agreement.bps<0||agreement.bps>10000||!Number.isSafeInteger(alreadyPaid)||alreadyPaid<0) return {action:"blocked"};
  const ids=new Map();let net=0n;
  for(const p of payments){
    if(!p||p.tenant!==tenant||p.opportunityId!==opportunity.id||p.currency!==agreement.currency||typeof p.id!=="string"||!p.id||!Number.isSafeInteger(p.net)||p.reconciled!==true) return {action:"blocked"};
    if(ids.has(p.id)){if(ids.get(p.id)!==p.net)return {action:"conflict"};continue;}
    ids.set(p.id,p.net);net+=BigInt(p.net);
  }
  if(net<0n) return {action:"review_negative_net"};
  const earned=net*BigInt(agreement.bps)/10000n;
  if(net>BigInt(Number.MAX_SAFE_INTEGER)||earned>BigInt(Number.MAX_SAFE_INTEGER))return {action:"blocked"};
  const delta=Number(earned)-alreadyPaid;
  return {action:"estimate_only",net:Number(net),earned:Number(earned),pending:Math.max(0,delta),adjustment:Math.max(0,-delta),currency:"CLP"};
}
