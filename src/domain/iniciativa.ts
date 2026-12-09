// Iniciativa y turnos (docs/vtt/ANALISIS.md, A3.2 y A3.3). El encuentro guarda el orden de iniciativa, la ronda y a
// quién le toca (`Estado.encuentro`). Los actores son personajes y criaturas en combate (actor.ts).
//   · Tirar: la del personaje sale de su hoja (con la ventaja o desventaja de sus condiciones); la de la criatura, del
//     modificador de DES de su plantilla. Los empates los gana el de más DES; si siguen, los personajes.
//   · Sorpresa según la edición: en 2014 el sorprendido no actúa en la primera ronda; en 2024 tira con desventaja.
//   · Los turnos se saltan a las criaturas derrotadas, a los personajes que ya no están y a los sorprendidos en la
//     primera ronda (2014). Un personaje a 0 PV no se salta: tira sus salvaciones de muerte.
// Como siempre, los dados se tiran al preparar (`prepararIniciativa`) y la acción lleva los puestos ya tirados.
//
// Ojo con lo escondido: con tablas, un jugador no recibe las criaturas ocultas, pero el orden sí las lleva (es una
// fila). Por eso un id de criatura que no se conoce no se salta al pasar turno (puede ser una escondida) y la pantalla
// no la enseña (`ordenVisible`).

import { tiradaDeValor } from './ataques';
import { instancia, lista, plantillaDe } from './actor';
import { efectosCondiciones } from './condiciones';
import { crearTirada, ESTILO_DM, estiloDe, QUIEN_DM, total, azar, type Tirada } from './dados';
import { edicionDe, type Edicion } from './ediciones';
import { valor, type Valor } from './efectos';
import { hoja } from './hoja';
import { modificador, primerNombre } from './reglas';
import type { Encuentro, Estado, PuestoIniciativa } from './tipos';
import { alCambiarTurno } from './turnos';

export const SIN_ENCUENTRO: Encuentro = { activo: false, ronda: 0, turno: null, orden: [] };


/** El bono de iniciativa de un actor (con su ventaja o desventaja) y su DES para los empates; null si no existe. */
export function bonoIniciativa(e: Estado, id: string): { tipo: PuestoIniciativa['tipo']; valor: Valor; desempate: number } | null {
  const p = e.personajes.find((x) => x.id === id);
  if (p) {
    const h = hoja(e, p);
    return { tipo: 'personaje', valor: h.iniciativa, desempate: h.mod.des };
  }
  const i = instancia(e, id);
  if (!i) return null;
  const c = plantillaDe(e, i);
  const des = c?.caracteristicas?.des !== undefined ? modificador(c.caracteristicas.des) : 0;
  const cond = efectosCondiciones(i, edicionDe(e), lista(c?.inmunidades));
  const v = valor(des, 'DES');
  return {
    tipo: 'criatura',
    valor: { ...v, ...(cond.desvIniciativa.length ? { desv: cond.desvIniciativa } : {}), ...(cond.ventIniciativa.length ? { vent: cond.ventIniciativa } : {}) },
    desempate: des,
  };
}

export interface PlanIniciativa {
  /** Las tiradas, para enseñarlas en la mesa y anotarlas (las de criaturas escondidas, privadas). */
  tiradas: Tirada[];
  puestos: PuestoIniciativa[];
}

