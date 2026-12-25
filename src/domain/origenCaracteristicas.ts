// Los aumentos de característica que da el origen del personaje, con su procedencia, para el creador. Una sola fuente de
// verdad para las cuatro combinaciones de reglas:
//  · 2014 estándar: la raza da aumentos FIJOS (+2 CON, +1 SAB…). Alguna raza pide además elegir (semielfo, humano variante).
//  · 2014 con Tasha: cualquier raza se personaliza: +2 y +1 en dos distintas, o +1 en tres distintas (las seis a elegir).
//  · 2024 estándar: los da el TRASFONDO (+2/+1 o +1/+1/+1 entre las tres características que lista); la especie no da ninguno.
//  · 2024 con Tasha: lo mismo, pero las tres cifras pueden ir a cualquiera de las seis.
// Los aumentos no tocan las puntuaciones base: se suman aparte y se identifican por fuente, así que cambiar de método de
// generación no los duplica ni los pierde. Puro.

import { CARACTERISTICAS } from './catalogo';
import type { Eleccion, EleccionCaracteristica, EntradaRaza, EntradaTrasfondo } from './compendio';
import type { Edicion } from './ediciones';
import { bonosOriginales, cabeTasha, conBonosTasha, MODOS_TASHA, motivoTasha, tashaAplica, type BonosTasha } from './tasha';
import type { Caracteristica } from './tipos';

export type FuenteOrigen = 'raza' | 'trasfondo';
export type Reparto = Partial<Record<Caracteristica, number>>;

const SEIS = CARACTERISTICAS.map(([k]) => k) as Caracteristica[];

/** Un aumento ya decidido y de dónde viene. */
export interface BonoOrigen {
  car: Caracteristica;
  valor: number;
  fuente: FuenteOrigen;
  /** El nombre de la raza o del trasfondo que lo da. */
  nombre: string;
}

/** Lo que el jugador reparte a su gusto, y cuánto lleva repartido. */
export interface ReglaReparto {
  fuente: FuenteOrigen;
  nombre: string;
  opciones: Caracteristica[];
  puntos: number;
  maxCada?: number;
  /** Todos los puntos, a una sola. */
  enUna?: boolean;
  /** Con Tasha en 2014 solo valen estos repartos (de mayor a menor). */
  modos?: number[][];
  /** El reparto parte de las reglas opcionales de Tasha. */
  tasha: boolean;
  valor: Reparto;
  /** En una frase, qué se puede hacer. */
  texto: string;
}

export interface OrigenCar {
  /** Los aumentos fijos que se aplican solos. */
  fijos: BonoOrigen[];
  /** Lo que el jugador debe repartir, si algo. */
  reparto?: ReglaReparto;
  /** Lo que da el manual cuando Tasha lo sustituye (para recordarlo). */
  delManual?: BonoOrigen[];
  /** Una raza de 2014 sin aumentos fijos (los de Monstruos del Multiverso): se avisa de cómo ponerlos. */
  aviso?: string;
}

/** Lo que hace falta saber del borrador para calcular su origen. */
export interface EntradaOrigen {
  edicion?: Edicion;
  tasha?: boolean;
  bonosTasha?: BonosTasha;
  raza?: EntradaRaza;
  razaEleccion?: Eleccion;
  trasfondo?: EntradaTrasfondo;
  trasfondoEleccion?: Eleccion;
}

const fijosDe = (m: EntradaRaza | EntradaTrasfondo, fuente: FuenteOrigen): BonoOrigen[] =>
  (fuente === 'raza' ? bonosOriginales(m as EntradaRaza) : m.modificadores.filter((x) => x.objetivo.startsWith('car:') && x.valor))
    .map((x) => ({ car: x.objetivo.slice(4) as Caracteristica, valor: x.valor ?? 0, fuente, nombre: m.nombre }));

const textoModos = 'un +2 y un +1 en dos características distintas, o un +1 en tres distintas';

function textoReparto(el: Pick<EleccionCaracteristica, 'puntos' | 'maxCada' | 'opciones' | 'enUna'>, tasha: boolean): string {
  if (!tasha && el.enUna) return `+${el.puntos} en una`;
  if (tasha || (el.puntos === 3 && el.maxCada === 2)) return textoModos;
  return el.maxCada === 1 || el.puntos === 1 ? `+1 en ${el.puntos === 1 ? 'una' : `${el.puntos} distintas`}` : `${el.puntos} puntos a repartir`;
}

/** Los aumentos de característica que corresponden al origen elegido, según la edición y Tasha. */
export function origenCaracteristicas(o: EntradaOrigen): OrigenCar {
  const r: OrigenCar = { fijos: [] };
  const { raza, trasfondo } = o;
  if (raza) {
    if (o.tasha && tashaAplica(o.edicion, raza)) {
      r.delManual = fijosDe(raza, 'raza');
      r.reparto = { fuente: 'raza', nombre: raza.nombre, opciones: SEIS, puntos: 3, modos: MODOS_TASHA, tasha: true, valor: o.bonosTasha ?? {}, texto: textoModos };
    } else {
      r.fijos.push(...fijosDe(raza, 'raza'));
      const el = raza.eleccion;
      if (el) r.reparto = { fuente: 'raza', nombre: raza.nombre, opciones: el.opciones, puntos: el.puntos, maxCada: el.maxCada, ...(el.enUna ? { enUna: true } : {}), tasha: false, valor: o.razaEleccion?.reparto ?? {}, texto: textoReparto(el, false) };
      else if (o.edicion !== '2024' && !r.fijos.length) r.aviso = `${raza.nombre} no trae aumentos de característica fijos: es una raza de Monstruos del Multiverso, que los deja a la personalización de Tasha.`;
    }
  }
  if (trasfondo) {
    r.fijos.push(...fijosDe(trasfondo, 'trasfondo'));
    const el = trasfondo.eleccion;
    if (el) {
      const tasha = !!o.tasha && o.edicion === '2024';
      r.reparto = { fuente: 'trasfondo', nombre: trasfondo.nombre, opciones: tasha ? SEIS : el.opciones, puntos: el.puntos, maxCada: el.maxCada, tasha, valor: o.trasfondoEleccion?.reparto ?? {}, texto: textoReparto(el, tasha) };
    }
  }
  return r;
}

