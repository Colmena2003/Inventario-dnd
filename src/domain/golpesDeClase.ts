// Lo que un ataque deja solo, sin que nadie lo apunte, por los rasgos de quien ataca:
//   · si impacta con un arma: Eldritch Strike (su siguiente salvación contra tus conjuros, con desventaja) y las maestrías de
//     2024 que no piden decidir nada: Vex, Sap y Slow;
//   · si falla: Studied Attacks (2024), ventaja en tu siguiente ataque contra esa criatura.
// Y la desventaja que tiene alguien al salvar contra los conjuros de otro: Eldritch Strike y Magical Ambush.
// Solo en combate: fuera de él no hay turnos que digan cuándo se acaban. Puro y repetible: los ids salen del ataque.

import type { Accion } from './acciones';
import { actorDe } from './actor';
import { condicionDe } from './condiciones';
import { criticoDe } from './dados';
import { enTurnoDeCombate, escondido } from './economia';
import { edicionDeActor, edicionPj } from './ediciones';
import { reglaDeConjuro } from './efectosConjuro';
import { resolucionDe } from './efectosAtaque';
import { maestriaDeArma } from './maestrias';
import { rasgoDe } from './pasivasNivel';
import { desventaja, hastaTurno, nota } from './piezasRasgo';
import { anotar } from './registro';
import { primerNombre } from './reglas';
import { norm } from './texto';
import type { AlImpactar } from './trasGolpe';
import type { EfectoTemporal, EntradaRegistro, Estado, Personaje } from './tipos';
import { aplicarEfecto, quitarEfectosSi } from './uso';

type Ataque = Extract<EntradaRegistro, { tipo: 'tirada' }>;

const deja = (x: Ataque, p: Personaje, nombre: string, cambio: string, ef: Pick<EfectoTemporal, 'duracion' | 'modificadores'> & Partial<EfectoTemporal>): AlImpactar =>
  ({ nombre, consecuencia: { efectos: [{ id: `${x.id}-${nombre.toLowerCase().replace(/ /g, '-')}`, nombre, origen: primerNombre(p.nombre), lanzadorId: p.id, ...ef }], cambios: [cambio] } });

/** Lo que deja ese ataque con arma en su objetivo si da. */
export function dejaElGolpe(e: Estado, x: Ataque): AlImpactar[] {
  const p = e.personajes.find((q) => q.id === x.quien);
  if (!p || !x.ataque || x.objetivos?.length !== 1 || !enTurnoDeCombate(e, p.id)) return [];
  const r: AlImpactar[] = [];
  // [2014 y 2024] «that creature has disadvantage on the next saving throw it makes against a spell you cast before the end of your next turn»
  const eldritch = rasgoDe(p, /^eldritch strike$/);
  if (eldritch) {
    r.push(deja(x, p, eldritch.nombre, `Desventaja en su siguiente salvación contra un conjuro de ${primerNombre(p.nombre)}`, {
      duracion: hastaTurno('fin', p.id), contra: { salvaPeor: true, unaVez: true }, modificadores: [nota(`Desventaja en su siguiente salvación contra un conjuro de ${primerNombre(p.nombre)}`)],
    }));
  }
  const arma = e.objetos.find((o) => o.id === x.ataque!.objetoId);
  switch (arma ? maestriaDeArma(p, arma) : null) {
    case 'Vex':
      r.push(deja(x, p, 'Vex', `${primerNombre(p.nombre)} tiene ventaja en su siguiente ataque contra él`, { duracion: hastaTurno('fin', p.id), contra: { ventaja: true, unaVez: true }, modificadores: [] }));
      break;
    case 'Sap':
      r.push(deja(x, p, 'Sap', 'Desventaja en su siguiente ataque', { duracion: hastaTurno('inicio', p.id), acabaAl: 'atacar', modificadores: [desventaja('su siguiente ataque', 'ataque')] }));
      break;
    case 'Slow':
      // «If the creature is hit more than once by weapons that have this property, the Speed reduction doesn't exceed 10 feet»: el efecto se sustituye
      r.push(deja(x, p, 'Slow', '−10 pies de velocidad', { duracion: hastaTurno('inicio', p.id), modificadores: [{ objetivo: 'velocidad', valor: -10 }] }));
      break;
    default:
  }
  return r;
}

const idEstudio = (ataqueId: string) => `${ataqueId}-studied-attacks`;

/**
 * Un conjuro que solo sigue si su ataque da (Ray of Enfeeblement y Witch Bolt de 2014, `acabaSiFalla`): con el fallo se acaba la
 * concentración y el objetivo deja de llevar su marca. El Witch Bolt de 2024 sigue, «even if the first attack missed».
 */
