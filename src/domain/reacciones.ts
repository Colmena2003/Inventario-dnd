// Reacciones como datos (docs/vtt/ANALISIS.md, A2.9): las más comunes, con lo que las desencadena. Cuando pasa (te
// atacan, te dañan), a quien tiene la reacción disponible le sale en el registro para usarla de un clic: gasta su
// reacción (economia.ts), el espacio si es un conjuro, y aplica lo que hace si es un efecto (Escudo: +5 a la CA hasta el
// inicio de su próximo turno). Lo demás (la mitad del daño de Esquiva asombrosa, el fuego de Represión infernal) queda
// dicho en el registro para aplicarlo con lo de siempre (A3.5). Se reconocen por el nombre, en español o en inglés.

import { automatico } from './automatismos';
import { agotadoRecurso, gastar } from './economia';
import { conTurno } from './turnos';
import { espaciosConExtra, gastarEspacio, gastarPacto, lanzarConjuro, pacto } from './conjuros';
import { espaciosDeObjetos } from './conjurosObjeto';
import { actorDe, instancia, normalizar } from './actor';
import { anotar } from './registro';
import { ajustarD20 } from './tiradasPj';
import type { EntradaRegistro, Estado, HabilidadCriatura, HabilidadPj, Personaje, PlantillaEfecto } from './tipos';
import { aplicarEfecto, quitarEfectosSi } from './uso';
import { edicionDe, edicionPj, type Edicion } from './ediciones';
import { azar, crearTirada, estiloDe, QUIEN_DM, total, type Tirada } from './dados';
import { bonosDeHoja } from './lanzamiento';
import { hoja } from './hoja';
import { primerNombre } from './reglas';
import { tirarSalvacion } from './salvaciones';
import { condicionDe, reglaDe } from './condiciones';
import { cambiarPv } from './personajes';
import { conPersonaje as fijarPj } from './conPersonaje';
import { esAguantePiedra } from './rasgosRaza';

export type Disparo = 'te-atacan' | 'te-danan' | 'lanzan-conjuro';

export interface DefReaccion {
  id: string;
  nombre: string;
  nombres: RegExp;
  disparo: Disparo;
  /** Qué hace, para el registro. */
  texto: string;
  /** Lo que se aplica solo a quien la usa. */
  efecto?: PlantillaEfecto;
  /** Un rasgo que no se reconoce por su nombre (la raza entera lleva el de la raza): Aguante de piedra del goliat. */
  reconoce?: (h: HabilidadPj) => boolean;
}

export const REACCIONES: DefReaccion[] = [
  {
    id: 'escudo', nombre: 'Escudo', nombres: /^(escudo|shield)$/, disparo: 'te-atacan',
    texto: '+5 a la CA hasta el inicio de su próximo turno, también contra este ataque.',
    efecto: { nombre: 'Escudo', duracion: { tipo: 'turno', momento: 'inicio' }, modificadores: [{ objetivo: 'ca', valor: 5 }] },
  },
  { id: 'esquiva', nombre: 'Esquiva asombrosa', nombres: /^(esquiva asombrosa|uncanny dodge)$/, disparo: 'te-atacan', texto: 'Recibe la mitad del daño de este ataque.' },
  { id: 'desviar', nombre: 'Desviar proyectiles', nombres: /^(desviar proyectiles|deflect missiles|deflect attacks|desviar ataques)$/, disparo: 'te-atacan', texto: 'Reduce el daño del ataque (1d10 + DES + nivel de monje).' },
  { id: 'represion', nombre: 'Represión infernal', nombres: /^(represion infernal|hellish rebuke)$/, disparo: 'te-danan', texto: 'Quien le ha dañado hace una salvación de DES o recibe fuego (2d10 a nivel 1).' },
  {
    id: 'contrahechizo', nombre: 'Contrahechizo', nombres: /^(contrahechizo|counterspell)$/, disparo: 'lanzan-conjuro',
    texto: 'Interrumpe el conjuro. 2014: falla si es de nivel igual o menor que tu espacio; si no, prueba con CD 10 + su nivel. 2024: quien lo lanza salva CON contra tu CD; si falla, se pierde y no gasta el espacio.',
  },
  {
    id: 'piedra', nombre: 'Aguante de piedra', nombres: /^(aguante de piedra|resistencia de piedra|aguante petreo|stone.?s endurance)$/, disparo: 'te-danan',
    texto: 'Tira 1d12 + CON y reduce el daño recibido en ese total.', reconoce: esAguantePiedra,
  },
  { id: 'absorber', nombre: 'Absorber elementos', nombres: /^(absorber elementos|absorb elements)$/, disparo: 'te-danan', texto: 'Resistencia a ese tipo de daño (ácido, frío, fuego, relámpago o trueno) hasta el inicio de su próximo turno.' },
];

