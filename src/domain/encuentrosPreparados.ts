// Los encuentros preparados del Máster: qué criaturas salen, dónde y escondidas o no, montado antes de la sesión para
// sacarlo al mapa de una vez. Se hacen a mano (criaturas del bestiario y cuántas) o guardando lo que ya hay puesto en
// una escena, con su sitio.
//
// Cada uno es una fila de e_escenas con `encuentro`: es del Máster y nunca está a la vista, así que el servidor no se la
// manda a los jugadores (nivelFila en acceso.ts) y no hace falta otra tabla. `escenasDe` los aparta: para el resto de
// la app no son escenas. Las acciones (guardar-preparado, borrar-preparado), en accionesMesa.ts; sacarlo al mapa es un
// `poner-fichas` normal. La dificultad, con dificultad.ts. Puro.

import { pxPorDesafio } from './bestiario';
import { calcularEncuentro, type ResultadoEncuentro } from './dificultad';
import type { Edicion } from './ediciones';
import { INSTANCIAS_MAX, prepararInstancias } from './encuentro';
import { NOMBRE_ESCENA_MAX, type Escena } from './escenas';
import { aMedia, casillasDe, colocarCerca, fichasDeEscena, motivoAltura, motivoPosicion, motivoTam, type Ficha, type NuevaFicha } from './fichas';
import { nivelTotal } from './reglas';
import type { Criatura, Estado, Instancia } from './tipos';

/** Una criatura del encuentro (una por ficha: tres lobos son tres). */
export interface CriaturaPreparada {
  /** La del bestiario de la campaña. */
  criaturaId: string;
  /** Su casilla en la escena del encuentro; sin ella, sale junto a las demás. */
  x?: number;
  y?: number;
  /** Entra escondida: solo la ve el Máster. */
  oculta?: true;
  /** El nombre que le ha puesto el Máster («Grishnak»); sin él, el de siempre («Goblin 2»). */
  nombre?: string;
  altura?: number;
  tam?: Ficha['tam'];
  giro?: number;
}

export interface DatosEncuentro {
  criaturas: CriaturaPreparada[];
  /** La escena de la que salen los sitios. */
  escenaId?: string;
  /** Los personajes que no van a estar: no cuentan para la dificultad. */
  faltan?: string[];
  notas?: string;
}

export type EscenaEncuentro = Escena & { encuentro: DatosEncuentro };

/** Criaturas en un encuentro: las que aguanta la campaña a la vez (encuentro.ts). */
export const PREPARADAS_MAX = INSTANCIAS_MAX * 3;
export const NOTAS_MAX = 2000;

export const preparadosDe = (e: Estado): EscenaEncuentro[] => (e.escenas ?? []).filter((x): x is EscenaEncuentro => !!x.encuentro);
export const preparado = (e: Estado, id: string) => preparadosDe(e).find((x) => x.id === id);

/** Por qué no se puede guardar así (null si se puede). */
export function motivoPreparado(nombre: string, d: DatosEncuentro): string | null {
  if (!nombre.trim()) return 'Ponle un nombre al encuentro';
  if (nombre.trim().length > NOMBRE_ESCENA_MAX) return `El nombre, como mucho de ${NOMBRE_ESCENA_MAX} letras`;
  if (d.criaturas.length > PREPARADAS_MAX) return `Como mucho ${PREPARADAS_MAX} criaturas en un encuentro`;
  if ((d.notas ?? '').length > NOTAS_MAX) return `Las notas, como mucho de ${NOTAS_MAX} letras`;
  for (const c of d.criaturas) {
    if (!c.criaturaId) return 'Falta decir qué criatura es';
    if ((c.x === undefined) !== (c.y === undefined)) return 'A esa posición le falta un lado';
    const m = (c.x !== undefined ? motivoPosicion(c.x, c.y!) : null) ?? motivoAltura(c.altura) ?? motivoTam(c.tam);
    if (m) return m;
  }
  return null;
}

const deBestiario = (e: Estado, id: string | undefined): Criatura | undefined => (e.bestiario ?? []).find((c) => c.id === id);

/**
 * Las criaturas que hay puestas en una escena (todas, o solo esas fichas), para guardarlas como encuentro. Fuera las
 * derrotadas, las que ha traído un conjuro y las que ya no tienen ficha en el bestiario.
 */
