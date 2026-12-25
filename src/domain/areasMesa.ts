// Las plantillas de área sobre el tablero (B5): el cono de Manos ardientes, la esfera de Bola de fuego, el cubo de Ola
// atronadora, la línea de Relámpago… Todo en casillas de la escena (1 casilla = 5 pies), igual que las fichas. Una
// plantilla sale del área del conjuro (alcances.ts) y de dónde la pone quien lo lanza; qué fichas pilla lo decide la
// regla de plantillas de la campaña (reglasMesa.ts: el centro de la casilla, al menos la mitad o cualquier trozo).

import type { Area } from './alcances';
import { casillasDe, fichaDeActor, fichasVivas } from './fichas';
import type { ReglaPlantilla } from './reglasMesa';
import { afiliacionDe } from './hudMesa';
import type { AreaEnMapa, Caracteristica, EfectoTemporal, EntradaRegistro, Estado } from './tipos';
import { anotar } from './registro';

export interface Punto { x: number; y: number }

/** Una plantilla puesta, en casillas. `d` es la dirección (unitaria) del cono y de la línea. */
export type Plantilla =
  /** `alto` (en casillas): un cilindro, que llega hasta esa altura; sin él, una esfera o una emanación (en 3D). */
  | { forma: 'circulo'; c: Punto; r: number; alto?: number }
  | { forma: 'cuadrado'; c: Punto; lado: number }
  | { forma: 'cono'; o: Punto; d: Punto; largo: number }
  | { forma: 'linea'; o: Punto; d: Punto; largo: number; ancho: number };

const PIES = 5;
/** [5e] La anchura de un cono en su extremo es su longitud: el medio ángulo es atan(1/2). */
export const MEDIO_ANGULO_CONO = Math.atan(0.5);

const norma = (p: Punto) => Math.hypot(p.x, p.y);
const unidad = (p: Punto): Punto => { const n = norma(p); return n > 1e-6 ? { x: p.x / n, y: p.y / n } : { x: 1, y: 0 }; };

/** Un círculo, en el centro o en una esquina de una casilla; un cuadrado, donde sus lados caigan en las líneas (10 pies: en una esquina; 5 o 15: en un centro). */
const aRejilla = (p: Punto, lado?: number): Punto => {
  if (lado === undefined) return { x: Math.round(p.x * 2) / 2, y: Math.round(p.y * 2) / 2 };
  const m = Math.round(lado) % 2 ? 0.5 : 0;
  return { x: Math.round(p.x - m) + m, y: Math.round(p.y - m) + m };
};

/**
 * La plantilla de un área según dónde está quien lanza (`origen`, el centro de su ficha, con `radio` su medio tamaño) y
 * adónde apunta el puntero. Un área «personal» (Manos ardientes, Ola atronadora, Guardianes espirituales) sale de quien
 * lanza; las demás se ponen donde está el puntero. El cono y la línea salen siempre del borde de quien lanza hacia el
 * puntero; el cubo «personal» queda pegado a él en esa dirección. Lo que se pone suelto se encaja en la rejilla: en una
 * esquina o en el centro de una casilla (`aRejilla`), para que pille lo mismo por todos los lados.
 */
export function plantillaDe(area: Area, personal: boolean, origen: Punto | null, puntero: Punto, radio = 0.5): Plantilla {
  const L = area.pies / PIES;
  const desde = origen ?? puntero;
  const d = unidad({ x: puntero.x - desde.x, y: puntero.y - desde.y });
  const borde = origen ? { x: desde.x + d.x * radio, y: desde.y + d.y * radio } : desde;
  switch (area.forma) {
    case 'cono': return { forma: 'cono', o: borde, d, largo: L };
    case 'linea': return { forma: 'linea', o: borde, d, largo: L, ancho: (area.ancho ?? PIES) / PIES };
    case 'cubo': case 'cuadrado': {
      // Un cubo «personal»: una cara pegada a quien lanza, hacia el puntero (en recto, como en una cuadrícula)
      if (personal && origen) {
        const ejeX = Math.abs(d.x) >= Math.abs(d.y);
        const dir = ejeX ? { x: Math.sign(d.x) || 1, y: 0 } : { x: 0, y: Math.sign(d.y) || 1 };
        return { forma: 'cuadrado', c: { x: origen.x + dir.x * (radio + L / 2), y: origen.y + dir.y * (radio + L / 2) }, lado: L };
      }
      return { forma: 'cuadrado', c: aRejilla(puntero, L), lado: L };
    }
    // Esfera, cilindro, radio y emanación: un círculo; alrededor de quien lanza si es personal (desde su borde)
    default: {
      const alto = area.forma === 'cilindro' && area.alto ? { alto: area.alto / PIES } : {};
      return personal && origen ? { forma: 'circulo', c: origen, r: L + radio, ...alto } : { forma: 'circulo', c: aRejilla(puntero), r: L, ...alto };
    }
  }
}

