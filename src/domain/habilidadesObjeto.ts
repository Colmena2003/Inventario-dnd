// Las capacidades propias de los objetos (Objeto.habilidades): el aliento de fuego de una espada, el paso brumoso de unas
// botas. Cada una es un rasgo como los de la ficha (HabilidadPj) y, como los conjuros de objeto (conjurosObjeto.ts), no
// se copia a la ficha: mientras el objeto hace efecto, quien lo lleva la tiene como un rasgo más (en la barra del
// tablero, con sus tiradas, su salvación y sus usos) y al darlo o desequiparlo se va sola. Sus usos se guardan en el
// propio objeto; si gasta cargas, las del objeto. Lo que vuelve con un descanso lo planea uso.ts. Puro.

import { deIdConsumible, usosPorUnidad, usosQueQuedan } from './consumibles';
import { describirMod } from './describir';
import { activosDe } from './efectos';
import { limpiarHabilidad, validarHabilidad } from './habilidades';
import { comoLanzable, gastaElObjeto } from './poderesLanzables';
import type { Estado, HabilidadObjeto, HabilidadPj, Objeto, Personaje } from './tipos';

const PREFIJO = 'objh:';

/** Las que caben en un objeto: de sobra para cualquier arma legendaria (el Staff of the Magi lanza 16 conjuros). */
export const HABILIDADES_OBJETO_MAX = 20;

/** El id del rasgo que pinta en la barra la habilidad `habId` de un objeto. */
export const idHabilidadObjeto = (objetoId: string, habId: string) => `${PREFIJO}${objetoId}:${habId}`;

/** Si ese id es de una habilidad de objeto, de qué objeto y cuál; si no, null. */
export function deIdHabilidadObjeto(id: string): { objetoId: string; habId: string } | null {
  if (!id.startsWith(PREFIJO)) return null;
  const resto = id.slice(PREFIJO.length);
  const k = resto.lastIndexOf(':');
  return k > 0 && k < resto.length - 1 ? { objetoId: resto.slice(0, k), habId: resto.slice(k + 1) } : null;
}

/** Cuántas veces se puede usar ahora y como mucho: sus usos propios, o las cargas del objeto que gasta cada vez. */
export function usosHabilidad(o: Pick<Objeto, 'cargas' | 'cargasMax'> & { cantidad?: number }, h: HabilidadObjeto): { usos: number; usosMax: number } | null {
  // Un pergamino: tantas veces como unidades queden
  if (gastaElObjeto(h)) return { usos: o.cantidad ?? 1, usosMax: o.cantidad ?? 1 };
  if (h.cargas && h.cargas > 0 && o.cargasMax) {
    return { usos: Math.floor((o.cargas ?? 0) / h.cargas), usosMax: Math.floor(o.cargasMax / h.cargas) };
  }
  if (h.usosMax == null) return null;
  return { usos: Math.max(0, Math.min(h.usosMax, h.usos ?? h.usosMax)), usosMax: h.usosMax };
}

const GOLPE = 'cargas-golpe';
/** Las cargas que se gastan al acertar para hacer más daño (Staff of Striking): el id con el que se restan. */
export const idCargasGolpe = (objetoId: string) => idHabilidadObjeto(objetoId, GOLPE);

/** «Alcance: 30 pies», «Gasta 2 cargas»…: lo que dice cómo se usa, en líneas cortas. */
export function lineasUso(h: HabilidadObjeto, o?: Pick<Objeto, 'nombre'>): string[] {
  return [
    h.requisito ? `Requisito: ${h.requisito}` : '',
    h.alcance ? `Alcance: ${h.alcance}` : '',
    h.objetivo ? `Objetivo: ${h.objetivo}` : '',
    h.area ? `Área: ${h.area}` : '',
    h.duracion ? `Duración: ${h.duracion}` : '',
    h.conjuroAsociado ? `Lanza ${h.conjuroAsociado}` : '',
    h.recuperaEspacio ? `Recupera un espacio de conjuro${h.recuperaEspacio < 9 ? ` de nivel ${h.recuperaEspacio} o menos` : ''}` : '',
    h.alUsar?.modificadores.length ? `Mientras dura: ${h.alUsar.modificadores.map(describirMod).join(', ')}` : '',
    h.paraSiempre?.length ? `Para siempre: ${h.paraSiempre.map(describirMod).join(', ')}` : '',
    gastaElObjeto(h) ? 'Se gasta al usarlo' : '',
    h.cargas ? `Gasta ${h.cargas} ${h.cargas === 1 ? 'carga' : 'cargas'}${o ? ` de ${o.nombre}` : ''}` : '',
  ].filter(Boolean);
}

