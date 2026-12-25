// Lo que pisa una ficha al moverse: en qué áreas entra (aunque acabe fuera) y cuántos pies hace dentro de las que cobran
// por cada 5 pies (Spike Growth). Se apunta en quien se mueve (`turnoHecho`), no en su ficha del mapa: de esa, un jugador
// solo puede cambiar el sitio. De ahí salen los avisos (`areasAlEmpezarTurno`). Solo en combate: fuera no hay a quién avisar.

import { areasEnEscena, claveEntra, clavePies, excluidoDe, pillaFicha, plantillaViva, sinLosSuyos } from './areasMesa';
import { casillasDe, type Ficha } from './fichas';
import { rutaPor, type Punto } from './movimiento';
import { reglasMesaDe } from './reglasMesa';
import type { Estado } from './tipos';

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
