// Las reacciones de un personaje, para que elija qué hace la app con cada una (preferencias.ts): las que cambian un golpe, las
// que protegen, los atajos sobre la tirada, los contraataques y el ataque de oportunidad. Salen de los mismos catálogos que
// las ofrecen, así que una reacción nueva aparece aquí sin apuntarla en otro sitio.

import { daAdicional } from './accionesComunes';
import { atajosPara, SALE_EN_LA_TIRADA, tieneAtajo } from './atajosTirada';
import { contraataqueDeRasgo } from './contraataque';
import { rasgosConObjetos } from './conjurosObjeto';
import { ESTILO_DM, QUIEN_DM, type Tirada } from './dados';
import { edicionPj } from './ediciones';
import { guardaDados } from './guardas';
import { proteccionDeRasgo, textoProteccion } from './proteger';
import type { RecetaRasgo } from './rasgosAuto';
import { definicionReaccion } from './reacciones';
import { cambiaTirada } from './respuestasRasgo';
import { norm } from './texto';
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

/**
 * Lo que se dice de un rasgo en su ficha y en la barra: su receta o, si su botón solo dejaría el texto porque la app lo ofrece
 * cuando toca (Uncanny Dodge al recibir un golpe, Indomitable al fallar una salvación), qué hace y que sale solo.
 */
export function lemaDeRasgo(e: Estado, p: Personaje, h: HabilidadPj, r: RecetaRasgo): string {
  if (!r.soloTexto) return r.lema;
  const ed = edicionPj(e, p), n = norm(h.nombre), pr = proteccionDeRasgo(h, ed);
  const que = definicionReaccion(h.nombre)?.texto ?? (pr ? textoProteccion(pr, ed) : contraataqueDeRasgo(h, ed)?.lema);
  if (que) return `${que.replace(/\.$/, '')}. Se te ofrece solo cuando pasa`;
  if (daAdicional(h)) return 'Va en los botones de las acciones comunes, con tu acción adicional';
  if (tieneAtajo(h) || SALE_EN_LA_TIRADA.test(n) || cambiaTirada(p, h, ed)) return 'Se te ofrece en la tarjeta de la tirada que puede cambiar';
  if (n === 'master duelist') return 'Se te ofrece al fallar el ataque';
  if (/^(?:undying sentinel|ancient might)$/.test(n)) return 'Salta solo al caer a 0 PV';
  if (/^(?:persistent rage|archdruid|legion of one)$/.test(n)) return 'Se te ofrece al tirar iniciativa';
  return r.lema;
}
