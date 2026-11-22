// Al empezar y acabar cada turno (docs/vtt/ANALISIS.md, A3.4). Cuando el turno pasa de uno a otro (iniciativa.ts):
//   · acaban los efectos y las condiciones «hasta el final de su próximo turno» de quien termina y los «hasta el inicio
//     de su próximo turno» de quien empieza (también los que dependen del turno de otro: `de`);
//   · al dar la vuelta al orden pasa una ronda (6 s) para todos: bajan los efectos y las condiciones con tiempo;
//   · quien empieza tiene cosas que tirar (`pendientesTurno`): su salvación de muerte si está a 0 PV y las salvaciones
//     que repiten sus condiciones al inicio o al final de su turno. Son tiradas: no las hace el reductor al pasar el
//     turno, sino quien las pulsa, con una acción aparte (`salvar-condicion`, o `salvacion-muerte`).
// Lo que acaba se apunta en el encuentro (`avisos`) para que todos lo vean.

import { actorDe, cambiarCondicionesActor, cambiarDetalleCondicion, claveCondicion, instancia, pasarTiempoCondiciones } from './actor';
import { tiradaDeValor } from './ataques';
import { estadoMuerte } from './automatizacion';
import { ABREV_CAR } from './catalogo';
import { efectosCondiciones } from './condiciones';
import { crearTirada, ESTILO_DM, estiloDe, QUIEN_DM, total, azar, type Tirada } from './dados';
import { edicionDe } from './ediciones';
import { valor } from './efectos';
import { hoja } from './hoja';
import { primerNombre } from './reglas';
import type { Caracteristica, DetalleCondicion, Duracion, Encuentro, Estado } from './tipos';
import { pasarTiempo, quitarEfectosSi, RONDA } from './uso';
import { recuperarLegendarias } from './monstruo';
import { recuperar } from './economia';
import { avanzarReloj } from './reloj';
import { automatico } from './automatismos';

type Momento = 'inicio' | 'fin';

/**
 * ¿Acaba esta duración en el inicio o el final del turno de `actor`? `portador`: quien la lleva. `turnoDesde`: el
 * turno que acaba (solo para «fin»): lo puesto durante ese mismo turno no acaba aún. Se compara el turno y no la hora,
 * porque los relojes de los navegadores no van a la par.
 */
export function acabaEnTurno(d: Duracion | undefined, portador: string, actor: string, momento: Momento, turnoDesde?: number): boolean {
  if (d?.tipo !== 'turno' || d.momento !== momento || (d.de ?? portador) !== actor) return false;
  return !(momento === 'fin' && d.enTurno !== undefined && d.enTurno === turnoDesde);
}

/** Apunta en un «hasta su próximo turno» en qué turno se pone (lo usa el reductor al ponerlo). */
export function conTurno(d: Duracion, e: Estado): Duracion {
  return d.tipo === 'turno' && d.enTurno === undefined && e.encuentro?.activo && e.encuentro.turnoDesde !== undefined
    ? { ...d, enTurno: e.encuentro.turnoDesde } : d;
}

const nombreDe = (e: Estado, id: string) => {
  const p = e.personajes.find((x) => x.id === id);
  return p ? primerNombre(p.nombre) : instancia(e, id)?.nombre ?? '¿?';
};

