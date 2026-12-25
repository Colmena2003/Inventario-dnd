// Rasgos y habilidades de cada personaje (raza, clase, subclase, dote, conjuros, cosas caseras): un solo
// sistema con su texto completo y, según lo que haga, tiradas de quien lo usa o una salvación del enemigo,
// y usos que vuelven con un descanso (uso.ts, prepararRecarga). Hasta la versión 7 los rasgos cortos iban
// aparte (`Personaje.rasgos`); `rasgosAHabilidades` los pasa aquí.

import type { ReglaCritico } from './reglasMesa';
import { conDadosDe, modoDeValor } from './ataques';
import { type AjusteDados, CASEROS, combinarModos, conModo, critLimpio, dadosCriticos, parsearFormula, type Modo, type Seleccion } from './dados';
import { efectosParaTarjeta, limpiarEfectos, validarEfectos } from './efectosAtaque';
import type { Valor } from './efectos';
import { igualDatos } from './igual';
import { DESCRIPCION_MAX } from './registro';
import { nuevoId } from './reglas';
import { motivoResistencia } from './resistenciaVariable';
import type {
  Caracteristica, Estado, HabilidadPj, MecanicaHabilidad, Personaje, Rasgo, SiguienteDano, TarjetaHabilidad, TiradaHab, TipoHabilidadPj, TipoTiradaHab,
} from './tipos';

export const TIPOS_HABILIDAD: { id: TipoHabilidadPj; texto: string }[] = [
  { id: 'raza', texto: 'Raza' }, { id: 'clase', texto: 'Clase' }, { id: 'subclase', texto: 'Subclase' }, { id: 'dote', texto: 'Dote' },
  { id: 'origen', texto: 'Origen' }, { id: 'conjuro', texto: 'Conjuro' }, { id: 'homebrew', texto: 'Homebrew' }, { id: 'otro', texto: 'Otro' },
];
export const nombreTipo = (t?: TipoHabilidadPj) => TIPOS_HABILIDAD.find((x) => x.id === (t ?? 'otro'))?.texto ?? 'Otro';

export const MECANICAS: { id: MecanicaHabilidad; texto: string; ayuda: string }[] = [
  { id: 'texto', texto: 'Solo texto', ayuda: 'Pasivos y rasgos que no tiran nada' },
  { id: 'tirada', texto: 'Tirada propia', ayuda: 'Ataque, daño, curación o cualquier dado de quien lo usa' },
  { id: 'salvacion', texto: 'Salvación del enemigo', ayuda: 'El objetivo se salva contra una CD; con daño opcional' },
];

export const TIPOS_TIRADA: { id: TipoTiradaHab; texto: string }[] = [
  { id: 'ataque', texto: 'Ataque' }, { id: 'dano', texto: 'Daño' }, { id: 'curacion', texto: 'Curación' }, { id: 'otra', texto: 'Otra' },
];
export const nombreTirada = (t: TipoTiradaHab) => TIPOS_TIRADA.find((x) => x.id === t)!.texto;

export const CARACTERISTICAS_SALV: { id: Caracteristica; texto: string }[] = [
  { id: 'fue', texto: 'Fuerza' }, { id: 'des', texto: 'Destreza' }, { id: 'con', texto: 'Constitución' },
  { id: 'int', texto: 'Inteligencia' }, { id: 'sab', texto: 'Sabiduría' }, { id: 'car', texto: 'Carisma' },
];
export const nombreCar = (c: Caracteristica) => CARACTERISTICAS_SALV.find((x) => x.id === c)!.texto;

export const COSTES = ['Acción', 'Acción adicional', 'Reacción', 'Gratuita', 'Pasivo', '1 minuto', 'Ritual'];

/** Cuándo vuelven sus usos, para leerlo: «vuelve con un descanso largo», «vuelve al amanecer», «no vuelve solo (7 días)». */
export function textoRecarga(recarga: string | undefined): string {
  const r = recarga?.trim() ?? '';
  const nunca = r.match(/^nunca(?: sola)?(?: (\(.+\)))?$/i);
  if (!r || nunca) return `no vuelve solo${nunca?.[1] ? ` ${nunca[1]}` : ''}`;
  const t = r.charAt(0).toLocaleLowerCase('es') + r.slice(1);
  return /^descanso/.test(t) ? `vuelve con un ${t}` : `vuelve ${t}`;
}

