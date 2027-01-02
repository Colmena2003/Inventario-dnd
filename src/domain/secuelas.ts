// Lo que deja un golpe de criatura además del daño y las condiciones, hasta un turno: frena («the target's Speed decreases by 10
// feet until…»), quita la reacción, impide curarse, da desventaja o deja al descubierto («the next attack roll made against the
// target … has Advantage»). Se lee del texto, así que vale también para las fichas guardadas. Puro.

import { actorDe } from './actor';
import { SIN_RECURSO } from './describir';
import { desventaja, hastaTurno, nota } from './piezasRasgo';
import type { Caracteristica, EfectoTemporal, Estado, HabilidadCriatura, Modificador } from './tipos';
import { aplicarEfecto } from './uso';
import type { DetalleGolpe } from './ventanaRespuesta';

export interface Secuela {
  /** Cuándo la deja: si el ataque da, si falla la salvación o en los dos casos («Failure or Success»). */
  cuando: 'impacta' | 'falla' | 'siempre';
  modificadores: Modificador[];
  contra?: EfectoTemporal['contra'];
  /** Se gasta con su siguiente ataque. */
  unAtaque?: true;
  momento: 'inicio' | 'fin';
  /** El turno es de la criatura que golpea; si no, de quien lo sufre. */
  deElla?: true;
  /** «While Poisoned…»: cuelga de esa condición, y a quien es inmune a ella no le llega. */
  si?: string;
}

