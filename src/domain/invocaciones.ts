// Las criaturas que trae un conjuro (Summon Beast, Conjure Animals, Find Familiar, Animate Dead…). Quien lo lanza elige qué
// aparece, de las fichas del compendio (src/data/criaturas), y la ficha viaja en su efecto (EfectoTemporal.invoca):
//   · quien lanza tiene en su barra los ataques de la criatura, mientras dure el conjuro;
//   · la ventana del Máster (vigiaMesa.ts) la pone sola en el mapa junto a él, aliada y con su turno justo después (o con su propia iniciativa, si el conjuro lo dice), y la quita
//     cuando se acaba el conjuro o se queda a 0 PV. Solo el Máster puede meter criaturas (acciones.ts y el servidor), así
//     que quien juega no necesita ningún permiso nuevo; lo que mueve su criatura es un pedido que esa ventana cumple.
// Cuántas y de qué desafío, según el espacio, está leído en src/data/compendio/hechizos.json (2014: PHB, XGE, TCE, FTD; 2024: XPHB).

import { vecesEnMultiataque } from './multiataque';
import { actorDe } from './actor';
import { valorDesafio } from './bestiario';
import { fichaInvocada, type DatosLanzamiento, type EntradaCriatura, type FichaCompendio } from './compendioCriaturas';
import type { Edicion } from './ediciones';
import { prepararInstancias } from './encuentro';
import { casillasDe, colocarCerca, fichaDeActor, fichasDe, fichasDeEscena, type Ficha } from './fichas';
import { piesEntre } from './apuntar';
import { ponerIniciativa, prepararIniciativa, quitarDeIniciativa } from './iniciativa';
import { azarFijo } from './cofres';
import { primerNombre } from './reglas';
import { norm } from './texto';
import type { Criatura, Duracion, EfectoTemporal, Estado, HabilidadCriatura, HabilidadPj, Instancia, InvocaDe, OrdenCompanero, PuestoIniciativa, TiradaHab } from './tipos';

// ── Qué puede traer cada conjuro ─────────────────────────────────────

export interface OpcionInvocacion {
  /** Lo que se lee al elegirla: «2 de desafío 1 o menos». */
  nombre: string;
  cuantas: number;
  vale: (e: EntradaCriatura) => boolean;
  /** Al perder el conjuro no desaparece: se vuelve contra ellos (Conjurar elemental 2014). */
  hostil?: true;
  /** Ataca a todos desde que llega: la lleva el Máster. */
  enemiga?: true;
  /** Tira su propia iniciativa (las de un grupo, una vez para todas). */
  iniciativaPropia?: true;
}

const cr = (e: EntradaCriatura) => valorDesafio(e.ficha.desafio);
const tipo = (e: EntradaCriatura, ...t: string[]) => t.some((x) => norm(e.ficha.tipo ?? '').startsWith(norm(x)));
const etiqueta = (e: EntradaCriatura, t: string) => !!e.etiquetas?.includes(t);
const llamada = (e: EntradaCriatura, ...n: string[]) => n.some((x) => norm(e.ficha.nombre) === norm(x));
const TEXTO_CR: Record<string, string> = { '0.125': '1/8', '0.25': '1/4', '0.5': '1/2' };

type Regla = (nivel: number) => OpcionInvocacion[];

/** Una de desafío 2, dos de 1, cuatro de 1/2 u ocho de 1/4, por lo que multiplica el espacio (Conjurar animales 2014). */
const grupos = (clase: string, veces: (n: number) => number): Regla => (n) => [[2, 1], [1, 2], [0.5, 4], [0.25, 8]].map(([d, cuantas]) => {
  const total = cuantas * veces(n);
  return { nombre: `${total} de desafío ${TEXTO_CR[d] ?? d}${d === 2 || d === 1 ? ' o menos' : ''}`, cuantas: total, vale: (e) => tipo(e, clase) && !etiqueta(e, 'enjambre') && cr(e) >= 0 && cr(e) <= d };
});
const hasta = (clase: string[], base: number, nivelBase: number, mas: Partial<OpcionInvocacion> = {}, conEtiqueta?: string): Regla => (n) => {
  const d = base + Math.max(0, n - nivelBase);
  return [{ nombre: `Una de desafío ${d} o menos`, cuantas: 1, vale: (e) => (conEtiqueta ? etiqueta(e, conEtiqueta) : tipo(e, ...clase)) && cr(e) >= 0 && cr(e) <= d, ...mas }];
};
const deNombre = (nombre: string, cuantas: number, ...nombres: string[]): OpcionInvocacion => ({ nombre, cuantas, vale: (e) => llamada(e, ...nombres) });
const HOSTIL = { hostil: true } as const;
/**
 * [5e] Las que tiran su propia iniciativa: «Roll initiative for the summoned creatures as a group, which has its own turns»
 * (los Conjure de 2014, Infernal Calling, Summon Greater/Lesser Demon[s]) y «rolls its own initiative» (Find Familiar,
 * 2014 y 2024). Las de Tasha y 2024 comparten la tuya («shares your initiative count»).
 */