export type TipoAccion = 'accion' | 'adicional' | 'reaccion';

/** Qué gasta un coste escrito a mano o de la wiki: «Acción adicional · Nivel 2». Una acción legendaria es otra cosa. */
export function tipoAccion(coste: string | undefined): TipoAccion | null {
  const s = coste?.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '') ?? '';
  if (s.includes('legendaria')) return null;
  if (/accion adicional|bonus action|\badicional\b/.test(s)) return 'adicional';
  if (/\breaccion\b|\breaction\b/.test(s)) return 'reaccion';
  return /\baccion\b|\baction\b/.test(s) ? 'accion' : null;
}

/** Lo que hace de verdad: la mecánica elegida o, en las antiguas, la que se deduce de su tirada. */
export const mecanicaDe = (h: Pick<HabilidadPj, 'mecanica' | 'tiradas' | 'tirada'>): MecanicaHabilidad =>
  h.mecanica ?? (h.tiradas?.length || h.tirada ? 'tirada' : 'texto');

/** Sus tiradas, también las de una tarjeta o habilidad de antes de la versión 7 (una sola `tirada`). */
export function tiradasDe(h: Pick<HabilidadPj, 'mecanica' | 'tiradas' | 'tirada' | 'efectoTirada'>): TiradaHab[] {
  if (mecanicaDe(h) === 'texto') return [];
  if (h.tiradas?.length) return h.tiradas;
  if (!h.tirada) return [];
  return [{ tipo: h.efectoTirada === 'curacion' ? 'curacion' : h.efectoTirada === 'dano' ? 'dano' : 'otra', formula: h.tirada }];
}

/** Por qué no se puede guardar (o null). */
export function validarHabilidad(h: HabilidadPj): string | null {
  if (!h.nombre.trim()) return 'Ponle un nombre';
  const res = motivoResistencia(h);
  if (res) return res;
  if (h.nombre.length > 80) return 'El nombre es demasiado largo';
  if ((h.descripcion ?? '').length > DESCRIPCION_MAX) return `La descripción no puede pasar de ${DESCRIPCION_MAX} letras`;
  const m = mecanicaDe(h);
  const tiradas = m === 'texto' ? [] : (h.tiradas ?? []);
  for (const t of tiradas) {
    if (!t.formula.trim()) return `Escribe los dados de la tirada de ${nombreTirada(t.tipo).toLowerCase()}`;
    if (!parsearFormula(t.formula, CASEROS)) return `«${t.formula}» no se entiende: escribe dados como 8d6, 2d4+2, 1d20+5 o caseros (1d15)`;
  }
  if (m === 'tirada' && !tiradas.length) return 'Añade al menos una tirada, o elige «Solo texto»';
  if (m === 'salvacion') {
    if (!h.salvacion?.car) return 'Elige contra qué característica se salva';
    if (!h.salvacion.cdConjuros && !(Number.isInteger(h.salvacion.cd) && h.salvacion.cd! >= 1 && h.salvacion.cd! <= 40)) return 'Pon la CD de la salvación (o usa tu CD de conjuros)';
  }
  if (h.usosMax != null && !(Number.isInteger(h.usosMax) && h.usosMax >= 1 && h.usosMax <= 99)) return 'Los usos tienen que ser un número entre 1 y 99';
  for (const t of tiradas) {
    if (t.critMin != null && !(Number.isInteger(t.critMin) && t.critMin >= 1 && t.critMin <= 20)) return 'El crítico tiene que ser un número natural del d20 (1 a 20)';
    if (t.critDano?.modo === 'extra' && !parsearFormula(t.critDano.formula ?? '', CASEROS)) return `Escribe los dados del crítico de ${t.formula || 'su daño'}`;
  }
  return validarEfectos(h.efectosAtaque);
}

/**
 * Un rasgo escrito a mano en lugar de la mejora o la dote de un nivel (las «cajas» del DM), listo para la ficha: como
 * los del editor, sin nada de conjuro ni de compendio. Sus modificadores cuentan en la hoja como los de una dote.
 */
export function rasgoPersonalizado(h: HabilidadPj, id: string): HabilidadPj {
  const r = limpiarHabilidad({ ...h, id, tipo: h.tipo && h.tipo !== 'conjuro' ? h.tipo : 'homebrew' });
  delete r.conjuro; delete r.preparado; delete r.compendioId; delete r.origen;
  if (!r.modificadores?.length) delete r.modificadores;
  return r;
}

