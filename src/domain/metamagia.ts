// P3, tercera tanda: la metamagia del hechicero al lanzar (docs/hoja-de-ruta/ANALISIS-AUTOMATIZACIONES.md). Las
// opciones que conoce salen como chips discretos en el diálogo de lanzar, solo las que valen para ese conjuro y con los
// puntos que le quedan; al lanzar, se gastan los puntos y el conjuro cambia solo:
//   · Intensificado: el primer objetivo tira su salvación con desventaja.
//   · Cuidadoso: los de la party que pilla superan la salvación solos (en 2024, además, sin daño si era mitad).
//   · Potenciado: al tirar el daño se repiten los dados más bajos (hasta el mod. de CAR), los que salen por debajo de la media.
//   · Gemelo: un objetivo más. Acelerado: gasta la acción adicional en vez de la acción.
//   · Transmutado: el daño elemental pasa al tipo elegido. Extendido: dura el doble.
//   · Distante y Sutil: solo cambian lo que la mesa ve (alcance doble, sin componentes): quedan anotados en la tarjeta.
// El Hechizo buscador (repetir un ataque de conjuro fallado) es un atajo de la tirada (atajosTirada.ts).

import { conPuntos, HECHICERO, nivelClase, PUNTOS_HECHICERIA, type UsoAtajo } from './atajosTirada';
import { normalizar } from './actor';
import { costeMetamagia, esMetamagia } from './disparosArcanos';
import { edicionPj } from './ediciones';
import { conjurosDelTurno, enTurnoDeCombate, motivoConjuroEnTurno } from './economia';
import { tipoAccion } from './habilidades';
import { hoja } from './hoja';
import { maximoObjetivos, objetivosDe } from './lanzamiento';
import type { Duracion, Estado, HabilidadPj, Personaje } from './tipos';
import { nivelTotal } from './reglas';

export type IdMetamagia =
  | 'cuidadoso' | 'distante' | 'potenciado' | 'extendido' | 'intensificado' | 'acelerado' | 'buscador' | 'sutil' | 'transmutado' | 'gemelo';

const POR_NOMBRE: Record<string, IdMetamagia> = {
  careful: 'cuidadoso', distant: 'distante', empowered: 'potenciado', extended: 'extendido', heightened: 'intensificado',
  quickened: 'acelerado', seeking: 'buscador', subtle: 'sutil', transmuted: 'transmutado', twinned: 'gemelo',
};
export const NOMBRE_METAMAGIA: Record<IdMetamagia, string> = {
  cuidadoso: 'Cuidadoso', distante: 'Distante', potenciado: 'Potenciado', extendido: 'Extendido', intensificado: 'Intensificado',
  acelerado: 'Acelerado', buscador: 'Buscador', sutil: 'Sutil', transmutado: 'Transmutado', gemelo: 'Gemelo',
};
/** Los tipos que el Hechizo transmutado puede cambiar entre sí. */
export const TIPOS_TRANSMUTABLES = ['ácido', 'frío', 'fuego', 'relámpago', 'veneno', 'trueno'];

export const idMetamagia = (h: Pick<HabilidadPj, 'nombre'>): IdMetamagia | null =>
  esMetamagia(h) ? POR_NOMBRE[normalizar(h.nombre).split(' ')[0]] ?? null : null;

export interface OpcionMetamagia {
  id: IdMetamagia;
  nombre: string;
  coste: number;
  titulo: string;
}

/** [5e] Lo que cuesta sin el texto del compendio (o si depende del conjuro: el Gemelo de 2014, su nivel). */
export function costeDe(id: IdMetamagia, h: Pick<HabilidadPj, 'descripcion'>, nivelConjuro: number, ed: '2014' | '2024'): number {
  if (id === 'gemelo' && ed === '2014') return Math.max(1, nivelConjuro);
  const leido = costeMetamagia(h.descripcion ?? '');
  if (leido != null) return leido;
  if (id === 'intensificado') return ed === '2024' ? 2 : 3;
  if (id === 'acelerado') return 2;
  if (id === 'buscador') return ed === '2024' ? 1 : 2;
  return 1;
}

