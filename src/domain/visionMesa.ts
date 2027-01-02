// La visión en el tablero (M-7, diseno/Vision.dc.html): une el motor (muros.ts, vision.ts) con las fichas de una
// escena. Qué ojos cuentan para quien mira, si un movimiento cruza un muro, las formas que pinta el lienzo y lo que va
// quedando explorado. Puro.

import { casillasDe, fichaALaVista, fichaDeActor, fichasConActor, type Ficha } from './fichas';
import { escena as escenaPorId, type Escena } from './escenas';
import { escenaOMomentoDe } from './momentos';
import { dentroDePoligono, tramoBloqueado, type Caja, type Punto } from './muros';
import { piesEntre } from './pasivasClase';
import { campoDeVision, conLuzMovida, fichaVista, luzEn, nivelAmbiente, PIES_CASILLA, RADIO_LUZ_MAX, sentidosDe, vistoEn, type Campo, type EscenaVision, type FichaQueVe, type Nivel } from './vision';
import { segundosDe } from './reloj';
import type { Estado } from './tipos';
import { actorDe } from './actor';
import { efectosCondiciones } from './condiciones';
import { escondido } from './economia';
import { edicionDeActor } from './ediciones';
import { zonaQueTapa } from './zonasOpacas';

/** Lo que el motor necesita de la escena, si tiene la visión encendida (null: apagada, se ve todo el mapa). */
export function visionDe(x: Escena | undefined): EscenaVision | null {
  if (!x?.vision) return null;
  return {
    ...(x.muros ? { muros: x.muros } : {}), ...(x.abiertas ? { abiertas: x.abiertas } : {}),
    ...(x.luces ? { luces: x.luces } : {}), ...(x.vision.ambiente ? { ambiente: x.vision.ambiente } : {}),
  };
}

export interface QuienVe { esDm: boolean; personajes: readonly string[] }

const esPersonaje = (e: Estado, actorId: string) => e.personajes.some((p) => p.id === actorId);

/** El centro de una ficha (en casillas) y hacia dónde mira: los tokens miran hacia arriba sin girar. */
function queVe(e: Estado, f: Ficha): FichaQueVe {
  const t = casillasDe(e, f);
  return { actorId: f.actorId, centro: { x: f.x + t.ancho / 2, y: f.y + t.alto / 2 }, giro: (f.giro ?? 0) - 90 };
}

/**
 * El campo de visión de quien mira (null si la escena no tiene la visión encendida). Un jugador ve por las fichas de su
 * personaje; con la visión compartida, por las de todo el grupo. El Máster (y el Máster mirando como jugador) ve por
 * las de todos los personajes. `luzEnMano`: la luz que arrastra el Máster, donde va ahora. Las luces son las de la escena y las que llevan las fichas que quien mira puede ver.
 */
export function campoMesa(e: Estado, escenaId: string | undefined, quien: QuienVe, caja: Caja, luzEnMano?: { id: string; p: Punto } | null): Campo | null {
  // También en el momento que prepara el Máster: sus luces se ven mientras las pone
  const x = escenaOMomentoDe(e, escenaId);
  const guardada = visionDe(x);
  const ev = guardada && luzEnMano ? { ...guardada, luces: conLuzMovida(guardada.luces ?? [], luzEnMano.id, luzEnMano.p) } : guardada;
  if (!x || !ev) return null;
  const fichas = fichasConActor(e, escenaId).filter((f) => quien.esDm || fichaALaVista(e, f));
  const pjs = fichas.filter((f) => esPersonaje(e, f.actorId));
  const mias = quien.esDm || x.vision?.compartida || !quien.personajes.length ? pjs : pjs.filter((f) => quien.personajes.includes(f.actorId));
  return campoDeVision(e, ev, caja, mias.map((f) => queVe(e, f)), fichas.map((f) => queVe(e, f)));
}

/**
 * ¿Ve `observador` a `objetivo`, por sus ojos y la luz que hay (muros, luces, visión en la oscuridad, vista ciega y
 * sentido de la vibración)? null si no se puede saber: no están en la misma escena o la escena no tiene la visión
 * encendida. Sirve a las reglas (atacar sin ver o sin ser visto, esconderse); no mira condiciones (cegado, invisible),
 * que ya tienen las suyas. Con `escenaId`, en esa escena; sin ella, en la primera donde estén los dos.
 */
