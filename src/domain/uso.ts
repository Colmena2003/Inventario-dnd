// Usar objetos (gastar cargas o unidades), recuperar cargas y usos en los descansos, y efectos temporales
// con duración. Como en reglas.ts, funciones puras; las tiradas se hacen al preparar la acción para que
// repetirla sobre un estado más nuevo (sincronización) no cambie el resultado.

import { aplicarRecargaGratis, recargaGratisObjetos } from './conjurosObjeto';
import { aplicarRecargaHabilidadesObjeto } from './habilidadesObjeto';
import { azar, CASEROS, formula, parsearFormula, tirar as tirarDados, type TipoDado } from './dados';
import { hoja } from './hoja';
import { efectoHeroica } from './inspiracionHeroica';
import { estaMuerto } from './personajes';
import { nuevoId, primerNombre } from './reglas';
import type { DetalleCondicion, Duracion, EfectoTemporal, Estado, HabilidadPj, Objeto, Personaje, PlantillaEfecto } from './tipos';
import { reglasMesaDe, segundosDescanso } from './reglasMesa';
import { norm } from './texto';
import { cambiarCondicionesActor, claveCondicion } from './actor';
import { conTurno } from './duracionTurno';
import { activosDe, curaAlMaximo } from './efectos';
import { DESPLAZAMIENTO, esDesplazamiento, idApagada } from './pasivasObjeto';
import { pocionDe, type ReglaPocion } from './pociones';
import { edicionPj } from './ediciones';

// ── Dados ──────────────────────────────────────────────────────────

/** Una tirada de texto ya hecha («2d4+2» → 7). No es la `Tirada` de la mesa de dados (dados.ts). */
export type TiradaUso = { expr: string; total: number; detalle: string };

/**
 * Un dado de `caras`: el de la mesa (`azar`, criptográfico y sin sesgo) o, en las pruebas, el generador que se pase.
 * Así toda la app tira con un solo motor de dados.
 */
const dadoCon = (rng?: () => number) => (rng ? (caras: number) => 1 + Math.floor(rng() * caras) : azar);

// Con \b delante y detrás: «edad 10» no son dados
const RE_DADOS = /\b(\d*)\s*d\s*(\d+)\b(?:\s*([+\-−])\s*(\d+))?/i;

/** Tira «2d4+2», «1d6 + 1» o «d20». Devuelve null si el texto no tiene dados. */
export function tirar(texto: string, rng?: () => number): TiradaUso | null {
  const m = RE_DADOS.exec(texto);
  if (!m) return null;
  const n = Math.min(100, Number(m[1] || 1)), caras = Number(m[2]);
  if (!n || !caras) return null;
  const dado = dadoCon(rng);
  const dados = Array.from({ length: n }, () => dado(caras));
  const extra = m[4] ? (m[3] === '+' ? 1 : -1) * Number(m[4]) : 0;
  const total = Math.max(0, dados.reduce((s, d) => s + d, 0) + extra);
  const expr = `${n}d${caras}${extra ? (extra > 0 ? '+' : '−') + Math.abs(extra) : ''}`;
  return { expr, total, detalle: `[${dados.join(', ')}]${extra ? (extra > 0 ? ' + ' : ' − ') + Math.abs(extra) : ''}` };
}

/** «Recuperas 2d4+2 PV», «recupera 10 puntos de golpe»: lo que cura, como dados o número fijo. */
const RE_CURA = /recupera\w*\s+(?:\w+\s+){0,2}?(\d*d\d+(?:\s*[+\-−]\s*\d+)?|\d+)\s*(?:pv|puntos de golpe)/i;

// ── Usar objetos ───────────────────────────────────────────────────

/** Se puede usar si tiene cargas, se gasta al usarlo (poción, pergamino, comida) o aplica un efecto. */
export function usable(o: Objeto): boolean {
  // Un pergamino con su conjuro se usa lanzándolo (habilidadesObjeto.ts, `consume`)
  if (o.habilidades?.some((h) => h.consume)) return false;
  if (o.cargasMax) return true;
  if (o.alUsar || o.tiradaUso) return true;
  if (o.categoria === 'Comida') return !!o.saciedad;
  // La antitoxina, el veneno básico (pociones.ts)
  if (pocionDe(o)) return true;
  return o.tipo === 'pocion' || o.tipo === 'pergamino' || o.categoria === 'Pociones' || o.categoria === 'Pergaminos';
}

export interface PlanUso {
  objetoId: string;
  personajeId: string;
  gasta: 'carga' | 'unidad';
  tirada?: TiradaUso;
  /** Los dados uno a uno, para verlos caer en la mesa 3D antes de aplicar el efecto. */
  dados?: { dados: { tipo: TipoDado; valor: number }[]; modificador: number };
  /** PV que recupera, ya tirados. */
  cura?: number;
  /**
   * Quien recibe la curación o el efecto, si no es quien usa el objeto: una poción que se le da a un compañero (caído o
   * no). [5e] Dar una poción a otro es una acción, como bebérsela.
   */
  objetivoId?: string;
  efecto?: EfectoTemporal;
  // ── Lo de las pociones oficiales (pociones.ts); lo aplica poderesObjeto.ts ──
  /** La condición que pone el efecto y se va con él (Invisible). */
  condicion?: string;
  temporales?: number;
  quita?: string[];
  sinAgotamiento?: true;
  dano?: { n: number; tipo: string };
}

export type ResultadoPlan = { ok: true; plan: PlanUso; texto: string } | { ok: false; motivo: string };


/**
 * Prepara el uso: comprueba que quede algo que gastar, tira los dados del efecto y decide qué cambia.
 * Lo usa el dueño; un objeto del alijo lo usa `personajeId`.
 */
