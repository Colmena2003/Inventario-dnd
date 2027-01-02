// Lo que pasa solo después de un golpe, por los efectos que lleva cada uno (los dejan los conjuros: efectosConjuro.ts):
//   · quien ataca gasta su «en su siguiente ataque» (Burla cruel) y, contra quien va, el «siguiente ataque contra él»
//     (Saeta guía);
//   · un ataque que impacta deja lo suyo en el objetivo (Rayo de escarcha: −10 pies) sin que nadie lo apunte.
// Lo de quien recibe daño (despertar, repetir la salvación) está en uso.ts, trasDano. Puro y repetible.

import { actorDe, ajustarDano } from './actor';
import { condicionDe, defCondicion } from './condiciones';
import { criticoDe, total, type Tirada } from './dados';
import { claveSalvacion, resolucionDe, tiradasDeEfecto } from './efectosAtaque';
import { conTurno } from './duracionTurno';
import { gastarRepresalia } from './devolverGolpe';
import { dejaElGolpe } from './golpesDeClase';
import { anotar } from './registro';
import { primerNombre } from './reglas';
import { aplicarConsecuencia, type Consecuencia } from './salvacionesPendientes';
import type { Caracteristica, Duracion, EfectoAtaque, EfectoTemporal, Empuje, EntradaRegistro, Estado, GolpeEspera, ResultadoObjetivo } from './tipos';
import { PREFIJO_GOLPE_CASERO } from './rasgosCaseros';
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
  empuje?: Empuje;
  salva?: { car: Caracteristica; cd: number; falla: Consecuencia };
  /** No es para el objetivo: es lo que recibe quien ataca por haberle dado (devolverGolpe.ts). */
  alAtacante?: true;
  /** El efecto que devuelve el golpe una vez por turno. */
  gasta?: { actorId: string; efectoId: string };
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
  const cambios: string[] = [], vuelve: string[] = [];
  let pendiente: ResultadoObjetivo['pendiente'];
  for (const y of x.alImpactar) {
    if (y.alAtacante) {
      if (!x.quien || !y.consecuencia) continue;
      r = aplicarConsecuencia(y.gasta ? gastarRepresalia(r, y.gasta) : r, x.quien, y.consecuencia);
      vuelve.push(...(y.consecuencia.cambios ?? []));
      continue;
    }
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
      objetivos: [
        ...(cambios.length || pendiente || !vuelve.length ? [{ personajeId: id, nombre: a.tipo === 'personaje' ? primerNombre(a.nombre) : a.nombre, cambios, ...(pendiente ? { pendiente } : {}) }] : []),
        ...(vuelve.length ? [{ personajeId: x.quien!, nombre: primerNombre(actorDe(e, x.quien!)!.nombre), cambios: vuelve }] : []),
      ],
      ...(y.empuje && pendiente ? { empujeAlFallar: y.empuje } : {}), ...(pendiente ? { salvacion: { car: pendiente.tipo === 'salvacion' ? pendiente.car : 'con', ...(pendiente.tipo === 'salvacion' ? { cd: pendiente.cd } : {}) } } : {}),
    },
  };
  return golpeDado(anotar(r, entrada), x.quien, x.id);
}

// ── Un efecto de la tarjeta del ataque que pide salvar (Topple) ──────

const idSalvar = (ataqueId: string, efectoId: string) => `${ataqueId}-salva-${efectoId}`;

/**
 * Por qué no se le puede pedir su salvación al objetivo de ese efecto (null: se puede). Es decisión de quien ataca («you can
 * force the creature to make a Constitution saving throw», Topple de 2024), así que va con un botón y no solo.
 */