const propia = (r: Regla): Regla => (n) => r(n).map((o) => ({ ...o, iniciativaPropia: true as const }));

const FAMILIAR: Regla = () => [{ nombre: 'Tu familiar', cuantas: 1, vale: (e) => etiqueta(e, 'Find Familiar') && cr(e) === 0 && tipo(e, 'bestia') }];
// [5e] Animate Dead y Create Undead: «The creature is under your control for 24 hours, after which it stops obeying any
// command you've given it» (2014 y 2024). Pasadas, se queda y deja de ser vuestra (hostil)
const muertos: Regla = (n) => { const k = 1 + 2 * Math.max(0, n - 3); return [{ ...deNombre(k === 1 ? 'Un muerto viviente' : `Hasta ${k}`, k, 'Skeleton', 'Zombie'), ...HOSTIL }]; };
const noMuertos: Regla = (n) => [
  deNombre(`${Math.max(3, n - 3)} necrófagos`, Math.max(3, n - 3), 'Ghoul'),
  ...(n >= 8 ? [deNombre(`${n - 6} ghasts o wights`, n - 6, 'Ghast', 'Wight')] : []), ...(n >= 9 ? [deNombre('2 momias', 2, 'Mummy')] : []),
].map((o) => ({ ...o, ...HOSTIL }));
/** Cuánto dura el control de lo que trae un conjuro instantáneo (Animate Dead, Create Undead: 24 horas); null si hasta quitarlo. */
export const controlInstantaneo = (nombre: string): Duracion | null =>
  (['animate dead', 'create undead'].includes(norm(nombre)) ? { tipo: 'tiempo', segundos: 24 * 3600 } : null);

const TABLA: Record<string, Regla | { 2014?: Regla; 2024?: Regla }> = {
  'animate dead': muertos,
  'create undead': noMuertos,
  'conjure animals': { 2014: propia(grupos('Bestia', (n) => (n >= 9 ? 4 : n >= 7 ? 3 : n >= 5 ? 2 : 1))) },
  'conjure celestial': { 2014: propia((n) => hasta(['Celestial'], n >= 9 ? 5 : 4, 9)(7)) },
  'conjure elemental': { 2014: propia(hasta(['Elemental'], 5, 5, HOSTIL)) },
  'conjure fey': { 2014: propia(hasta(['Feérico', 'Bestia'], 6, 6, HOSTIL)) },
  'conjure minor elementals': { 2014: propia(grupos('Elemental', (n) => (n >= 8 ? 3 : n >= 6 ? 2 : 1))) },
  'conjure woodland beings': { 2014: propia(grupos('Feérico', (n) => (n >= 8 ? 3 : n >= 6 ? 2 : 1))) },
  'danse macabre': (n) => { const k = 5 + 2 * Math.max(0, n - 5); return [deNombre(`Hasta ${k}`, k, 'Skeleton', 'Zombie')]; },
  'find familiar': propia(FAMILIAR),
  'find greater steed': () => [{ nombre: 'Tu montura', cuantas: 1, vale: (e) => etiqueta(e, 'Find Greater Steed') }],
  'find steed': { 2014: () => [{ nombre: 'Tu montura', cuantas: 1, vale: (e) => etiqueta(e, 'Find Steed (2014)') }] },
  'giant insect': { 2014: () => [deNombre('10 ciempiés', 10, 'Giant Centipede'), deNombre('3 arañas', 3, 'Giant Spider'), deNombre('5 avispas', 5, 'Giant Wasp'), deNombre('1 escorpión', 1, 'Giant Scorpion')] },
  'infernal calling': propia(hasta(['Infernal'], 6, 5, HOSTIL, 'Infernal Calling')),
  'phantom steed': () => [deNombre('Tu corcel', 1, 'Riding Horse')],
  'summon greater demon': propia(hasta(['Infernal'], 5, 4, HOSTIL, 'Summon Greater Demon')),
  'summon lesser demons': (n) => {
    const v = n >= 8 ? 3 : n >= 6 ? 2 : 1;
    return ([['1 o 2 en el d6', 2, 1], ['3 o 4 en el d6', 4, 0.5], ['5 o 6 en el d6', 8, 0.25]] as const).map(([d6, k, d]) => ({
      nombre: `${d6}: ${k * v} de desafío ${TEXTO_CR[d] ?? d}`, cuantas: k * v, hostil: true, enemiga: true, iniciativaPropia: true, vale: (e) => etiqueta(e, 'Summon Lesser Demon') && cr(e) >= 0 && cr(e) <= d,
    }));
  },
};

