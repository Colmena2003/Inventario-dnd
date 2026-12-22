// Lo que pasa solo después de un golpe, por los efectos que lleva cada uno (los dejan los conjuros: efectosConjuro.ts):
//   · quien ataca gasta su «en su siguiente ataque» (Burla cruel) y, contra quien va, el «siguiente ataque contra él»
//     (Saeta guía);
//   · un ataque que impacta deja lo suyo en el objetivo (Rayo de escarcha: −10 pies) sin que nadie lo apunte.
// Lo de quien recibe daño (despertar, repetir la salvación) está en uso.ts, trasDano. Puro y repetible.

import { actorDe } from './actor';
import { criticoDe } from './dados';
import { resolucionDe } from './efectosAtaque';
import { dejaElGolpe } from './golpesDeClase';
import { anotar } from './registro';
import { primerNombre } from './reglas';
import { aplicarConsecuencia, type Consecuencia } from './salvacionesPendientes';
import type { Caracteristica, EfectoTemporal, EntradaRegistro, Estado, GolpeEspera, ResultadoObjetivo } from './tipos';
import { acabarAl, quitarEfectosSi } from './uso';

/** Tras tirar un ataque: se gasta lo que era para este (el de quien ataca y lo que llevaban encima sus objetivos). */
export function trasAtacar(e: Estado, atacanteId: string | undefined, objetivos: readonly string[] = []): Estado {
  const r = acabarAl(e, atacanteId, 'atacar');
  return objetivos.length ? quitarEfectosSi(r, (p, ef) => !!ef.contra?.unaVez && !ef.contra.salvaPeor && (ef.contra.deTodos || ef.lanzadorId === atacanteId) && objetivos.includes(p.id)) : r;
}

/** Lo que deja un ataque en su objetivo si impacta: ya, o si falla antes una salvación. */
export interface AlImpactar {
  nombre: string;
  iconoUrl?: string;
  consecuencia?: Consecuencia;
  /** Empuja a quien falla la salvación (Castigo atronador). */
  empuje?: { pies: number };
  salva?: { car: Caracteristica; cd: number; falla: Consecuencia };
}

/** Un efecto que aún no es de nadie, con el id de quien lo recibe (dos objetivos de un mismo lanzamiento no lo comparten). */
export const consecuenciaPara = (c: Consecuencia, id: string): Consecuencia =>
  (c.efectos?.length ? { ...c, efectos: c.efectos.map((ef) => ({ ...ef, id: `${ef.id}-${id}` })) } : c);

/**
 * Si el ataque `ataqueId` del registro ya se sabe que ha dado, le pone a su objetivo lo que deja (o le pide la salvación) y
 * lo cuenta en una tarjeta. Una vez por ataque: la tarjeta lleva un id que sale del suyo.
 */
export function aplicarAlImpactar(e: Estado, ataqueId: string | undefined, fecha: number): Estado {
  const lista = e.registro ?? [];
  const x = lista.find((y) => y.id === ataqueId);
  if (!x || x.tipo !== 'tirada' || !x.alImpactar?.length || x.objetivos?.length !== 1) return e;
  const id = x.objetivos[0], entradaId = `${x.id}-impacto`;
  const a = actorDe(e, id);
  if (!a || lista.some((y) => y.id === entradaId)) return e;
  if (!resolucionDe(lista, x.id, criticoDe(x.tirada))?.impacta) return e;
  let r = e;
  const cambios: string[] = [];
  let pendiente: ResultadoObjetivo['pendiente'];
  for (const y of x.alImpactar) {
    if (y.consecuencia) {
      r = aplicarConsecuencia(r, id, consecuenciaPara(y.consecuencia, id));
      cambios.push(...(y.consecuencia.cambios ?? []));
    }
    if (y.salva) pendiente = { tipo: 'salvacion', car: y.salva.car, cd: y.salva.cd, falla: consecuenciaPara(y.salva.falla, id) };
  }
  const y = x.alImpactar[0];
  const entrada: EntradaRegistro = {
    id: entradaId, fecha, autor: x.autor, ...(x.quien ? { quien: x.quien } : {}), tipo: 'lanzamiento',
    lanzamiento: {
      habilidadId: x.id, nombre: [...new Set(x.alImpactar.map((z) => z.nombre))].join(' · '), ...(y.iconoUrl ? { iconoUrl: y.iconoUrl } : {}), tipo: 'control', nivel: 0, nivelEspacio: 0, repeticion: true, tiradas: [],
      objetivos: [{ personajeId: id, nombre: a.tipo === 'personaje' ? primerNombre(a.nombre) : a.nombre, cambios, ...(pendiente ? { pendiente } : {}) }],
      ...(y.empuje && pendiente ? { empujeAlFallar: y.empuje } : {}), ...(pendiente ? { salvacion: { car: pendiente.tipo === 'salvacion' ? pendiente.car : 'con', ...(pendiente.tipo === 'salvacion' ? { cd: pendiente.cd } : {}) } } : {}),
    },
  };
  return golpeDado(anotar(r, entrada), x.quien, x.id);
}

