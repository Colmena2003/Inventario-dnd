// Una opción de clase de 5etools (optionalfeatures.json) → una entrada del compendio: invocaciones, estilos de combate
// de 2014, maniobras, metamagia, infusiones, runas, disparos arcanos, disciplinas elementales y dones del pacto. Se
// automatiza como una dote (scripts/5etools/dotes.ts): prerrequisito, conjuros y sentidos de los datos, y encima la
// ficha curada (curadoOpciones.ts).

import { automatizacionOpcionReceta } from '../../src/domain/maniobras';
import type { EntradaOpcion } from '../../src/domain/compendio';
import type { Automatizacion } from '../../src/domain/compendioEfectos';
import type { Con } from './cargar';
import { slug } from './conjuros';
import { efectosDe, prerrequisitoDe, textoSinCubrir, type CuradaDote } from './dotes';
import { aTexto } from './texto';

/** Cada código de 5etools: cómo se llama en español y qué clases lo eligen. */
export const TIPO_OPCION: Record<string, { texto: string; clase: string }> = {
  EI: { texto: 'Invocación sobrenatural', clase: 'Brujo' },
  PB: { texto: 'Don del pacto', clase: 'Brujo' },
  MM: { texto: 'Metamagia', clase: 'Hechicero' },
  'MV:B': { texto: 'Maniobra', clase: 'Guerrero' },
  AS: { texto: 'Disparo arcano', clase: 'Guerrero' },
  RN: { texto: 'Runa', clase: 'Guerrero' },
  'FS:F': { texto: 'Estilo de combate', clase: 'Guerrero' },
  'FS:R': { texto: 'Estilo de combate', clase: 'Explorador' },
  'FS:P': { texto: 'Estilo de combate', clase: 'Paladín' },
  'FS:B': { texto: 'Estilo de combate', clase: 'Bardo' },
  AI: { texto: 'Infusión', clase: 'Artífice' },
  ED: { texto: 'Disciplina elemental', clase: 'Monje' },
};

/** Las que no son de clase (el renombre de las casas dracomarcadas de Eberron) se quedan fuera. */
export const esOpcionDeClase = (x: Con) => (x.featureType as string[]).some((t) => t in TIPO_OPCION);

export interface ContextoOpcion {
  curada?: CuradaDote;
  nombreFuente: (src: string) => string;
}

export function opcionDe5e(x: Con, ctx: ContextoOpcion): EntradaOpcion {
  const tipos = (x.featureType as string[]).filter((t) => t in TIPO_OPCION);
  const e = efectosDe(x);
  const c = ctx.curada;
  const modificadores = [...e.modificadores, ...(c?.modificadores ?? [])];
  const entradas = (x.entries as unknown[] | undefined) ?? [];
  const hay = modificadores.length > 0 || !!c?.usosMax || !!e.conjuros || !!c?.eligeOpcion;
  let automatizacion: Automatizacion = !hay ? 'texto' : textoSinCubrir(entradas).length ? 'parcial' : 'completa';
  if (c) automatizacion = c.parcial ? 'parcial' : 'completa';
  // Las maniobras y los Disparos arcanos los aplica su receta (rasgosAuto.ts): dado, daño y salvación; lo demás
  // (empujar, derribar, desterrar) lo hace la mesa
  automatizacion = automatizacionOpcionReceta(TIPO_OPCION[tipos[0]].texto, x.name, aTexto(entradas as never), automatizacion);
  const prerrequisito = prerrequisitoDe(x.prerequisite as Record<string, unknown>[]);
  const otraFuente = x.source === 'XPHB' || x.source === 'PHB' ? '' : `-${x.source.toLowerCase()}`;
  return {
    id: `opcion:${slug(x.name)}${x.edicion === '2024' ? '-2024' : ''}${otraFuente}`,
    version: x.edicion, categoria: 'opcion', nombre: x.name,
    descripcion: aTexto(entradas as never),
    wiki: `https://5e.tools/optionalfeatures.html#${encodeURIComponent(x.name.toLowerCase())}_${x.source.toLowerCase()}`,
    fuente: x.source, libro: ctx.nombreFuente(x.source),
    automatizacion,
    tipoOpcion: TIPO_OPCION[tipos[0]].texto, tipos,
    clases: [...new Set(tipos.map((t) => TIPO_OPCION[t].clase))],
    ...(prerrequisito ? { prerrequisito } : {}),
    ...(JSON.stringify(entradas).includes('"Repeatable"') ? { repetible: true } : {}),
    modificadores,
    ...(c?.usosMax ? { usosMax: c.usosMax, ...(c.recarga ? { recarga: c.recarga } : {}) } : {}),
    ...(e.conjuros ? { conjuros: e.conjuros } : {}),
    ...(c?.mecanicas?.length ? { mecanicas: c.mecanicas } : {}),
    ...(c?.eligeOpcion ? { eligeOpcion: c.eligeOpcion } : {}),
  };
}