export interface ReaccionDisponible { def: DefReaccion; habilidad: HabilidadPj }

/** ¿Es esa reacción la de ese rasgo? Por su nombre o, en las de raza, por lo que dice. */
const encaja = (def: DefReaccion, h: HabilidadPj) => def.reconoce?.(h) || def.nombres.test(normalizar(h.nombre));

/** El nombre de la reacción tal como se usa: el del rasgo o, si es la raza entera, el de la reacción. */
export const nombreReaccion = (r: ReaccionDisponible) => (r.def.reconoce?.(r.habilidad) ? r.def.nombre : r.habilidad.nombre);

/** El espacio más bajo con el que puede lanzar un conjuro de ese nivel (o la magia del pacto), o null si no le queda. */
export function espacioPara(p: Personaje, nivel: number, extra: readonly number[] = [], ed?: Edicion): { nivel: number; pacto?: boolean } | null {
  if (nivel <= 0) return { nivel: 0 };
  const max = espaciosConExtra(p, extra, ed);
  for (let n = nivel; n <= max.length; n++) if ((max[n - 1] ?? 0) - (p.espaciosUsados?.[n - 1] ?? 0) > 0) return { nivel: n };
  const pc = pacto(p);
  if (pc && pc.nivel >= nivel && (p.pactoUsados ?? 0) < pc.espacios) return { nivel: pc.nivel, pacto: true };
  return null;
}

/** Las reacciones que ese personaje puede usar ahora ante ese disparo: tiene el rasgo o el conjuro, su reacción y, si hace falta, espacio. */
export function reaccionesDe(e: Estado, personajeId: string, disparo: Disparo): ReaccionDisponible[] {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p || agotadoRecurso(e, personajeId, 'reaccion') || p.pvActual <= 0 || !automatico(e, 'reacciones')) return [];
  return (p.habilidades ?? []).flatMap((h) => {
    const def = REACCIONES.find((r) => r.disparo === disparo && encaja(r, h));
    if (!def) return [];
    // Un rasgo con usos (Aguante de piedra) sin ninguno que gastar
    if (def.reconoce && h.usosMax != null && (h.usos ?? h.usosMax) <= 0) return [];
    if (h.conjuro && h.conjuro.nivel > 0 && !h.conjuro.innato && !espacioPara(p, h.conjuro.nivel, espaciosDeObjetos(e, p), edicionDe(e))) return [];
    if (h.conjuro?.innato && h.usosMax != null && (h.usos ?? h.usosMax) <= 0) return [];
    return [{ def, habilidad: h }];
  });
}

/**
 * [MPMM, 5.5e] Aguante de piedra: los PV que devuelve, ya aplicado el daño de esa aplicación del registro. Reduce el
 * daño en 1d12 + CON, así que devuelve eso o lo que le quitó el golpe de sus PV (lo que se comieron sus PV temporales
 * no vuelve: ya se han gastado), lo que sea menos.
 */
export function devueltoPorPiedra(e: Estado, personajeId: string, aplicacionId: string, reduce: number): number {
  const ap = (e.registro ?? []).find((x) => x.id === aplicacionId);
  if (ap?.tipo !== 'aplicacion' || ap.estado !== 'hecha' || ap.cura) return 0;
  const o = ap.objetivos.find((x) => x.id === personajeId);
  const perdido = o?.pv ? o.pv[0] - o.pv[1] : o?.hecho ?? 0;
  return Math.max(0, Math.min(reduce, perdido));
}

