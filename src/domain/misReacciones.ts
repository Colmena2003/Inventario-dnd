// Las reacciones de un personaje, para que elija qué hace la app con cada una (preferencias.ts): las que cambian un golpe, las
// que protegen, los atajos sobre la tirada, los contraataques y el ataque de oportunidad. Salen de los mismos catálogos que
// las ofrecen, así que una reacción nueva aparece aquí sin apuntarla en otro sitio.

import { atajosPara } from './atajosTirada';
import { contraataqueDeRasgo } from './contraataque';
import { rasgosConObjetos } from './conjurosObjeto';
import { ESTILO_DM, QUIEN_DM, type Tirada } from './dados';
import { edicionPj } from './ediciones';
import { guardaDados } from './guardas';
import { proteccionDeRasgo, textoProteccion } from './proteger';
import { definicionReaccion } from './reacciones';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import { REACCIONES_VENTANA } from './ventanaRespuesta';

export interface MiReaccion {
  id: string;
  nombre: string;
  /** Qué hace, si se sabe en una línea. */
  texto?: string;
  /** Puede usarse sola: cambia un golpe que espera. Las que atacan o lanzan un conjuro siempre preguntan. */
  sola: boolean;
  habilidad?: HabilidadPj;
}

/** El personaje con todo sin gastar y sin mapa: lo que tiene, no lo que le queda ahora. */
function descansado(e: Estado, p: Personaje): Estado {
  const entero: Personaje = {
    ...p, pvActual: Math.max(1, p.pvMax), espaciosUsados: undefined, pactoUsados: undefined, reacciones: undefined,
    habilidades: p.habilidades?.map(({ usos: _, ...h }) => h),
  };
  return { ...e, encuentro: undefined, mesa: undefined, personajes: e.personajes.map((x) => (x.id === p.id ? entero : x)) };
}

export function misReacciones(e: Estado, p: Personaje): MiReaccion[] {
  const ed = edicionPj(e, p), limpio = descansado(e, p);
  const m = new Map<string, MiReaccion>();
  const mas = (x: MiReaccion) => { if (!m.has(x.id)) m.set(x.id, x); };
  for (const h of rasgosConObjetos(e, p)) {
    const def = definicionReaccion(h.nombre);
    if (def) mas({ id: def.id, nombre: def.nombre, texto: def.texto, sola: (REACCIONES_VENTANA as readonly string[]).includes(def.id), habilidad: h });
    const pr = proteccionDeRasgo(h, ed);
    if (pr) mas({ id: pr, nombre: h.nombre, texto: textoProteccion(pr, ed), sola: true, habilidad: h });
    const c = contraataqueDeRasgo(h, ed);
    if (c) mas({ id: c.id, nombre: h.nombre, texto: c.lema, sola: false, habilidad: h });
  }
  if (guardaDados(p)) mas({ id: 'bastion', nombre: 'Bastion of Law', texto: 'Gasta sus dados para restar daño. No cuesta reacción.', sola: true });
  // Los atajos contra el ataque de una criatura, a él y a otro
  const t: Tirada = { id: 'x', fecha: 0, quien: QUIEN_DM, nombre: 'DM', estilo: ESTILO_DM, dados: [{ tipo: 'd20', valor: 10 }], modificador: 5 };
  const otro = limpio.personajes.find((x) => x.id !== p.id)?.id;
  for (const contra of [p.id, ...(otro ? [otro] : [])]) {
    for (const cac of [true, false]) {
      for (const a of atajosPara(limpio, p.id, { t, de: QUIEN_DM, contra: [contra], cac })) mas({ id: a.id, nombre: a.nombre, texto: a.titulo.replace(/ ?\((?:te|le) quedan \d+\)/, ''), sola: true });
    }
  }
  mas({ id: 'oportunidad', nombre: 'Ataque de oportunidad', texto: 'Cuando un enemigo sale de tu alcance.', sola: false });
  return [...m.values()];
}
