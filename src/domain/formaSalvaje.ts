// Forma salvaje del druida (como en BG3): pulsa el rasgo en su barra, elige una bestia del compendio de criaturas
// (compendioCriaturas.ts) y su ficha del tablero pasa a ser la de la bestia (imagen, tamaño, CA, velocidades, FUE, DES
// y CON, sus ataques en la barra) mientras conserva INT, SAB y CAR, sus competencias y sus rasgos de clase.
//
// La ficha de la bestia se copia dentro del personaje (`Personaje.forma`): viaja con la acción y todos los navegadores
// la ven igual, sin cargar el compendio. La forma dura lo que dice su efecto «Forma salvaje» (la mitad de su nivel de
// druida en horas): al acabarse ese efecto, o al quitarlo, vuelve a su forma (`sincronizarFormas`, en el reductor).
//
// [2014] «Your game statistics are replaced by the statistics of the beast… you assume the beast's hit points»: usa los
//   PV de la bestia; al volver recupera los suyos, y si vuelve por llegar a 0, el daño que sobra pasa a su forma normal
//   (automatizacion.ts, `recibirDano`). Vuelve al caer inconsciente, a 0 PV o al morir. Se transforma con una acción
//   (Círculo de la Luna: adicional). Dos usos que vuelven con un descanso corto.
// [2024] «You retain your… Hit Points»: conserva sus PV y gana PV temporales igual a su nivel de druida (Luna: el
//   triple). Vuelve al quedar incapacitado o morir. Acción adicional. Usos según su tabla; el descanso corto devuelve
//   uno y el largo todos. Solo se transforma en sus formas conocidas (`formasConocidas`).
// En las dos: no puede lanzar conjuros (lanzamiento.ts), pero no pierde la concentración.

import { ataquesDeFicha } from './multiataque';
import { clasesDeRegla, modificador } from './reglas';
import { norm } from './texto';
import { reglaForma } from './transformaciones';
import type { Edicion } from './ediciones';
import type { AtaqueCriatura, Caracteristica, Criatura, EfectoAtaque, Estado, FormaSalvaje, Habilidad, HabilidadCriatura, HabilidadPj, Instancia, Movimiento5e, ParteDanoCriatura, Personaje, Tamano } from './tipos';

/** El efecto que marca la forma (y su duración) en la ficha y sobre el token. */
export const EFECTO_FORMA = 'Forma salvaje';

const DRUIDA = /druid/;
const LUNA = /moon|luna/;

/** Niveles de druida del personaje. */
export const nivelDruida = (p: Pick<Personaje, 'clases'>) => clasesDeRegla(p).reduce((n, c) => (DRUIDA.test(norm(c.clase)) ? n + c.nivel : n), 0);

/** Si es del Círculo de la Luna. */
export const esLuna = (p: Pick<Personaje, 'clases'>) => clasesDeRegla(p).some((c) => DRUIDA.test(norm(c.clase)) && LUNA.test(norm(`${c.subclase ?? ''} ${c.subclaseId ?? ''}`)));

/** El rasgo «Wild Shape» / «Forma salvaje» por su nombre (no las mejoras ni la Forma salvaje de combate). */
export const esRasgoForma = (nombre: string) => /^(wild shape|forma salvaje)$/.test(norm(nombre).replace(/\s*\(.*\)$/, ''));

/**
 * [5e] Usos de Forma salvaje. 2014: dos, con un descanso corto (en el 20, Archidruida: ilimitados, 99). 2024: 2 desde
 * el 2, 3 desde el 6 y 4 desde el 17 (la columna «Wild Shape» de la tabla del druida).
 */
export function usosForma(nivel: number, ed: Edicion): number {
  if (ed === '2014') return nivel >= 20 ? 99 : 2;
  return nivel >= 17 ? 4 : nivel >= 6 ? 3 : 2;
}