/** El motivo de la tirada de Aguante de piedra (con él se sabe que ya se usó contra ese golpe). */
export const MOTIVO_PIEDRA = 'Aguante de piedra · 1d12 + CON';

/** ¿Ya usó Aguante de piedra contra el daño de esa aplicación del registro? */
export const piedraUsada = (e: Estado, personajeId: string, aplicacionId: string) =>
  (e.registro ?? []).some((x) => x.tipo === 'tirada' && x.efectoId === `piedra:${aplicacionId}` && x.quien === personajeId);

/** Lo que trae una reacción que tira dados: la tirada (ya hecha) y la aplicación del daño que la desencadena. */
export interface ExtraReaccion { tirada?: Tirada; aplicacionId?: string }

/** Usa la reacción: la gasta, gasta el espacio si es un conjuro, aplica su efecto y lo anota en el registro. */
export function usarReaccion(e: Estado, personajeId: string, habilidadId: string, entrada: EntradaRegistro, efectoId: string, extra: ExtraReaccion = {}): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  const h = p?.habilidades?.find((x) => x.id === habilidadId);
  const def = h && REACCIONES.find((r) => encaja(r, h));
  if (!p || !h || !def) throw new Error('Esa reacción ya no está en la ficha');
  if (def.reconoce && h.usosMax != null && (h.usos ?? h.usosMax) <= 0) throw new Error(`A ${p.nombre} no le quedan usos de ${def.nombre}`);
  if (agotadoRecurso(e, personajeId, 'reaccion')) throw new Error(`${p.nombre} ya ha gastado su reacción`);
  let r = e;
  if (h.conjuro) {
    const espacio = espacioPara(p, h.conjuro.nivel, espaciosDeObjetos(e, p), edicionDe(e));
    if (!espacio && !h.conjuro.innato) throw new Error(`${p.nombre} no tiene espacio para ${h.nombre}`);
    r = lanzarConjuro(r, personajeId, habilidadId, espacio ?? { nivel: 0 });
  }
  // La reacción se gasta aunque el rasgo no diga su coste
  r = gastar(r, personajeId, 'reaccion');
  // «Hasta el inicio de su próximo turno» apunta en qué turno se puso (turnos.ts)
  if (def.efecto) r = aplicarEfecto(r, [personajeId], { ...def.efecto, duracion: conTurno(def.efecto.duracion, e), id: efectoId });
  // Los usos de un rasgo que los tiene
  if (def.reconoce && h.usosMax != null) r = fijarPj(r, personajeId, (x) => ({ ...x, habilidades: (x.habilidades ?? []).map((y) => (y.id === h.id ? { ...y, usos: Math.max(0, (y.usos ?? y.usosMax ?? 1) - 1) } : y)) }));
  // Aguante de piedra: devuelve lo que reduce del golpe que acaba de recibir
  if (def.id === 'piedra' && extra.tirada && extra.aplicacionId) {
    const t = extra.tirada;
    if (piedraUsada(e, personajeId, extra.aplicacionId)) throw new Error(`${p.nombre} ya ha usado Aguante de piedra contra ese golpe`);
    if (t.quien !== personajeId || t.motivo !== MOTIVO_PIEDRA || t.dados.length !== 1 || t.dados[0].tipo !== 'd12') throw new Error('Aguante de piedra se tira con 1d12');
    const vuelve = devueltoPorPiedra(r, personajeId, extra.aplicacionId, Math.max(0, total(t)));
    if (vuelve > 0) r = cambiarPv(r, personajeId, vuelve).estado;
    const nota = vuelve > 0 ? `Aguante de piedra: reduce el daño en ${total(t)} y recupera ${vuelve} PV.` : `Aguante de piedra: reduce el daño en ${total(t)}, pero el golpe ya no le quitaba PV.`;
    // Suelta en el registro (la tarjeta del daño no enseña sus respuestas); `efectoId` dice contra qué golpe fue
    const { id, fecha, autor, quien } = entrada;
    return anotar(r, { id, fecha, autor, quien, tipo: 'tirada', tirada: t, nota, efectoId: `piedra:${extra.aplicacionId}` } as EntradaRegistro);
  }
  return anotar(r, entrada);
}

