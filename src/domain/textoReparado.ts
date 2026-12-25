// Hasta el 2026-12-26 el importador escribía el libro en el sitio del nombre en los textos que apuntan a otro rasgo:
// «choose one of the following armor models: EFA, EFA, or EFA». El compendio ya está bien, pero cada personaje guarda
// una copia del texto de sus rasgos: se arregla al enseñarla, sin tocar lo guardado ni lo que alguien haya reescrito.

import type { HabilidadPj } from './tipos';

/** Rasgo → lo que se guardó mal y lo que dice el libro. */
export const REPAROS: Record<string, readonly (readonly [malo: string, bueno: string])[]> = {
  'Magic Item Tinker': [['Your EFA feature', 'Your Replicate Magic Item feature']],
  'Advanced Artifice': [['use of your EFA feature', 'use of your Flash of Genius feature']],
  'Soul of Artifice': [['uses of your EFA if', 'uses of your Flash of Genius if']],
  'Armor Model': [['armor models: EFA, EFA, or EFA', 'armor models: Dreadnaught, Guardian, or Infiltrator']],
  'Improved Defender': [['Your EFA and Steel Defender', 'Your Arcane Jolt and Steel Defender']],
  'Ingenious Movement': [['use your EFA,', 'use your Flash of Genius,']],
  'Mystical Connection': [['roll on the RHW,', 'roll on the Spirits from Beyond table,']],
  'Divine Reaper': [['a spell from the RHW,', 'a spell from the Grave Domain Spells table,']],
  'Honed Spellfire': [['Your FRHoF improves', 'Your Spellfire Burst improves'], ['gained from FRHoF, and the damage of FRHoF', 'gained from Bolstering Flames, and the damage of Radiant Fire']],
  'Elemental Smite': [['use of your XPHB', 'use of your Channel Divinity']],
  'Noble Scion': [['in your XPHB', 'in your Aura of Protection']],
  'Strike Fear': [['following XPHB option', 'following Cunning Strike option']],
  'Aura of Malevolence': [['you use FRHoF', 'you use Bloodthirst']],
  'Dread Incarnate': [['use of FRHoF', 'use of Bloodthirst'], ['your XPHB damage', 'your Sneak Attack damage']],
};

/** El texto de un rasgo tal como hay que leerlo. */
export function textoReparado(h: Pick<HabilidadPj, 'nombre' | 'descripcion'>): string | undefined {
  return (REPAROS[h.nombre] ?? []).reduce((t, [malo, bueno]) => t?.replace(malo, bueno), h.descripcion);
}