/** Los objetos animados de 2014, de la tabla del conjuro: tamaño, PV, CA, ataque, daño, Fuerza, Destreza y cuántos caben entre diez. */
const OBJETOS: [string, string, number, number, number, number, number, number, number, number, number][] = [
  ['Tiny', 'Diminuto', 20, 18, 8, 1, 4, 4, 4, 18, 10], ['Small', 'Pequeño', 25, 16, 6, 1, 8, 2, 6, 14, 10], ['Medium', 'Mediano', 40, 13, 5, 2, 6, 1, 10, 12, 5],
  ['Large', 'Grande', 50, 10, 6, 2, 10, 2, 14, 10, 2], ['Huge', 'Enorme', 80, 10, 8, 2, 12, 4, 18, 6, 1],
];
/** Las fichas que no están en ningún libro de criaturas: las dice el propio conjuro. */
export const FICHAS_DE_CONJURO: EntradaCriatura[] = OBJETOS.map(([en, tamano, pv, ca, ataque, n, caras, bono, fue, des]) => ({
  clave: `animated object ${en.toLowerCase()}|phb`, fuente: 'PHB', libro: 'Player’s Handbook (2014)', edicion: '2014', etiquetas: ['Animate Objects'],
  ficha: {
    nombre: `Animated Object (${en})`, actitud: 'no agresiva', edicion: '2014', tipo: 'Constructo', tamano, ca, pv, velocidad: '30 pies', caracteristicas: { fue, des, con: 10, int: 3, sab: 3, car: 1 }, botin: [],
    sentidos: 'vista ciega 30 pies',
    habilidades: [{
      id: 'golpe', tipo: 'accion', nombre: 'Slam', gasto: 'accion',
      ataque: { tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: false, bono: ataque - Math.floor((fue - 10) / 2) }, alcancePies: 5, objetivos: 1, danos: [{ cantidad: n, caras, tipo: 'contundente', bono }] },
    }],
  } as unknown as FichaCompendio,
}));
const animados: Regla = (n) => OBJETOS.map(([en, tamano, , , , , , , , , k]) => {
  // [2014] Diez objetos, dos más por nivel; uno Mediano cuenta por dos, uno Grande por cuatro y uno Enorme por ocho
  const caben = Math.floor((10 + 2 * Math.max(0, n - 5)) / (10 / k > 5 ? 8 : k === 2 ? 4 : k === 5 ? 2 : 1));
  return { nombre: `${caben} ${caben === 1 ? 'objeto' : 'objetos'}, tamaño ${tamano.toLowerCase()}`, cuantas: caben, vale: (e) => e.clave === `animated object ${en.toLowerCase()}|phb` };
});

/**
 * Lo que puede traer ese conjuro con ese espacio, o null si no trae criaturas. Los que tienen su propia ficha («uses the
 * Bestial Spirit stat block») salen de los datos: `InvocacionCompendio.conjuro`.
 */
export function opcionesInvocacion(nombre: string, ed: Edicion, nivel: number, lista: readonly EntradaCriatura[]): OpcionInvocacion[] | null {
  const k = norm(nombre);
  if (k === 'animate objects' && ed === '2014') return animados(nivel);
  const propias = lista.filter((e) => e.invocacion?.conjuro && norm(e.invocacion.conjuro) === k && e.edicion === ed);
  // [2024] Objetos animados: tantos como tu modificador (Mediano o menor, 1; Grande, 2; Enorme, 3); se ajusta al elegir
  if (propias.length) return [{ nombre: 'Tu criatura', cuantas: 1, vale: (e) => propias.includes(e) }];
  const x = TABLA[k];
  const r = typeof x === 'function' ? x : x?.[ed];
  return r ? r(nivel) : null;
}

