// La lógica del creador de hechizos (ui/EditorConjuro.tsx): plantillas para empezar, encender y apagar lo que hace un
// conjuro sin perder sus dados y dejarlo listo para guardar. Todo lo que se edita es el propio rasgo: así lo que viene
// del compendio conserva lo que el creador no enseña. Son funciones puras, sin nada de interfaz.

import { CASEROS, parsearFormula } from './dados';
import { formulaLanzada } from './conjuros';
import { danosDeFase, type BonosConjuro, type FaseDano } from './habilidades';
import { tipoDe } from './lanzamiento';
import { MINUTO, HORA, RONDA } from './uso';
import type { DatosConjuro, Duracion, HabilidadPj, SalvacionHab, TiradaHab } from './tipos';

export const ESCUELAS = ['Abjuración', 'Adivinación', 'Conjuración', 'Encantamiento', 'Evocación', 'Ilusión', 'Nigromancia', 'Transmutación'];
export const TIEMPOS = ['Acción', 'Acción adicional', 'Reacción', '1 minuto', '10 minutos', '1 hora'];
export const ALCANCES = ['Personal', 'Toque', '5 pies', '30 pies', '60 pies', '120 pies', '300 pies'];
export const DURACIONES: { texto: string; duracion?: Duracion }[] = [
  { texto: 'Instantáneo' }, { texto: '1 ronda', duracion: { tipo: 'tiempo', segundos: RONDA } }, { texto: '1 min', duracion: { tipo: 'tiempo', segundos: MINUTO } },
  { texto: '10 min', duracion: { tipo: 'tiempo', segundos: 10 * MINUTO } }, { texto: '1 h', duracion: { tipo: 'tiempo', segundos: HORA } },
  { texto: '8 h', duracion: { tipo: 'tiempo', segundos: 8 * HORA } }, { texto: '24 h', duracion: { tipo: 'tiempo', segundos: 24 * HORA } },
];
/** Las etiquetas de daño con esto se eligen al lanzarlo (lanzamiento.ts). */
export const A_ELEGIR = '{elegido}';
export const TIPOS_ELEMENTALES = ['ácido', 'frío', 'fuego', 'relámpago', 'trueno'];

/** Un hechizo en blanco: lo más habitual (acción, nivel 1, a un enemigo, verbal y somático). */
export function nuevoConjuro(): HabilidadPj {
  return { id: '', nombre: '', tipo: 'conjuro', mecanica: 'texto', coste: 'Acción', conjuro: { nivel: 1, objetivos: { tipo: 'enemigo', base: 1 }, componentes: { v: true, s: true } } };
}

const salvacionNueva = (bonos: BonosConjuro): SalvacionHab => (bonos.cd != null ? { car: 'des', cdConjuros: true } : { car: 'des', cd: 13 });
const ataqueNuevo = (bonos: BonosConjuro): TiradaHab => (bonos.ataque != null ? { tipo: 'ataque', formula: '1d20', bonoConjuros: true } : { tipo: 'ataque', formula: '1d20+5' });

/** La duración que manda: la del efecto o, sin efecto, la del conjuro. */
export const duracionDe = (c: DatosConjuro | undefined) => c?.efecto?.duracion ?? c?.duracion;

const conConjuro = (h: HabilidadPj, c: Partial<DatosConjuro>): HabilidadPj => ({ ...h, conjuro: { nivel: 1, ...h.conjuro, ...c } });

/** La mecánica se deduce de lo encendido: el jugador no tiene que elegirla. */
export function conMecanica(h: HabilidadPj): HabilidadPj {
  return { ...h, mecanica: h.salvacion ? 'salvacion' : h.tiradas?.length ? 'tirada' : 'texto' };
}

// ── Lo que hace: encender y apagar ─────────────────────────────────

export const tieneAtaque = (h: HabilidadPj) => !!h.tiradas?.some((t) => t.tipo === 'ataque');
export const tieneCura = (h: HabilidadPj) => !!h.tiradas?.some((t) => t.tipo === 'curacion') || !!h.conjuro?.curaFija;
export const danos = (h: HabilidadPj, fase: FaseDano) => danosDeFase(h.tiradas ?? [], !!h.salvacion, fase);