const CAR: Record<string, Caracteristica> = { strength: 'fue', dexterity: 'des', constitution: 'con', intelligence: 'int', wisdom: 'sab', charisma: 'car' };
const CONDICION: Record<string, string> = { poisoned: 'envenenado', deafened: 'ensordecido', blinded: 'cegado' };
const HASTA = /\b(?:until|before) the (start|end) of (its|the target's|the [\w' -]+?'s) next turn\b/i;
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
  if (/\bcan't regain hit points\b/i.test(f)) m.push(uno('sinCuracion'));
  if (/\beither an action or a bonus action\b/i.test(f)) m.push(nota('En su turno, o acción o acción adicional, no las dos'));
  if (/\bcan move or take one action\b/i.test(f)) m.push(nota('En su turno, o se mueve o hace una acción, no las dos'));
  const ca = /\btakes a [-−](\d+) penalty to AC\b/i.exec(f), dado = /\brolls 1d(\d+) whenever it makes an ability check or attack roll and subtracts\b/i.exec(f), salva = /\bsubtracts 1d(\d+) from the next saving throw\b/i.exec(f);
  if (ca) m.push(uno('ca', -Number(ca[1])));
  if (dado) m.push({ objetivo: 'ataque', dado: `-1d${dado[1]}` }, { objetivo: 'pruebas:todas', dado: `-1d${dado[1]}` });
  if (salva) m.push(nota(`Resta 1d${salva[1]} a su siguiente salvación`));
  const unAtaque = /\bdisadvantage on (?:its|the) next attack roll\b/i.test(f);
  if (unAtaque) m.push(desventaja('su siguiente ataque', 'ataque'));
  const desv = /\bdisadvantage on ([^.]*)/i.exec(f)?.[1] ?? '';
  // «against the lampad»: solo contra uno, que no se sabe apuntar
  if (!unAtaque && /\battack rolls\b(?! against)/i.test(desv)) m.push(desventaja('sus ataques', 'ataque'));
  if (/\bability checks\b/i.test(desv)) m.push(desventaja('sus pruebas de característica', 'pruebas:todas'));
  if (/\bsaving throws to maintain concentration\b/i.test(desv)) m.push(desventaja('mantener la concentración', 'salv:concentracion'));
  const car = CAR[/\b(\w+) saving throws\b/i.exec(desv)?.[1].toLowerCase() ?? ''];
  if (car) m.push(desventaja(`sus salvaciones de ${car.toUpperCase()}`, `salv:${car}`));
  const contra = /\bnext attack roll made against the target\b[^.]*\badvantage\b/i.test(f) ? { ventaja: true as const, deTodos: true as const, unaVez: true as const } : /\badvantage on attack rolls against the target\b/i.test(f) ? { ventaja: true as const } : undefined;
  return { modificadores: m, ...(contra ? { contra } : {}), ...(unAtaque ? { unAtaque: true as const } : {}) };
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
      if (/\bcan't take this action again\b|\bIf the target is undead\b/i.test(f)) continue;
      if (rotulo === 'Hit' && /\bsaving throw\b/i.test(f) && /\bmust (?:succeed|make)\b/i.test(f)) cuando = 'falla';
      // El rayo que salta a otro tira lo suyo: lo que sigue ya no es de este
      if (/\bsecond creature\b/i.test(f)) break;
      const hasta = HASTA.exec(f) ?? primera;
      if (!hasta) continue;
      const x = leer(f);
      if (!x.modificadores.length && !x.contra) continue;
      const de = hasta[2].toLowerCase(), si = CONDICION[/\bwhile (\w+)/i.exec(f)?.[1].toLowerCase() ?? ''] ?? (/\buntil this poison ends\b/i.test(f) ? 'envenenado' : undefined);
      const nueva: Secuela = { cuando, ...x, momento: hasta[1].toLowerCase() === 'start' ? 'inicio' : 'fin', ...(de === 'its' || de === "the target's" ? {} : { deElla: true as const }), ...(si ? { si } : {}) };
      // Dos frases que acaban a la vez son un solo efecto
      const ya = r.find((y) => y.cuando === nueva.cuando && y.momento === nueva.momento && y.deElla === nueva.deElla && y.si === nueva.si && !y.unAtaque && !nueva.unAtaque);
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
  const l = x.modificadores.map((m) => TEXTO[m.objetivo] ?? (m.objetivo === 'velocidad' ? `−${-m.valor!} pies de velocidad` : m.objetivo === 'ca' ? `−${-m.valor!} a la CA` : m.objetivo === 'desventaja' ? `desventaja en ${m.texto}` : m.dado ? `${m.dado.replace('-', '−')} a ${m.objetivo === 'ataque' ? 'sus ataques' : 'sus pruebas'}` : (m.texto ?? '').replace(/^./, (c) => c.toLowerCase())));
  if (x.contra) l.push(x.contra.unaVez ? 'el siguiente ataque contra él tiene ventaja' : 'quien le ha dado tiene ventaja al atacarle');
  return l.join(', ').replace(/^./, (c) => c.toUpperCase());
}

/** Los efectos que le deja a ese objetivo. Solo en combate: duran hasta un turno. */
export function efectosDeSecuelas(e: Estado, de: { id: string; nombre: string }, aQuien: string, h: Pick<HabilidadCriatura, 'id' | 'nombre' | 'iconoUrl'>, l: readonly Secuela[]): EfectoTemporal[] {
  const a = actorDe(e, aQuien);
  if (!e.encuentro?.activo || !a) return [];
  return l.filter((x) => !x.si || !a.inmuneCondiciones?.includes(x.si)).map((x, k) => ({
    id: `secuela:${h.id}${k ? `-${k}` : ''}`, nombre: `${(h.nombre || 'Golpe').replace(/ \(a distancia\)$/, '')}${k ? ` (${k + 1})` : ''}`, origen: de.nombre, lanzadorId: de.id, ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}),
    modificadores: x.modificadores, ...(x.contra ? { contra: x.contra } : {}), ...(x.unAtaque ? { acabaAl: 'atacar' as const } : {}), duracion: hastaTurno(x.momento, x.deElla ? de.id : aQuien),
  }));
}

/** Las pone después del daño: las del impacto, solo si al final ha dado. */
export const dejarSecuelas = (e: Estado, detalle: readonly DetalleGolpe[]): Estado =>
  detalle.reduce((r, x) => [...(x.impacta ? x.secuelas?.impacta ?? [] : []), ...(x.secuelas?.otras ?? [])].reduce((y, ef) => (actorDe(y, x.actorId) ? aplicarEfecto(y, [x.actorId], ef) : y), r), e);
