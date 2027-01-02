// Salvaciones y ataques que esperan a su objetivo (Mesa, 2026-12-10). Un área, un aliento o un rasgo con salvación ya
// no tira solo las salvaciones de todos: la tarjeta del registro deja a cada objetivo «pendiente» y le sale un botón
// dorado a quien lo lleva (su jugador; las criaturas, el Máster). Lo que le pasa según salga ya está calculado al
// lanzarlo (`falla` y `supera`: el daño con sus defensas, la condición, la marca), así que resolverlo es tirar el d20
// y aplicar una de las dos ramas. Lo mismo con el ataque de una criatura a quien puede reaccionar (Escudo): el golpe
// espera a que su jugador decida, y se compara con la CA que tenga entonces.
//
// Con el automatismo «Cada uno tira su salvación» apagado, todo se tira al momento, como antes.

import { absorbe, actorDe, cambiarCondicionesActor, claveCondicion, curarActor, danarAjustado, fijarPvActor } from './actor';
import { automatico } from './automatismos';
import { cdPorDano, estadoMuerte, fijarSalvacionesMuerte, SALVACIONES_MUERTE } from './automatizacion';
import { ABREV_CAR } from './catalogo';
import { colchon, pvGuarda } from './guardas';
import { azar, total, type Tirada } from './dados';
import { condicionesDe, ventajaContraCondicion, ventajaContraConjuros } from './resistenciaMagica';
import { incapaz, NOMBRE_PRUEBA, tirarPrueba, type PruebaForcejeo } from './pruebasActor';
import { tirarSalvacion } from './salvaciones';
import type { Caracteristica, DetalleCondicion, EfectoTemporal, EntradaRegistro, Estado, GolpeObjetivo, ResultadoObjetivo, SalvacionTirada, TarjetaLanzamiento } from './tipos';
import { aplicarCorrosion, type CorrosionHecha } from './corrosion';
import { aplicarDrenaje, type DrenajeHecho } from './drenaje';
import { aplicarEfecto, terminarConcentracion } from './uso';

/** Lo que le pasa a un objetivo en una de las ramas: ya calculado al lanzarlo. */
export interface Consecuencia {
  /** Daño ya ajustado a sus defensas (se aplica tal cual). */
  dano?: number;
  /** El mismo daño por tipos, antes de sus defensas: para rehacerlo si cambian (Absorber elementos, ventanaRespuesta.ts). */
  partes?: { tipo?: string; base: number }[];
  /** Condiciones que se le ponen, con su detalle (de quién, de qué, si repite la salvación), y las que se van con ellas. */
  condiciones?: { anadir: string[]; quitar?: string[]; detalle?: DetalleCondicion };
  /** Marcas o efectos que se le ponen (Expulsado, Bajo Hold Person…). */
  efectos?: EfectoTemporal[];
  /** Pierde la concentración (Aguanieve, Terremoto). */
  rompe?: true;
  /** Muere, sin salvaciones de muerte (Palabra de poder: matar). */
  muere?: true;
  /** Niveles de agotamiento que gana. */
  agotamiento?: number;
  /** Condiciones que se le quitan (soltarse de un agarre). */
  quitar?: string[];
  /** Su ficha cambia de sitio (Empujar), si sigue donde estaba. */
  mueve?: { fichaId: string; de: { x: number; y: number }; a: { x: number; y: number } };
  /** Su ficha queda a esa altura, en pies (Bones of the Earth). */
  altura?: number;
  /** Además tiene que salvar otra vez, con otra característica (Whirlwind: tras Destreza, Fuerza o queda apresado). */
  luego?: { car: Caracteristica; cd: number; falla: Consecuencia };
  /** Lo que va aparte, con su propio efecto (Prismatic Spray: dos rayos a la vez). */
  mas?: Consecuencia[];
  /** Además, si falla por 5 o más (el veneno de los drow: también inconsciente). */
  porCinco?: Consecuencia;
  /** Solo si con esto cae a 0 PV: queda estable y además esto (el veneno de la araña gigante). */
  siCae?: Consecuencia;
  /** Le baja los PV máximos o cura a quien le golpeó (drenaje.ts). */
  drena?: DrenajeHecho;
  /** Le corroe un arma o la armadura (corrosion.ts). */
  corroe?: CorrosionHecha;
  /** Lo que la tarjeta dice que le ha pasado: «Queda Paralizado», «Evasión». */
  cambios?: string[];
}

