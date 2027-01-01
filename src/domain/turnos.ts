// Al empezar y acabar cada turno (docs/vtt/ANALISIS.md, A3.4). Cuando el turno pasa de uno a otro (iniciativa.ts):
//   · acaban los efectos y las condiciones «hasta el final de su próximo turno» de quien termina y los «hasta el inicio
//     de su próximo turno» de quien empieza (también los que dependen del turno de otro: `de`);
//   · al dar la vuelta al orden pasa una ronda (6 s) para todos: bajan los efectos y las condiciones con tiempo;
//   · quien empieza tiene cosas que tirar (`pendientesTurno`): su salvación de muerte si está a 0 PV y las salvaciones
//     que repiten sus condiciones al inicio o al final de su turno. Son tiradas: no las hace el reductor al pasar el
//     turno, sino quien las pulsa, con una acción aparte (`salvar-condicion`, o `salvacion-muerte`).
// Lo que acaba se apunta en el encuentro (`avisos`) para que todos lo vean.

import { listaCon } from './texto';
import { actorDe, cambiarCondicionesActor, cambiarDetalleCondicion, claveCondicion, danarActor, instancia, pasarTiempoCondiciones } from './actor';
import { estadoMuerte } from './automatizacion';
import { ABREV_CAR } from './catalogo';
import { azar, crearTirada, ESTILO_DM, estiloDe, parsearFormula, QUIEN_DM, total, type Tirada } from './dados';
import { primerNombre } from './reglas';
import { conTurno } from './duracionTurno';
export { conTurno };
import type { Caracteristica, Duracion, EfectoTemporal, Encuentro, Estado, SalvacionRepetida } from './tipos';
import { aplicarEfecto, pasarTiempo, quitarEfectosSi, RONDA } from './uso';
import { recuperarLegendarias } from './monstruo';
import { economiaDe, recuperar } from './economia';
import { AGILIDAD_GASTADA } from './pasivasRaza';
import { darHeroica, heroicaAlEmpezarTurno } from './inspiracionHeroica';
import { avanzarReloj } from './reloj';
import { quemarLuces } from './luzMano';
import { automatico } from './automatismos';
import { aurasAlAcabarTurno } from './formasAasimar';
import { anotar } from './registro';
import { tirarSalvacion } from './salvaciones';
import { ventajaContraCondicion } from './resistenciaMagica';
import { pendientesPorTurno, porTurnoDeCondiciones, type PendientePorTurno } from './porTurno';
import { areasAlEmpezarTurno, areasPisadas, type AreaEnTurno } from './areasMesa';
import { reglasMesaDe } from './reglasMesa';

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

