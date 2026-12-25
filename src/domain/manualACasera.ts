// Partir de lo oficial para hacer homebrew: una clase o una subclase del manual convertida en una casera que se puede cambiar
// entera, y un rasgo suelto del manual para meterlo en la tuya. Los rasgos guardan su nombre de allí, así que la app hace con
// ellos lo mismo que en su clase; los menús (estilos, invocaciones…) siguen saliendo de la lista del manual. Puro.

import { datosClase } from './catalogo';
import type { EleccionClase, EntradaClase, RasgoClase, SubclaseCompendio } from './compendio';
import { deTramos } from './formulaCasera';
import { competenciasMulticlase, requisitoCrudo } from './multiclase';
import { PREFIJO_CASERA } from './rasgosCaseros';
import type { ClaseCasera, EleccionCasera, MagiaCasera, RasgoCasero, SubclaseCasera } from './tiposCasero';

type Azar = () => string;

/** «2|4:3|10:4» a partir de los veinte valores de la tabla. */
const comoTramos = (l: number[]) => deTramos(l.flatMap((v, i) => (i && l[i - 1] === v ? [] : [{ desde: i + 1, valor: String(v) }])));

/** Un rasgo del manual como casero. `de`: la clase o subclase de la que sale, para decirlo. */
export function rasgoDelManual(r: RasgoClase, de: string, id: Azar): RasgoCasero {
  return {
    id: id(), nivel: r.nivel, nombre: r.nombre, descripcion: r.descripcion,
    delManual: { de, nombre: r.nombre, ...(r.mecanicas?.length ? { mecanicas: r.mecanicas } : {}), ...(r.modificadores?.length ? { modificadores: r.modificadores } : {}), ...(r.resistenciaVariable ? { resistenciaVariable: r.resistenciaVariable } : {}) },
  };
}

const eleccion = (clase: string, e: EleccionClase, id: Azar): EleccionCasera => ({ id: id(), nombre: e.nombre, porNivel: { ...e.porNivel }, opciones: [], oficial: { clase, eleccion: e.nombre } });

/** Los rasgos propios de una clase del manual: sin las mejoras (van aparte) ni los que solo anuncian la subclase. */
export const rasgosPropios = (x: EntradaClase): RasgoClase[] => (x.rasgos ?? []).filter((r) => !r.mejora && !r.deSubclase && r.descripcion);

function magiaDe(x: EntradaClase): MagiaCasera | undefined {
  const m = x.conjuros;
  if (!m || m.progresion === 'propia') return undefined;
  const cuantos = m.preparados ?? m.conocidos, libro = x.ingles === 'Wizard';
  return {
    car: m.caracteristica, progresion: m.progresion, listas: [x.nombre], ...(m.trucos ? { trucos: comoTramos(m.trucos) } : {}),
    // [2014] Clérigo, druida y mago preparan nivel + modificador; paladín y artífice, la mitad del nivel
    ...(cuantos ? { modo: libro ? 'libro' as const : m.conocidos ? 'conocidos' as const : 'preparados' as const, conjuros: comoTramos(cuantos) } : { modo: libro ? 'libro' as const : 'lista' as const, conjuros: m.progresion === 'completo' ? 'nivel+conj' : 'abajo(nivel/2)+conj' }),
  };
}

/** Una clase del manual entera, lista para cambiarla. Sigue contando como aquella y ofrece sus subclases. */
export function claseDesdeManual(x: EntradaClase, id: Azar): ClaseCasera {
  const c = x.competencias, magia = magiaDe(x), pide = requisitoCrudo(x.ingles), sinArmadura = datosClase(x.nombre)?.sinArmadura;
  return {
    id: `${PREFIJO_CASERA}${id()}`, nombre: '', modo: 'entera', copiaDe: x.id, cuentaComo: x.nombre, equipoComo: x.ingles, ...(x.iconoUrl ? { iconoUrl: x.iconoUrl } : {}),
    dadoGolpe: x.dadoGolpe as ClaseCasera['dadoGolpe'], principal: x.principal, salvaciones: [...x.salvaciones],
    competencias: { armaduras: [...(c?.armaduras ?? [])], armas: [...(c?.armas ?? [])], herramientas: [...(c?.herramientas ?? [])], habilidades: { elige: c?.habilidades.elige ?? 0, de: [...(c?.habilidades.de ?? [])] } },
    ...(pide ? { multiclase: { cars: [...pide.cars], ...(pide.cualquiera ? { cualquiera: true } : {}), minimo: 13, competencias: competenciasMulticlase(x, x.version).texto } } : {}),
    ...(sinArmadura ? { sinArmadura } : {}), ...(magia ? { magia } : {}),
    // El don épico del 19 va como elección, no como mejora
    // [2024] El don épico del 19 es una mejora más: deja coger un don o cualquier otra dote (progresion.ts)
    mejoras: (x.rasgos ?? []).filter((r) => r.mejora).map((r) => r.nivel),
    rasgos: rasgosPropios(x).map((r) => rasgoDelManual(r, x.nombre, id)), elecciones: (x.elecciones ?? []).map((e) => eleccion(x.ingles, e, id)),
    nivelSubclase: x.nivelSubclase ?? 3, ...(x.tituloSubclase ? { tituloSubclase: x.tituloSubclase } : {}), subclasesDe: x.ingles,
  };
}

/** Una subclase del manual, para cambiarla. */
export function subclaseDesdeManual(s: SubclaseCompendio, x: EntradaClase, id: Azar): SubclaseCasera {
  return {
    id: `${PREFIJO_CASERA}${id()}`, nombre: '', deClase: x.ingles, ...(s.iconoUrl ? { iconoUrl: s.iconoUrl } : {}),
    rasgos: s.rasgos.filter((r) => r.descripcion).map((r) => rasgoDelManual(r, s.nombre, id)), ...(s.elecciones?.length ? { elecciones: s.elecciones.map((e) => eleccion(x.ingles, e, id)) } : {}),
  };
}