/** [5e] Cuándo vuelven los usos: 2014, todos con un descanso corto; 2024, uno con el corto y todos con el largo. */
export const recargaForma = (ed: Edicion) => (ed === '2014' ? 'Descanso corto' : 'Descanso corto (recupera 1)');

/** [5e] Lo que gasta transformarse: 2014, una acción (Luna, Combat Wild Shape: adicional); 2024, adicional. */
export const gastoForma = (p: Pick<Personaje, 'clases'>, ed: Edicion): 'accion' | 'adicional' => (ed === '2024' || esLuna(p) ? 'adicional' : 'accion');

/** [2024] Cuántas formas conocidas tiene: 4 (nivel 2), 6 (4) y 8 (8). */
export const formasConocidasMax = (nivel: number) => (nivel >= 8 ? 8 : nivel >= 4 ? 6 : nivel >= 2 ? 4 : 0);

/** Horas que dura: la mitad de su nivel de druida (hacia abajo). */
export const horasForma = (nivel: number) => Math.max(1, Math.floor(nivel / 2));

/** [2024] PV temporales al transformarse: su nivel de druida; con el Círculo de la Luna, el triple. */
export const temporalesForma = (p: Pick<Personaje, 'clases'>) => nivelDruida(p) * (esLuna(p) ? 3 : 1);

// ── La ficha de la bestia ────────────────────────────────────────────

const MOVS: [RegExp, Movimiento5e][] = [[/vol|fly/, 'volar'], [/nad|swim/, 'nadar'], [/trep|climb/, 'trepar'], [/exc|burrow/, 'excavar']];

/** «40 pies, trepar 30 pies» → { caminar: 40, trepar: 30 }. (Como `velocidadesDeTexto` de actor.ts, sin importarlo.) */
export function velocidadesForma(texto?: string): Partial<Record<Movimiento5e, number>> {
  const r: Partial<Record<Movimiento5e, number>> = {};
  for (const parte of (texto ?? '').split(/[,;]/).map((x) => x.trim()).filter(Boolean)) {
    const n = Number(parte.match(/\d+/)?.[0]);
    if (!Number.isFinite(n)) continue;
    const t = norm(parte);
    r[MOVS.find(([re]) => re.test(t))?.[1] ?? 'caminar'] = n;
  }
  return r;
}

const TAMANOS: Tamano[] = ['diminuto', 'pequeño', 'mediano', 'grande', 'enorme', 'gargantuesco'];

/** «Mediano» → 'mediano'. */
export function tamanoForma(t?: string): Tamano | undefined {
  const n = norm(t ?? '');
  return TAMANOS.find((x) => norm(x) === n || n.startsWith(norm(x).slice(0, 5)));
}

/** La copia de la ficha que se guarda en el personaje: sin lo que no hace falta para jugarla. */
export function fichaDeForma(c: Omit<Criatura, 'id' | 'creada' | 'actualizada'>): FormaSalvaje['ficha'] {
  const { botin: _b, notas: _n, notasDm: _d, encuentros: _e, derrotadas: _x, lugar: _l, acceso: _a, libro: _li, origen: _o, creadaPor: _c, ...resto } = c as Criatura;
  void _b; void _n; void _d; void _e; void _x; void _l; void _a; void _li; void _o; void _c;
  return structuredClone(resto);
}

/** Bonificación por competencia de la bestia (la suya o la de su desafío). */
export function competenciaBestia(f: FormaSalvaje['ficha']): number {
  if (f.competencia != null) return f.competencia;
  const vd = f.desafio ?? '0';
  const n = vd.includes('/') ? Number(vd.split('/')[0]) / Number(vd.split('/')[1]) : Number(vd);
  return 2 + Math.max(0, Math.floor((Math.max(1, Math.ceil(Number.isFinite(n) ? n : 0)) - 1) / 4));
}

const modBestia = (f: FormaSalvaje['ficha'], k: Caracteristica) => modificador(f.caracteristicas?.[k] ?? 10);