/** Los puntos de hechicería, si le quedan `n`: cuántos y el gasto (sobre su nivel de hechicero). */
export function puntosHechiceria(p: Personaje, n = 0) {
  const max = nivelClase(p, HECHICERO);
  return max ? conPuntos(p, PUNTOS_HECHICERIA, max, n) : null;
}

const tiradas = (h: HabilidadPj) => h.tiradas ?? [];
const transmutable = (t?: string) => !!t && TIPOS_TRANSMUTABLES.some((x) => normalizar(t).includes(normalizar(x)));

/**
 * ¿Vale el Hechizo gemelo con ese espacio? [2024] «a spell … that can be cast with a higher-level spell slot to target an
 * additional creature» (sube su nivel efectivo en 1: hasta el 9). [2014] «must be incapable of targeting more than one creature at
 * the spell's current level»: Hold Person a nivel 3 ya no, ni Eldritch Blast con más de un haz.
 */
export function gemeloVale(h: HabilidadPj, nivelEspacio: number, ed: '2014' | '2024', nivelPj: number): boolean {
  const o = objetivosDe(h), c = h.conjuro;
  if (!c || o.tipo === 'yo' || o.tipo === 'punto') return false;
  if (ed === '2024') return c.nivel > 0 && nivelEspacio < 9 && ((o.escala?.suma ?? 0) > 0);
  return maximoObjetivos(h, Math.max(nivelEspacio, c.nivel), nivelPj) === 1;
}

/** Las opciones de metamagia que conoce y valen para lanzar ese conjuro (sin mirar si le llegan los puntos). */
export function metamagiasPara(e: Estado, p: Personaje, hechizo: HabilidadPj, nivelConjuro: number): OpcionMetamagia[] {
  if (!puntosHechiceria(p) || hechizo.conjuro?.equipo) return [];
  const ed = edicionPj(e, p);
  const c = hechizo.conjuro;
  const car = Math.max(1, hoja(e, p).mod.car);
  const salv = !!hechizo.salvacion;
  const dur = c?.efecto?.duracion ?? c?.duracion;
  const vale: Record<IdMetamagia, boolean> = {
    cuidadoso: salv,
    distante: true,
    potenciado: tiradas(hechizo).some((t) => t.tipo === 'dano'),
    extendido: dur?.tipo === 'tiempo',
    intensificado: salv,
    // «a casting time of 1 action»: también los de nivel («Acción · Nivel 2»)
    acelerado: tipoAccion(hechizo.coste) === 'accion' && !motivoConjuroEnTurno(conjurosDelTurno(e, p.id), { nivel: c?.nivel ? nivelConjuro : 0, adicional: true, acelerado: true }, ed),
    buscador: false,
    sutil: true,
    transmutado: tiradas(hechizo).some((t) => t.tipo === 'dano' && transmutable(t.etiqueta)),
    gemelo: gemeloVale(hechizo, nivelConjuro, ed, nivelTotal(p)),
  };
  const titulo: Record<IdMetamagia, string> = {
    cuidadoso: `Hasta ${car} de la party superan la salvación solos${ed === '2024' ? ' (y sin daño si era mitad)' : ''}`,
    distante: 'Alcance doble (de toque, 30 pies)',
    potenciado: `Al tirar el daño, repite ${car === 1 ? 'un dado bajo' : `hasta ${car} dados bajos`}`,
    extendido: 'Dura el doble',
    intensificado: 'El primer objetivo tira la salvación con desventaja',
    acelerado: 'Se lanza con la acción adicional',
    buscador: '',
    sutil: 'Sin componentes verbales ni somáticos',
    transmutado: 'Cambia el tipo de daño elemental',
    gemelo: 'Un objetivo más',
  };
  return (p.habilidades ?? []).flatMap((h) => {
    const id = idMetamagia(h);
    if (!id || !vale[id]) return [];
    return [{ id, nombre: NOMBRE_METAMAGIA[id], coste: costeDe(id, h, nivelConjuro, ed), titulo: titulo[id] }];
  });
}