export function criaturasDelMapa(e: Estado, escenaId: string | undefined, fichaIds?: readonly string[]): CriaturaPreparada[] {
  const r: CriaturaPreparada[] = [];
  for (const f of fichasDeEscena(e, escenaId)) {
    if (fichaIds && !fichaIds.includes(f.id)) continue;
    const i = (e.instancias ?? []).find((x) => x.id === f.actorId);
    const c = deBestiario(e, i?.criaturaId);
    if (!i || !c || i.pvActual <= 0 || i.invocada) continue;
    // «Criatura desconocida N» no es un nombre propio: al sacarla de nuevo saldrá escondida otra vez
    const suyo = !i.desconocida && i.nombre !== c.nombre && i.nombre !== `${c.nombre} ${i.numero}`;
    r.push({
      criaturaId: c.id, x: f.x, y: f.y,
      ...(f.oculta || i.oculta ? { oculta: true as const } : {}), ...(suyo ? { nombre: i.nombre } : {}),
      ...(f.altura ? { altura: f.altura } : {}), ...(f.tam ? { tam: f.tam } : {}), ...(f.giro ? { giro: f.giro } : {}),
    });
  }
  return r.slice(0, PREPARADAS_MAX);
}

export interface GrupoPreparado { criaturaId: string; criatura?: Criatura; cuantas: number; ocultas: number; conSitio: number }

/** Por criatura, en el orden en que se metieron. Sin `criatura`: ya no está en el bestiario. */
export function gruposDe(e: Estado, d: DatosEncuentro): GrupoPreparado[] {
  const m = new Map<string, GrupoPreparado>();
  for (const c of d.criaturas) {
    const g = m.get(c.criaturaId) ?? { criaturaId: c.criaturaId, criatura: deBestiario(e, c.criaturaId), cuantas: 0, ocultas: 0, conSitio: 0 };
    g.cuantas++;
    if (c.oculta) g.ocultas++;
    if (c.x !== undefined) g.conSitio++;
    m.set(c.criaturaId, g);
  }
  return [...m.values()];
}

/** Deja `cuantas` de esa criatura: las que sobran se van por el final; las nuevas entran como las demás, sin sitio. */
export function conCuantas(d: DatosEncuentro, criaturaId: string, cuantas: number): DatosEncuentro {
  const suyas = d.criaturas.filter((c) => c.criaturaId === criaturaId);
  const n = Math.max(0, Math.min(PREPARADAS_MAX - (d.criaturas.length - suyas.length), Math.floor(cuantas)));
  if (n >= suyas.length) {
    const oculta = suyas.length > 0 && suyas.every((c) => c.oculta);
    const nuevas = Array.from({ length: n - suyas.length }, (): CriaturaPreparada => ({ criaturaId, ...(oculta ? { oculta: true as const } : {}) }));
    return { ...d, criaturas: [...d.criaturas, ...nuevas] };
  }
  const quedan = new Set(suyas.slice(0, n));
  return { ...d, criaturas: d.criaturas.filter((c) => c.criaturaId !== criaturaId || quedan.has(c)) };
}

/** Todas las de esa criatura, escondidas o a la vista. */
export const conEscondidas = (d: DatosEncuentro, criaturaId: string, oculta: boolean): DatosEncuentro => ({
  ...d, criaturas: d.criaturas.map((c) => { if (c.criaturaId !== criaturaId) return c; const { oculta: _o, ...r } = c; return oculta ? { ...r, oculta: true as const } : r; }),
});

/**
 * Cómo de difícil es para los personajes que van a estar. Las criaturas amigas («no agresiva») no cuentan: pelean del
 * lado de la party. Null si no hay ningún personaje con quien medirlo.
 */
export function dificultadPreparado(e: Estado, d: DatosEncuentro, edicion: Edicion): ResultadoEncuentro | null {
  const van = e.personajes.filter((p) => !d.faltan?.includes(p.id));
  if (!van.length) return null;
  const enemigas = d.criaturas.map((c) => deBestiario(e, c.criaturaId)).filter((c): c is Criatura => !!c && c.actitud !== 'no agresiva');
  return calcularEncuentro(van.map((p) => nivelTotal(p)), enemigas.map((c) => pxPorDesafio(c.desafio) ?? c.px), edicion);
}

export interface SalidaPreparada {
  instancias: Instancia[];
  fichas: NuevaFicha[];
  /** Las que ya no están en el bestiario y no salen. */
  faltan: number;
}