/** ¿Trae criaturas? Sin cargar las fichas (para saber si hay que pedir cuál). */
const CON_FICHA = new Set(['animate objects', 'battle familiar', 'find steed', 'giant insect', 'homunculus servant', 'spirit of death', 'summon aberration', 'summon beast', 'summon celestial', 'summon construct',
  'summon dinosaur', 'summon draconic spirit', 'summon dragon', 'summon elemental', 'summon fey', 'summon fiend', 'summon plant', 'summon shadowspawn', 'summon undead']);
export function traeCriaturas(nombre: string, ed: Edicion): boolean {
  const k = norm(nombre), x = TABLA[k];
  return CON_FICHA.has(k) || typeof x === 'function' || !!x?.[ed];
}
export const conjurosQueInvocan = () => [...new Set([...CON_FICHA, ...Object.keys(TABLA)])];

/** La elegida, con sus números para ese lanzamiento: lo que lleva el efecto de quien lo lanza. */
export function invocaDe(e: EntradaCriatura, op: OpcionInvocacion, l: DatosLanzamiento, conjuro: string): InvocaDe {
  const ficha = e.invocacion ? fichaInvocada(e, { ...l, lanzador: undefined }) : structuredClone(e.ficha);
  if (norm(conjuro) === 'phantom steed') { ficha.nombre = 'Phantom Steed'; ficha.velocidad = '100 pies'; }
  return { clave: e.clave, ficha: { ...ficha, nombre: ficha.nombre.replace(/ · nivel \d+$/, ''), actitud: op.enemiga ? 'agresiva' : 'no agresiva' }, cuantas: op.cuantas, ...(op.enemiga ? { enemiga: true as const } : {}), ...(op.hostil ? { hostil: true as const } : {}), ...(op.iniciativaPropia ? { iniciativaPropia: true as const } : {}) };
}

// ── Sus ataques en la barra de quien la trae ─────────────────────────

const signo = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `-${Math.abs(n)}` : '');
/** El daño con la característica que suma: el mordisco del lobo es 2d4 + su DES. */
const dados = (f: FichaCompendio, d: { cantidad?: number; caras?: number; bono?: number; car?: string }) => {
  const n = (d.bono ?? 0) + (d.car && d.car !== 'magia' ? Math.floor(((f.caracteristicas?.[d.car as 'fue'] ?? 10) - 10) / 2) : 0);
  return d.cantidad && d.caras ? `${d.cantidad}d${d.caras}${signo(n)}` : String(Math.max(0, n));
};

/** El bono con el que ataca la criatura: su característica, su competencia y lo que lleve de más. */
function bonoDe(f: FichaCompendio, t: NonNullable<NonNullable<HabilidadCriatura['ataque']>['tirada']>): number {
  const mod = t.car === 'magia' ? 0 : Math.floor(((f.caracteristicas?.[t.car] ?? 10) - 10) / 2);
  const cd = valorDesafio(f.desafio);
  return mod + (t.competente ? f.competencia ?? (cd >= 5 ? 2 + Math.floor((cd - 1) / 4) : 2) : 0) + (t.bono ?? 0);
}

const COSTE_ORDEN: Record<OrdenCompanero['que'], string> = { accion: 'Acción', adicional: 'Acción adicional', ataque: 'Un ataque' };

