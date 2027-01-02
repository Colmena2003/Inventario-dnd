// Empujar, Derribar, Agarrar y soltarse, resueltos en el tablero. Antes solo tiraban un dado (o escribían la CD) y la mesa
// hacía el resto a mano: ahora eligen a quién, se tira lo que toca y quien pierde queda derribado, agarrado o 5 pies más allá.
//
// [2014] Prueba enfrentada: Atletismo de quien lo intenta contra Atletismo o Acrobacias del otro (empatar lo deja como
// estaba). Contra alguien incapacitado sale solo.
// [2024] El otro salva Fuerza o Destreza contra CD 8 + FUE + competencia. La app le pone la que mejor se le da.
// En las dos, como mucho contra alguien un tamaño mayor, y a 5 pies.
//
// Solo el Máster puede cambiar a una criatura en el acto (y con «Cada uno tira su salvación», ni él): si no, la tarjeta deja al
// otro pendiente y quien lo lleva tira con su botón dorado (salvacionesPendientes.ts), que es quien aplica el resultado.
//
// Como los conjuros: aquí se tiran los dados una vez y el plan lleva el resultado; `aplicarForcejeo` es puro y repetible.

import { TRAGADO } from './accionTexto';
import { agarradoPor, agarrados, apresadoPor, TAMANOS } from './agarres';
import { actorDe, cambiarCondicionesActor, claveCondicion, instancia, plantillaDe } from './actor';
import { piesEntre } from './apuntar';
import { condicionDe, efectosCondiciones } from './condiciones';
import { azar, total, type Tirada } from './dados';
import { edicionDe, edicionDeActor } from './ediciones';
import { escena as escenaPorId } from './escenas';
import { casillasDe, fichaDeActor, fichasVivas, type Ficha } from './fichas';
import { competenciaDe, modDe } from './fichaCriatura';
import { hoja } from './hoja';
import { alcanceCuerpo } from './movimiento';
import { corte, pasoDe } from './muros';
import { esperado, incapaz, mejorPrueba, NOMBRE_PRUEBA, nombreCorto, pruebaDe, tirarPrueba, type PruebaForcejeo } from './pruebasActor';
import { modificador } from './reglas';
import { tirarSalvacion } from './salvaciones';
import { aplicarConsecuencia, salvacionesPedidas, type Consecuencia } from './salvacionesPendientes';
import { aplicarSalvacionCondicion, claveDeEfecto } from './turnos';
import type { Caracteristica, Estado, ResultadoObjetivo, TarjetaLanzamiento } from './tipos';

export { agarradoPor, agarrados, apresadoPor } from './agarres';

export type IdForcejeo = 'empujar' | 'derribar' | 'agarrar' | 'soltarse';
export const esForcejeo = (id: string): id is IdForcejeo => id === 'empujar' || id === 'derribar' || id === 'agarrar' || id === 'soltarse';

export interface PlanForcejeo {
  objetivoId: string;
  dados: Tirada[];
  tarjeta: TarjetaLanzamiento;
  /** De qué se libra (la clave de su condición): se lleva también lo demás que le puso ese conjuro. */
  zafa?: string;
  /** Lo que pasa ya (si el otro tira su salvación con su botón, va en la tarjeta y esto no está). */
  consecuencia?: Consecuencia;
}

const NOMBRE: Record<IdForcejeo, string> = { empujar: 'Empujar', derribar: 'Derribar', agarrar: 'Agarrar', soltarse: 'Soltarse' };
/** [2024] 8 + FUE + competencia de quien empuja o agarra. */
export function cdForcejeo(e: Estado, id: string): number {
  const p = e.personajes.find((x) => x.id === id);
  if (p) { const h = hoja(e, p); return 8 + modificador(h.car.fue.total) + h.competencia.total; }
  const i = instancia(e, id);
  const c = i && plantillaDe(e, i);
  return c ? 8 + modDe(c, 'fue') + competenciaDe(c) : 10;
}