/** ¿Da acciones, adicionales o reacciones de más? */
const daEconomia = (mods: { objetivo: string }[] | undefined) =>
  !!mods?.some((m) => m.objetivo === 'acciones' || m.objetivo === 'adicionales' || m.objetivo === 'reacciones');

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
    // [Tabaxi] Feline Agility vuelve al pasar un turno sin moverse; usada, queda gastada
    r = agilidadFelina(r, antes.turno);
    // Lo que hace al acabar su turno, antes de que se le acabe a él lo que dure hasta aquí
    const aura = aurasAlAcabarTurno(r, antes.turno);
    r = aura.estado;
    for (const g of aura.golpes) avisos.push({ id: g.id, texto: `${g.nombre} recibe ${g.dano} ${g.tipo}` });
    // En el registro, sin las que el Máster tiene escondidas
    const vistas = aura.golpes.filter((g) => !instancia(r, g.id)?.oculta);
    if (vistas.length) {
      r = anotar(r, { id: `aura-${antes.turno}-${antes.turnoDesde ?? antes.ronda}`, fecha: ahora, autor: nombreDe(e, antes.turno), quien: antes.turno, tipo: 'mensaje', emote: true, texto: `hace daño con ${vistas[0].aura}: ${vistas.map((g) => `${g.nombre} recibe ${g.dano} ${g.tipo}`).join(', ')}` });
    }
    const f = frontera(r, antes.turno, 'fin', antes.turnoDesde);
    r = f.estado; avisos.push(...f.avisos);
  }
  if (!solo && antes.activo && despues.ronda > antes.ronda) r = quemarLuces(avanzarReloj(r, RONDA * (despues.ronda - antes.ronda)), RONDA * (despues.ronda - antes.ronda)).estado;
  if (solo && antes.activo && despues.ronda > antes.ronda) {
    // [5e] Una ronda son 6 segundos para todos
    const ids = r.personajes.map((p) => p.id);
    const conEfectos = pasarTiempo(r, ids, RONDA * (despues.ronda - antes.ronda));
    // Con su dueño: lo de una criatura oculta solo lo ve el Máster (avisosVisibles)
    conEfectos.terminados.forEach((t, k) => avisos.push({ id: conEfectos.de[k] ?? '', texto: t }));
    const conCond = pasarTiempoCondiciones(conEfectos.estado, RONDA * (despues.ronda - antes.ronda));
    conCond.terminadas.forEach((t, k) => avisos.push({ id: conCond.de[k] ?? '', texto: t }));
    // Y el reloj de la campaña avanza lo mismo
    r = avanzarReloj(conCond.estado, RONDA * (despues.ronda - antes.ronda));
    // [5e] Y las antorchas y lámparas encendidas arden (luzMano.ts)
    const luces = quemarLuces(r, RONDA * (despues.ronda - antes.ronda));
    luces.acabadas.forEach((t, k) => avisos.push({ id: luces.de[k] ?? '', texto: `Se acaba ${t}` }));
    r = luces.estado;
  }
  if (despues.turno && !solo) {
    // Aunque la mesa lleve los turnos a mano, lo que da acciones de más «hasta el inicio de su turno» (la Oleada de
    // acción) acaba aquí: la economía del turno se recupera siempre (abajo), y si no, esa acción de más se quedaría
    const quien = despues.turno;
    r = quitarEfectosSi(r, (p, ef) => acabaEnTurno(ef.duracion, p.id, quien, 'inicio') && daEconomia(ef.modificadores));
  }
  if (despues.turno) {
    const f = solo ? frontera(r, despues.turno, 'inicio') : { estado: r, avisos: [] };
    r = recuperar(recuperarLegendarias(f.estado, despues.turno), despues.turno);
    avisos.push(...f.avisos);
    // [2024] Heroic Warrior: al empezar su turno en combate, si no tiene inspiración, se la da
    const p = solo ? r.personajes.find((x) => x.id === despues.turno) : undefined;
    if (p && heroicaAlEmpezarTurno(p)) { r = darHeroica(r, [p.id], 'turno', 'Heroic Warrior'); avisos.push({ id: p.id, texto: `Inspiración heroica (${nombreDe(e, p.id)})` }); }
  }
  const inicios = despues.turno ? { ...antes.inicios, [despues.turno]: ahora } : antes.inicios;
  const cumbre = despues.turno ? { cumbre: { ronda: despues.ronda, turno: despues.turno } } : {};
  return { ...r, encuentro: { ...antes, activo: true, ...despues, turnoDesde: ahora, avisos: avisos.slice(0, 20), ...(inicios ? { inicios } : {}), ...cumbre } };
}