/** El bono de la bestia en una salvación, si su ficha la tiene con competencia o con un bono propio. */
export function salvacionBestia(f: FormaSalvaje['ficha'], k: Caracteristica): number | null {
  const s = f.salvacionesFicha?.[k];
  if (!s || (!s.comp && !s.bono)) return null;
  return modBestia(f, k) + (s.comp ? competenciaBestia(f) : 0) + (s.bono ?? 0);
}

/** El bono de la bestia en una habilidad, si su ficha la tiene (competencia, pericia o bono propio). */
export function habilidadBestia(f: FormaSalvaje['ficha'], hab: Habilidad, car: Caracteristica): number | null {
  const s = f.habilidadesFicha?.[hab];
  if (!s || (!s.nivel && !s.bono)) return null;
  return modBestia(f, car) + (s.nivel ?? 0) * competenciaBestia(f) + (s.bono ?? 0);
}

/**
 * El personaje con el cuerpo de la bestia, para su hoja: FUE, DES y CON, velocidad a pie, tamaño y espacio. Lo demás
 * (CA, otras velocidades, PV de 2014, sentidos, ataques) lo pone la hoja leyendo `p.forma`.
 * Con Polimorfar y los suyos, además, sin sus rasgos ni sus competencias y, si el conjuro lo dice, con la mente de la
 * bestia (transformaciones.ts).
 */
export function conCuerpoDeForma(p: Personaje): Personaje {
  const f = p.forma?.ficha;
  if (!f) return p;
  const c = f.caracteristicas ?? {};
  const v = velocidadesForma(f.velocidad);
  const regla = reglaForma(p.forma);
  return {
    ...p,
    ...(regla?.sinRasgos ? { clases: [], raza: '', habilidades: [], competencias: undefined, resistencias: [], caExtra: 0, caSinArmadura: null, caracteristicaConjuros: null } : {}),
    ...(regla?.mente ? { int: c.int ?? p.int, sab: c.sab ?? p.sab, car: c.car ?? p.car } : {}),
    fue: c.fue ?? p.fue, des: c.des ?? p.des, con: c.con ?? p.con,
    velocidad: v.caminar ?? 0,
    tamano: tamanoForma(f.tamano) ?? p.tamano,
    // Su espacio propio, si lo tiene; si no, el de su tamaño (no el que tuviera el druida)
    espacio: f.espacio,
  };
}

/** Los sentidos de la bestia: «visión en la oscuridad 60 pies, vista ciega 10 pies». */
export function sentidosForma(f: FormaSalvaje['ficha']): Partial<Record<'oscuridad' | 'ciega' | 'temblor' | 'verdadera', number>> {
  const t = norm(f.sentidos ?? '');
  const pies = (re: RegExp) => Number(t.match(re)?.[1] ?? 0) || undefined;
  const r = {
    oscuridad: pies(/(?:oscuridad|darkvision)\D{0,8}(\d+)/),
    ciega: pies(/(?:vista ciega|blindsight)\D{0,8}(\d+)/),
    temblor: pies(/(?:temblor|vibracion|tremorsense)\D{0,8}(\d+)/),
    verdadera: pies(/(?:vision verdadera|truesight)\D{0,8}(\d+)/),
  };
  return Object.fromEntries(Object.entries(r).filter(([, n]) => n)) as ReturnType<typeof sentidosForma>;
}

// ── Sus ataques, como armas del personaje ─────────────────────────────

/** Un ataque de la bestia traducido a lo que la hoja necesita para hacerlo un arma natural del personaje. */
export interface AtaqueDeForma {
  habilidad: HabilidadCriatura;
  ataque: AtaqueCriatura;
  car: Caracteristica;
  /** Competencia y bonos propios de su ficha (sin el modificador de la característica, que pone la hoja). */
  bonoAtaque: number;
  /** El primer daño: dados y bono propio (sin la característica). */
  dado: string;
  bonoDano: number;
  sumaCar: boolean;
  tipo?: string;
  /** Los demás daños (el veneno de la araña junto al mordisco). */
  extras: { dado: string; tipo?: string }[];
  critMin: number;
  critExtra: string[];
  efectos: EfectoAtaque[];
  distancia: boolean;
  alcancePies: number;
  rango?: { normal: number; largo?: number };
  notas: string[];
}

