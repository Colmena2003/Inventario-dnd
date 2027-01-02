// Reacciones como datos (docs/vtt/ANALISIS.md, A2.9): las más comunes, con lo que las desencadena. Cuando pasa (te
// atacan, te dañan), a quien tiene la reacción disponible le sale en el registro para usarla de un clic: gasta su
// reacción (economia.ts), el espacio si es un conjuro, y aplica lo que hace si es un efecto (Escudo: +5 a la CA hasta el
// inicio de su próximo turno). Lo demás (la mitad del daño de Esquiva asombrosa, el fuego de Represión infernal) queda
// dicho en el registro para aplicarlo con lo de siempre (A3.5). Se reconocen por el nombre, en español o en inglés.

import { pagosDeDote, type PagoDote } from './pagosDote';
import { sinRazaSeparada } from './usosRaza';
import { plantillaDe } from './plantilla';
import { modoAutomatismo } from './automatismos';
import { agotadoRecurso, gastar } from './economia';
import { conTurno } from './turnos';
import { espaciosConExtra, gastarEspacio, gastarPacto, lanzarConjuro, nivelDeLanzar, pacto } from './conjuros';
import { espaciosDeObjetos, rasgoDe, rasgosConObjetos } from './conjurosObjeto';
import { deIdHabilidadObjeto, usarHabilidadObjeto } from './habilidadesObjeto';
import { modoReaccion, nuncaReacciona } from './preferencias';
import { actorDe, instancia, normalizar } from './actor';
import { anotar } from './registro';
import type { EntradaRegistro, Estado, HabilidadCriatura, HabilidadPj, Personaje, PlantillaEfecto } from './tipos';
import { aplicarEfecto, quitarEfectosSi } from './uso';
import { edicionDeActor, edicionPj, type Edicion } from './ediciones';
import { divisionDe, partirEnDos, seParte } from './divide';
import { ataqueTirado } from './efectosAtaque';
import { ajustarEnRegistro, esReciente, motivoNoAjustar } from './ajustesTirada';
import { contraCa } from './objetivos';
import { azar, criticoDe, crearTirada, estiloDe, QUIEN_DM, total, type Tirada } from './dados';
import { bonosDeHoja } from './lanzamiento';
import { hoja } from './hoja';
import { tiradaDeValor } from './ataques';
import { noGastaSiFalla, pruebaDeConjuro } from './disipar';
import { vigilante } from './pasivasNivel';
import { primerNombre } from './reglas';
import { tirarSalvacion } from './salvaciones';
import { condicionDe, reglaDe } from './condiciones';
import { leVe } from './visionMesa';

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
  { id: 'absorber', nombre: 'Absorber elementos', nombres: /^(absorber elementos|absorb elements)$/, disparo: 'te-danan', texto: 'Resistencia a ese tipo de daño (ácido, frío, fuego, relámpago o trueno) hasta el inicio de su próximo turno.' },
  // Lo que resta al daño que recibe (la ventana de respuesta lo tira y lo resta: ventanaRespuesta.ts)
  { id: 'aguante', nombre: 'Aguante de piedra', nombres: /^(goliath|goliath \(stone giant ancestry\)|giant ancestry \(stone\)|stone'?s endurance|aguante de (la )?piedra|resistencia de (la )?piedra)$/, disparo: 'te-danan', texto: 'Reduce el daño 1d12 + CON.' },
  { id: 'hadozee', nombre: 'Esquiva hadozee', nombres: /^(hadozee|hadozee dodge|esquiva hadozee|esquiva de hadozee)$/, disparo: 'te-danan', texto: 'Reduce el daño 1d6 + su competencia.' },
  { id: 'contragolpe', nombre: 'Contragolpe', nombres: /^(backlash|contragolpe|rebote)$/, disparo: 'te-danan', texto: 'Reduce el daño 4d6 + su característica de conjuros; si viene de una criatura a 60 pies, esta salva CON o recibe 4d6 de fuerza (la mitad si supera).' },
];

/** «Counterspell (nivel 9)», el de un objeto que lo lanza más alto, es Counterspell. */
const sinNivel = (nombre: string) => normalizar(nombre.replace(/ \(nivel \d\)$/, ''));

/** La del catálogo que se llama así. */
export const definicionReaccion = (nombre: string) => REACCIONES.find((r) => r.nombres.test(sinNivel(nombre)));

export interface ReaccionDisponible { def: DefReaccion; habilidad: HabilidadPj }

/** El espacio más bajo con el que puede lanzar un conjuro de ese nivel (o la magia del pacto), o null si no le queda. */
export function espacioPara(p: Personaje, nivel: number, extra: readonly number[] = [], ed?: Edicion): { nivel: number; pacto?: boolean } | null {
  if (nivel <= 0) return { nivel: 0 };
  const max = espaciosConExtra(p, extra, ed);
  for (let n = nivel; n <= max.length; n++) if ((max[n - 1] ?? 0) - (p.espaciosUsados?.[n - 1] ?? 0) > 0) return { nivel: n };
  const pc = pacto(p);
  if (pc && pc.nivel >= nivel && (p.pactoUsados ?? 0) < pc.espacios) return { nivel: pc.nivel, pacto: true };
  return null;
}

/** Con qué paga un conjuro lanzado como reacción. */
export interface PagoConjuro { nivel: number; pacto?: boolean; gratis?: true; dote?: PagoDote }

/**
 * Con qué lanza ese conjuro si es ahora mismo: sus usos si es innato, su lanzamiento gratis si le queda (el Shield del
 * githzerai) o su espacio más bajo. `desde`: el nivel mínimo que se quiere, que solo dan los espacios. null: no puede.
 */
export function pagoDeConjuro(p: Personaje, h: HabilidadPj, extra: readonly number[] = [], ed?: Edicion, desde = 0): PagoConjuro | null {
  if (!h.conjuro) return null;
  if (h.conjuro.innato) return h.usosMax != null && (h.usos ?? h.usosMax) <= 0 ? null : { nivel: nivelDeLanzar(h) };
  const nivel = h.conjuro.nivel;
  if (desde <= nivel && h.usosGratis && h.usosMax != null && (h.usos ?? h.usosMax) > 0) return { nivel, gratis: true };
  // El espacio de Potent Dragonmark, antes que los suyos (el Shield de la marca del centinela)
  const marca = pagosDeDote(p, h, false).find((x) => x.dote === 'marca' && x.nivel >= desde);
  if (marca) return marca;
  return espacioPara(p, Math.max(nivel, desde), extra, ed);
}

/** Las reacciones que ese personaje puede usar ahora ante ese disparo: tiene el rasgo o el conjuro, su reacción y, si hace falta, espacio. */
export function reaccionesDe(e: Estado, personajeId: string, disparo: Disparo): ReaccionDisponible[] {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p || agotadoRecurso(e, personajeId, 'reaccion') || p.pvActual <= 0 || modoAutomatismo(e, 'reacciones') === 'apagado') return [];
  // También las que le da un objeto (el Shield de un Staff of Defense), con sus cargas
  return sinRazaSeparada(rasgosConObjetos(e, p)).flatMap((h) => {
    const def = REACCIONES.find((r) => r.disparo === disparo && r.nombres.test(sinNivel(h.nombre)));
    if (!def || modoReaccion(p, def.id) === 'nunca') return [];
    if (h.conjuro && !pagoDeConjuro(p, h, espaciosDeObjetos(e, p), edicionPj(e, p))) return [];
    // Un rasgo con usos contados (Aguante de piedra: una vez por descanso) sin usos no se ofrece
    if (!h.conjuro && h.usosMax != null && (h.usos ?? h.usosMax) <= 0) return [];
    return [{ def, habilidad: h }];
  });
}

