// [5e, las dos ediciones] Caerse: «At the end of a fall, a creature takes 1d6 bludgeoning damage for every 10 feet it fell, to a
// maximum of 20d6. The creature lands prone, unless it avoids taking damage from the fall». La altura es la de su ficha en el
// mapa. Lo que la frena:
//   · Manta Glide (Simic Hybrid): «subtract up to 100 feet from the fall when calculating falling damage», sin gastar nada, si no
//     está incapacitado.
//   · Glide (hadozee): cayendo desde 10 pies o más, su reacción; «you take 0 damage from the fall».
//   · Slow Fall (monje): su reacción; cinco veces su nivel de monje menos.
//   · Feather Fall: sin daño si lo lleva puesto, y se le acaba al llegar al suelo («the spell ends for that creature»). Si lo
//     tiene él, puede lanzarlo al caer: su reacción y un espacio.
// Los dados se tiran al prepararla y viajan en la acción «mover-fichas»: así un jugador cae con su ficha sin más permiso.

import { actorDe, ajustarDano, cambiarCondicionesActor, danarActor } from './actor';
import { condicionDe } from './condiciones';
import { lanzarConjuro } from './conjuros';
import { espaciosDeObjetos } from './conjurosObjeto';
import { rasgosConObjetos } from './conjurosObjeto';
import { azar, crearTirada, ESTILO_DM, estiloDe, QUIEN_DM, total, type Tirada } from './dados';
import { edicionPj } from './ediciones';
import { agotadoRecurso, gastar, enTurnoDeCombate } from './economia';
import { tieneMejora } from './elegirRaza';
import type { Ficha } from './fichas';
import { rasgoRacial } from './pasivasRaza';
import { incapaz, nombreCorto } from './pruebasActor';
import { pagoDeConjuro, type PagoConjuro } from './reacciones';
import { nivelDelRasgo } from './recetaTexto';
import { norm } from './texto';
import { quitarEfectosSi } from './uso';
import type { Estado, HabilidadPj, Personaje, TarjetaLanzamiento } from './tipos';

export type IdCaida = 'caer' | 'planear' | 'frenar' | 'pluma';
export interface OpcionCaida { id: IdCaida; nombre: string; /** «3d6», «sin daño», «3d6 − 25». */ texto: string; /** Gasta su reacción. */ reaccion?: true; /** Por qué no puede ahora. */ motivo?: string }
export interface PlanCaida { fichaId: string; actorId: string; pies: number; opcion: IdCaida; dano: number; tirada?: Tirada; tarjeta: TarjetaLanzamiento; /** El conjuro que lanza al caer y con qué lo paga. */ conjuro?: { habilidadId: string; pago: PagoConjuro } }

/** Un d6 por cada 10 pies enteros, veinte como mucho. */
export const dadosCaida = (pies: number) => Math.min(20, Math.max(0, Math.floor(pies / 10)));

const PLUMA = /^feather fall\b/;

/** Feather Fall en su ficha, si ahora puede pagarlo. */
function plumaDe(e: Estado, p: Personaje): { h: HabilidadPj; pago: PagoConjuro } | null {
  for (const h of rasgosConObjetos(e, p)) {
    const pago = h.conjuro && PLUMA.test(norm(h.nombre)) ? pagoDeConjuro(p, h, espaciosDeObjetos(e, p), edicionPj(e, p)) : null;
    if (pago) return { h, pago };
  }
  return null;
}

interface Frenos { dados: number; notas: string[]; planea: string | null; frena: { nombre: string; resta: number } | null; lanza: ReturnType<typeof plumaDe> }
function frenosDe(e: Estado, actorId: string, pies: number): Frenos {
  const p = e.personajes.find((x) => x.id === actorId), a = actorDe(e, actorId);
  const pluma = a?.efectos.find((ef) => PLUMA.test(norm(ef.nombre)));
  if (pluma) return { dados: 0, notas: [pluma.nombre], planea: null, frena: null, lanza: null };
  if (!p) return { dados: dadosCaida(pies), notas: [], planea: null, frena: null, lanza: null };
  const manta = tieneMejora(p, 'Manta Glide') && !incapaz(e, actorId);
  const lenta = p.habilidades?.find((h) => !h.conjuro && /^slow fall$/.test(norm(h.nombre)));
  return {
    dados: dadosCaida(manta ? pies - 100 : pies), notas: manta ? ['Manta Glide: 100 pies menos'] : [],
    planea: rasgoRacial(p, /^glide$/), frena: lenta ? { nombre: lenta.nombre, resta: 5 * nivelDelRasgo(p, lenta) } : null,
    lanza: plumaDe(e, p),
  };
}

