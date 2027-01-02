// Textos cortos de modificadores y propiedades, para tooltips, fichas y la vista previa del formulario.

import { textoEnPies } from './distancias';
import { ABREV_CAR, DEF_OBJETIVO, NOMBRE_CAR, NOMBRE_HAB, PROPIEDADES } from './catalogo';
import { conSigno } from './reglas';
import type { Valor } from './efectos';
import type { Caracteristica, EfectoTemporal, Habilidad, Modificador, Objeto } from './tipos';

/** El valor con el que un efecto quita del todo las acciones, adicionales o reacciones (Lentitud, Sacudida eléctrica). */
export const SIN_RECURSO = -9;

/** «+2 Fuerza», «Fuerza 19», «Resistencia: fuego», «+1d4 fuego en cada impacto». */
export function describirMod(m: Modificador): string {
  const def = DEF_OBJETIVO[m.objetivo];
  if (!def) return m.objetivo;
  const t = m.texto?.trim() ?? '';
  if (m.dado) return `${/^[-−]/.test(m.dado) ? m.dado.replace(/^[-−]/, '−') : `+${m.dado}`} ${def.nombre.replace(/ \(todas\)$/, '')}`;
  if (m.objetivo === 'caBase') return `CA base ${m.valor ?? 0}${[...(m.sumaCar ? [m.sumaCar] : []), ...(m.sumaCars ?? [])].map((c) => ` + ${ABREV_CAR[c]}`).join('')}${m.hasta != null ? ` (máx. ${m.hasta})` : ''}`;
  switch (def.clase) {
    case 'dano': return `${def.nombre.replace(' a daño', '')}: ${t || '—'}`;
    case 'condicion': return `Inmune a: ${t || '—'}`;
    case 'habilidad': return `${def.nombre.replace(' en habilidad', '')}: ${NOMBRE_HAB[t as Habilidad] ?? '—'}`;
    case 'caracteristica': return `Competencia en salvación de ${NOMBRE_CAR[t as Caracteristica] ?? '—'}`;
    case 'dado': return `+${t || '—'} en cada impacto`;
    case 'texto': return m.objetivo === 'nota' ? t : `${def.nombre.replace('…', '')} ${t}`.trim();
  }
  const v = m.valor ?? 0;
  const u = def.unidad ? ` ${def.unidad}` : '';
  const nombre = m.objetivo.startsWith('car:') ? ABREV_CAR[m.objetivo.slice(4) as Caracteristica] : def.nombre;
  if (m.objetivo === 'critico') return `Crítico con ${20 - v}–20`;
  if (['velocidadDoble', 'velocidadMitad', 'velocidadCero', 'sinCuracion', 'sinOportunidad', 'noProvoca', 'sinVentajaContra', 'armaPacto'].includes(m.objetivo)) return def.nombre;
  if (m.objetivo === 'noCae') return `Al caer a 0 PV se queda con ${v}`;
  if (m.objetivo === 'velocidadMax') return `Velocidad: ${v} pies como mucho`;
  if (m.objetivo === 'acciones' || m.objetivo === 'adicionales' || m.objetivo === 'reacciones') {
    const que = m.objetivo === 'acciones' ? ['acción', 'acciones'] : m.objetivo === 'adicionales' ? ['acción adicional', 'acciones adicionales'] : ['reacción', 'reacciones'];
    if (v <= SIN_RECURSO) return `Sin ${que[1]}`;
    if (m.fijar) return `${v} ${v === 1 ? que[0] : que[1]} por turno`;
    const n = Math.abs(v);
    return `${n === 1 ? 'Una' : n} ${n === 1 ? que[0] : que[1]} ${v >= 0 ? 'más' : 'menos'} por turno`;
  }
  if (m.objetivo === 'minimoD20') return m.texto?.trim() || `El d20 no baja de ${v}`;
  if (m.fijar) return `${nombre} ${v}${u}`;
  const sin = [m.sinArmadura ? 'armadura' : '', m.sinEscudo ? 'escudo' : ''].filter(Boolean).join(' ni ');
  return `${conSigno(v)}${u} ${nombre}${sin ? ` (sin ${sin})` : ''}`;
}

/** Lo que hace un efecto, línea a línea. El que espera a un solo golpe (los castigos, Booming Blade) lo dice así. */
export const describirEfecto = (ef: Pick<EfectoTemporal, 'modificadores' | 'golpe'>): string[] =>
  ef.modificadores.map((m) => (ef.golpe && m.objetivo === 'danoExtra' ? describirMod(m).replace('en cada impacto', 'en el próximo impacto') : describirMod(m))).filter(Boolean);

/** Nombre de una propiedad con su parámetro: «Versátil (1d10)», «Arrojadiza (6/18 m)». */
export function nombrePropiedad(o: Objeto, p: keyof typeof PROPIEDADES): string {
  const n = PROPIEDADES[p].nombre;
  if (p === 'versatil' && o.dadoVersatil) return `${n} (${o.dadoVersatil})`;
  if ((p === 'arrojadiza' || p === 'municion') && o.rango) return `${n} (${textoEnPies(o.rango)})`;
  return n;
}

/** De dónde sale un número de la hoja: «Coraza (media) 14 · DES +0 · Escudo +2 = 16». */
export function desglose(v: Valor): string {
  const partes = v.fuentes.map((f, i) => (f.fijado ? `${f.origen}: fija ${f.valor}` : `${f.origen} ${i === 0 ? f.valor : conSigno(f.valor)}`));
  for (const d of v.dados ?? []) partes.push(`${d.origen} +${d.dado}`);
  if (v.vent?.length) partes.push(`Ventaja: ${v.vent.join(', ')}`);
  if (v.desv?.length) partes.push(`Desventaja: ${v.desv.join(', ')}`);
  return `${partes.join(' · ')} = ${v.total}`;
}
