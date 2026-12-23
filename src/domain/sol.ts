// [5e] La sensibilidad al sol. El Máster dice en «Visión y luz» si a la escena le da el sol de lleno (una cueva o un interior,
// no) y entonces los ataques de quien es sensible van con desventaja, solos: el drow de Lolth, los kóbolds, los vampiros…
// Lo de Percepción visual se queda en la ficha como aviso: la app no sabe si una prueba depende de la vista.

import { plantillaDe } from './actor';
import { escena as escenaPorId, type Escena } from './escenas';
import { rasgoRacial } from './pasivasRaza';
import { segundosDe } from './reloj';
import { norm } from './texto';
import type { Estado } from './tipos';
import { nivelAmbiente } from './vision';

/** ¿Le da el sol ahora? Con la visión encendida, solo si es de día: de noche o en penumbra no hay sol que valga. */
export const daElSol = (e: Estado, x: Pick<Escena, 'sol' | 'vision'> | undefined): boolean =>
  !!x?.sol && (!x.vision || nivelAmbiente(x.vision.ambiente, segundosDe(e)) === 'brillante');

/** «While in sunlight, … has disadvantage on attack rolls» (o en todas las pruebas con d20), con el nombre que sea. */
const AL_SOL = /\bin sunlight\b[^.]*disadvantage on [^.]*(?:attack rolls|d20 tests)/i;

/** El rasgo por el que ataca con desventaja al sol; null si no lo tiene o algo se lo quita. */
export function sensibleAlSol(e: Estado, actorId: string): string | null {
  const p = e.personajes.find((x) => x.id === actorId);
  if (p) {
    const rasgo = rasgoRacial(p, /^sunlight sensitivity$/);
    // Knave's Eye Patch: «If you have the Sunlight Sensitivity trait, you are unaffected by the trait»
    const parche = rasgo && e.objetos.some((o) => /^knave's eye patch$/.test(norm(o.nombre)) && o.propietario.tipo === 'personaje' && o.propietario.id === actorId && !!o.equipadoEn && (!o.requiereSintonizacion || !!o.sintonizado));
    return parche ? null : rasgo;
  }
  const i = e.instancias?.find((x) => x.id === actorId), c = i && plantillaDe(e, i);
  const h = c?.habilidades?.find((x) => AL_SOL.test(x.descripcion ?? ''));
  return h ? (/^sunlight/i.test(h.nombre ?? '') ? h.nombre! : 'Sunlight Hypersensitivity') : null;
}

/** La desventaja de sus ataques en esa escena (o en la que esté, si no se dice), para el rótulo de la tirada. */
export function desventajaAlSol(e: Estado, actorId: string, escenaId?: string): string | null {
  const id = escenaId ?? (e.fichas?.some((f) => f.escenaId === e.mesa?.activa && f.actorId === actorId) ? e.mesa?.activa : e.fichas?.find((f) => f.actorId === actorId)?.escenaId);
  return daElSol(e, escenaPorId(e, id)) ? sensibleAlSol(e, actorId) : null;
}
