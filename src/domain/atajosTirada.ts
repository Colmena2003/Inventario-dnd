// P3, primera tanda (docs/hoja-de-ruta/ANALISIS-AUTOMATIZACIONES.md): los rasgos que salen cada sesión, hechos con las
// piezas de P2 (ajustesTirada.ts). La app enseña su botón solo cuando se puede usar en esa tirada y gasta lo suyo en la
// misma acción; quien juega decide si lo usa (automatizar los números, no las decisiones):
//   · Inspiración bárdica: en una tirada tuya con d20, si llevas la marca del bardo (rasgosAuto.ts). Suma su dado y la
//     marca se va.
//   · Palabras cortantes (Cutting Words): en la tirada de otro (una criatura, sobre todo). Resta tu dado de inspiración
//     y gasta un uso de Inspiración bárdica.
//   · Suerte (Lucky, la dote): en una tirada tuya con d20, o en el ataque de una criatura contra ti que aún espera (P1).
//     2014: otro d20 y te quedas el mejor para ti (el peor para quien te ataca). 2024: ventaja para ti, desventaja para
//     quien te ataca. Gasta un punto de suerte.

import { normalizar } from './actor';
import { indiceD20, type AjusteTirada } from './ajustesTirada';
import type { Seleccion, Tirada } from './dados';
import { edicionPj } from './ediciones';
import { hoja } from './hoja';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import { quitarEfecto } from './uso';

export type IdAtajo = 'inspiracion' | 'cortantes' | 'suerte';

/** Lo que gasta: la marca (un efecto) o un uso de un rasgo. */
export type GastoAtajo = { tipo: 'efecto'; efectoId: string } | { tipo: 'usos'; habilidadId: string; max: number };

export interface Atajo {
  id: IdAtajo;
  nombre: string;
  /** Lo que sale en el botón: «Inspiración bárdica +1d8». */
  etiqueta: string;
  titulo: string;
  /** Los dados que hay que tirar (en la mesa) antes de ajustar. */
  seleccion: Seleccion;
  /** El ajuste con lo que salió en esos dados. */
  ajuste: (n: number) => AjusteTirada;
  gasto: GastoAtajo;
}

/** De quién es la tirada y, si es el ataque de una criatura que espera, contra quién va. */
export interface ContextoTirada {
  t: Tirada;
  /** Quién la ha tirado (id de personaje o «dm»). */
  de: string;
  /** El ataque de una criatura que espera reacciones: los que reciben ese ataque. */
  contra?: string[];
}

const BARDO = /^(bardo|bard)$/;
const nivelBardo = (p: Personaje) => p.clases.reduce((n, c) => (BARDO.test(normalizar(c.clase)) ? n + c.nivel : n), 0);
/** El dado de inspiración del bardo: d6, d8 a nivel 5, d10 a 10, d12 a 15. */
export const dadoBardo = (nivel: number) => (nivel >= 15 ? 12 : nivel >= 10 ? 10 : nivel >= 5 ? 8 : 6);
const esInspiracion = (nombre: string) => /^(inspiracion bardica|bardic inspiration)/.test(normalizar(nombre));
const esCortantes = (h: HabilidadPj) => /^(cutting words|palabras cortantes|palabras hirientes)$/.test(normalizar(h.nombre));
/** La dote, no el rasgo del mediano (que no gasta nada): tiene usos o es una dote. */
const esSuerte = (h: HabilidadPj) => /^(lucky|suerte|afortunado)$/.test(normalizar(h.nombre)) && (h.tipo === 'dote' || h.usosMax !== undefined);
const quedan = (h: HabilidadPj, max: number) => h.usos ?? h.usosMax ?? max;