/** Los daños que sobreviven al apagar un paso se van al otro; los que no tenían dueño, al paso que se enciende. */
export function fijarAtaque(h: HabilidadPj, on: boolean, bonos: BonosConjuro): HabilidadPj {
  const tiradas = h.tiradas ?? [];
  if (on) {
    const conFase = tiradas.map((t) => (t.tipo === 'dano' && !t.fase && h.salvacion ? { ...t, fase: 'salvacion' as const } : t));
    const hayDano = conFase.some((t) => t.tipo === 'dano' && t.fase !== 'salvacion');
    // Si ya hay otro daño, es ese el que sube de nivel
    const nueva: TiradaHab = { tipo: 'dano', formula: '', fase: 'ataque', ...(conFase.some((t) => t.tipo === 'dano') ? { sinEscala: true } : {}) };
    return conMecanica({ ...h, tiradas: [ataqueNuevo(bonos), ...conFase, ...(hayDano ? [] : [nueva])] });
  }
  const { ataques: _a, ...c } = h.conjuro ?? { nivel: 1 };
  return conMecanica({
    ...h, conjuro: c,
    tiradas: tiradas.filter((t) => t.tipo !== 'ataque').map((t) => { if (t.fase !== 'ataque') return t; const { fase: _f, ...r } = t; return r; }),
  });
}

export function fijarSalvacion(h: HabilidadPj, on: boolean, bonos: BonosConjuro): HabilidadPj {
  const tiradas = h.tiradas ?? [];
  if (on) {
    const conFase = tiradas.map((t) => (t.tipo === 'dano' && !t.fase && tieneAtaque(h) ? { ...t, fase: 'ataque' as const } : t));
    return conMecanica({ ...h, salvacion: h.salvacion ?? salvacionNueva(bonos), tiradas: conFase });
  }
  const { salvacion: _s, ...resto } = h;
  return conMecanica({
    ...resto,
    tiradas: tiradas.map((t) => { if (t.fase !== 'salvacion') return t; const { fase: _f, ...r } = t; return tieneAtaque(h) ? { ...r, fase: 'ataque' as const } : r; }),
  });
}

/** Daño que siempre acierta (Magic Missile): solo tiene sentido sin ataque ni salvación. */
export function fijarDirecto(h: HabilidadPj, on: boolean): HabilidadPj {
  const tiradas = h.tiradas ?? [];
  return conMecanica({ ...h, tiradas: on ? [...tiradas, { tipo: 'dano', formula: '' }] : tiradas.filter((t) => t.tipo !== 'dano') });
}

export function fijarCura(h: HabilidadPj, on: boolean): HabilidadPj {
  const tiradas = h.tiradas ?? [];
  if (on) return conMecanica({ ...conConjuro(h, { objetivos: h.conjuro?.objetivos?.tipo === 'enemigo' ? { tipo: 'aliado', base: 1 } : h.conjuro?.objetivos }), tiradas: [...tiradas, { tipo: 'curacion', formula: '1d8', modConjuros: true }] });
  const { curaFija: _c, ...c } = h.conjuro ?? { nivel: 1 };
  return conMecanica({ ...h, conjuro: c, tiradas: tiradas.filter((t) => t.tipo !== 'curacion') });
}

export function fijarEfecto(h: HabilidadPj, on: boolean): HabilidadPj {
  const { efecto, duracion, ...c } = h.conjuro ?? { nivel: 1 };
  if (on) {
    return { ...h, conjuro: { ...c, efecto: { nombre: h.nombre, duracion: duracion ?? { tipo: 'tiempo', segundos: MINUTO }, modificadores: [] } } };
  }
  return { ...h, conjuro: { ...c, ...(efecto?.duracion ? { duracion: efecto.duracion } : duracion ? { duracion } : {}) } };
}

export function fijarDuracion(h: HabilidadPj, d: Duracion | undefined): HabilidadPj {
  const c = h.conjuro ?? { nivel: 1 };
  if (c.efecto) return conConjuro(h, { efecto: { ...c.efecto, duracion: d ?? { tipo: 'tiempo', segundos: RONDA } } });
  const { duracion: _d, ...resto } = c;
  return { ...h, conjuro: d ? { ...resto, duracion: d } : resto };
}