const formula = (p: ParteDanoCriatura, mod: number) => {
  const n = (p.car && p.car !== 'magia' ? mod : 0) + (p.bono ?? 0);
  const dados = p.cantidad > 0 ? `${p.cantidad}d${p.caras}` : '';
  if (!dados) return String(Math.max(0, n));
  return n ? `${dados}${n > 0 ? '+' : '-'}${Math.abs(n)}` : dados;
};

/** Las armas naturales de la bestia: sus ataques con tirada de arma (mordisco, garras, cornada). */
export function ataquesDeForma(f: FormaSalvaje['ficha']): AtaqueDeForma[] {
  const pb = competenciaBestia(f);
  const r: AtaqueDeForma[] = [];
  for (const h of f.habilidades ?? []) {
    const a = h.ataque;
    const t = a?.tirada;
    // Un ataque sin daño vale si hace algo al impactar (la telaraña de la araña gigante apresa)
    if (!a || !t || t.clase !== 'arma' || t.car === 'magia' || (!a.danos.length && !a.impacto?.length && !a.salvacion)) continue;
    const car = t.car;
    const [primero = { cantidad: 0, caras: 4 }, ...resto] = a.danos;
    const efectos: EfectoAtaque[] = [];
    const s = a.salvacion;
    if (s) {
      const cd = s.cd ?? 8 + pb + (s.cdDe && s.cdDe !== 'magia' ? modBestia(f, s.cdDe) : 0);
      const danos = s.danos ?? [];
      efectos.push({
        id: `forma-${h.id}-salv`, nombre: s.condicion ? `${h.nombre ?? 'Ataque'}: ${s.condicion}` : `${h.nombre ?? 'Ataque'}: salvación`, disparo: 'impacto', tipo: 'salvacion',
        ...(danos.length ? { formula: danos.map((d) => formula(d, d.car && d.car !== 'magia' ? modBestia(f, d.car) : 0)).join('+'), etiqueta: danos[0].tipo } : {}),
        salvacion: { car: s.car, cd, mitad: s.alSuperar === 'mitad', ...(s.alFallar ? { alFallar: s.alFallar } : {}) },
        ...(s.condicion ? { condicion: s.condicion } : {}),
      });
    }
    for (const [i, imp] of (a.impacto ?? []).entries()) {
      const notas = [imp.tamanoMax ? `si es ${imp.tamanoMax} o más pequeño` : '', imp.nota ?? ''].filter(Boolean).join('; ');
      efectos.push({
        id: `forma-${h.id}-imp${i}`, nombre: `${h.nombre ?? 'Ataque'}: ${imp.condicion}`, disparo: 'impacto', tipo: 'condicion', condicion: imp.condicion,
        ...(notas ? { descripcion: notas } : {}),
      });
    }
    const distancia = t.alcance === 'distancia';
    r.push({
      habilidad: h, ataque: a, car,
      bonoAtaque: (t.competente ? pb : 0) + (t.bono ?? 0),
      dado: primero.cantidad > 0 ? `${primero.cantidad}d${primero.caras}` : '0',
      bonoDano: primero.bono ?? 0, sumaCar: !!primero.car && primero.car !== 'magia', ...(primero.tipo ? { tipo: primero.tipo } : {}),
      extras: resto.map((d) => ({ dado: formula(d, d.car && d.car !== 'magia' ? modBestia(f, d.car) : 0), ...(d.tipo ? { tipo: d.tipo } : {}) })),
      critMin: t.critMin ?? 20,
      critExtra: a.danos.map((d) => d.critExtra).filter((x): x is string => !!x),
      efectos, distancia, alcancePies: a.alcancePies ?? 5, ...(a.rango ? { rango: a.rango } : {}),
      notas: [...(a.objetivos && a.objetivos > 1 ? [`Hasta ${a.objetivos} objetivos`] : []), ...(a.area ? [a.area] : [])],
    });
  }
  return r;
}

