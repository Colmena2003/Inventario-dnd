// Las zonas de los conjuros en las que no se ve: la oscuridad mágica, la niebla y los muros opacos. Quien está dentro ni ve ni es
// visto, y a través de ellas tampoco: atacar así va con desventaja y a quien no te ve, con ventaja (apuntar.ts, por `veA`), y sirve
// para esconderse. Cuenta aunque la escena no tenga la visión encendida. Leído del texto de cada conjuro en las dos ediciones. Puro.
//   · «its area is heavily obscured» (Fog Cloud, Cloudkill, Stinking Cloud…);
//   · «A creature with darkvision can't see through this darkness» (Darkness), «creatures fully within the area are blinded» (Hadar);
//   · «The wall is opaque» (Wall of Fire), «The wall blocks line of sight» (Wall of Thorns).
// Storm of Vengeance no está: solo oscurece desde su quinto asalto.

import { areasEnEscena, dentro, plantillaViva, type Punto } from './areasMesa';
import { casillasDe, type Ficha } from './fichas';
import { piesEntre } from './pasivasClase';
import { actorDe, instancia } from './actor';
import { plantillaDe } from './plantilla';
import { norm } from './texto';
import type { Estado } from './tipos';
import { sentidosDe } from './vision';

/** `magica`: la atraviesa quien ve en la oscuridad mágica. `vacio`: ciega dentro, sin luz que valga. `tapa`: niebla, humo o un muro. */
type Opaca = 'magica' | 'vacio' | 'tapa';
const ZONAS: Record<string, Opaca> = {
  darkness: 'magica', 'maddening darkness': 'magica', 'dark star': 'magica', 'hunger of hadar': 'vacio',
  'fog cloud': 'tapa', cloudkill: 'tapa', 'incendiary cloud': 'tapa', 'sleet storm': 'tapa', 'stinking cloud': 'tapa',
  'wall of fire': 'tapa', 'wall of light': 'tapa', 'wall of sand': 'tapa', 'wall of thorns': 'tapa', 'prismatic wall': 'tapa',
};
export const zonaOpaca = (nombre: string): Opaca | undefined => ZONAS[norm(nombre)];

/** «You can see normally in darkness, both magical and nonmagical, to a distance of 120 feet». */
const VISTA_DIABLO = 120;
/** Hasta dónde ve en la oscuridad mágica, en pies: Devil's Sight de la bruja y el de los diablos («Magical darkness doesn't impede the devil's darkvision»). */
function veEnMagica(e: Estado, id: string): number {
  const p = e.personajes.find((x) => x.id === id);
  if (p) return (p.habilidades ?? []).some((h) => !h.conjuro && /(?:^|: )devil's sight$/.test(norm(h.nombre))) ? VISTA_DIABLO : 0;
  const i = instancia(e, id);
  return i && plantillaDe(e, i)?.habilidades.some((h) => /magical darkness doesn['’]t impede/i.test(h.descripcion ?? '')) ? sentidosDe(e, id).oscuridad ?? 0 : 0;
}

/** «causing you to become heavily obscured to others» (Shadow of Moil): lo lleva encima, vaya donde vaya. */
const oscurecido = (e: Estado, id: string) => actorDe(e, id)?.efectos.find((x) => norm(x.nombre) === 'shadow of moil')?.nombre;

/** La zona que le impide a uno ver al otro, por su nombre, o null si ninguna. Los dos, en la misma escena. */
export function zonaQueTapa(e: Estado, yo: Ficha, el: Ficha): string | null {
  const zonas = areasEnEscena(e, yo.escenaId).filter((x) => zonaOpaca(x.efecto.nombre));
  const suyo = oscurecido(e, el.actorId);
  if (!zonas.length && !suyo) return null;
  const s = sentidosDe(e, yo.actorId), pies = piesEntre(e, yo, el);
  if (s.ciega && pies <= s.ciega) return null;
  if (suyo) return suyo;
  const centro = (f: Ficha): Punto & { z: number } => { const t = casillasDe(e, f); return { x: f.x + t.ancho / 2, y: f.y + t.alto / 2, z: (f.altura ?? 0) / 5 }; };
  const a = centro(yo), b = centro(el), n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * 5));
  for (const { actorId, efecto, area } of zonas) {
    const que = zonaOpaca(efecto.nombre)!;
    // La suya, si la lanzó con sus sombras (Eyes of the Dark, Shadow Arts de 2024), no le tapa
    if (area.veDentro && actorId === yo.actorId) continue;
    if (que === 'magica' && ((s.verdadera && pies <= s.verdadera) || pies <= veEnMagica(e, yo.actorId))) continue;
    const p = plantillaViva(e, actorId, area);
    for (let k = 0; k <= n; k++) if (dentro(p, a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n, a.z + ((b.z - a.z) * k) / n)) return efecto.nombre;
  }
  return null;
}
