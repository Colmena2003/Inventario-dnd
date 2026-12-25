// Piezas que comparten el taller de criaturas (editor + ficha visual) y su barra en el tablero: en qué sección va cada
// habilidad, su icono al estilo BG3 y su ficha informativa (InfoHud), sacadas de la ficha estructurada (fichaCriatura.ts).

import { CARACTERISTICAS } from '../../domain/catalogo';
import {
  automatizacionDe, bonoAtaque, cdSalvacion, costeLegendario, formulaParte, gastoDe, lineaAtaque, NOMBRE_GASTO, nombreDano, rangoPartes,
} from '../../domain/fichaCriatura';
import { textoCondicionLeida } from '../../domain/accionTexto';
import { condicionDe } from '../../domain/condiciones';
import { datosAccionCriatura, esAtaque } from '../../domain/ataqueCriatura';
import { danoDelGolpe } from '../../domain/golpeTexto';
import type { Caracteristica, Criatura, HabilidadCriatura, Instancia } from '../../domain/tipos';
import { iconoBg3Archivo, iconoBg3DeNombre, iconoDano } from '../iconosBg3';
import { IconoCondicion } from '../IconoCondicion';
import { IconoRasgo } from '../glifos';
import { iconoDeAccion } from './iconosAccion';
import type { CosteInfo, FichaInfo, PropInfo } from '../mesa/InfoHud';
import { conSigno } from '../../domain/reglas';

export type SeccionCriatura = 'ataque' | 'accion' | 'adicional' | 'reaccion' | 'legendaria' | 'pasiva';

/** Las secciones de la ficha, en su orden, con lo que pone el «+» de cada una. */
export const SECCIONES: { id: SeccionCriatura; titulo: string; uno: string; nueva: () => Omit<HabilidadCriatura, 'id'> }[] = [
  {
    id: 'ataque', titulo: 'Ataques', uno: 'Ataque',
    nueva: () => ({
      tipo: 'accion', gasto: 'accion', nombre: 'Nuevo ataque',
      ataque: { tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: true }, alcancePies: 5, objetivos: 1, danos: [{ cantidad: 1, caras: 6, car: 'fue', tipo: 'contundente' }] },
    }),
  },
  { id: 'accion', titulo: 'Acciones', uno: 'Acción', nueva: () => ({ tipo: 'accion', gasto: 'accion', nombre: 'Nueva acción' }) },
  { id: 'adicional', titulo: 'Acciones adicionales', uno: 'Acción adicional', nueva: () => ({ tipo: 'accion', gasto: 'adicional', nombre: 'Nueva acción adicional' }) },
  { id: 'reaccion', titulo: 'Reacciones', uno: 'Reacción', nueva: () => ({ tipo: 'reaccion', gasto: 'reaccion', nombre: 'Nueva reacción', condicionUso: '' }) },
  { id: 'legendaria', titulo: 'Acciones legendarias', uno: 'Acción legendaria', nueva: () => ({ tipo: 'legendaria', gasto: 'legendaria', gastoLegendario: 1, nombre: 'Nueva acción legendaria' }) },
  { id: 'pasiva', titulo: 'Pasivas', uno: 'Pasiva', nueva: () => ({ tipo: 'rasgo', nombre: 'Nueva pasiva', automatizacion: 'texto' }) },
];

/** En qué sección va una habilidad: las acciones con tirada de ataque, en Ataques. */
export function seccionDe(h: HabilidadCriatura): SeccionCriatura {
  if (h.tipo === 'rasgo') return 'pasiva';
  const g = gastoDe(h);
  if (h.tipo === 'legendaria' || g === 'legendaria') return 'legendaria';
  if (h.tipo === 'reaccion' || g === 'reaccion') return 'reaccion';
  if (g === 'adicional') return 'adicional';
  if (esAtaque(h) || (!h.ataque && /attack:/i.test(`${h.detalle ?? ''} ${h.descripcion ?? ''}`))) return 'ataque';
  return 'accion';
}

export const nombreCar = (k: Caracteristica) => CARACTERISTICAS.find(([x]) => x === k)?.[1] ?? k.toUpperCase();

