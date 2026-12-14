// Borradores comerciales breves. Solo generan TEXTO para revisión humana: no envían nada.
import { CATALOG } from "./catalog.mjs";
export const DISCLAIMER = "[BORRADOR – requiere revisión y aprobación humana antes de cualquier contacto; no enviado]";
export function canDraft(c) {
  if (c.doNotContact || c.stage === "no_contactar") return { ok: false, reason: "empresa marcada no_contactar" };
  if (!c.scoring.services.length) return { ok: false, reason: "sin necesidad observable vinculada al catálogo: no hay base para personalizar" };
  return { ok: true };
}
export function templateDraft(c) {
  const chk = canDraft(c); if (!chk.ok) return { ok: false, reason: chk.reason };
  const main = c.scoring.services[0]; const svc = CATALOG[main.service];
  const place = c.city !== "sin_dato" ? ` en ${c.city}` : "";
  const obs = main.needs.map(n => n.replace(/_/g, " ")).join(", ");
  const body = `Hola, equipo de ${c.name}. Somos MasterTech, y revisando información pública de su negocio${place} observamos: ${obs}. ` +
    `Podríamos conversar sobre ${svc.pitch}. Si le interesa, le proponemos una breve llamada de diagnóstico sin compromiso. ` +
    `Si prefiere no recibir mensajes nuestros, avíselo y lo respetaremos.`;
  const pilot = main.estado === "evaluacion" ? ` Prestación en EVALUACIÓN INDIVIDUAL (${svc.puerta}): Dirección debe evaluarla y confirmar ejecutor, capacidad y alcance antes de ofrecerla.`
    : main.estado === "habilitado" ? ` Prestación habilitada para Fénix (${svc.puerta}): sujeta a capacidad, alcance y precio confirmados por Dirección antes de comprometer.` : "";
  return { ok: true, source: "plantilla", text: body, disclaimer: DISCLAIMER + pilot, service: main.service, estado: main.estado };
}