/** Si el objeto cura (por sus dados o por el texto de sus efectos): entonces se le puede dar a otro. */
export function objetoCura(o: Pick<Objeto, 'tiradaUso' | 'efectos'>): boolean {
  return o.tiradaUso ? o.tiradaUso.efecto === 'curacion' : RE_CURA.test(o.efectos?.trim() ?? '');
}

/** Si se le puede dar a otro: lo que cura, lo que deja un efecto y las pociones oficiales. */
export const sePuedeDar = (o: Objeto): boolean => { const x = pocionDe(o); return objetoCura(o) || !!o.alUsar || (!!x && !x.soloTuya); };

export function prepararUso(e: Estado, objetoId: string, personajeId?: string, rng?: () => number, objetivoId?: string): ResultadoPlan {
  const o = e.objetos.find((x) => x.id === objetoId);
  if (!o) return { ok: false, motivo: 'El objeto ya no existe' };
  if (!usable(o)) return { ok: false, motivo: `${o.nombre} no se usa: no tiene cargas ni se gasta` };
  const pid = o.propietario.tipo === 'personaje' ? o.propietario.id : personajeId;
  const p = e.personajes.find((x) => x.id === pid);
  if (!p) return { ok: false, motivo: `Dale ${o.nombre} a un personaje para usarlo` };
  if (o.requiereSintonizacion && !o.sintonizado) return { ok: false, motivo: `${o.nombre} solo funciona sintonizado` };

  const gasta = o.cargasMax ? 'carga' : 'unidad';
  if (gasta === 'carga' && (o.cargas ?? 0) < 1) {
    return { ok: false, motivo: `${o.nombre} no tiene cargas${o.recarga ? ` (se recupera: ${o.recarga.toLowerCase()})` : ''}` };
  }
  if (gasta === 'unidad' && o.cantidad < 1) return { ok: false, motivo: `No queda ${o.nombre.toLowerCase()}` };

  // A quién se le da: por defecto, a quien lo usa
  const q = objetivoId && objetivoId !== p.id ? e.personajes.find((x) => x.id === objetivoId) : p;
  if (!q) return { ok: false, motivo: 'Ese personaje ya no está' };
  if (q !== p && !sePuedeDar(o)) return { ok: false, motivo: `${o.nombre} no se le da a otro: úsalo tú` };
  const plan: PlanUso = { objetoId: o.id, personajeId: p.id, gasta, ...(q !== p ? { objetivoId: q.id } : {}) };
  const partes: string[] = [];
  const pocion = pocionDe(o, edicionPj(e, p));
  if (pocion && estaMuerto(q)) return { ok: false, motivo: `${primerNombre(q.nombre)} ha muerto: no puede beber nada` };
  const texto = pocion ? '' : o.efectos?.trim() ?? '';
  // Los dados del objeto, o los que diga el texto de sus efectos
  const curaTexto = o.tiradaUso ? null : RE_CURA.exec(texto);
  const cura = o.tiradaUso ? o.tiradaUso.efecto === 'curacion' : pocion?.dados?.tipo === 'curacion' || !!curaTexto;
  const t = tirarExpr(o.tiradaUso?.formula ?? curaTexto?.[1] ?? (pocion ? pocion.dados?.formula ?? pocion.horas ?? '' : texto), cura && curaAlMaximo(q) ? () => 1 - Number.EPSILON : rng);
  if (t) { plan.tirada = t.tirada; if (t.dados) plan.dados = t.dados; }
  if (cura) {
    // [5e] Una poción no levanta a un muerto (tres fallos o daño masivo): se avisa en vez de gastarla en balde
    if (estaMuerto(q)) return { ok: false, motivo: `${primerNombre(q.nombre)} ha muerto: una curación normal no le hace efecto (si fue un error, quítale los fallos de muerte en su ficha)` };
    plan.cura = t ? t.tirada.total : Number(curaTexto?.[1]) || 0;
    const max = hoja(e, q).pvMax.total;
    const despues = Math.min(max, q.pvActual + plan.cura);
    partes.push(`${q !== p ? `${primerNombre(q.nombre)} ` : ''}recupera ${plan.cura} PV${t ? ` (${t.tirada.expr}: ${t.tirada.detalle})` : ''} · PV ${q.pvActual} → ${despues}${q.pvActual === 0 && despues > 0 ? ' · ¡se levanta!' : ''}`);
  } else {
    if (t) partes.push(`${t.tirada.expr} = ${t.tirada.total}${o.tiradaUso?.efecto === 'dano' ? ' de daño' : pocion?.dados?.tipo ? ` de ${pocion.dados.tipo}` : pocion?.horas ? ' horas' : ''} ${t.tirada.detalle}`);
    if (texto) partes.unshift(texto.split(/(?<=\.)\s/)[0].replace(/\.$/, ''));
  }
  const deja = o.alUsar ?? pocion?.efecto;
  if (deja) {
    const id = nuevoId('ef');
    plan.efecto = { ...deja, id, origen: o.nombre, modificadores: deja.modificadores.map((m) => ({ ...m })) };
    if (pocion) Object.assign(plan.efecto, dePocion(e, q, pocion, id, t?.tirada.total), o.imagenUrl ? { iconoUrl: o.imagenUrl } : {});
    partes.push(`${deja.nombre} (${textoDuracion(plan.efecto.duracion)})`);
  }
  if (pocion) {
    if (pocion.condicion) plan.condicion = pocion.condicion;
    if (pocion.temporales) { plan.temporales = pocion.temporales; partes.push(`${pocion.temporales} PV temporales`); }
    if (pocion.quita) { plan.quita = pocion.quita; const fuera = q.condiciones.filter((c) => pocion.quita!.some((x) => norm(x) === norm(c))); if (fuera.length) partes.push(`deja de estar ${fuera.join(', ').toLowerCase()}`); }
    if (pocion.sinAgotamiento) { plan.sinAgotamiento = true; if (q.agotamiento) partes.push('se le va el agotamiento'); }
    if (pocion.dados?.tipo && t && !cura) plan.dano = { n: t.tirada.total, tipo: pocion.dados.tipo };
    if (pocion.nota) partes.push(pocion.nota);
  }
  if (gasta === 'carga') partes.push(`quedan ${(o.cargas ?? 0) - 1}/${o.cargasMax} cargas`);
  else if (o.cantidad > 1) partes.push(`quedan ${o.cantidad - 1}`);

  const verbo = q !== p ? `le da ${o.nombre} a ${primerNombre(q.nombre)}` : `usa ${o.nombre}`;
  return { ok: true, plan, texto: `${primerNombre(p.nombre)} ${verbo}${partes.length ? `: ${partes.join(' · ')}` : ''}` };
}

