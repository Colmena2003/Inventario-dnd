// Ataque furtivo como en BG3: cuando un golpe con un arma sutil o a distancia impacta y se cumple su condición, la
// tarjeta del ataque ofrece «Daño + Ataque furtivo» (sigue siendo decisión de quien juega: una vez por turno).
// La condición [5e, igual en 2014 y 2024]: tirar con ventaja, o sin desventaja y con otro aliado a 5 pies del objetivo
// que no esté incapacitado. El aliado se mira en el mapa (otro personaje con su ficha junto a la del objetivo).
// Puro.

import type { Modo } from './dados';
import { fichasDe } from './fichas';
import { enPie, piesEntre } from './pasivasClase';
import type { Estado } from './tipos';

/** Por qué vale el Ataque furtivo en ese golpe («con ventaja», «Rapunzel junto al objetivo»), o null si no vale. */
export function motivoFurtivo(e: Estado, atacanteId: string | undefined, objetivoId: string | undefined, modo: Modo | undefined): string | null {
  if (modo === 'ventaja') return 'con ventaja';
  if (modo === 'desventaja' || !objetivoId) return null;
  const todas = fichasDe(e);
  for (const fo of todas.filter((f) => f.actorId === objetivoId)) {
    for (const q of e.personajes) {
      if (q.id === atacanteId || !enPie(e, q)) continue;
      const junto = todas.some((f) => f.actorId === q.id && f.escenaId === fo.escenaId && piesEntre(e, f, fo) <= 5);
      if (junto) return `${q.nombre.split(' ')[0]} junto al objetivo`;
    }
  }
  return null;
}
