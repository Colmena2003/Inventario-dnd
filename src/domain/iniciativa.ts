// Iniciativa y turnos (docs/vtt/ANALISIS.md, A3.2 y A3.3). El encuentro guarda el orden de iniciativa, la ronda y a
// quién le toca (`Estado.encuentro`). Los actores son personajes y criaturas en combate (actor.ts).
//   · Tirar: la del personaje sale de su hoja (con la ventaja o desventaja de sus condiciones); la de la criatura, del
//     modificador de DES de su plantilla. Los empates los gana el de más DES; si siguen, los personajes.
//   · Sorpresa según la edición: en 2014 el sorprendido no actúa en la primera ronda; en 2024 tira con desventaja.
//   · Los turnos se saltan a las criaturas derrotadas, a los personajes que ya no están y a los sorprendidos en la
//     primera ronda (2014). Un personaje a 0 PV no se salta: tira sus salvaciones de muerte.
// Como siempre, los dados se tiran al preparar (`prepararIniciativa`) y la acción lleva los puestos ya tirados.
//   · Cada puesto lleva su desglose (iniciativaDetalle.ts): d20, modificadores con su origen, ventaja o desventaja con
//     sus causas, rasgos usados y ajustes del Máster. Los rasgos de cada personaje salen de su hoja (iniciativaRasgos.ts).
//   · Los empates siguen la regla de la mesa (reglasMesa.ts, `empateIniciativa`).
//   · Cambiar una iniciativa con el combate empezado no cambia a quién le toca ni la ronda en curso: el nuevo puesto
//     cuenta desde la ronda siguiente (`rondaFija`, `secuenciaRonda`). Así nadie repite turno ni se lo salta.
//   · Qué puede cambiar un jugador de la suya ya puesta: regla de la mesa `iniciativaJugadores` (`motivoIniciativaJugador`).
//
// Ojo con lo escondido: con tablas, un jugador no recibe las criaturas ocultas, pero el orden sí las lleva (es una
// fila). Por eso un id de criatura que no se conoce no se salta al pasar turno (puede ser una escondida) y la pantalla
// no la enseña (`ordenVisible`).

import { tiradaDeValor } from './ataques';
import { detalleAMano, detalleDeTirada, validarDetalle } from './iniciativaDetalle';
import type { RasgoIniciativa } from './iniciativaRasgos';
import { reglasMesaDe, type ReglaEmpate } from './reglasMesa';
import { acabarCondicionesDeTurno, instancia, lista, plantillaDe } from './actor';
import { automatico } from './automatismos';
import { acabarEfectosDeTurno } from './uso';
import { efectosCondiciones } from './condiciones';
import { crearTirada, ESTILO_DM, estiloDe, QUIEN_DM, total, azar, type Tirada } from './dados';
import { edicionDe, type Edicion } from './ediciones';
import { marcar, sumar, valor, type Valor } from './efectos';
import { hoja } from './hoja';
import { modificador, primerNombre } from './reglas';
import type { DetalleIniciativa, Encuentro, Estado, Instancia, PuestoIniciativa } from './tipos';
import { alCambiarTurno } from './turnos';
import { pendientesPorTurno } from './porTurno';

export const SIN_ENCUENTRO: Encuentro = { activo: false, ronda: 0, turno: null, orden: [] };


