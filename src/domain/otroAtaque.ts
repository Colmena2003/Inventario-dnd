// El segundo ataque que regala un golpe, contra otra criatura pegada a la primera y sin gastar nada, una vez por turno:
//   · Cleave, la maestría de la gran hacha y la alabarda (2024): al acertar cuerpo a cuerpo. «If you hit a creature with a melee
//     attack roll using this weapon, you can make a melee attack roll with the weapon against a second creature within 5 feet of
//     the first that is also within your reach. On a hit, the second creature takes the weapon's damage, but don't add your
//     ability modifier to that damage unless that modifier is negative»;
//   · Horde Breaker, del cazador (2014 y 2024): al atacar con un arma en su turno, dé o no; con su daño entero. En 2024, además,
//     contra quien no haya atacado ya este turno.
// Lo ofrece la tarjeta que sale sobre la barra de mano (siguePaso.ts, ui/mesa/SiguePaso.tsx) cuando el primero ya está
// resuelto. Que ya se ha usado lo apunta la economía del turno (`Economia.otros`). Puro.

import { actorDe } from './actor';
import { apuntarArma } from './apuntar';
import { ABREV_CAR } from './catalogo';
import { criticoDe } from './dados';
import { edicionPj } from './ediciones';
import { economiaDe } from './economia';
import { resolucionDe } from './efectosAtaque';
import { escenaDe } from './escenas';
import { fichaDeActor, fichasVivas } from './fichas';
import { hoja, type AtaqueArma } from './hoja';
import { hostiles } from './movimiento';
import { opcionElegida } from './opcionesSubclase';
import { piesEntre } from './pasivasClase';
import type { EntradaRegistro, Estado, OtroAtaque } from './tipos';

type Tirada = Extract<EntradaRegistro, { tipo: 'tirada' }>;

export interface SegundoAtaque {
  cual: OtroAtaque;
  /** «Cleave», «Horde Breaker». */
  nombre: string;
  /** A quién puede ir. */
  objetivos: string[];
}

const HORDA = /^(?:presa del cazador|hunter's prey): horde breaker$/;

/** El arma sin sumar su modificador al daño, si es positivo: el segundo golpe de Cleave. Con el que ya venía sin él, lo mismo. */
export function sinModificador(a: AtaqueArma): AtaqueArma {
  const suyo = a.danoMod.fuentes.find((f) => f.origen === ABREV_CAR[a.car] && f.valor > 0);
  if (!suyo) return a;
  const total = a.danoMod.total - suyo.valor;
  const dano = /^\d+$/.test(a.dado) ? String(Math.max(0, Number(a.dado) + total)) : `${a.dado}${total ? `${total > 0 ? '+' : '−'}${Math.abs(total)}` : ''}`;
  return { ...a, danoMod: { ...a.danoMod, total, fuentes: a.danoMod.fuentes.filter((f) => f !== suyo) }, dano };
}

/** Los segundos ataques que da ese, ya resuelto, a quien lo hizo; vacío si no tiene, ya lo ha usado o no hay nadie más cerca. */
export function segundosAtaques(e: Estado, x: Tirada): SegundoAtaque[] {
  const enc = e.encuentro, p = e.personajes.find((y) => y.id === x.quien), primero = x.objetivos?.length === 1 ? x.objetivos[0] : undefined;
  if (!x.ataque || !p || !primero || !enc?.activo || enc.turno !== p.id || x.fecha < (enc.turnoDesde ?? Infinity) || p.pvActual <= 0) return [];
  const horda = opcionElegida(p, HORDA), cleave = x.ataque.ranura !== 'distancia' && !!x.efectos?.some((y) => y.id === 'maestria-cleave');
  if (!horda && !cleave) return [];
  const usados = economiaDe(e, p.id).otros ?? [], resuelto = resolucionDe(e.registro ?? [], x.id, criticoDe(x.tirada));
  if (!resuelto) return [];
  const a = hoja(e, p).ataques.find((y) => y.objeto.id === x.ataque!.objetoId && y.ranura === x.ataque!.ranura && y.indice === x.ataque!.indice);
  const escenaId = escenaDe(e, p.id)?.id, f1 = escenaId && fichaDeActor(e, escenaId, primero);
  if (!a || !escenaId || !f1) return [];
  const cerca = [...new Set(fichasVivas(e, escenaId).filter((f) => f.actorId !== primero && f.actorId !== p.id && hostiles(e, p.id, f.actorId)
    && (actorDe(e, f.actorId)?.pvActual ?? 0) > 0 && piesEntre(e, f1, f) <= 5).map((f) => f.actorId))];
  const llega = (id: string, alcance: AtaqueArma['alcancePies']) => { const ap = apuntarArma(e, escenaId, p.id, id, alcance); return !!ap && !ap.motivoNo; };
  const r: SegundoAtaque[] = [];
  if (cleave && resuelto.impacta && !usados.includes('cleave')) {
    const l = cerca.filter((id) => llega(id, { cuerpo: a.alcancePies?.cuerpo ?? 5 }));
    if (l.length) r.push({ cual: 'cleave', nombre: 'Cleave', objetivos: l });
  }
  if (horda && !usados.includes('horda')) {
    const ya = edicionPj(e, p) === '2024' ? (e.registro ?? []).flatMap((y) => (y.tipo === 'tirada' && y.ataque && y.quien === p.id && y.fecha >= enc.turnoDesde! ? y.objetivos ?? [] : [])) : [];
    const l = cerca.filter((id) => !ya.includes(id) && llega(id, a.alcancePies));
    if (l.length) r.push({ cual: 'horda', nombre: 'Horde Breaker', objetivos: l });
  }
  return r;
}