/** Cuántos ataques hace la bestia con su Ataque múltiple (1 sin él). */
export const ataquesMultiplesForma = (p: Pick<Personaje, 'forma'>) => ataquesDeFicha(p.forma?.ficha);

// ── Transformarse y volver ────────────────────────────────────────────

const conPersonaje = (e: Estado, id: string, f: (p: Personaje) => Personaje): Estado =>
  ({ ...e, personajes: e.personajes.map((x) => (x.id === id ? f(x) : x)) });

/**
 * Se transforma: guarda la forma y, en 2014, sus propios PV (pasa a los de la bestia); en 2024 gana sus PV temporales
 * (no se suman a los que tenga: se queda con los mayores). Si ya estaba transformado, primero vuelve a su forma.
 * Pone el efecto que lleva la duración. No gasta usos ni acciones: eso lo hace quien llama.
 */
export function transformar(e: Estado, pjId: string, forma: Omit<FormaSalvaje, 'pvPropio' | 'pvMax'>, efectoId: string): Estado {
  const ya = e.personajes.find((x) => x.id === pjId);
  if (!ya) throw new Error('Ese personaje ya no está');
  const r = ya.forma ? volverDeForma(e, pjId) : e;
  return conPersonaje(r, pjId, (p) => {
    const nivel = nivelDruida(p) || p.clases.reduce((n, c) => n + c.nivel, 0);
    const efectos = (p.efectos ?? []).filter((x) => x.nombre !== EFECTO_FORMA);
    efectos.push({
      id: efectoId, nombre: EFECTO_FORMA, origen: forma.ficha.nombre,
      duracion: { tipo: 'tiempo', segundos: horasForma(nivel) * 3600 },
      modificadores: [{ objetivo: 'nota', texto: `Transformado en ${forma.ficha.nombre}${lanzaEnForma(p) ? '' : ': no puede lanzar conjuros'}` }],
      ...(forma.ficha.tokenUrl ? { iconoUrl: forma.ficha.tokenUrl } : {}),
    });
    if (forma.edicion === '2014') {
      const pvMax = Math.max(1, forma.ficha.pv ?? 1);
      return { ...p, forma: { ...forma, pvPropio: p.pvActual, pvMax }, pvActual: pvMax, efectos };
    }
    const temp = Math.max(p.pvTemporales ?? 0, temporalesForma(p));
    return { ...p, forma: { ...forma }, ...(temp ? { pvTemporales: temp } : {}), efectos };
  });
}

/**
 * Vuelve a su forma. [2014] Recupera los PV que tenía al transformarse; `sobra` es el daño que pasa (al volver por
 * llegar a 0). [2024] Se queda con los PV que tenga. Quita el efecto de la forma.
 */
export function volverDeForma(e: Estado, pjId: string, sobra = 0): Estado {
  return conPersonaje(e, pjId, (p) => {
    if (!p.forma) return p;
    const { forma, ...resto } = p;
    const efectos = (p.efectos ?? []).filter((x) => (forma.conjuro ? x.id !== forma.conjuro.efectoId : x.nombre !== EFECTO_FORMA));
    const sinEfecto = efectos.length ? { ...resto, efectos } : (({ efectos: _x, ...y }) => (void _x, y))(resto);
    if (forma.edicion === '2014' && forma.pvPropio != null) return { ...sinEfecto, pvActual: Math.max(0, forma.pvPropio - Math.max(0, sobra)) };
    // [2024] «These Temporary Hit Points vanish if any remain when the spell ends»
    if (forma.conjuro) { const { pvTemporales: _t, ...sin } = sinEfecto; void _t; return sin; }
    return sinEfecto;
  });
}

