// El calendario de la campaña (docs/vtt/ANALISIS.md, A4.4). El reloj (reloj.ts) cuenta días desde el día 1; el
// calendario dice qué fecha es cada uno: «3 de Mirtul de 1492 DR». El DM elige el calendario (solo días, como hasta
// ahora; el de Harptos de los Reinos Olvidados, con sus festivos y el Encuentro de Escudos cada 4 años; o uno propio con
// sus meses) y en qué fecha cae el día 1. Va en los ajustes de la campaña (`party.calendario`), que solo cambia el DM.

import { DIA } from './reloj';
import type { Calendario, MesCalendario } from './tipos';

export const MESES_HARPTOS: MesCalendario[] = [
  { nombre: 'Hammer', dias: 30 }, { nombre: 'Pleno Invierno', dias: 1, festivo: true },
  { nombre: 'Alturiak', dias: 30 }, { nombre: 'Ches', dias: 30 }, { nombre: 'Tarsakh', dias: 30 },
  { nombre: 'Hierba Verde', dias: 1, festivo: true },
  { nombre: 'Mirtul', dias: 30 }, { nombre: 'Kythorn', dias: 30 }, { nombre: 'Flamerule', dias: 30 },
  { nombre: 'Pleno Verano', dias: 1, festivo: true }, { nombre: 'Encuentro de Escudos', dias: 1, festivo: true, bisiesto: true },
  { nombre: 'Eleasis', dias: 30 }, { nombre: 'Eleint', dias: 30 },
  { nombre: 'Alta Cosecha', dias: 1, festivo: true },
  { nombre: 'Marpenoth', dias: 30 }, { nombre: 'Uktar', dias: 30 },
  { nombre: 'Fiesta de la Luna', dias: 1, festivo: true },
  { nombre: 'Nightal', dias: 30 },
];

export const TIPOS_CALENDARIO: { id: Calendario['tipo']; nombre: string; texto: string }[] = [
  { id: 'dias', nombre: 'Solo días', texto: '«Día 3», sin meses ni años.' },
  { id: 'harptos', nombre: 'Harptos', texto: 'El de los Reinos Olvidados: 12 meses de 30 días, 5 festivos y el Encuentro de Escudos cada 4 años.' },
  { id: 'propio', nombre: 'Propio', texto: 'Los meses que escribas, con sus días.' },
];

/** Los meses de un calendario (vacío si es «solo días»). */
export function mesesDe(c: Calendario): MesCalendario[] {
  if (c.tipo === 'harptos') return MESES_HARPTOS;
  if (c.tipo === 'propio') return c.meses ?? [];
  return [];
}

const esBisiesto = (c: Calendario, anyo: number) => c.tipo === 'harptos' && anyo % 4 === 0;
const mesesDelAnyo = (c: Calendario, anyo: number) => mesesDe(c).filter((m) => !m.bisiesto || esBisiesto(c, anyo));
const diasDelAnyo = (c: Calendario, anyo: number) => mesesDelAnyo(c, anyo).reduce((s, m) => s + m.dias, 0);

export interface Fecha { anyo: number; mes: number; dia: number }

/** ¿Tiene meses? Si no, se sigue contando por días. */
export const conMeses = (c: Calendario | undefined): boolean => !!c && mesesDe(c).reduce((s, m) => s + m.dias, 0) > 0;

/**
 * La fecha de un día del reloj (1 = el primero de la campaña). `mes` es el índice en los meses de ese año (los festivos
 * cuentan como meses de un día; el Encuentro de Escudos solo está en los bisiestos).
 */
export function fechaDeDia(c: Calendario, diaCampana: number): Fecha {
  if (!conMeses(c)) return { anyo: c.anyo ?? 1, mes: 0, dia: diaCampana };
  let anyo = c.anyo ?? 1;
  // Días desde el 1 del primer mes del año de inicio
  let d = (c.inicio ?? 0) + (diaCampana - 1);
  while (d < 0) { anyo--; d += diasDelAnyo(c, anyo); }
  for (let n = diasDelAnyo(c, anyo); d >= n; n = diasDelAnyo(c, anyo)) { d -= n; anyo++; }
  const meses = mesesDelAnyo(c, anyo);
  let mes = 0;
  while (d >= meses[mes].dias) { d -= meses[mes].dias; mes++; }
  return { anyo, mes, dia: d + 1 };
}

