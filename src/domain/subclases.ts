// Elegir la subclase de una de las clases del personaje, con los datos del compendio. Solo se ofrecen las de la
// edición con la que juega la party y solo desde el nivel al que esa clase la elige. Al elegirla se añaden a la
// ficha sus rasgos hasta el nivel de la clase (como rasgos de subclase, que se reconocen por su compendioId), y se
// quitan los de la subclase anterior. Volver a elegir la misma añade los que falten tras subir de nivel. Pura.

import { idCasero, rasgoEnFicha } from './rasgosCaseros';
import { datosClase } from './catalogo';
import { esRasgoDeOpcion } from './decisiones';
import type { EntradaClase, RasgoClase, SubclaseCompendio } from './compendio';
import type { Edicion } from './ediciones';
import { DESCRIPCION_ANTES, DESCRIPCION_MAX } from './registro';
import type { HabilidadPj, Personaje } from './tipos';

export const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** La clase del compendio que corresponde a la del personaje («Maga» es Mago), en la edición de la party. */
export function claseDelCompendio(clases: EntradaClase[], c0: string | Pick<Personaje['clases'][number], 'clase' | 'casera'>, edicion: Edicion): EntradaClase | undefined {
  // Una clase casera se reconoce por su id: «Mago de sangre» no es un Mago, ni al revés
  if (typeof c0 !== 'string' && c0.casera) return clases.find((c) => c.id === c0.casera);
  const nombre = typeof c0 === 'string' ? c0 : c0.clase;
  const datos = datosClase(nombre);
  const n = nombre.trim().toLowerCase();
  return clases.find((c) => !c.casera && c.version === edicion && (c.nombre.toLowerCase() === n || c.ingles.toLowerCase() === n || (!!datos && datosClase(c.nombre) === datos)));
}

/** El id con el que un rasgo de subclase recuerda de dónde viene: «subclase:barbarian-berserker:frenzy». */
export const idRasgoSubclase = (sub: SubclaseCompendio, r: string | Pick<RasgoClase, 'nombre' | 'casero'>) => idDeRasgo(sub.id, r);
/** Un rasgo casero se reconoce por su id, para poder cambiarle el nombre. */
export const idDeRasgo = (dueno: string, r: string | Pick<RasgoClase, 'nombre' | 'casero'>) => (typeof r === 'string' ? `${dueno}:${slug(r)}` : r.casero ? idCasero(dueno, r.casero) : `${dueno}:${slug(r.nombre)}`);

/** Los rasgos de la subclase que le tocan a ese nivel y aún no tiene en la ficha. */
export function rasgosQueFaltan(p: Personaje, sub: SubclaseCompendio, nivel: number): SubclaseCompendio['rasgos'] {
  const tiene = new Set((p.habilidades ?? []).map((h) => h.compendioId));
  // Los que son una opción de un menú (los modelos del Armorer de 2024) no van: va la elegida (decisiones.ts)
  return sub.rasgos.filter((r) => r.nivel <= nivel && r.descripcion && !tiene.has(idRasgoSubclase(sub, r)) && !esRasgoDeOpcion(sub, r));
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
  const nuevos: HabilidadPj[] = rasgosQueFaltan(conEstas, sub, c.nivel).map((r) => (r.casero ? rasgoEnFicha(r.casero, sub.id, 'subclase', ids()) : {
    id: ids(), nombre: r.nombre.slice(0, 80), tipo: 'subclase', compendioId: idRasgoSubclase(sub, r), mecanica: 'texto',
    descripcion: r.descripcion.slice(0, DESCRIPCION_MAX), ...(r.mecanicas?.length ? { mecanicas: r.mecanicas } : {}),
    ...(r.modificadores?.length ? { modificadores: r.modificadores } : {}),
    ...(r.resistenciaVariable ? { resistenciaVariable: r.resistenciaVariable } : {}),
  }));
  return { ...conEstas, habilidades: [...habilidades, ...nuevos] };
}

/**
 * Pone al día los rasgos de subclase de una ficha hecha antes de que el compendio los separara: el rasgo de entrada
 * traía pegados los de dentro («Path of the Beast» con «Form of the Beast»), así que se recorta a su texto propio
 * (solo si empieza igual: lo que se haya reescrito a mano no se toca), cada rasgo recibe las mecánicas del compendio
 * que aún no tenga y se añaden los que ahora van aparte. Devuelve la misma ficha si no cambia nada.
 */
export function conSubclasesAlDia(clases: EntradaClase[], edicion: Edicion, p: Personaje, ids: () => string): Personaje {
  let r = p;
  p.clases.forEach((c, i) => {
    if (!c.subclaseId) return;
    const sub = claseDelCompendio(clases, c, edicion)?.subclases?.find((s) => s.id === c.subclaseId);
    if (!sub) return;
    const porId = new Map(sub.rasgos.map((x) => [idRasgoSubclase(sub, x), x]));
    let cambia = false;
    const habilidades = (r.habilidades ?? []).map((h) => {
      const x = h.compendioId ? porId.get(h.compendioId) : undefined;
      if (!x) return h;
      const nueva = x.descripcion.slice(0, DESCRIPCION_MAX);
      const recortar = !!x.descripcion && !!h.descripcion && h.descripcion !== nueva && h.descripcion.startsWith(nueva);
      // Los que se guardaron cortados (la tabla de Wild Magic Surge) se completan
      const completar = h.descripcion?.length === DESCRIPCION_ANTES && nueva.length > DESCRIPCION_ANTES && nueva.startsWith(h.descripcion);
      const mecanicas = !h.mecanicas && x.mecanicas?.length;
      const modificadores = !h.modificadores?.length && x.modificadores?.length;
      const resistencia = !h.resistenciaVariable && x.resistenciaVariable;
      if (!recortar && !completar && !mecanicas && !modificadores && !resistencia) return h;
      cambia = true;
      return { ...h, ...(recortar || completar ? { descripcion: nueva } : {}), ...(mecanicas ? { mecanicas: x.mecanicas } : {}), ...(modificadores ? { modificadores: x.modificadores } : {}), ...(resistencia ? { resistenciaVariable: x.resistenciaVariable } : {}) };
    });
    if (cambia) r = { ...r, habilidades };
    if (rasgosQueFaltan(r, sub, c.nivel).length) r = conSubclase(r, i, sub, ids);
  });
  return r;
}