/** Al acabar el turno del tabaxi: si no se ha movido, Feline Agility vuelve; si la ha usado, queda gastada hasta entonces. */
function agilidadFelina(e: Estado, id: string): Estado {
  const efectos = e.personajes.find((x) => x.id === id)?.efectos ?? [];
  const usada = efectos.some((x) => x.nombre === 'Agilidad felina');
  if (!usada && !efectos.some((x) => x.nombre === AGILIDAD_GASTADA)) return e;
  const sin = quitarEfectosSi(e, (p, ef) => p.id === id && ef.nombre === AGILIDAD_GASTADA);
  if (!economiaDe(e, id).pies) return sin;
  return aplicarEfecto(sin, [id], { id: `agilidad-${id}`, nombre: AGILIDAD_GASTADA, duracion: { tipo: 'indefinida' }, modificadores: [{ objetivo: 'nota', texto: 'Feline Agility vuelve al pasar un turno entero sin moverse' }] });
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
  | PendientePorTurno
  | { tipo: 'muerte'; actorId: string }
  /** Empieza su turno dentro del área de un conjuro (Rayo de luna, Nube apestosa…): le toca su salvación otra vez. */
  | ({ tipo: 'area' } & AreaEnTurno)
  | { tipo: 'salvacion'; actorId: string; clave: string; condicion: string; car: Caracteristica; cd: number; cuando: Momento | 'dano' | 'lanzador'; /** Lo que le espera si la falla («petrificado»). */ siFalla?: string };

/** La clave de la salvación de un efecto (la de una condición es su nombre). */
const PREFIJO_EFECTO = 'efecto:';
export const claveDeEfecto = (id: string) => `${PREFIJO_EFECTO}${id}`;
const pendienteDeEfecto = (actorId: string, ef: EfectoTemporal, s: SalvacionRepetida) =>
  ({ tipo: 'salvacion' as const, actorId, clave: `${PREFIJO_EFECTO}${ef.id}`, condicion: ef.nombre, car: s.car, cd: s.cd, cuando: s.cuando });
const efectoDeClave = (e: Estado, actorId: string, clave: string) =>
  (clave.startsWith(PREFIJO_EFECTO) ? actorDe(e, actorId)?.efectos.find((ef) => ef.id === clave.slice(PREFIJO_EFECTO.length)) : undefined);

/** Lo que tiene que tirar quien tiene el turno y aún no ha tirado en este turno. */
export function pendientesTurno(e: Estado): Pendiente[] {
  const enc = e.encuentro;
  if (!enc?.activo || !enc.turno) return [];
  const id = enc.turno;
  const r: Pendiente[] = [];
  const p = e.personajes.find((x) => x.id === id);
  if (p && estadoMuerte(p) === 'cayendo' && automatico(e, 'ceroPv')) {
    // ¿Ya la ha tirado en este turno? (lo apunta aplicarSalvacionMuerte)
    if (p.muerte?.enTurno === undefined || p.muerte.enTurno !== enc.turnoDesde) r.push({ tipo: 'muerte', actorId: id });
  }
  const a = actorDe(e, id);
  for (const c of automatico(e, 'pendientesTurno') ? a?.condiciones ?? [] : []) {
    const clave = claveCondicion(c);
    const d = a!.detalleCondiciones[clave];
    if (!d?.salvacion || (enc.turnoDesde !== undefined && d.salvadaEn === enc.turnoDesde)) continue;
    r.push({ tipo: 'salvacion', actorId: id, clave, condicion: c, ...d.salvacion, ...(d.alFallar?.length ? { siFalla: d.alFallar.map((x) => x.condicion).join(' y ') } : {}) });
  }
  if (automatico(e, 'pendientesTurno')) {
    // Las de los efectos de un conjuro (Lentitud, Carne a piedra) y las que le toca repetir a cualquiera por haber recibido daño
    for (const ef of a?.efectos ?? []) {
      const s = ef.salvacion;
      if (s && s.cuando !== 'dano' && s.cuando !== 'lanzador' && !ef.debeSalvar && (enc.turnoDesde === undefined || ef.salvadaEn !== enc.turnoDesde)) r.push(pendienteDeEfecto(id, ef, s));
    }
    for (const x of [...e.personajes, ...(e.instancias ?? [])]) {
      for (const ef of x.efectos ?? []) if (ef.debeSalvar && ef.salvacion && x.pvActual > 0) r.push({ ...pendienteDeEfecto(x.id, ef, ef.salvacion), cuando: 'dano' });
      // Las que tocan al empezar el turno de quien lo lanzó (Prismatic Spray: el rayo violeta)
      for (const ef of x.efectos ?? []) if (ef.salvacion?.cuando === 'lanzador' && ef.lanzadorId === id && ef.salvadaEn !== enc.turnoDesde) r.push(pendienteDeEfecto(x.id, ef, ef.salvacion));
    }
  }
  // Daño continuo, regeneración y recargas (porTurno.ts)
  if (automatico(e, 'porTurno')) {
    r.push(...pendientesPorTurno(e, id, enc.turnoDesde), ...porTurnoDeCondiciones(e, id, enc.turnoDesde));
    // Las áreas que dejan los conjuros en el mapa y lo pillan al empezar su turno (areasMesa.ts)
    if (a && a.pvActual > 0) r.push(...areasAlEmpezarTurno(e, id, reglasMesaDe(e).plantillas, enc.turnoDesde).map((x) => ({ tipo: 'area' as const, ...x })));
    r.push(...areasPisadas(e, reglasMesaDe(e).plantillas, enc.turnoDesde, id).map((x) => ({ tipo: 'area' as const, ...x })));
  }
  return r;
}

/** Tira la salvación que repite una condición. Si la supera, la condición se acaba. */
export function prepararSalvacionCondicion(
  e: Estado, actorId: string, clave: string, generar: (caras: number) => number = azar,
): { ok: true; tirada: Tirada; exito: boolean; condicion: string; cd: number; nota: string; dano?: Tirada } | { ok: false; motivo: string } {
  const a = actorDe(e, actorId);
  const ef = efectoDeClave(e, actorId, clave);
  if (a && ef?.salvacion) {
    const s = ef.salvacion;
    const motivo = `Salvación de ${ABREV_CAR[s.car]} · ${ef.nombre} (CD ${s.cd})`;
    // «…to avoid or end the charmed condition»: las condiciones que puso el mismo lanzamiento
    const suyas = ef.lanzamientoId ? a.condiciones.filter((c) => a.detalleCondiciones[claveCondicion(c)]?.lanzamientoId === ef.lanzamientoId) : [];
    // [5e] Tasha's Hideous Laughter: «advantage on the saving throw if it's triggered by damage»
    const ventaja = ventajaContraCondicion(e, actorId, suyas, [s.dano?.tipo]) ?? (ef.debeSalvar && s.ventajaAlDano ? 'por recibir daño' : undefined);
    const t = tirarSalvacion(e, actorId, s.car, s.cd, motivo, generar, undefined, ventaja)!.tirada;
    const exito = total(t) >= s.cd;
    const f = !exito && s.dano ? parsearFormula(s.dano.formula) : null;
    const p = e.personajes.find((x) => x.id === actorId);
    const dano = f ? crearTirada({
      quien: p ? p.id : QUIEN_DM, nombre: p ? primerNombre(p.nombre) : a.nombre, estilo: p ? estiloDe(p) : ESTILO_DM, ...f, sinCritico: true, minimo: 0,
      motivo: `${ef.nombre} · daño${s.dano!.tipo ? ` ${s.dano!.tipo}` : ''}`, ...(t.privada ? { privada: true } : {}),
    }, generar) : undefined;
    return { ok: true, tirada: t, exito, condicion: ef.nombre, cd: s.cd, nota: notaSalvacion(ef, s, exito, dano), ...(dano ? { dano } : {}) };
  }
  const d = a?.detalleCondiciones[clave];
  const condicion = a?.condiciones.find((c) => claveCondicion(c) === clave);
  if (!a || !d?.salvacion || !condicion) return { ok: false, motivo: 'Esa condición ya no está' };
  const { car, cd } = d.salvacion;
  const s = tirarSalvacion(e, actorId, car, cd, `Salvación de ${ABREV_CAR[car]} · ${condicion} (CD ${cd})`, generar, undefined, ventajaContraCondicion(e, actorId, [condicion]))!;
  const tirada = s.tirada;
  const exito = total(tirada) >= cd;
  if (!exito && d.alFallar?.length) return { ok: true, tirada, exito, condicion, cd, nota: `Falla la CD ${cd}: queda ${listaCon(d.alFallar.map((x) => x.condicion)).toLowerCase()}.` };
  return { ok: true, tirada, exito, condicion, cd, nota: exito ? `Supera la CD ${cd}: se acaba ${condicion}.` : `Falla la CD ${cd}: sigue ${condicion}.` };
}

function notaSalvacion(ef: EfectoTemporal, s: SalvacionRepetida, exito: boolean, dano: Tirada | undefined): string {
  const h = s.hacen;
  if (h) {
    const ex = (h.exitosVan ?? 0) + (exito ? 1 : 0), fa = (h.fallosVan ?? 0) + (exito ? 0 : 1);
    if (ex >= h.exitos) return `Supera la CD ${s.cd}: se acaba ${ef.nombre}.`;
    if (fa >= h.fallos) return `Falla la CD ${s.cd}: ${h.fuera ? 'desaparece en otro plano' : h.alFallar?.length ? `queda ${listaCon(h.alFallar).toLowerCase()}` : `${ef.nombre} ya no se puede evitar`}.`;
    return `${exito ? 'Supera' : 'Falla'} la CD ${s.cd}: lleva ${ex} de ${h.exitos} superadas y ${fa} de ${h.fallos} falladas.`;
  }
  if (exito) return `Supera la CD ${s.cd}: se acaba ${ef.nombre}.`;
  return `Falla la CD ${s.cd}: ${dano ? `recibe ${total(dano)} de daño${s.dano?.tipo ? ` ${s.dano.tipo}` : ''}` : s.agotamiento ? 'gana un nivel de agotamiento' : `sigue ${ef.nombre}`}.`;
}

/** La de un efecto: superada, se va con todo lo de su lanzamiento; fallada, lo que diga (daño, agotamiento, otra condición). */
function aplicarSalvacionEfecto(e: Estado, actorId: string, ef: EfectoTemporal, exito: boolean, turno: number | undefined, dano: Tirada | undefined): Estado {
  const s = ef.salvacion;
  if (!s) throw new Error('Ese efecto ya no pide una salvación');
  const suyo = (x: EfectoTemporal) => x.id === ef.id || (!!ef.lanzamientoId && x.lanzamientoId === ef.lanzamientoId);
  const h = s.hacen && { ...s.hacen, exitosVan: (s.hacen.exitosVan ?? 0) + (exito ? 1 : 0), fallosVan: (s.hacen.fallosVan ?? 0) + (exito ? 0 : 1) };
  if (h ? h.exitosVan >= h.exitos : exito) return quitarEfectosSi(e, (p, x) => p.id === actorId && suyo(x));
  const decidido = !!h && h.fallosVan >= h.fallos;
  // El rayo violeta: deja de estar cegado y se va a otro plano, para quedarse
  if (decidido && h.fuera) {
    const { salvacion: _s, debeSalvar: _d, ...resto } = ef;
    return aplicarEfecto(quitarEfectosSi(e, (p, x) => p.id === actorId && suyo(x)), [actorId], { ...resto, fuera: true, duracion: { tipo: 'indefinida' }, modificadores: [{ objetivo: 'nota', texto: 'En otro plano: el Máster decide cuál. Quita el efecto si vuelve' }] });
  }
  const poner = <T extends { id: string; efectos?: EfectoTemporal[] }>(x: T): T => (x.id !== actorId ? x : {
    ...x, efectos: x.efectos?.map((y) => {
      if (y.id !== ef.id) return y;
      const { debeSalvar: _d, salvacion: _s, ...resto } = y;
      return { ...resto, ...(decidido ? {} : { salvacion: h ? { ...s, hacen: h } : s }), ...(turno === undefined || ef.debeSalvar ? {} : { salvadaEn: turno }) };
    }),
  });
  let r: Estado = { ...e, personajes: e.personajes.map(poner), ...(e.instancias ? { instancias: e.instancias.map(poner) } : {}) };
  if (decidido && h.alFallar?.length) {
    r = cambiarCondicionesActor(r, actorId, { anadir: h.alFallar, detalle: { ...(ef.lanzadorId ? { origen: ef.lanzadorId } : {}), fuente: ef.nombre, desde: 0, ...(ef.lanzamientoId ? { lanzamientoId: ef.lanzamientoId } : {}) } });
  }
  if (s.agotamiento) r = cambiarCondicionesActor(r, actorId, { agotamiento: (actorDe(r, actorId)?.agotamiento ?? 0) + 1 });
  if (dano) r = danarActor(r, actorId, total(dano), { magico: true, ...(s.dano?.tipo ? { tipo: s.dano.tipo } : {}) }).estado;
  return r;
}

/** Aplica la salvación ya tirada: si la supera, acaba la condición; si no, queda apuntado que ya tiró en este turno. */
export function aplicarSalvacionCondicion(e: Estado, actorId: string, clave: string, exito: boolean, turno: number | undefined, dano?: Tirada): Estado {
  const ef = efectoDeClave(e, actorId, clave);
  // Se libra del conjuro entero con su prueba (Phantasmal Force): se acaba también para quien lo lanzó
  if (ef?.zafar && exito) return quitarEfectosSi(e, (p, x) => (p.id === actorId && x.id === ef.id) || (!!ef.lanzamientoId && x.lanzamientoId === ef.lanzamientoId));
  if (ef) return aplicarSalvacionEfecto(e, actorId, ef, exito, turno, dano);
  const a = actorDe(e, actorId);
  const condiciones = a?.condiciones.filter((c) => claveCondicion(c) === clave) ?? [];
  if (!a || !condiciones.length) throw new Error('Esa condición ya no está');
  if (exito) {
    const r = cambiarCondicionesActor(e, actorId, { quitar: condiciones });
    // [5e] «Ending the spell on itself»: la de un conjuro (Inmovilizar persona) se lleva su marca y las demás condiciones
    // que le puso (Risa horrible: Derribado e Incapacitado)
    const lanz = a.detalleCondiciones[clave]?.lanzamientoId;
    return lanz ? quitarEfectosSi(r, (p, ef) => p.id === actorId && ef.lanzamientoId === lanz) : r;
  }
  // «On a failure, the target is petrified»: lo que viene detrás, en su lugar
  const d = a.detalleCondiciones[clave];
  if (d?.alFallar?.length) {
    return d.alFallar.reduce((r, { condicion, duracion, ...x }) => cambiarCondicionesActor(r, actorId, { anadir: [condicion], detalle: {
      desde: d.desde, ...(d.origen ? { origen: d.origen } : {}), ...(d.fuente ? { fuente: d.fuente } : {}), ...(duracion ? { duracion: conTurno(duracion, e) } : {}), ...x,
      ...(x.salvacion && turno !== undefined ? { salvadaEn: turno } : {}),
    } }), cambiarCondicionesActor(e, actorId, { quitar: condiciones }));
  }
  return turno === undefined ? e : cambiarDetalleCondicion(e, actorId, clave, (d) => ({ ...d, salvadaEn: turno }));
}