/** El bono de iniciativa de un actor (con su ventaja o desventaja) y su DES para los empates; null si no existe. */
export function bonoIniciativa(e: Estado, id: string): { tipo: PuestoIniciativa['tipo']; valor: Valor; desempate: number; rasgos: RasgoIniciativa[]; consciente: boolean } | null {
  const p = e.personajes.find((x) => x.id === id);
  if (p) {
    const h = hoja(e, p);
    const consciente = p.pvActual > 0 && !(p.condiciones ?? []).some((c) => /inconsciente|unconscious/i.test(c));
    return { tipo: 'personaje', valor: h.iniciativa, desempate: h.mod.des, rasgos: h.iniciativaRasgos, consciente };
  }
  const i = instancia(e, id);
  if (!i) return null;
  const c = plantillaDe(e, i);
  const des = c?.caracteristicas?.des !== undefined ? modificador(c.caracteristicas.des) : 0;
  const cond = efectosCondiciones(i, edicionDe(e), lista(c?.inmunidades));
  // La iniciativa es una prueba de Destreza: lo que estorba a las pruebas (envenenado, asustado, el agotamiento de 2014)
  // da desventaja y el agotamiento de 2024 resta 2 por nivel, igual que a un personaje (hoja.ts). Con la edición de la campaña
  const v = cond.penD20 ? sumar(valor(des, 'DES'), `Agotamiento ${cond.agotamiento}`, -cond.penD20) : valor(des, 'DES');
  const desv = [...cond.desvPruebas, ...cond.desvIniciativa];
  return {
    tipo: 'criatura',
    valor: { ...v, ...(desv.length ? { desv } : {}), ...(cond.ventIniciativa.length ? { vent: cond.ventIniciativa } : {}) },
    desempate: des, rasgos: [], consciente: i.pvActual > 0,
  };
}

/**
 * Lo que se elige al tirar (la ventana de tirar iniciativa). Sin nada, lo de la hoja.
 *   · `modo`: 'auto' (lo que diga la hoja), 'normal' (sin ventaja ni desventaja: lo decide el Máster), o una ventaja o
 *     desventaja más (una regla, una condición, el Máster). Con alguna de cada, se anulan [5e].
 *   · `sin`: los rasgos opcionales («puedes sumar») que no se usan esta vez.
 *   · `elegidos`: los rasgos que piden elegir y se usan (Emboscada suma su dado; Afortunado 2024 da ventaja).
 *   · `ajustes`: lo circunstancial, con su motivo («+2 por el aviso del explorador»).
 */
export interface OpcionesTirada {
  modo?: 'auto' | 'normal' | 'ventaja' | 'desventaja';
  sin?: string[];
  elegidos?: string[];
  ajustes?: { valor: number; motivo: string }[];
}

/** El valor de la iniciativa con lo elegido al tirar, los rasgos usados y las causas de ventaja o desventaja. */
export function valorConOpciones(
  b: Pick<NonNullable<ReturnType<typeof bonoIniciativa>>, 'valor' | 'rasgos'>, op: OpcionesTirada = {}, por: 'dm' | 'jugador' = 'jugador',
): { valor: Valor; usos: string[]; causas: NonNullable<DetalleIniciativa['causas']> } {
  let v = b.valor;
  const usos: string[] = [];
  // Los opcionales que no se usan: se quita su suma (si estaba)
  for (const r of b.rasgos.filter((x) => x.opcional && x.efecto === 'suma' && op.sin?.includes(x.id))) {
    const f = v.fuentes.find((x) => x.origen === r.origen);
    if (f) v = { ...v, total: v.total - f.valor, fuentes: v.fuentes.filter((x) => x !== f) };
  }
  for (const r of b.rasgos.filter((x) => op.elegidos?.includes(x.id) && x.efecto === 'eleccion')) {
    if (r.dado) v = { ...v, dados: [...(v.dados ?? []), { dado: r.dado, origen: r.origen }] };
    else v = marcar(v, 'vent', r.origen);
    usos.push(r.origen);
  }
  const quien = por === 'dm' ? 'Decisión del Máster' : 'Elegida al tirar';
  if (op.modo === 'ventaja') v = marcar(v, 'vent', quien);
  if (op.modo === 'desventaja') v = marcar(v, 'desv', quien);
  const causas = { ...(v.vent?.length ? { vent: v.vent.slice(0, 12) } : {}), ...(v.desv?.length ? { desv: v.desv.slice(0, 12) } : {}) };
  if (op.modo === 'normal') {
    const { vent: _v, desv: _d, ...resto } = v;
    v = resto;
    if (causas.vent || causas.desv) usos.push(`Sin ventaja ni desventaja: ${quien.toLowerCase()}`);
  }
  return { valor: v, usos, causas };
}

