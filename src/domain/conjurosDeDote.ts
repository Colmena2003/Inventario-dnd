// Lo que una dote cambia en el conjuro que da, y solo en ese: sin concentración o sin perderla al lanzarlo gratis, el Hunter's Mark
// de Greater Mark of Finding y las monstruosidades de Mark of Handling. Lo usa lanzamiento.ts.

import { actorDe } from './actor';
import type { PlanLanzamiento } from './lanzamiento';
import { nivelTotal } from './reglas';
import { norm } from './texto';
import type { Estado, HabilidadPj, Personaje } from './tipos';

const de = (h: Pick<HabilidadPj, 'origen'>, dote: string) => !!h.origen?.startsWith(`dote:${dote}`);
const tiene = (p: Pick<Personaje, 'habilidades'>, nombre: string) => !!p.habilidades?.some((h) => h.tipo === 'dote' && norm(h.nombre) === nombre);

/** [2024] Enclave Magic: Beast Sense, «when you cast it without a spell slot using this feature, it doesn't require Concentration». */
export function gratisDeDote(h: HabilidadPj, gratis: boolean | undefined): HabilidadPj {
  if (!gratis || !h.conjuro?.concentracion || !de(h, 'enclave-magic')) return h;
  const { concentracion: _c, ...conjuro } = h.conjuro;
  return { ...h, conjuro: { ...conjuro, ...(conjuro.efecto ? { efecto: { ...conjuro.efecto, concentracion: undefined } } : {}) } };
}

/** Lo que deja escrito en sus efectos el conjuro que una dote deja lanzar sin espacio. Cambia el plan recién hecho. */
export function alLanzarGratis(plan: PlanLanzamiento, h: HabilidadPj, p: Pick<Personaje, 'habilidades'>): void {
  if (!plan.gratis) return;
  // [2024] Child of the Sun: «When you cast Faerie Fire without a spell slot…, taking damage can't break your Concentration»
  if (de(h, 'child-of-the-sun')) {
    plan.efectos = plan.efectos.map((x) => (x.personajeId === plan.lanzadorId && x.efecto.concentracion ? { ...x, efecto: { ...x.efecto, firme: true as const } } : x));
  }
  // [2024] Greater Mark of Finding: «the target can't benefit from the Invisible condition for the duration»
  if (marcaMayor(p, h, true)) {
    plan.efectos = plan.efectos.map((x) => (x.personajeId !== plan.lanzadorId ? { ...x, efecto: { ...x.efecto, contra: { ...x.efecto.contra, sinInvisible: true as const } } } : x));
  }
}

/** El Hunter's Mark sin espacio de Mark of Finding, con Greater Mark of Finding. */
export const marcaMayor = (p: Pick<Personaje, 'habilidades'>, h: Partial<Pick<HabilidadPj, 'origen' | 'nombre'>>, gratis: boolean | undefined): boolean =>
  !!gratis && de(h, 'mark-of-finding') && norm(h.nombre ?? '') === "hunter's mark" && tiene(p, 'greater mark of finding');

/** [2024] Mark of Handling, desde nivel 3: Animal Friendship y Speak with Animals valen con «a Monstrosity… if the creature's Intelligence score is 3 or lower». */
export const hablaConMonstruos = (p: Personaje, conjuro: string): boolean =>
  /^(?:animal friendship|speak with animals)$/.test(norm(conjuro)) && nivelTotal(p) >= 3 && tiene(p, 'mark of handling');
export function monstruosidadTonta(e: Estado, id: string): boolean {
  const a = actorDe(e, id);
  return a?.tipo !== 'personaje' && /monstruos|monstrosity/.test(norm(a?.plantilla?.tipo ?? '')) && (a?.plantilla?.caracteristicas?.int ?? 10) <= 3;
}