/** Los ataques y alientos de la criatura como botones de su invocador: no gastan nada suyo, son del turno de la criatura; los de un compañero, lo que cueste mandarle. */
export function botonesInvocada(x: InvocaDe, o: { efectoId: string; conjuro: string; base: number; iconoUrl?: string }): HabilidadPj[] {
  if (x.enemiga) return [];
  const coste = x.orden ? COSTE_ORDEN[x.orden.que] : '';
  const orden = x.orden ? { orden: x.orden } : {};
  const propios = (x.botones ?? []).map((b, i) => ({
    id: `activa:${o.efectoId}:mas${i}`, nombre: `${x.ficha.nombre}: ${b.nombre}`, tipo: 'conjuro', coste: b.coste ?? (b.sinOrden ? '' : coste), descripcion: b.descripcion, mecanica: b.tiradas ? 'tirada' : 'texto',
    ...(o.iconoUrl ?? x.ficha.tokenUrl ? { iconoUrl: o.iconoUrl ?? x.ficha.tokenUrl } : {}), ...(b.tiradas ? { tiradas: b.tiradas } : {}), ...(b.cambia ? { cambia: b.cambia } : {}),
    ...(b.usosMax ? { usos: b.usosMax, usosMax: b.usosMax, recarga: b.recarga } : {}),
    conjuro: { nivel: 0, escuela: '', innato: true, tipo: 'utilidad', objetivos: { tipo: 'yo', base: 1 }, ...b.conjuro, repite: { efectoId: o.efectoId, conjuro: b.regla ?? '', base: 0, desde: true, fijo: true, ...(b.sinOrden ? {} : orden) } },
  }) as unknown as HabilidadPj);
  if (x.sinAtaques) return propios;
  return [...propios, ...x.ficha.habilidades.flatMap((h, i): HabilidadPj[] => {
    const a = h.ataque;
    if (h.tipo !== 'accion' || !a || !(a.danos.length || a.salvacion || a.tirada)) return [];
    const s = a.salvacion;
    const partes = a.danos.length ? a.danos : s?.danos ?? [];
    const tiradas: TiradaHab[] = [
      ...(a.tirada ? [{ tipo: 'ataque' as const, formula: `1d20${signo(bonoDe(x.ficha, a.tirada))}` }] : []),
      ...partes.map((d) => ({ tipo: 'dano' as const, formula: dados(x.ficha, d), ...(d.tipo ? { etiqueta: d.tipo } : {}) })),
    ];
    const area = a.area?.match(/(cono|línea|linea|esfera|cubo|radio|emanación)\D*(\d+)/i);
    const n = x.cuantas === 1 && a.tirada ? vecesEnMultiataque(x.ficha, h.id) : 1;
    return [{
      id: `activa:${o.efectoId}:inv${i}`, nombre: `${x.ficha.nombre}: ${h.nombre ?? 'ataque'}`, tipo: 'conjuro', coste, mecanica: s ? 'salvacion' : 'tirada',
      ...(h.descripcion ? { descripcion: h.descripcion } : {}), ...(x.ficha.tokenUrl ?? o.iconoUrl ? { iconoUrl: o.iconoUrl ?? x.ficha.tokenUrl } : {}), tiradas,
      ...(s?.cd ? { salvacion: { car: s.car, cd: s.cd, exito: s.alSuperar === 'mitad' ? 'mitad de daño' : 'sin daño' } } : {}),
      conjuro: {
        nivel: o.base, escuela: '', innato: true, tipo: 'dano', objetivos: a.objetivos === 0 || area ? { tipo: 'punto', base: 1 } : { tipo: 'enemigo', base: 1 },
        repite: { efectoId: o.efectoId, conjuro: x.regla ?? '', base: o.base, desde: true, ...orden }, ...(n > 1 ? { ataques: { base: n } } : {}),
        alcancePies: { ...(a.tirada?.alcance === 'distancia' ? { tipo: 'distancia', pies: a.rango?.normal ?? 60 } : area ? { tipo: 'personal' } : { tipo: 'toque', pies: a.alcancePies ?? 5 }), ...(area ? { area: { forma: areaDe(area[1]), pies: Number(area[2]) } } : {}) },
      },
    } as unknown as HabilidadPj];
  })];
}

/** El efecto con la criatura que trae un rasgo: sus acciones y lo que gana su dueño pasan a él, y no se guardan dos veces. */
export function conInvocada(ef: EfectoTemporal, x: InvocaDe, nombre: string): EfectoTemporal {
  const { botones: _b, mods = [], ...invoca } = x;
  const que = `${x.cuantas > 1 ? `${x.cuantas} × ` : ''}${x.ficha.nombre}`;
  return { ...ef, invoca, modificadores: [{ objetivo: 'nota', texto: que }, ...ef.modificadores, ...mods], acciones: botonesInvocada(x, { efectoId: ef.id, conjuro: nombre, base: 0 }) };
}
const areaDe = (t: string) => ({ cono: 'cono', línea: 'linea', linea: 'linea', cubo: 'cubo' } as Record<string, string>)[t.toLowerCase()] ?? 'esfera';

// ── En el mapa (lo hace la ventana del Máster) ───────────────────────

export const idInvocada = (efectoId: string, k: number) => `inv-${efectoId}:${k}`;
const idCriatura = (efectoId: string) => `inv-${efectoId}`;

/** El efecto que la trajo, si sigue. */
const efectoDe = (e: Estado, i: Instancia): EfectoTemporal | undefined => {
  const x = i.invocada;
  return x && e.personajes.find((p) => p.id === x.personajeId)?.efectos?.find((ef) => ef.id === x.efectoId);
};