export interface PlanIniciativa {
  /** Las tiradas, para enseñarlas en la mesa y anotarlas (las de criaturas escondidas, privadas). */
  tiradas: Tirada[];
  puestos: PuestoIniciativa[];
}

/** Tira la iniciativa de esos actores. Los que ya no existen se saltan. */
export function prepararIniciativa(
  e: Estado, ids: string[],
  o: { sorprendidos?: string[]; generar?: (caras: number) => number; agrupar?: boolean; opciones?: Record<string, OpcionesTirada>; por?: 'dm' | 'jugador' } = {},
): PlanIniciativa {
  const por = o.por ?? 'dm';
  const ed = edicionDe(e);
  const sorprendidos = new Set(o.sorprendidos ?? []);
  const tiradas: Tirada[] = [];
  const puestos: PuestoIniciativa[] = [];
  // Con `agrupar`, las criaturas de la misma plantilla (y la misma sorpresa) tiran una vez y comparten el resultado
  const grupos = new Map<string, number>();
  for (const id of new Set(ids)) {
    const b = bonoIniciativa(e, id);
    if (!b) continue;
    // Alerta (2014) o el Yelmo de alerta: no puede ser sorprendido mientras esté consciente
    const sinSorpresa = sorprendidos.has(id) && b.consciente ? b.rasgos.find((r) => r.efecto === 'sinSorpresa') : undefined;
    const sorprendido = sorprendidos.has(id) && !sinSorpresa;
    const plantilla = b.tipo === 'criatura' ? instancia(e, id)?.criaturaId : undefined;
    const claveGrupo = o.agrupar && plantilla ? `${plantilla}:${sorprendido}` : null;
    if (claveGrupo && grupos.has(claveGrupo)) {
      const de = puestos.find((x) => x.id !== id && x.iniciativa === grupos.get(claveGrupo) && instancia(e, x.id)?.criaturaId === plantilla);
      const oculta = instancia(e, id)?.oculta;
      puestos.push({
        id, tipo: b.tipo, iniciativa: grupos.get(claveGrupo)!, desempate: b.desempate, ...(sorprendido ? { sorprendido: true } : {}),
        ...(de?.detalle && !oculta ? { detalle: { ...de.detalle, usos: [...(de.detalle.usos ?? []), 'Tirada del grupo'].slice(0, 12) } } : {}),
      });
      continue;
    }
    // [5e 2024] Sorprendido: desventaja en la iniciativa
    const conSorpresa = sorprendido && ed === '2024' ? { ...b, valor: marcar(b.valor, 'desv', 'Sorprendido') } : b;
    const op = valorConOpciones(conSorpresa, o.opciones?.[id], por);
    const v = op.valor;
    const usos = [...op.usos, ...(sinSorpresa ? [`No sorprendido: ${sinSorpresa.origen}`] : [])];
    const prep = tiradaDeValor(v, `Iniciativa${sorprendido ? ' · sorprendido' : ''}`);
    const p = e.personajes.find((x) => x.id === id);
    const i = p ? undefined : instancia(e, id);
    const t = crearTirada({
      quien: p ? p.id : QUIEN_DM, nombre: p ? primerNombre(p.nombre) : i!.nombre, estilo: p ? estiloDe(p) : ESTILO_DM,
      seleccion: prep.seleccion, modificador: prep.modificador, motivo: p ? prep.motivo : `${prep.motivo} · ${claveGrupo ? grupoDe(e, i!) : i!.nombre}`,
      ...(prep.modo ? { modo: prep.modo } : {}), sinCritico: true, ...(i?.oculta ? { privada: true } : {}),
    }, o.generar ?? azar);
    // Lo circunstancial va como ajuste: se ve con su motivo y el Máster lo puede quitar luego
    const ajustes = (o.opciones?.[id]?.ajustes ?? []).filter((x) => Number.isInteger(x.valor) && x.valor !== 0)
      .map((x) => ({ valor: x.valor, motivo: (x.motivo.trim() || 'Circunstancial').slice(0, 80) })).slice(0, 6);
    const base = detalleDeTirada(t, v, { por, usos, causas: op.causas });
    const det: DetalleIniciativa = ajustes.length ? { ...base, ajustes: [...(base.ajustes ?? []), ...ajustes] } : base;
    const n = total(t) + ajustes.reduce((s, x) => s + x.valor, 0);
    if (claveGrupo) grupos.set(claveGrupo, n);
    tiradas.push(t);
    // Las criaturas ocultas no llevan desglose: el orden lo reciben todos y su tirada es privada
    puestos.push({ id, tipo: b.tipo, iniciativa: n, desempate: b.desempate, ...(sorprendido ? { sorprendido: true } : {}), ...(i?.oculta ? {} : { detalle: det }) });
  }
  return { tiradas, puestos };
}