export function limpiarHabilidad(h: HabilidadPj): HabilidadPj {
  const r: HabilidadPj = { ...h, nombre: h.nombre.trim() };
  for (const k of ['coste', 'descripcion', 'recarga'] as const) {
    const v = r[k]?.trim();
    if (v) r[k] = v; else delete r[k];
  }
  // Lo antiguo pasa a la forma nueva al guardar
  if (r.tirada && !r.tiradas) r.tiradas = tiradasDe(r);
  delete r.tirada;
  delete r.efectoTirada;
  r.mecanica = mecanicaDe(r);
  if (r.mecanica === 'texto') { delete r.tiradas; delete r.salvacion; }
  else {
    r.tiradas = (r.tiradas ?? []).map((t) => {
      const x: TiradaHab = { tipo: t.tipo, formula: t.formula.replace(/\s+/g, '') };
      if (t.etiqueta?.trim()) x.etiqueta = t.etiqueta.trim().slice(0, 30);
      if (t.tipo === 'ataque' && t.bonoConjuros) x.bonoConjuros = true;
      if (t.modConjuros) x.modConjuros = true;
      if (t.sinEscala) x.sinEscala = true;
      if (t.tipo === 'dano' && t.fase) x.fase = t.fase;
      // Ventaja propia en lo que tira un d20; rango de crítico en el ataque; forma de crítico en el daño
      if (t.modo && /d20/i.test(x.formula)) x.modo = t.modo;
      if (t.tipo === 'ataque' && t.critMin && t.critMin < 20) x.critMin = t.critMin;
      const crit = t.tipo === 'dano' ? critLimpio(t.critDano) : undefined;
      if (crit) x.critDano = crit;
      return x;
    });
    if (!r.tiradas.length) delete r.tiradas;
    if (r.mecanica !== 'salvacion') delete r.salvacion;
    else if (r.salvacion) {
      const s = { ...r.salvacion, exito: r.salvacion.exito?.trim() || undefined, alFallar: r.salvacion.alFallar?.trim() || undefined };
      if (s.cdConjuros) delete s.cd; else delete s.cdConjuros;
      if (!s.exito) delete s.exito;
      if (!s.alFallar) delete s.alFallar;
      if (!s.soloSiImpacta) delete s.soloSiImpacta;
      r.salvacion = s;
    }
  }
  if (r.usosMax == null) { delete r.usos; delete r.usosMax; delete r.recarga; } else r.usos = Math.min(r.usosMax, r.usos ?? r.usosMax);
  const efectos = limpiarEfectos(r.efectosAtaque);
  if (efectos) r.efectosAtaque = efectos; else delete r.efectosAtaque;
  return r;
}

const conHabilidades = (e: Estado, pjId: string, f: (l: HabilidadPj[], p: Personaje) => HabilidadPj[]): Estado => {
  const p = e.personajes.find((x) => x.id === pjId);
  if (!p) throw new Error('El personaje ya no existe');
  return { ...e, personajes: e.personajes.map((x) => (x.id === pjId ? { ...x, habilidades: f(x.habilidades ?? [], x) } : x)) };
};

/** Los campos que cambian de un rasgo a otro: lo que guarda su editor, para no pisar lo que otro cambie mientras. */
export function camposHabilidadCambiados(antes: HabilidadPj, despues: HabilidadPj): (keyof HabilidadPj)[] {
  const a0 = antes as unknown as Record<string, unknown>, d0 = despues as unknown as Record<string, unknown>;
  return [...new Set([...Object.keys(a0), ...Object.keys(d0)])].filter((k) => k !== 'id' && !igualDatos(a0[k], d0[k])) as (keyof HabilidadPj)[];
}

/**
 * Crea (sin id o con uno que no existe) o guarda un rasgo o habilidad. Con `campos`, solo cambian esos campos del rasgo
 * que hay ahora (lo que se tocó en el editor): los usos gastados o recuperados mientras estaba abierto se quedan, y si
 * otro lo ha quitado no vuelve.
 */
