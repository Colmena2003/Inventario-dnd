// [5e] La sensibilidad al sol. El Máster dice en «Visión y luz» si a la escena le da el sol de lleno (una cueva o un interior,
// no) y pinta las casillas que quedan a la sombra; entonces los ataques de quien es sensible van con desventaja, solos: el drow
// de Lolth, los kóbolds, los vampiros… Las criaturas que además la tienen en sus pruebas o salvaciones, también. La de
// Percepción solo vale con la vista, y eso no lo sabe la app: se ofrece al tirarla, ya marcada, y se quita con un clic.

import { plantillaDe } from './actor';
import { marcar, type Valor } from './efectos';
import { escena as escenaPorId, type Escena } from './escenas';
import { casillasDe, fichaDeActor } from './fichas';
import { celdasDe } from './movimiento';
import { rasgoRacial } from './pasivasRaza';
import { segundosDe } from './reloj';
import { norm } from './texto';
import type { Estado } from './tipos';
import { nivelAmbiente } from './vision';
import { luzDe } from './visionMesa';

/** ¿Le da el sol ahora? Con la visión encendida, solo si es de día: de noche o en penumbra no hay sol que valga. */
export const daElSol = (e: Estado, x: Pick<Escena, 'sol' | 'vision'> | undefined): boolean =>
  !!x?.sol && (!x.vision || nivelAmbiente(x.vision.ambiente, segundosDe(e)) === 'brillante');

/** ¿Le da el sol a ese actor en esa escena? Está a la sombra si lo están todas las casillas que ocupa; sin ficha, no se sabe y cuenta el sol. */
export function leDaElSol(e: Estado, actorId: string, escenaId: string | undefined): boolean {
  const x = escenaPorId(e, escenaId);
  if (!daElSol(e, x)) return false;
  const f = x!.sombra?.length ? fichaDeActor(e, x!.id, actorId) : undefined;
  if (!f) return true;
  const sombra = celdasDe(x!.sombra!);
  return [...celdasDe([{ x: f.x, y: f.y, ...casillasDe(e, f) }])].some((c) => !sombra.has(c));
}

const escenaDe = (e: Estado, actorId: string) =>
  (e.fichas?.some((f) => f.escenaId === e.mesa?.activa && f.actorId === actorId) ? e.mesa?.activa : e.fichas?.find((f) => f.actorId === actorId)?.escenaId);

/** «While in sunlight, … has disadvantage on attack rolls» (o en todas las pruebas con d20), con el nombre que sea. */
const AL_SOL = /\bin sunlight\b[^.]*disadvantage on [^.]*(?:attack rolls|d20 tests)/i;
/** Lo que dice de sus pruebas y salvaciones, si es algo más que la Percepción. */
const PRUEBAS = /\bin sunlight\b[^.]*disadvantage on [^.]*(?:ability checks|d20 tests)/i;
const SALVACIONES = /\bin sunlight\b[^.]*disadvantage on [^.]*(?:saving throws|d20 tests)/i;
const PERCEPCION = /\bin sunlight\b[^.]*disadvantage on [^.]*\(perception\)|\(perception\) checks that rely on sight/i;