const innataActiva = (e: Estado, p: Personaje) => edicionPj(e, p) === '2024' && !!p.efectos?.some((x) => x.nombre === 'Hechicería innata');
const conRasgo = (p: Personaje, nombre: string) => !!p.habilidades?.some((h) => !h.conjuro && normalizar(h.nombre) === nombre);
/** [2024] Sorcery Incarnate: con Hechicería innata activa, hasta dos opciones en cada conjuro (además de Potenciado, que ya se suma). */
export const cuantasMetamagias = (e: Estado, p: Personaje) => (innataActiva(e, p) && conRasgo(p, 'sorcery incarnate') ? 2 : 1);
/** [2024] Arcane Apotheosis: con Hechicería innata activa, una opción en cada uno de sus turnos no cuesta puntos. */
export const metamagiaGratis = (e: Estado, p: Personaje) =>
  innataActiva(e, p) && conRasgo(p, 'arcane apotheosis') && enTurnoDeCombate(e, p.id) && e.encuentro?.turno === p.id && !p.economia?.metaGratis;
/** Lo que cuestan esas opciones juntas: la gratis es la más cara. */
export const costeMetamagias = (costes: readonly number[], gratis: boolean) => costes.reduce((s, x) => s + x, 0) - (gratis ? Math.max(0, ...costes) : 0);

/** Lo que la metamagia elegida hace al lanzamiento. */
export interface EfectoMetamagia {
  hechizo: HabilidadPj;
  intensificado: boolean;
  /** Cuántos de la party superan solos (0: ninguno). */
  cuidados: number;
  /** En 2024, los cuidados no reciben daño si superar era la mitad. */
  cuidadoSinDano: boolean;
  potenciado: number;
  gemelo: boolean;
  acelerado: boolean;
  notas: string[];
  uso?: UsoAtajo;
  /** Una de sus opciones no ha costado puntos: ya no hay otra gratis este turno. */
  gratis?: true;
}

const SIN: Omit<EfectoMetamagia, 'hechizo'> = { intensificado: false, cuidados: 0, cuidadoSinDano: false, potenciado: 0, gemelo: false, acelerado: false, notas: [] };

const doble = (d: Duracion | undefined): Duracion | undefined =>
  d?.tipo === 'tiempo' ? { tipo: 'tiempo', segundos: Math.min(d.segundos * 2, 24 * 3600) } : d;

/**
 * La metamagia de una elección: el conjuro ya cambiado (tipo de daño, duración) y lo que toca hacer al lanzarlo. Falla
 * si no la conoce, no vale aquí o no le llegan los puntos. [5e] Una por conjuro, salvo Potenciado, que se suma.
 */