// ── Contrahechizo (desencadenante: alguien lanza un conjuro) ─────────────────────

/**
 * Contrahechizo según la edición de quien lo lanza (cada personaje usa la suya):
 *   · 2014: si el conjuro es de nivel igual o menor que el espacio usado, falla solo; si no, prueba de su característica
 *     de conjuros (sin competencia) contra CD 10 + el nivel del conjuro;
 *   · 2024: quien lanza el conjuro hace una salvación de CON contra su CD de conjuros; si la falla, el conjuro se
 *     pierde y, si gastó un espacio, no lo gasta.
 * La tirada sale aquí (azar del navegador); la acción lleva el resultado.
 */
export interface PlanContrahechizo {
  espacio: { nivel: number; pacto?: boolean };
  edicion: Edicion;
  /** El conjuro contrarrestado falla. */
  exito: boolean;
  /** Lo que se ha tirado (prueba en 2014, salvación del otro en 2024), si hizo falta. */
  tirada?: Tirada;
  /** Para el registro: «Fireball (nivel 3) falla: espacio de nivel 3». */
  texto: string;
}

export const esContrahechizo = (h: Pick<HabilidadPj, 'nombre'>) => /^(contrahechizo|counterspell)$/.test(normalizar(h.nombre));

export function prepararContrahechizo(e: Estado, personajeId: string, habilidadId: string, entradaId: string,
  o: { nivelEspacio?: number; generar?: (caras: number) => number } = {}): { ok: true; plan: PlanContrahechizo } | { ok: false; motivo: string } {
  const p = e.personajes.find((x) => x.id === personajeId);
  const h = p?.habilidades?.find((x) => x.id === habilidadId);
  const x = (e.registro ?? []).find((y) => y.id === entradaId);
  if (!p || !h?.conjuro || !esContrahechizo(h)) return { ok: false, motivo: 'No tiene Contrahechizo' };
  if (x?.tipo !== 'lanzamiento' || x.lanzamiento.rasgo) return { ok: false, motivo: 'Eso no es un conjuro' };
  if (x.quien === personajeId) return { ok: false, motivo: 'No puede contrarrestar su propio conjuro' };
  if (x.lanzamiento.contrarrestado) return { ok: false, motivo: 'Ese conjuro ya se ha contrarrestado' };
  if (agotadoRecurso(e, personajeId, 'reaccion')) return { ok: false, motivo: `${p.nombre} ya ha gastado su reacción` };
  const extra = espaciosDeObjetos(e, p);
  const ed = edicionPj(e, p);
  const espacio = espacioPara(p, Math.max(h.conjuro.nivel, o.nivelEspacio ?? 0), extra, ed);
  if (!espacio) return { ok: false, motivo: `${p.nombre} no tiene espacio para Contrahechizo` };
  const nivel = x.lanzamiento.nivel;
  const nombre = `${x.lanzamiento.nombre} (nivel ${nivel})`;
  const bonos = bonosDeHoja(hoja(e, p), h);
  const generar = o.generar ?? azar;
  if (ed === '2014') {
    if (nivel <= espacio.nivel) return { ok: true, plan: { espacio, edicion: ed, exito: true, texto: `${nombre} falla: el espacio de nivel ${espacio.nivel} lo anula` } };
    const cd = 10 + nivel;
    const tirada = ajustarD20(e, crearTirada({
      quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), seleccion: { d20: 1 },
      modificador: bonos.mod ?? 0, motivo: `Contrahechizo · prueba de característica de conjuros (CD ${cd})`, sinCritico: true,
    }, generar), generar);
    const exito = total(tirada) >= cd;
    return { ok: true, plan: { espacio, edicion: ed, exito, tirada, texto: `${nombre} ${exito ? 'falla' : 'sigue: no supera la prueba'}` } };
  }
  // 2024: salva quien lo lanza (personaje o criatura) contra la CD de conjuros de quien contrarresta
  const cd = bonos.cd ?? 10;
  const lanzador = x.lanzamiento.criatura ?? x.quien;
  const s = lanzador ? tirarSalvacion(e, lanzador, 'con', cd, `Salvación de CON · Contrahechizo (CD ${cd})`, generar) : null;
  if (!s) return { ok: false, motivo: 'Quien lanzó el conjuro ya no está' };
  return { ok: true, plan: { espacio, edicion: ed, exito: !s.supera, tirada: s.tirada, texto: `${nombre} ${s.supera ? 'sigue: supera la salvación' : 'se pierde'}` } };
}

