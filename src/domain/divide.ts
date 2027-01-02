// Las criaturas que se parten en dos (Split del Black Pudding y del Ochre Jelly): con la reacción sale otra a su lado, las dos con
// la mitad de los PV que quedaban y un tamaño menos. Se lee del texto. Puro; los ids y la hora salen de la acción.
//   [2014] «When a pudding that is Medium or larger is subjected to lightning or slashing damage, it splits into two new puddings
//          if it has at least 10 hit points. Each new pudding has hit points equal to half the original pudding's, rounded down.»
//   [2024] además, «it becomes Bloodied», y las nuevas actúan en su misma iniciativa.

import { actorDe, instancia, plantillaDe, tipoDano } from './actor';
import { TAMANOS } from './distancias';
import { agotadoRecurso } from './economia';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { ponerIniciativa } from './iniciativa';
import { fichaDe, fichasJuntoA } from './invocaciones';
import { norm } from './texto';
import type { EntradaRegistro, Estado, HabilidadCriatura, Instancia } from './tipos';

const PV_MINIMOS = 10;

export const seParte = (h: Pick<HabilidadCriatura, 'tipo' | 'descripcion'>): boolean => h.tipo === 'reaccion' && /\bsplits into two new\b/i.test(h.descripcion ?? '');

/** Su reacción de partirse, si puede usarla ahora: Mediana o mayor, con 10 PV o más y la reacción sin gastar. */
export function divisionDe(e: Estado, instanciaId: string): HabilidadCriatura | null {
  const i = instancia(e, instanciaId), a = i && actorDe(e, instanciaId);
  if (!i || !a || i.pvActual < PV_MINIMOS || TAMANOS.indexOf(a.tamano ?? 'mediano') < TAMANOS.indexOf('mediano') || agotadoRecurso(e, instanciaId, 'reaccion')) return null;
  return plantillaDe(e, i)?.habilidades.find(seParte) ?? null;
}

/** La parte en dos. Los PV, también los máximos: «each new pudding has hit points equal to half». */
export function partirEnDos(e: Estado, instanciaId: string, idBase: string, fecha: number): Estado {
  const i = instancia(e, instanciaId);
  if (!i?.criaturaId || !divisionDe(e, instanciaId)) return e;
  const p = prepararInstancias(e, i.criaturaId, 1, { idBase, ahora: fecha, oculta: !!i.oculta, desconocida: !!i.desconocida });
  if (!p.ok) throw new Error(p.motivo);
  const pv = Math.floor(i.pvActual / 2), mitad = { pvActual: pv, pvMax: pv, dividida: { veces: (i.dividida?.veces ?? 0) + 1, fecha } };
  const sin = (x: Instancia): Instancia => { const { pvMaxEfectos: _m, ...resto } = x; return resto; };
  const otra: Instancia = { ...p.instancias[0], ...(i.ca !== undefined ? { ca: i.ca } : {}), ...mitad };
  let r = anadirInstancias({ ...e, instancias: e.instancias!.map((x) => (x.id === i.id ? { ...sin(x), ...mitad } : x)) }, [otra]);
  const f = fichaDe(e, i.id);
  if (f) r = { ...r, fichas: [...(r.fichas ?? []), ...fichasJuntoA(r, f, [otra], fecha)] };
  const suyo = r.encuentro?.orden.find((y) => y.id === i.id);
  return suyo ? ponerIniciativa(r, [{ id: otra.id, tipo: 'criatura', iniciativa: suyo.iniciativa, desempate: suyo.desempate - 0.001 }]) : r;
}

const PARTE = new Set(['cortante', 'relampago']);
/** Lo que le hace partirse de una entrada del registro: a quién le ha llegado daño cortante o de relámpago, aunque sea inmune. */
function tocados(x: EntradaRegistro): { id: string; corta: boolean; pv?: [number, number] }[] {
  const corta = (tipos: (string | undefined)[]) => tipos.some((t) => !!t && PARTE.has(norm(tipoDano(t) ?? '')));
  if (x.tipo === 'aplicacion') return x.estado === 'hecha' && !x.cura ? x.objetivos.map((o) => ({ id: o.id, corta: corta([x.tipoDano, ...(o.partes ?? []).map((p) => p.tipoDano)]), ...(o.pv ? { pv: o.pv } : {}) })) : [];
  // El daño de un conjuro: el tipo va en el motivo de su tirada, «Lightning Bolt · daño relámpago»
  if (x.tipo === 'tirada' && x.golpes) {
    const c = corta([/ · daño (\S+)/.exec(x.tirada.motivo ?? '')?.[1]]);
    return x.golpes.map((g) => ({ id: g.personajeId, corta: c, ...(g.pvAntes !== undefined && g.pvDespues !== undefined ? { pv: [g.pvAntes, g.pvDespues] as [number, number] } : {}) }));
  }
  return [];
}

export interface DivisionPendiente { entradaId: string; instanciaId: string; habilidad: HabilidadCriatura }
/** Las criaturas que acaban de recibir algo que las parte y aún pueden: al Máster le sale encima de la barra. */
export function divisionesPendientes(e: Estado, ahora: number, vigencia: number): DivisionPendiente[] {
  const r: DivisionPendiente[] = [], vistas = new Set<string>();
  for (const x of e.registro ?? []) {
    if (ahora - x.fecha > vigencia) continue;
    for (const t of tocados(x)) {
      const i = vistas.has(t.id) ? undefined : instancia(e, t.id);
      // Lo que ya la ha partido no la parte otra vez
      if (!i || x.fecha <= (i.dividida?.fecha ?? 0)) continue;
      const h = divisionDe(e, i.id);
      const sangra = !!h && /becomes bloodied/i.test(h.descripcion ?? '') && !!t.pv && t.pv[0] * 2 > i.pvMax && t.pv[1] * 2 <= i.pvMax;
      if (!h || !(t.corta || sangra)) continue;
      vistas.add(i.id);
      r.push({ entradaId: x.id, instanciaId: i.id, habilidad: h });
    }
  }
  return r;
}
