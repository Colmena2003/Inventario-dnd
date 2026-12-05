// Los costes de cada icono de la barra y cuándo se oscurece (como en BG3).
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { costesArma, costesComun, costesHabilidad, costesObjeto, sinPagar } from './costesBarra';
import { migrar } from './objetos';
import type { Estado, PuestoIniciativa } from './tipos';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));
const puesto = (id: string, n: number): PuestoIniciativa => ({ id, tipo: 'personaje', iniciativa: n, desempate: 0 });
const combate = () => hacer(hacer(e0, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 20), puesto(pj2.id, 10)] }), { tipo: 'empezar-combate' });
const gastar = (e: Estado, recurso: 'accion' | 'adicional' | 'reaccion') => hacer(e, { tipo: 'gastar', actorId: pj1.id, recurso, gastado: true });

describe('costes de la barra', () => {
  it('cada icono dice lo que cuesta', () => {
    expect(costesHabilidad(e0, pj1.id, { coste: 'Acción adicional' }).map((c) => c.tipo)).toEqual(['adicional']);
    expect(costesHabilidad(e0, pj1.id, { coste: '1 reacción' }).map((c) => c.tipo)).toEqual(['reaccion']);
    expect(costesHabilidad(e0, pj1.id, { coste: 'Pasivo' })).toEqual([]);
    expect(costesObjeto(e0, pj1.id, { descripcion: 'As a Bonus Action, you can drink it.' }).map((c) => c.tipo)).toEqual(['adicional']);
  });

  it('fuera de combate nunca se oscurece por la economía', () => {
    expect(sinPagar(costesComun(gastar(e0, 'accion'), pj1.id))).toBe(false);
  });

  it('en combate se oscurece lo que cuesta un recurso gastado, y solo eso', () => {
    const e = gastar(combate(), 'adicional');
    expect(sinPagar(costesHabilidad(e, pj1.id, { coste: 'Acción adicional' }))).toBe(true);
    expect(sinPagar(costesHabilidad(e, pj1.id, { coste: 'Acción' }))).toBe(false);
    expect(sinPagar(costesComun(e, pj1.id))).toBe(false);
  });

  it('con dos acciones (Oleada) no se oscurece hasta gastar la segunda', () => {
    let e = combate();
    e = { ...e, personajes: e.personajes.map((p) => (p.id === pj1.id ? { ...p, economia: { extra: { accion: 1 } } } : p)) };
    e = gastar(e, 'accion');
    expect(sinPagar(costesComun(e, pj1.id))).toBe(false);
    e = gastar(e, 'accion');
    expect(sinPagar(costesComun(e, pj1.id))).toBe(true);
  });

  it('las armas no se oscurecen mientras dura la acción de Atacar (Ataque extra)', () => {
    let e = combate();
    e = hacer(e, { tipo: 'atacar-arma', personajeId: pj1.id, nombre: 'Espada' });
    expect(sinPagar(costesArma(e, pj1.id))).toBe(false);
    // Si gasta la acción en otra cosa sin atacar, el arma sí se oscurece
    const otra = gastar(combate(), 'accion');
    expect(sinPagar(costesArma(otra, pj1.id))).toBe(true);
  });
});
