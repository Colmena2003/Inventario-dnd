// Conjuros que no hacen daño a quien lleva cierta protección (auditoría de combate, 2026-12-31). Hoy, Magic Missile:
//   · [2014] Shield: «you take no damage from magic missile» · [2024] Shield: «you take no damage from Magic Missile».
//   · [2014] Brooch of Shielding: «you have immunity to damage from the magic missile spell» · [2024] «Immunity to damage
//     from the Magic Missile spell».
// El efecto de Shield sale del compendio con la nota «Inmune a Proyectil mágico» y el broche con la de pasivasObjeto.ts
// («Magic Missile no te hace daño»): se reconocen por esa nota o por el nombre del efecto, también en fichas de antes. Puro.

import { actorDe, instancia, modsCriatura } from './actor';
import { plantillaDe } from './plantilla';
import { hoja } from './hoja';
import type { Estado, Modificador } from './tipos';
import { norm } from './texto';

/** El conjuro, por su nombre en inglés (el motivo de su daño empieza por él), y lo que protege de él. */
const PROTEGE: { conjuro: string; efectos: RegExp; nota: RegExp }[] = [
  { conjuro: 'magic missile', efectos: /^shield$/, nota: /proyectil magico|magic missile/ },
];

/** Si ese conjuro no le hace daño, de dónde le viene (el efecto o el objeto); si no, null. */
export function protegidoDeConjuro(e: Estado, actorId: string, conjuro: string): string | null {
  if (!conjuro) return null;
  const regla = PROTEGE.find((x) => x.conjuro === norm(conjuro));
  if (!regla) return null;
  const p = e.personajes.find((x) => x.id === actorId);
  const i = p ? undefined : instancia(e, actorId);
  if (!p && !(i && actorDe(e, actorId))) return null;
  const efectos = (p ?? i)?.efectos ?? [];
  const porNombre = efectos.find((ef) => regla.efectos.test(norm(ef.nombre)));
  if (porNombre) return porNombre.nombre;
  const mods: (Modificador & { origen: string })[] = p ? hoja(e, p).mods : modsCriatura(plantillaDe(e, i!), i!);
  const m = mods.find((x) => x.objetivo === 'nota' && regla.nota.test(norm(x.texto ?? '')));
  return m ? m.origen : null;
}
