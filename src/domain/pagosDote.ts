// Lo que deja pagar un conjuro con una dote de 2024 en vez de con un espacio suyo: el espacio de Potent Dragonmark y el
// ritual rápido de Ritual Caster. También la Hechicería psiónica (Aberrant Mind), que no es una dote: puntos de hechicería. Se ofrecen al lanzar, junto a los espacios (conjuros.ts), y gastan el uso de la dote.
// Los conjuros que Potent Dragonmark tiene siempre preparados los pone conjurosOtorgados.ts.

import { gastarReserva, reservaParaConjuro } from './conjurosPagados';
import { nivelTotal } from './reglas';
import { norm } from './texto';
import type { HabilidadPj, Personaje } from './tipos';

export type PagoDote = 'marca' | 'ritual' | 'psionica';
type Quien = Pick<Personaje, 'habilidades' | 'clases'>;

const NOMBRE: Record<'marca' | 'ritual', RegExp> = { marca: /^potent dragonmark$/, ritual: /^ritual caster$/ };
const DE_MARCA = /^dote:(?:mark-of-|aberrant-dragonmark|potent-dragonmark)/;
const DE_PSIONICA = /^subclase:sorcerer-aberrant-(?:mind-tce|2024)$/;
const conPsionica = (p: Quien) => !!p.habilidades?.some((h) => !h.conjuro && norm(h.nombre) === 'psionic sorcery');
/** Ritual Caster también existe en 2014, sin ritual rápido. */
export const doteQuePaga = (p: Quien, pago: 'marca' | 'ritual') => p.habilidades?.find((h) => h.tipo === 'dote' && NOMBRE[pago].test(norm(h.nombre)) && !/-2014$/.test(h.compendioId ?? '') && (pago === 'marca' || /quick ritual/i.test(h.descripcion ?? '')));
const quedan = (h: HabilidadPj) => h.usos ?? h.usosMax ?? 1;

/** «The spell slot's level is half your level (round up), to a maximum of level 5.» */
export const nivelDeMarca = (p: Pick<Personaje, 'clases'>) => Math.min(5, Math.ceil(nivelTotal(p as Personaje) / 2));

/** Con qué dotes puede pagar ese conjuro ahora. `sinPreparar`: es de los que su clase prepara y no lo está. */
export function pagosDeDote(p: Quien, h: Partial<Pick<HabilidadPj, 'conjuro' | 'origen'>>, sinPreparar: boolean): { dote: PagoDote; nivel: number }[] {
  const c = h.conjuro;
  if (!c || c.innato || c.nivel <= 0) return [];
  const puede = (pago: 'marca' | 'ritual') => { const d = doteQuePaga(p, pago); return !!d && quedan(d) > 0; };
  return [
    ...(DE_MARCA.test(h.origen ?? '') && c.nivel <= nivelDeMarca(p) && puede('marca') ? [{ dote: 'marca' as const, nivel: nivelDeMarca(p) }] : []),
    // [2014 y 2024] Psionic Sorcery: «by spending a number of sorcery points equal to the spell's level»
    ...(DE_PSIONICA.test(h.origen ?? '') && conPsionica(p) && (reservaParaConjuro(p as Personaje, 'hechiceria')?.quedan ?? 0) >= c.nivel ? [{ dote: 'psionica' as const, nivel: c.nivel }] : []),
    ...(c.ritual && !sinPreparar && puede('ritual') ? [{ dote: 'ritual' as const, nivel: c.nivel }] : []),
  ];
}

/** Gasta el uso de la dote que lo paga. */
export function gastarPagoDote(p: Personaje, pago: PagoDote, nivel: number): Personaje {
  if (pago === 'psionica') return gastarReserva(p, 'hechiceria', nivel);
  const d = doteQuePaga(p, pago);
  if (!d || quedan(d) <= 0) throw new Error(pago === 'marca' ? 'Potent Dragonmark: ya has gastado su espacio' : 'Ritual Caster: ya has hecho el ritual rápido');
  return { ...p, habilidades: p.habilidades!.map((h) => (h === d ? { ...h, usosMax: h.usosMax ?? 1, usos: quedan(h) - 1, recarga: h.recarga ?? (pago === 'marca' ? 'Descanso corto' : 'Descanso largo') } : h)) };
}
