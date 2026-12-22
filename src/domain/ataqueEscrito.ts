// Lo que dice del ataque el texto de una acción de criatura («+5 to hit, reach 10 ft.»), para las fichas escritas a mano o de
// antes, sin datos estructurados. Aparte de monstruo.ts para que multiataque.ts lo lea sin depender del resto.

import { norm } from './texto';
import type { HabilidadCriatura } from './tipos';

export interface AtaqueEscrito {
  /** Bono de ataque: «+5». */
  ataque?: number;
  /** Alcance en pies (A2.7): cuerpo a cuerpo («reach 10 ft.») o a distancia, normal y largo («range 80/320 ft.»). */
  alcance?: { cuerpo?: number; distancia?: number; largo?: number };
}

export function ataqueEscrito(h: Pick<HabilidadCriatura, 'detalle' | 'descripcion'>): AtaqueEscrito {
  const texto = norm(`${h.detalle ?? ''}\n${h.descripcion ?? ''}`).replace(/−/g, '-');
  const r: AtaqueEscrito = {};
  // Ataque: «+5 to hit», «+5 a impactar» o un «+5» al principio del detalle
  const atq = texto.match(/([+-]\d+)\s*(?:to hit|a impactar|al ataque|para impactar)/) ?? norm(h.detalle ?? '').match(/^\s*([+-]\d+)\b(?!\s*d)/);
  if (atq) r.ataque = Number(atq[1]);
  // Alcance: «reach 10 ft.», «alcance 10 pies», «range 80/320 ft.», «distancia 80/320 pies»
  const cuerpo = texto.match(/(?:reach|alcance)\s*(\d+)\s*(?:ft|pies)/);
  const dist = texto.match(/(?:range|distancia)\s*(\d+)(?:\s*\/\s*(\d+))?\s*(?:ft|pies)/);
  if (cuerpo || dist) {
    r.alcance = {
      ...(cuerpo ? { cuerpo: Number(cuerpo[1]) } : {}),
      ...(dist ? { distancia: Number(dist[1]), ...(dist[2] ? { largo: Number(dist[2]) } : {}) } : {}),
    };
  }
  return r;
}