/** Usa Contrahechizo: gasta su reacción y su espacio, marca el conjuro y, en 2024, devuelve el espacio a quien lo lanzó. */
export function usarContrahechizo(e: Estado, personajeId: string, habilidadId: string, entradaId: string, plan: PlanContrahechizo, base: Pick<EntradaRegistro, 'id' | 'fecha' | 'autor'>): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  const h = p?.habilidades?.find((x) => x.id === habilidadId);
  const x = (e.registro ?? []).find((y) => y.id === entradaId);
  if (!p || !h || !esContrahechizo(h)) throw new Error('Esa reacción ya no está en la ficha');
  if (x?.tipo !== 'lanzamiento') throw new Error('Ese conjuro ya no está en el registro');
  if (x.lanzamiento.contrarrestado) throw new Error('Ese conjuro ya se ha contrarrestado');
  if (agotadoRecurso(e, personajeId, 'reaccion')) throw new Error(`${p.nombre} ya ha gastado su reacción`);
  if (!Number.isInteger(plan.espacio.nivel) || plan.espacio.nivel < 3) throw new Error('Contrahechizo es de nivel 3');
  let r = lanzarConjuro(e, personajeId, habilidadId, plan.espacio);
  r = gastar(r, personajeId, 'reaccion');
  // El conjuro contrarrestado: su tarjeta lo dice; en 2024 no gasta el espacio (si era de un personaje)
  r = { ...r, registro: (r.registro ?? []).map((y) => (y.id === entradaId && y.tipo === 'lanzamiento'
    ? { ...y, lanzamiento: { ...y.lanzamiento, contrarrestado: { por: primerNombre(p.nombre), exito: plan.exito } } } : y)) };
  const l = x.lanzamiento;
  // El conjuro no tiene efecto: fuera lo que ya dejó (sus efectos y la concentración en él)
  if (plan.exito && l.lanzamientoId) r = quitarEfectosSi(r, (_p, ef) => ef.lanzamientoId === l.lanzamientoId);
  const dueno = x.quien && r.personajes.some((q) => q.id === x.quien) ? x.quien : null;
  if (plan.exito && plan.edicion === '2024' && dueno && l.nivelEspacio > 0 && !l.criatura) {
    try { r = l.pacto ? gastarPacto(r, dueno, -1) : gastarEspacio(r, dueno, l.nivelEspacio, -1); } catch { /* ya no tenía gastado */ }
  }
  const nota = `Contrahechizo (espacio ${plan.espacio.nivel}${plan.espacio.pacto ? ', de pacto' : ''}): ${plan.texto}`;
  return anotar(r, plan.tirada
    ? { ...base, quien: personajeId, tipo: 'tirada', tirada: plan.tirada, nota, respondeA: entradaId } as EntradaRegistro
    : { ...base, quien: personajeId, tipo: 'mensaje', texto: nota } as EntradaRegistro);
}

// ── Ataque de oportunidad (falta: tablero) ─────────────────────────────

/**
 * [5e, las dos ediciones] Cuando una criatura hostil que ves sale de tu alcance, puedes usar tu reacción para hacerle un
 * ataque cuerpo a cuerpo. El dominio está listo: quién puede (`puedeAtaqueOportunidad`) y su definición. **Falta:
 * tablero** (B3/B4): lo desencadena mover una ficha fuera del alcance de otra; entonces la tarjeta ofrecerá el ataque.
 */
