// Apuntar en el tablero (M-6, diseno/Combate.dc.html §4): lo que el mapa sabe de un ataque con arma antes de tirarlo.
// La distancia entre las dos fichas, si el arma llega (cuerpo a cuerpo, o normal y largo si se lanza o dispara), la
// desventaja por distancia o por tener un enemigo pegado, la cobertura que dan los muros (M-7) y la probabilidad de
// acertar. Puro: lo usan la barra de mano (antes de tirar) y el registro (la cobertura sube la CA).
//
// [5e, las dos ediciones] Cobertura en cuadrícula (DMG 2014, p. 251; DMG 2024, «Cover»): desde una esquina del espacio
// de quien ataca se trazan líneas a las cuatro esquinas de una casilla del objetivo (quien ataca elige las que más le
// convienen). Una o dos tapadas: media (+2 a la CA); tres: tres cuartos (+5); las cuatro: total (no se le puede
// apuntar). Solo tapan los muros que paran el paso (también las ventanas: son troneras); las criaturas en medio, no.

import { defensaMultiple, porLaFuria } from './opcionesMapa';
import { desventajaAlSol } from './sol';
import { ATAQUE_TEMERARIO } from './reglas';
import { actorDe, claveCondicion, rasgosDe, type Actor } from './actor';
import { agarradoPor } from './agarres';
import type { AlcanceArma } from './alcances';
import { condicionDe, defCondicion, efectosCondiciones, reglaDe, type IdCondicion } from './condiciones';
import { combinarModos, type Modo } from './dados';
import { economiaDe, escondido, esquiva } from './economia';
import { edicionDeActor } from './ediciones';
import { escena as escenaPorId } from './escenas';
import { casillasDe, fichaDeActor, fichasVivas, type Ficha } from './fichas';
import { mediaCoberturaDe } from './mediaCobertura';
import { auraVentaja, enManada, modoPorRasgos, porSorpresa, type Sorpresa } from './rasgosCriatura';
import { distanciaEntre, hostiles } from './movimiento';
import { corte, pasoDe, type Abiertas, type Muro } from './muros';
import { primerNombre } from './reglas';
import { incapaz } from './pruebasActor';
import { BALUARTE_MORTAL, DE_OTRO_PLANO, PUREZA, rasgoDe, sinVentajaContra } from './pasivasNivel';
import { tiroSinEstorbos } from './pasivas';
import { activosDe } from './efectos';
import { atacadoConDesventaja } from './defensaCriatura';
import { ELEMENTALES, esDesplazamiento, idApagada, modsDeObjeto } from './pasivasObjeto';
import { alertaSinVer, doteDe } from './pasivasDote';
import { reglasMesaDe } from './reglasMesa';
import { norm } from './texto';
import { tipoDeActor, type TipoCriatura } from './tiposCriatura';
import { leVe, percibeInvisible, veA } from './visionMesa';
import type { Estado } from './tipos';

/** Media (+2), tres cuartos (+5) o total (no hay por dónde). */
export type Cobertura = 0 | 2 | 5 | 'total';

export const NOMBRE_COBERTURA: Record<Exclude<Cobertura, 0>, string> = { 2: 'media cobertura', 5: 'tres cuartos de cobertura', total: 'cobertura total' };

type Huella = { x: number; y: number; ancho: number; alto: number };

const EPS = 1e-6;
/** Casillas del objetivo que se miran como mucho (una ficha enorme no dispara la cuenta). */
const CASILLAS_MAX = 64;

/** ¿Tapa algún muro la línea de a a b? Tocar un muro justo en un extremo (la ficha pegada a la pared) no tapa. */
function tapada(ax: number, ay: number, bx: number, by: number, muros: readonly Muro[], abiertas: Abiertas): boolean {
  for (const m of muros) {
    if (pasoDe(m, 'mueve', abiertas) !== 'para') continue;
    const t = corte(ax, ay, bx, by, m.p);
    if (t !== null && t > EPS && t < 1 - EPS) return true;
  }
  return false;
}

/** Las casillas (o la media casilla de una ficha diminuta) que ocupa una huella. */
function casillas(h: Huella): Huella[] {
  const lado = Math.min(1, h.ancho, h.alto);
  const res: Huella[] = [];
  for (let y = h.y; y < h.y + h.alto - EPS; y += lado) {
    for (let x = h.x; x < h.x + h.ancho - EPS; x += lado) res.push({ x, y, ancho: lado, alto: lado });
  }
  if (res.length <= CASILLAS_MAX) return res;
  // Una ficha enorme: unas cuantas repartidas por toda ella
  const paso = res.length / CASILLAS_MAX;
  return Array.from({ length: CASILLAS_MAX }, (_, i) => res[Math.floor(i * paso)]);
}

