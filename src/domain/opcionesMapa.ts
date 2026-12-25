// Lo que cambia un ataque la opción de subclase de alguien, mirando el mapa y lo que ha pasado este turno: el lobo, el oso y
// el león de los bárbaros en Furia, y la defensa contra ataques múltiples del cazador. Lo usan apuntar.ts y ataqueCriatura.ts;
// los botones y las pasivas de esas opciones están en opcionesSubclase.ts y pasivasNivel.ts. Puro.

import { edicionPj, type Edicion } from './ediciones';
import { hostiles } from './movimiento';
import { aPies, CAZADOR, enFuria, lleva, opcionElegida, SALVAJE, TOTEM } from './opcionesSubclase';
import { enPie } from './pasivasClase';
import { conArmaduraPesada } from './reglas';
import type { Estado, Personaje } from './tipos';

/**
 * Lo que cambia ese ataque un bárbaro en Furia junto a alguien. El lobo: «your friends have advantage on melee attack rolls
 * against any creature within 5 feet of you» (2014; en 2024, cualquier ataque). El oso de nivel 14 (2014) y el león (2024): los
 * enemigos a 5 pies atacan con desventaja a quien no sea él ni tenga lo mismo.
 */
export function porLaFuria(e: Estado, atacanteId: string, objetivoId: string, o: { cac: boolean; escenaId?: string }): { vent: string[]; desv: string[] } {
  const vent: string[] = [], desv: string[] = [];
  for (const q of e.personajes) {
    if (!enFuria(q) || conArmaduraPesada(e, q.id) && edicionPj(e, q) === '2014' || !enPie(e, q)) continue;
    const quien = q.nombre.trim().split(/\s+/)[0];
    const lobo = lleva(q, SALVAJE.lobo) || (o.cac && !!opcionElegida(q, TOTEM.lobo));
    if (lobo && q.id !== atacanteId && !hostiles(e, q.id, atacanteId) && hostiles(e, q.id, objetivoId) && aPies(e, q.id, objetivoId, 5, o.escenaId)) vent.push(`${quien}: lobo`);
    if (guarda(q) && q.id !== objetivoId && hostiles(e, q.id, atacanteId) && !esGuarda(e, objetivoId) && aPies(e, q.id, atacanteId, 5, o.escenaId)) desv.push(`${quien}: ${lleva(q, SALVAJE.leon) ? 'león' : 'oso'}`);
  }
  return { vent: vent.slice(0, 1), desv: desv.slice(0, 1) };
}
const guarda = (q: Personaje) => lleva(q, SALVAJE.leon) || !!opcionElegida(q, TOTEM.osoFuria);
const esGuarda = (e: Estado, id: string) => e.personajes.some((q) => q.id === id && enFuria(q) && guarda(q));

/**
 * Multiattack Defense, cuando esa criatura ya le ha acertado este turno: en 2014, «+4 bonus to AC against all subsequent
 * attacks made by that creature for the rest of the turn»; en 2024, desventaja en sus demás ataques contra él.
 */
export function defensaMultiple(e: Estado, objetivoId: string, atacanteId: string): { ed: Edicion; nombre: string } | null {
  const p = e.personajes.find((x) => x.id === objetivoId), desde = e.encuentro?.activo ? e.encuentro.turnoDesde : undefined;
  if (!p || desde === undefined || !opcionElegida(p, CAZADOR.multiple)) return null;
  const dado = (e.registro ?? []).some((x) => x.fecha >= desde && x.tipo === 'lanzamiento' && x.lanzamiento.criatura === atacanteId && !!x.lanzamiento.ataques?.some((d) => d.actorId === objetivoId && d.impacta));
  return dado ? { ed: edicionPj(e, p), nombre: 'Multiattack Defense' } : null;
}