/**
 * El rasgo de ficha de una habilidad de objeto: con su id de objeto, quién lo da y los usos que le quedan (los suyos o
 * los que dan las cargas). Sin modificadores: lo que cambia en la hoja va en los del objeto, que ya cuentan.
 */
export function rasgoDeHabilidadObjeto(o: Objeto, h: HabilidadObjeto): HabilidadPj {
  const {
    modificadores: _m, cargas: _c, alcance: _a, objetivo: _o, area: _ar, duracion: _d, requisito: _r, conjuroAsociado: _ca,
    usos: _u, usosMax: _um, recarga: _re, alUsar: _al, recuperaEspacio: _rec, paraSiempre: _ps, consume: _con, ...base
  } = h;
  const u = usosHabilidad(o, h);
  const porCargas = !!(h.cargas && o.cargasMax);
  const recarga = porCargas ? o.recarga : h.recarga;
  const descripcion = [h.descripcion, ...lineasUso(h, o)].filter(Boolean).join('\n');
  return {
    // Sin dibujo propio, el del objeto: se reconoce de un vistazo en la barra y en la ficha
    ...(o.imagenUrl ? { iconoUrl: o.imagenUrl } : {}), ...base, id: idHabilidadObjeto(o.id, h.id), tipo: h.conjuro ? 'conjuro' : h.tipo ?? 'otro', ...(h.conjuro?.nivel ? { preparado: true } : {}), origen: `objeto:${o.id}`, fuente: { tipo: 'objeto', nombre: o.nombre },
    ...(u ? { usos: u.usos, usosMax: u.usosMax } : {}),
    ...(recarga ? { recarga } : {}),
    // Lo que solo tiene un objeto va al final de su texto: así se lee igual en la barra y en el registro
    ...(descripcion ? { descripcion } : {}),
  };
}

/** Las habilidades de los objetos que le hacen efecto, como rasgos de ficha (no están en `p.habilidades`). */
export function habilidadesDeObjetos(e: Pick<Estado, 'objetos'>, p: Pick<Personaje, 'id'>): HabilidadPj[] {
  return activosDe(e as Estado, p.id).flatMap((o) => (o.habilidades ?? []).map((h) => rasgoDeHabilidadObjeto(o, h)));
}

/** La habilidad de objeto de ese id (si el objeto sigue haciéndole efecto a ese personaje), ya como rasgo; si va contra otros, como algo que se lanza. */
export function rasgoHabilidadObjeto(e: Pick<Estado, 'objetos'>, pjId: string, id: string): HabilidadPj | undefined {
  const ref = deIdHabilidadObjeto(id);
  if (!ref) return undefined;
  const o = activosDe(e as Estado, pjId).find((x) => x.id === ref.objetoId);
  const h = o?.habilidades?.find((x) => x.id === ref.habId);
  const r = o && h ? rasgoDeHabilidadObjeto(o, h) : undefined;
  return r && (comoLanzable(r, o!.nombre) ?? r);
}

/** El poder de un objeto que se lanza como un conjuro (poderesLanzables.ts), o null si ese rasgo no es de esos. */
export function poderLanzable(e: Pick<Estado, 'objetos'>, pjId: string, h: HabilidadPj): HabilidadPj | null {
  const r = h.conjuro ? undefined : rasgoHabilidadObjeto(e, pjId, h.id);
  return r?.conjuro ? r : null;
}

/**
 * Gasta (delta < 0) o devuelve (delta > 0) usos de la habilidad de un objeto: los suyos, o las cargas del objeto que
 * cuesta cada vez. Lanza un error si no quedan.
 */