/** Usa la reacción: la gasta, gasta el espacio si es un conjuro, aplica su efecto y lo anota en el registro. */
export function usarReaccion(e: Estado, personajeId: string, habilidadId: string, entrada: EntradaRegistro, efectoId: string): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  const h = p && rasgoDe(e, p, habilidadId);
  const def = h && REACCIONES.find((r) => r.nombres.test(sinNivel(h.nombre)));
  if (!p || !h || !def) throw new Error('Esa reacción ya no está en la ficha');
  if (agotadoRecurso(e, personajeId, 'reaccion')) throw new Error(`${p.nombre} ya ha gastado su reacción`);
  let r = e;
  if (h.conjuro) {
    const espacio = pagoDeConjuro(p, h, espaciosDeObjetos(e, p), edicionPj(e, p));
    if (!espacio) throw new Error(`${p.nombre} no tiene espacio para ${h.nombre}`);
    r = lanzarConjuro(r, personajeId, habilidadId, espacio);
  }
  // La reacción se gasta aunque el rasgo no diga su coste
  r = gastar(r, personajeId, 'reaccion');
  // Y un uso, si el rasgo los cuenta
  if (!h.conjuro && deIdHabilidadObjeto(h.id)) r = usarHabilidadObjeto(r, personajeId, h.id, -1);
  else if (!h.conjuro && h.usosMax != null) {
    const q = h.usos ?? h.usosMax;
    if (q <= 0) throw new Error(`No le quedan usos de ${h.nombre}`);
    r = { ...r, personajes: r.personajes.map((x) => (x.id !== personajeId ? x : { ...x, habilidades: (x.habilidades ?? []).map((y) => (y.id === h.id ? { ...y, usos: q - 1 } : y)) })) };
  }
  // «Hasta el inicio de su próximo turno» apunta en qué turno se puso (turnos.ts)
  if (def.efecto) r = aplicarEfecto(r, [personajeId], { ...def.efecto, duracion: conTurno(def.efecto.duracion, e), id: efectoId });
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
  espacio: PagoConjuro;
  edicion: Edicion;
  /** El conjuro contrarrestado falla. */
  exito: boolean;
  /** Lo que se ha tirado (prueba en 2014, salvación del otro en 2024), si hizo falta. */
  tirada?: Tirada;
  /** Para el registro: «Fireball (nivel 3) falla: espacio de nivel 3». */
  texto: string;
}