export type PendienteObjetivo =
  /** Tiene que tirar una salvación. */
  | { tipo: 'salvacion'; car: Caracteristica; cd: number; falla?: Consecuencia; supera?: Consecuencia; /** La tira con desventaja (Hechizo intensificado). */ desventaja?: string; /** La tira con ventaja (hechizarlo en pleno combate). */ ventaja?: string; /** No salva: hace esta prueba contra lo que sacó el otro (forcejeo.ts, 2014). */ prueba?: PruebaForcejeo; /** Es la segunda: el daño del conjuro ya se decidió con la primera. */ segunda?: true }
  /**
   * Le ha alcanzado un ataque (de una criatura) y puede reaccionar: el golpe espera. `total`, lo que sacó el ataque;
   * al resolverlo se compara con su CA de ese momento (con el Escudo puesto, si lo ha usado).
   */
  | { tipo: 'ataque'; total: number; critico?: boolean; impacta: Consecuencia; de: string };

/** ¿Pide esta campaña que cada uno tire su salvación (en vez de tirarlas todas la app al momento)? */
export const salvacionesPedidas = (e: Pick<Estado, 'party'>) => automatico(e, 'cadaUnoSuSalvacion');

/** Un objetivo que espera, para el botón: dónde está, quién es y qué tiene que tirar o decidir. */
export interface PendienteEnRegistro {
  entradaId: string;
  actorId: string;
  nombre: string;
  /** Lo que lo pide: «Bola de fuego», «Aliento de fuego». */
  fuente: string;
  pendiente: PendienteObjetivo;
}

/** Cuántas entradas del registro se miran hacia atrás (las de hace mucho ya no se piden). */
const VENTANA = 80;

/** Lo que espera en el registro para estos personajes y, al Máster, para las criaturas. */
export function pendientesPara(e: Estado, quien: { esDm: boolean; personajes: string[] }): PendienteEnRegistro[] {
  const r: PendienteEnRegistro[] = [];
  // El registro va de lo último a lo más viejo
  for (const x of (e.registro ?? []).slice(0, VENTANA)) {
    if (x.tipo !== 'lanzamiento') continue;
    for (const o of x.lanzamiento.objetivos) {
      if (!o.pendiente || !actorDe(e, o.personajeId)) continue;
      const pj = e.personajes.some((p) => p.id === o.personajeId);
      if (quien.personajes.includes(o.personajeId) || (quien.esDm && !pj)) {
        r.push({ entradaId: x.id, actorId: o.personajeId, nombre: o.nombre, fuente: x.lanzamiento.nombre, pendiente: o.pendiente });
      }
    }
  }
  return r;
}

/** Quién puede resolver lo pendiente de un objetivo: su jugador o el Máster (las criaturas, solo el Máster). */
export function motivoResolver(e: Estado, actorId: string, rol: { tipo: string; personajeId?: string }): string | null {
  if (rol.tipo === 'dm') return null;
  if (!e.personajes.some((p) => p.id === actorId)) return 'Las criaturas las lleva el Máster';
  return rol.tipo === 'jugador' && rol.personajeId === actorId ? null : 'Solo tiras las salvaciones de tu personaje';
}