/** La salvación que más le conviene: Fuerza o Destreza, con lo que le dé ventaja o desventaja. */
function mejorSalvacion(e: Estado, id: string): Caracteristica {
  const p = e.personajes.find((x) => x.id === id);
  if (p) { const s = hoja(e, p).salvaciones; return esperado(s.des) > esperado(s.fue) ? 'des' : 'fue'; }
  const a = actorDe(e, id)!;
  const peor = efectosCondiciones(a, edicionDe(e), a.inmuneCondiciones).desvSalvDes.length ? 5 : 0;
  return (a.salvaciones.des ?? 0) - peor > (a.salvaciones.fue ?? 0) ? 'des' : 'fue';
}

/** Dónde queda tras empujarle una casilla en línea recta (o por qué no se mueve). */
function apartar(e: Estado, fa: Ficha, fb: Ficha): { x: number; y: number } | { motivo: string } {
  const a = casillasDe(e, fa), b = casillasDe(e, fb);
  const dx = fb.x >= fa.x + a.ancho ? 1 : fb.x + b.ancho <= fa.x ? -1 : 0;
  const dy = fb.y >= fa.y + a.alto ? 1 : fb.y + b.alto <= fa.y ? -1 : 0;
  if (!dx && !dy) return { motivo: 'Está encima: muévelo a mano' };
  const x = fb.x + dx, y = fb.y + dy;
  const esc = escenaPorId(e, fb.escenaId);
  const cx = fb.x + b.ancho / 2, cy = fb.y + b.alto / 2;
  if ((esc?.muros ?? []).some((m) => pasoDe(m, 'mueve', esc?.abiertas) === 'para' && corte(cx, cy, cx + dx, cy + dy, m.p) !== null)) return { motivo: 'Choca con la pared y no se mueve' };
  const ocupa = fichasVivas(e, fb.escenaId).some((f) => {
    if (f.id === fb.id) return false;
    const t = casillasDe(e, f);
    return f.x < x + b.ancho && f.x + t.ancho > x && f.y < y + b.alto && f.y + t.alto > y;
  });
  return ocupa ? { motivo: 'Hay alguien detrás y no se mueve' } : { x, y };
}

/** Por qué no puede intentarlo contra ese objetivo (null si puede). */
export function motivoForcejeo(e: Estado, actorId: string, objetivoId: string, que: IdForcejeo): string | null {
  const a = actorDe(e, actorId), b = actorDe(e, objetivoId);
  if (!a || !b) return 'Ya no está en la mesa';
  if (incapaz(e, actorId)) return `${a.nombre} no puede actuar ahora mismo`;
  if (que === 'soltarse') return agarradoPor(e, actorId) || apresadoPor(e, actorId) ? null : `${a.nombre} no está agarrado`;
  if (actorId === objetivoId) return 'Elige a otro';
  if (a.tamano && b.tamano && TAMANOS.indexOf(b.tamano) > TAMANOS.indexOf(a.tamano) + 1) return `${b.nombre} es demasiado grande`;
  const inmune = (x: string) => (b.inmuneCondiciones ?? []).some((y) => (condicionDe(y) ?? y) === x);
  const tiene = (x: string) => b.condiciones.some((c) => condicionDe(c) === x);
  if (que === 'derribar' && (inmune('derribado') || tiene('derribado'))) return inmune('derribado') ? `${b.nombre} no puede caer derribado` : `${b.nombre} ya está en el suelo`;
  if (que === 'agarrar' && (inmune('agarrado') || agarradoPor(e, objetivoId)?.origen === actorId)) return inmune('agarrado') ? `${b.nombre} no se puede agarrar` : `Ya tienes agarrado a ${b.nombre}`;
  const escenaId = e.mesa?.activa;
  const fa = fichasDeAmbos(e, escenaId, actorId, objetivoId);
  if (fa && piesEntre(e, fa[0], fa[1]) > 5) return `${b.nombre} está a ${piesEntre(e, fa[0], fa[1])} pies: tiene que estar a 5`;
  return null;
}