/**
 * Cómo se nombra en la tirada el grupo que tira junto: «Goblin (todas)». Si la criatura tiene el nombre escondido
 * («Criatura desconocida N», encuentro.ts), la tirada la leen todos: no se dice qué es (auditoría de combate 2026-12-31).
 */
const grupoDe = (e: Estado, i: Instancia) => (i.desconocida ? 'todas las iguales' : `${plantillaDe(e, i)?.nombre ?? i.nombre} (todas)`);

/** Un puesto puesto a mano (el jugador tiró con sus dados de verdad, o el DM lo corrige). */
export function puestoFijo(e: Estado, id: string, iniciativa: number, sorprendido?: boolean, por: 'dm' | 'jugador' = 'dm'): PuestoIniciativa | null {
  const b = bonoIniciativa(e, id);
  const ya = e.encuentro?.orden.find((x) => x.id === id);
  if (!b && !ya) return null;
  const s = sorprendido ?? ya?.sorprendido;
  const oculta = !!instancia(e, id)?.oculta;
  // Los ajustes del Máster se quedan: «a mano» cambia lo tirado, no lo que se sumó después
  const ajustes = (ya?.detalle?.ajustes ?? []).reduce((t, x) => t + x.valor, 0);
  const det = detalleAMano({ por, total: Math.round(iniciativa) - ajustes }, ya?.detalle);
  return {
    id, tipo: b?.tipo ?? ya!.tipo, iniciativa: Math.round(iniciativa), desempate: b?.desempate ?? ya!.desempate,
    ...(s ? { sorprendido: true } : {}), ...(oculta ? {} : { detalle: det }),
  };
}

/**
 * Un puesto con los d20 tirados fuera de la web (con dados de verdad): el modificador sale de la hoja con lo elegido
 * al tirar, igual que si tirara la web. `otros`: lo que sumaron los dados de bonificación (Emboscada).
 */
export function puestoConDados(e: Estado, id: string, d20: number[], o: { opciones?: OpcionesTirada; otros?: number; por?: 'dm' | 'jugador'; sorprendido?: boolean } = {}): PuestoIniciativa | null {
  const b = bonoIniciativa(e, id);
  if (!b || !d20.length || d20.length > 2 || !d20.every((x) => Number.isInteger(x) && x >= 1 && x <= 20)) return null;
  const por = o.por ?? 'jugador';
  const ed = edicionDe(e);
  const conSorpresa = o.sorprendido && ed === '2024' ? { ...b, valor: marcar(b.valor, 'desv', 'Sorprendido') } : b;
  const op = valorConOpciones(conSorpresa, o.opciones, por);
  const modo = d20.length === 2 ? (op.valor.vent?.length && !op.valor.desv?.length ? 'ventaja' : op.valor.desv?.length && !op.valor.vent?.length ? 'desventaja' : undefined) : undefined;
  if (d20.length === 2 && !modo) return null;
  const dados = o.otros ? [{ dado: (op.valor.dados ?? []).map((x) => x.dado).join('+') || 'dados', valor: Math.round(o.otros), origen: ((op.valor.dados ?? []).map((x) => x.origen).join(', ') || 'Otros dados').slice(0, 80) }] : [];
  const ajustes = (o.opciones?.ajustes ?? []).filter((x) => Number.isInteger(x.valor) && x.valor !== 0).map((x) => ({ valor: x.valor, motivo: (x.motivo.trim() || 'Circunstancial').slice(0, 80) }));
  const det: DetalleIniciativa = {
    ...detalleAMano({ por, d20, ...(modo ? { modo } : {}), mod: op.valor.total, fuentes: op.valor.fuentes.filter((f) => f.valor).map((f) => ({ origen: f.origen.slice(0, 80), valor: f.valor })), dados }),
    ...(op.causas.vent || op.causas.desv ? { causas: op.causas } : {}), ...(op.usos.length ? { usos: op.usos } : {}),
    ...(ajustes.length ? { ajustes } : {}),
  };
  const ya = e.encuentro?.orden.find((x) => x.id === id);
  const s = o.sorprendido ?? ya?.sorprendido;
  const iniciativa = (modo === 'ventaja' ? Math.max(...d20) : modo === 'desventaja' ? Math.min(...d20) : d20[0]) + op.valor.total + (o.otros ?? 0) + ajustes.reduce((t, x) => t + x.valor, 0);
  return { id, tipo: b.tipo, iniciativa, desempate: b.desempate, ...(s ? { sorprendido: true } : {}), ...(instancia(e, id)?.oculta ? {} : { detalle: det }) };
}