function acabaSiFalla(e: Estado, x: Ataque): Estado {
  const quien = actorDe(e, x.quien ?? '');
  const ef = actorDe(e, x.objetivos![0])?.efectos.find((y) => y.concentracion && y.lanzamientoId && y.lanzadorId === x.quien && x.tirada.motivo?.startsWith(y.nombre));
  if (!quien || !ef || !reglaDeConjuro(ef.nombre, edicionDeActor(e, quien.id))?.acabaSiFalla) return e;
  return anotar(quitarEfectosSi(e, (_, y) => y.lanzamientoId === ef.lanzamientoId), {
    id: `${x.id}-se-acaba`, fecha: x.fecha, autor: primerNombre(quien.nombre), quien: quien.id, tipo: 'mensaje', emote: true, texto: `deja de concentrarse: ${ef.nombre} no ha dado`,
  } as EntradaRegistro);
}

/** Lo que pasa cuando un ataque contra uno falla. */
export function trasFallar(e: Estado, ataqueId: string | undefined): Estado {
  const lista = e.registro ?? [], x = lista.find((y) => y.id === ataqueId);
  if (x?.tipo !== 'tirada' || x.objetivos?.length !== 1 || resolucionDe(lista, x.id, criticoDe(x.tirada))?.impacta !== false) return e;
  return acabaSiFalla(estudiar(e, x), x);
}

/** [2024] Studied Attacks: «if you make an attack roll against a creature and miss, you have Advantage on your next attack roll against that creature before the end of your next turn». */
function estudiar(e: Estado, x: Ataque): Estado {
  const p = e.personajes.find((q) => q.id === x.quien);
  const rasgo = p && edicionPj(e, p) === '2024' && rasgoDe(p, /^studied attacks$/);
  if (!p || !rasgo || !enTurnoDeCombate(e, p.id) || !actorDe(e, x.objetivos![0])) return e;
  return aplicarEfecto(e, [x.objetivos![0]], {
    id: idEstudio(x.id), nombre: rasgo.nombre, origen: primerNombre(p.nombre), lanzadorId: p.id, duracion: hastaTurno('fin', p.id), contra: { ventaja: true, unaVez: true }, modificadores: [],
  });
}

/** El fallo ya no lo es (Master Duelist, Stroke of Luck sobre un 1): lo que dejó se va. */
export const yaNoFalla = (e: Estado, ataqueId: string): Estado => quitarEfectosSi(e, (_, ef) => ef.id === idEstudio(ataqueId));

// ── Salvar peor contra los conjuros de alguien ───────────────────────

const invisible = (e: Estado, id: string) => !!actorDe(e, id)?.condiciones.some((c) => condicionDe(c) === 'invisible');

/** Por qué ese objetivo tira con desventaja su salvación contra un conjuro de ese lanzador, si la tira así. */
export function desventajaContraConjurosDe(e: Estado, lanzadorId: string, objetivoId: string): string | undefined {
  const marca = actorDe(e, objetivoId)?.efectos.find((ef) => ef.contra?.salvaPeor && ef.lanzadorId === lanzadorId);
  if (marca) return marca.nombre;
  const p = e.personajes.find((q) => q.id === lanzadorId);
  // [2014] «if you are hidden from a creature when you cast a spell on it»; [2024] «if you have the Invisible condition»
  const emboscada = p && lanzadorId !== objetivoId && rasgoDe(p, /^magical ambush$/);
  if (emboscada && (escondido(e, lanzadorId) || (edicionPj(e, p) === '2024' && invisible(e, lanzadorId)))) return emboscada.nombre;
  return undefined;
}

/** Ya ha salvado (o le toca hacerlo) contra un conjuro suyo: la desventaja que era para una sola se gasta. */
export const gastarSalvaPeor = (e: Estado, lanzadorId: string, objetivos: readonly string[]): Estado =>
  (objetivos.length ? quitarEfectosSi(e, (q, ef) => !!ef.contra?.salvaPeor && !!ef.contra.unaVez && ef.lanzadorId === lanzadorId && objetivos.includes(q.id)) : e);

// ── Romper la concentración ──────────────────────────────────────────

/** Mage Slayer, en las dos ediciones. */
export const MATAMAGOS = /^(?:mage slayer|matamagos)$/;

/**
 * [2014 y 2024] «When you damage a creature that is concentrating, it has disadvantage on the saving throw it makes to maintain its
 * concentration». El nombre de la dote, si quien ha hecho el daño la tiene.
 */
export function rompeConcentracion(e: Estado, autorId: string | undefined, objetivoId: string): string | undefined {
  const p = autorId && autorId !== objetivoId ? e.personajes.find((q) => q.id === autorId) : undefined;
  return p?.habilidades?.find((h) => MATAMAGOS.test(norm(h.nombre)))?.nombre;
}

/** Quién ha hecho el daño de esa acción: quien tiró, o quien lanzó el conjuro. */
export function autorDelDano(e: Estado, a: Accion): string | undefined {
  if (a.tipo === 'dano-conjuro') return a.personajeId;
  if (a.tipo !== 'aplicar-dano') return undefined;
  const x = (e.registro ?? []).find((y) => y.id === a.entradaId), hecha = x?.tipo === 'aplicacion' ? x : undefined;
  const tiradaId = a.peticion?.tiradaId ?? hecha?.tiradaId;
  return a.peticion?.de ?? hecha?.de ?? (tiradaId ? (e.registro ?? []).find((y) => y.tipo === 'tirada' && y.tirada.id === tiradaId)?.quien : undefined);
}