/** Tira la iniciativa de esos actores. Los que ya no existen se saltan. */
export function prepararIniciativa(
  e: Estado, ids: string[], o: { sorprendidos?: string[]; generar?: (caras: number) => number; agrupar?: boolean } = {},
): PlanIniciativa {
  const ed = edicionDe(e);
  const sorprendidos = new Set(o.sorprendidos ?? []);
  const tiradas: Tirada[] = [];
  const puestos: PuestoIniciativa[] = [];
  // Con `agrupar`, las criaturas de la misma plantilla (y la misma sorpresa) tiran una vez y comparten el resultado
  const grupos = new Map<string, number>();
  for (const id of new Set(ids)) {
    const b = bonoIniciativa(e, id);
    if (!b) continue;
    const sorprendido = sorprendidos.has(id);
    const plantilla = b.tipo === 'criatura' ? instancia(e, id)?.criaturaId : undefined;
    const claveGrupo = o.agrupar && plantilla ? `${plantilla}:${sorprendido}` : null;
    if (claveGrupo && grupos.has(claveGrupo)) {
      puestos.push({ id, tipo: b.tipo, iniciativa: grupos.get(claveGrupo)!, desempate: b.desempate, ...(sorprendido ? { sorprendido: true } : {}) });
      continue;
    }
    // [5e 2024] Sorprendido: desventaja en la iniciativa
    const v = sorprendido && ed === '2024' ? { ...b.valor, desv: [...(b.valor.desv ?? []), 'Sorprendido'] } : b.valor;
    const prep = tiradaDeValor(v, `Iniciativa${sorprendido ? ' · sorprendido' : ''}`);
    const p = e.personajes.find((x) => x.id === id);
    const i = p ? undefined : instancia(e, id);
    const t = crearTirada({
      quien: p ? p.id : QUIEN_DM, nombre: p ? primerNombre(p.nombre) : i!.nombre, estilo: p ? estiloDe(p) : ESTILO_DM,
      seleccion: prep.seleccion, modificador: prep.modificador, motivo: p ? prep.motivo : `${prep.motivo} · ${claveGrupo ? `${plantillaDe(e, i!)?.nombre ?? i!.nombre} (todas)` : i!.nombre}`,
      ...(prep.modo ? { modo: prep.modo } : {}), sinCritico: true, ...(i?.oculta ? { privada: true } : {}),
    }, o.generar ?? azar);
    if (claveGrupo) grupos.set(claveGrupo, total(t));
    tiradas.push(t);
    puestos.push({ id, tipo: b.tipo, iniciativa: total(t), desempate: b.desempate, ...(sorprendido ? { sorprendido: true } : {}) });
  }
  return { tiradas, puestos };
}

/** Un puesto puesto a mano (el jugador tiró con sus dados de verdad, o el DM lo corrige). */
export function puestoFijo(e: Estado, id: string, iniciativa: number, sorprendido?: boolean): PuestoIniciativa | null {
  const b = bonoIniciativa(e, id);
  const ya = e.encuentro?.orden.find((x) => x.id === id);
  if (!b && !ya) return null;
  const s = sorprendido ?? ya?.sorprendido;
  return { id, tipo: b?.tipo ?? ya!.tipo, iniciativa: Math.round(iniciativa), desempate: b?.desempate ?? ya!.desempate, ...(s ? { sorprendido: true } : {}) };
}