/** Si una condición deja incapacitado (2024) o inconsciente (2014): la pasa quien llama, para no importar condiciones. */
export type Incapacita = (p: Personaje, ed: Edicion) => boolean;

/**
 * Después de cada cambio (acciones.ts, antes de `reaccionarPv`): quien está transformado vuelve a su forma si se ha
 * acabado o le han quitado el efecto de la forma, si llega a 0 PV (en 2014, los de la bestia: recupera los suyos; en
 * 2024, cae a 0) o si queda incapacitado (2024) o inconsciente (2014), o muere.
 */
export function sincronizarFormas(antes: Estado, despues: Estado, incapacita: Incapacita): Estado {
  if (antes.personajes === despues.personajes) return despues;
  let r = despues;
  for (const p of despues.personajes) {
    // La de un conjuro se acaba por lo suyo (polimorfar.ts)
    if (!p.forma || p.forma.conjuro) continue;
    const sinEfecto = !(p.efectos ?? []).some((x) => x.nombre === EFECTO_FORMA);
    const aCero = p.pvActual <= 0;
    const muerto = (p.muerte?.fallos ?? 0) >= 3;
    if (sinEfecto || aCero || muerto || incapacita(p, p.forma.edicion)) r = volverDeForma(r, p.id);
  }
  return r;
}

/** Una criatura vuelve a la suya (Polimorfar); `sobra`, el daño que le pasa [2014]. */
export function criaturaVuelve(i: Instancia, sobra = 0): Instancia {
  const { forma, pvTemporales, ...resto } = i;
  if (!forma) return i;
  const efectos = (i.efectos ?? []).filter((x) => x.id !== forma.conjuro?.efectoId);
  const r: Instancia = { ...resto, ...(i.efectos ? { efectos } : {}) };
  if (forma.edicion !== '2014' || forma.pvPropio == null) return r;
  return { ...r, ...(pvTemporales ? { pvTemporales } : {}), pvMax: forma.pvMaxPropio ?? i.pvMax, pvActual: Math.max(0, forma.pvPropio - Math.max(0, sobra)) };
}

/** Daño ya ajustado a una criatura: primero sus PV temporales; polimorfada en 2014, lo que sobra le llega a ella. */
export function conDanoCriatura(i: Instancia, dano: number): Instancia {
  const temp = i.pvTemporales ?? 0, absorbe = Math.min(temp, dano), pasa = dano - absorbe;
  const { pvTemporales: _t, ...resto } = i;
  void _t;
  const r: Instancia = { ...resto, ...(temp - absorbe ? { pvTemporales: temp - absorbe } : {}), pvActual: Math.max(0, i.pvActual - pasa) };
  return i.forma?.edicion === '2014' && i.forma.pvPropio != null && pasa >= i.pvActual ? criaturaVuelve(r, pasa - i.pvActual) : r;
}

/** El daño que le pasa a su forma normal si un golpe deja a la bestia (2014) a 0: el que sobra tras gastar sus PV. */
export function sobraDeForma(p: Personaje, dano: number): number | null {
  if (p.forma?.edicion !== '2014' || p.forma.pvPropio == null) return null;
  const tras = Math.max(0, dano - (p.pvTemporales ?? 0));
  return tras >= p.pvActual ? tras - p.pvActual : null;
}

// ── Círculo de la Luna y niveles altos ────────────────────────────────

/** Druida del Círculo de la Luna de esa edición y desde ese nivel de druida (sus rasgos en forma salvaje). */
export const lunaDesde = (p: Pick<Personaje, 'clases' | 'forma'>, ed: Edicion, nivel: number) =>
  !!p.forma && !p.forma.conjuro && p.forma.edicion === ed && esLuna(p) && nivelDruida(p) >= nivel;