/** Lo que hay que calcular del efecto de una poción al beberla: cuánto dura, el doble de PV y su botón. */
function dePocion(e: Estado, q: Personaje, x: ReglaPocion, id: string, horas?: number): Partial<EfectoTemporal> {
  const ef = x.efecto!;
  return {
    ...(x.horas && horas ? { duracion: { tipo: 'tiempo', segundos: horas * HORA } } : {}),
    ...(x.doblaPv ? { subePvActual: true, modificadores: [...ef.modificadores, { objetivo: 'pvMax', valor: hoja(e, q).pvMax.total }] } : {}),
    // La invisibilidad que se rompe al atacar; la mayor, no
    ...(x.condicion ? { lanzamientoId: `uso-${id}`, ...(ef.nombre === 'Invisible' ? { acabaAl: 'atacar-o-lanzar' as const } : {}) } : {}),
    ...(x.accion ? { acciones: [{ ...x.accion, id: `activa:${id}:0`, conjuro: { ...x.accion.conjuro!, repite: { efectoId: id, conjuro: '', base: 0 } } }] } : {}),
  };
}

/**
 * Tira la expresión con los dados de la mesa 3D si se puede («2d4+2», «1d6 + 1d4»); si no (un d3), con
 * la tirada de texto de siempre, que no se anima.
 */
function tirarExpr(expr: string, rng?: () => number): { tirada: TiradaUso; dados?: PlanUso['dados'] } | null {
  const f = parsearFormula(expr, CASEROS) ?? parsearFormula(RE_DADOS.exec(expr)?.[0] ?? '', CASEROS);
  if (!f) { const t = tirar(expr, rng); return t && { tirada: t }; }
  const dados = tirarDados(f.seleccion, dadoCon(rng));
  const m = f.modificador;
  return {
    tirada: {
      expr: formula(f.seleccion, m).replace(/ /g, ''),
      total: Math.max(0, dados.reduce((s, d) => s + d.valor, 0) + m),
      detalle: `[${dados.map((d) => d.valor).join(', ')}]${m ? (m > 0 ? ' + ' : ' − ') + Math.abs(m) : ''}`,
    },
    dados: { dados, modificador: m },
  };
}

/** Aplica un uso preparado. Lanza un error si ya no se puede (otro jugador lo gastó antes). */
export function aplicarUso(e: Estado, plan: PlanUso): Estado {
  const o = e.objetos.find((x) => x.id === plan.objetoId);
  const p = e.personajes.find((x) => x.id === plan.personajeId);
  if (!o || !p) throw new Error('El objeto o el personaje ya no existen');
  let objetos: Objeto[];
  if (plan.gasta === 'carga') {
    if ((o.cargas ?? 0) < 1) throw new Error(`${o.nombre} no tiene cargas`);
    objetos = e.objetos.map((x) => (x.id === o.id ? { ...x, cargas: (x.cargas ?? 0) - 1 } : x));
  } else {
    if (o.cantidad < 1) throw new Error(`No queda ${o.nombre.toLowerCase()}`);
    objetos = o.cantidad > 1 ? e.objetos.map((x) => (x.id === o.id ? { ...x, cantidad: x.cantidad - 1 } : x)) : e.objetos.filter((x) => x.id !== o.id);
  }
  let r: Estado = { ...e, objetos };
  // Quien la recibe: el mismo, o el compañero al que se la da
  const destino = plan.objetivoId ? r.personajes.find((x) => x.id === plan.objetivoId) : p;
  if (!destino) throw new Error('Ese personaje ya no está');
  if (plan.efecto) r = aplicarEfecto(r, [destino.id], plan.efecto);
  if (plan.cura) {
    const pj = r.personajes.find((x) => x.id === destino.id)!;
    const max = hoja(r, pj).pvMax.total;
    // [5e] Una poción no levanta a un muerto
    r = { ...r, personajes: r.personajes.map((x) => (x.id === destino.id && !estaMuerto(x) ? { ...x, pvActual: Math.max(x.pvActual, Math.min(max, x.pvActual + plan.cura!)) } : x)) };
  }
  return r;
}

// ── Recargas en los descansos ──────────────────────────────────────

export type Descanso = 'corto' | 'largo';

/** De qué descanso depende una recarga escrita a mano; null si no se recupera sola. */
export function descansoDeRecarga(texto?: string): Descanso | null {
  const t = texto?.trim().toLowerCase();
  if (!t) return null;
  if (/^(nunca|no se recarga|sin recarga)|\bnunca\b/.test(t)) return null;
  if (/corto/.test(t)) return 'corto';
  return 'largo'; // «Al amanecer», «Descanso largo», «1d6+1 al alba», «Diaria»…
}

/** [5e] «…you can't do so again until you finish 1d4 long rests» (Lethargy Resilience, Limited Wish, Necrotic Husk): el dado, o null. */
export const dadoDeDescansos = (h: Pick<HabilidadPj, 'descripcion'>): string | null =>
  /can't (?:do so|use (?:it|this \w+)) again until you finish (\d+d\d+) long rests/i.exec(h.descripcion ?? '')?.[1] ?? null;