export function usarHabilidadObjeto(e: Estado, pjId: string, id: string, delta: number): Estado {
  const ref = deIdHabilidadObjeto(id);
  const o = ref && e.objetos.find((x) => x.id === ref.objetoId);
  // Lo que se tira o se aplica a otro (consumibles.ts) no está escrito en el objeto: gasta una unidad
  const h = ref && (deIdConsumible(id) ? { id: ref.habId, nombre: o?.nombre ?? '', consume: true } as HabilidadObjeto
    : ref.habId === GOLPE ? { id: GOLPE, nombre: 'Daño de más', cargas: 1 } as HabilidadObjeto : o?.habilidades?.find((x) => x.id === ref.habId));
  if (!ref || !o || !h) throw new Error('Ese objeto ya no tiene esa habilidad');
  // Solo quien lo lleva (y el permiso de la acción es el de ese personaje)
  if (o.propietario.tipo !== 'personaje' || o.propietario.id !== pjId) throw new Error(`${o.nombre} ya no lo lleva ese personaje`);
  if (gastaElObjeto(h)) {
    // Lo que sirve varias veces (Healer's Kit): las que le quedan a la unidad abierta van en sus cargas
    const porUnidad = deIdConsumible(id) ? usosPorUnidad(o) : 1;
    if (porUnidad > 1) {
      const quedan = usosQueQuedan(o) + delta;
      if (quedan < 0) throw new Error(`No queda ${o.nombre}`);
      const cantidad = Math.ceil(quedan / porUnidad);
      return { ...e, objetos: quedan ? e.objetos.map((x) => (x.id === o.id ? { ...x, cantidad, cargasMax: porUnidad, cargas: quedan - (cantidad - 1) * porUnidad } : x)) : e.objetos.filter((x) => x.id !== o.id) };
    }
    const quedan = o.cantidad + delta;
    if (quedan < 0) throw new Error(`No queda ${o.nombre}`);
    return { ...e, objetos: quedan ? e.objetos.map((x) => (x.id === o.id ? { ...x, cantidad: quedan } : x)) : e.objetos.filter((x) => x.id !== o.id) };
  }
  if (h.cargas && h.cargas > 0 && o.cargasMax) {
    const nuevo = (o.cargas ?? 0) + delta * h.cargas;
    if (delta < 0 && nuevo < 0) throw new Error(`${h.nombre}: a ${o.nombre} no le quedan cargas (gasta ${h.cargas})`);
    return { ...e, objetos: e.objetos.map((x) => (x.id === o.id ? { ...x, cargas: Math.max(0, Math.min(o.cargasMax!, nuevo)) } : x)) };
  }
  if (h.usosMax == null) return e;
  const actual = h.usos ?? h.usosMax;
  if (delta < 0 && actual <= 0) throw new Error(`${h.nombre}: sin usos`);
  const usos = Math.max(0, Math.min(h.usosMax, actual + delta));
  return { ...e, objetos: e.objetos.map((x) => (x.id === o.id ? { ...x, habilidades: x.habilidades!.map((y) => (y.id === h.id ? { ...y, usos } : y)) } : x)) };
}

/** Devuelve al máximo los usos de esas habilidades de objeto (el plan lo hace uso.ts, prepararRecarga). */
export function aplicarRecargaHabilidadesObjeto(e: Estado, plan: { objetoId: string; habIds: string[] }[]): Estado {
  if (!plan.length) return e;
  return {
    ...e,
    objetos: e.objetos.map((o) => {
      const x = plan.find((y) => y.objetoId === o.id);
      if (!x || !o.habilidades) return o;
      return { ...o, habilidades: o.habilidades.map((h) => (x.habIds.includes(h.id) && h.usosMax != null ? { ...h, usos: h.usosMax } : h)) };
    }),
  };
}