/** Quita lo que acaba en ese momento del turno de `actor`. Devuelve lo que ha acabado, con de quién es. */
function frontera(e: Estado, actor: string, momento: Momento, turnoDesde?: number): { estado: Estado; avisos: NonNullable<Encuentro['avisos']> } {
  const avisos: NonNullable<Encuentro['avisos']> = [];
  const portadores = [...e.personajes, ...(e.instancias ?? [])];
  // Efectos
  for (const p of portadores) {
    for (const ef of p.efectos ?? []) {
      if (ef.duracion.tipo === 'turno' && acabaEnTurno(ef.duracion, p.id, actor, momento, turnoDesde)) {
        avisos.push({ id: p.id, texto: `${ef.nombre} (${nombreDe(e, p.id)})` });
      }
    }
  }
  let r = avisos.length
    ? quitarEfectosSi(e, (p, ef) => acabaEnTurno(ef.duracion, p.id, actor, momento, turnoDesde))
    : e;
  // Condiciones
  for (const p of portadores) {
    const acaban = Object.entries(p.detalleCondiciones ?? {})
      .filter(([, d]) => acabaEnTurno(d.duracion, p.id, actor, momento, turnoDesde)).map(([k]) => k);
    if (!acaban.length) continue;
    const quitar = p.condiciones.filter((c) => acaban.includes(claveCondicion(c)));
    for (const c of quitar) avisos.push({ id: p.id, texto: `${c} (${nombreDe(e, p.id)})` });
    r = cambiarCondicionesActor(r, p.id, { quitar });
  }
  return { estado: r, avisos };
}

/**
 * Lo que pasa al cambiar de turno hacia delante: acaba lo de final del turno de `antes.turno`, pasa una ronda si se
 * ha dado la vuelta y acaba lo de inicio del turno de `despues.turno`. El encuentro queda con `despues`, la hora del
 * turno nuevo (`ahora`) y los avisos.
 */
export function alCambiarTurno(e: Estado, antes: Encuentro, despues: Pick<Encuentro, 'turno' | 'ronda'>, ahora: number): Estado {
  let r = e;
  const avisos: NonNullable<Encuentro['avisos']> = [];
  // Si la mesa lo lleva a mano (automatismos.ts), al pasar el turno no acaba nada solo: solo avanza el reloj
  const solo = automatico(e, 'turnos');
  if (solo && antes.activo && antes.turno) {
    const f = frontera(r, antes.turno, 'fin', antes.turnoDesde);
    r = f.estado; avisos.push(...f.avisos);
  }
  if (!solo && antes.activo && despues.ronda > antes.ronda) r = avanzarReloj(r, RONDA * (despues.ronda - antes.ronda));
  if (solo && antes.activo && despues.ronda > antes.ronda) {
    // [5e] Una ronda son 6 segundos para todos
    const ids = r.personajes.map((p) => p.id);
    const conEfectos = pasarTiempo(r, ids, RONDA * (despues.ronda - antes.ronda));
    for (const t of conEfectos.terminados) avisos.push({ id: '', texto: t });
    const conCond = pasarTiempoCondiciones(conEfectos.estado, RONDA * (despues.ronda - antes.ronda));
    for (const t of conCond.terminadas) avisos.push({ id: '', texto: t });
    // Y el reloj de la campaña avanza lo mismo
    r = avanzarReloj(conCond.estado, RONDA * (despues.ronda - antes.ronda));
  }
  if (despues.turno) {
    const f = solo ? frontera(r, despues.turno, 'inicio') : { estado: r, avisos: [] };
    r = recuperar(recuperarLegendarias(f.estado, despues.turno), despues.turno);
    avisos.push(...f.avisos);
  }
  const inicios = despues.turno ? { ...antes.inicios, [despues.turno]: ahora } : antes.inicios;
  return { ...r, encuentro: { ...antes, activo: true, ...despues, turnoDesde: ahora, avisos: avisos.slice(0, 20), ...(inicios ? { inicios } : {}) } };
}

/** Los avisos que puede ver quien mira: sin los de criaturas escondidas (ni las que no recibe) si no es el DM. */
export function avisosVisibles(e: Estado, esDm: boolean): string[] {
  return (e.encuentro?.avisos ?? []).filter((a) => {
    if (esDm || !a.id) return true;
    if (e.personajes.some((p) => p.id === a.id)) return true;
    const i = instancia(e, a.id);
    return !!i && !i.oculta;
  }).map((a) => a.texto);
}

// ── Lo que hay que tirar en el turno ─────────────────────────────

export type Pendiente =
  | { tipo: 'muerte'; actorId: string }
  | { tipo: 'salvacion'; actorId: string; clave: string; condicion: string; car: Caracteristica; cd: number; cuando: Momento };