const tocaRecargar = (cuando: Descanso | null, descanso: Descanso) => cuando === 'corto' || (cuando === 'largo' && descanso === 'largo');

export interface PlanRecarga {
  objetos: { objetoId: string; n: number }[];
  /** Rasgos y habilidades de la ficha con usos que vuelven al máximo; con `uno`, solo vuelve uno. */
  habilidades: { personajeId: string; id: string; uno?: boolean }[];
  /** Los que vuelven tras varios descansos largos y aún no: los que les faltan contando ya este. */
  esperan?: { personajeId: string; id: string; faltan: number }[];
  /** Lanzamientos gratis de los conjuros de objetos (conjurosObjeto.ts) que vuelven. */
  conjurosObjeto?: { objetoId: string; indices: number[] }[];
  /** Habilidades propias de objetos (habilidadesObjeto.ts) cuyos usos vuelven al máximo. */
  habilidadesObjeto?: { objetoId: string; habIds: string[] }[];
  textos: string[];
}

/**
 * Qué recupera la party con un descanso. Los objetos de esos personajes (y, en un descanso largo, los del
 * alijo, que también ven amanecer) recuperan lo que diga su «Recarga»: los dados que ponga, «N cargas» o
 * todas. Los rasgos y habilidades con usos vuelven al máximo.
 */
export function prepararRecarga(e: Estado, ids: string[], descanso: Descanso, rng?: () => number): PlanRecarga {
  const plan: PlanRecarga = { objetos: [], habilidades: [], textos: [] };
  for (const o of e.objetos) {
    const deQuien = o.propietario.tipo === 'personaje' ? ids.includes(o.propietario.id) : descanso === 'largo';
    if (!deQuien || !o.cargasMax || (o.cargas ?? 0) >= o.cargasMax) continue;
    if (!tocaRecargar(descansoDeRecarga(o.recarga), descanso)) continue;
    const t = tirar(o.recarga ?? '', rng);
    const fijo = /(\d+)\s*carga/i.exec(o.recarga ?? '');
    const falta = o.cargasMax - (o.cargas ?? 0);
    const n = Math.min(falta, t ? t.total : fijo ? Number(fijo[1]) : falta);
    if (n <= 0) continue;
    plan.objetos.push({ objetoId: o.id, n });
    plan.textos.push(`${o.nombre} +${n}${t ? ` (${t.expr})` : ''}`);
  }
  for (const p of e.personajes.filter((x) => ids.includes(x.id))) {
    for (const h of p.habilidades ?? []) {
      if (h.usosMax == null || (h.usos ?? h.usosMax) >= h.usosMax) continue;
      if (!tocaRecargar(descansoDeRecarga(h.recarga), descanso)) continue;
      // El dado se tira al acabar el primer descanso largo tras usarlo: da lo mismo que tirarlo al usarlo
      const varios = descanso === 'largo' ? dadoDeDescansos(h) : null;
      const faltan = varios ? (h.descansosFaltan ?? tirar(varios, rng)!.total) - 1 : 0;
      if (faltan > 0) {
        (plan.esperan ??= []).push({ personajeId: p.id, id: h.id, faltan });
        plan.textos.push(`${primerNombre(p.nombre)}: ${h.nombre} vuelve tras ${faltan === 1 ? 'otro descanso largo' : `otros ${faltan} descansos largos`}`);
        continue;
      }
      // [5.5e] «Descanso corto (recupera 1)»: el corto devuelve un uso y el largo, todos
      const uno = descanso === 'corto' && /recupera 1\b/i.test(h.recarga ?? '');
      plan.habilidades.push({ personajeId: p.id, id: h.id, ...(uno ? { uno } : {}) });
      plan.textos.push(`${primerNombre(p.nombre)}: ${h.nombre}`);
    }
  }
  const gratis = recargaGratisObjetos(e, ids, descanso);
  if (gratis.length) {
    plan.conjurosObjeto = gratis.map(({ objetoId, indices }) => ({ objetoId, indices }));
    plan.textos.push(...gratis.flatMap((x) => x.textos));
  }
  // Las habilidades propias de los objetos con usos (las que gastan cargas vuelven con las cargas del objeto)
  const habsObjeto: { objetoId: string; habIds: string[] }[] = [];
  for (const o of e.objetos) {
    const deQuien = o.propietario.tipo === 'personaje' ? ids.includes(o.propietario.id) : descanso === 'largo';
    if (!deQuien || !o.habilidades?.length) continue;
    const vuelven = o.habilidades.filter((h) => !h.cargas && h.usosMax != null && (h.usos ?? h.usosMax) < h.usosMax && tocaRecargar(descansoDeRecarga(h.recarga), descanso));
    if (!vuelven.length) continue;
    habsObjeto.push({ objetoId: o.id, habIds: vuelven.map((h) => h.id) });
    plan.textos.push(...vuelven.map((h) => `${o.nombre}: ${h.nombre}`));
  }
  if (habsObjeto.length) plan.habilidadesObjeto = habsObjeto;
  return plan;
}

export function aplicarRecarga(e0: Estado, plan: PlanRecarga): Estado {
  const e = aplicarRecargaHabilidadesObjeto(aplicarRecargaGratis(e0, plan.conjurosObjeto ?? []), plan.habilidadesObjeto ?? []);
  const porObjeto = new Map(plan.objetos.map((x) => [x.objetoId, x.n]));
  return {
    ...e,
    objetos: e.objetos.map((o) => (porObjeto.has(o.id) && o.cargasMax ? { ...o, cargas: Math.min(o.cargasMax, (o.cargas ?? 0) + porObjeto.get(o.id)!) } : o)),
    personajes: e.personajes.map((p) => {
      const habs = plan.habilidades.filter((x) => x.personajeId === p.id);
      const esperan = plan.esperan?.filter((x) => x.personajeId === p.id) ?? [];
      if (!habs.length && !esperan.length) return p;
      return {
        ...p,
        habilidades: p.habilidades?.map((h) => {
          const r = habs.find((x) => x.id === h.id);
          const espera = esperan.find((x) => x.id === h.id);
          if (espera) return { ...h, descansosFaltan: espera.faltan };
          if (!r) return h;
          const { descansosFaltan: _f, ...resto } = h;
          return { ...resto, usos: r.uno && h.usosMax != null ? Math.min(h.usosMax, (h.usos ?? h.usosMax) + 1) : h.usosMax };
        }),
      };
    }),
  };
}