export function veA(e: Estado, observadorId: string, objetivoId: string, escenaId?: string): boolean | null {
  if (observadorId === objetivoId) return true;
  const escenas = escenaId ? [escenaId] : (e.fichas ?? []).filter((f) => f.actorId === observadorId).map((f) => f.escenaId);
  for (const id of escenas) {
    const yo = fichaDeActor(e, id, observadorId), el = fichaDeActor(e, id, objetivoId);
    if (!yo || !el) continue;
    if (zonaQueTapa(e, yo, el)) return false;
    const x = escenaPorId(e, id);
    const ev = visionDe(x);
    if (!ev) return null;
    const todas = fichasConActor(e, id);
    // La caja: lo que abarcan los muros y las fichas, con margen (la vista no necesita el borde del mapa para esto)
    let x0 = Math.min(yo.x, el.x), y0 = Math.min(yo.y, el.y), x1 = Math.max(yo.x, el.x), y1 = Math.max(yo.y, el.y);
    for (const m of ev.muros ?? []) { x0 = Math.min(x0, m.p[0], m.p[2]); x1 = Math.max(x1, m.p[0], m.p[2]); y0 = Math.min(y0, m.p[1], m.p[3]); y1 = Math.max(y1, m.p[1], m.p[3]); }
    const caja = { x0: Math.floor(x0) - 40, y0: Math.floor(y0) - 40, x1: Math.ceil(x1) + 40, y1: Math.ceil(y1) + 40 };
    const campo = campoDeVision(e, ev, caja, [queVe(e, yo)], todas.map((f) => queVe(e, f)));
    return fichaVista(campo, ev, el, casillasDe(e, el), !el.altura);
  }
  return null;
}

/** La luz que le da a ese actor en esa escena; null si la escena no tiene la visión encendida o no está en ella. Con que una de sus casillas esté más clara, vale esa. */
export function luzDe(e: Estado, actorId: string, escenaId: string | undefined): Nivel | null {
  const f = escenaId ? fichaDeActor(e, escenaId, actorId) : undefined, ev = f && visionDe(escenaPorId(e, escenaId!));
  if (!f || !ev) return null;
  if (nivelAmbiente(ev.ambiente, segundosDe(e)) === 'brillante') return 'brillante';
  const { ancho, alto } = casillasDe(e, f), m = RADIO_LUZ_MAX / PIES_CASILLA;
  const caja = { x0: Math.floor(f.x - m), y0: Math.floor(f.y - m), x1: Math.ceil(f.x + m), y1: Math.ceil(f.y + m) };
  const campo = campoDeVision(e, ev, caja, [], fichasConActor(e, escenaId).map((x) => queVe(e, x)));
  const niveles: Nivel[] = [];
  for (let x = 0; x < Math.max(1, ancho); x++) for (let y = 0; y < Math.max(1, alto); y++) niveles.push(luzEn(campo, ev, { x: f.x + x + 0.5, y: f.y + y + 0.5 }));
  return (['brillante', 'tenue'] as const).find((n) => niveles.includes(n)) ?? 'oscuridad';
}

/** La luz que le da donde está: en la escena activa o, si no está en ella, en la suya. */
export const luzDondeEsta = (e: Estado, actorId: string): Nivel | null =>
  luzDe(e, actorId, (e.fichas?.find((f) => f.actorId === actorId && f.escenaId === e.mesa?.activa) ?? e.fichas?.find((f) => f.actorId === actorId))?.escenaId);

/** A cuántos pies están en el mapa; 0 si no están los dos. */
function piesEnMapa(e: Estado, observadorId: string, objetivoId: string, escenaId?: string): number {
  const escenas = escenaId ? [escenaId] : (e.fichas ?? []).filter((f) => f.actorId === observadorId).map((f) => f.escenaId);
  const par = escenas.map((id) => [fichaDeActor(e, id, observadorId), fichaDeActor(e, id, objetivoId)] as const).find(([a, b]) => a && b);
  return par ? piesEntre(e, par[0]!, par[1]!) : 0;
}

/** Si a esa distancia le valen la vista ciega o la visión verdadera: ni lo invisible ni las ilusiones le engañan. */
export function sentidoSinOjos(e: Estado, observadorId: string, objetivoId: string, escenaId?: string): 'ciega' | 'verdadera' | null {
  const pies = piesEnMapa(e, observadorId, objetivoId, escenaId), s = sentidosDe(e, observadorId);
  return s.ciega && pies <= s.ciega ? 'ciega' : s.verdadera && pies <= s.verdadera ? 'verdadera' : null;
}