export const ATAQUE_OPORTUNIDAD = {
  id: 'oportunidad', nombre: 'Ataque de oportunidad', disparo: 'sale-de-alcance' as const,
  texto: 'Una criatura hostil que ves sale de tu alcance: un ataque cuerpo a cuerpo contra ella.',
};

/** Puede hacer un ataque de oportunidad: está en pie, le queda la reacción y nada le incapacita. */
export function puedeAtaqueOportunidad(e: Estado, actorId: string): boolean {
  const a = actorDe(e, actorId);
  if (!a || a.pvActual <= 0 || agotadoRecurso(e, actorId, 'reaccion')) return false;
  const ed = edicionDe(e);
  return !a.condiciones.some((c) => { const id = condicionDe(c); return !!id && !!reglaDe(id, ed).mecanica.incapacitado; });
}

// ── Reacciones de las criaturas, leídas de su bloque ─────────────────────────────

/** Lo que desencadena una reacción de criatura, por lo que dice su texto (en español o en el inglés de 5etools). */
export function disparoDeTexto(texto: string): Disparo | 'sale-de-alcance' | 'lanzan-conjuro' | null {
  const t = normalizar(texto);
  if (/casts? a spell|lanza un conjuro|counterspell|contrahechizo/.test(t)) return 'lanzan-conjuro';
  if (/takes? damage|is damaged|recibe dano|sufre dano/.test(t)) return 'te-danan';
  if (/attack (?:that )?would hit|hits? (?:it|him|her|them) with|makes? an? (?:melee |ranged )?attack (?:roll )?against|is targeted by an attack|te ataca|le ataca|ataque contra/.test(t)) return 'te-atacan';
  if (/moves? (?:out of|within)|leaves? (?:its|his|her) reach|sale de su alcance|se mueve/.test(t)) return 'sale-de-alcance';
  return null;
}

export interface ReaccionCriatura { habilidad: HabilidadCriatura; disparo: ReturnType<typeof disparoDeTexto>; texto: string }

/** Las reacciones del bloque de una criatura en combate que puede usar ahora (le queda la reacción y está en pie). */
export function reaccionesCriatura(e: Estado, instanciaId: string, disparo?: string): ReaccionCriatura[] {
  const i = instancia(e, instanciaId);
  if (!i || i.pvActual <= 0 || agotadoRecurso(e, instanciaId, 'reaccion') || !automatico(e, 'reacciones')) return [];
  const c = (e.bestiario ?? []).find((x) => x.id === i.criaturaId);
  return (c?.habilidades ?? []).filter((h) => h.tipo === 'reaccion' && h.nombre)
    .map((h) => { const texto = `${h.detalle ?? ''} ${h.descripcion ?? ''}`.trim(); return { habilidad: h, disparo: disparoDeTexto(`${h.nombre} ${texto}`), texto }; })
    .filter((r) => !disparo || r.disparo === disparo);
}

/** La criatura usa una reacción de su bloque: gasta su reacción y queda en el registro (solo para el DM si está escondida). */
export function usarReaccionCriatura(e: Estado, instanciaId: string, habilidadId: string, base: Pick<EntradaRegistro, 'id' | 'fecha' | 'autor'>): Estado {
  const i = instancia(e, instanciaId);
  const r = i && reaccionesCriatura(e, instanciaId).find((x) => x.habilidad.id === habilidadId);
  if (!i || !r) throw new Error('Esa criatura no puede usar esa reacción ahora');
  const texto = `${i.nombre} usa ${r.habilidad.nombre}${r.texto ? `: ${r.texto}` : ''}`.slice(0, 500);
  return anotar(gastar(e, instanciaId, 'reaccion'), { ...base, quien: QUIEN_DM, tipo: 'mensaje', texto, ...(i.oculta ? { para: QUIEN_DM } : {}) } as EntradaRegistro);
}