// ── Efectos temporales ─────────────────────────────────────────────

export const RONDA = 6;
export const MINUTO = 60;
export const HORA = 3600;

export function textoDuracion(d: Duracion, nombreDe?: (id: string) => string | undefined): string {
  if (d.tipo === 'indefinida') return 'hasta quitarlo';
  if (d.tipo === 'turno') {
    // Puesto en un turno que no es el de ahora: acaba en el primer final que llegue (turnos.ts)
    if (d.enTurno === -1 && d.momento === 'fin') return 'hasta el final de este turno';
    const de = d.de ? nombreDe?.(d.de) : undefined;
    return `hasta ${d.momento === 'inicio' ? 'el inicio' : 'el final'} ${de ? `del próximo turno de ${de}` : d.de ? 'de otro turno' : 'de su próximo turno'}`;
  }
  if (d.tipo === 'descanso') return `hasta un descanso ${d.descanso}`;
  const s = Math.max(0, d.segundos);
  if (s < MINUTO) { const r = Math.ceil(s / RONDA); return `${r} ${r === 1 ? 'ronda' : 'rondas'}`; }
  if (s < HORA) { const m = Math.ceil(s / MINUTO); return `${m} min`; }
  const h = Math.floor(s / HORA), m = Math.ceil((s % HORA) / MINUTO);
  return m ? `${h} h ${m} min` : `${h} h`;
}

/**
 * Aplica un efecto a esos personajes. Si ya tienen uno con el mismo nombre, se renueva en lugar de
 * acumularse [5e: los efectos de un mismo conjuro no se suman]. Con un id dado, cada personaje recibe uno que
 * sale de él, para que repetir el cambio (sincronización) dé siempre lo mismo. Aquí no se sabe quién lo lanzó:
 * la concentración se hace cumplir al lanzar el conjuro (lanzamiento.ts).
 */
export function aplicarEfecto(e: Estado, ids: string[], efecto: EfectoTemporal | PlantillaEfecto): Estado {
  const { subePvActual, ...guardado } = efecto;
  // A personajes y a criaturas en combate por igual (actor.ts)
  const poner = <T extends { id: string; efectos?: EfectoTemporal[] }>(p: T): T => {
    if (!ids.includes(p.id)) return p;
    const id = 'id' in guardado ? (ids.length === 1 ? guardado.id : `${guardado.id}:${p.id}`) : nuevoId('ef');
    // «Hasta el final de su próximo turno» puesto en ese mismo turno: apunta en cuál (turnos.ts)
    const nuevo: EfectoTemporal = { ...guardado, duracion: conTurno(guardado.duracion, e), id };
    const resto = (p.efectos ?? []).filter((x) => x.nombre !== nuevo.nombre);
    return { ...p, efectos: [...resto, nuevo] };
  };
  const r = { ...e, personajes: e.personajes.map(poner), ...(e.instancias ? { instancias: e.instancias.map(poner) } : {}) };
  if (!subePvActual) return r;
  // [5e] Ayuda: los PV actuales suben lo que sube el máximo (solo lo nuevo: ponerlo otra vez no suma dos veces)
  const pvMaxDe = (ef?: Pick<EfectoTemporal, 'modificadores'>) => (ef?.modificadores ?? []).filter((m) => m.objetivo === 'pvMax').reduce((s, m) => s + (m.valor ?? 0), 0);
  return {
    ...r,
    personajes: r.personajes.map((p) => {
      const antes = e.personajes.find((x) => x.id === p.id);
      if (!ids.includes(p.id) || !antes || estaMuerto(antes)) return p;
      const sube = Math.max(0, pvMaxDe(guardado) - pvMaxDe(antes.efectos?.find((x) => x.nombre === guardado.nombre)));
      return sube ? { ...p, pvActual: Math.min(p.pvActual + sube, hoja(r, p).pvMax.total) } : p;
    }),
  };
}

/**
 * Tras recibir daño (del que le llega, ya sin sus defensas): despierta de lo que se acaba al dañarlo (Patrón hipnótico) o le
 * toca repetir su salvación (Dominar persona).
 */
export function trasDano(e: Estado, id: string): Estado {
  const efectos = (e.personajes.find((x) => x.id === id) ?? e.instancias?.find((x) => x.id === id))?.efectos ?? [];
  let r = efectos.some((ef) => ef.alDano === 'acaba') ? quitarEfectosSi(e, (p, ef) => p.id === id && ef.alDano === 'acaba') : e;
  if (efectos.some((ef) => ef.alDano === 'salva' && ef.salvacion && !ef.debeSalvar)) {
    const deber = <T extends { id: string; efectos?: EfectoTemporal[] }>(x: T): T =>
      (x.id !== id ? x : { ...x, efectos: x.efectos?.map((ef) => (ef.alDano === 'salva' && ef.salvacion ? { ...ef, debeSalvar: true as const } : ef)) });
    r = { ...r, personajes: r.personajes.map(deber), ...(r.instancias ? { instancias: r.instancias.map(deber) } : {}) };
  }
  // Lo que duerme o hechiza «until it takes damage»
  const suyo = r.personajes.find((x) => x.id === id) ?? r.instancias?.find((x) => x.id === id);
  const despierta = suyo?.condiciones.filter((c) => suyo.detalleCondiciones?.[claveCondicion(c)]?.alDano === 'acaba') ?? [];
  if (despierta.length) r = cambiarCondicionesActor(r, id, { quitar: despierta });
  // Cloak of Displacement: «If you take damage, the property ceases to function until the start of your next turn»
  if (e.encuentro?.activo && e.personajes.some((p) => p.id === id) && activosDe(e, id).some(esDesplazamiento) && !efectos.some((ef) => ef.id === idApagada(id))) {
    r = aplicarEfecto(r, [id], { id: idApagada(id), nombre: `${DESPLAZAMIENTO}: apagada`, modificadores: [], duracion: { tipo: 'turno', momento: 'inicio' } });
  }
  return r;
}

