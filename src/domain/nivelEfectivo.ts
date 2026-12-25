// [2024] Los rasgos que suben en 1 el nivel efectivo de un conjuro lanzado con un espacio: «you can increase the spell's effective
// level by 1». Se preparan en la barra y los gasta el siguiente conjuro que valga; el espacio que se paga es el de siempre.
//   · Split Enchantment: un encantamiento «that can be cast with a higher-level spell slot to target an additional creature».
//   · Empowered Transmutation: una transmutación «that doesn't make an attack roll or force a saving throw».

import { norm } from './texto';
import type { HabilidadPj, Personaje } from './tipos';

export const SUBE_NIVEL = { encantamiento: 'Split Enchantment', transmutacion: 'Empowered Transmutation' } as const;

const vale = (h: Pick<HabilidadPj, 'conjuro' | 'salvacion' | 'tiradas'>): string | null => {
  const c = h.conjuro, escuela = norm(c?.escuela ?? '');
  if (!c || c.nivel < 1 || c.equipo) return null;
  if (escuela === 'encantamiento') return (c.objetivos?.escala?.suma ?? 0) > 0 ? SUBE_NIVEL.encantamiento : null;
  return escuela === 'transmutacion' && !h.salvacion && !c.ataques && !h.tiradas?.some((t) => t.tipo === 'ataque') ? SUBE_NIVEL.transmutacion : null;
};

/** El efecto preparado que sube este conjuro, o null. `paga`: solo cuenta si sale de un espacio, y hasta el nivel 9. */
export function subeNivel(p: Pick<Personaje, 'efectos'>, h: Pick<HabilidadPj, 'conjuro' | 'salvacion' | 'tiradas'>, nivel: number, paga: boolean): { efectoId: string; nombre: string } | null {
  const nombre = paga && nivel >= 1 && nivel < 9 && !h.conjuro?.innato && !h.conjuro?.repite ? vale(h) : null;
  const ef = nombre ? p.efectos?.find((x) => x.nombre === `${nombre}: listo`) : undefined;
  return ef ? { efectoId: ef.id, nombre: nombre! } : null;
}
/** A qué nivel cuenta: el del espacio, o uno más. */
export const nivelEfectivo = (...x: Parameters<typeof subeNivel>): number => x[2] + (subeNivel(...x) ? 1 : 0);