// ── Lo que espera al siguiente impacto (EfectoTemporal.golpe) ────────

type Ataque = Extract<EntradaRegistro, { tipo: 'tirada' }>;

/** ¿Vale para ese ataque con arma? `con`: solo cuerpo a cuerpo o solo a distancia. */
const valeCon = (g: GolpeEspera, x: Ataque) => !!x.ataque && (!g.con || (g.con === 'dist') === (x.ataque.ranura === 'distancia'));

const golpesDe = (e: Estado, id: string | undefined) => (id ? e.personajes.find((p) => p.id === id)?.efectos ?? [] : []).filter((ef) => ef.golpe);

/** Un ataque con arma se lleva escrito lo que dejará si da: así vale aunque luego cambie el efecto. */
export function conGolpeEspera(e: Estado, x: EntradaRegistro): EntradaRegistro {
  if (x.tipo !== 'tirada' || !x.ataque || x.respondeA) return x;
  const l = [...golpesDe(e, x.quien ?? undefined).flatMap((ef) => (ef.golpe!.deja && !ef.golpe!.en && valeCon(ef.golpe!, x) ? [ef.golpe!.deja] : [])), ...dejaElGolpe(e, x)];
  return l.length ? { ...x, alImpactar: [...(x.alImpactar ?? []), ...l] } : x;
}

/** Tras tirar un ataque con arma, la ventaja que era solo para él ya no está; si se sabe que falla, se va todo lo suyo. */
export function golpeTirado(e: Estado, ataqueId: string | undefined): Estado {
  const lista = e.registro ?? [];
  const x = lista.find((y) => y.id === ataqueId);
  if (x?.tipo !== 'tirada' || !x.quien) return e;
  const van = golpesDe(e, x.quien).filter((ef) => ef.golpe!.unAtaque && valeCon(ef.golpe!, x));
  if (!van.length) return e;
  if (resolucionDe(lista, x.id, criticoDe(x.tirada))?.impacta === false) return quitarEfectosSi(e, (p, ef) => p.id === x.quien && van.some((y) => y.id === ef.id));
  return cambiarEfectos(e, x.quien, (ef) => (van.includes(ef) ? { ...ef, modificadores: ef.modificadores.filter((m) => m.objetivo !== 'ventaja') } : ef));
}

const cambiarEfectos = (e: Estado, id: string, f: (ef: EfectoTemporal) => EfectoTemporal): Estado =>
  ({ ...e, personajes: e.personajes.map((p) => (p.id === id && p.efectos ? { ...p, efectos: p.efectos.map(f) } : p)) });

/** Ha impactado: el siguiente ataque ya no lo lleva, aunque su daño esté por tirar. */
function golpeDado(e: Estado, quien: string | null | undefined, ataqueId: string): Estado {
  const x = (e.registro ?? []).find((y) => y.id === ataqueId);
  if (!quien || x?.tipo !== 'tirada') return e;
  const van = golpesDe(e, quien).filter((ef) => !ef.golpe!.en && valeCon(ef.golpe!, x));
  return van.length ? cambiarEfectos(e, quien, (ef) => (van.includes(ef) ? { ...ef, golpe: { ...ef.golpe!, en: ataqueId } } : ef)) : e;
}

/** Tras tirar el daño de un ataque con arma: lo que esperaba a ese golpe se gasta. El conjuro que sigue pierde solo su daño de más. */
export function trasDanoArma(e: Estado, x: EntradaRegistro): Estado {
  if (x.tipo !== 'tirada' || !x.respondeA || x.efectoId || !x.quien) return e;
  const a = (e.registro ?? []).find((y) => y.id === x.respondeA);
  if (a?.tipo !== 'tirada') return e;
  const van = golpesDe(e, x.quien).filter((ef) => valeCon(ef.golpe!, a));
  if (!van.length) return e;
  const acaban = new Set(van.filter((ef) => !ef.golpe!.sigue).map((ef) => ef.id));
  const r = cambiarEfectos(e, x.quien, (ef) => {
    if (!van.includes(ef) || acaban.has(ef.id)) return ef;
    const { golpe, ...resto } = ef;
    return { ...resto, modificadores: [{ objetivo: 'nota', texto: golpe!.sigue! }] };
  });
  return acaban.size ? quitarEfectosSi(r, (p, ef) => p.id === x.quien && acaban.has(ef.id)) : r;
}