interface Sensible { nombre: string; texto: string }
function rasgoDelSol(e: Estado, actorId: string): Sensible | null {
  const p = e.personajes.find((x) => x.id === actorId);
  if (p) {
    const rasgo = rasgoRacial(p, /^sunlight sensitivity$/);
    // Knave's Eye Patch: «If you have the Sunlight Sensitivity trait, you are unaffected by the trait»
    const parche = rasgo && e.objetos.some((o) => /^knave's eye patch$/.test(norm(o.nombre)) && o.propietario.tipo === 'personaje' && o.propietario.id === actorId && !!o.equipadoEn && (!o.requiereSintonizacion || !!o.sintonizado));
    return parche || !rasgo ? null : { nombre: rasgo, texto: p.habilidades!.map((h) => (h.tipo === 'raza' ? h.descripcion ?? '' : '')).join('\n') };
  }
  const i = e.instancias?.find((x) => x.id === actorId), c = i && plantillaDe(e, i);
  const h = c?.habilidades?.find((x) => AL_SOL.test(x.descripcion ?? ''));
  return h ? { nombre: /^sunlight/i.test(h.nombre ?? '') ? h.nombre! : 'Sunlight Hypersensitivity', texto: h.descripcion! } : null;
}

const A_PLENO_SOL = 'a pleno sol', CON_LUZ = 'con luz brillante';
/** Light Sensitivity: «While in bright light, … has disadvantage on attack rolls» (y en Percepción con la vista o, el demonio de 2024, en todas las pruebas). */
const CON_LUZ_BRILLANTE = /\bin bright light\b[^.]*disadvantage on /i;
/** El rasgo de quien no soporta la luz brillante, si le da ahora: la de la escena con la visión encendida, una antorcha cerca o el sol. */
function rasgoDeLaLuz(e: Estado, actorId: string, escenaId: string | undefined): Sensible | null {
  const i = e.instancias?.find((x) => x.id === actorId), h = i && plantillaDe(e, i)?.habilidades?.find((x) => x.tipo === 'rasgo' && CON_LUZ_BRILLANTE.test(x.descripcion ?? ''));
  return h && (luzDe(e, actorId, escenaId) ?? (leDaElSol(e, actorId, escenaId) ? 'brillante' : null)) === 'brillante' ? { nombre: h.nombre || 'Light Sensitivity', texto: h.descripcion! } : null;
}

/** «The vampire takes 20 radiant damage when it starts its turn in sunlight»: lo que le quema ahora, o null. */
export function quemaElSol(e: Estado, instanciaId: string): { habilidadId: string; formula: string } | null {
  const i = e.instancias?.find((x) => x.id === instanciaId);
  for (const h of (i && plantillaDe(e, i)?.habilidades) ?? []) {
    const m = h.tipo === 'rasgo' ? /takes (\d+) radiant damage (?:when|if) it starts its turn in sunlight/i.exec(h.descripcion ?? '') : null;
    if (m) return leDaElSol(e, instanciaId, escenaDe(e, instanciaId)) ? { habilidadId: h.id, formula: m[1] } : null;
  }
  return null;
}
/** ¿Está al sol, en la escena donde está? Un vampiro al sol no regenera. */
export const estaAlSol = (e: Estado, actorId: string): boolean => leDaElSol(e, actorId, escenaDe(e, actorId));

/** El rasgo por el que ataca con desventaja al sol; null si no lo tiene o algo se lo quita. */
export const sensibleAlSol = (e: Estado, actorId: string): string | null => rasgoDelSol(e, actorId)?.nombre ?? null;

/** «…when you, the target of your attack, or whatever you are trying to perceive is in direct sunlight» (Lolth-Sworn): vale que le dé a uno de los dos. */
const O_AL_OBJETIVO = /when you, the target of (?:your|the) attack,/i;

/** La desventaja de sus ataques en esa escena (o en la que esté, si no se dice), para el rótulo de la tirada. */
export function desventajaAlSol(e: Estado, actorId: string, escenaId?: string, objetivoId?: string): string | null {
  const id = escenaId ?? escenaDe(e, actorId), luz = rasgoDeLaLuz(e, actorId, id);
  if (luz && /\battack rolls\b/i.test(luz.texto)) return `${luz.nombre}: ${CON_LUZ}`;
  if (!daElSol(e, escenaPorId(e, id))) return null;
  const r = rasgoDelSol(e, actorId);
  return r && (leDaElSol(e, actorId, id) || (!!objetivoId && O_AL_OBJETIVO.test(r.texto) && leDaElSol(e, objetivoId, id))) ? `${r.nombre}: ${A_PLENO_SOL}` : null;
}

/** El rótulo de la desventaja en Percepción si depende de la vista; null si no lo tiene o no le da el sol. */
export function percepcionAlSol(e: Estado, actorId: string): string | null {
  const id = escenaDe(e, actorId), luz = rasgoDeLaLuz(e, actorId, id);
  if (luz && PERCEPCION.test(luz.texto)) return `${luz.nombre}: ${CON_LUZ}`;
  if (!daElSol(e, escenaPorId(e, id))) return null;
  const r = rasgoDelSol(e, actorId);
  return r && PERCEPCION.test(r.texto) && !PRUEBAS.test(r.texto) && leDaElSol(e, actorId, id) ? `${r.nombre}: ${A_PLENO_SOL}` : null;
}

/** La Percepción con esa desventaja, si la hay. */
export const conSol = (v: Valor, rasgo: string | null): Valor => (rasgo ? marcar(v, 'desv', rasgo) : v);

/** Las pruebas o las salvaciones de una criatura con desventaja al sol (vampiros, espectros, sombras…): el rótulo, o null. */
export function criaturaAlSol(e: Estado, instanciaId: string, tipo: 'habilidad' | 'salvacion'): string | null {
  const id = escenaDe(e, instanciaId), luz = rasgoDeLaLuz(e, instanciaId, id);
  if (luz && tipo === 'habilidad' && /\bability checks\b/i.test(luz.texto)) return `${luz.nombre}: ${CON_LUZ}`;
  if (!daElSol(e, escenaPorId(e, id))) return null;
  const r = rasgoDelSol(e, instanciaId);
  return r && (tipo === 'habilidad' ? PRUEBAS : SALVACIONES).test(r.texto) && leDaElSol(e, instanciaId, id) ? `${r.nombre}: ${A_PLENO_SOL}` : null;
}