/** Las fichas de los dos en la misma escena (la activa o, si no, cualquiera en la que estén juntos). */
function fichasDeAmbos(e: Estado, activa: string | undefined, a: string, b: string): [Ficha, Ficha] | null {
  for (const id of [activa, ...(e.fichas ?? []).filter((f) => f.actorId === a).map((f) => f.escenaId)]) {
    const fa = id ? fichaDeActor(e, id, a) : undefined, fb = id ? fichaDeActor(e, id, b) : undefined;
    if (fa && fb) return [fa, fb];
  }
  return null;
}

/**
 * Tira lo que toca y decide qué pasa. No gasta nada: eso lo hace la acción (accionesComunes.ts). `esDm`: lo hace el Máster,
 * que puede aplicarlo en el acto a cualquiera.
 */
export function prepararForcejeo(e: Estado, actorId: string, que: IdForcejeo, objetivo: string | undefined, esDm: boolean, generar: (caras: number) => number = azar, pies = 5):
  { ok: true; plan: PlanForcejeo } | { ok: false; motivo: string } {
  const suelta = que === 'soltarse';
  const presa = suelta ? agarradoPor(e, actorId) : null;
  const objetivoId = suelta ? actorId : objetivo ?? '';
  const motivo = motivoForcejeo(e, actorId, objetivoId, que);
  if (motivo) return { ok: false, motivo };
  const rival = suelta ? presa?.origen : objetivoId;
  const dados: Tirada[] = [];
  const tirar = (id: string, h: PruebaForcejeo, texto: string, ventaja?: string): Tirada => {
    const t = tirarPrueba(e, id, h, `${NOMBRE_PRUEBA[h]} ${texto}`, generar, ventaja);
    dados.push(t);
    return t;
  };
  const nombre = suelta ? 'Soltarse' : `${NOMBRE[que]} a ${nombreCorto(e, objetivoId)}`;
  const lanzamientoId = `fj-${crypto.randomUUID().slice(0, 12)}`;
  const tarjeta: TarjetaLanzamiento = {
    lanzamientoId,
    rasgo: true, habilidadId: `comun:${que}`, nombre, tipo: 'utilidad', nivel: 0, nivelEspacio: 0, tiradas: [], objetivos: [],
    ...(instancia(e, actorId) ? { criatura: actorId } : {}),
  };
  const con = (o: Omit<ResultadoObjetivo, 'personajeId' | 'nombre'>) => { tarjeta.objetivos = [{ personajeId: objetivoId, nombre: nombreCorto(e, objetivoId), ...o }]; };
  const listo = (consecuencia?: Consecuencia) => ({ ok: true as const, plan: { objetivoId, dados, tarjeta, ...(consecuencia ? { consecuencia } : {}) } });
  // Con quién se mide: la edición de quien lo intenta; para soltarse, la de quien agarra (es su presa)
  const ed = edicionDeActor(e, suelta ? rival ?? actorId : actorId);

  const preso = suelta && !presa ? apresadoPor(e, actorId) : null;
  if (preso) {
    tarjeta.nombre = `Librarse${preso.fuente ? ` de ${preso.fuente}` : ''}`;
    const libre = { objetivoId, dados, tarjeta, zafa: preso.efectoId ? claveDeEfecto(preso.efectoId) : claveCondicion(preso.condicion) };
    const [primera, ...otras] = preso.zafar.pruebas;
    if (!primera) { con({ cambios: ['Se libra'] }); return { ok: true, plan: libre }; }
    // Si puede elegir, con la que más le dé
    const mia = otras.reduce((m, x) => (esperado(pruebaDe(e, actorId, x)) > esperado(pruebaDe(e, actorId, m)) ? x : m), primera as PruebaForcejeo);
    const t = tirar(actorId, mia, 'para librarse'), cd = preso.zafar.cd, supera = total(t) >= cd;
    con({ cambios: [supera ? 'Se libra' : `Sigue ${preso.condicion.toLowerCase()}`], salvacion: salvacionDe(t, mia === 'arcanos' || mia === 'investigacion' || mia === 'int' ? 'int' : mia === 'des' || mia === 'acrobacias' ? 'des' : 'fue', cd, supera, NOMBRE_PRUEBA[mia]) });
    return supera ? { ok: true, plan: libre } : listo();
  }
  if (suelta) {
    const libre: Consecuencia = { quitar: [presa!.condicion], cambios: ['Se suelta'] };
    if (!rival || incapaz(e, rival)) { con({ cambios: ['Se suelta'] }); return listo(libre); }
    const mia = mejorPrueba(e, actorId);
    let cd: number;
    // El agarre de una criatura con su «escape DC» del libro: esa CD, en las dos ediciones
    const fija = actorDe(e, actorId)?.detalleCondiciones[presa!.condicion.trim().toLowerCase()]?.escapeCd;
    if (fija) cd = fija;
    else if (ed === '2024') cd = cdForcejeo(e, rival);
    else {
      const t = tirar(rival, 'atletismo', 'para no soltar');
      tarjeta.tiradas.push({ tipo: 'otra', etiqueta: `Atletismo de ${nombreCorto(e, rival)}`, tirada: t });
      // [2014] Empatar deja las cosas como estaban: hay que pasarle
      cd = total(t) + 1;
    }
    // [2024] Powerful Build: «Advantage on any ability check you make to end the Grappled condition»; el plasmoide de 2014, igual
    const pj = e.personajes.find((x) => x.id === actorId);
    const t = tirar(actorId, mia, 'para soltarse', pj && hoja(e, pj).ventajas.find((v) => /soltarse de un agarre/.test(v.texto))?.origen);
    const supera = total(t) >= cd;
    con({ cambios: [supera ? 'Se suelta' : 'Sigue agarrado'], salvacion: salvacionDe(t, 'fue', cd, supera, NOMBRE_PRUEBA[mia]) });
    return listo(supera ? libre : undefined);
  }

  const pide = !esDm || salvacionesPedidas(e);
  const falla = consecuenciaDe(e, actorId, objetivoId, que, pide, lanzamientoId, pies);
  const aguanta: Consecuencia = { cambios: ['Aguanta'] };
  if (ed === '2024') {
    const car = mejorSalvacion(e, objetivoId), cd = cdForcejeo(e, actorId);
    if (pide) { con({ cambios: [], pendiente: { tipo: 'salvacion', car, cd, falla, supera: aguanta } }); return listo(); }
    const s = tirarSalvacion(e, objetivoId, car, cd, `Salvación contra ${NOMBRE[que]} (CD ${cd})`, generar)!;
    dados.push(s.tirada);
    con({ cambios: (s.supera ? aguanta : falla).cambios ?? [], salvacion: salvacionDe(s.tirada, car, cd, s.supera) });
    return listo(s.supera ? undefined : falla);
  }
  // [2014] Enfrentada: quien lo intenta tira Atletismo y el otro tiene que igualarlo
  const suya = mejorPrueba(e, objetivoId);
  const t = tirar(actorId, 'atletismo', `para ${NOMBRE[que].toLowerCase()}`);
  tarjeta.tiradas.push({ tipo: 'otra', etiqueta: `Atletismo de ${nombreCorto(e, actorId)}`, tirada: t });
  if (pide) { con({ cambios: [], pendiente: { tipo: 'salvacion', car: 'fue', cd: total(t), prueba: suya, falla, supera: aguanta } }); return listo(); }
  if (incapaz(e, objetivoId)) { con({ cambios: ['No puede resistirse', ...(falla.cambios ?? [])] }); return listo(falla); }
  const r = tirar(objetivoId, suya, `contra ${NOMBRE[que].toLowerCase()}`);
  const resiste = total(r) >= total(t);
  con({ cambios: (resiste ? aguanta : falla).cambios ?? [], salvacion: salvacionDe(r, 'fue', total(t), resiste, NOMBRE_PRUEBA[suya]) });
  return listo(resiste ? undefined : falla);
}