const subePvMax = (ef: EfectoTemporal) => ef.modificadores.some((m) => m.objetivo === 'pvMax' || m.objetivo === 'pvNivel');

/**
 * Tras perder efectos: quien perdió uno que subía los PV máximos (Aid) no se queda con los PV de más. Un máximo
 * que baja por otra cosa (un objeto que se quita) no recorta nada: eso lo decide `cambiarPv`.
 */
function recortarPv(despues: Estado, antes: Estado): Estado {
  return {
    ...despues,
    personajes: despues.personajes.map((p) => {
      const previo = antes.personajes.find((x) => x.id === p.id);
      const seVan = (previo?.efectos ?? []).filter((ef) => !(p.efectos ?? []).some((x) => x.id === ef.id));
      if (!seVan.some(subePvMax)) return p;
      return { ...p, pvActual: Math.min(p.pvActual, hoja(despues, p).pvMax.total) };
    }),
  };
}

/**
 * Quita los efectos que cumplan la condición, en todos los personajes, y recorta los PV si hace falta. Con el efecto de
 * un lanzamiento se van también las condiciones que puso ese lanzamiento en el mismo actor (Inmovilizar persona: al
 * acabar la concentración, deja de estar paralizado).
 */
export function quitarEfectosSi(e: Estado, si: (p: { id: string }, ef: EfectoTemporal) => boolean): Estado {
  type ConEfectos = { id: string; efectos?: EfectoTemporal[]; condiciones: string[]; detalleCondiciones?: Record<string, DetalleCondicion> };
  const quitar = <T extends ConEfectos>(p: T): T => {
    if (!p.efectos?.some((ef) => si(p, ef))) return p;
    const lanzamientos = new Set(p.efectos.filter((ef) => si(p, ef) && ef.lanzamientoId).map((ef) => ef.lanzamientoId!));
    const r: T = { ...p, efectos: p.efectos.filter((ef) => !si(p, ef)) };
    return lanzamientos.size ? sinCondicionesDe(r, lanzamientos) : r;
  };
  return recortarPv({ ...e, personajes: e.personajes.map(quitar), ...(e.instancias ? { instancias: e.instancias.map(quitar) } : {}) }, e);
}

/** Lo que acaba al atacar o al lanzar un conjuro (Puntería firme, la invisibilidad de un rasgo): `acabaAl`. */
export function acabarAl(e: Estado, id: string | undefined, que: 'atacar' | 'lanzar', salvo?: string): Estado {
  // `salvo`: el conjuro que se acaba de lanzar no acaba consigo mismo (Invisibility sobre uno mismo)
  const toca = (q: { id: string }, ef: EfectoTemporal) => q.id === id && !(salvo && deLanzamiento(ef, salvo))
    && (ef.acabaAl === 'atacar-o-lanzar' || (ef.acabaAl === 'atacar' && que === 'atacar'));
  const actores = (x: Estado) => [...x.personajes, ...(x.instancias ?? [])];
  const suyos = (actores(e).find((x) => x.id === id)?.efectos ?? []).filter((ef) => toca({ id: id! }, ef) && ef.concentracion && ef.lanzamientoId && ef.lanzadorId);
  let r = quitarEfectosSi(e, toca);
  // [5e] «The spell ends for a target that attacks or casts a spell»: solo para él. Si no le queda a nadie, quien lo lanzó deja
  // de concentrarse; si le queda a otro, sigue
  for (const ef of suyos) {
    const quedan = actores(r).flatMap((x) => (x.efectos ?? []).filter((y) => y.lanzamientoId === ef.lanzamientoId).map((y) => ({ de: x.id, y })));
    if (quedan.every(({ y }) => soloMarca(y))) r = quitarEfectosSi(r, (_q, y) => y.lanzamientoId === ef.lanzamientoId);
    else if (ef.lanzadorId === id && !quedan.some((x) => x.de === id)) {
      const { acabaAl: _a, ...marca } = ef;
      r = aplicarEfecto(r, [id!], { ...marca, modificadores: [{ objetivo: 'nota', texto: `Concentrado en ${ef.nombre}` }] });
    }
  }
  return r;
}
/** El efecto que solo dice que se concentra en un conjuro que lleva otro. */
const soloMarca = (ef: EfectoTemporal) => ef.modificadores.length === 1 && /^Concentrado en /.test(ef.modificadores[0].texto ?? '');
/** Es de ese lanzamiento, o de una parte suya que va aparte (la invisibilidad de Mislead). */
const deLanzamiento = (ef: EfectoTemporal, lanzamientoId: string) => ef.lanzamientoId === lanzamientoId || !!ef.lanzamientoId?.startsWith(`${lanzamientoId}-`);

/** Tras quitarle efectos a un actor, las condiciones que pusieron sus lanzamientos se van con ellos. */
function conSusCondiciones<T extends { efectos?: EfectoTemporal[]; condiciones: string[]; detalleCondiciones?: Record<string, DetalleCondicion> }>(antes: T, despues: T): T {
  const quedan = new Set((despues.efectos ?? []).map((ef) => ef.id));
  const idos = new Set((antes.efectos ?? []).filter((ef) => !quedan.has(ef.id) && ef.lanzamientoId).map((ef) => ef.lanzamientoId!));
  return idos.size ? sinCondicionesDe(despues, idos) : despues;
}