export function motivoSalvarEfecto(e: Estado, ataqueId: string, efectoId: string): string | null {
  const lista = e.registro ?? [], x = lista.find((y) => y.id === ataqueId);
  const ef = x?.tipo === 'tirada' ? x.efectos?.find((y) => y.id === efectoId) : undefined;
  if (x?.tipo !== 'tirada' || !ef) return 'Ese ataque ya no está en el registro';
  if (!ef.salvacion || ef.salvacion.cd == null || ef.tipo === 'otro' || ef.tipo === 'curacion' || ef.disparo === 'fallo') return 'Ese efecto no pide una salvación';
  if (x.objetivos?.length !== 1 || !actorDe(e, x.objetivos[0])) return 'El ataque no tiene un objetivo';
  const crit = criticoDe(x.tirada);
  if (!resolucionDe(lista, x.id, crit)?.impacta || (ef.disparo === 'critico' && crit !== 'exito')) return 'Solo si el ataque impacta';
  // Ya tirado a mano en la tarjeta (su daño o su salvación): no se pide otra vez
  return lista.some((y) => y.id === idSalvar(ataqueId, efectoId)) || tiradasDeEfecto(lista, ataqueId, efectoId).length || tiradasDeEfecto(lista, ataqueId, claveSalvacion(efectoId)).length
    ? 'Ya se le ha pedido' : null;
}

/** ¿Está su salvación en una tarjeta aparte? */
export const salvacionPedida = (e: Estado, ataqueId: string, efectoId: string) => !!e.registro?.some((y) => y.id === idSalvar(ataqueId, efectoId));

/**
 * Le pide la salvación al objetivo: la tira quien lo lleva, con sus bonos, y si la falla recibe la condición (o el empujón) y
 * el daño ya tirado, `dano`, con sus defensas; si la supera, la mitad o nada, como diga el efecto.
 */
export function salvarEfecto(e: Estado, ataqueId: string, efectoId: string, fecha: number, dano?: Tirada): Estado {
  const x = e.registro?.find((y) => y.id === ataqueId);
  if (x?.tipo !== 'tirada' || motivoSalvarEfecto(e, ataqueId, efectoId)) return e;
  const ef = x.efectos!.find((y) => y.id === efectoId)!, a = actorDe(e, x.objetivos![0])!;
  const { car, cd, alFallar } = ef.salvacion!, c = ef.condicion && condicionDe(ef.condicion), nombre = c ? defCondicion(c).nombre : '';
  const llega = (n: number): Consecuencia => (dano ? { dano: ajustarDano(a, n, ef.etiqueta, true).dano, partes: [{ ...(ef.etiqueta ? { tipo: ef.etiqueta } : {}), base: n }] } : {});
  const bruto = dano ? Math.max(0, total(dano)) : 0;
  // «Until the end of your next turn»: el de quien ataca. Lo puesto durante ese mismo turno no acaba al terminarlo
  const dura: Duracion | undefined = typeof ef.dura === 'number' ? { tipo: 'tiempo', segundos: ef.dura }
    : ef.dura && conTurno({ tipo: 'turno', momento: ef.dura === 'inicioTuyo' || ef.dura === 'inicioSuyo' ? 'inicio' : 'fin', ...(ef.dura !== 'finSuyo' && ef.dura !== 'inicioSuyo' && x.quien ? { de: x.quien } : {}) }, e);
  const exito = ef.salvacion!.exito;
  const supera: Consecuencia = { ...(ef.salvacion!.mitad ? llega(Math.floor(bruto / 2)) : {}), ...(exito ? { cambios: [exito] } : {}) };
  const deja: Consecuencia = c
    ? { condiciones: { anadir: [nombre], detalle: {
      fuente: ef.nombre, desde: fecha, ...(x.quien ? { origen: x.quien } : {}), ...(dura ? { duracion: dura } : {}), ...(ef.repite ? { salvacion: { car, cd: cd!, cuando: 'fin' as const } } : {}), ...(ef.porTurno ? { porTurno: ef.porTurno } : {}),
    } }, cambios: [`Queda ${nombre}`] }
    : alFallar ? { cambios: [alFallar] } : {};
  return anotar(e, {
    id: idSalvar(ataqueId, efectoId), fecha, autor: x.autor, ...(x.quien ? { quien: x.quien } : {}), tipo: 'lanzamiento',
    lanzamiento: {
      // Es un golpe, no un conjuro: la Resistencia mágica no le da ventaja
      rasgo: true, habilidadId: ef.id, nombre: ef.nombre, tipo: 'control', nivel: 0, nivelEspacio: 0, salvacion: { car, cd: cd!, ...(ef.salvacion!.mitad ? { exito: 'mitad de daño' } : {}) },
      tiradas: dano ? [{ tipo: 'dano', ...(ef.etiqueta ? { etiqueta: ef.etiqueta } : {}), tirada: dano }] : [],
      objetivos: [{ personajeId: a.id, nombre: a.tipo === 'personaje' ? primerNombre(a.nombre) : a.nombre, cambios: [], pendiente: { tipo: 'salvacion', car, cd: cd!, falla: { ...llega(bruto), ...deja }, ...(Object.keys(supera).length ? { supera } : {}) } }],
      ...(ef.empuje ? { empujeAlFallar: ef.empuje } : {}),
    },
  });
}