/**
 * ¿Está ese punto (en casillas) dentro de la plantilla? `z`: a qué altura está, en casillas (una ficha que vuela): la
 * plantilla está en el suelo, así que una esfera la pilla si está a menos de su radio contando la altura, un cilindro
 * hasta su alto, un cubo hasta su lado, una línea hasta media anchura y un cono según se abre.
 */
export function dentro(p: Plantilla, x: number, y: number, z = 0): boolean {
  const e = 1e-9;
  const h = Math.max(0, z);
  if (p.forma === 'circulo') {
    const plano = (x - p.c.x) ** 2 + (y - p.c.y) ** 2;
    return p.alto !== undefined ? h <= p.alto + e && plano <= p.r ** 2 + e : plano + h ** 2 <= p.r ** 2 + e;
  }
  if (p.forma === 'cuadrado') return h <= p.lado + e && Math.abs(x - p.c.x) <= p.lado / 2 + e && Math.abs(y - p.c.y) <= p.lado / 2 + e;
  const vx = x - p.o.x, vy = y - p.o.y;
  const a = vx * p.d.x + vy * p.d.y; // a lo largo
  if (a < -e || a > p.largo + e) return false;
  const b = Math.abs(-vx * p.d.y + vy * p.d.x); // de lado
  if (p.forma === 'linea') return b <= p.ancho / 2 + e && h <= p.ancho / 2 + e;
  return Math.hypot(b, h) <= a * Math.tan(MEDIO_ANGULO_CONO) + e;
}

/** ¿Toca la plantilla la casilla (columna, fila) según la regla? Con 10 × 10 puntos de muestra por casilla. */
export function tocaCasilla(p: Plantilla, col: number, fila: number, regla: ReglaPlantilla, z = 0): boolean {
  if (regla === 'centro') return dentro(p, col + 0.5, fila + 0.5, z);
  let n = 0;
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 10; j++) {
      if (dentro(p, col + (i + 0.5) / 10, fila + (j + 0.5) / 10, z)) {
        if (regla === 'cualquiera') return true;
        n++;
      }
    }
  }
  return n >= 50;
}

/** Lo que ocupa una ficha, en casillas; `altura`, a cuántos pies vuela (fichas.ts). */
export interface Huella { x: number; y: number; ancho: number; alto: number; altura?: number }

/** ¿Pilla la plantilla a una ficha? Si toca alguna de sus casillas (una ficha menor que una casilla, por su centro). */
export function pillaFicha(p: Plantilla, f: Huella, regla: ReglaPlantilla): boolean {
  const z = (f.altura ?? 0) / PIES;
  if (f.ancho < 1 || f.alto < 1) return dentro(p, f.x + f.ancho / 2, f.y + f.alto / 2, z);
  // Las casillas de la propia ficha (puede no estar alineada con la rejilla: medias casillas)
  for (let j = 0; j < Math.ceil(f.alto); j++) {
    for (let i = 0; i < Math.ceil(f.ancho); i++) if (tocaCasilla(p, f.x + i, f.y + j, regla, z)) return true;
  }
  return false;
}

/**
 * Los actores que pilla una plantilla en una escena, en el orden de sus fichas. `tam` da lo que ocupa cada ficha
 * (fichas.ts, casillasDe). `excluir`: quien lanza un cono, una línea o un cubo desde sí mismo no está en su área.
 */
export function actoresEnPlantilla(e: Estado, escenaId: string | undefined, p: Plantilla, regla: ReglaPlantilla,
  tam: (f: { actorId: string; tam?: { ancho: number; alto: number } }) => { ancho: number; alto: number }, excluir?: string): string[] {
  const ids: string[] = [];
  for (const f of fichasVivas(e, escenaId)) {
    if (f.actorId === excluir || ids.includes(f.actorId)) continue;
    if (pillaFicha(p, { x: f.x, y: f.y, ...tam(f), ...(f.altura ? { altura: f.altura } : {}) }, regla)) ids.push(f.actorId);
  }
  return ids;
}