export function aplicarMetamagia(e: Estado, p: Personaje, hechizo: HabilidadPj, nivel: number, ids: IdMetamagia[] = [], transmutarA?: string):
  { ok: true; r: EfectoMetamagia } | { ok: false; motivo: string } {
  if (!ids.length) return { ok: true, r: { hechizo, ...SIN } };
  const opciones = metamagiasPara(e, p, hechizo, hechizo.conjuro?.nivel ? nivel : 0);
  const unicas = [...new Set(ids)];
  const elegidas = unicas.map((id) => opciones.find((o) => o.id === id));
  if (elegidas.some((o) => !o)) return { ok: false, motivo: 'Esa metamagia no vale para este conjuro' };
  const caben = cuantasMetamagias(e, p);
  if (unicas.filter((id) => id !== 'potenciado').length > caben) return { ok: false, motivo: `Solo ${caben === 1 ? 'una metamagia' : 'dos metamagias'} por conjuro (Potenciado se puede sumar)` };
  const gratis = metamagiaGratis(e, p);
  const total = costeMetamagias(elegidas.map((o) => o!.coste), gratis);
  const puntos = puntosHechiceria(p, total);
  if (!puntos) return { ok: false, motivo: `No te quedan ${total} puntos de hechicería` };
  const car = Math.max(1, hoja(e, p).mod.car);
  const ed = edicionPj(e, p);
  let h = hechizo;
  const tiene = (id: IdMetamagia) => unicas.includes(id);
  if (tiene('transmutado')) {
    const a = TIPOS_TRANSMUTABLES.find((x) => normalizar(x) === normalizar(transmutarA ?? ''));
    if (!a) return { ok: false, motivo: 'Elige a qué tipo de daño lo cambias' };
    h = { ...h, tiradas: tiradas(h).map((t) => (t.tipo === 'dano' && transmutable(t.etiqueta) ? { ...t, etiqueta: a } : t)) };
  }
  if (tiene('extendido') && h.conjuro) {
    const c = h.conjuro;
    h = { ...h, conjuro: { ...c, ...(c.duracion ? { duracion: doble(c.duracion) } : {}), ...(c.efecto ? { efecto: { ...c.efecto, duracion: doble(c.efecto.duracion)! } } : {}) } };
  }
  const notas = [`Metamagia: ${elegidas.map((o) => o!.nombre).join(' y ')} (${total} ${total === 1 ? 'punto' : 'puntos'} de hechicería${gratis ? ', una gratis por Arcane Apotheosis' : ''})`];
  if (tiene('distante')) notas.push('Distante: alcance doble');
  if (tiene('sutil')) notas.push('Sutil: sin componentes verbales ni somáticos');
  if (tiene('extendido')) notas.push('Extendido: dura el doble');
  if (tiene('transmutado')) notas.push(`Transmutado: el daño pasa a ${transmutarA}`);
  if (tiene('acelerado')) notas.push('Acelerado: con la acción adicional');
  if (tiene('intensificado')) notas.push('Intensificado: el primer objetivo tira con desventaja');
  return {
    ok: true,
    r: {
      hechizo: h, intensificado: tiene('intensificado'), cuidados: tiene('cuidadoso') ? car : 0, cuidadoSinDano: tiene('cuidadoso') && ed === '2024',
      potenciado: tiene('potenciado') ? car : 0, gemelo: tiene('gemelo'), acelerado: tiene('acelerado'), notas,
      uso: { personajeId: p.id, gastos: total ? [puntos.gasto] : [] }, ...(gratis ? { gratis: true as const } : {}),
    },
  };
}

/**
 * Potenciado: repite los dados de daño más bajos (hasta `n`, solo los que salieron por debajo de la media) y se queda
 * los nuevos. Devuelve las tiradas cambiadas y la nota («Potenciado: 1, 2 → 6, 5»). Puro salvo `generar`.
 */
export function potenciar<T extends { dados: { tipo: string; valor: number }[] }>(ts: T[], n: number, generar: (caras: number) => number): { tiradas: T[]; nota?: string } {
  if (n <= 0) return { tiradas: ts };
  const bajos = ts.flatMap((t, i) => t.dados.map((d, j) => ({ i, j, caras: Number(d.tipo.slice(1)), valor: d.valor })))
    .filter((x) => x.caras > 1 && x.caras !== 20 && x.valor < (x.caras + 1) / 2)
    .sort((a, b) => a.valor / a.caras - b.valor / b.caras)
    .slice(0, n);
  if (!bajos.length) return { tiradas: ts };
  const nuevos = bajos.map((x) => ({ ...x, nuevo: generar(x.caras) }));
  const tiradas = ts.map((t, i) => ({
    ...t, dados: t.dados.map((d, j) => { const x = nuevos.find((y) => y.i === i && y.j === j); return x ? { ...d, valor: x.nuevo } : d; }),
  }));
  return { tiradas, nota: `Potenciado: ${nuevos.map((x) => x.valor).join(', ')} → ${nuevos.map((x) => x.nuevo).join(', ')}` };
}