// ── Dados ──────────────────────────────────────────────────────────

/** Tocar un dado: sube uno si ya es de esas caras («2d6» → «3d6») y si no, empieza con él. Respeta el fijo. */
export function sumarDado(formula: string, caras: number): string {
  const m = formula.trim().match(/^(\d+)d(\d+)(.*)$/);
  if (m && Number(m[2]) === caras) return `${Number(m[1]) + 1}d${caras}${m[3]}`;
  return `1d${caras}${m?.[3] ?? ''}`;
}

/** Cómo quedan los dados por nivel, para verlo de un vistazo. Vacío si no sube nada. */
export function escalera(h: HabilidadPj): { etiqueta: string; formula: string }[] {
  const c = h.conjuro;
  const t = h.tiradas?.find((x) => (x.tipo === 'dano' || x.tipo === 'curacion') && !x.sinEscala && parsearFormula(x.formula, CASEROS));
  if (!c || !t) return [];
  if (c.nivel === 0) return c.escalaTruco ? [1, 5, 11, 17].map((n) => ({ etiqueta: `Pj ${n}`, formula: formulaLanzada(h, t, 0, n) })) : [];
  if (!c.porNivel || !parsearFormula(c.porNivel, CASEROS)) return [];
  const paso = Math.max(1, c.porNivelCada ?? 1);
  const niveles: number[] = [];
  for (let n = c.nivel; n <= 9 && niveles.length < 5; n += paso) niveles.push(n);
  return niveles.map((n) => ({ etiqueta: `Nv ${n}`, formula: formulaLanzada(h, t, n, 1) }));
}

// ── Guardar ────────────────────────────────────────────────────────

/** «Acción» de un coste como «Acción · Nivel 3 · concentración». */
export function tiempoDe(coste: string | undefined): string {
  const t = coste?.split(' · ')[0]?.trim() ?? '';
  return /^(nivel\s*\d|truco|concentraci)/i.test(t) ? '' : t;
}

/**
 * Deja el rasgo como lo espera el resto de la app: el coste escrito, la clase de conjuro según lo que hace, sin filas
 * vacías ni datos que ya no pintan nada. La validación (validarHabilidad) la hace quien guarda.
 */
export function terminarConjuro(h: HabilidadPj): HabilidadPj {
  const c: DatosConjuro = { ...(h.conjuro ?? { nivel: 1 }) };
  if (!c.alcance?.trim()) delete c.alcance; else c.alcance = c.alcance.trim();
  if (!c.escuela) delete c.escuela;
  if (!c.pendiente?.trim()) delete c.pendiente;
  if (!c.porNivel?.trim()) { delete c.porNivel; delete c.porNivelCada; }
  if (c.nivel !== 0) delete c.escalaTruco;
  if (c.componentes && !c.componentes.v && !c.componentes.s && !c.componentes.m) delete c.componentes;
  if (c.componentes && !c.componentes.m) { const { material: _m, ...r } = c.componentes; c.componentes = r; }
  if (c.efecto) c.efecto = { ...c.efecto, nombre: c.efecto.nombre?.trim() || h.nombre.trim() };
  if (c.curaFija && !c.curaFija.base) delete c.curaFija;
  // Una elección que no sale en ninguna tirada solo se conserva si la usa su efecto (lo que venga del compendio)
  const usaEleccion = (h.tiradas ?? []).some((t) => t.etiqueta?.includes(A_ELEGIR)) || c.efecto?.modificadores.some((m) => m.texto?.includes(A_ELEGIR));
  if (c.elige && !usaEleccion) delete c.elige;
  delete c.tipo;
  const base = conMecanica({ ...h, nombre: h.nombre.trim(), tipo: 'conjuro', conjuro: c });
  const coste = [tiempoDe(h.coste) || 'Acción', c.nivel ? `Nivel ${c.nivel}` : '', c.concentracion ? 'concentración' : ''].filter(Boolean).join(' · ');
  return { ...base, coste, conjuro: { ...c, tipo: tipoDe(base) } };
}

// ── Plantillas ─────────────────────────────────────────────────────

