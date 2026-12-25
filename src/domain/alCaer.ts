// Lo que gana alguien cuando un enemigo cae a 0 PV, sin que nadie lo apunte: Dark One's Blessing, Touch of Death (Long
// Death), Grim Harvest, la maldición del filo del Hexblade y Boon of Bloodshed. Mira qué ha cambiado cada acción, como
// ganaRecursos.ts, así que da igual de dónde venga el daño. Puro y repetible: los ids salen de la acción.

import type { Accion } from './acciones';
import { cambiarPv, fijarPvTemporales } from './personajes';
import { piesEntre } from './apuntar';
import { enTurnoDeCombate } from './economia';
import { edicionPj } from './ediciones';
import { fichaDeActor, fichasDe } from './fichas';
import { hoja } from './hoja';
import { deLaParty } from './movimiento';
import { doteDe, temporalesGanados } from './pasivasDote';
import { rasgoDe } from './pasivasNivel';
import { alMenos1, ESTE_TURNO, hastaTurno, marcaUsado, ventaja } from './piezasRasgo';
import { nivelDelRasgo } from './recetaTexto';
import { anotar } from './registro';
import { primerNombre } from './reglas';
import { norm } from './texto';
import { tipoDeActor } from './tiposCriatura';
import type { DatosConjuro, Estado, HabilidadPj, Instancia, Personaje, TarjetaLanzamiento } from './tipos';
import { aplicarEfecto } from './uso';

/** Corregir la ficha o deshacer no derriba a nadie. */
const NO_CUENTAN = /ficha|deshacer|rehacer|personaje|importar|retroceder|instancia/;
/** Con lo que un jugador ya cambia a otros: lo demás se lo rechazaría el servidor. */
const TOCAN_OTROS: ReadonlySet<string> = new Set<Accion['tipo']>(['dano-conjuro', 'lanzar-hechizo', 'usar-rasgo', 'terminar-turno']);

/** El efecto que deja Hexblade's Curse en el maldito (efectosRasgo.ts). */
export const MALDICION_FILO = 'Maldición del filo';

interface Origen { quien?: string; conjuro?: { nivel: number; habilidadId: string } }

const deTarjeta = (t: TarjetaLanzamiento, quien?: string): Origen => ({ ...(quien ? { quien } : {}), ...(!t.rasgo && t.nivelEspacio > 0 ? { conjuro: { nivel: t.nivelEspacio, habilidadId: t.habilidadId } } : {}) });

/** De quién es el daño que cuelga de esa entrada del registro y, si es de un conjuro, con qué nivel se lanzó. */
function deEntrada(e: Estado, id: string | undefined, vueltas = 0): Origen {
  const x = id && vueltas < 6 ? (e.registro ?? []).find((r) => r.id === id || (r.tipo === 'tirada' && r.tirada.id === id)) : undefined;
  if (x?.tipo === 'lanzamiento') return deTarjeta(x.lanzamiento, x.quien);
  if (x?.tipo === 'aplicacion') return deEntrada(e, x.respondeA ?? x.tiradaId, vueltas + 1);
  if (x?.tipo !== 'tirada') return {};
  const antes = deEntrada(e, x.respondeA, vueltas + 1);
  return antes.quien ? antes : { ...antes, ...(x.quien ?? x.tirada.quien ? { quien: x.quien ?? x.tirada.quien } : {}) };
}

function origenDe(e: Estado, a: Accion): Origen {
  if (a.tipo === 'usar-rasgo') return { quien: a.plan.personajeId };
  if (a.tipo === 'lanzar-hechizo') return a.plan.tarjeta ? deTarjeta(a.plan.tarjeta, a.plan.lanzadorId) : { quien: a.plan.lanzadorId };
  if (a.tipo === 'aplicar-dano' && a.peticion?.de) return { ...deEntrada(e, a.entradaId), quien: a.peticion.de };
  return 'entradaId' in a && typeof a.entradaId === 'string' ? deEntrada(e, a.entradaId) : 'entrada' in a && typeof a.entrada === 'object' ? deEntrada(e, a.entrada.id) : {};
}

const cae = (antes: Estado, despues: Estado, i: Instancia) => i.pvActual > 0 && !deLaParty(antes, i.id) && despues.instancias?.find((j) => j.id === i.id)?.pvActual === 0;

/** Pies entre los dos en el mapa donde está quien cae; null si no comparten mapa. */
function pies(e: Estado, caidoId: string, id: string): number | null {
  for (const f of fichasDe(e)) {
    const yo = f.actorId === caidoId ? fichaDeActor(e, f.escenaId, id) : undefined;
    if (yo) return piesEntre(e, yo, f);
  }
  return null;
}