export function guardarHabilidad(e: Estado, pjId: string, dado: HabilidadPj, campos?: (keyof HabilidadPj)[]): Estado {
  let h = dado;
  if (campos) {
    const ahora = e.personajes.find((x) => x.id === pjId)?.habilidades?.find((x) => x.id === dado.id);
    if (!ahora) throw new Error(`${dado.nombre?.trim() || 'Ese rasgo'} ya no está: alguien lo ha quitado`);
    const r: Record<string, unknown> = { ...ahora };
    const d0 = dado as unknown as Record<string, unknown>;
    for (const k of campos) if (k !== 'id') { if (d0[k] === undefined) delete r[k]; else r[k] = d0[k]; }
    h = r as unknown as HabilidadPj;
  }
  const motivo = validarHabilidad(h);
  if (motivo) throw new Error(motivo);
  const limpia = limpiarHabilidad({ ...h, id: h.id || nuevoId('h') });
  return conHabilidades(e, pjId, (l) => (l.some((x) => x.id === limpia.id) ? l.map((x) => (x.id === limpia.id ? limpia : x)) : [...l, limpia]));
}

export function borrarHabilidad(e: Estado, pjId: string, id: string): Estado {
  const r = conHabilidades(e, pjId, (l) => l.filter((x) => x.id !== id));
  const quitada = e.personajes.find((p) => p.id === pjId)?.habilidades?.find((x) => x.id === id);
  if (!quitada?.compendioId?.startsWith('raza:')) return r;
  // La raza del compendio también puso nombre, velocidad y tamaño: se van con ella (y vuelven a deducirse)
  return {
    ...r,
    personajes: r.personajes.map((p) => {
      if (p.id !== pjId) return p;
      const { velocidad: _v, tamano: _t, ...resto } = p;
      return { ...resto, raza: '' };
    }),
  };
}

/**
 * Coloca uno justo antes o después de otro. La ficha no enseña los conjuros y un filtro esconde más, así que el
 * orden se da respecto a una fila visible: lo oculto se queda como estaba y todas las listas ven el mismo orden.
 */
export function colocarHabilidad(e: Estado, pjId: string, id: string, destinoId: string, lado: 'antes' | 'despues'): Estado {
  return conHabilidades(e, pjId, (l) => {
    const mueve = l.find((x) => x.id === id);
    if (!mueve || id === destinoId || !l.some((x) => x.id === destinoId)) return l;
    const resto = l.filter((x) => x.id !== id);
    const i = resto.findIndex((x) => x.id === destinoId);
    resto.splice(lado === 'antes' ? i : i + 1, 0, mueve);
    return resto;
  });
}

/** Gasta (−1) o devuelve (+1) un uso. Sin usos que gastar, falla. */
export function usarHabilidad(e: Estado, pjId: string, id: string, delta: number): Estado {
  return conHabilidades(e, pjId, (l) => l.map((x) => {
    if (x.id !== id || x.usosMax == null) return x;
    const actual = x.usos ?? x.usosMax;
    if (delta < 0 && actual <= 0) throw new Error(`${x.nombre}: sin usos`);
    return { ...x, usos: Math.max(0, Math.min(x.usosMax, actual + delta)) };
  }));
}

/** Bonos del personaje que puede usar un rasgo: ataque, CD y modificador de conjuros (hoja.ts). */
export type BonosConjuro = { ataque?: number; cd?: number; mod?: number; valorAtaque?: Valor };

/** La CD de la salvación: la fija o la de conjuros del personaje. */
export const cdDe = (h: Pick<HabilidadPj, 'salvacion'>, bonos: BonosConjuro) =>
  (h.salvacion?.cdConjuros ? bonos.cd : h.salvacion?.cd);

/**
 * Lo que se envía al chat: una copia (si luego se edita, la tarjeta no cambia), con la CD ya calculada para
 * que todos vean la misma.
 */
export function tarjetaDe(h: HabilidadPj, bonos: BonosConjuro = {}): TarjetaHabilidad {
  const mecanica = mecanicaDe(h);
  const t: TarjetaHabilidad = { habilidadId: h.id, nombre: h.nombre, tipo: h.tipo, coste: h.coste, descripcion: h.descripcion?.slice(0, DESCRIPCION_MAX), mecanica };
  const tiradas = tiradasDe(h);
  if (tiradas.length) t.tiradas = tiradas;
  if (h.iconoUrl) t.iconoUrl = h.iconoUrl;
  else if (h.icono) t.icono = h.icono;
  // Van en la copia también con ataque: el botón de ataque de la tarjeta los pasa a su mensaje (y la tarjeta no los enseña)
  const efectos = efectosParaTarjeta(h.efectosAtaque, bonos);
  if (efectos) t.efectosAtaque = efectos;
  if (mecanica === 'salvacion' && h.salvacion) {
    const cd = cdDe(h, bonos);
    t.salvacion = {
      car: h.salvacion.car, ...(cd != null ? { cd } : {}), ...(h.salvacion.exito ? { exito: h.salvacion.exito } : {}),
      ...(h.salvacion.alFallar ? { alFallar: h.salvacion.alFallar } : {}), ...(h.salvacion.soloSiImpacta ? { soloSiImpacta: true } : {}),
    };
  }
  return t;
}