/** Cómo puede acabar su caída desde donde está; vacío si no llega a 10 pies (no hace daño: basta con ponerla en el suelo). */
export function opcionesCaida(e: Estado, f: Pick<Ficha, 'actorId' | 'altura'>): OpcionCaida[] {
  const pies = f.altura ?? 0;
  if (pies < 10 || !actorDe(e, f.actorId)) return [];
  const { dados, planea, frena, lanza } = frenosDe(e, f.actorId, pies);
  const r: OpcionCaida[] = [{ id: 'caer', nombre: 'Se cae', texto: dados ? `${dados}d6` : 'sin daño' }];
  if (!dados) return r;
  const motivo = incapaz(e, f.actorId) ? 'No puede reaccionar' : enTurnoDeCombate(e, f.actorId) && agotadoRecurso(e, f.actorId, 'reaccion') ? 'Ya ha gastado su reacción' : undefined;
  const mas = { reaccion: true as const, ...(motivo ? { motivo } : {}) };
  if (planea) r.push({ id: 'planear', nombre: planea, texto: 'sin daño', ...mas });
  if (frena) r.push({ id: 'frenar', nombre: frena.nombre, texto: `${dados}d6 − ${frena.resta}`, ...mas });
  if (lanza) r.push({ id: 'pluma', nombre: lanza.h.nombre, texto: lanza.pago.nivel && !lanza.h.conjuro!.innato && !lanza.pago.gratis && !lanza.pago.dote ? `sin daño · espacio de nivel ${lanza.pago.nivel}` : 'sin daño', ...mas });
  return r;
}

/** Tira la caída y dice cómo acaba. */
export function prepararCaida(e: Estado, f: Ficha, opcion: IdCaida, generar: (caras: number) => number = azar): { ok: true; plan: PlanCaida } | { ok: false; motivo: string } {
  const o = opcionesCaida(e, f).find((x) => x.id === opcion);
  if (!o) return { ok: false, motivo: 'Así no puede caer' };
  if (o.motivo) return { ok: false, motivo: o.motivo };
  const pies = f.altura!, { dados, notas, frena, lanza } = frenosDe(e, f.actorId, pies);
  const p = e.personajes.find((x) => x.id === f.actorId), nombre = nombreCorto(e, f.actorId);
  const tirada = dados && opcion !== 'planear' && opcion !== 'pluma' ? crearTirada({
    quien: p ? p.id : QUIEN_DM, nombre, estilo: p ? estiloDe(p) : ESTILO_DM, seleccion: { d6: dados }, modificador: 0, motivo: `Caída de ${pies} pies`,
    ...(e.instancias?.find((i) => i.id === f.actorId)?.oculta ? { privada: true } : {}),
  }, generar) : undefined;
  const dano = Math.max(0, (tirada ? total(tirada) : 0) - (opcion === 'frenar' ? frena!.resta : 0));
  const hecho = ajustarDano(actorDe(e, f.actorId)!, dano, 'contundente').dano;
  const cambios = [hecho ? `${hecho} de daño contundente` : 'Sin daño', ...(hecho && caeDerribado(e, f.actorId) ? ['Derribado'] : [])];
  return {
    ok: true,
    plan: {
      fichaId: f.id, actorId: f.actorId, pies, opcion, dano, ...(tirada ? { tirada } : {}), ...(opcion === 'pluma' ? { conjuro: { habilidadId: lanza!.h.id, pago: lanza!.pago } } : {}),
      tarjeta: {
        rasgo: true, habilidadId: 'caida', nombre: opcion === 'caer' ? `Cae ${pies} pies` : `${o.nombre}: cae ${pies} pies`, tipo: 'utilidad', nivel: 0, nivelEspacio: 0,
        ...(p ? {} : { criatura: f.actorId }), tiradas: tirada ? [{ tipo: 'otra', etiqueta: 'Caída', tirada }] : [],
        objetivos: [{ personajeId: f.actorId, nombre, cambios }],
        ...(notas.length || opcion === 'frenar' ? { pasivas: [...notas, ...(opcion === 'frenar' ? [`${frena!.nombre}: ${frena!.resta} de daño menos`] : [])] } : {}),
      },
    },
  };
}

const caeDerribado = (e: Estado, id: string) => {
  const a = actorDe(e, id);
  return !!a && ![...(a.inmuneCondiciones ?? []), ...a.condiciones].some((c) => (condicionDe(c) ?? c) === 'derribado');
};

/** El daño, la reacción y el derribo. La altura la quita el movimiento. Puro: los dados vienen en el plan. */
export function aplicarCaida(e: Estado, plan: PlanCaida): Estado {
  let r = plan.conjuro ? lanzarConjuro(e, plan.actorId, plan.conjuro.habilidadId, plan.conjuro.pago) : e;
  if (plan.opcion !== 'caer' && enTurnoDeCombate(e, plan.actorId)) r = gastar(r, plan.actorId, 'reaccion');
  r = quitarEfectosSi(r, (p, ef) => p.id === plan.actorId && PLUMA.test(norm(ef.nombre)));
  const d = danarActor(r, plan.actorId, plan.dano, { tipo: 'contundente' });
  r = d.estado;
  return d.dano > 0 && caeDerribado(r, plan.actorId) ? cambiarCondicionesActor(r, plan.actorId, { anadir: ['Derribado'] }) : r;
}