/** El primer tipo de daño de una acción (para su icono y su color). */
export function tipoPrincipal(c: Criatura, h: HabilidadCriatura): string | undefined {
  if (h.ataque) return h.ataque.danos.find((p) => p.tipo)?.tipo ?? h.ataque.salvacion?.danos?.find((p) => p.tipo)?.tipo;
  try { const d = datosAccionCriatura(c, h); return [...d.danos, ...(d.salvacion?.danos ?? [])].find((p) => p.tipo)?.tipo; } catch { return undefined; }
}

/** La primera condición que deja una acción (para su icono, si no hace daño). */
function condicionPrincipal(c: Criatura, h: HabilidadCriatura) {
  try { const d = datosAccionCriatura(c, h); return condicionDe((d.salvacion?.falla ?? d.siempre)?.[0]?.condicion ?? '') ?? undefined; } catch { return undefined; }
}

/** El icono de una habilidad de criatura: el suyo, el de BG3 por su nombre, el de lo que es (garras, mordisco, espada), el de su primer tipo de daño o el de la condición que deja. */
export function IconoCriatura({ c, h, tam = 40 }: { c: Criatura; h: HabilidadCriatura; tam?: number }) {
  const nombre = h.nombre || 'Habilidad';
  if (!h.iconoUrl && !iconoBg3DeNombre(nombre)) {
    const suyo = seccionDe(h) !== 'pasiva' && iconoBg3Archivo(iconoDeAccion(nombre) ?? '');
    if (suyo) return <img className="glifo-bg3" src={suyo} alt="" width={tam} height={tam} draggable={false} />;
    const t = tipoPrincipal(c, h);
    const src = t ? iconoDano(t) : null;
    // Sin daño, el de lo que deja: el rayo que paraliza, el que asusta
    const deja = !src && seccionDe(h) !== 'pasiva' ? condicionPrincipal(c, h) : undefined;
    if (deja) return <IconoCondicion id={deja} tam={tam} />;
    if (src && seccionDe(h) !== 'pasiva') return <img className="glifo-bg3" src={src} alt="" width={tam} height={tam} draggable={false} />;
  }
  return <IconoRasgo h={{ nombre, iconoUrl: h.iconoUrl, tipo: 'criatura', coste: seccionDe(h) === 'reaccion' ? 'reacción' : undefined }} tam={tam} />;
}

/** Lo que deja, con lo que dura y cómo se acaba: «Si la falla: paralizado (1 min, repite la salvación al final de cada turno)». */
function dejaLeido(c: Criatura, h: HabilidadCriatura): string[] {
  try {
    const d = datosAccionCriatura(c, h), une = (xs: readonly Parameters<typeof textoCondicionLeida>[0][]) => xs.map(textoCondicionLeida).join(' · ');
    return [...(d.siempre?.length ? [`${d.ataque !== undefined ? 'Al impactar' : 'Deja'}: ${une(d.siempre)}`] : []), ...(d.salvacion?.falla?.length ? [`Si la falla: ${une(d.salvacion.falla)}`] : [])];
  } catch { return []; }
}

/** «Daño», con sus partes y lo menos y lo más que hace. */
function danoInfo(c: Criatura, h: HabilidadCriatura): FichaInfo['dano'] | undefined {
  const ps = h.ataque?.danos.length ? danoDelGolpe(h).danos : h.ataque?.salvacion?.danos;
  if (ps?.length) {
    const r = rangoPartes(c, ps);
    return { etiqueta: 'Daño', min: r.min, max: r.max, partes: ps.map((p) => ({ formula: formulaParte(c, p), ...(p.tipo ? { tipo: p.tipo } : {}) })) };
  }
  return undefined;
}

const CUANDO: Record<string, string> = { 'inicio-turno': 'Al empezar su turno', 'fin-turno': 'Al acabar su turno', 'al-impactar': 'Al impactar', 'al-recibir-dano': 'Al recibir daño cuerpo a cuerpo' };