/** Le quita a un actor las condiciones que pusieron esos lanzamientos (con su detalle; la clave es la de actor.ts, claveCondicion). */
export function sinCondicionesDe<T extends { condiciones: string[]; detalleCondiciones?: Record<string, DetalleCondicion> }>(p: T, lanzamientos: Set<string>): T {
  const det = p.detalleCondiciones ?? {};
  const fuera = new Set(Object.entries(det).filter(([, d]) => d.lanzamientoId && lanzamientos.has(d.lanzamientoId)).map(([k]) => k));
  if (!fuera.size) return p;
  const detalle = Object.fromEntries(Object.entries(det).filter(([k]) => !fuera.has(k)));
  const { detalleCondiciones: _d, ...resto } = p;
  return { ...resto, condiciones: p.condiciones.filter((c) => !fuera.has(norm(c))), ...(Object.keys(detalle).length ? { detalleCondiciones: detalle } : {}) } as T;
}

/** Quita un efecto. Si es la concentración de un lanzamiento, se acaba también en el resto de sus objetivos. */
export function quitarEfecto(e: Estado, personajeId: string, efectoId: string): Estado {
  const ef = [...e.personajes, ...(e.instancias ?? [])].find((p) => p.id === personajeId)?.efectos?.find((x) => x.id === efectoId);
  const enTodos = ef?.concentracion && ef.lanzamientoId && ef.lanzadorId === personajeId ? ef.lanzamientoId : null;
  return quitarEfectosSi(e, (p, x) => (p.id === personajeId && x.id === efectoId) || (!!enTodos && deLanzamiento(x, enTodos)));
}

/**
 * Cambia un efecto ya puesto sin crear otro: conserva su id y de qué lanzamiento viene, así que quitarlo y el
 * paso del tiempo siguen igual. Si se renombra como otro que ya tiene, sustituye a ese [5e: no se suman]; si
 * deja de subir tanto los PV máximos, no se queda con los PV de más.
 */
export function editarEfecto(e: Estado, personajeId: string, efectoId: string, cambios: PlantillaEfecto): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  const previo = p?.efectos?.find((x) => x.id === efectoId);
  if (!p || !previo) return e;
  const editado: EfectoTemporal = {
    ...cambios, id: previo.id,
    ...(previo.lanzadorId ? { lanzadorId: previo.lanzadorId } : {}), ...(previo.lanzamientoId ? { lanzamientoId: previo.lanzamientoId } : {}),
  };
  const efectos = (p.efectos ?? []).filter((x) => x.id === efectoId || x.nombre !== editado.nombre).map((x) => (x.id === efectoId ? editado : x));
  const r = recortarPv({ ...e, personajes: e.personajes.map((x) => (x.id === personajeId ? { ...x, efectos } : x)) }, e);
  if (!subePvMax(previo)) return r;
  return { ...r, personajes: r.personajes.map((x) => (x.id === personajeId ? { ...x, pvActual: Math.min(x.pvActual, hoja(r, x).pvMax.total) } : x)) };
}

/** Lo que se está concentrando ese personaje: efectos suyos en cualquiera y los antiguos que lleva encima sin lanzador. */
const seConcentra = (lanzadorId: string) => (p: { id: string }, ef: EfectoTemporal) =>
  !!ef.concentracion && (ef.lanzadorId ?? p.id) === lanzadorId;

/** El nombre del conjuro en el que se concentra, si hay alguno. */
export function concentracionDe(e: Estado, lanzadorId: string): string | null {
  const si = seConcentra(lanzadorId);
  for (const p of [...e.personajes, ...(e.instancias ?? [])]) for (const ef of p.efectos ?? []) if (si(p, ef)) return ef.nombre;
  return null;
}

/** [5e] Solo se mantiene una concentración: lanzar otra (o perderla) acaba con sus efectos en todos los objetivos. */
export const terminarConcentracion = (e: Estado, lanzadorId: string): Estado => quitarEfectosSi(e, seConcentra(lanzadorId));

/**
 * Acaba los efectos que duran turnos («hasta el inicio/final de su próximo turno»): al terminar el combate, o al
 * pasar una ronda o más fuera de él, ese turno ya no llega. Con ellos se van las condiciones de su lanzamiento.
 */
export function acabarEfectosDeTurno(e: Estado): { estado: Estado; terminados: string[]; de: string[] } {
  const terminados: string[] = [];
  const de: string[] = [];
  const nombre = (p: { id: string }) => {
    const pj = e.personajes.find((x) => x.id === p.id);
    return pj ? primerNombre(pj.nombre) : (e.instancias ?? []).find((x) => x.id === p.id)?.nombre ?? '';
  };
  for (const p of [...e.personajes, ...(e.instancias ?? [])]) {
    for (const ef of p.efectos ?? []) if (ef.duracion.tipo === 'turno') { terminados.push(`${ef.nombre} (${nombre(p)})`); de.push(p.id); }
  }
  return { estado: terminados.length ? quitarEfectosSi(e, (_p, ef) => ef.duracion.tipo === 'turno') : e, terminados, de };
}

