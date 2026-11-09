// Un trasfondo de 5etools (backgrounds.json) → una entrada del compendio. De los datos salen las habilidades (fijas o
// a elegir), herramientas, idiomas y conjuros, como en una dote; los de 2024 añaden la mejora de característica
// (+2/+1 o +1/+1/+1 entre las tres que marca) y su dote de origen, que se enlaza con la del compendio. El rasgo de
// los de 2014 y el equipo quedan en el texto: la mesa los aplica.

import type { EntradaTrasfondo } from '../../src/domain/compendio';
import { CAR_INGLES } from '../../src/domain/compendioEfectos';
import type { Caracteristica, Habilidad, Modificador } from '../../src/domain/tipos';
import type { Con } from './cargar';
import { slug } from './conjuros';
import { efectosDe, HABILIDAD_INGLES } from './dotes';
import { aTexto, limpiar } from './texto';

const titulo = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase()).replace(/(?<=.)\b(Of|The|A|An|And|To|In|On)\b/g, (m) => m.toLowerCase());

/** «magic initiate; cleric|xphb» → nombre «Magic Initiate (Cleric)», dote «magic initiate» de «xphb». */
export function doteDeTrasfondo(feats: Record<string, unknown>[] | undefined): { nombre: string; dote?: string; fuente?: string } | undefined {
  const f = feats?.[0];
  if (!f) return undefined;
  const clave = Object.keys(f)[0];
  if (clave === 'anyFromCategory') return { nombre: 'Una dote de origen a elegir' };
  const [nombre, fuente] = clave.split('|');
  const [base, variante] = nombre.split(';').map((s) => s.trim());
  return { nombre: titulo(base.toLowerCase()) + (variante ? ` (${titulo(variante)})` : ''), dote: base.toLowerCase(), fuente: (fuente ?? 'phb').toLowerCase() };
}

/** Las características entre las que reparte un trasfondo de 2024. */
function mejoraDe(x: Con): Caracteristica[] | undefined {
  const a = (x.ability as { choose?: { weighted?: { from: string[] } } }[] | undefined)?.[0]?.choose?.weighted?.from;
  return a?.map((k) => CAR_INGLES[k]).filter(Boolean);
}

/** Idiomas que los datos de la dote no cubren: fijos («Dwarvish») o a elegir de una lista. */
function idiomasExtra(x: Con): Modificador[] {
  const out: Modificador[] = [];
  for (const l of (x.languageProficiencies as Record<string, unknown>[] | undefined) ?? []) {
    const fijos = Object.entries(l).filter(([k, v]) => v === true && !k.startsWith('any')).map(([k]) => titulo(k));
    if (fijos.length) out.push({ objetivo: 'nota', texto: `Idioma: ${fijos.join(', ')}` });
    const c = l.choose as { from?: string[]; count?: number } | undefined;
    if (c) {
      const n = c.count ?? 1;
      out.push({ objetivo: 'nota', texto: `${n} ${n === 1 ? 'idioma' : 'idiomas'} a elegir${c.from?.length ? ` entre ${c.from.map(titulo).join(', ')}` : ''}` });
    }
  }
  return out;
}

export interface ContextoTrasfondo {
  nombreFuente: (src: string) => string;
  /** El id de una dote del compendio por su nombre y libro, los dos en minúsculas. */
  idDote: (nombre: string, fuente: string) => string | undefined;
}

export function trasfondoDe5e(x: Con, ctx: ContextoTrasfondo): EntradaTrasfondo {
  // La mejora de característica de 2024 va aparte (`eleccion`): la de las dotes no sabe de repartos ponderados
  const { ability: _a, feats: _f, ...resto } = x;
  const e = efectosDe(resto as Con);
  const habilidades = Object.entries(((x.skillProficiencies as Record<string, unknown>[] | undefined) ?? [])[0] ?? {})
    .filter(([k, v]) => v === true && HABILIDAD_INGLES[k]).map(([k]) => HABILIDAD_INGLES[k]) as Habilidad[];
  const dote = doteDeTrasfondo(x.feats as Record<string, unknown>[]);
  const doteId = dote?.dote ? ctx.idDote(dote.dote, dote.fuente!) : undefined;
  const mejora = mejoraDe(x);
  const entradas = (x.entries as { name?: string; data?: { isFeature?: boolean } }[] | undefined) ?? [];
  const rasgo = entradas.find((b) => b && typeof b === 'object' && b.data?.isFeature)?.name;
  const modificadores: Modificador[] = [
    ...e.modificadores, ...idiomasExtra(x),
    ...(dote ? [{ objetivo: 'nota' as const, texto: `Dote de origen: ${dote.nombre}. Añádela desde el compendio` }] : []),
  ];
  const otraFuente = x.source === 'XPHB' || x.source === 'PHB' ? '' : `-${x.source.toLowerCase()}`;
  return {
    id: `trasfondo:${slug(x.name)}${x.edicion === '2024' ? '-2024' : ''}${otraFuente}`,
    version: x.edicion, categoria: 'trasfondo', nombre: x.name,
    descripcion: aTexto(entradas as never),
    wiki: `https://5e.tools/backgrounds.html#${encodeURIComponent(x.name.toLowerCase())}_${x.source.toLowerCase()}`,
    fuente: x.source, libro: ctx.nombreFuente(x.source),
    // El rasgo, el equipo y la dote los pone la mesa: ningún trasfondo es del todo automático
    automatizacion: modificadores.length || mejora || e.eligeHabilidades ? 'parcial' : 'texto',
    habilidades, modificadores,
    ...(e.eligeHabilidades ? { eligeHabilidades: e.eligeHabilidades } : {}),
    ...(mejora?.length ? { eleccion: { opciones: mejora, puntos: 3, maxPorCar: 2 } } : {}),
    ...(dote ? { dote: dote.nombre } : {}),
    ...(doteId ? { doteId } : {}),
    ...(rasgo ? { rasgo: limpiar(rasgo.replace(/^Feature:\s*/, '')) } : {}),
  };
}