/** ¿Sale de quien lanza (y quien lanza no queda dentro)? El cono, la línea y el cubo personal. */
export const saleDeQuienLanza = (area: Area, personal: boolean) =>
  area.forma === 'cono' || area.forma === 'linea' || (personal && (area.forma === 'cubo' || area.forma === 'cuadrado'));

// ── Las áreas que se quedan en el mapa ────────────────────────────
// Las lleva el efecto de quien lanza el conjuro (EfectoTemporal.area): se van con su concentración o su duración.

export interface AreaPuesta { actorId: string; efecto: EfectoTemporal; area: AreaEnMapa }

/** Las áreas que hay ahora en una escena, de personajes y de criaturas. */
export function areasEnEscena(e: Estado, escenaId: string | undefined): AreaPuesta[] {
  if (!escenaId) return [];
  const r: AreaPuesta[] = [];
  for (const a of [...e.personajes, ...(e.instancias ?? [])]) {
    for (const ef of a.efectos ?? []) if (ef.area?.escenaId === escenaId) r.push({ actorId: a.id, efecto: ef, area: ef.area });
  }
  return r;
}

/** Dónde está de verdad: la que va con quien la lanza (Guardianes espirituales), centrada en su ficha. */
export function plantillaViva(e: Estado, actorId: string, area: AreaEnMapa): Plantilla {
  if (!area.sigue || area.plantilla.forma !== 'circulo') return area.plantilla;
  const f = fichaDeActor(e, area.escenaId, actorId);
  if (!f) return area.plantilla;
  const t = casillasDe(e, f);
  return { ...area.plantilla, c: { x: f.x + t.ancho / 2, y: f.y + t.alto / 2 } };
}

/** Quien la lanza, si a él no le toca: el área sale de él. */
export const excluidoDe = (actorId: string, area: AreaEnMapa): string | undefined =>
  (area.sigue || (area.personal && saleDeQuienLanza(area.forma, true)) ? actorId : undefined);

/** Quién está dentro de un área puesta (sin quien la lanza si sale de él). */
export function dentroDeArea(e: Estado, actorId: string, area: AreaEnMapa, regla: ReglaPlantilla): string[] {
  const excluir = excluidoDe(actorId, area);
  const p = plantillaViva(e, actorId, area);
  // Un cilindro puesto antes de contar la altura (Rayo de luna): su alto sale de cómo es el área
  const conAlto = p.forma === 'circulo' && p.alto === undefined && area.forma.forma === 'cilindro' && area.forma.alto ? { ...p, alto: area.forma.alto / PIES } : p;
  const ids = actoresEnPlantilla(e, area.escenaId, conAlto, regla, (f) => casillasDe(e, f), excluir);
  return area.excluyeAliados ? sinLosSuyos(e, actorId, ids) : ids;
}

/** [5e] «You can designate creatures to be unaffected by it» (Guardianes espirituales) o «each creature of your choice in…» (Slow, Destructive Wave). */
export const designaInafectados = (descripcion: string | undefined) =>
  /designate (?:any number of )?creatures[^.]*unaffected|\beach creature (?:of your choice|you choose)\b|\baround up to \w+ creatures of your choice\b|\bhostile to you that moves\b|\bany enemy (?:that moves|in that area)\b/i.test(descripcion ?? '');

/** Guardianes espirituales: quien lo lanza deja fuera a los suyos (la party y sus aliados, o las criaturas de su bando). */
export function sinLosSuyos(e: Estado, actorId: string, ids: string[]): string[] {
  const bando = (id: string) => { const a = afiliacionDe(e, id); return a === 'party' || a === 'aliado' ? 'nuestro' : a; };
  const suyo = bando(actorId);
  return ids.filter((id) => id !== actorId && (suyo === 'neutral' || bando(id) !== suyo));
}

/** Mueve un área puesta a otro sitio. Puro; si ya no está, no hace nada. */
export function moverAreaEfecto(e: Estado, actorId: string, efectoId: string, plantilla: Plantilla): Estado {
  const mover = <T extends { id: string; efectos?: EfectoTemporal[] }>(x: T): T =>
    (x.id !== actorId || !x.efectos?.some((ef) => ef.id === efectoId && ef.area) ? x
      : { ...x, efectos: x.efectos.map((ef) => (ef.id === efectoId && ef.area ? { ...ef, area: { ...ef.area, plantilla } } : ef)) });
  return { ...e, personajes: e.personajes.map(mover), ...(e.instancias ? { instancias: e.instancias.map(mover) } : {}) };
}

