// Lo que pisa una ficha al moverse: en qué áreas entra (aunque acabe fuera) y cuántos pies hace dentro de las que cobran
// por cada 5 pies (Spike Growth). Se apunta en quien se mueve (`turnoHecho`), no en su ficha del mapa: de esa, un jugador
// solo puede cambiar el sitio. De ahí salen los avisos (`areasAlEmpezarTurno`). Solo en combate: fuera no hay a quién avisar.

import { areasEnEscena, claveEntra, clavePies, dentroDeArea, excluidoDe, moverAreaEfecto, pillaFicha, plantillaViva, sinLosSuyos, type Plantilla } from './areasMesa';
import { casillasDe, type Ficha } from './fichas';
import { rutaPor, type Punto } from './movimiento';
import { reglasMesaDe } from './reglasMesa';
import type { AreaEnMapa, EfectoTemporal, Estado } from './tipos';

interface Pisada { ficha: Ficha; ruta?: readonly Punto[]; hasta: Punto; altura?: number }

/** Lo que se apunta en cada actor, por sus fichas movidas. Puro; `e` es el estado de antes de moverlas. */
export function apuntarPisadas(e: Estado, movidas: Pisada[]): Estado {
  const turno = e.encuentro?.activo ? e.encuentro.turnoDesde : undefined;
  if (turno === undefined) return e;
  const reglas = reglasMesaDe(e);
  const cambios = new Map<string, Record<string, number | undefined>>();
  for (const { ficha: f, ruta, hasta, altura } of movidas) {
    const tam = casillasDe(e, f), id = f.actorId;
    const pasos = rutaPor([f, ...(ruta ?? []), hasta], { regla: reglas.diagonales, tam }).pasos;
    const antes = [...e.personajes, ...(e.instancias ?? [])].find((x) => x.id === id)?.turnoHecho;
    for (const { actorId, efecto, area } of areasEnEscena(e, f.escenaId)) {
      if (!area.porPies && !area.cruzar && area.cuando !== 'entrar') continue;
      if (excluidoDe(actorId, area) === id || (area.excluyeAliados && !sinLosSuyos(e, actorId, [id]).length)) continue;
      // Lo que está en el suelo no toca a quien vuela por encima
      if (altura && (area.porPies || area.cuando === 'entrar')) continue;
      const p = plantillaViva(e, actorId, area);
      const pilla = (x: number, y: number) => pillaFicha(p, { x, y, ancho: tam.ancho, alto: tam.alto, altura }, reglas.plantillas);
      let dentro = pilla(f.x, f.y), entra = false, pies = 0;
      for (const paso of pasos) {
        const ahora = pilla(paso.x, paso.y);
        if (ahora) { pies += paso.pies; if (!dentro) entra = true; }
        dentro = ahora;
      }
      const c = cambios.get(id) ?? {};
      if (area.porPies) { if (pies) c[clavePies(efecto.id)] = (antes?.[clavePies(efecto.id)] ?? 0) + pies; }
      else if (entra) {
        c[claveEntra(efecto.id)] = turno;
        // Volver a entrar en lo que hay en el suelo es otra vez
        if (area.cuando === 'entrar') c[`area:${efecto.id}`] = undefined;
      }
      if (Object.keys(c).length) cambios.set(id, c);
    }
  }
  if (!cambios.size) return e;
  const poner = <T extends { id: string; turnoHecho?: Record<string, number> }>(x: T): T => {
    const c = cambios.get(x.id);
    if (!c) return x;
    const turnoHecho = Object.fromEntries(Object.entries({ ...x.turnoHecho, ...c }).filter((y): y is [string, number] => y[1] !== undefined));
    return { ...x, turnoHecho };
  };
  return { ...e, personajes: e.personajes.map(poner), ...(e.instancias ? { instancias: e.instancias.map(poner) } : {}) };
}

/** Apunta en un área a quienes le acaban de caer encima en este turno. */
function conBarridos(e: Estado, actorId: string, efectoId: string, nuevos: readonly string[], turno: number): Estado {
  if (!nuevos.length) return e;
  const efecto = (ef: EfectoTemporal): EfectoTemporal => {
    if (ef.id !== efectoId || !ef.area) return ef;
    const b = ef.area.barrido, antes = b?.turno === turno ? b.ids : [];
    return { ...ef, area: { ...ef.area, barrido: { turno, ids: [...new Set([...antes, ...nuevos])] } } };
  };
  const poner = <T extends { id: string; efectos?: EfectoTemporal[] }>(x: T): T => (x.id === actorId ? { ...x, efectos: x.efectos?.map(efecto) } : x);
  return { ...e, personajes: e.personajes.map(poner), ...(e.instancias ? { instancias: e.instancias.map(poner) } : {}) };
}

/** Las áreas que van con quien se mueve (Spirit Guardians): a quién le han llegado por el camino. Puro; `e`, antes de mover. */
export function barrerAlAndar(e: Estado, movidas: Pisada[]): Estado {
  const turno = e.encuentro?.activo ? e.encuentro.turnoDesde : undefined;
  if (turno === undefined) return e;
  const reglas = reglasMesaDe(e);
  let r = e;
  for (const { ficha: f, ruta, hasta } of movidas) {
    const suyas = areasEnEscena(e, f.escenaId).filter((x) => x.actorId === f.actorId && x.area.sigue && x.area.alLlegar);
    if (!suyas.length) continue;
    const pasos = rutaPor([f, ...(ruta ?? []), hasta], { regla: reglas.diagonales, tam: casillasDe(e, f) }).pasos;
    for (const { efecto, area } of suyas) {
      // Por cada casilla que anda: quien no estaba dentro y ahora sí
      const dentroEn = (p: Punto) => dentroDeArea({ ...e, fichas: e.fichas?.map((x) => (x.id === f.id ? { ...x, x: p.x, y: p.y } : x)) }, f.actorId, area, reglas.plantillas);
      r = conBarridos(r, f.actorId, efecto.id, llegadas(dentroEn(f), pasos.map(dentroEn)), turno);
    }
  }
  return r;
}

const llegadas = (antes: string[], despues: string[][]): string[] => {
  const nuevos: string[] = [];
  for (const ahora of despues) { nuevos.push(...ahora.filter((id) => !antes.includes(id))); antes = ahora; }
  return nuevos;
};

/** Mueve un área puesta (Moonbeam) y apunta a quién le cae encima donde acaba: el camino lo elige quien la mueve. */
export function moverAreaPisando(e: Estado, actorId: string, efectoId: string, plantilla: Plantilla): Estado {
  const areaDe = (x: Estado): AreaEnMapa | undefined => [...x.personajes, ...(x.instancias ?? [])].find((y) => y.id === actorId)?.efectos?.find((y) => y.id === efectoId)?.area;
  const antes = areaDe(e), r = moverAreaEfecto(e, actorId, efectoId, plantilla), ahora = areaDe(r);
  const turno = e.encuentro?.activo ? e.encuentro.turnoDesde : undefined;
  if (turno === undefined || !antes?.alLlegar || !ahora) return r;
  const regla = reglasMesaDe(e).plantillas;
  return conBarridos(r, actorId, efectoId, llegadas(dentroDeArea(e, actorId, antes, regla), [dentroDeArea(r, actorId, ahora, regla)]), turno);
}
