// Quien golpea a ciertas criaturas y a quien lleva ciertos conjuros recibe daño sin que nadie gaste nada: el cuerpo ardiente del
// azer, Fire Shield, Armor of Agathys, Shadow of Moil, Death Armor… Vale en los dos sentidos: la criatura que da a un personaje
// (ataqueCriatura.ts) y el personaje que da a una criatura (`conRepresalias`: los dados se tiran al atacar y viajan en su tarjeta;
// trasGolpe.ts los aplica si impacta). Lo que pide reacción no está aquí: contraataque.ts. Puro.

import { actorDe, ajustarDano, instancia, plantillaDe, tipoDano } from './actor';
import { crearTirada, estiloDe, parsearFormula, total } from './dados';
import { seApagaAlGolpe } from './defensaCriatura';
import { hoja } from './hoja';
import { fichaDeActor } from './fichas';
import { disparosDe } from './fichaCriatura';
import { doteDe } from './pasivasDote';
import { piesEntre } from './pasivasClase';
import type { DevuelveGolpe, EfectoTemporal, EntradaRegistro, Estado } from './tipos';
import type { AlImpactar } from './trasGolpe';

export interface Represalia { nombre: string; dados: string; tipo?: string; /** El efecto que lo gasta por este turno, y quién lo lleva. */ gasta?: { actorId: string; efectoId: string } }

/** A cuántos pies están en la escena donde estén los dos; undefined si no están. */
function piesDe(e: Estado, a: string, b: string): number | undefined {
  for (const f of (e.fichas ?? []).filter((x) => x.actorId === a)) {
    const el = fichaDeActor(e, f.escenaId, b);
    if (el) return piesEntre(e, f, el);
  }
  return undefined;
}

const gastado = (e: Estado, ef: EfectoTemporal) => ef.devolvio !== undefined && ef.devolvio === e.encuentro?.turnoDesde;

/** Lo que recibe `atacanteId` por haber dado a `objetivoId`. */
export function represaliasContra(e: Estado, atacanteId: string, objetivoId: string, golpe: { cac: boolean }): Represalia[] {
  const el = actorDe(e, objetivoId);
  if (!el || atacanteId === objetivoId) return [];
  const pies = piesDe(e, atacanteId, objetivoId), r: Represalia[] = [];
  const vale = (d: Pick<DevuelveGolpe, 'cac' | 'pies'>) => (!d.cac || golpe.cac) && (!d.pies || pies === undefined || pies <= d.pies);
  const p = e.personajes.find((x) => x.id === objetivoId), i = instancia(e, objetivoId);
  for (const ef of el.efectos) {
    const d = ef.devuelve;
    if (!d || !vale(d) || (d.conPvTemp && !((p ?? i)?.pvTemporales ?? 0)) || (d.unaVez && gastado(e, ef))) continue;
    r.push({ nombre: ef.nombre, dados: d.dados, tipo: d.tipo, ...(d.unaVez ? { gasta: { actorId: objetivoId, efectoId: ef.id } } : {}) });
  }
  // Las criaturas que queman a quien las golpea: «hits it with a melee attack while within 5 feet of it»
  if (i) for (const x of disparosDe(plantillaDe(e, i), 'al-recibir-dano')) if (x.formula && !x.cura && vale({ cac: true, ...(x.pies ? { pies: x.pies } : {}) })) r.push({ nombre: x.nombre, dados: x.formula, ...(x.tipo ? { tipo: tipoDano(x.tipo) } : {}) });
  // [2024] Shadowmoor Hexer: «When a creature that you've cursed with Hex hits you with an attack roll, the creature takes Psychic damage equal to your Proficiency Bonus»
  const hexer = p && doteDe(p, /^shadowmoor hexer$/), hex = hexer && actorDe(e, atacanteId)?.efectos.find((ef) => /^hex$/i.test(ef.nombre) && ef.lanzadorId === objetivoId);
  if (hexer && hex && !gastado(e, hex)) r.push({ nombre: hexer.nombre, dados: String(hoja(e, p).competencia.total), tipo: 'psíquico', gasta: { actorId: atacanteId, efectoId: hex.id } });
  return r;
}

/** Ese efecto ya ha devuelto el golpe este turno («once per turn»). Fuera del combate no hay turnos que contar. */
export function gastarRepresalia(e: Estado, g: { actorId: string; efectoId: string }): Estado {
  const turno = e.encuentro?.turnoDesde;
  if (turno === undefined) return e;
  const marca = <T extends { id: string; efectos?: EfectoTemporal[] }>(x: T): T =>
    (x.id === g.actorId && x.efectos?.some((ef) => ef.id === g.efectoId) ? { ...x, efectos: x.efectos.map((ef) => (ef.id === g.efectoId ? { ...ef, devolvio: turno } : ef)) } : x);
  return { ...e, personajes: e.personajes.map(marca), ...(e.instancias ? { instancias: e.instancias.map(marca) } : {}) };
}

/** El ataque de un personaje, con lo que recibirá si da: los dados se tiran ahora y viajan en la tarjeta. */
export function conRepresalias(e: Estado, x: EntradaRegistro, generar?: (caras: number) => number): EntradaRegistro {
  if (x.tipo !== 'tirada' || x.respondeA || !x.quien || x.objetivos?.length !== 1) return x;
  const yo = e.personajes.find((p) => p.id === x.quien);
  // Un arma, o un conjuro que ataca: con el alcance que lleva su tarjeta
  const arma = x.ataque, conjuro = !arma && /· ataque/i.test(x.tirada.motivo ?? '');
  if (!yo || (!arma && !conjuro)) return x;
  const cac = arma ? arma.ranura !== 'distancia' : /^(?:toque|5 pies)/i.test(x.alcance ?? '');
  const l = represaliasContra(e, yo.id, x.objetivos[0], { cac }).flatMap((r): AlImpactar[] => {
    const f = parsearFormula(r.dados);
    if (!f) return [];
    const n = Math.max(0, total(crearTirada({ quien: yo.id, nombre: yo.nombre, estilo: estiloDe(yo), seleccion: f.seleccion, modificador: f.modificador, motivo: r.nombre }, generar)));
    const dano = ajustarDano(actorDe(e, yo.id)!, n, r.tipo, true).dano;
    return [{ nombre: r.nombre, alAtacante: true, ...(r.gasta ? { gasta: r.gasta } : {}), consecuencia: { dano, cambios: [`Recibe ${dano} de daño${r.tipo ? ` de ${r.tipo}` : ''} (${r.dados})`] } }];
  });
  // Displacement (2014): el golpe que le da la deja a la vista
  const apaga = seApagaAlGolpe(e, x.objetivos[0]);
  if (apaga) l.push({ nombre: apaga.nombre, consecuencia: { efectos: [apaga.efecto], cambios: ['Se le ve hasta el final de su próximo turno'] } });
  return l.length ? { ...x, alImpactar: [...(x.alImpactar ?? []), ...l] } : x;
}
