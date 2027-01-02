// Lo que deja un golpe de criatura además del daño y las condiciones, hasta un turno o mientras dure una maldición o una condición: frena («the target's Speed decreases by 10
// feet until…»), quita la reacción, impide curarse, da desventaja o deja al descubierto («the next attack roll made against the
// target … has Advantage»). Se lee del texto, así que vale también para las fichas guardadas. Puro.

import { actorDe } from './actor';
import { condicionDe } from './condiciones';
import { SIN_RECURSO } from './describir';
import { desventaja, hastaTurno, nota } from './piezasRasgo';
import type { Caracteristica, Duracion, EfectoTemporal, Estado, HabilidadCriatura, Modificador } from './tipos';
import { aplicarEfecto } from './uso';
import type { DetalleGolpe } from './ventanaRespuesta';

export interface Secuela {
  /** Cuándo la deja: si el ataque da, si falla la salvación o en los dos casos («Failure or Success»). */
  cuando: 'impacta' | 'falla' | 'siempre';
  modificadores: Modificador[];
  contra?: EfectoTemporal['contra'];
  /** Se gasta con su siguiente ataque. */
  unAtaque?: true;
  /** Hasta qué momento de un turno… */
  momento?: 'inicio' | 'fin';
  /** El turno es de la criatura que golpea; si no, de quien lo sufre. */
  deElla?: true;
  /** …o cuánto, cuando no es hasta un turno. */
  dura?: Duracion;
  /** La quita Remove Curse. */
  maldicion?: true;
  /** Repite la salvación al final de cada uno de sus turnos para librarse. */
  repite?: true;
  /** «While Poisoned…»: cuelga de esa condición y se va con ella; a quien es inmune no le llega. */
  si?: string;
}

const CAR: Record<string, Caracteristica> = { strength: 'fue', dexterity: 'des', constitution: 'con', intelligence: 'int', wisdom: 'sab', charisma: 'car' };
const CONDICION: Record<string, string> = { poisoned: 'envenenado', deafened: 'ensordecido', blinded: 'cegado', charmed: 'hechizado' };
const HASTA = /\b(?:until|before) the (start|end) of (its|the target's|the [\w' -]+?'s) next turn\b/i;
/** De qué cuelga lo que no acaba en un turno: «While poisoned in this way», «Until the curse ends», «The cursed target»… */
const CUELGA = /\b(?:while|the) (poisoned|deafened|blinded|charmed|cursed|infected)\b|\buntil (?:this|the) (poison|curse|grapple|disease)(?: is cured| ends)\b/i;
const uno = (objetivo: Modificador['objetivo'], valor = 1): Modificador => ({ objetivo, valor });