/**
 * [5e] Beast Spells (nivel 18, 2014 y 2024): puede lanzar sus conjuros transformado (en 2014, los de druida sin
 * componentes materiales; en 2024, salvo los que piden un material con coste o lo gastan).
 * Con un conjuro (Polimorfar…), lo que diga el suyo: solo Cambio de forma deja.
 */
export const lanzaEnForma = (p: Pick<Personaje, 'clases' | 'forma'>) => (p.forma?.conjuro ? !!reglaForma(p.forma)?.lanza : nivelDruida(p) >= 18);

/** Si el id de un arma es un ataque de la forma salvaje (hoja.ts, `ataquesDeBestia`). */
export const esAtaqueDeForma = (objetoId: string | undefined) => !!objetoId && /^natural:forma:/.test(objetoId);

/**
 * Si el daño de ese ataque de la forma cuenta como mágico: [2014] Primal Strike (Luna, nivel 6), o si el ataque de la
 * bestia ya lo es.
 */
export function ataqueFormaMagico(p: Personaje | undefined, objetoId: string | undefined): boolean {
  if (!p?.forma || !esAtaqueDeForma(objetoId)) return false;
  if (lunaDesde(p, '2014', 6)) return true;
  const id = objetoId!.replace(/^natural:forma:/, '').replace(/:rad$/, '');
  return !!p.forma.ficha.habilidades?.find((h) => h.id === id)?.ataque?.magico;
}

/** [2014] Combat Wild Shape (Luna): transformado, gasta un espacio con su adicional y recupera 1d8 por nivel del espacio. */
export const puedeCurarseEnForma = (p: Pick<Personaje, 'clases' | 'forma'>) => lunaDesde(p, '2014', 2);

/**
 * Las acciones de la bestia que no son una tirada de ataque, como rasgos del personaje para su barra: las de salvación
 * (el Remolino del elemental de aire, el Pisotón del elefante) con su CD y su daño, y las de solo texto (la Nube de
 * tinta del pulpo) para enseñarlas. Ids `forma:<id>`: no se guardan en la ficha.
 */
export function habilidadesDeForma(f: FormaSalvaje['ficha']): HabilidadPj[] {
  const pb = competenciaBestia(f);
  const r: HabilidadPj[] = [];
  for (const h of f.habilidades ?? []) {
    // [5e] Transformado no hay acciones legendarias
    if (h.tipo === 'rasgo' || h.tipo === 'legendaria' || !h.nombre || /^(multiattack|ataque m[uú]ltiple)$/i.test(h.nombre) || h.ataque?.tirada) continue;
    const coste = h.tipo === 'reaccion' ? '1 reacción' : h.gasto === 'adicional' ? '1 acción adicional' : '1 acción';
    const base: HabilidadPj = { id: `forma:${h.id}`, nombre: h.nombre, tipo: 'otro', coste, descripcion: h.descripcion ?? h.detalle ?? '', origen: f.nombre, ...(h.coste ? { recarga: h.coste } : {}) };
    const s = h.ataque?.salvacion;
    if (!s) { r.push({ ...base, mecanica: 'texto' }); continue; }
    const cd = s.cd ?? 8 + pb + (s.cdDe && s.cdDe !== 'magia' ? modBestia(f, s.cdDe) : 0);
    const danos = s.danos ?? h.ataque?.danos ?? [];
    const alFallar = [s.condicion ? `queda ${s.condicion}` : '', s.alFallar ?? ''].filter(Boolean).join(' ');
    r.push({
      ...base, mecanica: 'salvacion',
      salvacion: { car: s.car, cd, exito: s.alSuperar === 'mitad' ? 'mitad de daño' : 'no le afecta', ...(alFallar ? { alFallar } : {}) },
      ...(danos.length ? { tiradas: danos.map((d) => ({ tipo: 'dano' as const, formula: formula(d, d.car && d.car !== 'magia' ? modBestia(f, d.car) : 0), ...(d.tipo ? { etiqueta: d.tipo } : {}) })) } : {}),
    });
  }
  return r;
}