export function alCaer(antes: Estado, despues: Estado, a: Accion): Estado {
  if (NO_CUENTAN.test(a.tipo) || antes.instancias === despues.instancias) return despues;
  const caidos = (antes.instancias ?? []).filter((i) => cae(antes, despues, i));
  if (!caidos.length) return despues;
  const de = origenDe(despues, a), rol = a.quien.rol;
  let r = despues;
  for (const { id } of despues.personajes) {
    const p = despues.personajes.find((x) => x.id === id)!;
    if (p.pvActual <= 0 || (rol?.tipo !== 'dm' && !(rol?.tipo === 'jugador' && rol.personajeId === id) && !TOCAN_OTROS.has(a.tipo))) continue;
    const dicho: string[] = [], suyo = de.quien === id;
    const temporales = (h: HabilidadPj, car: 'car' | 'sab') => {
      const n = temporalesGanados(p, alMenos1(hoja(r, p).mod[car] + nivelDelRasgo(p, h)));
      if (n <= (r.personajes.find((x) => x.id === id)!.pvTemporales ?? 0)) return; // no se suman: se queda con los que ya tenía
      r = fijarPvTemporales(r, id, n);
      dicho.push(`${n} PV temporales (${h.nombre})`);
    };
    const curar = (n: number, nombre: string) => {
      const x = r.personajes.find((q) => q.id === id)!.pvActual;
      r = cambiarPv(r, id, n).estado;
      const cura = r.personajes.find((q) => q.id === id)!.pvActual - x;
      if (cura > 0) dicho.push(`recupera ${cura} PV (${nombre})`);
    };

    // [2014] «when you reduce a hostile creature to 0 hit points»; [2024] «also […] if someone else reduces an enemy within 10 feet of you»
    const oscuro = rasgoDe(p, /^dark one'?s blessing$/);
    if (oscuro && (suyo || (edicionPj(r, p) === '2024' && caidos.some((c) => (pies(antes, c.id, id) ?? Infinity) <= 10)))) temporales(oscuro, 'car');
    // «When you reduce a creature within 5 feet of you to 0 hit points»: sin mapa, se le da
    const muerte = rasgoDe(p, /^touch of death$/);
    if (muerte && suyo && caidos.some((c) => (pies(antes, c.id, id) ?? 5) <= 5)) temporales(muerte, 'sab');
    // «Once per turn when you kill one or more creatures with a spell of 1st level or higher […] You don't gain this benefit for killing constructs or undead»
    const cosecha = rasgoDe(p, /^grim harvest$/);
    const usada = cosecha && marcaUsado(cosecha.nombre, cosecha.nombre);
    if (cosecha && suyo && de.conjuro && !p.efectos?.some((x) => x.nombre === usada) && caidos.some((c) => !['constructo', 'muerto viviente'].includes(tipoDeActor(antes, c.id) ?? ''))) {
      curar(de.conjuro.nivel * (esNigromancia(p, de.conjuro.habilidadId) ? 3 : 2), cosecha.nombre);
      if (enTurnoDeCombate(r, id)) r = aplicarEfecto(r, [id], { id: `ef-usado-${cosecha.id}`, nombre: usada!, modificadores: [], duracion: ESTE_TURNO });
    }
    // «If the cursed target dies, you regain hit points equal to your warlock level + your Charisma modifier (minimum of 1)»: lo mate quien lo mate
    const filo = rasgoDe(p, /^hexblade'?s curse$/);
    if (filo && caidos.some((c) => c.efectos?.some((x) => x.nombre === MALDICION_FILO && x.lanzadorId === id))) curar(alMenos1(nivelDelRasgo(p, filo) + hoja(r, p).mod.car), filo.nombre);
    // [2024] «When an enemy you can see is reduced to 0 Hit Points, you gain Advantage on the next attack roll you make before the end of your next turn»: el mismo
    // estado que deja su botón (efectosDotes.ts), por si cae uno que no está en el mapa
    if (doteDe(p, /^boon of bloodshed$/) && (suyo || (enTurnoDeCombate(r, id) && caidos.some((c) => pies(antes, c.id, id) !== null)))) {
      r = aplicarEfecto(r, [id], { id: `sangre-${a.id}-${id}`, nombre: 'Fortuna del asesino', modificadores: [ventaja('tu próximo ataque', 'ataque:cac', 'ataque:dist')], duracion: hastaTurno('fin', id), acabaAl: 'atacar' });
      dicho.push('ventaja en su siguiente ataque (Boon of Bloodshed)');
    }
    if (dicho.length) {
      const texto = dicho.join(' y ');
      r = anotar(r, { id: `cae-${a.id}-${id}`, fecha: a.fecha, autor: primerNombre(p.nombre), quien: id, tipo: 'accion', icono: 'efecto', texto: `${texto[0].toUpperCase()}${texto.slice(1)}` });
    }
  }
  return r;
}

const esNigromancia = (p: Personaje, habilidadId: string) => {
  const c: Pick<DatosConjuro, 'escuela'> | undefined = p.habilidades?.find((h) => h.id === habilidadId)?.conjuro;
  return norm(c?.escuela ?? '') === 'nigromancia';
};