/**
 * Con qué lo percibe aunque sea invisible: vista ciega («can perceive its surroundings without relying on sight»; también
 * estando cegado), visión verdadera («see invisible creatures and objects») o el conjuro Ver invisibilidad. Con su alcance,
 * si los dos están en el mapa. Vacío si con nada.
 */
export function percibeInvisible(e: Estado, observadorId: string, objetivoId: string, escenaId?: string): 'ciega' | 'ojos' | null {
  const sentido = sentidoSinOjos(e, observadorId, objetivoId, escenaId);
  if (sentido) return sentido === 'ciega' ? 'ciega' : 'ojos';
  const pies = piesEnMapa(e, observadorId, objetivoId, escenaId);
  // See Invisibility, y los rasgos que lo dicen en su efecto («Ve lo invisible a 10 pies»)
  const ve = actorDe(e, observadorId)?.efectos.some((ef) => /^see invisibility$/i.test(ef.nombre)
    || ef.modificadores.some((m) => { const x = m.objetivo === 'nota' && /^ve lo invisible(?: a (\d+) pies)?/i.exec(m.texto ?? ''); return !!x && (!x[1] || pies <= Number(x[1])); }));
  return ve ? 'ojos' : null;
}

/**
 * [5e] ¿Puede `observador` ver a `objetivo`? No, si está cegado, si el otro es invisible (y nada lo perfila, como Fuego
 * feérico, ni lo percibe con otro sentido: `percibeInvisible`), si el otro está escondido o, con la visión de la escena encendida, si sus ojos no le alcanzan (`mapa`:
 * false para no mirar las posiciones, cuando una de las dos ya ha cambiado). Para lo que pide «una criatura que ves»:
 * el ataque de oportunidad, el enemigo pegado que estorba un ataque a distancia.
 */
export function leVe(e: Estado, observadorId: string, objetivoId: string, o: { escenaId?: string; mapa?: boolean } = {}): boolean {
  if (observadorId === objetivoId) return true;
  const yo = actorDe(e, observadorId), el = actorDe(e, objetivoId);
  if (!yo || !el) return true;
  const nota = percibeInvisible(e, observadorId, objetivoId, o.escenaId);
  if (nota !== 'ciega' && efectosCondiciones(yo, edicionDeActor(e, observadorId), yo.inmuneCondiciones).activas.includes('cegado')) return false;
  const perfilado = el.efectos.some((ef) => ef.contra?.sinInvisible);
  if (!perfilado && !nota && efectosCondiciones(el, edicionDeActor(e, objetivoId), el.inmuneCondiciones).activas.includes('invisible')) return false;
  if (escondido(e, objetivoId)) return false;
  return o.mapa === false || veA(e, observadorId, objetivoId, o.escenaId) !== false;
}

/**
 * ¿Son el mismo campo? El estado cambia con cada tirada o cada punto de vida, y el campo se vuelve a armar, pero casi
 * siempre sale igual: los polígonos vienen de `poligonoVisible`, que devuelve el mismo array para lo mismo, así que
 * basta mirar si son el mismo. Con el mismo campo, el lienzo no repinta la visión ni se recalcula lo explorado.
 */
export function mismoCampo(a: Campo | null, b: Campo | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.ambiente !== b.ambiente || a.ojos.length !== b.ojos.length || a.luces.length !== b.luces.length) return false;
  const ojos = a.ojos.every((o, i) => {
    const p = b.ojos[i];
    return o.actorId === p.actorId && o.o.x === p.o.x && o.o.y === p.o.y && o.temblor === p.temblor
      && o.vista === p.vista && o.oscuridad === p.oscuridad && o.sinLuz === p.sinLuz;
  });
  return ojos && a.luces.every((l, i) => {
    const m = b.luces[i];
    return l.id === m.id && l.o.x === m.o.x && l.o.y === m.o.y && l.brillante === m.brillante && l.tenue === m.tenue
      && l.color === m.color && l.zona === m.zona && l.cono?.[0] === m.cono?.[0] && l.cono?.[1] === m.cono?.[1];
  });
}

/**
 * ¿Cruza un muro el camino de esta ficha hasta (x, y)? Por su ruta si la trae (las casillas que pisa) o en línea
 * recta. Se mira desde el centro de la ficha; las puertas abiertas dejan pasar.
 */