const pares = (v: Reparto) => (Object.entries(v) as [Caracteristica, number][]).filter(([, n]) => !!n);
const suma = (v: Reparto) => pares(v).reduce((s, [, n]) => s + n, 0);

/** Si ese reparto respeta la regla (aunque aún falte algo por poner). */
export function cabeReparto(r: ReglaReparto, v: Reparto): boolean {
  if (pares(v).some(([k, n]) => !r.opciones.includes(k) || n < 0 || !Number.isInteger(n))) return false;
  if (r.modos) return cabeTasha(v);
  if (r.maxCada && pares(v).some(([, n]) => n > r.maxCada!)) return false;
  if (r.enUna && pares(v).length > 1) return false;
  return suma(v) <= r.puntos;
}

/** Pone `n` (0 la quita) en una característica; null si con eso la regla se incumpliría. */
export function ponerReparto(r: ReglaReparto, k: Caracteristica, n: number): Reparto | null {
  const v: Reparto = { ...r.valor };
  if (n) v[k] = n; else delete v[k];
  return cabeReparto(r, v) ? v : null;
}

/** Los valores que se pueden dar a una característica (0 es quitarla). */
export const valoresDeReparto = (r: ReglaReparto): number[] => {
  if (r.enUna && !r.modos) return [0, r.puntos];
  const tope = r.modos ? Math.max(...r.modos.flat()) : Math.min(r.maxCada ?? r.puntos, r.puntos);
  return Array.from({ length: tope + 1 }, (_, i) => i);
};

/** Cuánto lleva repartido y cuánto hay en total (para el contador). */
export const progresoReparto = (r: ReglaReparto): { usados: number; total: number } => ({ usados: suma(r.valor), total: r.modos ? Math.max(...r.modos.map((m) => m.reduce((s, n) => s + n, 0))) : r.puntos });

/** Por qué el reparto aún no vale, o null si está completo. */
export function motivoReparto(r: ReglaReparto): string | null {
  if (!cabeReparto(r, r.valor)) return 'El reparto de aumentos no respeta las reglas: reinícialo';
  if (r.modos) return motivoTasha(r.valor as BonosTasha);
  const g = suma(r.valor);
  return g === r.puntos ? null : `Reparte ${r.puntos === 1 ? 'el punto' : `los ${r.puntos} puntos`} de aumento de ${r.nombre}`;
}

/** Todos los aumentos que se aplican: los fijos y lo repartido (solo lo que cabe en la regla). */
export function bonosDeOrigen(o: OrigenCar): BonoOrigen[] {
  const rep = o.reparto && cabeReparto(o.reparto, o.reparto.valor) ? pares(o.reparto.valor).map(([car, valor]): BonoOrigen => ({ car, valor, fuente: o.reparto!.fuente, nombre: o.reparto!.nombre })) : [];
  return [...o.fijos, ...rep];
}

/** El reparto que se guarda en el borrador y dónde: Tasha en 2014 en `bonosTasha`; el resto, en la elección de la raza o del trasfondo. */
export function guardarReparto(o: OrigenCar, edicion: Edicion | undefined, previo: { raza?: Eleccion; trasfondo?: Eleccion }, valor: Reparto):
  { bonosTasha: BonosTasha } | { raza: Eleccion } | { trasfondo: Eleccion } {
  const r = o.reparto!;
  if (r.fuente === 'raza' && r.tasha && edicion !== '2024') return { bonosTasha: valor };
  if (r.fuente === 'raza') return { raza: { ...previo.raza, reparto: valor } };
  return { trasfondo: { ...previo.trasfondo, reparto: valor } };
}

/** Un reparto válido cualquiera para esa elección (para comprobar el resto de lo elegido sin que el reparto estorbe). */
export function repartoRelleno(el: EleccionCaracteristica): Reparto {
  const v: Reparto = {};
  let falta = el.puntos;
  for (const k of el.opciones) {
    const n = el.enUna ? falta : Math.min(falta, el.maxCada ?? falta);
    if (n <= 0) break;
    v[k] = n;
    falta -= n;
  }
  return v;
}

/** La raza tal y como cuenta para la ficha: con los aumentos de Tasha en lugar de los suyos si están activas. */
export const razaConOrigen = (o: Pick<EntradaOrigen, 'edicion' | 'tasha' | 'bonosTasha'>, raza: EntradaRaza | undefined): EntradaRaza | undefined =>
  raza && o.tasha && tashaAplica(o.edicion, raza) ? conBonosTasha(raza, o.bonosTasha ?? {}) : raza;

/** El trasfondo tal y como cuenta para la ficha: con Tasha en 2024 los aumentos pueden ir a cualquiera de las seis. */
export const trasfondoConOrigen = (o: Pick<EntradaOrigen, 'edicion' | 'tasha'>, t: EntradaTrasfondo | undefined): EntradaTrasfondo | undefined =>
  t?.eleccion && o.tasha && o.edicion === '2024' ? { ...t, eleccion: { ...t.eleccion, opciones: SEIS } } : t;