/** Los números de una frase. */
function leer(f: string): Pick<Secuela, 'modificadores' | 'contra' | 'unAtaque'> {
  const m: Modificador[] = [], baja = /\bspeed (?:decreases|is reduced) by (\d+) feet\b/i.exec(f);
  if (baja) m.push(uno('velocidad', -Number(baja[1])));
  if (/\bspeed is halved\b/i.test(f)) m.push(uno('velocidadMitad'));
  if (/\bspeed is (?:reduced to )?0\b/i.test(f)) m.push(uno('velocidadCero'));
  if (/\bcan't (?:take|use) (?:a bonus action or )?reactions?\b/i.test(f)) m.push(uno('reacciones', SIN_RECURSO));
  if (/\bcan't take a bonus action\b/i.test(f)) m.push(uno('adicionales', SIN_RECURSO));
  if (/\bcan't (?:make|take) opportunity attacks\b/i.test(f)) m.push(uno('sinOportunidad'));
  if (/\bcan't regain hit points except by magical means\b/i.test(f)) m.push(nota('Solo recupera PV con magia'));
  else if (/\bcan't regain hit points\b(?! unless)/i.test(f)) m.push(uno('sinCuracion'));
  if (/\beither an action or a bonus action\b/i.test(f)) m.push(nota('En su turno, o acción o acción adicional, no las dos'));
  if (/\bcan move or take one action\b/i.test(f)) m.push(nota('En su turno, o se mueve o hace una acción, no las dos'));
  if (/\bdisadvantage on strength-based d20 tests\b/i.test(f)) m.push(desventaja('pruebas de Fuerza', 'prueba:fue', 'hab:atletismo'), desventaja('salvaciones de Fuerza', 'salv:fue'), desventaja('ataques con Fuerza', 'ataque:cac:fue'));
  const menos = /\bsubtracts \d+ \((\d+d\d+)\) from its damage rolls\b/i.exec(f)?.[1];
  if (menos) m.push({ objetivo: 'dano', dado: `-${menos}` });
  const baja24 = /\bhit point maximum decreases by (\d+ \(\d+d\d+\)) (?:for |after )?every 24 hours\b/i.exec(f)?.[1];
  if (baja24) m.push(nota(`Sus PV máximos bajan ${baja24} cada 24 horas`));
  const ca = /\btakes a [-−](\d+) penalty to AC\b/i.exec(f), dado = /\brolls 1d(\d+) whenever it makes an ability check or attack roll and subtracts\b/i.exec(f), salva = /\bsubtracts 1d(\d+) from the next saving throw\b/i.exec(f);
  if (ca) m.push(uno('ca', -Number(ca[1])));
  if (dado) m.push({ objetivo: 'ataque', dado: `-1d${dado[1]}` }, { objetivo: 'pruebas:todas', dado: `-1d${dado[1]}` });
  if (salva) m.push(nota(`Resta 1d${salva[1]} a su siguiente salvación`));
  const unAtaque = /\bdisadvantage on (?:its|the) next attack roll\b/i.test(f);
  if (unAtaque) m.push(desventaja('su siguiente ataque', 'ataque'));
  const desv = /\bdisadvantage on ([^.]*)/i.exec(f)?.[1] ?? '';
  // «against the lampad»: solo contra uno, que no se sabe apuntar
  if (!unAtaque && /\battack rolls\b(?! against)/i.test(desv)) m.push(desventaja('sus ataques', 'ataque'));
  if (/\bstrength checks\b/i.test(desv)) m.push(desventaja('pruebas de Fuerza', 'prueba:fue', 'hab:atletismo'));
  if (/\bability checks\b/i.test(desv)) m.push(desventaja('sus pruebas de característica', 'pruebas:todas'));
  if (/\bsaving throws to maintain concentration\b/i.test(desv)) m.push(desventaja('mantener la concentración', 'salv:concentracion'));
  const car = CAR[/\b(\w+) saving throws\b/i.exec(desv)?.[1].toLowerCase() ?? ''];
  if (car) m.push(desventaja(`sus salvaciones de ${car.toUpperCase()}`, `salv:${car}`));
  const contra = /\bnext attack roll made against the target\b[^.]*\badvantage\b/i.test(f) ? { ventaja: true as const, deTodos: true as const, unaVez: true as const } : /\badvantage on attack rolls against the target\b/i.test(f) ? { ventaja: true as const } : /\bcan't benefit from the invisible condition\b/i.test(f) ? { sinInvisible: true as const } : undefined;
  return { modificadores: m, ...(contra ? { contra } : {}), ...(unAtaque ? { unAtaque: true as const } : {}) };
}

/** «cursed for 1 hour», «until it finishes a Short or Long Rest»; lo que cuelga de una condición, mientras la tenga. */
function duraDe(t: string, deCondicion: boolean, repite: boolean): Duracion {
  if (deCondicion) return { tipo: 'indefinida' };
  const h = /\bcursed for (\d+) hours?\b/i.exec(t)?.[1];
  if (h) return { tipo: 'tiempo', segundos: Number(h) * 3600 };
  if (/\bcursed until it finishes a short or long rest\b/i.test(t)) return { tipo: 'descanso', descanso: 'corto' };
  return repite ? { tipo: 'tiempo', segundos: 60 } : { tipo: 'indefinida' };
}

/** Lo que deja esa acción en quien la sufre. */
export function secuelasDe(h: Pick<HabilidadCriatura, 'tipo' | 'descripcion' | 'ataque'>): Secuela[] {
  const t = h.descripcion ?? '';
  if (h.tipo === 'rasgo' || !h.ataque) return [];
  const r: Secuela[] = [];
  // «Hit: … Failure: … Success: … Failure or Success: …»; en 2014, desde «must succeed on a DC 11 … saving throw» cuelga de ella
  const trozos = t.split(/\b(Hit or Miss|Failure or Success|First Failure|Second Failure|Hit|Failure|Success|Trigger):\s*/);
  for (let k = 1; k < trozos.length || k === 1; k += 2) {
    const rotulo = trozos.length === 1 ? 'Hit' : trozos[k], texto = trozos.length === 1 ? t : trozos[k + 1];
    if (!/^(?:Hit|Failure|Failure or Success)$/.test(rotulo)) continue;
    const primera = HASTA.exec(texto);
    let cuando: Secuela['cuando'] = rotulo === 'Hit' ? 'impacta' : rotulo === 'Failure' ? 'falla' : 'siempre';
    for (const f of texto.split(/(?<=\.)\s+/)) {
      if (/\bcan't take this action again\b|\bIf the target is undead\b|\bfeels unwell\b|\b24-hour period\b/i.test(f)) continue;
      if (rotulo === 'Hit' && /\bsaving throw\b/i.test(f) && /\bmust (?:succeed|make)\b/i.test(f)) cuando = 'falla';
      // El rayo que salta a otro tira lo suyo: lo que sigue ya no es de este
      if (/\bsecond creature\b/i.test(f)) break;
      const cuelga = CUELGA.exec(f), de = (cuelga?.[1] ?? cuelga?.[2] ?? '').toLowerCase();
      const si = CONDICION[de] ?? (de === 'poison' ? 'envenenado' : de === 'grapple' ? 'agarrado' : undefined);
      const repite = /\brepeats? the sav(?:e|ing throw) at the end of each of its turns\b/i.test(texto) && !si;
      // Hasta un turno; si no lo dice, lo que dure aquello de lo que cuelga
      const hasta = HASTA.exec(f) ?? (primera && !(si && !/\bcondition until\b|\bbe \w+ until\b/i.test(texto)) ? primera : null);
      const x = leer(f);
      if ((!x.modificadores.length && !x.contra) || (!hasta && !cuelga && !repite)) continue;
      const suTurno = hasta && /^(?:its|the target's)$/i.test(hasta[2]);
      const nueva: Secuela = {
        cuando, ...x, ...(hasta ? { momento: hasta[1].toLowerCase() === 'start' ? 'inicio' as const : 'fin' as const, ...(suTurno ? {} : { deElla: true as const }) } : { dura: duraDe(texto, !!si, repite) }),
        ...(repite && !hasta ? { repite: true as const } : {}), ...(si ? { si } : /\bcursed\b/i.test(texto) ? { maldicion: true as const } : {}),
      };
      // Dos frases que acaban a la vez son un solo efecto
      const ya = r.find((y) => y.cuando === nueva.cuando && y.momento === nueva.momento && JSON.stringify(y.dura) === JSON.stringify(nueva.dura) && y.deElla === nueva.deElla && y.si === nueva.si && !y.unAtaque && !nueva.unAtaque);
      if (ya) { ya.modificadores.push(...nueva.modificadores); if (nueva.contra) ya.contra = nueva.contra; } else r.push(nueva);
    }
  }
  return r;
}

const TEXTO: Partial<Record<Modificador['objetivo'], string>> = {
  velocidadMitad: 'velocidad a la mitad', velocidadCero: 'velocidad 0', reacciones: 'sin reacciones', adicionales: 'sin acción adicional', sinOportunidad: 'sin ataques de oportunidad', sinCuracion: 'no recupera PV',
};
/** «−10 pies de velocidad, sin reacciones». */
export function lemaSecuela(x: Pick<Secuela, 'modificadores' | 'contra'>): string {
  const l = x.modificadores.map((m) => TEXTO[m.objetivo] ?? (m.objetivo === 'velocidad' ? `−${-m.valor!} pies de velocidad` : m.objetivo === 'ca' ? `−${-m.valor!} a la CA` : m.objetivo === 'desventaja' ? `desventaja en ${m.texto}` : m.dado ? `${m.dado.replace('-', '−')} a ${m.objetivo === 'ataque' ? 'sus ataques' : m.objetivo === 'dano' ? 'su daño' : 'sus pruebas'}` : (m.texto ?? '').replace(/^./, (c) => c.toLowerCase())));
  if (x.contra) l.push(x.contra.sinInvisible ? 'no le vale ser invisible' : x.contra.unaVez ? 'el siguiente ataque contra él tiene ventaja' : 'quien le ha dado tiene ventaja al atacarle');
  return l.join(', ').replace(/^./, (c) => c.toUpperCase());
}

/** Los efectos que le deja a ese objetivo. Lo que dura hasta un turno, solo en combate. */
export function efectosDeSecuelas(e: Estado, de: { id: string; nombre: string }, aQuien: string, h: Pick<HabilidadCriatura, 'id' | 'nombre' | 'iconoUrl'>, l: readonly Secuela[], salva?: { car: Caracteristica; cd: number }): EfectoTemporal[] {
  const a = actorDe(e, aQuien);
  if (!a) return [];
  return l.filter((x) => (x.dura || e.encuentro?.activo) && ( !x.si || !a.inmuneCondiciones?.includes(x.si))).map((x, k) => ({
    id: `secuela:${h.id}${k ? `-${k}` : ''}`, nombre: `${(h.nombre || 'Golpe').replace(/ \(a distancia\)$/, '')}${k ? ` (${k + 1})` : ''}`, origen: de.nombre, lanzadorId: de.id, ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}),
    modificadores: x.modificadores, ...(x.contra ? { contra: x.contra } : {}), ...(x.unAtaque ? { acabaAl: 'atacar' as const } : {}), ...(x.si ? { mientrasCondicion: x.si } : {}), ...(x.maldicion ? { maldicion: x.maldicion } : {}), ...(x.repite && salva ? { salvacion: { car: salva.car, cd: salva.cd, cuando: 'fin' as const } } : {}),
    duracion: x.dura ?? hastaTurno(x.momento!, x.deElla ? de.id : aQuien),
  }));
}

/** Las pone después del daño: las del impacto, solo si al final ha dado. */
export const dejarSecuelas = (e: Estado, detalle: readonly DetalleGolpe[]): Estado =>
  detalle.reduce((r, x) => [...(x.impacta ? x.secuelas?.impacta ?? [] : []), ...(x.secuelas?.otras ?? [])].reduce((y, ef) => (actorDe(y, x.actorId) ? aplicarEfecto(y, [x.actorId], ef) : y), r), e);

const acabado = (x: { condiciones: string[]; efectos?: EfectoTemporal[] }) => x.efectos?.some((ef) => ef.mientrasCondicion && !x.condiciones.some((c) => (condicionDe(c) ?? c) === ef.mientrasCondicion));
/** Quita lo que colgaba de una condición que ya no tiene (curado el veneno, suelto del agarre). Al acabar cada acción. */
export function soltarSecuelas(e: Estado): Estado {
  const suelta = <T extends { condiciones: string[]; efectos?: EfectoTemporal[] }>(l: T[]): T[] => (l.some(acabado) ? l.map((x) => (acabado(x) ? { ...x, efectos: x.efectos!.filter((ef) => !ef.mientrasCondicion || !acabado({ condiciones: x.condiciones, efectos: [ef] })) } : x)) : l);
  const personajes = suelta(e.personajes), instancias = e.instancias && suelta(e.instancias);
  return personajes === e.personajes && instancias === e.instancias ? e : { ...e, personajes, ...(instancias ? { instancias } : {}) };
}