/** El día del reloj de una fecha (puede ser 0 o negativo si es antes del día 1), o null si la fecha no existe. */
export function diaDeFecha(c: Calendario, f: Fecha): number | null {
  if (!conMeses(c) || Math.abs(f.anyo - (c.anyo ?? 1)) > 10000) return null;
  const meses = mesesDelAnyo(c, f.anyo);
  if (!meses[f.mes] || f.dia < 1 || f.dia > meses[f.mes].dias) return null;
  const enAnyo = meses.slice(0, f.mes).reduce((s, m) => s + m.dias, 0) + f.dia - 1;
  const base = c.anyo ?? 1;
  let desde = enAnyo - (c.inicio ?? 0);
  for (let y = base; y < f.anyo; y++) desde += diasDelAnyo(c, y);
  for (let y = f.anyo; y < base; y++) desde -= diasDelAnyo(c, y);
  return desde + 1;
}

/** «3 de Mirtul de 1492 DR», «Pleno Verano de 1492 DR». */
export function textoFecha(c: Calendario, f: Fecha): string {
  const m = mesesDelAnyo(c, f.anyo)[f.mes];
  const anyo = `${f.anyo}${c.era ? ` ${c.era}` : ''}`;
  return m.dias === 1 || m.festivo ? `${m.nombre} de ${anyo}` : `${f.dia} de ${m.nombre} de ${anyo}`;
}

/** Lo que enseña el reloj: «3 de Mirtul de 1492 DR · 14:20», o «Día 3 · 14:20» sin calendario. */
export function textoReloj(c: Calendario | undefined, segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  const dia = Math.floor(s / DIA) + 1;
  const enDia = s % DIA;
  const hora = `${String(Math.floor(enDia / 3600)).padStart(2, '0')}:${String(Math.floor((enDia % 3600) / 60)).padStart(2, '0')}`;
  return `${c && conMeses(c) ? textoFecha(c, fechaDeDia(c, dia)) : `Día ${dia}`} · ${hora}`;
}

/** Los meses escritos por el DM, uno por línea: «Abril 30», «Fiesta: 1». Sin número, 30 días. */
export function leerMeses(texto: string): { ok: true; meses: MesCalendario[] } | { ok: false; motivo: string } {
  const meses: MesCalendario[] = [];
  for (const linea of texto.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const m = linea.match(/^(.+?)[\s:,]+(\d+)$/);
    const nombre = (m ? m[1] : linea).trim().slice(0, 40);
    const dias = m ? Number(m[2]) : 30;
    if (!nombre) return { ok: false, motivo: `«${linea}» no tiene nombre` };
    if (dias < 1 || dias > 400) return { ok: false, motivo: `${nombre}: entre 1 y 400 días` };
    meses.push({ nombre, dias, ...(dias === 1 ? { festivo: true } : {}) });
  }
  if (!meses.length) return { ok: false, motivo: 'Escribe al menos un mes' };
  if (meses.length > 40) return { ok: false, motivo: 'Como mucho 40 meses' };
  return { ok: true, meses };
}

export const textoDeMeses = (meses: MesCalendario[]) => meses.map((m) => `${m.nombre} ${m.dias}`).join('\n');

export function validarCalendario(c: Calendario): string | null {
  if (!TIPOS_CALENDARIO.some((t) => t.id === c.tipo)) return 'Ese calendario no existe';
  if (c.anyo !== undefined && (!Number.isInteger(c.anyo) || Math.abs(c.anyo) > 100000)) return 'El año no vale';
  if ((c.era?.length ?? 0) > 12) return 'La era, como mucho 12 letras («DR», «CA»…)';
  if (c.tipo === 'propio') {
    const r = leerMeses(textoDeMeses(c.meses ?? []));
    if (!r.ok) return r.motivo;
  }
  if (c.inicio !== undefined && (!Number.isInteger(c.inicio) || c.inicio < 0 || (conMeses(c) && c.inicio >= diasDelAnyo(c, c.anyo ?? 1)))) return 'El día de inicio no está en ese año';
  return null;
}

/** El calendario con el día 1 de la campaña en esa fecha. */
export function conInicio(c: Calendario, f: Fecha): Calendario | null {
  const meses = mesesDelAnyo(c, f.anyo);
  if (!meses[f.mes] || f.dia < 1 || f.dia > meses[f.mes].dias) return null;
  return { ...c, anyo: f.anyo, inicio: meses.slice(0, f.mes).reduce((s, m) => s + m.dias, 0) + f.dia - 1 };
}

export { mesesDelAnyo };

/** El calendario con el inicio movido para que ese día del reloj caiga en esa fecha. */
export function calendarioParaHoy(c: Calendario, diaCampana: number, f: Fecha): Calendario | null {
  const hoyEsUno = conInicio(c, f);
  if (!hoyEsUno) return null;
  return conInicio(c, fechaDeDia(hoyEsUno, 2 - diaCampana));
}