/**
 * Las criaturas y las fichas que salen al mapa, numeradas tras las que ya haya. En su escena, cada una en su sitio; en
 * otra, con la misma formación alrededor de `centro`, y las que no tienen sitio, juntas en él. Nunca encima de otra
 * ficha (`ocupadas`); `meter` las deja dentro del lienzo.
 */
export function sacarPreparado(e: Estado, d: DatosEncuentro, o: {
  escenaId: string; centro: { x: number; y: number }; idBase: string; ahora: number;
  meter: (x: number, y: number, tam: { ancho: number; alto: number }) => { x: number; y: number };
}): ({ ok: true } & SalidaPreparada) | { ok: false; motivo: string } {
  const vivas = d.criaturas.filter((c) => deBestiario(e, c.criaturaId));
  const faltan = d.criaturas.length - vivas.length;
  if (!vivas.length) return { ok: false, motivo: faltan ? 'Sus criaturas ya no están en el bestiario' : 'Aún no tiene criaturas' };
  if ((e.instancias?.length ?? 0) + vivas.length > PREPARADAS_MAX) return { ok: false, motivo: `La campaña aguanta ${PREPARADAS_MAX} criaturas a la vez: retira alguna antes` };
  const enSuSitio = !!d.escenaId && d.escenaId === o.escenaId;
  const con = vivas.filter((c) => c.x !== undefined);
  const medio = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
  // En otra escena, la formación se mueve entera, en casillas justas
  const dx = enSuSitio || !con.length ? 0 : Math.round(o.centro.x - medio(con.map((c) => c.x!)));
  const dy = enSuSitio || !con.length ? 0 : Math.round(o.centro.y - medio(con.map((c) => c.y!)));
  // Las que no tienen sitio van con las que sí
  const junto = enSuSitio && con.length ? { x: medio(con.map((c) => c.x!)), y: medio(con.map((c) => c.y!)) } : o.centro;

  let x = e;
  const instancias: Instancia[] = [];
  for (const [k, c] of vivas.entries()) {
    // Salen con el nombre escondido, como las que el Máster pone a mano (encuentro.ts), salvo la que se guardó con uno propio
    const p = prepararInstancias(x, c.criaturaId, 1, { idBase: `${o.idBase}:${k}`, ahora: o.ahora, oculta: !!c.oculta, desconocida: !c.nombre });
    if (!p.ok) return p;
    const i = c.nombre ? { ...p.instancias[0], nombre: c.nombre } : p.instancias[0];
    instancias.push(i);
    x = { ...x, instancias: [...(x.instancias ?? []), i] };
  }
  const ocupadas = fichasDeEscena(e, o.escenaId).map((f) => ({ x: f.x, y: f.y, ...casillasDe(e, f) }));
  const fichas: NuevaFicha[] = new Array(vivas.length);
  // Primero las que tienen sitio, para que las sueltas no se lo quiten
  for (const k of [...vivas.keys()].sort((a, b) => Number(vivas[a].x === undefined) - Number(vivas[b].x === undefined))) {
    const c = vivas[k];
    const tam = casillasDe(x, { actorId: instancias[k].id, tam: c.tam });
    const paso = tam.ancho < 1 || tam.alto < 1 ? 0.5 : 1;
    const quiere = c.x !== undefined
      ? { x: c.x + dx, y: c.y! + dy }
      : { x: Math.round((junto.x - tam.ancho / 2) / paso) * paso, y: Math.round((junto.y - tam.alto / 2) / paso) * paso };
    const libre = colocarCerca(ocupadas, quiere.x, quiere.y, tam);
    const sitio = o.meter(libre.x, libre.y, tam);
    ocupadas.push({ ...sitio, ...tam });
    fichas[k] = {
      fichaId: `${o.idBase}:f${k}`, actorId: instancias[k].id, x: aMedia(sitio.x), y: aMedia(sitio.y),
      ...(c.altura ? { altura: c.altura } : {}), ...(c.tam ? { tam: c.tam } : {}), ...(c.giro ? { giro: c.giro } : {}),
    };
  }
  return { ok: true, instancias, fichas, faltan };
}

/** El id de lo que sale de un encuentro empieza así: con él se cuentan las que siguen en el mapa. */
export const idBaseDe = (preparadoId: string, unico: string) => `enc-${preparadoId}-${unico}`;
export const enElMapa = (e: Estado, preparadoId: string, escenaId: string | undefined): number =>
  fichasDeEscena(e, escenaId).filter((f) => f.actorId.startsWith(`enc-${preparadoId}-`)).length;