/** Qué impide guardar una habilidad de objeto (lo de cualquier rasgo, más sus cargas). */
export function validarHabilidadObjeto(h: HabilidadObjeto): string | null {
  const m = validarHabilidad({ ...h, nombre: h.nombre ?? '' });
  if (m) return `${h.nombre?.trim() || 'Una habilidad sin nombre'}: ${m.charAt(0).toLowerCase()}${m.slice(1)}`;
  if (h.cargas != null && !(Number.isInteger(h.cargas) && h.cargas >= 1 && h.cargas <= 50)) return `${h.nombre}: las cargas que gasta tienen que ser de 1 a 50`;
  if (h.usosMax != null && !(Number.isInteger(h.usosMax) && h.usosMax >= 1)) return `${h.nombre}: los usos tienen que ser 1 o más`;
  return null;
}

/** La lista entera, por si alguna impide guardar el objeto. */
export function validarHabilidadesObjeto(l: HabilidadObjeto[] | undefined): string | null {
  if (!l?.length) return null;
  if (l.length > HABILIDADES_OBJETO_MAX) return `Un objeto puede tener como mucho ${HABILIDADES_OBJETO_MAX} habilidades`;
  for (const h of l) {
    const m = validarHabilidadObjeto(h);
    if (m) return m;
  }
  return null;
}

/**
 * Sin espacios de sobra ni campos vacíos; nunca modificadores (van en el objeto) ni más conjuro que el que lanza el
 * propio objeto, que siempre es innato.
 */
export function limpiarHabilidadObjeto(h: HabilidadObjeto): HabilidadObjeto {
  const r = limpiarHabilidad(h) as HabilidadObjeto;
  if (!r.conjuro?.innato || !r.conjuroAsociado?.trim()) { delete r.conjuro; delete r.compendioId; }
  delete r.preparado;
  delete r.modificadores;
  for (const k of ['alcance', 'objetivo', 'area', 'duracion', 'requisito', 'conjuroAsociado'] as const) {
    const v = r[k]?.trim();
    if (v) r[k] = v; else delete r[k];
  }
  if (!r.consume) delete r.consume;
  if (!r.paraSiempre?.length) delete r.paraSiempre;
  if (!r.alUsar?.modificadores?.length) delete r.alUsar;
  if (!(r.recuperaEspacio && r.recuperaEspacio >= 1 && r.recuperaEspacio <= 9)) delete r.recuperaEspacio;
  if (r.cargas) { delete r.usos; delete r.usosMax; delete r.recarga; } else delete r.cargas;
  if (r.usosMax == null) { delete r.usos; delete r.recarga; } else if (r.usos != null && r.usos > r.usosMax) r.usos = r.usosMax;
  return r;
}

export function limpiarHabilidadesObjeto(l: HabilidadObjeto[] | undefined): HabilidadObjeto[] | undefined {
  const r = (l ?? []).map(limpiarHabilidadObjeto);
  return r.length ? r : undefined;
}

/** Una habilidad nueva, vacía, lista para rellenar. */
export const nuevaHabilidadObjeto = (nombre = ''): HabilidadObjeto => ({ id: `ho-${crypto.randomUUID().slice(0, 8)}`, nombre, tipo: 'otro', mecanica: 'texto' });

/**
 * Pasa el texto libre de «Efectos» de antes a una habilidad: la primera frase corta es su nombre («Aliento de fuego.») y
 * el resto, su descripción. Si el texto no empieza por un nombre, se llama como el objeto. El coste se deduce del texto.
 */
export function habilidadDeTexto(texto: string, nombreObjeto: string): HabilidadObjeto {
  const t = texto.trim();
  const m = /^([^.!?\n]{2,60})[.:]\s+([\s\S]+)$/.exec(t);
  const conNombre = !!m && m[1].trim().split(/\s+/).length <= 6;
  const nombre = conNombre ? m![1].trim() : nombreObjeto.trim() || 'Habilidad';
  const descripcion = conNombre ? m![2].trim() : t;
  const coste = /acci[oó]n adicional|bonus action/i.test(t) ? 'Acción adicional' : /\breacci[oó]n\b|\breaction\b/i.test(t) ? 'Reacción' : /\bacci[oó]n\b|\baction\b/i.test(t) ? 'Acción' : undefined;
  return { ...nuevaHabilidadObjeto(nombre), descripcion, ...(coste ? { coste } : {}) };
}

