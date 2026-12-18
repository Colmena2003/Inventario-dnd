// Las marcas que suman daño al golpear a quien las lleva, como en BG3: Marca del cazador (+1d6 con armas) y Maleficio
// (+1d6 necrótico con cualquier ataque). El conjuro deja su efecto en la criatura marcada con el id de quien lo lanzó
// (lanzamiento.ts); al tirar el daño contra ella, quien la puso suma el dado sin acordarse. Se reconocen por el nombre
// del efecto (en inglés, como el compendio, o en castellano), así valen también las marcas ya puestas. Puro.

import { actorDe } from './actor';
import { edicionDeActor, type Edicion } from './ediciones';
import type { DanoExtra, Estado } from './tipos';
import { norm } from './texto';

interface ReglaMarca { nombre: RegExp; dado: string; soloArmas: boolean; tipo: (ed: Edicion) => string | undefined }

const MARCAS: ReglaMarca[] = [
  // 2014: daño extra sin tipo (el del arma); 2024: de fuerza
  { nombre: /^(hunter'?s mark|marca del cazador)$/, dado: '1d6', soloArmas: true, tipo: (ed) => (ed === '2024' ? 'fuerza' : undefined) },
  { nombre: /^(hex|maleficio)$/, dado: '1d6', soloArmas: false, tipo: () => 'necrótico' },
];

export type DanoMarca = DanoExtra & { origen: string };

/** El daño extra que suma `atacanteId` al golpear a `objetivoId` por las marcas que él le puso. */
export function danoDeMarcas(e: Estado, atacanteId: string | undefined, objetivoId: string | undefined, conArma: boolean): DanoMarca[] {
  if (!atacanteId || !objetivoId) return [];
  const b = actorDe(e, objetivoId);
  if (!b) return [];
  const ed = edicionDeActor(e, atacanteId);
  const r: DanoMarca[] = [];
  for (const ef of b.efectos ?? []) {
    if (ef.lanzadorId !== atacanteId) continue;
    const regla = MARCAS.find((m) => m.nombre.test(norm(ef.nombre)));
    if (!regla || (regla.soloArmas && !conArma) || r.some((x) => x.origen === ef.nombre)) continue;
    const tipo = regla.tipo(ed);
    r.push({ dado: regla.dado, ...(tipo ? { tipo } : {}), origen: ef.nombre });
  }
  return r;
}
