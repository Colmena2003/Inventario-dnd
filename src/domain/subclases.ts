// Elegir la subclase de una de las clases del personaje, con los datos del compendio. Solo se ofrecen las de la
// edición con la que juega la party y solo desde el nivel al que esa clase la elige. Al elegirla se añaden a la
// ficha sus rasgos hasta el nivel de la clase (como rasgos de subclase, que se reconocen por su compendioId), y se
// quitan los de la subclase anterior. Volver a elegir la misma añade los que falten tras subir de nivel. Pura.

import { datosClase } from './catalogo';
import type { EntradaClase, SubclaseCompendio } from './compendio';
import type { Edicion } from './ediciones';
import { DESCRIPCION_MAX } from './registro';
import type { HabilidadPj, Personaje } from './tipos';

export const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** La clase del compendio que corresponde a la del personaje («Maga» es Mago), en la edición de la party. */
export function claseDelCompendio(clases: EntradaClase[], nombre: string, edicion: Edicion): EntradaClase | undefined {
  const datos = datosClase(nombre);
  const n = nombre.trim().toLowerCase();
  return clases.find((c) => c.version === edicion && (c.nombre.toLowerCase() === n || c.ingles.toLowerCase() === n || (!!datos && datosClase(c.nombre) === datos)));
}

/** El id con el que un rasgo de subclase recuerda de dónde viene: «subclase:barbarian-berserker:frenzy». */
export const idRasgoSubclase = (sub: SubclaseCompendio, nombre: string) => `${sub.id}:${slug(nombre)}`;

/** Los rasgos de la subclase que le tocan a ese nivel y aún no tiene en la ficha. */
export function rasgosQueFaltan(p: Personaje, sub: SubclaseCompendio, nivel: number): SubclaseCompendio['rasgos'] {
  const tiene = new Set((p.habilidades ?? []).map((h) => h.compendioId));
  return sub.rasgos.filter((r) => r.nivel <= nivel && r.descripcion && !tiene.has(idRasgoSubclase(sub, r.nombre)));
}

/**
 * Pone la subclase en la clase `i` del personaje: quita los rasgos de la subclase que tuviera antes y añade los de
 * la nueva hasta el nivel de esa clase. Con `null`, la quita. `ids` da un id nuevo por rasgo.
 */
export function conSubclase(p: Personaje, i: number, sub: SubclaseCompendio | null, ids: () => string): Personaje {
  const c = p.clases[i];
  if (!c) return p;
  const antes = c.subclaseId;
  const habilidades = (p.habilidades ?? []).filter((h) => !(antes && antes !== sub?.id && h.compendioId?.startsWith(`${antes}:`)));
  const clases = p.clases.map((x, j) => {
    if (j !== i) return x;
    const { subclase: _s, subclaseId: _i, ...resto } = x;
    return sub ? { ...resto, subclase: sub.nombre, subclaseId: sub.id } : resto;
  });
  const conEstas: Personaje = { ...p, clases, habilidades };
  if (!sub) return conEstas;
  const nuevos: HabilidadPj[] = rasgosQueFaltan(conEstas, sub, c.nivel).map((r) => ({
    id: ids(), nombre: r.nombre.slice(0, 80), tipo: 'subclase', compendioId: idRasgoSubclase(sub, r.nombre), mecanica: 'texto',
    descripcion: r.descripcion.slice(0, DESCRIPCION_MAX),
  }));
  return { ...conEstas, habilidades: [...habilidades, ...nuevos] };
}