/** Lo que se tira para resolver una salvación pendiente: el d20 de quien la hace, con sus bonos y sus condiciones. */
export function prepararSalvacionPendiente(e: Estado, entradaId: string, actorId: string, generar: (caras: number) => number = azar):
  { ok: true; tirada: Tirada; salvacion: SalvacionTirada } | { ok: false; motivo: string } {
  const x = (e.registro ?? []).find((y) => y.id === entradaId);
  const o = x?.tipo === 'lanzamiento' ? x.lanzamiento.objetivos.find((y) => y.personajeId === actorId) : undefined;
  const p = o?.pendiente;
  if (!x || x.tipo !== 'lanzamiento' || !p) return { ok: false, motivo: 'Esa salvación ya está tirada' };
  if (p.tipo !== 'salvacion') return { ok: false, motivo: 'Eso no es una salvación' };
  if (p.prueba) {
    if (!actorDe(e, actorId)) return { ok: false, motivo: 'Ese personaje ya no está' };
    const t = tirarPrueba(e, actorId, p.prueba, `${NOMBRE_PRUEBA[p.prueba]} · ${x.lanzamiento.nombre}`, generar);
    // [2014] Contra alguien incapacitado sale solo
    const nada = incapaz(e, actorId);
    return { ok: true, tirada: t, salvacion: {
      car: p.car, cd: p.cd, total: total(t), supera: !nada && total(t) >= p.cd, prueba: NOMBRE_PRUEBA[p.prueba],
      dados: t.dados.filter((d) => d.tipo === 'd20').map((d) => d.valor), mod: t.modificador, ...(t.modo ? { modo: t.modo } : {}), ...(nada ? { falla: true as const } : {}),
    } };
  }
  const s = tirarSalvacion(e, actorId, p.car, p.cd, `Salvación de ${ABREV_CAR[p.car]} · ${x.lanzamiento.nombre} (CD ${p.cd})`, generar, p.desventaja, p.ventaja ?? (x.lanzamiento.rasgo ? undefined : ventajaContraConjuros(e, actorId, p.car, x.lanzamiento.criatura ?? x.quien))
    // [5e] «Advantage on saving throws against being charmed»: si lo que está en juego es esa condición
    ?? ventajaContraCondicion(e, actorId, condicionesDe(p.falla), p.falla?.partes?.map((y) => y.tipo)));
  if (!s) return { ok: false, motivo: 'Ese personaje ya no está' };
  const t = s.tirada;
  const salvacion: SalvacionTirada = {
    car: p.car, cd: p.cd, total: s.total, supera: s.supera, dados: t.dados.filter((d) => d.tipo === 'd20').map((d) => d.valor), mod: t.modificador,
    ...(t.modo ? { modo: t.modo } : {}), ...(/falla sola/.test(t.motivo ?? '') ? { falla: true as const } : {}),
  };
  return { ok: true, tirada: t, salvacion };
}

/** La segunda salvación que pide lo que le ha pasado, para dejarla en la tarjeta con su botón. */
export const pendienteLuego = (c: Consecuencia | undefined): PendienteObjetivo | undefined =>
  c?.luego && { tipo: 'salvacion', car: c.luego.car, cd: c.luego.cd, falla: c.luego.falla, segunda: true };

/** Aplica una rama: daño, condiciones y marcas. */
export function aplicarConsecuencia(e: Estado, id: string, c: Consecuencia | undefined): Estado {
  if (!c || !actorDe(e, id)) return e;
  let r = e;
  if (c.dano) r = danarAjustado(r, id, c.dano, false, c.partes?.filter((x) => x.base).map((x) => x.tipo));
  // El daño que absorbe (un gólem de hierro, el fuego): se cura
  const cura = c.partes && absorbe(e, id, c.partes.map((x) => ({ tipo: x.tipo, n: x.base })));
  if (cura) r = curarActor(r, id, cura.n);
  if (c.drena) r = aplicarDrenaje(r, id, c.drena);
  if (c.corroe) r = aplicarCorrosion(r, c.corroe);
  // Lo que cuelga de otra no pisa la que ya tenía por su cuenta (apresado en una telaraña y luego agarrado)
  const nuevas = (c.condiciones?.anadir ?? []).filter((x) => !(c.condiciones?.detalle?.mientras && !c.condiciones.quitar && actorDe(r, id)?.condiciones.some((y) => claveCondicion(y) === claveCondicion(x))));
  if (c.condiciones && nuevas.length) r = cambiarCondicionesActor(r, id, { anadir: nuevas, ...(c.condiciones.quitar ? { quitar: c.condiciones.quitar } : {}), ...(c.condiciones.detalle ? { detalle: c.condiciones.detalle } : {}) });
  if (c.quitar?.length) r = cambiarCondicionesActor(r, id, { quitar: c.quitar });
  for (const ef of c.efectos ?? []) r = aplicarEfecto(r, [id], ef);
  if (c.rompe) r = terminarConcentracion(r, id);
  if (c.muere) {
    r = fijarPvActor(r, id, 0, 0);
    if (r.personajes.some((p) => p.id === id)) r = fijarSalvacionesMuerte(r, id, { fallos: SALVACIONES_MUERTE });
  }
  if (c.agotamiento) r = cambiarCondicionesActor(r, id, { agotamiento: (actorDe(r, id)?.agotamiento ?? 0) + c.agotamiento });
  const m = c.mueve;
  if (m && r.fichas) r = { ...r, fichas: r.fichas.map((f) => (f.id === m.fichaId && f.x === m.de.x && f.y === m.de.y ? { ...f, ...m.a } : f)) };
  if (c.altura && r.fichas) r = { ...r, fichas: r.fichas.map((f) => (f.actorId === id ? { ...f, altura: c.altura } : f)) };
  for (const x of c.mas ?? []) r = aplicarConsecuencia(r, id, x);
  if (c.siCae && actorDe(e, id)!.pvActual > 0) r = alCaer(r, id, c.siCae);
  return r;
}