const salvacionDe = (t: Tirada, car: Caracteristica, cd: number, supera: boolean, nombrePrueba?: string) => ({
  car, cd, total: total(t), supera, dados: t.dados.filter((d) => d.tipo === 'd20').map((d) => d.valor), mod: t.modificador,
  ...(t.modo ? { modo: t.modo } : {}), ...(/falla sola/.test(t.motivo ?? '') ? { falla: true as const } : {}), ...(nombrePrueba ? { prueba: nombrePrueba } : {}),
});

function consecuenciaDe(e: Estado, actorId: string, objetivoId: string, que: Exclude<IdForcejeo, 'soltarse'>, pide: boolean, lanzamientoId: string, pies: number): Consecuencia {
  if (que === 'empujar') {
    const f = fichasDeAmbos(e, e.mesa?.activa, actorId, objetivoId);
    // Las fichas solo las mueve otro si es el Máster: un jugador que cede se aparta él
    if (!f || (pide && e.personajes.some((p) => p.id === objetivoId))) return { cambios: [`Retrocede ${pies} pies: mueve su ficha`] };
    const primero = apartar(e, f[0], f[1]);
    if ('motivo' in primero) return { cambios: [primero.motivo] };
    // Casilla a casilla, hasta donde le dejen
    let a = primero, andados = 5;
    for (; andados < pies; andados += 5) {
      const mas = apartar(e, f[0], { ...f[1], ...a });
      if ('motivo' in mas) break;
      a = mas;
    }
    return { cambios: [`Retrocede ${andados} pies`], mueve: { fichaId: f[1].id, de: { x: f[1].x, y: f[1].y }, a } };
  }
  const condicion = que === 'derribar' ? 'Derribado' : 'Agarrado';
  return { condiciones: { anadir: [condicion], detalle: { origen: actorId, fuente: NOMBRE[que], desde: 0, lanzamientoId } }, cambios: [que === 'derribar' ? 'Cae al suelo' : 'Queda agarrado'] };
}

