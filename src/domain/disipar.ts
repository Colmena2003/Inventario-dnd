// Acabar con los conjuros que alguien lleva encima (Dispel Magic) y con sus maldiciones (Remove Curse).
//   · [2014] «Any spell of 3rd level or lower on the target ends. For each spell of 4th level or higher on the target, make an ability
//     check using your spellcasting ability. The DC equals 10 + the spell's level»; con un espacio mayor, solos los de su nivel o menos.
//     [2024] Lo mismo, con «ongoing spell».
//   · Se acaba solo en el objetivo: a los demás les sigue, y quien lo mantiene no pierde la concentración mientras le quede alguno.
//   · Un efecto no guarda a qué nivel se lanzó: lo dice su tarjeta del registro o, si ya no está, el nivel del conjuro en la ficha de
//     quien lo lanzó. Si no se sabe ninguno de los dos, no se inventa: queda dicho para quitarlo a mano.

import { carDeConjuro } from './carDeClase';
import { edicionPj } from './ediciones';
import { sumar, valor, type Valor } from './efectos';
import { hoja } from './hoja';
import { norm } from './texto';
import type { DetalleCondicion, EfectoTemporal, Estado, HabilidadPj, Instancia, Personaje } from './tipos';
import { aplicarEfecto, quitarEfectosSi, sinCondicionesDe } from './uso';

export interface ConjuroPuesto { lanzamientoId: string; nombre: string; /** A qué nivel se lanzó; sin él, no se sabe. */ nivel?: number }

type ConEfectos = Pick<Personaje | Instancia, 'id' | 'efectos' | 'condiciones' | 'detalleCondiciones'>;
/** Los rayos de Prismatic Spray llevan el suyo detrás («lz-…-Rojo»): es el mismo lanzamiento. */
const raiz = (id: string) => /^lz-[\da-f-]{12}/.exec(id)?.[0] ?? id;
const deQuien = (e: Estado, id: string): ConEfectos | undefined => e.personajes.find((p) => p.id === id) ?? e.instancias?.find((i) => i.id === id);
const detalles = (a: ConEfectos): DetalleCondicion[] => Object.values(a.detalleCondiciones ?? {});

/** La marca de quien lo mantiene: el conjuro no está sobre él, solo lo sostiene. */
const MARCA = /^concentrado en |sigue (?:en el mapa|activo)$/;
const soloLoMantiene = (a: ConEfectos, ef: EfectoTemporal) => ef.lanzadorId === a.id
  && (ef.modificadores.length ? ef.modificadores.every((m) => m.objetivo === 'nota' && MARCA.test(norm(m.texto ?? ''))) : !!(ef.area || ef.invoca || ef.acciones));

/** El nivel de ese conjuro, `undefined` si no se sabe y null si no es un conjuro (un rasgo, una poción, un mordisco). */
function nivelDe(e: Estado, lanzamientoId: string, nombre: string, lanzadorId?: string): number | null | undefined {
  const x = e.registro?.find((y) => y.tipo === 'lanzamiento' && y.lanzamiento.lanzamientoId === lanzamientoId && !y.lanzamiento.repeticion);
  if (x?.tipo === 'lanzamiento') {
    const t = x.lanzamiento;
    return t.rasgo || t.equipo || (t.criatura && !t.nivelEspacio) ? null : t.nivelEspacio;
  }
  const suyas = e.personajes.find((p) => p.id === lanzadorId)?.habilidades?.filter((h) => norm(nombre).startsWith(norm(h.nombre)));
  const h = suyas?.find((y) => y.conjuro) ?? suyas?.[0];
  return h ? (h.conjuro && !h.conjuro.equipo ? h.conjuro.nivel : null) : undefined;
}

/** Los conjuros que lleva encima ese personaje o criatura, cada uno una vez. */
export function conjurosSobre(e: Estado, id: string): ConjuroPuesto[] {
  const a = deQuien(e, id), r = new Map<string, ConjuroPuesto>();
  if (!a) return [];
  const anota = (lz: string, nombre: string, lanzadorId?: string) => {
    if (r.has(raiz(lz))) return;
    const nivel = nivelDe(e, raiz(lz), nombre, lanzadorId);
    if (nivel !== null) r.set(raiz(lz), { lanzamientoId: raiz(lz), nombre, ...(nivel !== undefined ? { nivel } : {}) });
  };
  for (const ef of a.efectos ?? []) if (ef.lanzamientoId && !soloLoMantiene(a, ef)) anota(ef.lanzamientoId, ef.nombre, ef.lanzadorId);
  for (const d of detalles(a)) if (d.lanzamientoId) anota(d.lanzamientoId, d.fuente ?? 'Conjuro', d.origen);
  return [...r.values()];
}