export const esContrahechizo = (h: Pick<HabilidadPj, 'nombre'>) => /^(contrahechizo|counterspell)$/.test(sinNivel(h.nombre));

export function prepararContrahechizo(e: Estado, personajeId: string, habilidadId: string, entradaId: string,
  o: { nivelEspacio?: number; generar?: (caras: number) => number } = {}): { ok: true; plan: PlanContrahechizo } | { ok: false; motivo: string } {
  const p = e.personajes.find((x) => x.id === personajeId);
  const h = p && rasgoDe(e, p, habilidadId);
  const x = (e.registro ?? []).find((y) => y.id === entradaId);
  if (!p || !h?.conjuro || !esContrahechizo(h)) return { ok: false, motivo: 'No tiene Contrahechizo' };
  if (x?.tipo !== 'lanzamiento' || x.lanzamiento.rasgo) return { ok: false, motivo: 'Eso no es un conjuro' };
  if (x.quien === personajeId) return { ok: false, motivo: 'No puede contrarrestar su propio conjuro' };
  if (x.lanzamiento.contrarrestado) return { ok: false, motivo: 'Ese conjuro ya se ha contrarrestado' };
  if (agotadoRecurso(e, personajeId, 'reaccion')) return { ok: false, motivo: `${p.nombre} ya ha gastado su reacción` };
  const extra = espaciosDeObjetos(e, p);
  const ed = edicionPj(e, p);
  // El de un objeto sale a su nivel y gasta lo suyo
  const espacio = pagoDeConjuro(p, h, extra, ed, o.nivelEspacio);
  if (!espacio) return { ok: false, motivo: `${p.nombre} no tiene espacio para Contrahechizo` };
  const nivel = x.lanzamiento.nivel;
  const nombre = `${x.lanzamiento.nombre} (nivel ${nivel})`;
  const bonos = bonosDeHoja(hoja(e, p), h);
  const generar = o.generar ?? azar;
  if (ed === '2014') {
    if (nivel <= espacio.nivel) return { ok: true, plan: { espacio, edicion: ed, exito: true, texto: `${nombre} falla: el espacio de nivel ${espacio.nivel} lo anula` } };
    const cd = 10 + nivel;
    const tirada = crearTirada({
      quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p),
      ...tiradaDeValor(pruebaDeConjuro(e, p, h), `Contrahechizo · prueba de característica de conjuros (CD ${cd})`, { salvacion: true }),
    }, generar);
    const exito = total(tirada) >= cd;
    return { ok: true, plan: { espacio, edicion: ed, exito, tirada, texto: `${nombre} ${exito ? 'falla' : 'sigue: no supera la prueba'}` } };
  }
  // 2024: salva quien lo lanza (personaje o criatura) contra la CD de conjuros de quien contrarresta
  const cd = h.salvacion?.cd ?? bonos.cd ?? 10;
  const lanzador = x.lanzamiento.criatura ?? x.quien;
  const s = lanzador ? tirarSalvacion(e, lanzador, 'con', cd, `Salvación de CON · Contrahechizo (CD ${cd})`, generar) : null;
  if (!s) return { ok: false, motivo: 'Quien lanzó el conjuro ya no está' };
  return { ok: true, plan: { espacio, edicion: ed, exito: !s.supera, tirada: s.tirada, texto: `${nombre} ${s.supera ? 'sigue: supera la salvación' : 'se pierde'}` } };
}