/** Lo que pasa en el acto. Puro: repetirlo sobre un estado más nuevo hace lo mismo. */
export const aplicarForcejeo = (e: Estado, plan: PlanForcejeo): Estado =>
  aplicarConsecuencia(plan.zafa ? aplicarSalvacionCondicion(e, plan.objetivoId, plan.zafa, true, undefined) : e, plan.objetivoId, plan.consecuencia);

/** Suelta a todos los que tiene agarrados (no cuesta nada). */
export function soltarPresas(e: Estado, actorId: string): Estado {
  return agarrados(e, actorId).reduce((r, id) => cambiarCondicionesActor(r, id, { quitar: [agarradoPor(r, id)!.condicion] }), e);
}

export interface PresasTrasMover {
  /** Las fichas que van detrás de quien las agarra. */
  movs: { fichaId: string; x: number; y: number }[];
  sueltas: { id: string; condicion: string; motivo: string }[];
}

/** El hueco libre pegado a quien agarra al que llega la presa: si cabe, por el mismo lado; si no, el más cercano a donde estaba. */
function sitioDePresa(e: Estado, quien: Ficha, antes: Ficha, presa: Ficha, ocupadas: readonly { x: number; y: number; ancho: number; alto: number }[]): { x: number; y: number } | null {
  const q = casillasDe(e, quien), p = casillasDe(e, presa);
  const esc = escenaPorId(e, quien.escenaId);
  const libres: { x: number; y: number }[] = [];
  for (let x = quien.x - p.ancho; x <= quien.x + q.ancho; x++) for (let y = quien.y - p.alto; y <= quien.y + q.alto; y++) {
    if (x < 0 || y < 0) continue;
    if (x < quien.x + q.ancho && x + p.ancho > quien.x && y < quien.y + q.alto && y + p.alto > quien.y) continue;
    if (ocupadas.some((o) => o.x < x + p.ancho && o.x + o.ancho > x && o.y < y + p.alto && o.y + o.alto > y)) continue;
    const ax = quien.x + q.ancho / 2, ay = quien.y + q.alto / 2, bx = x + p.ancho / 2, by = y + p.alto / 2;
    if ((esc?.muros ?? []).some((m) => pasoDe(m, 'mueve', esc?.abiertas) === 'para' && corte(ax, ay, bx, by, m.p) !== null)) continue;
    libres.push({ x, y });
  }
  const mismo = { x: presa.x + quien.x - antes.x, y: presa.y + quien.y - antes.y };
  const lejos = (s: { x: number; y: number }) => (s.x === mismo.x && s.y === mismo.y ? -1 : Math.hypot(s.x - presa.x, s.y - presa.y));
  return libres.sort((a, b) => lejos(a) - lejos(b))[0] ?? null;
}