/** «If the poison damage reduces the target to 0 hit points, the target is stable but poisoned for 1 hour»: si acaba de caer. */
export function alCaer(e: Estado, id: string, c: Consecuencia): Estado {
  const p = e.personajes.find((x) => x.id === id);
  if (!p || estadoMuerte(p) !== 'cayendo') return e;
  return aplicarConsecuencia(fijarSalvacionesMuerte(e, id, { exitos: SALVACIONES_MUERTE, fallos: 0 }), id, c);
}

/** La fila del daño que le ha llegado (con su vida antes y después), para la tarjeta. */
function golpeDe(e: Estado, id: string, nombre: string, n: number, supera?: boolean): GolpeObjetivo {
  const a = actorDe(e, id)!;
  const conc = cdPorDano(e, id, n - pvGuarda(a));
  return {
    personajeId: id, nombre, n, ...(supera ? { supera } : {}), pvAntes: a.pvActual, pvDespues: Math.max(0, a.pvActual - Math.max(0, n - colchon(a))), pvMax: a.pvMax,
    ...(conc ? { concentracion: conc } : {}),
  };
}

/** Cómo se resuelve: con la salvación ya tirada, o el ataque (contra la CA que tenga ahora). */
export type Resolucion = { salvacion: SalvacionTirada } | { ataque: true };

/**
 * Resuelve lo que espera un objetivo de una tarjeta: apunta su salvación (o si el ataque le impacta), le aplica lo que
 * le toca y quita el «pendiente». Si el daño del conjuro aún no se ha tirado, deja dicho si la superó para cuando se
 * tire. Puro y repetible: si ya está resuelto, no hace nada.
 */
