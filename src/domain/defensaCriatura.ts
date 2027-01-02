// [5e] Lo que protege a una criatura de quien la ataca o le lanza un conjuro, leído del texto de sus rasgos: a quién se ataca con desventaja
// (Displacement, Blurred Movement, Diabolic Ward, Antimagic Shell) y a quién no le hace nada un conjuro (Limited Magic Immunity, Reflective
// Carapace, Aura of Invulnerability) o lo supera siempre (Greater Magic Resistance). Puro; vale también en las criaturas guardadas.

import { instancia, plantillaDe } from './actor';
import { conTurno } from './duracionTurno';
import { incapaz } from './pruebasActor';
import { piesActores } from './proteger';
import { rasgosDe, actorDe } from './actor';
import type { EfectoTemporal, Estado, HabilidadCriatura } from './tipos';

type Rasgo = Pick<HabilidadCriatura, 'id' | 'nombre' | 'descripcion' | 'tipo'>;
const conFrase = (hs: readonly Rasgo[] | undefined, re: RegExp) => hs?.find((h) => h.tipo === 'rasgo' && re.test(h.descripcion ?? ''));

const DESDIBUJA = /\battack rolls against (?:it|the [\w' -]+?) (?:to )?have disadvantage\b/i;
const CONJUROS = /\bany creature making a spell attack against the [\w' -]+ has disadvantage on the attack roll\b/i;
const idApagado = (h: Rasgo) => `rasgo-apagado-${h.id}`;

/** El rasgo por el que se le ataca con desventaja ahora mismo, o null. */
export function atacadoConDesventaja(e: Estado, id: string, conjuro: boolean): string | null {
  const a = instancia(e, id) ? actorDe(e, id) : null, hs = a && rasgosDe(e, id);
  const h = a && (conFrase(hs!, DESDIBUJA) ?? (conjuro ? conFrase(hs!, CONJUROS) : undefined));
  if (!h || a.efectos.some((ef) => ef.id.startsWith(idApagado(h)))) return null;
  const t = h.descripcion ?? '';
  if (/\bincapacitated\b/i.test(t) && incapaz(e, id)) return null;
  // «or has a speed of 0», «or its speed is 0»: agarrada o apresada, se sabe dónde está
  if (/\bspeed (?:of|is) 0\b/i.test(t) && Object.values(a.velocidad ?? {}).every((v) => !v)) return null;
  return h.nombre || 'Rasgo';
}

const apagado = (e: Estado, h: Rasgo, momento: 'inicio' | 'fin'): EfectoTemporal => ({
  id: idApagado(h), nombre: `${h.nombre || 'Rasgo'}: apagado`, modificadores: [], duracion: conTurno({ tipo: 'turno', momento }, e),
});

/** [2014] Displacement: «If it is hit by an attack, this trait is disrupted until the end of its next turn». Solo en combate. */
export function seApagaAlGolpe(e: Estado, id: string): { nombre: string; efecto: EfectoTemporal } | null {
  const h = e.encuentro?.activo && instancia(e, id) ? conFrase(rasgosDe(e, id), /\bhit by an attack, this trait is disrupted until the end of its next turn\b/i) : undefined;
  return h ? { nombre: h.nombre || 'Rasgo', efecto: apagado(e, h, 'fin') } : null;
}

/** [2024] Diabolic Ward: «If the devil makes an attack roll, this trait is suppressed until the start of its next turn». */
export function seApagaAlAtacar(e: Estado, id: string): EfectoTemporal | null {
  const i = e.encuentro?.activo ? instancia(e, id) : undefined;
  const h = i && conFrase(plantillaDe(e, i)?.habilidades, /\bmakes an attack roll, this trait is suppressed until the start of its next turn\b/i);
  return h ? apagado(e, h, 'inicio') : null;
}

export interface ConjuroQueLlega { nombre: string; /** Al que se lanza. */ nivel: number; /** El suyo, sin contar el espacio. */ base: number; /** Pide una tirada de ataque; a distancia. */ ataque: boolean; aDistancia: boolean; linea: boolean }

/** Por qué ese conjuro de un personaje no le hace nada a esa criatura, o null. */
export function inmuneAlConjuro(e: Estado, id: string, quienLanza: string, x: ConjuroQueLlega): string | null {
  const hs = instancia(e, id) && !instancia(e, quienLanza) ? rasgosDe(e, id) : undefined;
  for (const h of hs ?? []) {
    if (h.tipo !== 'rasgo') continue;
    const t = h.descripcion ?? '', nombre = h.nombre || 'Rasgo';
    const tope = /can't be affected or detected by spells of (\d)(?:st|nd|rd|th) level or lower/i.exec(t);
    if (tope && x.nivel <= Number(tope[1])) return nombre;
    const aura = /(\d+)-foot-radius sphere[^.]*\. Any spell of (\d)(?:st|nd|rd|th) level or lower cast from outside the barrier can't affect/i.exec(t);
    if (aura && x.base <= Number(aura[2]) && (piesActores(e, quienLanza, id) ?? Infinity) > Number(aura[1])) return nombre;
    if (x.ataque && /\bthe attack rolls of spells automatically miss it\b/i.test(t)) return nombre;
    if (/targeted by a magic missile spell/i.test(t) && (/^magic missile$/i.test(x.nombre) || (x.ataque && x.aDistancia) || (x.linea && /\ba line spell\b/i.test(t)))) return `${nombre}; tira 1d6: con un 6, lo refleja contra quien lo lanza`;
  }
  return null;
}

/** [2024] Greater Magic Resistance: «automatically succeeds on saving throws against spells». */
export const superaLosConjuros = (e: Estado, id: string): string | null =>
  (instancia(e, id) ? conFrase(rasgosDe(e, id), /\bautomatically succeeds on saving throws against spells\b/i)?.nombre ?? null : null);