/** La primera criatura en pie de ese efecto: desde ella se miden sus ataques. */
export const invocadaDe = (e: Estado, efectoId: string): string | undefined => (e.instancias ?? []).find((i) => i.invocada?.efectoId === efectoId && i.pvActual > 0)?.id;

/** ¿Es una criatura que ha traído uno de estos personajes? */
export const esInvocadaDe = (e: Estado, actorId: string, personajes: readonly string[]) =>
  personajes.includes((e.instancias ?? []).find((i) => i.id === actorId && !i.invocada?.enemiga)?.invocada?.personajeId ?? '');

export type TareaInvocacion =
  | { que: 'traer'; personajeId: string; efectoId: string }
  | { que: 'quitar'; ids: string[] }
  | { que: 'descansar'; personajeId: string; efectoId: string }
  | { que: 'mover'; fichaId: string; x: number; y: number };

/** Lo que le falta por hacer al mapa: traer las que acaban de invocar, quitar las que ya no están y mover las que piden mover. */
export function tareasInvocacion(e: Estado): TareaInvocacion[] {
  const r: TareaInvocacion[] = [];
  for (const p of e.personajes) {
    for (const ef of p.efectos ?? []) {
      if (!ef.invoca) continue;
      if (!ef.invoca.puesta && !(e.instancias ?? []).some((i) => i.invocada?.efectoId === ef.id) && fichaDe(e, p.id)) r.push({ que: 'traer', personajeId: p.id, efectoId: ef.id });
      else if (ef.invoca.companero && fueraDeEscena(e, p.id, ef.id).length) r.push({ que: 'traer', personajeId: p.id, efectoId: ef.id });
      if (ef.invoca.descansa) r.push({ que: 'descansar', personajeId: p.id, efectoId: ef.id });
      for (const [id, q] of Object.entries(ef.invoca.pedidos ?? {})) {
        const f = fichasDe(e).find((x) => x.actorId === id);
        if (f && !f.bloqueada && !e.mesa?.pausa && f.actualizada < q.en && (f.x !== q.x || f.y !== q.y)) r.push({ que: 'mover', fichaId: f.id, x: q.x, y: q.y });
      }
    }
  }
  const fuera = (e.instancias ?? []).filter((i) => i.invocada && (i.pvActual <= 0 || !efectoDe(e, i))).map((i) => i.id);
  if (fuera.length) r.push({ que: 'quitar', ids: fuera });
  return r;
}

/** Un número fijo para un texto (FNV-1a): la semilla del azar repetible. */
const semillaDe = (t: string) => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };

const fichaDe = (e: Estado, actorId: string): Ficha | undefined => {
  const activa = e.mesa?.activa;
  return (activa && fichaDeActor(e, activa, actorId)) || fichasDe(e).find((f) => f.actorId === actorId);
};

/** Los compañeros que se han quedado en otra escena, si su dueño está en la que se juega: van con él. */
function fueraDeEscena(e: Estado, personajeId: string, efectoId: string): Instancia[] {
  const activa = e.mesa?.activa;
  if (!activa || !fichaDeActor(e, activa, personajeId)) return [];
  return (e.instancias ?? []).filter((i) => i.invocada?.efectoId === efectoId && i.pvActual > 0 && !fichaDeActor(e, activa, i.id) && fichasDe(e).some((f) => f.actorId === i.id));
}

/** Cada una, en el hueco libre más cercano a quien la trae. */
function fichasJuntoA(e: Estado, f: Ficha, van: readonly Instancia[], fecha: number): Ficha[] {
  const ocupadas = fichasDeEscena(e, f.escenaId).map((y) => ({ x: y.x, y: y.y, ...casillasDe(e, y) }));
  return van.map((i): Ficha => {
    const tam = casillasDe(e, { actorId: i.id });
    const sitio = colocarCerca(ocupadas, f.x, f.y, tam);
    ocupadas.push({ ...sitio, ...tam });
    return { id: `ficha-${i.id}`, escenaId: f.escenaId, actorId: i.id, ...sitio, creada: fecha, actualizada: fecha };
  });
}

const conInvoca = (e: Estado, personajeId: string, efectoId: string, f: (x: InvocaDe) => InvocaDe): Estado =>
  ({ ...e, personajes: e.personajes.map((q) => (q.id === personajeId ? { ...q, efectos: q.efectos?.map((ef) => (ef.id === efectoId && ef.invoca ? { ...ef, invoca: f(ef.invoca) } : ef)) } : q)) });