/** Lo que tiene que tirar quien tiene el turno y aún no ha tirado en este turno. */
export function pendientesTurno(e: Estado): Pendiente[] {
  const enc = e.encuentro;
  if (!enc?.activo || !enc.turno || !automatico(e, 'pendientesTurno')) return [];
  const id = enc.turno;
  const r: Pendiente[] = [];
  const p = e.personajes.find((x) => x.id === id);
  if (p && estadoMuerte(p) === 'cayendo') {
    // ¿Ya la ha tirado en este turno? (lo apunta aplicarSalvacionMuerte)
    if (p.muerte?.enTurno === undefined || p.muerte.enTurno !== enc.turnoDesde) r.push({ tipo: 'muerte', actorId: id });
  }
  const a = actorDe(e, id);
  for (const c of a?.condiciones ?? []) {
    const clave = claveCondicion(c);
    const d = a!.detalleCondiciones[clave];
    if (!d?.salvacion || (enc.turnoDesde !== undefined && d.salvadaEn === enc.turnoDesde)) continue;
    r.push({ tipo: 'salvacion', actorId: id, clave, condicion: c, ...d.salvacion });
  }
  return r;
}

/** Tira la salvación que repite una condición. Si la supera, la condición se acaba. */
export function prepararSalvacionCondicion(
  e: Estado, actorId: string, clave: string, generar: (caras: number) => number = azar,
): { ok: true; tirada: Tirada; exito: boolean; condicion: string; detalle: DetalleCondicion } | { ok: false; motivo: string } {
  const a = actorDe(e, actorId);
  const d = a?.detalleCondiciones[clave];
  const condicion = a?.condiciones.find((c) => claveCondicion(c) === clave);
  if (!a || !d?.salvacion || !condicion) return { ok: false, motivo: 'Esa condición ya no está' };
  const { car, cd } = d.salvacion;
  const motivo = `Salvación de ${ABREV_CAR[car]} · ${condicion} (CD ${cd})`;
  const p = e.personajes.find((x) => x.id === actorId);
  let prep;
  if (p) prep = tiradaDeValor(hoja(e, p).salvaciones[car], motivo, { salvacion: true });
  else {
    const i = instancia(e, actorId)!;
    const cond = efectosCondiciones(i, edicionDe(e));
    const desv = [...cond.desvSalv, ...(car === 'des' ? cond.desvSalvDes : [])];
    prep = tiradaDeValor({ ...valor(a.salvaciones[car] ?? 0, ABREV_CAR[car]), ...(desv.length ? { desv } : {}) }, motivo, { salvacion: true });
  }
  const i = p ? undefined : instancia(e, actorId);
  const tirada = crearTirada({
    quien: p ? p.id : QUIEN_DM, nombre: p ? primerNombre(p.nombre) : a.nombre, estilo: p ? estiloDe(p) : ESTILO_DM,
    seleccion: prep.seleccion, modificador: prep.modificador, motivo: p ? prep.motivo : `${prep.motivo} · ${a.nombre}`,
    ...(prep.modo ? { modo: prep.modo } : {}), sinCritico: true, ...(i?.oculta ? { privada: true } : {}),
  }, generar);
  // Fallar automáticamente las de FUE y DES (paralizado, aturdido…) ya lo cuenta la hoja con su desventaja; aquí basta la CD
  return { ok: true, tirada, exito: total(tirada) >= cd, condicion, detalle: d };
}

/** Aplica la salvación ya tirada: si la supera, acaba la condición; si no, queda apuntado que ya tiró en este turno. */
export function aplicarSalvacionCondicion(e: Estado, actorId: string, clave: string, exito: boolean, turno: number | undefined): Estado {
  const a = actorDe(e, actorId);
  const condiciones = a?.condiciones.filter((c) => claveCondicion(c) === clave) ?? [];
  if (!a || !condiciones.length) throw new Error('Esa condición ya no está');
  if (exito) return cambiarCondicionesActor(e, actorId, { quitar: condiciones });
  return turno === undefined ? e : cambiarDetalleCondicion(e, actorId, clave, (d) => ({ ...d, salvadaEn: turno }));
}