/**
 * Los dados de una tirada de un rasgo, listos para la mesa 3D; null si la fórmula no vale. La ventaja sale de la hoja
 * (en un ataque de conjuro), de la que lleva siempre la tirada (`modo`) y de la fórmula («vt1d20+5»): si chocan, se
 * anulan [5e]. En un ataque va su rango de crítico; en un daño crítico, su forma de crítico.
 */
export function prepararTiradaHab(
  h: Pick<HabilidadPj, 'nombre'>, t: TiradaHab, bonos: BonosConjuro = {}, opciones: { critico?: boolean; mesa?: ReglaCritico } = {},
): { seleccion: Seleccion; modificador: number; motivo: string; danoCritico?: boolean; modo?: Modo; critMin?: number; ajusteDados?: AjusteDados } | null {
  // Un daño fijo, sin dados (los abrojos: 1)
  const f = t.tipo === 'dano' && /^\d+$/.test(t.formula.trim()) ? { seleccion: {}, modificador: Number(t.formula), modo: undefined } : parsearFormula(t.formula, CASEROS);
  if (!f) return null;
  const bono = (t.tipo === 'ataque' && t.bonoConjuros ? bonos.ataque ?? 0 : 0) + (t.modConjuros ? bonos.mod ?? 0 : 0);
  const critico = !!opciones.critico && t.tipo === 'dano';
  // Un ataque de conjuro lleva la ventaja, la desventaja y los dados (Bless) de la hoja de quien lo lanza
  const hojaAtaque = t.tipo === 'ataque' && t.bonoConjuros ? bonos.valorAtaque : undefined;
  // La fórmula ya trae dos d20 si lleva «vt»/«dt»: se cuenta uno de base y el modo se decide con todas las fuentes
  const base: Seleccion = f.modo ? { ...f.seleccion, d20: 1 } : f.seleccion;
  const modo = (base.d20 ?? 0) !== 1 ? undefined : hojaAtaque ? modoDeValor(hojaAtaque, t.modo, f.modo) : combinarModos(t.modo, f.modo);
  const extra = hojaAtaque ? conDadosDe(conModo(base, modo), hojaAtaque) : { seleccion: conModo(base, modo), modificador: 0 };
  const dados = critico ? dadosCriticos({ seleccion: extra.seleccion, modificador: 0 }, t.critDano, opciones.mesa) : { seleccion: extra.seleccion, modificador: 0 };
  const critMin = t.tipo === 'ataque' && t.critMin && t.critMin < 20 ? t.critMin : undefined;
  return {
    seleccion: dados.seleccion,
    modificador: f.modificador + bono + extra.modificador + dados.modificador,
    motivo: `${h.nombre} · ${[...(t.tipo === 'otra' && t.etiqueta ? [] : [nombreTirada(t.tipo).toLowerCase()]), ...(t.etiqueta ? [t.etiqueta] : [])].join(' ')}${critico ? ' (crítico)' : ''}`.slice(0, 120),
    ...(critico ? { danoCritico: true } : {}),
    ...(modo ? { modo } : {}),
    ...(critMin ? { critMin } : {}),
    ...(hojaAtaque?.ajusteD20 ? { ajusteDados: hojaAtaque.ajusteD20 } : {}),
  };
}

export type FaseDano = 'ataque' | 'salvacion' | 'directo';

/**
 * De qué paso sale un daño: del ataque, de la salvación o de ninguno (Magic Missile siempre acierta). Lo dice su
 * `fase`; sin ella, con ataque es del ataque y, si no, de la salvación si la hay.
 */
export function faseDano(t: Pick<TiradaHab, 'fase'>, h: { tiradas: TiradaHab[]; conSalvacion: boolean }): FaseDano {
  const conAtaque = h.tiradas.some((x) => x.tipo === 'ataque');
  if (t.fase === 'salvacion' && h.conSalvacion) return 'salvacion';
  if (t.fase === 'ataque' && conAtaque) return 'ataque';
  return conAtaque ? 'ataque' : h.conSalvacion ? 'salvacion' : 'directo';
}

