// Lo que en 2014 viene como rasgo de una criatura y se hace en su turno: Reckless, Aggressive, Rampage, la mirada que petrifica…
// Antes solo se podía leer.
import { describe, expect, it } from 'vitest';
import invocaciones from '../data/criaturas/invocaciones.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import companeros from '../data/criaturas/companeros.json';
import manual from '../data/criaturas/manual.json';
import { queHaceLegendaria } from './accionLegendaria';
import { actorDe } from './actor';
import { contraObjetivo } from './apuntar';
import { aplicarAtaqueCriatura, datosAccionCriatura, prepararAtaqueCriatura } from './ataqueCriatura';
import { heroe } from './heroePrueba';
import { invisibilidadDe } from './invisibles';
import { plantillaDe } from './plantilla';
import { crearEntrada } from './registro';
import { cambiarAutomatismo } from './automatismos';
import type { Criatura, Estado } from './tipos';

const todas = ([manual, conjuradas, invocaciones, companeros] as unknown as { edicion: string; ficha: Criatura }[][]).flat();

function mesa(n: string, rasgo: string, cambia?: (e: Estado) => Estado) {
  const ficha = todas.find((x) => x.ficha.nombre === n && x.edicion === '2014')!.ficha, e0 = heroe('clase:fighter', 10);
  let e = { ...e0, bestiario: [{ ...ficha, id: 'c' }], instancias: [{ id: 'i1', criaturaId: 'c', nombre: n, pvActual: 30, pvMax: 90, pvTemporales: 0, condiciones: [], efectos: [] }] } as unknown as Estado;
  e = cambiarAutomatismo(e, 'cadaUnoSuSalvacion', false);
  if (cambia) e = cambia(e);
  const c = plantillaDe(e, e.instancias![0])!, h = c.habilidades.find((x) => x.nombre!.startsWith(rasgo))!;
  return { e, c, h, pj: e.personajes[0].id };
}
function usar(e: Estado, habilidadId: string, objetivos: string[], dado = 2) {
  const r = prepararAtaqueCriatura(e, { instanciaId: 'i1', habilidadId, objetivos }, () => dado);
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, e: aplicarAtaqueCriatura(e, r.plan, crearEntrada({ id: 'x1', fecha: 1, ambito: 'dm', tipo: 'nota', texto: 'x' } as never)) };
}

describe('rasgos de 2014 con botón', () => {
  it.each([
    ['Orc', 'Aggressive', 'adicional'], ['Gnoll', 'Rampage', 'adicional'], ['Priest', 'Divine Eminence', 'adicional'], ['Nereid', 'Aquatic Invisibility', 'adicional'],
    ['Berserker', 'Reckless', 'libre'], ['Minotaur', 'Reckless', 'libre'], ['Basilisk', 'Petrifying Gaze', 'libre'], ['Medusa', 'Petrifying Gaze', 'libre'],
  ])('%s: %s sale como acción', (n, r, gasto) => expect(mesa(n, r).h).toMatchObject({ tipo: 'accion', gasto }));

  it('Reckless: ventaja en sus ataques este turno, y quien la ataca también la tiene', () => {
    const m = mesa('Berserker', 'Reckless'), { e } = usar(m.e, m.h.id, []);
    const efs = actorDe(e, 'i1')!.efectos;
    expect(efs).toHaveLength(2);
    expect(efs[0].duracion).toMatchObject({ tipo: 'turno', momento: 'fin' });
    expect(efs[1]).toMatchObject({ contra: { ventaja: true, deTodos: true }, duracion: { tipo: 'turno', momento: 'inicio', de: 'i1' } });
    const hacha = m.c.habilidades.find((x) => x.nombre === 'Greataxe')!;
    expect(usar(e, hacha.id, [m.pj]).plan.dados[0].modo).toBe('ventaja');
    expect(contraObjetivo(e, 'i1', { cac: true }).vent.join()).toMatch(/expuesta/i);
  });

  it('Divine Eminence no hiere: suma 3d6 radiante a sus golpes', () => {
    const m = mesa('Priest', 'Divine Eminence'), { e, plan } = usar(m.e, m.h.id, []);
    expect(plan.danos).toEqual([]);
    const maza = m.c.habilidades.find((x) => x.nombre === 'Mace')!;
    const g = usar(e, maza.id, [m.pj], 19).plan;
    expect(JSON.stringify(g)).toMatch(/radiante/);
    expect(JSON.stringify(usar(m.e, maza.id, [m.pj], 19).plan)).not.toMatch(/radiante/);
  });

  it.each(['Basilisk', 'Medusa'])('la mirada de %s: apresado y, si vuelve a fallar, petrificado', (n) => {
    const m = mesa(n, 'Petrifying Gaze');
    const s = datosAccionCriatura(m.c, m.h).salvacion!;
    expect(s.falla!.find((x) => x.condicion === 'apresado')).toMatchObject({ repite: 'fin', despues: [{ condicion: 'petrificado' }] });
  });
  it('la de la medusa petrifica al momento a quien falla por 5', () => {
    const m = mesa('Medusa', 'Petrifying Gaze');
    expect(actorDe(usar(m.e, m.h.id, [m.pj], 1).e, m.pj)!.condiciones).toContain('petrificado');
  });

  it('Rampage ofrece el mordisco, y la nereida se hace invisible', () => {
    const g = mesa('Gnoll', 'Rampage'), n = mesa('Nereid', 'Aquatic Invisibility');
    expect(queHaceLegendaria(g.c, g.h).map((x) => x.nombre)).toEqual(['Bite']);
    expect(invisibilidadDe(n.h.descripcion)).toBeTruthy();
  });
});