/** Su dueño ha acabado un descanso largo: vuelve a tener todos sus PV. */
export function descansarInvocadas(e: Estado, personajeId: string, efectoId: string): Estado {
  const x = conInvoca(e, personajeId, efectoId, ({ descansa: _d, ...resto }) => resto);
  return { ...x, instancias: x.instancias?.map((i) => (i.invocada?.efectoId === efectoId && i.pvActual > 0 ? { ...i, pvActual: i.pvMax } : i)) };
}

/** Pone en el mapa las criaturas de ese efecto, junto a quien las trae y con su turno detrás del suyo. Repetible. */
export function traerInvocadas(e: Estado, personajeId: string, efectoId: string, fecha: number): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  const x = p?.efectos?.find((ef) => ef.id === efectoId)?.invoca;
  const f = fichaDe(e, personajeId);
  if (!p || !x || !f) return e;
  if ((e.instancias ?? []).some((i) => i.invocada?.efectoId === efectoId)) {
    const van = x.companero ? fueraDeEscena(e, personajeId, efectoId) : [];
    const ids = van.map((i) => i.id);
    return van.length ? { ...e, fichas: [...fichasDe(e).filter((y) => !ids.includes(y.actorId)), ...fichasJuntoA(e, f, van, fecha)] } : e;
  }
  const id = idCriatura(efectoId);
  const criatura = { ...x.ficha, nombre: `${x.ficha.nombre} de ${primerNombre(p.nombre)}`, id, libro: 'dm', acceso: 'observador', creada: fecha, actualizada: fecha } as unknown as Criatura;
  let r: Estado = { ...e, bestiario: [...(e.bestiario ?? []).filter((c) => c.id !== id), criatura] };
  const prep = prepararInstancias(r, id, x.cuantas, { idBase: id, ahora: fecha });
  if (!prep.ok) return e;
  const nuevas = prep.instancias.map((i): Instancia => ({ ...i, ...(x.cuantas === 1 ? { nombre: criatura.nombre } : {}), ...(x.temporales ? { pvTemporales: x.temporales } : {}), invocada: { personajeId, efectoId, ...(x.enemiga ? { enemiga: true as const } : {}), ...(x.hostil ? { hostil: true as const } : {}) } }));
  r = { ...r, instancias: [...(r.instancias ?? []), ...nuevas] };
  r = { ...r, fichas: [...fichasDe(r), ...fichasJuntoA(r, f, nuevas, fecha)] };
  r = conInvoca(r, personajeId, efectoId, (y) => ({ ...y, puesta: true }));
  const suyo = r.encuentro?.orden.find((y) => y.id === personajeId);
  if (!suyo) return r;
  // [5e] «Roll initiative for the summoned creatures as a group»: una tirada para todas (son la misma ficha). El azar sale
  // del efecto y de la hora de la acción, para que la acción dé lo mismo en todas las pantallas
  if (x.iniciativaPropia) {
    const azarDe = azarFijo(semillaDe(`${efectoId}:${fecha}`));
    const plan = prepararIniciativa(r, nuevas.map((i) => i.id), { agrupar: true, generar: (caras) => 1 + Math.floor(azarDe() * caras) });
    return plan.puestos.length ? ponerIniciativa(r, plan.puestos) : r;
  }
  // [TCE, 2024] Comparte tu iniciativa y actúa justo detrás de ti
  return ponerIniciativa(r, nuevas.map((i, k): PuestoIniciativa => ({ id: i.id, tipo: 'criatura', iniciativa: suyo.iniciativa, desempate: suyo.desempate - (k + 1) / 1000 })));
}