/** Cambia el color de un área puesta («#rrggbb»). Puro; si ya no está, no hace nada. */
export function colorAreaEfecto(e: Estado, actorId: string, efectoId: string, color: string): Estado {
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error('Ese color no es válido');
  const pintar = <T extends { id: string; efectos?: EfectoTemporal[] }>(x: T): T =>
    (x.id !== actorId || !x.efectos?.some((ef) => ef.id === efectoId && ef.area) ? x
      : { ...x, efectos: x.efectos.map((ef) => (ef.id === efectoId && ef.area ? { ...ef, area: { ...ef.area, color: color.toLowerCase() } } : ef)) });
  return { ...e, personajes: e.personajes.map(pintar), ...(e.instancias ? { instancias: e.instancias.map(pintar) } : {}) };
}

/** Mueve una plantilla entera (dx, dy casillas): la esfera, el cubo, el cono o la línea con su origen. */
export function desplazar(p: Plantilla, dx: number, dy: number): Plantilla {
  if (p.forma === 'circulo' || p.forma === 'cuadrado') return { ...p, c: { x: p.c.x + dx, y: p.c.y + dy } };
  return { ...p, o: { x: p.o.x + dx, y: p.o.y + dy } };
}

/** El punto donde se agarra un área para moverla: su centro (en el cono y la línea, a media longitud). La que va con quien la lanza, en su borde de arriba: en el centro taparía su ficha. */
export function asaDe(p: Plantilla, sigue = false): Punto {
  if (sigue && p.forma === 'circulo') return { x: p.c.x, y: p.c.y - p.r };
  if (p.forma === 'circulo' || p.forma === 'cuadrado') return p.c;
  return { x: p.o.x + p.d.x * p.largo / 2, y: p.o.y + p.d.y * p.largo / 2 };
}

// ── Al empezar el turno dentro de un área ─────────────────────────

/** Un área en la que alguien empieza su turno: su salvación (y su daño) le tocan otra vez. */
export interface AreaEnTurno { actorId: string; clave: string; lanzadorId: string; efectoId: string; nombre: string; salvacion?: { car: Caracteristica; cd: number }; /** Le toca si acaba su turno dentro. */ fin?: true; /** Le toca solo por haber entrado (abrojos). */ entra?: true; /** Los pies que ha hecho dentro, si su daño va por ellos (Spike Growth). */ pies?: number; /** Quien lo lanzó tira en su tabla para todos los de dentro (Nathair's Mischief). */ tabla?: true }

/** Lo de quien acaba su turno dentro, cuando es otra cosa que lo de quien lo empieza. */
export const CLAVE_FIN = ':fin';

/** Lo que apunta `pisadas.ts` en quien se mueve: en qué turno entró en un área y los pies que ha hecho dentro sin cobrar. */
export const claveEntra = (efectoId: string) => `entra:${efectoId}`;
export const clavePies = (efectoId: string) => `pies:${efectoId}`;

/** «A creature … enters the area»: también a quien la cruza y acaba fuera. */
export const tocaAlEntrar = (texto?: string) =>
  /\b(?:creature|that|it|or|see) (?:enters|moves into|moves to a space within)\b/i.test(texto ?? '');