/** Pasa el tiempo para esos personajes: bajan las duraciones y se quitan las que acaban. Devuelve cuáles. */
export function pasarTiempo(e: Estado, ids: string[], segundos: number): { estado: Estado; terminados: string[]; de: string[] } {
  // [5e] Fuera de combate, una ronda (6 s) o más acaba también lo de «hasta su próximo turno»: ese turno ya ha pasado
  const previo = segundos >= RONDA && !e.encuentro?.activo ? acabarEfectosDeTurno(e) : { estado: e, terminados: [], de: [] };
  e = previo.estado;
  const terminados: string[] = [...previo.terminados];
  /** De quién es cada aviso de `terminados` (para no anunciar lo de una criatura oculta). */
  const de: string[] = [...previo.de];
  const personajes = e.personajes.map((p) => {
    if (!ids.includes(p.id) || !p.efectos?.length) return p;
    const efectos = p.efectos.flatMap((ef) => {
      if (ef.duracion.tipo !== 'tiempo') return [ef];
      const quedan = ef.duracion.segundos - segundos;
      if (quedan <= 0) { terminados.push(`${ef.nombre} (${primerNombre(p.nombre)})`); de.push(p.id); return []; }
      return [{ ...ef, duracion: { tipo: 'tiempo' as const, segundos: quedan } }];
    });
    return conSusCondiciones(p, { ...p, efectos });
  });
  // Las criaturas en combate también: sus efectos bajan con el tiempo de todos
  const instancias = e.instancias?.map((i) => {
    if (!i.efectos?.length) return i;
    const efectos = i.efectos.flatMap((ef) => {
      if (ef.duracion.tipo !== 'tiempo') return [ef];
      const quedan = ef.duracion.segundos - segundos;
      if (quedan <= 0) { terminados.push(`${ef.nombre} (${i.nombre})`); de.push(i.id); return []; }
      return [{ ...ef, duracion: { tipo: 'tiempo' as const, segundos: quedan } }];
    });
    return conSusCondiciones(i, { ...i, efectos });
  });
  return { estado: recortarPv({ ...e, personajes, ...(instancias ? { instancias } : {}) }, e), terminados, de };
}

/**
 * Un descanso corto dura 1 hora; uno largo, 8 (o lo que diga la regla de mesa de los descansos: heroicos o
 * realistas). El tiempo pasa para todos, descansen o no (el reloj de la campaña es uno); los efectos «hasta un
 * descanso» solo acaban en quienes descansan (`ids`).
 */
export function descansarEfectos(e: Estado, ids: string[], descanso: Descanso): { estado: Estado; terminados: string[] } {
  const r = pasarTiempo(e, e.personajes.map((p) => p.id), segundosDescanso(reglasMesaDe(e).descansos, descanso));
  const terminados = [...r.terminados];
  const personajes = r.estado.personajes.map((p) => {
    if (!ids.includes(p.id) || !p.efectos?.length) return p;
    const efectos = p.efectos.filter((ef) => {
      const acaba = ef.duracion.tipo === 'descanso' && (descanso === 'largo' || ef.duracion.descanso === 'corto');
      if (acaba) terminados.push(`${ef.nombre} (${primerNombre(p.nombre)})`);
      return !acaba;
    });
    return { ...p, efectos };
  });
  // Las criaturas: en un descanso largo, todas (pasan las mismas horas); en uno corto, las de quien descansa
  const instancias = r.estado.instancias?.map((i) => {
    if (!(descanso === 'largo' || (i.invocada && ids.includes(i.invocada.personajeId)))) return i;
    const efectos = i.efectos?.filter((ef) => !(ef.duracion.tipo === 'descanso' && (descanso === 'largo' || ef.duracion.descanso === 'corto')));
    return efectos?.length === i.efectos?.length ? i : { ...i, efectos };
  });
  return { estado: recortarPv({ ...r.estado, personajes, ...(instancias ? { instancias } : {}) }, r.estado), terminados };
}

// ── Efectos habituales para añadir con un clic ────────────────────

const min = (n: number): Duracion => ({ tipo: 'tiempo', segundos: n * MINUTO });
const horas = (n: number): Duracion => ({ tipo: 'tiempo', segundos: n * HORA });

/** [5e] Conjuros y pociones frecuentes. */
export const EFECTOS_COMUNES: PlantillaEfecto[] = [
  { nombre: 'Bendecir', duracion: min(1), concentracion: true, modificadores: [{ objetivo: 'ataque', dado: '1d4' }, { objetivo: 'salv:todas', dado: '1d4' }] },
  { nombre: 'Escudo de la fe', duracion: min(10), concentracion: true, modificadores: [{ objetivo: 'ca', valor: 2 }] },
  { nombre: 'Acelerar', duracion: min(1), concentracion: true, modificadores: [{ objetivo: 'ca', valor: 2 }, { objetivo: 'velocidadDoble', valor: 1 }, { objetivo: 'ventaja', texto: 'salvaciones de Destreza' }, { objetivo: 'acciones', valor: 1 }, { objetivo: 'nota', texto: 'La acción de más solo sirve para un ataque, correr, retirarse, esconderse o usar un objeto; al acabar, un turno aturdido' }] },
  { nombre: 'Agrandar', duracion: min(1), concentracion: true, modificadores: [{ objetivo: 'ventaja', texto: 'pruebas y salvaciones de Fuerza' }, { objetivo: 'danoExtra', texto: '1d4' }] },
  { nombre: 'Ayuda', duracion: horas(8), subePvActual: true, modificadores: [{ objetivo: 'pvMax', valor: 5 }] },
  { nombre: 'Paso largo', duracion: horas(1), modificadores: [{ objetivo: 'vel:caminar', valor: 10 }] },
  { nombre: 'Visión en la oscuridad', duracion: horas(8), modificadores: [{ objetivo: 'sentido:oscuridad', valor: 60, fijar: true }] },
  { nombre: 'Fuerza de gigante de colina', duracion: horas(1), modificadores: [{ objetivo: 'car:fue', valor: 21, fijar: true }] },
  { nombre: 'Resistencia al fuego', duracion: horas(1), modificadores: [{ objetivo: 'resistencia', texto: 'fuego' }] },
  efectoHeroica(),
  { nombre: 'Heroísmo', duracion: min(1), concentracion: true, modificadores: [{ objetivo: 'inmuneCondicion', texto: 'asustado' }, { objetivo: 'nota', texto: 'PV temporales igual al modificador de lanzamiento cada turno' }] },
];