export interface PlantillaConjuro {
  id: string;
  titulo: string;
  ayuda: string;
  /** Lo que se aplica sobre el hechizo a medias, sin tocar su nombre, icono ni descripción. */
  aplicar: (h: HabilidadPj, bonos: BonosConjuro) => HabilidadPj;
}

/** Quita lo que haga y pone lo de la plantilla; lo escrito a mano (nombre, icono, descripción) se queda. */
function conPlantilla(h: HabilidadPj, c: Partial<DatosConjuro>, tiradas: TiradaHab[], salvacion?: SalvacionHab): HabilidadPj {
  const { efecto: _e, curaFija: _f, quita: _q, ataques: _a, elige: _l, porNivel: _p, duracion: _d, concentracion: _k, ...resto } = h.conjuro ?? { nivel: 1 };
  const { salvacion: _s, ...sinSalvacion } = h;
  return conMecanica({ ...sinSalvacion, conjuro: { ...resto, ...c }, tiradas, ...(salvacion ? { salvacion } : {}) });
}

export const PLANTILLAS: PlantillaConjuro[] = [
  {
    id: 'rayo', titulo: 'Rayo', ayuda: 'Ataque y, si impacta, daño',
    aplicar: (h, b) => conPlantilla(h, { objetivos: { tipo: 'enemigo', base: 1 }, porNivel: '1d10' }, [ataqueNuevo(b), { tipo: 'dano', formula: '2d10', etiqueta: 'fuego', fase: 'ataque' }]),
  },
  {
    id: 'explosion', titulo: 'Explosión', ayuda: 'Zona, salvación y mitad de daño',
    aplicar: (h, b) => conPlantilla(h, { objetivos: { tipo: 'punto', base: 1 }, porNivel: '1d6' }, [{ tipo: 'dano', formula: '6d6', etiqueta: 'fuego', fase: 'salvacion' }], { ...salvacionNueva(b), car: 'des', exito: 'mitad de daño' }),
  },
  {
    id: 'ambas', titulo: 'Ataque y salvación', ayuda: 'Primero impacta y luego se salvan',
    aplicar: (h, b) => conPlantilla(h, { objetivos: { tipo: 'enemigo', base: 1 } }, [
      ataqueNuevo(b), { tipo: 'dano', formula: '1d10', etiqueta: 'perforante', fase: 'ataque', sinEscala: true }, { tipo: 'dano', formula: '2d6', etiqueta: 'frío', fase: 'salvacion' },
    ], { ...salvacionNueva(b), car: 'des', exito: 'no le afecta' }),
  },
  {
    id: 'control', titulo: 'Control', ayuda: 'Salvación o queda afectado',
    aplicar: (h, b) => conPlantilla(h, { objetivos: { tipo: 'enemigo', base: 1 }, concentracion: true, duracion: { tipo: 'tiempo', segundos: MINUTO } }, [], { ...salvacionNueva(b), car: 'sab', exito: 'no le afecta', alFallar: 'queda paralizado' }),
  },
  {
    id: 'directo', titulo: 'Siempre acierta', ayuda: 'Daño directo, sin ataque ni salvación',
    aplicar: (h) => conPlantilla(h, { objetivos: { tipo: 'enemigo', base: 3, escala: { suma: 1 } } }, [{ tipo: 'dano', formula: '3d4+3', etiqueta: 'fuerza' }]),
  },
  {
    id: 'curacion', titulo: 'Curación', ayuda: 'Cura a los aliados que elijas',
    aplicar: (h) => conPlantilla(h, { objetivos: { tipo: 'aliado', base: 1 }, porNivel: '1d8' }, [{ tipo: 'curacion', formula: '1d8', modConjuros: true }]),
  },
  {
    id: 'mejora', titulo: 'Mejora', ayuda: 'Deja un efecto en la hoja del aliado',
    aplicar: (h) => conPlantilla(h, {
      objetivos: { tipo: 'aliado', base: 1 }, concentracion: true,
      efecto: { nombre: h.nombre, duracion: { tipo: 'tiempo', segundos: MINUTO }, concentracion: true, modificadores: [{ objetivo: 'ca', valor: 2 }] },
    }, []),
  },
];