export function resolverPendiente(e: Estado, entradaId: string, actorId: string, res: Resolucion): Estado {
  const x = (e.registro ?? []).find((y) => y.id === entradaId);
  if (!x || x.tipo !== 'lanzamiento') return e;
  const o = x.lanzamiento.objetivos.find((y) => y.personajeId === actorId);
  const p = o?.pendiente;
  if (!o || !p) return e;
  if (!actorDe(e, actorId)) {
    return conTarjeta(e, entradaId, (t) => ({ ...t, objetivos: t.objetivos.map((y) => (y.personajeId === actorId ? sinPendiente(y, ['Ya no está']) : y)) }));
  }
  let rama: Consecuencia | undefined;
  let supera: boolean | undefined;
  let nuevo: ResultadoObjetivo;
  if (p.tipo === 'salvacion') {
    if (!('salvacion' in res)) return e;
    supera = res.salvacion.supera;
    rama = supera ? p.supera : p.falla;
    if (rama?.porCinco && res.salvacion.total <= p.cd - 5) rama = { ...rama, mas: [...(rama.mas ?? []), rama.porCinco], cambios: [...(rama.cambios ?? []), ...(rama.porCinco.cambios ?? [])] };
    const luego = pendienteLuego(rama);
    nuevo = { ...sinPendiente(o, [...(luego ? [`Falla la de ${ABREV_CAR[p.car]} (${res.salvacion.total})`] : p.segunda && supera ? [`Supera la de ${ABREV_CAR[p.car]}`] : []), ...(rama?.cambios ?? [])]), salvacion: res.salvacion, ...(luego ? { pendiente: luego } : {}) };
  } else {
    if (!('ataque' in res)) return e;
    const ca = actorDe(e, actorId)!.ca;
    const impacta = !!p.critico || ca === undefined || p.total >= ca;
    rama = impacta ? p.impacta : undefined;
    const linea = p.critico ? `¡Crítico! (${p.total})` : impacta ? `Impacta (${p.total}${ca !== undefined ? ` contra CA ${ca}` : ''})` : `Falla (${p.total} contra CA ${ca})`;
    nuevo = sinPendiente(o, [linea, ...(rama?.cambios ?? [])]);
  }
  // Si alguna de las dos ramas hacía daño, la tarjeta enseña lo que le ha llegado (aunque sea nada)
  const conDano = p.tipo === 'salvacion' ? p.falla?.dano !== undefined || p.supera?.dano !== undefined : p.impacta.dano !== undefined;
  const previo = x.lanzamiento.golpes?.find((g) => g.personajeId === actorId);
  const nuevoGolpe = conDano ? golpeDe(e, actorId, o.nombre, rama?.dano ?? 0, supera) : null;
  // Si ya le había llegado daño (el del ataque, antes de la salvación), se suman en su fila
  const golpe = nuevoGolpe && previo ? { ...nuevoGolpe, n: previo.n + nuevoGolpe.n, ...(previo.pvAntes !== undefined ? { pvAntes: previo.pvAntes } : {}) } : nuevoGolpe;
  const r = aplicarConsecuencia(e, actorId, rama);
  return conTarjeta(r, entradaId, (t) => ({
    ...t,
    objetivos: t.objetivos.map((y) => (y.personajeId === actorId ? nuevo : y)),
    ...(golpe ? { golpes: [...(t.golpes ?? []).filter((g) => g.personajeId !== actorId), golpe] } : {}),
    ...(t.danoPendiente?.atrapados && !(p.tipo === 'salvacion' && p.segunda) ? {
      danoPendiente: { ...t.danoPendiente, atrapados: t.danoPendiente.atrapados.map((a) => (a.personajeId === actorId ? { personajeId: a.personajeId, supera: !!supera, ...(a.solo ? { solo: a.solo } : {}) } : a)) },
    } : {}),
  }));
}

const sinPendiente = (o: ResultadoObjetivo, cambios: string[]): ResultadoObjetivo => {
  const { pendiente: _p, ...resto } = o;
  return { ...resto, cambios: [...o.cambios, ...cambios] };
};

const conTarjeta = (e: Estado, id: string, f: (t: TarjetaLanzamiento) => TarjetaLanzamiento): Estado => ({
  ...e,
  registro: (e.registro ?? []).map((y) => (y.id === id && y.tipo === 'lanzamiento' ? { ...y, lanzamiento: f(y.lanzamiento) } as EntradaRegistro : y)),
});

/** Cuántos faltan por tirar su salvación antes de poder tirar el daño del conjuro. */
export const faltanParaDano = (z: Pick<TarjetaLanzamiento, 'danoPendiente'>) => (z.danoPendiente?.atrapados ?? []).filter((a) => a.pendiente).length;

/** El texto del botón: «Tirar salvación de DES» o, ante un ataque, «Recibir el golpe». */
export const textoBoton = (p: PendienteObjetivo) => (p.tipo === 'salvacion' ? p.prueba ? `Tirar ${NOMBRE_PRUEBA[p.prueba]}` : `Tirar salvación de ${ABREV_CAR[p.car]}` : 'Recibir el golpe');

/** Lo que espera, en una línea: «Salvación de DES · CD 15» o «Ataque de Ogro: 17». */
export const textoPendiente = (p: PendienteObjetivo, verCd: boolean) =>
  (p.tipo === 'salvacion' ? p.prueba ? `${NOMBRE_PRUEBA[p.prueba]} contra ${p.cd}` : `Salvación de ${ABREV_CAR[p.car]}${verCd ? ` · CD ${p.cd}` : ''}` : `Ataque de ${p.de}: ${p.critico ? 'crítico' : p.total}`);
