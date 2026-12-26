// Las marcas que suman daño al golpear a quien las lleva, como en BG3: Marca del cazador (+1d6 con armas; en 2024, con cualquier ataque) y Maleficio
// (+1d6 necrótico con cualquier ataque). El conjuro deja su efecto en la criatura marcada con el id de quien lo lanzó
// (lanzamiento.ts); al tirar el daño contra ella, quien la puso suma el dado sin acordarse. Se reconocen por el nombre
// del efecto (en inglés, como el compendio, o en castellano), así valen también las marcas ya puestas. Puro.

import { actorDe } from './actor';
import { edicionDeActor, type Edicion } from './ediciones';
import type { AtaqueArma } from './hoja';
import type { DanoExtra, Estado } from './tipos';
import { norm } from './texto';

interface ReglaMarca { nombre: RegExp; dado: string; /** Según la edición de quien la puso. */ soloArmas: (ed: Edicion) => boolean; tipo: (ed: Edicion) => string | undefined }

const MARCAS: ReglaMarca[] = [
  // 2014: daño extra sin tipo (el del arma), «whenever you hit it with a weapon attack»; 2024: de fuerza, «whenever you
  // hit it with an attack roll» (también un ataque de conjuro)
  { nombre: /^(hunter'?s mark|marca del cazador)$/, dado: '1d6', soloArmas: (ed) => ed === '2014', tipo: (ed) => (ed === '2024' ? 'fuerza' : undefined) },
  { nombre: /^(hex|maleficio)$/, dado: '1d6', soloArmas: () => false, tipo: () => 'necrótico' },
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
    // Las que dejan los rasgos dicen ellas mismas cuánto suman (Maldición del filo, Enemigo predilecto): efectosRasgo.ts
    if (ef.contra?.dano) { r.push({ dado: ef.contra.dano, ...(ef.contra.tipoDano ? { tipo: ef.contra.tipoDano } : {}), ...(ef.contra.condicion ? { condicion: ef.contra.condicion } : {}), origen: ef.nombre }); continue; }
    const regla = MARCAS.find((m) => m.nombre.test(norm(ef.nombre)));
    if (!regla || (regla.soloArmas(ed) && !conArma) || r.some((x) => x.origen === ef.nombre)) continue;
    const tipo = regla.tipo(ed);
    // [2024] Foe Slayer: el dado de su Marca del cazador es 1d10
    const mata = /hunter|cazador/.test(norm(ef.nombre)) && ed === '2024' && e.personajes.find((p) => p.id === atacanteId)?.habilidades?.some((h) => norm(h.nombre) === 'foe slayer');
    r.push({ dado: mata ? '1d10' : regla.dado, ...(tipo ? { tipo } : {}), origen: ef.nombre });
  }
  return r;
}

/** El arma con el daño de las marcas que su dueño puso al objetivo (Marca del cazador, Maleficio). */
export function conMarcas(e: Estado, atacanteId: string | undefined, a: AtaqueArma, objetivoId: string | undefined): AtaqueArma {
  const m = danoDeMarcas(e, atacanteId, objetivoId, true);
  return m.length ? { ...a, extras: [...a.extras, ...m] } : a;
}

/** Desde qué número es crítico atacar a ese, por las marcas que le puso (Maldición del filo: 19); 20 si ninguna lo cambia. */
export function criticoContra(e: Estado, atacanteId: string, objetivoId: string | undefined): number {
  const suyas = (objetivoId ? actorDe(e, objetivoId)?.efectos ?? [] : []).filter((ef) => ef.lanzadorId === atacanteId);
  return Math.min(20, ...suyas.map((ef) => ef.contra?.critico ?? 20));
}
