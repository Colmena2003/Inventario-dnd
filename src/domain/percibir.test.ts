// Percibir lo invisible: vista ciega, visión verdadera y Ver invisibilidad, contra lo que pide ver
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { contraObjetivo } from './apuntar';
import { puedeAtaqueOportunidad } from './reacciones';
import type { EfectoTemporal, Estado } from './tipos';
import { leVe, percibeInvisible } from './visionMesa';

/** Un personaje invisible en (4,4) y una criatura con esos sentidos a `lejos` casillas. */
function mesa(edicion: '2014' | '2024', sentidos: string, lejos = 1, condiciones: string[] = []): Estado {
  const e = estadoInicial();
  const p = { ...e.personajes[0], edicion, condiciones: ['Invisible'], efectos: [] };
  const f = (id: string, actorId: string, x: number) => ({ id, escenaId: 'esc', actorId, x, y: 4, creada: 1, actualizada: 1 });
  return {
    ...e, party: { ...e.party, reglas: { ...e.party.reglas, edicion } }, personajes: [p], objetos: [], registro: [],
    escenas: [{ id: 'esc', nombre: 'Sala', visible: true, creada: 1, actualizada: 1 }], mesa: { activa: 'esc' },
    bestiario: [{ id: 'c', nombre: 'Bicho', actitud: 'agresiva', ca: 13, pv: 30, sentidos, habilidades: [], botin: [], creada: 1, actualizada: 1, edicion }],
    instancias: [{ id: 'b', nombre: 'Bicho', criaturaId: 'c', pvActual: 30, pvMax: 30, condiciones, creada: 1 }],
    fichas: [f('fp', p.id, 4), f('fb', 'b', 4 + lejos)],
  } as unknown as Estado;
}
const pj = (e: Estado) => e.personajes[0].id;
const desv = (e: Estado) => contraObjetivo(e, pj(e), { cac: true, pies: 5, atacante: 'b', escenaId: 'esc' }).desv;

describe.each(['2014', '2024'] as const)('[%s] lo invisible', (ed) => {
  // [2014] Invisible: «impossible to see without the aid of magic or a special sense»; [2024] «If a creature can somehow see you, you don't gain this benefit against that creature»
  it('sin un sentido especial no se ve: desventaja y sin ataque de oportunidad', () => {
    const e = mesa(ed, 'darkvision 60 ft.');
    expect(leVe(e, 'b', pj(e), { escenaId: 'esc' })).toBe(false);
    expect(desv(e)).toHaveLength(1);
    expect(puedeAtaqueOportunidad(e, 'b', pj(e))).toBe(false);
  });
  it.each(['blindsight 10 ft.', 'truesight 120 ft.', 'vista ciega 30 pies'])('con %s sí, dentro de su alcance', (sentidos) => {
    const e = mesa(ed, sentidos);
    expect(leVe(e, 'b', pj(e), { escenaId: 'esc' })).toBe(true);
    expect(desv(e)).toEqual([]);
    expect(puedeAtaqueOportunidad(e, 'b', pj(e))).toBe(true);
    expect(leVe(mesa(ed, sentidos, 40), 'b', pj(e), { escenaId: 'esc' })).toBe(false);
  });
  it('cegado: la vista ciega vale igual; la visión verdadera, no', () => {
    const ciega = mesa(ed, 'blindsight 10 ft.', 1, ['Cegado']), verdadera = mesa(ed, 'truesight 60 ft.', 1, ['Cegado']);
    expect(leVe(ciega, 'b', pj(ciega), { escenaId: 'esc' })).toBe(true);
    expect(leVe(verdadera, 'b', pj(verdadera), { escenaId: 'esc' })).toBe(false);
  });
  it('Ver invisibilidad, y la del adivino de 2014 solo a 10 pies', () => {
    const e0 = mesa(ed, ''), id = pj(e0);
    const con = (e: Estado, texto: string, nombre = 'x'): Estado => ({
      ...e, instancias: e.instancias!.map((i) => ({ ...i, condiciones: ['Invisible'] })),
      personajes: [{ ...e.personajes[0], efectos: [{ id: 'v', nombre, modificadores: [{ objetivo: 'nota', texto }], duracion: { tipo: 'indefinida' } } as EfectoTemporal] }],
    });
    expect(percibeInvisible(con(e0, 'Ve criaturas invisibles', 'See Invisibility'), id, 'b')).toBe('ojos');
    expect(percibeInvisible(con(e0, 'Ve lo invisible a 10 pies, si está en su línea de visión'), id, 'b')).toBe('ojos');
    expect(percibeInvisible(con(mesa(ed, '', 3), 'Ve lo invisible a 10 pies, si está en su línea de visión'), id, 'b')).toBeNull();
    expect(percibeInvisible(con(e0, 'Otra cosa'), id, 'b')).toBeNull();
  });
});