/** Usa Contrahechizo: gasta su reacción y su espacio, marca el conjuro y, en 2024, devuelve el espacio a quien lo lanzó. */
export function usarContrahechizo(e: Estado, personajeId: string, habilidadId: string, entradaId: string, plan: PlanContrahechizo, base: Pick<EntradaRegistro, 'id' | 'fecha' | 'autor'>): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  const h = p && rasgoDe(e, p, habilidadId);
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
  // [2024] Spell Breaker del abjurador: si no lo para, su espacio no se gasta
  const suyo = !plan.exito && !plan.espacio.pacto && noGastaSiFalla(e, p);
  if (suyo) { try { r = gastarEspacio(r, personajeId, plan.espacio.nivel, -1); } catch { /* no salió de un espacio */ } }
  const nota = `Contrahechizo (espacio ${plan.espacio.nivel}${plan.espacio.pacto ? ', de pacto' : ''}): ${plan.texto}`;
  return anotar(r, plan.tirada
    ? { ...base, quien: personajeId, tipo: 'tirada', tirada: plan.tirada, nota, respondeA: entradaId } as EntradaRegistro
    : { ...base, quien: personajeId, tipo: 'mensaje', texto: nota } as EntradaRegistro);
}

// ── Ataque de oportunidad ─────────────────────────────

/**
 * Puede hacer un ataque de oportunidad: está en pie, le queda la reacción y nada le incapacita. Con `objetivoId`, además
 * tiene que verlo («a hostile creature that you can see»): ni cegado, ni el otro invisible o escondido (leVe; sin mirar
 * el mapa, que el otro ya se ha movido: eso lo mira el aviso al moverse, movimiento.ts).
 */
export function puedeAtaqueOportunidad(e: Estado, actorId: string, objetivoId?: string): boolean {
  if (objetivoId && !leVe(e, actorId, objetivoId, { mapa: false })) return false;
  const a = actorDe(e, actorId);
  if (!a || a.pvActual <= 0 || (agotadoRecurso(e, actorId, 'reaccion') && !vigilante(e, actorId)) || nuncaReacciona(e, actorId, 'oportunidad')) return false;
  // [2024] Shocking Grasp: sin ataques de oportunidad, aunque le quede la reacción
  if (a.efectos.some((ef) => ef.modificadores.some((m) => m.objetivo === 'sinOportunidad'))) return false;
  const ed = edicionDeActor(e, actorId);
  return !a.condiciones.some((c) => { const id = condicionDe(c); return !!id && !!reglaDe(id, ed).mecanica.incapacitado; });
}

// ── Reacciones de las criaturas, leídas de su bloque ─────────────────────────────