/** La ficha informativa (la de BG3) de una acción, reacción, legendaria o pasiva de criatura. */
export function fichaAccionCriatura(c: Criatura, h: HabilidadCriatura, o: { i?: Instancia; aviso?: string | null; ayuda?: string } = {}): FichaInfo {
  const s = seccionDe(h);
  const g = gastoDe(h);
  const a = h.ataque;
  const props: PropInfo[] = [];
  const lineas: string[] = [];
  if (a) {
    lineas.push(lineaAtaque(c, a));
    if (a.tirada) props.push({ texto: `${conSigno(bonoAtaque(c, a) ?? 0)} al ataque${a.tirada.critMin && a.tirada.critMin < 20 ? ` · crítico con ${a.tirada.critMin}–20` : ''}` });
    if (a.salvacion) {
      const sv = a.salvacion;
      props.push({ texto: `Salvación de ${nombreCar(sv.car)} CD ${cdSalvacion(c, sv)}${sv.alSuperar === 'mitad' ? ' · mitad si la supera' : ''}` });
      if (sv.alFallar && !dejaLeido(c, h).length) lineas.push(sv.alFallar);
    }
  } else if (s !== 'pasiva') {
    try {
      const d = datosAccionCriatura(c, h);
      if (d.ataque !== undefined) props.push({ texto: `${conSigno(d.ataque)} al ataque` });
      if (d.salvacion) props.push({ texto: `Salvación de ${nombreCar(d.salvacion.car)} CD ${d.salvacion.cd}` });
      if (d.danos.length) lineas.push(d.danos.map((x) => `${x.formula}${x.tipo ? ` ${nombreDano(x.tipo)}` : ''}`).join(' + '));
    } catch { /* solo texto */ }
  }
  if (s !== 'pasiva') lineas.push(...dejaLeido(c, h));
  if (s === 'pasiva') {
    const au = automatizacionDe(h);
    props.push({ texto: au === 'auto' ? 'Hace efecto sola' : au === 'manual' ? 'El Máster la enciende y la apaga' : 'Solo se lee' });
    for (const d of h.disparos ?? []) {
      const que = d.cura ? `recupera ${d.formula ?? '?'} PV` : d.formula ? `${d.formula}${d.tipo ? ` ${nombreDano(d.tipo)}` : ''}` : '';
      lineas.push(`${CUANDO[d.cuando]}: ${que}${d.condicion ? ` · ${d.condicion}` : ''}${d.salvacion ? ` (salvación de ${nombreCar(d.salvacion.car)} CD ${d.salvacion.cd})` : ''}`);
    }
  }
  const costes: CosteInfo[] = [];
  if (g === 'accion' || g === 'adicional' || g === 'reaccion') costes.push({ tipo: g });
  if (g === 'legendaria') { const n = costeLegendario(h); costes.push({ tipo: 'texto', texto: `${n} ${n === 1 ? 'acción legendaria' : 'acciones legendarias'}` }); }
  if (h.recarga) costes.push({ tipo: 'texto', texto: `Recarga ${h.recarga}${o.i?.recargando?.includes(h.id) ? ' (gastada)' : ''}` });
  if (h.usosMax) costes.push({ tipo: 'usos', texto: `${Math.max(0, h.usosMax - (o.i?.usosGastados?.[h.id] ?? 0))}/${h.usosMax}` });
  const tono: FichaInfo['tono'] = s === 'pasiva' ? 'rasgo' : a?.tirada?.clase === 'conjuro' ? 'conjuro' : s === 'ataque' ? 'arma' : 'neutro';
  const dano = danoInfo(c, h);
  return {
    icono: <IconoCriatura c={c} h={h} tam={44} />,
    nombre: h.nombre || 'Sin nombre',
    categoria: s === 'pasiva' ? 'Pasiva' : s === 'ataque' ? (a?.tirada ? `Ataque ${a.tirada.alcance === 'cac' ? 'cuerpo a cuerpo' : 'a distancia'} con ${a.tirada.clase}` : 'Ataque') : g ? NOMBRE_GASTO[g] : 'Acción',
    tono,
    ...(dano ? { dano } : {}),
    ...(h.descripcion ? { descripcion: h.descripcion } : {}),
    ...(h.condicionUso ? { titular: h.condicionUso } : {}),
    ...(lineas.length ? { lineas } : {}),
    ...(props.length ? { props } : {}),
    ...(costes.length ? { costes } : {}),
    ...(o.aviso ? { aviso: o.aviso } : {}),
    ...(o.ayuda ? { ayuda: o.ayuda } : {}),
  };
}