// ── Lo que espera al siguiente impacto (EfectoTemporal.golpe) ────────

type Ataque = Extract<EntradaRegistro, { tipo: 'tirada' }>;

/** ¿Vale para ese ataque con arma? `con`: solo cuerpo a cuerpo o solo a distancia. */
const valeCon = (g: GolpeEspera, x: Ataque) => !!x.ataque && (!g.con || (g.con === 'dist') === (x.ataque.ranura === 'distancia'));

const golpesDe = (e: Estado, id: string | undefined) => (id ? e.personajes.find((p) => p.id === id)?.efectos ?? [] : []).filter((ef) => ef.golpe);

/**
 * Lo que dejan al impactar los rasgos homebrew (rasgosCaseros.ts): la condición o el empujón van solos, tras su salvación si
 * la piden, y salen de la tarjeta del ataque para no pedirlos dos veces. En ella se queda su daño, que se tira aparte. Solo
 * se espera una salvación por golpe: si hay más, las otras siguen en la tarjeta.
 */
function golpesHomebrew(x: Ataque, haySalva: boolean): { deja: AlImpactar[]; efectos?: EfectoAtaque[] } {
  const deja: AlImpactar[] = [];
  if (x.objetivos?.length !== 1) return { deja };
  const critico = criticoDe(x.tirada) === 'exito';
  const efectos = (x.efectos ?? []).flatMap((ef): EfectoAtaque[] => {
    const cond = ef.condicion && condicionDe(ef.condicion), s = ef.salvacion, van = cond || (s && ef.empuje);
    if (!ef.id.startsWith(PREFIJO_GOLPE_CASERO) || !van || (ef.disparo === 'critico' ? !critico : ef.disparo !== 'impacto') || (s && (s.cd == null || haySalva))) return [ef];
    const nombre = cond ? defCondicion(cond).nombre : '';
    const c: Consecuencia = cond ? { condiciones: { anadir: [nombre], detalle: { fuente: ef.nombre, desde: x.fecha, ...(x.quien ? { origen: x.quien } : {}) } }, cambios: [`Queda ${nombre}`] } : {};
    deja.push({ nombre: ef.nombre, ...(s ? { salva: { car: s.car, cd: s.cd!, falla: c }, ...(ef.empuje ? { empuje: ef.empuje } : {}) } : { consecuencia: c }) });
    if (s) haySalva = true;
    const { salvacion: _s, condicion: _c, empuje, ...resto } = ef;
    if (!ef.formula) return empuje && !s ? [{ ...resto, tipo: 'otro', empuje }] : [];
    return [{ ...resto, tipo: 'dano', ...(empuje && !s ? { empuje } : {}), ...(s ? { descripcion: `Si supera la salvación, ${s.mitad ? 'la mitad del daño' : 'no le afecta'}.` } : {}) }];
  });
  return { deja, efectos };
}

/** Un ataque con arma se lleva escrito lo que dejará si da: así vale aunque luego cambie el efecto. */
export function conGolpeEspera(e: Estado, x: EntradaRegistro): EntradaRegistro {
  if (x.tipo !== 'tirada' || !x.ataque || x.respondeA) return x;
  const l = [...golpesDe(e, x.quien ?? undefined).flatMap((ef) => (ef.golpe!.deja && !ef.golpe!.en && valeCon(ef.golpe!, x) ? [ef.golpe!.deja] : [])), ...dejaElGolpe(e, x)];
  const ya = [...(x.alImpactar ?? []), ...l], suyos = golpesHomebrew(x, ya.some((y) => y.salva));
  if (!suyos.deja.length) return l.length ? { ...x, alImpactar: ya } : x;
  const { efectos: _, ...resto } = x;
  return { ...resto, alImpactar: [...ya, ...suyos.deja], ...(suyos.efectos?.length ? { efectos: suyos.efectos } : {}) };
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