export function cruzaMuro(e: Estado, f: Ficha, destino: Punto, ruta?: readonly Punto[]): boolean {
  const x = escenaPorId(e, f.escenaId);
  if (!x?.muros?.length) return false;
  const t = casillasDe(e, f);
  const c = (p: Punto) => ({ x: p.x + t.ancho / 2, y: p.y + t.alto / 2 });
  const puntos = [c(f), ...(ruta ?? []).slice(0, 400).map(c), c(destino)];
  return tramoBloqueado(puntos, x.muros, x.abiertas) >= 0;
}

/** El primer paso de una ruta que choca con un muro (-1 si ninguno). `pasos` sin la casilla de salida. */
export function pasoContraMuro(x: Escena | undefined, desde: Punto, pasos: readonly Punto[], tam: { ancho: number; alto: number }): number {
  if (!x?.muros?.length) return -1;
  const c = (p: Punto) => ({ x: p.x + tam.ancho / 2, y: p.y + tam.alto / 2 });
  return tramoBloqueado([c(desde), ...pasos.map(c)], x.muros, x.abiertas);
}

// ── Formas para el lienzo ─────────────────────────────────────────

/**
 * Un polígono de visión (hecho desde `o`, sus esquinas ordenadas por ángulo) recortado a un radio: cada esquina más
 * lejos se acerca a él. Como el polígono ya trae una esquina cada 5°, sale el círculo recortado por los muros.
 */
export function recortarRadio(zona: readonly number[], o: Punto, r: number): number[] {
  const out: number[] = [];
  for (let i = 0; i + 1 < zona.length; i += 2) {
    const dx = zona[i] - o.x, dy = zona[i + 1] - o.y, d = Math.hypot(dx, dy);
    const k = d > r ? r / d : 1;
    out.push(o.x + dx * k, o.y + dy * k);
  }
  return out;
}