/** «Whenever the Emanation enters a creature's space»: también a quien le cae encima cuando se mueve. */
export const tocaAlLlegar = (texto?: string) =>
  /\b(?:emanation|sphere|cylinder|cube|area|whirlwind) (?:enters|moves into) (?:its|a creature's|the) space\b/i.test(texto ?? '');

/**
 * «When a creature enters the area … or starts its turn there», y nada de quien ya está cuando aparece: al ponerla no
 * le hace nada a nadie (Rayo de luna 2014, Nube aniquiladora 2014, Telaraña). Las emanaciones de 2024 que «entran» en su
 * casilla se quedan como están: el texto no dice si aparecer es entrar.
 */
export const esperaDentro = (texto = '') =>
  /\b(?:starts|ends) (?:its|their) turn\b(?! while not)|\bat the start of its turn\b/i.test(texto)
  && !/\balso (?:makes?|must|takes?)\b|\bappears\b[^.]*\b(?:creature|enem)|\bcreature[^.]*\bappears\b|\beach creature in (?:that|the|a)\b|\bemanation\b|\bfor each creature\b|\bwhen you cast the spell must\b/i.test(texto);

/**
 * ¿Le vuelve a tocar a quien sigue dentro, o a quien entra? Solo si el texto lo dice: Patrón hipnótico, Enmarañar o Fuego
 * feérico piden su salvación una vez, al lanzarlos.
 */
export const seRepite = (texto = '') =>
  tocaAlEntrar(texto) || tocaAlLlegar(texto) || tocaAlAcabar(texto)
  || /\b(?:starts|ends) (?:its|their) turn\b(?! while not| more than| in a (?:location|space))|\bat the start of its turn\b|\bat the start of each of your subsequent turns, you release\b|\bat the (?:start|end) of each (?:turn you spend|of your turns)\b[^.]*, each\b/i.test(texto);

/** El efecto con el daño de esos pies: sus dados, una vez por cada 5 (2d4 a los 15 pies: 6d4). */
export function conPies(ef: EfectoTemporal, pies: number): EfectoTemporal {
  const veces = Math.max(1, Math.floor(pies / PIES)), dano = ef.area?.dano;
  if (!dano) return ef;
  return { ...ef, area: { ...ef.area!, dano: { ...dano, partes: dano.partes.map((x) => ({ ...x, formula: x.formula.replace(/(\d+)d(\d+)/g, (_m, n, c) => `${Number(n) * veces}d${c}`), motivo: `${ef.nombre} · ${pies} pies` })) } } };
}

/** A quién más le llega lo que estalla en ese actor («each creature within 5 feet of it»), sin él. */
export function alrededorDe(e: Estado, escenaId: string | undefined, actorId: string, pies: number, regla: ReglaPlantilla): string[] {
  const f = escenaId && fichaDeActor(e, escenaId, actorId);
  if (!f) return [];
  const t = casillasDe(e, f), c = { x: f.x + t.ancho / 2, y: f.y + t.alto / 2 };
  const p = plantillaDe({ forma: 'emanacion', pies }, true, c, c, Math.max(t.ancho, t.alto) / 2);
  return actoresEnPlantilla(e, escenaId, p, regla, (x) => casillasDe(e, x), actorId);
}

/** «A creature … ends its turn there»: a los que lo acaban dentro (los que también dicen que lo empiezan, al empezar). */
export const tocaAlAcabar = (texto?: string) =>
  /\bends its turn (?:there|in(?:side|to)?|within)\b(?! a (?:location|space))/i.test(texto ?? '') && !/\bstarts its turn (?:there|in(?:side)?|within)\b/i.test(texto ?? '');

/**
 * Las áreas que se repiten sobre ese actor al empezar su turno (Rayo de luna, Nube apestosa, Plaga de insectos…): las
 * que lo pillan ahora y tienen salvación o daño. Sin las ya resueltas en este turno (`turnoDesde`).
 */
export function areasAlEmpezarTurno(e: Estado, actorId: string, regla: ReglaPlantilla, turnoDesde?: number): AreaEnTurno[] {
  const a = [...e.personajes, ...(e.instancias ?? [])].find((x) => x.id === actorId);
  if (!a) return [];
  const r: AreaEnTurno[] = [];
  for (const dueno of [...e.personajes, ...(e.instancias ?? [])]) {
    for (const ef of dueno.efectos ?? []) {
      if (ef.area?.tabla) {
        const clave = `area:${ef.id}`, hecho = turnoDesde !== undefined && (a.turnoHecho?.[clave] === turnoDesde || ef.area.tabla.desde === turnoDesde);
        if (dueno.id === actorId && !hecho) r.push({ actorId, clave, lanzadorId: actorId, efectoId: ef.id, nombre: ef.nombre, tabla: true });
        continue;
      }
      if (!ef.area || (!ef.area.salvacion && !ef.area.dano && !ef.area.fin) || ef.area.cuando === 'mano') continue;
      const aviso = (clave: string): AreaEnTurno => ({ actorId, clave, lanzadorId: dueno.id, efectoId: ef.id, nombre: ef.nombre, ...(ef.area!.salvacion ? { salvacion: ef.area!.salvacion } : {}) });
      const clave0 = `area:${ef.id}`, entro = a.turnoHecho?.[claveEntra(ef.id)];
      if (ef.area.porPies) {
        const pies = a.turnoHecho?.[clavePies(ef.id)];
        if (pies) r.push({ ...aviso(clavePies(ef.id)), pies });
        continue;
      }
      if (ef.area.cuando === 'entrar') {
        // Una vez por haber entrado, no cada turno que siga dentro
        if (a.turnoHecho?.[clave0] === undefined && (entro !== undefined || (!ef.area.yaDentro?.includes(actorId) && dentroDeArea(e, dueno.id, ef.area, regla).includes(actorId)))) r.push({ ...aviso(clave0), entra: true });
        continue;
      }
      // Ha entrado en este turno, siga dentro o no: una vez por turno
      const leCae = ef.area.barrido?.turno === turnoDesde && !!ef.area.barrido?.ids.includes(actorId);
      const yaLeToco = ef.area.puestaEn === turnoDesde && !!ef.area.yaDentro?.includes(actorId);
      const recienEntrado = turnoDesde !== undefined && !yaLeToco && (entro === turnoDesde || leCae) && a.turnoHecho?.[clave0] !== turnoDesde && !!(ef.area.salvacion || ef.area.dano);
      if (recienEntrado) r.push({ ...aviso(clave0), entra: true });
      const suyas: AreaEnTurno[] = [];
      const poner = (clave: string, s: AreaEnTurno['salvacion'], fin: boolean) => {
        if (turnoDesde === undefined || a.turnoHecho?.[clave] !== turnoDesde) suyas.push({ actorId, clave, lanzadorId: dueno.id, efectoId: ef.id, nombre: ef.nombre, ...(s ? { salvacion: s } : {}), ...(fin ? { fin: true as const } : {}) });
      };
      if ((ef.area.salvacion || ef.area.dano) && !recienEntrado) poner(`area:${ef.id}`, ef.area.salvacion, ef.area.cuando === 'fin');
      if (ef.area.fin) poner(`area:${ef.id}${CLAVE_FIN}`, ef.area.fin.salvacion, true);
      if (suyas.length && dentroDeArea(e, dueno.id, ef.area, regla).includes(actorId)) r.push(...suyas);
    }
  }
  return r;
}

/** Lo mismo para quien no tiene el turno: solo si lo acaban de meter o mover por dentro (empujarlo a unos pinchos). */
export function areasPisadas(e: Estado, regla: ReglaPlantilla, turnoDesde: number | undefined, menos: string): AreaEnTurno[] {
  const todos = [...e.personajes, ...(e.instancias ?? [])];
  const barridos = new Set(todos.flatMap((x) => (x.efectos ?? []).flatMap((ef) => (ef.area?.barrido?.turno === turnoDesde ? ef.area?.barrido?.ids ?? [] : []))));
  return todos
    .filter((x) => x.id !== menos && x.pvActual > 0 && (barridos.has(x.id) || Object.keys(x.turnoHecho ?? {}).some((k) => k.startsWith('pies:') || k.startsWith('entra:'))))
    .flatMap((x) => areasAlEmpezarTurno(e, x.id, regla, turnoDesde).filter((y) => y.pies || (y.entra && (barridos.has(x.id) || x.turnoHecho?.[claveEntra(y.efectoId)] !== undefined))));
}

/** Deja resuelta el área en este turno (con su tarjeta en el registro, si se ha tirado). `suelo`: si la tabla deja o quita el terreno difícil. Puro. */
export function resolverAreaEnTurno(e: Estado, actorId: string, clave: string, entrada?: EntradaRegistro, suelo?: 'todos' | null): Estado {
  const turno = e.encuentro?.turnoDesde;
  const conSuelo = (ef: EfectoTemporal): EfectoTemporal => {
    if (suelo === undefined || `area:${ef.id}` !== clave || !ef.area?.tabla) return ef;
    const { dificil: _d, ...area } = ef.area;
    return { ...ef, area: { ...area, ...(suelo ? { dificil: suelo } : {}) } };
  };
  // Los pies cobrados se van; lo demás, hecho en este turno
  const hecho = (antes: Record<string, number> = {}) => {
    if (!clave.startsWith('pies:')) return turno === undefined ? antes : { ...antes, [clave]: turno };
    const { [clave]: _cobrados, ...resto } = antes;
    return resto;
  };
  const marcar = <T extends { id: string; turnoHecho?: Record<string, number>; efectos?: EfectoTemporal[] }>(x: T): T =>
    (x.id !== actorId ? x : { ...x, ...(x.efectos ? { efectos: x.efectos.map(conSuelo) } : {}), turnoHecho: hecho(x.turnoHecho) });
  const r: Estado = { ...e, personajes: e.personajes.map(marcar), ...(e.instancias ? { instancias: e.instancias.map(marcar) } : {}) };
  return entrada ? anotar(r, entrada) : r;
}