/** Se van del mapa, de la iniciativa y del bestiario. Las que se vuelven contra ellos se quedan, ya sin dueño y hostiles. */
export function quitarInvocadas(e: Estado, ids: readonly string[], fecha: number): Estado {
  const van = (e.instancias ?? []).filter((i) => ids.includes(i.id) && i.invocada);
  if (!van.length) return e;
  const hostiles = new Set(van.filter((i) => i.pvActual > 0 && i.invocada!.hostil).map((i) => i.id));
  const fuera = van.filter((i) => !hostiles.has(i.id)).map((i) => i.id);
  const sin = quitarDeIniciativa(e, fuera, fecha);
  const instancias = (sin.instancias ?? []).filter((i) => !fuera.includes(i.id)).map((i): Instancia => { if (!hostiles.has(i.id)) return i; const { invocada: _i, ...resto } = i; return resto; });
  const deHostil = new Set(van.filter((i) => hostiles.has(i.id)).map((i) => i.criaturaId));
  // Un compañero que cae se lleva su efecto: su dueño puede volver a traerlo
  const caidos = new Set(van.filter((i) => i.pvActual <= 0 && !instancias.some((y) => y.invocada?.efectoId === i.invocada!.efectoId)).map((i) => i.invocada!.efectoId));
  const acaba = (ef: EfectoTemporal) => !!ef.invoca?.companero && caidos.has(ef.id);
  const personajes = sin.personajes.map((p) => (p.efectos?.some(acaba) ? { ...p, efectos: p.efectos.filter((ef) => !acaba(ef)) } : p));
  const vacias = new Set(van.map((i) => i.criaturaId).filter((c) => !instancias.some((i) => i.criaturaId === c)));
  return {
    ...sin, personajes, instancias, fichas: fichasDe(sin).filter((f) => !fuera.includes(f.actorId)),
    bestiario: (sin.bestiario ?? []).filter((c) => !vacias.has(c.id)).map((c) => (deHostil.has(c.id) ? { ...c, actitud: 'agresiva' as const } : c)),
  };
}

/** Quien la trae pide moverla: lo cumple la ventana del Máster (`tareasInvocacion`). */
export function pedirMover(e: Estado, actorId: string, a: { x: number; y: number }, fecha: number): Estado {
  const x = (e.instancias ?? []).find((i) => i.id === actorId)?.invocada;
  if (!x) return e;
  return conInvoca(e, x.personajeId, x.efectoId, (y) => ({ ...y, pedidos: { ...y.pedidos, [actorId]: { ...a, en: fecha } } }));
}

export const motivoPedirMover = (e: Estado, actorId: string, personajeId: string): string | null =>
  (!esInvocadaDe(e, actorId, [personajeId]) ? 'Solo mueves lo que has invocado tú' : e.mesa?.pausa ? 'El Máster ha parado el movimiento' : actorDe(e, actorId) ? null : 'Ya no está');

// ── Cambiarse de sitio con ella (el eco, el vestigio infernal) ───────

/** Los compañeros con los que puede cambiarse ese botón: en pie y en su misma escena. */
export function paraCambiar(e: Estado, personajeId: string, h: Pick<HabilidadPj, 'cambia' | 'conjuro'>): { id: string; nombre: string; pies: number }[] {
  const efectoId = h.conjuro?.repite?.efectoId;
  const f = fichaDe(e, personajeId);
  if (!h.cambia || !efectoId || !f) return [];
  return (e.instancias ?? []).filter((i) => i.invocada?.efectoId === efectoId && i.pvActual > 0).flatMap((i) => {
    const g = fichaDeActor(e, f.escenaId, i.id);
    return g ? [{ id: i.id, nombre: i.nombre, pies: piesEntre(e, f, g) }] : [];
  });
}

/** Por qué no se puede, o null. */
export function motivoCambiar(e: Estado, personajeId: string, h: HabilidadPj | undefined, actorId: string): string | null {
  if (!h?.cambia) return 'Eso ya no lo puede hacer';
  const x = paraCambiar(e, personajeId, h).find((y) => y.id === actorId);
  if (!x) return 'No está en el mapa contigo';
  if (e.mesa?.pausa) return 'El Máster ha parado el movimiento';
  if (h.usosMax != null && (h.usos ?? h.usosMax) <= 0) return `${h.nombre}: sin usos`;
  return h.cambia.hasta && x.pies > h.cambia.hasta ? `Está a ${x.pies} pies: tiene que estar a ${h.cambia.hasta} o menos` : null;
}

/** Cada uno, al sitio del otro: su ficha la mueve ya quien juega, y la de la criatura la pide a la ventana del Máster. */
export function cambiarSitio(e: Estado, personajeId: string, actorId: string, fecha: number): Estado {
  const f = fichaDe(e, personajeId), g = f && fichaDeActor(e, f.escenaId, actorId);
  if (!f || !g) return e;
  const x = pedirMover(e, actorId, { x: f.x, y: f.y }, fecha);
  return { ...x, fichas: fichasDe(x).map((y) => (y.id === f.id ? { ...y, x: g.x, y: g.y, actualizada: fecha } : y)) };
}
