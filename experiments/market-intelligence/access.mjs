// Verificación de Cloudflare Access para publicar el portal en un subdominio (p. ej. portal.mastertechg.com) mediante Cloudflare Tunnel.
// Cada solicitud debe traer el JWT que Cloudflare Access firma (cabecera Cf-Access-Jwt-Assertion). Se valida firma RS256 contra las
// llaves públicas del equipo, audiencia (AUD de la aplicación), emisor y vencimiento. Sin JWT válido, el servidor responde 403:
// así, un error de configuración en Cloudflare no deja el portal abierto. Sin dependencias.
import { createPublicKey, verify } from "node:crypto";

const b64url = s => Buffer.from(String(s).replace(/-/g, "+").replace(/_/g, "/"), "base64");
export const TEAM_DOMAIN = /^[a-z0-9][a-z0-9-]{0,62}\.cloudflareaccess\.com$/;
export const PUBLIC_HOST = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

export function createAccessVerifier({ teamDomain, aud, fetchImpl = globalThis.fetch, now = () => Date.now(), ttlMs = 3600e3 }) {
  teamDomain = String(teamDomain || "").toLowerCase();
  if (!teamDomain.includes(".")) teamDomain += ".cloudflareaccess.com";
  if (!TEAM_DOMAIN.test(teamDomain)) throw Error("Equipo de Cloudflare Access inválido (ej.: mastertech o mastertech.cloudflareaccess.com).");
  if (!/^[a-f0-9]{32,128}$/i.test(String(aud || ""))) throw Error("AUD de Cloudflare Access inválido: copie el 'Application Audience (AUD) Tag' de la aplicación.");
  let keys = null, fetchedAt = 0;
  const load = async force => {
    if (!force && keys && now() - fetchedAt < ttlMs) return keys;
    const r = await fetchImpl(`https://${teamDomain}/cdn-cgi/access/certs`);
    if (!r.ok) throw Error("No se pudieron obtener las llaves públicas de Cloudflare Access.");
    const j = await r.json();
    keys = new Map((j.keys || []).filter(k => k.kty === "RSA" && k.kid).map(k => [k.kid, createPublicKey({ key: { kty: k.kty, n: k.n, e: k.e }, format: "jwk" })]));
    fetchedAt = now(); return keys;
  };
  const check = async token => {
    const parts = String(token || "").split(".");
    if (parts.length !== 3) return null;
    let header, payload;
    try { header = JSON.parse(b64url(parts[0])); payload = JSON.parse(b64url(parts[1])); } catch { return null; }
    if (header.alg !== "RS256" || !header.kid) return null;
    let key = (await load(false)).get(header.kid);
    if (!key) key = (await load(true)).get(header.kid); // rotación de llaves
    if (!key || !verify("RSA-SHA256", Buffer.from(parts[0] + "." + parts[1]), key, b64url(parts[2]))) return null;
    const t = now() / 1000;
    if (![].concat(payload.aud).includes(aud) || payload.iss !== `https://${teamDomain}`) return null;
    if (!(Number(payload.exp) > t) || (payload.nbf && Number(payload.nbf) > t + 60)) return null;
    return { email: String(payload.email || "").toLowerCase() };
  };
  return { teamDomain, aud, check, verifyRequest: req => check(req.headers["cf-access-jwt-assertion"]) };
}