/** De más a menos iniciativa; en un empate, más DES; luego los personajes; luego por id (igual en todos los navegadores). */
export function ordenar(puestos: PuestoIniciativa[]): PuestoIniciativa[] {
  return [...puestos].sort((a, b) => b.iniciativa - a.iniciativa || b.desempate - a.desempate
    || (a.tipo === b.tipo ? 0 : a.tipo === 'personaje' ? -1 : 1) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function validarPuestos(puestos: PuestoIniciativa[]): string | null {
  if (!puestos.length) return 'No hay a quién tirarle la iniciativa';
  for (const p of puestos) {
    if (!p.id || (p.tipo !== 'personaje' && p.tipo !== 'criatura')) return 'Puesto de iniciativa no válido';
    if (!Number.isInteger(p.iniciativa) || p.iniciativa < -20 || p.iniciativa > 99) return 'La iniciativa tiene que ser un número entero';
    if (!Number.isFinite(p.desempate)) return 'Puesto de iniciativa no válido';
  }
  return null;
}

/** Mete (o cambia) esos puestos en el orden. Si el combate ya ha empezado, el turno sigue siendo de quien era. */
export function ponerIniciativa(e: Estado, puestos: PuestoIniciativa[]): Estado {
  const enc = e.encuentro ?? SIN_ENCUENTRO;
  const nuevos = new Set(puestos.map((p) => p.id));
  return { ...e, encuentro: { ...enc, orden: ordenar([...enc.orden.filter((p) => !nuevos.has(p.id)), ...puestos]) } };
}

/** ¿Le toca a este puesto en esa ronda, o se salta? */
export function actua(e: Estado, p: PuestoIniciativa, ronda: number, ed: Edicion = edicionDe(e)): boolean {
  if (p.sorprendido && ed === '2014' && ronda === 1) return false;
  if (p.tipo === 'personaje') return e.personajes.some((x) => x.id === p.id);
  // Una criatura que no se conoce puede ser una escondida (con tablas, el jugador no la recibe): no se salta
  const i = instancia(e, p.id);
  return !i || i.pvActual > 0;
}

/**
 * El siguiente (o el anterior) al que le toca desde `desde` (su id), con la ronda en la que cae. Al pasar del último
 * se empieza otra ronda; hacia atrás, al pasar del primero se vuelve a la anterior (nunca antes de la primera).
 * null si no le toca a nadie.
 */
export function siguienteTurno(e: Estado, enc: Encuentro, dir: 1 | -1): { turno: string; ronda: number } | null {
  const n = enc.orden.length;
  if (!n) return null;
  const ed = edicionDe(e);
  let i = enc.orden.findIndex((p) => p.id === enc.turno);
  let ronda = enc.ronda;
  if (i < 0) { i = dir > 0 ? -1 : n; }
  for (let paso = 0; paso < n * 2 + 1; paso++) {
    i += dir;
    if (i >= n) { i = 0; ronda++; }
    if (i < 0) {
      if (ronda <= 1) return null;
      i = n - 1; ronda--;
    }
    if (actua(e, enc.orden[i], ronda, ed)) return { turno: enc.orden[i].id, ronda };
  }
  return null;
}

/** Empieza el combate: primera ronda, le toca al primero que actúa (y acaba lo de inicio de su turno, turnos.ts). */
export function empezarCombate(e: Estado, ahora = Date.now()): { ok: true; estado: Estado } | { ok: false; motivo: string } {
  const enc = e.encuentro;
  if (!enc?.orden.length) return { ok: false, motivo: 'Tirad antes la iniciativa' };
  if (enc.activo) return { ok: false, motivo: 'El combate ya ha empezado' };
  const primero = siguienteTurno(e, { ...enc, ronda: 1, turno: null }, 1);
  if (!primero) return { ok: false, motivo: 'Nadie puede actuar en la primera ronda' };
  const conEnc = { ...e, encuentro: { ...enc, activo: true, ronda: primero.ronda, turno: primero.turno } };
  return { ok: true, estado: alCambiarTurno(conEnc, { ...enc, activo: false }, primero, ahora) };
}

/** ¿Ya se llegó a ese turno antes (se volvió atrás después)? Se compara la ronda y el puesto en el orden. */
function yaJugado(enc: Encuentro, s: { turno: string; ronda: number }): boolean {
  const c = enc.cumbre;
  if (!c) return false;
  if (s.ronda !== c.ronda) return s.ronda < c.ronda;
  const i = enc.orden.findIndex((p) => p.id === s.turno);
  const j = enc.orden.findIndex((p) => p.id === c.turno);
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

/** Termina el combate: se olvidan la iniciativa y las rondas. */
export function terminarCombate(e: Estado): Estado {
  if (!e.encuentro) return e;
  const { encuentro: _fuera, ...resto } = e;
  return resto;
}

/** El orden tal como lo ve quien mira: sin los que no existen y, si no es el DM, sin las criaturas escondidas. */
export function ordenVisible(e: Estado, esDm: boolean): PuestoIniciativa[] {
  return (e.encuentro?.orden ?? []).filter((p) => {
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