/**
 * ¿Puede este jugador poner estas iniciativas? (ya se sabe que son de sus personajes). La primera tirada, siempre; cambiar
 * la que ya tiene depende de la regla de la mesa: 'antes' hasta que empieza el combate, 'siempre', o 'nunca'.
 */
export function motivoIniciativaJugador(e: Estado, ids: readonly string[]): string | null {
  const enc = e.encuentro;
  const regla = reglasMesaDe(e).iniciativaJugadores;
  if (!enc || regla === 'siempre') return null;
  const ya = ids.some((id) => enc.orden.some((p) => p.id === id));
  if (!ya) return null;
  if (regla === 'nunca') return 'Tu iniciativa ya está puesta: en esta mesa solo la cambia el Máster';
  return enc.activo ? 'Con el combate empezado, solo el Máster cambia la iniciativa (regla de la mesa)' : null;
}

/**
 * De más a menos iniciativa. En un empate, según la regla de la mesa: 'des', más DES y luego los personajes; 'personajes',
 * los personajes y luego más DES. Al final, por id: el mismo orden en todos los navegadores.
 */
export function ordenar(puestos: PuestoIniciativa[], regla: ReglaEmpate = 'des'): PuestoIniciativa[] {
  const pj = (a: PuestoIniciativa, b: PuestoIniciativa) => (a.tipo === b.tipo ? 0 : a.tipo === 'personaje' ? -1 : 1);
  const des = (a: PuestoIniciativa, b: PuestoIniciativa) => b.desempate - a.desempate;
  return [...puestos].sort((a, b) => b.iniciativa - a.iniciativa
    || (regla === 'personajes' ? pj(a, b) || des(a, b) : des(a, b) || pj(a, b)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * El orden con el que se juega la ronda en curso. Si alguien cambió su iniciativa a mitad de ronda (`rondaFija`), en
 * esta ronda sigue en su sitio de antes; los que entraron después van detrás del que tenían delante en el orden nuevo.
 * Las demás rondas (y sin cambios), el orden de siempre.
 */
export function secuenciaRonda(enc: Encuentro, ronda = enc.ronda): PuestoIniciativa[] {
  const fija = enc.rondaFija;
  if (!fija || fija.ronda !== ronda || !enc.activo) return enc.orden;
  const porId = new Map(enc.orden.map((p) => [p.id, p]));
  const r = fija.ids.filter((id) => porId.has(id));
  enc.orden.forEach((p, k) => {
    if (r.includes(p.id)) return;
    let j = k - 1;
    while (j >= 0 && !r.includes(enc.orden[j].id)) j--;
    r.splice(j < 0 ? 0 : r.indexOf(enc.orden[j].id) + 1, 0, p.id);
  });
  return r.map((id) => porId.get(id)!);
}

export function validarPuestos(puestos: PuestoIniciativa[]): string | null {
  if (!puestos.length) return 'No hay a quién tirarle la iniciativa';
  for (const p of puestos) {
    if (!p.id || (p.tipo !== 'personaje' && p.tipo !== 'criatura')) return 'Puesto de iniciativa no válido';
    if (!Number.isInteger(p.iniciativa) || p.iniciativa < -20 || p.iniciativa > 99) return 'La iniciativa tiene que ser un número entero';
    if (!Number.isFinite(p.desempate)) return 'Puesto de iniciativa no válido';
    if (p.sorprendido !== undefined && p.sorprendido !== true) return 'Puesto de iniciativa no válido';
    if (p.detalle !== undefined) {
      const m = validarDetalle(p.detalle, p.iniciativa);
      if (m) return m;
    }
  }
  return null;
}

/**
 * Mete (o cambia) esos puestos en el orden. Si el combate ya ha empezado, el turno sigue siendo de quien era y, si cambia
 * el número de alguien que ya estaba, la ronda en curso se juega con el orden de antes (`rondaFija`): el cambio cuenta
 * desde la siguiente. Quien entra nuevo (refuerzos, invocaciones) actúa en esta ronda si su número aún no ha pasado.
 */
export function ponerIniciativa(e: Estado, puestos: PuestoIniciativa[]): Estado {
  const enc = e.encuentro ?? SIN_ENCUENTRO;
  const nuevos = new Set(puestos.map((p) => p.id));
  const orden = ordenar([...enc.orden.filter((p) => !nuevos.has(p.id)), ...puestos], reglasMesaDe(e).empateIniciativa);
  const cambiaAlguno = puestos.some((p) => { const ya = enc.orden.find((x) => x.id === p.id); return !!ya && ya.iniciativa !== p.iniciativa; });
  const fijar = enc.activo && cambiaAlguno && enc.rondaFija?.ronda !== enc.ronda;
  return { ...e, encuentro: { ...enc, orden, ...(fijar ? { rondaFija: { ronda: enc.ronda, ids: secuenciaRonda(enc).map((p) => p.id) } } : {}) } };
}

/** Vuelve a ordenar con la regla de empates de la mesa (al cambiarla). El turno y la ronda en curso no cambian. */
export function reordenarConRegla(e: Estado): Estado {
  const enc = e.encuentro;
  if (!enc) return e;
  const orden = ordenar(enc.orden, reglasMesaDe(e).empateIniciativa);
  if (orden.every((p, i) => p === enc.orden[i])) return e;
  const fijar = enc.activo && enc.rondaFija?.ronda !== enc.ronda;
  return { ...e, encuentro: { ...enc, orden, ...(fijar ? { rondaFija: { ronda: enc.ronda, ids: enc.orden.map((p) => p.id) } } : {}) } };
}

/** ¿Le toca a este puesto en esa ronda, o se salta? */
export function actua(e: Estado, p: PuestoIniciativa, ronda: number, ed: Edicion = edicionDe(e)): boolean {
  if (p.sorprendido && ed === '2014' && ronda === 1) return false;
  if (p.tipo === 'personaje') return e.personajes.some((x) => x.id === p.id);
  // Una criatura que no se conoce puede ser una escondida (con tablas, el jugador no la recibe): no se salta
  const i = instancia(e, p.id);
  return !i || i.pvActual > 0 || regeneraACero(e, p.id);
}

/**
 * Una criatura a 0 PV que se cura sola al empezar su turno (Regeneration del trol: «dies only if it starts its turn with 0
 * hit points and doesn't regenerate») no se salta: en su turno sale la tirada (porTurno.ts) y el Máster decide si regenera.
 */
export function regeneraACero(e: Estado, id: string): boolean {
  return pendientesPorTurno(e, id).some((x) => x.tipo === 'por-turno' && !!x.efecto.cura && !x.efecto.temporales && x.efecto.momento !== 'fin');
}

/**
 * El siguiente (o el anterior) al que le toca desde `desde` (su id), con la ronda en la que cae. Al pasar del último
 * se empieza otra ronda; hacia atrás, al pasar del primero se vuelve a la anterior (nunca antes de la primera).
 * null si no le toca a nadie.
 */
export function siguienteTurno(e: Estado, enc: Encuentro, dir: 1 | -1): { turno: string; ronda: number } | null {
  if (!enc.orden.length) return null;
  const ed = edicionDe(e);
  // La ronda en curso, con su orden (puede estar fijado); las demás, con el de siempre
  let lista = secuenciaRonda(enc);
  let i = lista.findIndex((p) => p.id === enc.turno);
  let ronda = enc.ronda;
  if (i < 0) { i = dir > 0 ? -1 : lista.length; }
  const tope = Math.max(lista.length, enc.orden.length) * 2 + 2;
  for (let paso = 0; paso < tope; paso++) {
    i += dir;
    if (i >= lista.length) { ronda++; lista = secuenciaRonda(enc, ronda); i = 0; }
    if (i < 0) {
      if (ronda <= 1) return null;
      ronda--; lista = secuenciaRonda(enc, ronda); i = lista.length - 1;
    }
    if (lista[i] && actua(e, lista[i], ronda, ed)) return { turno: lista[i].id, ronda };
  }
  return null;
}

/** Las criaturas que ya acompañaban a alguien del orden (un compañero, un familiar) entran con él, justo detrás. */
function conAcompanantes(e: Estado): Estado {
  const orden = e.encuentro?.orden ?? [];
  const puestos = orden.flatMap((d) => (e.instancias ?? []).filter((i) => i.invocada?.personajeId === d.id && i.pvActual > 0 && !orden.some((x) => x.id === i.id))
    .map((i, k): PuestoIniciativa => ({ id: i.id, tipo: 'criatura', iniciativa: d.iniciativa, desempate: d.desempate - (k + 1) / 1000 })));
  return puestos.length ? ponerIniciativa(e, puestos) : e;
}

/** Empieza el combate: primera ronda, le toca al primero que actúa (y acaba lo de inicio de su turno, turnos.ts). */
export function empezarCombate(e0: Estado, ahora = Date.now()): { ok: true; estado: Estado } | { ok: false; motivo: string } {
  const e = conAcompanantes(e0), enc = e.encuentro;
  if (!enc?.orden.length) return { ok: false, motivo: 'Tirad antes la iniciativa' };
  if (enc.activo) return { ok: false, motivo: 'El combate ya ha empezado' };
  const primero = siguienteTurno(e, { ...enc, ronda: 1, turno: null }, 1);
  if (!primero) return { ok: false, motivo: 'Nadie puede actuar en la primera ronda' };
  const { rondaFija: _f, ...sinFija } = enc;
  const conEnc = { ...e, encuentro: { ...sinFija, activo: true, ronda: primero.ronda, turno: primero.turno, permisoJugadores: reglasMesaDe(e).iniciativaJugadores } };
  return { ok: true, estado: alCambiarTurno(conEnc, { ...enc, activo: false }, primero, ahora) };
}

/** ¿Ya se llegó a ese turno antes (se volvió atrás después)? Se compara la ronda y el puesto en el orden. */
function yaJugado(enc: Encuentro, s: { turno: string; ronda: number }): boolean {
  const c = enc.cumbre;
  if (!c) return false;
  if (s.ronda !== c.ronda) return s.ronda < c.ronda;
  const lista = secuenciaRonda(enc, s.ronda);
  const i = lista.findIndex((p) => p.id === s.turno);
  const j = lista.findIndex((p) => p.id === c.turno);
  return i >= 0 && j >= 0 && i <= j;
}

/**
 * Pasa el turno adelante o atrás. `desde` es de quién era: si ya ha cambiado (otro pulsó antes), no vale. Hacia
 * delante, acaba lo que acaba al final y al inicio de cada turno y pasa la ronda (turnos.ts); hacia atrás solo se
 * corrige el turno (lo que acabó no vuelve).
 */
export function pasarTurno(e: Estado, dir: 1 | -1, desde: string | null, ahora = Date.now()): { ok: true; estado: Estado } | { ok: false; motivo: string } {
  const enc = e.encuentro;
  if (!enc?.activo) return { ok: false, motivo: 'El combate no ha empezado' };
  if (enc.turno !== desde) return { ok: false, motivo: 'El turno ya ha cambiado' };
  const s = siguienteTurno(e, enc, dir);
  if (!s) return { ok: false, motivo: dir > 0 ? 'Nadie puede actuar' : 'Es el primer turno del combate' };
  // Hacia delante, solo si es un turno nuevo: tras volver atrás, rehacer los turnos ya jugados no recupera otra vez la
  // acción ni las legendarias, ni acaba de nuevo lo de cada turno
  if (dir > 0 && !yaJugado(enc, s)) return { ok: true, estado: alCambiarTurno(e, enc, s, ahora) };
  // Hacia atrás (o adelante por turnos ya jugados), el turno recupera su `turnoDesde`: lo que ya se tiró sigue tirado
  return { ok: true, estado: { ...e, encuentro: { ...enc, turno: s.turno, ronda: s.ronda, turnoDesde: enc.inicios?.[s.turno] ?? ahora, avisos: [] } } };
}

/**
 * Saca a esos del orden. Si le tocaba a uno de ellos, el turno pasa al siguiente que actúa, como un cambio de turno
 * normal (recupera su acción y sus legendarias, acaba lo de «hasta el inicio de su próximo turno»…).
 */
export function quitarDeIniciativa(e: Estado, ids: string[], ahora = Date.now()): Estado {
  const enc = e.encuentro;
  if (!enc || !enc.orden.some((p) => ids.includes(p.id))) return e;
  let r = e;
  if (enc.activo && enc.turno && ids.includes(enc.turno)) {
    // El siguiente se busca sobre el estado sin ellos (como si ya no actuaran)
    const sin = { ...e, personajes: e.personajes.filter((p) => !ids.includes(p.id)), instancias: (e.instancias ?? []).map((i) => (ids.includes(i.id) ? { ...i, pvActual: 0 } : i)) };
    const s = siguienteTurno(sin, enc, 1);
    // Sin `turno` antes: el que se va no «termina» su turno
    r = s ? alCambiarTurno(e, { ...enc, turno: null }, s, ahora) : { ...e, encuentro: { ...enc, turno: null } };
  }
  const nuevo = r.encuentro!;
  return { ...r, encuentro: { ...nuevo, orden: nuevo.orden.filter((p) => !ids.includes(p.id)) } };
}

/**
 * Termina el combate: se olvidan la iniciativa y las rondas. [5e] Lo que duraba «hasta su próximo turno» acaba: fuera
 * de combate no hay turnos que lo terminen (si la mesa lleva los turnos a mano, se deja como está).
 */
export function terminarCombate(e: Estado): Estado {
  if (!e.encuentro) return e;
  const { encuentro: _fuera, ...resto } = e;
  return automatico(e, 'turnos') ? acabarCondicionesDeTurno(acabarEfectosDeTurno(resto).estado).estado : resto;
}

/** El orden tal como lo ve quien mira: sin los que no existen y, si no es el DM, sin las criaturas escondidas. */
export function ordenVisible(e: Estado, esDm: boolean): PuestoIniciativa[] {
  return (e.encuentro ? secuenciaRonda(e.encuentro) : []).filter((p) => {
    if (p.tipo === 'personaje') return e.personajes.some((x) => x.id === p.id);
    const i = instancia(e, p.id);
    return !!i && (esDm || !i.oculta);
  });
}

/** Los actores que aún no tienen iniciativa (personajes y criaturas en combate, sin las escondidas si no es el DM). */
export function sinIniciativa(e: Estado, esDm: boolean): string[] {
  const ya = new Set((e.encuentro?.orden ?? []).map((p) => p.id));
  return [
    ...e.personajes.map((p) => p.id),
    ...(e.instancias ?? []).filter((i) => i.pvActual > 0 && (esDm || !i.oculta)).map((i) => i.id),
  ].filter((id) => !ya.has(id));
}