/** Lo que desencadena una reacción de criatura, por lo que dice su texto (en español o en el inglés de 5etools). */
export function disparoDeTexto(texto: string): Disparo | 'sale-de-alcance' | 'lanzan-conjuro' | null {
  // 2024 lo dice aparte: «Trigger: The bandit is hit by a melee attack roll… Response: …»
  const t = normalizar(texto.match(/Trigger:(.*?)Response:/is)?.[1] ?? texto);
  if (/casts? a spell|lanza un conjuro|counterspell|contrahechizo/.test(t)) return 'lanzan-conjuro';
  // «Is hit by a ranged attack roll and takes … damage» (Deflect Missile): reduce ese golpe, así que va antes del daño
  if (/\breduces the damage (?:it|he|she) takes from the attack by\b/.test(normalizar(texto))) return 'te-atacan';
  if (/\btakes [a-z, ]{0,60}damage|taking damage|deal(?:s|ing) damage to (?:it|the)|is damaged|recibe dano|sufre dano/.test(t)) return 'te-danan';
  // Lo que protege a otro (el Protection de un Shield Guardian, el Loyal Bodyguard) no es un ataque contra ella
  if (!/\bwearer\b|\bother than\b|\banother\b/.test(t) && /attack (?:that )?would hit|is hit by an? (?:melee |ranged )?attack|being hit by an? |attack roll hits|hits the [a-z ]+ with an attack|hits? (?:it|him|her|them) with|makes? an? (?:melee |ranged )?attack (?:roll )?against|attack made against it|targets? it with an attack|is targeted by an attack|te ataca|le ataca|ataque contra/.test(t)) return 'te-atacan';
  if (/moves? (?:out of|within)|leaves? (?:its|his|her) reach|sale de su alcance|se mueve/.test(t)) return 'sale-de-alcance';
  return null;
}

/** «Adds 2 to its AC against that attack» (Parry, Riposte): cuánto suma y si solo vale cuerpo a cuerpo. */
export function sumaCaDe(h: Pick<HabilidadCriatura, 'descripcion' | 'detalle'>): { n: number; cac: boolean } | null {
  const t = `${h.detalle ?? ''} ${h.descripcion ?? ''}`, m = t.match(/\badds (\d+) to its AC against\b/i);
  return m ? { n: Number(m[1]), cac: /\bmelee attack\b/i.test(t) } : null;
}