/**
 * Las esquinas, un pelín hacia dentro: una ficha justo detrás de una pared (sus esquinas de delante encima de ella)
 * queda tapada del todo, y una pegada a la pared por su otro lado no se tapa a sí misma.
 */
const DENTRO = 0.02;
const esquinas = (h: Huella): [number, number][] => {
  const x0 = h.x + DENTRO, y0 = h.y + DENTRO, x1 = h.x + h.ancho - DENTRO, y1 = h.y + h.alto - DENTRO;
  return [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
};

/**
 * La cobertura del objetivo `b` frente a quien ataca desde `a`, por los muros (en casillas de la escena). Los muros de
 * terreno (matorrales, rocas sueltas) son obstáculos bajos: como mucho, media cobertura, como un murete o un mueble.
 */
export function coberturaEntre(muros: readonly Muro[] | undefined, abiertas: Abiertas, a: Huella, b: Huella): Cobertura {
  // Solo cuentan los muros que pasan cerca de las dos fichas
  const x0 = Math.min(a.x, b.x) - EPS, y0 = Math.min(a.y, b.y) - EPS;
  const x1 = Math.max(a.x + a.ancho, b.x + b.ancho) + EPS, y1 = Math.max(a.y + a.alto, b.y + b.alto) + EPS;
  const cerca = (muros ?? []).filter(({ p }) => Math.max(p[0], p[2]) >= x0 && Math.min(p[0], p[2]) <= x1 && Math.max(p[1], p[3]) >= y0 && Math.min(p[1], p[3]) <= y1);
  const solidos = cerca.filter((m) => m.tipo !== 'terreno'), bajos = cerca.filter((m) => m.tipo === 'terreno');
  const c = cubrir(solidos, abiertas, a, b);
  return c === 0 && cubrir(bajos, abiertas, a, b) !== 0 ? 2 : c;
}

function cubrir(cerca: readonly Muro[], abiertas: Abiertas, a: Huella, b: Huella): Cobertura {
  if (!cerca.length) return 0;
  let mejor = 4;
  for (const [ax, ay] of esquinas(a)) {
    for (const c of casillas(b)) {
      let n = 0;
      for (const [bx, by] of esquinas(c)) if (tapada(ax, ay, bx, by, cerca, abiertas) && ++n >= mejor) break;
      mejor = Math.min(mejor, n);
      if (!mejor) return 0;
    }
  }
  return mejor >= 4 ? 'total' : mejor === 3 ? 5 : 2;
}

/** La huella de una ficha (dónde está y lo que ocupa), en casillas. */
const huella = (e: Estado, f: Ficha): Huella => ({ x: f.x, y: f.y, ...casillasDe(e, f) });

/** Pies entre dos fichas, como se mide el alcance: la cuadrícula con su regla de diagonales y, si vuelan, la altura. */
export function piesEntre(e: Estado, a: Ficha, b: Ficha): number {
  const horizontal = distanciaEntre(huella(e, a), huella(e, b), reglasMesaDe(e).diagonales);
  const vertical = Math.abs((a.altura ?? 0) - (b.altura ?? 0));
  return vertical ? Math.round(Math.hypot(horizontal, vertical)) : horizontal;
}

/** Puede hacer algo: en pie y sin nada que lo incapacite. */
function enPie(e: Estado, actorId: string): boolean {
  const x = actorDe(e, actorId);
  if (!x || x.pvActual <= 0) return false;
  const ed = edicionDeActor(e, actorId);
  return !x.condiciones.some((c) => { const id = condicionDe(c); return !!id && !!reglaDe(id, ed).mecanica.incapacitado; });
}

export interface Contra { vent: string[]; desv: string[]; autoCrit: boolean; /** Por qué nadie le ataca con ventaja, ni con la suya propia (Elusive). */ sinVentaja?: string; /** La ayuda de un aliado que se gasta con este ataque. */ ayuda?: string }

/** [5e] Pack Tactics: un aliado suyo que puede actuar está a 5 pies del objetivo. Sin los dos en el mapa no se sabe. */
export function aliadoPegado(e: Estado, id: string, objetivoId: string, escenaId = e.mesa?.activa): boolean {
  const el = escenaId ? fichaDeActor(e, escenaId, objetivoId) : undefined;
  return !!el && fichasVivas(e, escenaId!).some((f) => f.actorId !== id && f.actorId !== objetivoId && !hostiles(e, id, f.actorId) && enPie(e, f.actorId) && piesEntre(e, f, el) <= 5);
}

/** Si el objetivo aún no ha tenido un turno en el combate y si le han sorprendido (en 2014 lo está hasta que acaba la primera ronda). */
export function sorpresaDe(e: Estado, objetivoId: string): Sorpresa | null {
  const enc = e.encuentro, puesto = enc?.activo ? enc.orden.find((x) => x.id === objetivoId) : undefined;
  return puesto ? { ronda: enc!.ronda, sinTurno: enc!.inicios?.[objetivoId] === undefined && enc!.turno !== objetivoId, sorprendido: !!puesto.sorprendido && enc!.ronda === 1 } : null;
}

/** [2024] Aura of Authority y Marshal Undead: la de un aliado que puede actuar, si está dentro (en sus ataques y sus salvaciones). */
export function auraDeMando(e: Estado, actorId: string, escenaId = e.mesa?.activa): string | null {
  const mia = escenaId ? fichaDeActor(e, escenaId, actorId) : undefined;
  if (!mia) return null;
  for (const f of fichasVivas(e, escenaId!)) {
    const aura = auraVentaja(rasgosDe(e, f.actorId));
    if (!aura || (f.actorId === actorId ? !aura.aSiMismo : hostiles(e, f.actorId, actorId)) || !enPie(e, f.actorId)) continue;
    if (aura.noMuertos && tipoDeActor(e, actorId) !== 'muerto viviente') continue;
    if (piesEntre(e, f, mia) <= aura.pies) return aura.nombre;
  }
  return null;
}

/** [5e] Quien ha Ayudado contra ese objetivo a un bando que no es el suyo, si nadie lo ha aprovechado aún (dura hasta su turno). */
function ayudaContra(e: Estado, atacanteId: string, objetivoId: string): { id: string; de: string } | null {
  if (!e.encuentro?.activo || !hostiles(e, atacanteId, objetivoId)) return null;
  for (const { id } of e.encuentro.orden) {
    const a = id === atacanteId ? undefined : economiaDe(e, id).ayuda;
    if (!a || a.objetivo !== objetivoId || hostiles(e, id, atacanteId)) continue;
    if ((e.registro ?? []).some((x) => (x.tipo === 'tirada' ? x.ayuda : x.tipo === 'lanzamiento' ? x.lanzamiento.ayuda : undefined) === a.id)) continue;
    const quien = actorDe(e, id);
    if (quien && quien.pvActual > 0) return { id: a.id, de: quien.tipo === 'personaje' ? primerNombre(quien.nombre) : quien.nombre };
  }
  return null;
}

/** Las criaturas de las que habla una nota: «Celestiales, elementales… y muertos vivientes te atacan con desventaja». */
const TIPOS_NOTA: [RegExp, TipoCriatura][] = [
  [/aberraciones/, 'aberracion'], [/celestiales/, 'celestial'], [/elementales/, 'elemental'], [/feericos/, 'feerico'], [/infernales/, 'infernal'], [/muertos vivientes/, 'muerto viviente'],
];
/** ¿Dice esa nota que a quien la lleva se le ataca con desventaja, y le toca a ese atacante? */
function protegeDe(e: Estado, texto: string, atacante: string | undefined, o?: { cac: boolean; pies?: number; conjuro?: boolean }): boolean {
  const n = norm(texto);
  // Investiture of Wind, Warding Wind (XGE): solo los ataques a distancia con arma; con «desde mas de 10 pies», los que cruzan el viento
  const dist = /^los ataques a distancia con arma contra (?:el|ella|ti) tienen desventaja(?: desde mas de (\d+) pies)?/.exec(n);
  if (dist) return !!o && !o.cac && !o.conjuro && !(dist[1] && o.pies !== undefined && o.pies <= Number(dist[1]));
  if (/^(?:le|te) atacan con desventaja|^los ataques contra (?:el|ella|ti) tienen desventaja/.test(n)) return true;
  if (!atacante || !/(?:le|te) atacan con desventaja/.test(n) || /^invisible/.test(n)) return false;
  const tipos = TIPOS_NOTA.flatMap(([re, t]) => (re.test(n) ? [t] : []));
  const suyo = tipoDeActor(e, atacante);
  return !!suyo && tipos.includes(suyo as TipoCriatura);
}

/**
 * [5e] Lo que da el objetivo a quien le ataca, sea quien sea y con lo que sea: sus condiciones y si está esquivando.
 * `atacante`: quién ataca, por si un aliado le ayuda, está agarrado por otro o no se ven (con la visión de la escena). `pies`: a cuántos está; sin saberlo, derribado se mira por si el ataque es cuerpo a cuerpo, y nada es crítico solo.
 */
export function contraObjetivo(e: Estado, objetivoId: string, o: { cac: boolean; pies?: number; atacante?: string; escenaId?: string; conjuro?: boolean }): Contra {
  const r: Contra = { vent: [], desv: [], autoCrit: false };
  let critico = false;
  const a = actorDe(e, objetivoId);
  if (!a) return r;
  const ids = new Set(efectosCondiciones(a, edicionDeActor(e, objetivoId), a.inmuneCondiciones).activas);
  const nombre = (id: IdCondicion) => `${a.nombre}: ${defCondicion(id).nombre.toLowerCase()}`;
  for (const id of ['cegado', 'apresado', 'paralizado', 'aturdido', 'inconsciente', 'petrificado'] as const) if (ids.has(id)) r.vent.push(nombre(id));
  // Inconsciente también es estar en el suelo (su regla lo derriba), aunque nadie haya marcado Derribado a mano: a más
  // de 5 pies, la ventaja de inconsciente y la desventaja de derribado se anulan
  const ed = edicionDeActor(e, objetivoId);
  if (ids.has('derribado') || [...ids].some((id) => reglaDe(id, ed).mecanica.derribado)) ((o.pies === undefined ? o.cac : o.pies <= 5) ? r.vent : r.desv).push(nombre('derribado'));
  // Una luz que lo perfila (Fuego feérico): ser invisible no le vale
  const perfilado = a.efectos.some((ef) => ef.contra?.sinInvisible);
  if (ids.has('invisible') && !perfilado && !(o.atacante && percibeInvisible(e, o.atacante, objetivoId, o.escenaId))) r.desv.push(nombre('invisible'));
  for (const ef of a.efectos) if (ef.contra?.deTodos && ef.contra.ventaja) r.vent.push(ef.nombre);
  if (esquiva(e, objetivoId)) r.desv.push(`${a.nombre}: esquivando`);
  if (escondido(e, objetivoId)) r.desv.push(`${a.nombre}: no se le ve`);
  // Lo que hace que le ataquen con desventaja (Blur, Foresight, el aura de vorágine) o solo a ciertos tipos (Protection from Evil and Good)
  for (const ef of a.efectos) if (ef.modificadores.some((m) => m.objetivo === 'nota' && protegeDe(e, m.texto ?? '', o.atacante, o))) r.desv.push(ef.nombre);
  const pj = e.personajes.find((p) => p.id === objetivoId);
  // Ring of Elemental Command (2024): «Elementals… have Disadvantage on attack rolls against you». Los de 2014, solo los de su plano: nota
  const anillo = pj && activosDe(e, pj.id).find((x) => modsDeObjeto(x).some((m) => m.objetivo === 'nota' && m.texto === ELEMENTALES && protegeDe(e, ELEMENTALES, o.atacante)));
  if (anillo) r.desv.push(anillo.nombre);
  // Displacement, Blurred Movement, Diabolic Ward: los de una criatura (defensaCriatura.ts)
  const borrosa = atacadoConDesventaja(e, objetivoId, !!o.conjuro);
  if (borrosa) r.desv.push(borrosa);
  // Cloak of Displacement: hasta que recibe daño; no si no puede moverse
  const capa = pj && !['incapacitado', 'paralizado', 'aturdido', 'inconsciente', 'petrificado', 'apresado', 'agarrado'].some((c) => ids.has(c as IdCondicion)) && !a.efectos.some((ef) => ef.id === idApagada(pj.id)) ? activosDe(e, pj.id).find(esDesplazamiento) : undefined;
  if (capa) r.desv.push(capa.nombre);
  const pureza = pj && rasgoDe(pj, /^purity of spirit$/);
  if (pureza && protegeDe(e, PUREZA, o.atacante)) r.desv.push(pureza.nombre);
  // Ataque temerario: quien lo usó recibe los ataques con ventaja hasta su próximo turno
  if ((e.personajes.find((p) => p.id === objetivoId)?.efectos ?? []).some((ef) => ef.nombre === ATAQUE_TEMERARIO)) r.vent.push(`${a.nombre}: ataque temerario`);
  const yo = o.atacante ? actorDe(e, o.atacante) : null;
  if (yo) {
    if (escondido(e, yo.id)) r.vent.push('no le ven');
    const sol = desventajaAlSol(e, yo.id, o.escenaId, objetivoId);
    if (sol) r.desv.push(sol);
    // Las marcas de los rasgos: ventaja contra quien uno marcó (Voto de enemistad) y la desventaja del marcado contra él
    for (const ef of a.efectos) if (ef.lanzadorId === yo.id && ef.contra?.ventaja && !ef.contra.deTodos) r.vent.push(ef.nombre);
    for (const ef of yo.efectos) if (ef.lanzadorId === objetivoId && ef.contra?.desventajaSuya) r.desv.push(ef.nombre);
    // Los rasgos de una criatura (o de la bestia de una forma): Pack Tactics, Blood Frenzy, ensangrentada… (rasgosCriatura.ts)
    const suyos = rasgosDe(e, yo.id);
    const manada = enManada(suyos);
    if (manada && aliadoPegado(e, yo.id, objetivoId, o.escenaId)) r.vent.push(manada);
    const modo = modoPorRasgos(suyos, { cac: o.cac, yo, objetivo: a, asustado: ids.has('asustado'), agarrado: agarradoPor(e, objetivoId)?.origen === yo.id, ...(o.pies !== undefined ? { pies: o.pies } : {}) });
    r.vent.push(...modo.vent);
    r.desv.push(...modo.desv);
    // Quien golpea antes de que nadie reaccione: Assassinate y Ambusher de las criaturas, y el asesino
    const sorpresa = sorpresaDe(e, objetivoId);
    if (sorpresa) {
      const x = porSorpresa(suyos, sorpresa);
      r.vent.push(...x.vent);
      critico = x.critico;
      const asesino = e.personajes.find((p) => p.id === yo.id), h = asesino && rasgoDe(asesino, /^assassinate$/);
      if (h) {
        // [2014] «any creature that hasn't taken a turn in the combat yet… any hit you score against a creature that is surprised is a critical hit» · [2024] solo la primera ronda, sin crítico
        const de2014 = edicionDeActor(e, yo.id) !== '2024';
        if (sorpresa.sinTurno && (de2014 || sorpresa.ronda === 1)) r.vent.push(h.nombre);
        if (de2014 && sorpresa.sorprendido) critico = true;
      }
    }
    const mando = auraDeMando(e, yo.id, o.escenaId);
    if (mando) r.vent.push(mando);
    // [2024] Precise Hunter: «advantage on attack rolls against the creature currently marked by your Hunter's Mark»
    const caza = e.personajes.find((p) => p.id === yo.id);
    const preciso = caza && rasgoDe(caza, /^precise hunter$/);
    if (preciso && a.efectos.some((ef) => ef.lanzadorId === yo.id && /^hunter's mark/.test(norm(ef.nombre)))) r.vent.push(preciso.nombre);
    // [5e, las dos ediciones] Grappler: «You have advantage on attack rolls against a creature you are grappling»
    const luchador = caza?.habilidades?.find((h) => !h.conjuro && norm(h.nombre) === 'grappler');
    if (luchador && agarradoPor(e, objetivoId)?.origen === yo.id) r.vent.push(luchador.nombre);
    // [2024] Street Justice: «Your allies have Advantage on attack rolls against a creature Grappled by you»
    const quienAgarra = caza && agarradoPor(e, objetivoId)?.origen, preso = quienAgarra && quienAgarra !== yo.id ? e.personajes.find((p) => p.id === quienAgarra) : undefined;
    const presa24 = preso && doteDe(preso, /^street justice$/);
    if (presa24) r.vent.push(`${presa24.nombre} (${primerNombre(preso.nombre)})`);
    // [2024] Treacherous Allure: «Advantage on attack rolls against creatures with the Charmed condition»
    const traicion = caza && ids.has('hechizado') ? doteDe(caza, /^treacherous allure$/) : undefined;
    if (traicion) r.vent.push(traicion.nombre);
    // [2014] Mortal Bulwark: «advantage on attack rolls against aberrations, celestials, elementals, fey, and fiends»
    if (caza?.efectos?.some((x) => x.nombre === BALUARTE_MORTAL) && DE_OTRO_PLANO.has(tipoDeActor(e, objetivoId) ?? '')) r.vent.push(BALUARTE_MORTAL);
    // El lobo, el oso y el león de los bárbaros en Furia que estén al lado
    const furia = porLaFuria(e, yo.id, objetivoId, { cac: o.cac, ...(o.escenaId ? { escenaId: o.escenaId } : {}) });
    r.vent.push(...furia.vent);
    r.desv.push(...furia.desv);
    const multiple = defensaMultiple(e, objetivoId, yo.id);
    if (multiple?.ed === '2024') r.desv.push(multiple.nombre);
    // Duelo obligado: contra cualquiera que no sea quien le retó
    for (const ef of yo.efectos) if (ef.contra?.desventajaOtros && ef.lanzadorId !== objetivoId) r.desv.push(ef.nombre);
    // [5e] Con la visión de la escena: atacar a quien no ves, con desventaja; a quien no te ve, con ventaja (no se
    // repite lo que ya dicen cegado, invisible o escondido)
    const mias = new Set(efectosCondiciones(yo, edicionDeActor(e, yo.id), yo.inmuneCondiciones).activas);
    if (!ids.has('invisible') && !mias.has('cegado') && veA(e, yo.id, objetivoId, o.escenaId) === false) r.desv.push(`no ve a ${a.nombre}`);
    if (!escondido(e, yo.id) && !mias.has('invisible') && !ids.has('cegado') && veA(e, objetivoId, yo.id, o.escenaId) === false) r.vent.push(`${a.nombre} no le ve`);
    const ayuda = ayudaContra(e, yo.id, objetivoId);
    if (ayuda) { r.vent.push(`ayuda de ${ayuda.de}`); r.ayuda = ayuda.id; }
    // [2024] Agarrado: desventaja contra cualquiera que no sea quien le agarra (si se sabe quién es)
    const presa = edicionDeActor(e, yo.id) === '2024' ? yo.condiciones.find((c) => condicionDe(c) === 'agarrado') : undefined;
    const origen = presa && yo.detalleCondiciones[claveCondicion(presa)]?.origen;
    if (origen && origen !== objetivoId) r.desv.push('agarrado por otro');
  }
  // [2014] Alert: «Other creatures don't gain advantage on attack rolls against you as a result of being unseen by you»
  if (pj && yo && r.vent.length && alertaSinVer(pj)) r.vent = r.vent.filter((x) => x !== 'no le ven' && x !== `${a.nombre} no le ve`);
  // [5e] Elusive, Trance of Order: nadie le ataca con ventaja (la desventaja sigue contando)
  const esquivo = pj ? sinVentajaContra(pj, incapaz(e, objetivoId)) : null;
  if (esquivo) { r.vent = []; r.sinVentaja = `${a.nombre}: ${esquivo}`; }
  r.autoCrit = critico || o.pies !== undefined && o.pies <= 5 && (ids.has('paralizado') || ids.has('inconsciente'));
  return r;
}

/** La CA de más que tiene solo contra ataques cuerpo a cuerpo (la Parada de Duelista defensivo en 2024). */
export const caCuerpoACuerpo = (a: Pick<Actor, 'efectos'>) => a.efectos.flatMap((ef) => ef.modificadores).reduce((s, m) => s + (m.objetivo === 'ca:cac' ? m.valor ?? 0 : 0), 0);
/** La CA de más según el ataque: cuerpo a cuerpo (Parada de 2024) o a distancia (Arrow-Catching Shield). */
export const caPorAlcance = (a: Pick<Actor, 'efectos' | 'caDistancia'>, cac: boolean) => (cac ? caCuerpoACuerpo(a) : a.caDistancia ?? 0);

/** «Ventaja (Lobo: derribado)», lo que se apunta en la tirada y en la ficha del arma. Vacío si no cambia nada. */
export function textoContra(c: { vent: readonly string[]; desv: readonly string[]; autoCrit?: boolean }): string {
  return [
    c.vent.length ? `Ventaja (${c.vent.join(', ')})` : '', c.desv.length ? `Desventaja (${c.desv.join(', ')})` : '',
    c.vent.length && c.desv.length ? 'se anulan' : '', c.autoCrit ? 'Si impacta, es crítico' : '',
  ].filter(Boolean).join(' · ');
}

export interface Apunte {
  /** Pies hasta el objetivo. */
  pies: number;
  /** Si el ataque es cuerpo a cuerpo (dentro de su alcance) o a distancia (se lanza o se dispara). */
  forma: 'cuerpo' | 'distancia';
  /** Lo que sale de la distancia, de un enemigo pegado y de cómo está el objetivo (sin lo de la hoja, que ya lleva el arma). */
  modo?: Modo;
  /** Por qué es con desventaja: «a más de 80 pies», «con un enemigo a 5 pies», «Lobo esquivando». */
  motivos: string[];
  /** Por qué es con ventaja: «Lobo derribado». */
  vent: string[];
  /** Si impacta, es crítico: paralizado o inconsciente a 5 pies. */
  autoCrit?: true;
  /** La ayuda de un aliado que se gasta con este ataque. */
  ayuda?: string;
  cobertura: Cobertura;
  /** Si no sale de él: «tu eco». */
  desde?: string;
  /** Por qué no se puede: fuera de alcance o detrás de cobertura total. */
  motivoNo?: string;
}

/**
 * El único enemigo en pie al que llega un arma cuerpo a cuerpo: entonces no hay nada que elegir y el ataque va a él.
 * null si hay varios, ninguno, o el arma también se lanza o se dispara (podría ir a cualquiera). `ve`: los que ve quien
 * ataca; con uno escondido cerca no se decide por él.
 */
export function unicoEnemigoAlAlcance(e: Estado, escenaId: string, atacanteId: string, alcance: AlcanceArma | undefined, ve: (actorId: string) => boolean): string | null {
  const alc = alcance ?? { cuerpo: 5 };
  if (alc.normal !== undefined) return null;
  const l = fichasVivas(e, escenaId).filter((f) => f.actorId !== atacanteId && ve(f.actorId) && hostiles(e, atacanteId, f.actorId)
    && !actorDe(e, f.actorId)?.caido && !!apuntarArma(e, escenaId, atacanteId, f.actorId, alc) && !apuntarArma(e, escenaId, atacanteId, f.actorId, alc)?.motivoNo);
  return l.length === 1 ? l[0].actorId : null;
}

/**
 * Lo que dice el mapa de atacar a `objetivoId` con un arma de este alcance. null si alguno de los dos no está en el
 * tablero de esa escena (entonces el ataque va como antes, sin mirar distancias).
 */
export function apuntarArma(e: Estado, escenaId: string | undefined, atacanteId: string, objetivoId: string, alcance: AlcanceArma | undefined, arma = 'el arma', conjuro = false): Apunte | null {
  const suyo = apuntarDesde(e, escenaId, atacanteId, atacanteId, objetivoId, alcance, arma, conjuro);
  if (!suyo?.motivoNo || conjuro) return suyo;
  // [EGW] Manifest Echo: los ataques de su acción de Atacar pueden salir de su sitio o del de su eco
  const eco = e.personajes.find((p) => p.id === atacanteId)?.efectos?.find((ef) => ef.invoca?.clave === CLAVE_ECO);
  for (const i of eco ? e.instancias ?? [] : []) {
    if (i.invocada?.efectoId !== eco!.id || i.pvActual <= 0 || i.id === objetivoId) continue;
    const x = apuntarDesde(e, escenaId, atacanteId, i.id, objetivoId, alcance, arma, conjuro);
    if (x && !x.motivoNo) return { ...x, desde: 'tu eco' };
  }
  return suyo;
}

/** La ficha del eco (companeros.ts), por su clave: importarla de allí daría la vuelta. */
const CLAVE_ECO = 'echo|egw';

/** `origenId`: de quién es el sitio desde el que se mide (él mismo o su eco). */
function apuntarDesde(e: Estado, escenaId: string | undefined, atacanteId: string, origenId: string, objetivoId: string, alcance: AlcanceArma | undefined, arma: string, conjuro: boolean): Apunte | null {
  if (!escenaId || atacanteId === objetivoId) return null;
  const fa = fichaDeActor(e, escenaId, origenId), fb = fichaDeActor(e, escenaId, objetivoId);
  if (!fa || !fb) return null;
  const pies = piesEntre(e, fa, fb);
  const x = escenaPorId(e, escenaId);
  // Lo que sus dotes de tiro quitan de en medio (Sharpshooter, Crossbow Expert, Spell Sniper…)
  const tiro = tiroSinEstorbos(e.personajes.find((p) => p.id === atacanteId), edicionDeActor(e, atacanteId), { arma, conjuro, lanzada: !conjuro && (alcance?.cuerpo !== undefined || /dart|dardo/i.test(arma)), armaCac: !conjuro && alcance?.cuerpo !== undefined });
  let cobertura = coberturaEntre(x?.muros, x?.abiertas, huella(e, fa), huella(e, fb));
  // La que da un rasgo a su alrededor (Twilight Shroud, Fortified Position…): no se suma a la de un muro
  if (cobertura === 0 && mediaCoberturaDe(e, objetivoId, escenaId)) cobertura = 2;
  const alc = alcance ?? { cuerpo: 5 };
  const motivos: string[] = [];
  let forma: Apunte['forma'], motivoNo: string | undefined;
  if (alc.cuerpo !== undefined && pies <= alc.cuerpo) forma = 'cuerpo';
  else if (alc.normal !== undefined) {
    forma = 'distancia';
    const largo = alc.largo ?? alc.normal;
    if (pies > largo) motivoNo = `Está a ${pies} pies y ${arma} llega a ${largo}`;
    else if (pies > alc.normal && !tiro.lejos) { motivos.push(`a más de ${alc.normal} pies`); }
    // [5e] Atacar a distancia con un enemigo que te ve a 5 pies (y puede actuar) es con desventaja: 2014 «within 5 feet
    // of a hostile creature who can see you and who isn't incapacitated»; 2024 «within 5 feet of an enemy that can see you
    // and that doesn't have the Incapacitated condition»
    if (!motivoNo) {
      const teVe = (id: string) => leVe(e, id, atacanteId, { escenaId });
      const pegado = fichasVivas(e, escenaId).some((f) => f.id !== fa.id && f.actorId !== objetivoId && hostiles(e, atacanteId, f.actorId) && enPie(e, f.actorId) && piesEntre(e, fa, f) <= 5 && teVe(f.actorId))
        || (hostiles(e, atacanteId, objetivoId) && enPie(e, objetivoId) && pies <= 5 && teVe(objetivoId));
      if (pegado && !tiro.pegado) { motivos.push('con un enemigo a 5 pies'); }
    }
  } else {
    forma = 'cuerpo';
    motivoNo = `Está a ${pies} pies y ${arma} llega a ${alc.cuerpo ?? 5}`;
  }
  if (forma === 'distancia' && tiro.cobertura && cobertura !== 'total') cobertura = 0;
  if (!motivoNo && cobertura === 'total') motivoNo = 'Tiene cobertura total: no hay línea hasta él';
  const contra = contraObjetivo(e, objetivoId, { cac: forma === 'cuerpo', pies, atacante: atacanteId, escenaId, conjuro });
  motivos.push(...contra.desv);
  const modo = combinarModos(contra.vent.length ? 'ventaja' : undefined, motivos.length ? 'desventaja' : undefined);
  return { pies, forma, ...(modo ? { modo } : {}), motivos, vent: contra.vent, ...(contra.autoCrit ? { autoCrit: true as const } : {}), ...(contra.ayuda ? { ayuda: contra.ayuda } : {}), cobertura, ...(motivoNo ? { motivoNo } : {}) };
}

type Fuente = Modo | undefined;
/** De dónde sale cada modo. Van sueltas: con una ventaja y dos desventajas la tirada es normal, no con desventaja [5e]. */
export const fuentesApunte = (c: { vent: readonly string[]; motivos: readonly string[] } | null | undefined): Fuente[] =>
  [c?.vent.length ? 'ventaja' : undefined, c?.motivos.length ? 'desventaja' : undefined];

/** El modo final de la tirada: el que eligió quien tira (null: normal a la fuerza) o los de la hoja, más los del mapa. */
export function modoConMapa(elegido: Modo | null | undefined, deHoja: Fuente | Fuente[], ...mapa: Fuente[]): Modo | null {
  const base = elegido === undefined ? [deHoja].flat() : [elegido ?? undefined];
  return combinarModos(...base, ...mapa) ?? null;
}

/** El bono que la cobertura suma a la CA (la total no se puede atacar: 0 aquí). */
export const bonoCobertura = (c: Cobertura | undefined): number => (c === 2 || c === 5 ? c : 0);

/** Lo que suman los dados de un bono («1d4» de Bendición, «-1d4» de Perdición): reparto de probabilidades por total. */
function repartoDados(dados: readonly string[]): Map<number, number> {
  let r = new Map<number, number>([[0, 1]]);
  for (const d of dados) {
    const m = d.replace(/\s/g, '').match(/^([+-])?(\d*)d(\d+)$/i);
    if (!m) continue;
    const signo = m[1] === '-' ? -1 : 1, n = Math.min(10, Number(m[2] || 1)), caras = Math.min(100, Number(m[3]));
    for (let k = 0; k < n; k++) {
      const s = new Map<number, number>();
      for (const [v, p] of r) for (let c = 1; c <= caras; c++) s.set(v + signo * c, (s.get(v + signo * c) ?? 0) + p / caras);
      r = s;
    }
  }
  return r;
}

/**
 * [5e] La probabilidad de acertar (0 a 1): 1d20 + bono (y sus dados) contra la CA. Un 20 natural (o desde `critMin`)
 * acierta siempre y un 1 natural falla siempre. Con ventaja cuenta el mejor de dos (de tres, con Elven Accuracy); con desventaja, el peor.
 */
export function probabilidadAcierto(bono: number, ca: number, o: { modo?: Modo | null; critMin?: number; tresD20?: boolean; dados?: readonly string[] } = {}): number {
  const critMin = Math.max(2, Math.min(20, o.critMin ?? 20));
  const reparto = repartoDados(o.dados ?? []);
  let p = 0;
  for (let d = 2; d <= 20; d++) {
    if (d >= critMin) { p += 1 / 20; continue; }
    let llega = 0;
    for (const [v, q] of reparto) if (d + bono + v >= ca) llega += q;
    p += llega / 20;
  }
  if (o.modo === 'ventaja') return 1 - (1 - p) ** (o.tresD20 ? 3 : 2);
  if (o.modo === 'desventaja') return p ** 2;
  return p;
}

/** [5e] La probabilidad de llegar a la CD (0 a 1) en una salvación o una prueba: aquí el 1 y el 20 naturales no hacen nada especial. */
export function probabilidadLlegar(bono: number, cd: number, o: { modo?: Modo | null; dados?: readonly string[] } = {}): number {
  const reparto = repartoDados(o.dados ?? []);
  // Los dados sueltos se suman una vez a la tirada que cuenta: la ventaja repite solo el d20
  let r = 0;
  for (const [v, q] of reparto) {
    const p = Math.max(0, Math.min(1, (21 - (cd - bono - v)) / 20));
    r += q * (o.modo === 'ventaja' ? 1 - (1 - p) ** 2 : o.modo === 'desventaja' ? p ** 2 : p);
  }
  return r;
}

/** «65 %», sin decimales; nunca «0 %» ni «100 %» si hay alguna posibilidad. */
export function textoProbabilidad(p: number): string {
  const n = Math.round(p * 100);
  return `${p > 0 && n === 0 ? '<1' : p < 1 && n === 100 ? '>99' : n} %`;
}