/**
 * [5e, las dos ediciones] Quien agarra se lleva a su presa al moverse; el agarre se acaba si quien agarra no puede actuar o si
 * algo los separa. Lo mira la ventana del Máster cada vez que cambia el mapa, que es la única que puede tocar a todos
 * (`antes`: las fichas de antes del cambio; sin moverse nadie, la distancia no se mira).
 */
export function presasTrasMover(antes: readonly Ficha[], e: Estado): PresasTrasMover {
  const r: PresasTrasMover = { movs: [], sueltas: [] };
  const previa = new Map(antes.map((f) => [f.id, f]));
  const seMovio = (f: Ficha) => { const a = previa.get(f.id); return !!a && (a.x !== f.x || a.y !== f.y || (a.altura ?? 0) !== (f.altura ?? 0)); };
  for (const { id } of [...e.personajes, ...(e.instancias ?? [])]) {
    const dentro = actorDe(e, id)?.detalleCondiciones[TRAGADO]?.origen;
    // «If the behir dies, a swallowed creature is no longer restrained by it»
    if (dentro && (actorDe(e, dentro)?.pvActual ?? 0) <= 0) r.sueltas.push({ id, condicion: TRAGADO, motivo: `${nombreCorto(e, dentro)} ha caído` });
    const presa = agarradoPor(e, id);
    if (!presa?.origen) continue;
    const quien = presa.origen, nombre = nombreCorto(e, quien);
    const suelta = (motivo: string) => r.sueltas.push({ id, condicion: presa.condicion, motivo });
    if (incapaz(e, quien)) { suelta(`${nombre} no puede seguir agarrando`); continue; }
    for (const fq of (e.fichas ?? []).filter((f) => f.actorId === quien)) {
      const fp = fichaDeActor(e, fq.escenaId, id);
      const anduvo = seMovio(fq);
      if (!fp || (!anduvo && !seMovio(fp)) || piesEntre(e, fq, fp) <= alcanceCuerpo(e, quien)) continue;
      if (anduvo && !seMovio(fp) && !fp.bloqueada) {
        const ocupadas = fichasVivas(e, fq.escenaId).filter((f) => f.id !== fp.id && f.id !== fq.id).map((f) => {
          const m = r.movs.find((x) => x.fichaId === f.id);
          return { x: m?.x ?? f.x, y: m?.y ?? f.y, ...casillasDe(e, f) };
        });
        const sitio = sitioDePresa(e, fq, previa.get(fq.id)!, fp, ocupadas);
        if (sitio) { r.movs.push({ fichaId: fp.id, ...sitio }); continue; }
      }
      suelta(`${nombre} está demasiado lejos`);
      break;
    }
  }
  return r;
}