/** Lo que una reacción le hace al golpe que recibe, leído de su texto: la mitad del daño, un dado menos o desventaja al ataque. */
export type CambioGolpe = { que: 'mitad' } | { que: 'resta'; caras: number; mas: number } | { que: 'desventaja' };
const MITAD = /\bhalves the (?:attack's )?damage\b[^.,]*/i;
const RESTA = /\breduces the damage (?:it|he|she) takes from the attack by \d+ \(1d(\d+)(?: \+ (\d+))?\)/i;
const ESTORBA = /\bimposes disadvantage on the (?:attack )?roll\b/i;
export function cambioDeGolpe(h: Pick<HabilidadCriatura, 'descripcion' | 'detalle'>): CambioGolpe | null {
  const t = `${h.detalle ?? ''} ${h.descripcion ?? ''}`, m = t.match(RESTA);
  if (m) return { que: 'resta', caras: Number(m[1]), mas: Number(m[2] ?? 0) };
  if (MITAD.test(t)) return { que: 'mitad' };
  // Solo si protege a quien la usa: la del Steel Defender es para los demás (atajosTirada.ts)
  return ESTORBA.test(t) && disparoDeTexto(t) === 'te-atacan' && !/\bother than\b/i.test(t) ? { que: 'desventaja' } : null;
}
/** El dado que pide esa reacción, para tirarlo antes de la acción. */
export const caraDeReaccion = (h: Pick<HabilidadCriatura, 'descripcion' | 'detalle'>): number | null => {
  const c = cambioDeGolpe(h);
  return c?.que === 'resta' ? c.caras : c?.que === 'desventaja' ? 20 : null;
};
/** Lo que se ve en su botón. */
export function lemaReaccion(h: Pick<HabilidadCriatura, 'descripcion' | 'detalle'>): string {
  const s = sumaCaDe(h), c = cambioDeGolpe(h);
  return s ? ` (+${s.n} CA: falla)` : c?.que === 'mitad' ? ' (mitad del daño)' : c?.que === 'resta' ? ` (−1d${c.caras}${c.mas ? ` −${c.mas}` : ''} al daño)` : c ? ' (desventaja)' : '';
}
/** Lo que sigue a lo que ya hace la app: «On a miss, the pirate makes one Rapier attack…». */
const loDemas = (texto: string) => {
  const m = texto.match(/\badds \d+ to its AC against [^.,]*(?:, possibly [^.,]*)?/i) ?? texto.match(MITAD) ?? texto.match(RESTA) ?? texto.match(ESTORBA);
  const r = m ? texto.slice(m.index! + m[0].length).replace(/^[\s.,]*(?:and )?/i, '').trim() : '';
  return /^(?:provided|if)\b/i.test(r) ? '' : r && `. ${r[0].toUpperCase()}${r.slice(1)}`;
};

type AtaqueTirado = Extract<EntradaRegistro, { tipo: 'tirada' }>;

/** ¿Es cuerpo a cuerpo? El arma dice con cuál se tira; un conjuro, hasta dónde llega. Si no se sabe, que sí. */
export const esCuerpo = (x: AtaqueTirado) => (x.ataque ? x.ataque.ranura === 'cuerpoACuerpo' : Math.max(0, ...(x.alcance?.match(/\d+/g) ?? []).map(Number)) <= 15);

/** ¿Ha entrado ya el daño de ese ataque a esa criatura? (la aplicación responde al ataque o a su tirada de daño). */
function danoYaPuesto(e: Estado, ataqueId: string, id: string): boolean {
  const lista = e.registro ?? [], suyas = new Set([ataqueId, ...lista.filter((y) => y.tipo === 'tirada' && y.respondeA === ataqueId).map((y) => y.id)]);
  return lista.some((y) => y.tipo === 'aplicacion' && y.estado === 'hecha' && !y.cura && !!y.respondeA && suyas.has(y.respondeA) && y.objetivos.some((o) => o.id === id));
}

const conDanoTirado = (e: Estado, ataqueId: string) => (e.registro ?? []).some((y) => y.tipo === 'tirada' && y.respondeA === ataqueId && !y.efectoId);

/**
 * ¿Se puede usar aún cuando el ataque ya está dado por bueno? Quien ataca confirma «Impacta» en cuanto lo ve, y un crítico no
 * pregunta: la criatura tiene su momento hasta que le entra el daño (o hasta que se tira, si lo que hace es que falle).
 */
export function sirveTrasImpactar(e: Estado, instanciaId: string, h: HabilidadCriatura, x: EntradaRegistro): boolean {
  return esReciente(e, x.id) && !danoYaPuesto(e, x.id, instanciaId) && (!sumaCaDe(h) || !conDanoTirado(e, x.id)) && sirveReaccionCriatura(e, instanciaId, h, x);
}

/** ¿Le cambia algo a este ataque? La que sube la CA, solo si así pasa a fallar (un 20 natural impacta igual); las demás, siempre. */
export function sirveReaccionCriatura(e: Estado, instanciaId: string, h: HabilidadCriatura, x: EntradaRegistro | undefined): boolean {
  const suma = sumaCaDe(h), cambio = cambioDeGolpe(h);
  if (x?.tipo === 'tirada' && !suma && cambio) {
    // Solo si le da, y antes de que le entre el daño; lo que para un proyectil, solo a distancia
    if (criticoDe(x.tirada) === 'pifia' || contraCa(e, x.tirada, [instanciaId], x.cobertura, x.masCa)[0]?.impacta === false && criticoDe(x.tirada) !== 'exito') return false;
    if (cambio.que === 'resta' && esCuerpo(x)) return false;
    if (cambio.que === 'desventaja' && x.tirada.modo === 'desventaja') return false;
    // El daño tirado o propuesto aún se puede partir; una tirada de ataque, no: ya se ha dado por buena
    return !danoYaPuesto(e, x.id, instanciaId) && (cambio.que !== 'desventaja' || (!motivoNoAjustar(e, x.id) && !conDanoTirado(e, x.id)));
  }
  if (!suma || x?.tipo !== 'tirada') return true;
  if (suma.cac && !esCuerpo(x)) return false;
  const [c] = contraCa(e, x.tirada, [instanciaId], x.cobertura, x.masCa);
  if (!c || c.impacta === null || c.ca === undefined) return true;
  return c.impacta && criticoDe(x.tirada) !== 'exito' && total(x.tirada) < c.ca + suma.n;
}

/** Suma a la CA de la criatura contra ese ataque y, si ya estaba confirmado y sin daño tirado, corrige el resultado. */
function conMasCa(e: Estado, instanciaId: string, entradaId: string, n: number): Estado {
  const lista = e.registro ?? [], x = lista.find((y) => y.id === entradaId);
  if (x?.tipo !== 'tirada' || !x.objetivos?.includes(instanciaId)) return e;
  const con = { ...x, masCa: { ...x.masCa, [instanciaId]: (x.masCa?.[instanciaId] ?? 0) + n } };
  const [c] = contraCa(e, x.tirada, [instanciaId], x.cobertura, con.masCa);
  const conDano = lista.some((y) => y.tipo === 'tirada' && y.respondeA === x.id && !y.efectoId);
  return {
    ...e, registro: lista.map((y) => (y.id === x.id ? con
      : y.tipo === 'impacto' && y.respondeA === x.id && !conDano && x.objetivos!.length === 1 && typeof c?.impacta === 'boolean' ? { ...y, impacta: c.impacta } : y)),
  };
}

/** Apunta en el ataque lo que su daño le hará de menos: lo mira `aplicar` (aplicar.ts). */
const conMenosDano = (e: Estado, instanciaId: string, entradaId: string, m: { mitad?: true; resta?: number }): Estado => ({
  ...e, registro: (e.registro ?? []).map((x) => (x.id === entradaId && x.tipo === 'tirada' ? { ...x, menosDano: { ...x.menosDano, [instanciaId]: m } } : x)),
});

export interface ReaccionCriatura { habilidad: HabilidadCriatura; disparo: ReturnType<typeof disparoDeTexto>; texto: string }

/** Las reacciones del bloque de una criatura en combate que puede usar ahora (le queda la reacción y está en pie). */
export function reaccionesCriatura(e: Estado, instanciaId: string, disparo?: string): ReaccionCriatura[] {
  const i = instancia(e, instanciaId);
  if (!i || i.pvActual <= 0 || agotadoRecurso(e, instanciaId, 'reaccion') || modoAutomatismo(e, 'reacciones') === 'apagado') return [];
  const c = plantillaDe(e, i);
  return (c?.habilidades ?? []).filter((h) => h.tipo === 'reaccion' && h.nombre)
    .map((h) => { const texto = `${h.detalle ?? ''} ${h.descripcion ?? ''}`.trim(); return { habilidad: h, disparo: disparoDeTexto(`${h.nombre} ${texto}`), texto }; })
    .filter((r) => !disparo || r.disparo === disparo);
}

/**
 * La criatura usa una reacción de su bloque: gasta su reacción y queda en el registro (solo para el DM si está escondida).
 * `ataqueId`: el ataque al que responde; si la reacción le sube la CA contra él, le quita daño o le da desventaja, se hace.
 * `dado`: lo que ha salido en el dado que pide (caraDeReaccion).
 */
export function usarReaccionCriatura(e: Estado, instanciaId: string, habilidadId: string, base: Pick<EntradaRegistro, 'id' | 'fecha' | 'autor'>, ataqueId?: string, dado?: number): Estado {
  const i = instancia(e, instanciaId);
  const r = i && reaccionesCriatura(e, instanciaId).find((x) => x.habilidad.id === habilidadId);
  if (!i || !r) throw new Error('Esa criatura no puede usar esa reacción ahora');
  const suma = ataqueId ? sumaCaDe(r.habilidad) : null;
  const ataque = ataqueId ? (e.registro ?? []).find((x) => x.id === ataqueId) : undefined;
  const c = !suma && ataque?.tipo === 'tirada' ? cambioDeGolpe(r.habilidad) : null;
  const cambio = c && (c.que === 'mitad' || dado) ? c : null;
  const quita = cambio?.que === 'resta' ? dado! + cambio.mas : 0;
  // De la de 2024, lo que hace: «Trigger: …» ya ha pasado
  const dice = r.texto.replace(/^.*?Response:\s*/is, '');
  const hace = suma ? `+${suma.n} a la CA contra ese ataque${/until the start of its next turn/i.test(dice) ? ' y los demás cuerpo a cuerpo hasta el inicio de su próximo turno' : ''}${loDemas(dice)}`
    : cambio?.que === 'mitad' ? `recibe la mitad del daño de ese ataque${loDemas(dice)}`
      : cambio?.que === 'resta' ? `${quita} menos de daño de ese ataque (1d${cambio.caras}: ${dado}${cambio.mas ? ` + ${cambio.mas}` : ''})${loDemas(dice)}`
        : cambio ? `desventaja a ese ataque (${dado})${loDemas(dice)}` : dice;
  const parte = seParte(r.habilidad);
  if (parte && !divisionDe(e, instanciaId)) throw new Error(`${i.nombre} no se puede partir: tiene que ser Mediana o mayor y tener al menos 10 PV`);
  const texto = `${i.nombre} usa ${r.habilidad.nombre}${parte ? ': se parte en dos, cada una con la mitad de sus PV y un tamaño menos' : hace ? `: ${hace}` : ''}`.slice(0, 500);
  const tras = suma ? conMasCa(e, instanciaId, ataqueId!, suma.n)
    : cambio?.que === 'desventaja' ? ajustarEnRegistro(e, { entradaId: ataqueId!, ajuste: { tipo: 'modo', modo: 'desventaja', valor: dado! }, origen: r.habilidad.nombre ?? 'Reacción', autor: i.oculta ? 'Máster' : i.nombre ?? 'Criatura' })
      : cambio ? conMenosDano(e, instanciaId, ataqueId!, cambio.que === 'mitad' ? { mitad: true } : { resta: quita }) : e;
  const gastada = gastar(parte ? partirEnDos(tras, instanciaId, `${base.id}-mitad`, base.fecha) : tras, instanciaId, 'reaccion');
  return anotar(gastada, { ...base, quien: QUIEN_DM, tipo: 'mensaje', texto, ...(i.oculta ? { para: QUIEN_DM } : {}) } as EntradaRegistro);
}

/** El último golpe de un personaje a cada criatura que aún puede reaccionar a él: al Máster le sale encima de la barra, sin abrir el registro. */
export interface GolpeParaReaccionar { ataqueId: string; instanciaId: string; habilidades: HabilidadCriatura[] }
export function golpesParaReaccionar(e: Estado, ahora: number, vigencia: number): GolpeParaReaccionar[] {
  const lista = e.registro ?? [], vistas = new Set<string>(), r: GolpeParaReaccionar[] = [];
  for (const x of lista) {
    if (ahora - x.fecha > vigencia || x.tipo !== 'tirada' || !x.objetivos?.length || !ataqueTirado(x)) continue;
    const fallado = criticoDe(x.tirada) === 'pifia' || lista.some((y) => y.tipo === 'impacto' && y.respondeA === x.id && !y.impacta);
    for (const id of x.objetivos) {
      if (vistas.has(id) || !instancia(e, id)) continue;
      vistas.add(id);
      if (fallado || (criticoDe(x.tirada) !== 'exito' && contraCa(e, x.tirada, [id], x.cobertura, x.masCa)[0]?.impacta === false)) continue;
      const habilidades = reaccionesCriatura(e, id, 'te-atacan').map((y) => y.habilidad).filter((h) => sirveTrasImpactar(e, id, h, x));
      if (habilidades.length) r.push({ ataqueId: x.id, instanciaId: id, habilidades });
    }
  }
  return r;
}