/** Los atajos que este personaje puede usar ahora en esa tirada. */
export function atajosPara(e: Estado, personajeId: string, c: ContextoTirada): Atajo[] {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p || p.pvActual <= 0) return [];
  const mia = c.de === p.id;
  const contraMi = !!c.contra?.includes(p.id);
  const d20 = indiceD20(c.t) >= 0;
  const r: Atajo[] = [];
  const ed = edicionPj(e, p);

  // Inspiración bárdica que lleva encima: en una tirada suya con d20
  const insp = (p.efectos ?? []).find((x) => esInspiracion(x.nombre));
  if (insp && mia && d20) {
    const caras = Number(insp.modificadores.map((m) => ('texto' in m ? m.texto ?? '' : '')).join(' ').match(/1d(\d+)/)?.[1] ?? 6);
    r.push({
      id: 'inspiracion', nombre: 'Inspiración bárdica', etiqueta: `Inspiración +1d${caras}`, titulo: `Gasta tu inspiración bárdica: suma 1d${caras}`,
      seleccion: { [`d${caras}`]: 1 } as Seleccion, ajuste: (n) => ({ tipo: 'sumar', n, dados: `1d${caras}` }), gasto: { tipo: 'efecto', efectoId: insp.id },
    });
  }

  // Palabras cortantes: en la tirada de otro, con usos de Inspiración bárdica
  const bardica = (p.habilidades ?? []).find((h) => esInspiracion(h.nombre));
  const nb = nivelBardo(p);
  if (!mia && bardica && nb && (p.habilidades ?? []).some(esCortantes)) {
    const max = Math.max(1, hoja(e, p).mod.car);
    const q = quedan(bardica, max);
    if (q > 0) {
      const caras = dadoBardo(nb);
      r.push({
        id: 'cortantes', nombre: 'Palabras cortantes', etiqueta: `Palabras cortantes −1d${caras}`, titulo: `Gasta una Inspiración bárdica (te quedan ${q}): resta 1d${caras}`,
        seleccion: { [`d${caras}`]: 1 } as Seleccion, ajuste: (n) => ({ tipo: 'sumar', n: -n, dados: `1d${caras}` }), gasto: { tipo: 'usos', habilidadId: bardica.id, max },
      });
    }
  }

  // Suerte: en una tirada suya con d20, o en el ataque contra ella que aún espera
  const suerte = (p.habilidades ?? []).find(esSuerte);
  if (suerte && d20 && (mia || contraMi)) {
    const max = ed === '2024' ? hoja(e, p).competencia.total : 3;
    const q = quedan(suerte, max);
    if (q > 0) {
      const ajuste = (n: number): AjusteTirada => (ed === '2024'
        ? { tipo: 'modo', modo: mia ? 'ventaja' : 'desventaja', valor: n }
        : { tipo: 'repetir', valor: n, quedar: mia ? 'mayor' : 'menor' });
      // Con ventaja ya puesta (o desventaja contra quien ataca), en 2024 no añade nada
      const yaTiene = ed === '2024' && c.t.modo === (mia ? 'ventaja' : 'desventaja');
      if (!yaTiene) {
        r.push({
          id: 'suerte', nombre: 'Suerte', etiqueta: `Suerte (${q})`,
          titulo: `Gasta un punto de suerte (te quedan ${q}): ${ed === '2024' ? (mia ? 'ventaja' : 'desventaja a quien te ataca') : (mia ? 'otro d20, te quedas el mejor' : 'otro d20, se queda el peor')}`,
          seleccion: { d20: 1 }, ajuste, gasto: { tipo: 'usos', habilidadId: suerte.id, max },
        });
      }
    }
  }
  return r;
}

/** Gasta lo del atajo. Falla si ya no está (la marca se usó, no quedan usos). */
export function gastarAtajo(e: Estado, personajeId: string, g: GastoAtajo): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p) throw new Error('Ese personaje ya no está');
  if (g.tipo === 'efecto') {
    if (!(p.efectos ?? []).some((x) => x.id === g.efectoId)) throw new Error('Esa inspiración ya se ha usado');
    return quitarEfecto(e, personajeId, g.efectoId);
  }
  const h = (p.habilidades ?? []).find((x) => x.id === g.habilidadId);
  if (!h) throw new Error('Ese rasgo ya no está');
  const q = quedan(h, g.max);
  if (q <= 0) throw new Error(`No te quedan usos de ${h.nombre}`);
  return {
    ...e,
    personajes: e.personajes.map((x) => (x.id !== personajeId ? x
      : { ...x, habilidades: (x.habilidades ?? []).map((y) => (y.id === h.id ? { ...y, usosMax: y.usosMax ?? g.max, usos: q - 1 } : y)) })),
  };
}