/** Los daños de un paso, en su orden. */
export const danosDeFase = <T extends TiradaHab>(tiradas: T[], conSalvacion: boolean, fase: FaseDano) =>
  tiradas.filter((t) => t.tipo === 'dano' && faseDano(t, { tiradas, conSalvacion }) === fase);

/** «1d4+3», con el modificador de lanzamiento ya sumado. */
export function formulaConMod(t: Pick<TiradaHab, 'formula' | 'modConjuros'>, bonos: BonosConjuro): string {
  const m = t.modConjuros ? bonos.mod ?? 0 : 0;
  return m ? `${t.formula}${m > 0 ? '+' : '-'}${Math.abs(m)}` : t.formula;
}

/** El daño que sigue a un ataque, para el botón de su mensaje: todos sus tipos se tiran a la vez. */
export function siguienteAtaque(h: Pick<HabilidadPj, 'nombre' | 'salvacion'>, tiradas: (TiradaHab & { unaVez?: string })[], bonos: BonosConjuro, lanzamientoId = ''): SiguienteDano | undefined {
  const partes = danosDeFase(tiradas, !!h.salvacion, 'ataque').flatMap((t) => {
    const prep = prepararTiradaHab(h, t);
    const crit = critLimpio(t.critDano);
    return prep ? [{ formula: formulaConMod(t, bonos), motivo: prep.motivo, ...(crit ? { crit } : {}), ...(t.unaVez ? { unaVez: { id: lanzamientoId, suma: t.unaVez } } : {}) }] : [];
  });
  const [primero, ...mas] = partes;
  return primero && { ...primero, ...(mas.length ? { mas } : {}) };
}

// ── Migración de los rasgos antiguos (v7) ──────────────────────────

const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);

/**
 * Los rasgos cortos de antes (nombre, usos y un detalle como «+1 CA» o «3d6») pasan a ser rasgos del sistema
 * único, delante de las habilidades que ya tuviera. El id sale del nombre para que dos navegadores que
 * migran a la vez den el mismo resultado.
 */
export function rasgosAHabilidades(p: Personaje): Personaje {
  if (!p.rasgos?.length) {
    if (!('rasgos' in p)) return p;
    const { rasgos: _r, ...resto } = p;
    return resto;
  }
  const ya = new Set((p.habilidades ?? []).map((h) => h.nombre.trim().toLowerCase()));
  const nuevas: HabilidadPj[] = p.rasgos
    .filter((r: Rasgo) => r.nombre.trim() && !ya.has(r.nombre.trim().toLowerCase()))
    .map((r, i) => {
      const dados = r.detalle && parsearFormula(r.detalle, CASEROS) ? r.detalle : undefined;
      const h: HabilidadPj = { id: `r${i}-${slug(r.nombre)}`, nombre: r.nombre.trim(), tipo: 'clase', mecanica: dados ? 'tirada' : 'texto' };
      if (dados) h.tiradas = [{ tipo: 'otra', formula: dados.replace(/\s+/g, '') }];
      else if (r.detalle?.trim()) h.descripcion = r.detalle.trim();
      if (r.usosMax != null) { h.usosMax = r.usosMax; h.usos = r.usos ?? r.usosMax; if (r.recarga) h.recarga = r.recarga; }
      return h;
    });
  const { rasgos: _r, ...resto } = p;
  return { ...resto, habilidades: [...nuevas, ...(p.habilidades ?? [])] };
}

/** Las habilidades de antes de la versión 7: tipos viejos a los nuevos y su tirada única a la lista. */
const TIPO_VIEJO: Record<string, TipoHabilidadPj> = { rasgo: 'clase', accion: 'clase', pasiva: 'otro' };
export function ponerAlDiaHabilidad(h: HabilidadPj): HabilidadPj {
  const tipo = h.tipo && TIPO_VIEJO[h.tipo] ? TIPO_VIEJO[h.tipo] : h.tipo;
  if (!h.tirada && h.mecanica && tipo === h.tipo) return h;
  const r: HabilidadPj = { ...h, tipo, mecanica: mecanicaDe(h) };
  if (h.tirada) { r.tiradas = tiradasDe(h); delete r.tirada; delete r.efectoTirada; }
  return r;
}