/** Le quita a uno lo que dejó ese lanzamiento. Si no le queda a nadie más, se acaba también para quien lo mantenía. */
export function acabarConjuroEn(e: Estado, id: string, lanzamientoId: string): Estado {
  const es = (lz?: string) => !!lz && raiz(lz) === lanzamientoId;
  const todos: ConEfectos[] = [...e.personajes, ...(e.instancias ?? [])];
  const sigue = todos.some((a) => (a.efectos ?? []).some((ef) => es(ef.lanzamientoId) && (ef.area || ef.invoca || (a.id !== id && !soloLoMantiene(a, ef))))
    || (a.id !== id && detalles(a).some((d) => es(d.lanzamientoId))));
  const suyo = deQuien(e, id)?.efectos?.find((ef) => es(ef.lanzamientoId) && ef.concentracion && ef.lanzadorId === id);
  let r = quitarEfectosSi(e, (a, ef) => es(ef.lanzamientoId) && (!sigue || a.id === id));
  const suelta = <T extends ConEfectos>(a: T): T => (a.id === id ? sinCondicionesDe(a, new Set(detalles(a).flatMap((d) => (es(d.lanzamientoId) ? [d.lanzamientoId!] : [])))) : a);
  r = { ...r, personajes: r.personajes.map(suelta), ...(r.instancias ? { instancias: r.instancias.map(suelta) } : {}) };
  // Lo mantenía él y otros lo llevan aún: deja de hacerle efecto, pero sigue concentrado
  if (sigue && suyo) {
    const { porTurno: _p, forma: _f, guarda: _g, golpe: _go, ...resto } = suyo;
    r = aplicarEfecto(r, [id], { ...resto, modificadores: [{ objetivo: 'nota', texto: `Concentrado en ${suyo.nombre}` }] });
  }
  return r;
}

const conRasgo = (p: Pick<Personaje, 'habilidades'>, nombre: string) => p.habilidades?.find((h) => !h.conjuro && norm(h.nombre) === nombre);

/**
 * La prueba con la característica de conjuros que piden Dispel Magic y Counterspell (2014), con lo que la hoja le sume.
 * [2014] Improved Abjuration: «you add your proficiency bonus to that ability check»; [2024] Spell Breaker, solo en Dispel Magic.
 */
export function pruebaDeConjuro(e: Estado, p: Personaje, h: Pick<HabilidadPj, 'nombre' | 'conjuro'> & Partial<Pick<HabilidadPj, 'id' | 'origen'>>): Valor {
  const hj = hoja(e, p), car = carDeConjuro(p, h) ?? hj.conjuros?.car;
  const base = car ? hj.pruebas[car] : valor(0, 'Prueba');
  const de = edicionPj(e, p) === '2014' ? conRasgo(p, 'improved abjuration') : norm(h.nombre) === 'dispel magic' ? conRasgo(p, 'spell breaker') : undefined;
  if (!de) return base;
  // Con la competencia entera ya no cuenta la mitad de Jack of All Trades
  const mitad = base.fuentes.find((f) => /^(?:jack of all trades|aprendiz de mucho|polifacetico|todoterreno)$/.test(norm(f.origen)))?.valor ?? 0;
  return sumar(base, de.nombre, hj.competencia.total - mitad);
}

/** [2024] Spell Breaker: «When you cast either spell with a spell slot, that slot isn't expended if the spell fails to stop a spell». */
export const noGastaSiFalla = (e: Estado, p: Personaje) => edicionPj(e, p) === '2024' && !!conRasgo(p, 'spell breaker');

/** Lo que acaba Remove Curse, por su texto: las que se llaman maldición y las que dicen que ese conjuro las quita. */
const MALDICIONES = /\bcurse\b|maldicion|^hex$|^geas$|^modify memory$/;
/** Las maldiciones que lleva: conjuros o rasgos (la Maldición del filo), por el lanzamiento o por su efecto. */
export const maldicionesDe = (e: Estado, id: string) => { const a = deQuien(e, id); return (a?.efectos ?? []).filter((ef) => (ef.maldicion || MALDICIONES.test(norm(ef.nombre))) && !soloLoMantiene(a!, ef)); };