/** Un polígono de luz recortado a su cono: el foco y las esquinas que caen dentro, en orden. */
export function recortarCono(zona: readonly number[], o: Punto, [a0, a1]: [number, number]): number[] {
  const norm = (v: number) => ((v % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const ancho = norm(a1 - a0);
  const dentro: { a: number; x: number; y: number }[] = [];
  for (let i = 0; i + 1 < zona.length; i += 2) {
    const a = norm(Math.atan2(zona[i + 1] - o.y, zona[i] - o.x) - a0);
    if (a <= ancho + 1e-9) dentro.push({ a, x: zona[i], y: zona[i + 1] });
  }
  dentro.sort((p, q) => p.a - q.a);
  return [o.x, o.y, ...dentro.flatMap((p) => [p.x, p.y])];
}

/**
 * Lo que ve un jugador, como imagen SVG para `mask-image` (opaco: lo ve; transparente: no), en píxeles del mapa desde
 * (-margen, -margen), como `mascaraVisible` de la niebla. Una ficha medio a oscuras o medio detrás de un muro solo
 * enseña el trozo que se ve: lo que cada ojo ve sin muros en medio y con luz (de día, todo eso; de noche, las luces, la
 * visión en la oscuridad y la vista ciega), más lo que nota el sentido de la vibración. Con el borde difuminado del lienzo.
 */
export function mascaraVision(c: Campo, g: { px: number; ox: number; oy: number }, mundo: { ancho: number; alto: number }, margen: number): string {
  const { px, ox, oy } = g;
  const puntos = (p: readonly number[]) => p.map((v, i) => +(i % 2 ? oy + v * px : ox + v * px).toFixed(1)).join(' ');
  const poligono = (p: readonly number[] | undefined) => (p && p.length >= 6 ? `<polygon points="${puntos(p)}" fill="white"/>` : '');
  const ancho = mundo.ancho + 2 * margen, alto = mundo.alto + 2 * margen;
  // El lienzo difumina la visión 3 píxeles de su textura, que va a esta escala del mapa (Lienzo.ts, pintarVision)
  const k = Math.min(0.35, 2048 / ancho, 2048 / alto);
  const caja = `x="${-margen}" y="${-margen}" width="${ancho}" height="${alto}"`;
  const oscuro = c.ambiente === 'oscuridad';
  const luces = oscuro ? c.luces.map((l) => poligono(l.cono ? recortarCono(l.zona, l.o, l.cono) : l.zona)).join('') : '';
  let recortes = '', formas = '';
  c.ojos.forEach((o, i) => {
    if (o.vista.length < 6) return;
    recortes += `<clipPath id="v${i}" clipPathUnits="userSpaceOnUse"><polygon points="${puntos(o.vista)}"/></clipPath>`;
    const dentro = oscuro ? `${luces}${poligono(o.oscuridad)}${poligono(o.sinLuz)}` : `<rect ${caja} fill="white"/>`;
    formas += `<g clip-path="url(#v${i})">${dentro}</g>`;
    if (o.temblor > 0) formas += `<circle cx="${+(ox + o.o.x * px).toFixed(1)}" cy="${+(oy + o.o.y * px).toFixed(1)}" r="${+(o.temblor * px).toFixed(1)}" fill="white"/>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="${-margen} ${-margen} ${ancho} ${alto}">`
    + `<defs>${recortes}<filter id="d" filterUnits="userSpaceOnUse" ${caja}><feGaussianBlur stdDeviation="${+(3 / k).toFixed(1)}"/></filter></defs>`
    + `<mask id="m" maskUnits="userSpaceOnUse" ${caja}><g filter="url(#d)"><rect ${caja} fill="black"/>${formas}</g></mask>`
    + `<rect ${caja} fill="white" mask="url(#m)"/></svg>`;
}

// ── Lo explorado ──────────────────────────────────────────────────

/** Lo oscuro que queda, en total, lo ya explorado que ahora no se ve. */
export const OSCURO_EXPLORADO = 0.72;
/** Lo que tapa siempre como poco: así lo que se ve ahora se distingue de lo recordado también a oscuras. */
const VELO_MINIMO = 0.4;

/**
 * Cuánto tapa el velo una casilla explorada que ahora no se ve, encima de lo oscuro que ya la deja la escena (`oscuro`,
 * de 0 a 1), para que quede siempre igual de tenue. Fuera de la vista no se pinta ninguna luz: se recuerda el mapa, no
 * que ahora haya una antorcha encendida. De noche, que ya es más oscuro que eso, solo un poco más que lo que sí se ve.
 */
export function veloExplorado(oscuro: number): number {
  return oscuro >= OSCURO_EXPLORADO ? VELO_MINIMO : Math.max(VELO_MINIMO, 1 - (1 - OSCURO_EXPLORADO) / (1 - oscuro));
}

/** Casillas exploradas que recuerda un navegador por escena, como mucho (un mapa de 200 × 200). */
export const EXPLORADAS_MAX = 40_000;

/**
 * Las casillas que quien mira ve ahora (su centro, con luz o con sus sentidos), como «x,y». Solo se miran las que caen
 * dentro del polígono de algún ojo: lo demás no se ve seguro.
 */
export function casillasVistas(c: Campo, ev: EscenaVision, caja: Caja): string[] {
  const out = new Set<string>();
  for (const ojo of c.ojos) {
    const p = ojo.vista;
    if (p.length < 6) continue;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i + 1 < p.length; i += 2) {
      x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
    }
    const desdeX = Math.max(Math.floor(caja.x0), Math.floor(x0)), hastaX = Math.min(Math.ceil(caja.x1), Math.ceil(x1));
    const desdeY = Math.max(Math.floor(caja.y0), Math.floor(y0)), hastaY = Math.min(Math.ceil(caja.y1), Math.ceil(y1));
    for (let y = desdeY; y < hastaY; y++) {
      for (let x = desdeX; x < hastaX; x++) {
        const k = `${x},${y}`;
        if (out.has(k) || !dentroDePoligono(p, x + 0.5, y + 0.5)) continue;
        if (vistoEn(c, ev, { x: x + 0.5, y: y + 0.5 }) !== 'no') out.add(k);
        if (out.size >= EXPLORADAS_MAX) return [...out];
      }
    }
  }
  return [...out];
}

/** Junta lo explorado con lo visto ahora (null si no hay nada nuevo). */
export function juntarExploradas(antes: ReadonlySet<string>, vistas: readonly string[]): Set<string> | null {
  const nuevas = vistas.filter((k) => !antes.has(k));
  if (!nuevas.length || antes.size >= EXPLORADAS_MAX) return null;
  const s = new Set(antes);
  for (const k of nuevas) { if (s.size >= EXPLORADAS_MAX) break; s.add(k); }
  return s;
}
