import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import {
  alternarCondicion, cambiarCondiciones, condicionDe, descansarAgotamiento, efectosCondiciones, separarAgotamiento, textoAgotamiento,
} from './condiciones';
import { cambiarEdicion, cumpleEdicion, edicionDe } from './ediciones';
import { hoja } from './hoja';
import { migrar } from './objetos';
import type { Estado, Personaje } from './tipos';

const e0 = estadoInicial();
const conPj = (e: Estado, cambio: Partial<Personaje>): Estado =>
  ({ ...e, personajes: e.personajes.map((p, i) => (i === 0 ? { ...p, condiciones: [], agotamiento: 0, ...cambio } : p)) });
const h = (e: Estado) => hoja(e, e.personajes[0]);

describe('ediciones', () => {
  it('la party juega con 2014 si nadie dice otra cosa, y el DM la cambia', () => {
    expect(edicionDe(e0)).toBe('2014');
    expect(edicionDe(cambiarEdicion(e0, '2024'))).toBe('2024');
    expect(() => cambiarEdicion(e0, '2012' as never)).toThrow();
  });
  it('lo que no tiene edición vale para las dos', () => {
    expect(cumpleEdicion(undefined, '2024')).toBe(true);
    expect(cumpleEdicion('2014', '2024')).toBe(false);
    expect(cumpleEdicion('2014', 'todas')).toBe(true);
  });
});

describe('condiciones', () => {
  it('reconoce los nombres escritos a mano', () => {
    expect(condicionDe('Envenenado')).toBe('envenenado');
    expect(condicionDe('envenenada')).toBe('envenenado');
    expect(condicionDe('Restringido')).toBe('apresado');
    expect(condicionDe('Bendecido · 8 turnos')).toBeNull();
  });

  it('cambian la hoja: desventajas, velocidad 0 y ventaja', () => {
    const base = h(conPj(e0, {}));
    const env = h(conPj(e0, { condiciones: ['envenenado'] }));
    expect(env.ataques[0].bono.desv).toContain('Envenenado');
    expect(env.habilidades.atletismo.desv).toContain('Envenenado');
    expect(env.salvaciones.des.desv ?? []).not.toContain('Envenenado');
    const apresado = h(conPj(e0, { condiciones: ['apresado'] }));
    expect(apresado.velocidad.caminar.total).toBe(0);
    expect(apresado.salvaciones.des.desv).toContain('Apresado');
    expect(h(conPj(e0, { condiciones: ['invisible'] })).ataques[0].bono.vent).toContain('Invisible');
    expect(base.velocidad.caminar.total).toBeGreaterThan(0);
  });

  it('dependen de la edición: el aturdido de 2024 se mueve y el incapacitado tira peor la iniciativa', () => {
    const e14 = conPj(e0, { condiciones: ['aturdido'] });
    const e24 = cambiarEdicion(e14, '2024');
    expect(h(e14).velocidad.caminar.total).toBe(0);
    expect(h(e24).velocidad.caminar.total).toBeGreaterThan(0);
    expect(h(e14).iniciativa.desv ?? []).toEqual([]);
    expect(h(e24).iniciativa.desv).toContain('Aturdido (incapacitado)');
  });

  it('una inmunidad la anula', () => {
    const r = efectosCondiciones({ condiciones: ['envenenado'] }, '2014', ['envenenado']);
    expect(r.activas).toEqual([]);
    expect(r.inmunes).toEqual(['Envenenado']);
  });

  it('se ponen y se quitan sin repetirse', () => {
    expect(alternarCondicion({ condiciones: ['Envenenado'] }, 'envenenado')).toEqual([]);
    expect(alternarCondicion({ condiciones: [] }, 'cegado')).toEqual(['cegado']);
    const id = e0.personajes[0].id;
    expect(cambiarCondiciones(e0, id, { condiciones: ['cegado', 'Cegado', ' '] }).personajes[0].condiciones).toEqual(['cegado']);
    expect(() => cambiarCondiciones(e0, 'nadie', {})).toThrow();
  });
});

describe('agotamiento', () => {
  it('2014: los niveles se acumulan', () => {
    const base = h(conPj(e0, {}));
    const n3 = h(conPj(e0, { agotamiento: 3 }));
    expect(n3.habilidades.atletismo.desv).toContain('Agotamiento 3');
    expect(n3.salvaciones.sab.desv).toContain('Agotamiento 3');
    expect(n3.velocidad.caminar.total).toBe(base.velocidad.caminar.total / 2);
    expect(h(conPj(e0, { agotamiento: 4 })).pvMax.total).toBe(Math.max(1, base.pvMax.total - Math.ceil(base.pvMax.total / 2)));
    expect(h(conPj(e0, { agotamiento: 5 })).velocidad.caminar.total).toBe(0);
    expect(h(conPj(e0, { agotamiento: 6 })).avisos).toContain('Agotamiento 6: muere');
    expect(textoAgotamiento(2, '2014')).toEqual(['Desventaja en las pruebas de característica', 'Velocidad a la mitad']);
  });

  it('2024: −2 por nivel a las pruebas d20 y −5 pies de velocidad', () => {
    const base = h(cambiarEdicion(conPj(e0, {}), '2024'));
    const n2 = h(cambiarEdicion(conPj(e0, { agotamiento: 2 }), '2024'));
    expect(n2.habilidades.atletismo.total).toBe(base.habilidades.atletismo.total - 4);
    expect(n2.salvaciones.con.total).toBe(base.salvaciones.con.total - 4);
    expect(n2.ataques[0].bono.total).toBe(base.ataques[0].bono.total - 4);
    expect(n2.iniciativa.total).toBe(base.iniciativa.total - 4);
    expect(n2.velocidad.caminar.total).toBe(base.velocidad.caminar.total - 10);
    expect(n2.habilidades.atletismo.desv ?? []).toEqual([]);
    expect(n2.pvMax.total).toBe(base.pvMax.total);
  });

  it('va de 0 a 6 y el descanso largo quita un nivel', () => {
    const id = e0.personajes[0].id;
    expect(cambiarCondiciones(e0, id, { agotamiento: 9 }).personajes[0].agotamiento).toBe(6);
    expect('agotamiento' in cambiarCondiciones(e0, id, { agotamiento: 0 }).personajes[0]).toBe(false);
    const e2 = cambiarCondiciones(e0, id, { agotamiento: 2 });
    expect(descansarAgotamiento(e2, [id]).personajes[0].agotamiento).toBe(1);
  });

  it('el agotamiento escrito como condición pasa a su nivel al migrar', () => {
    const p = { ...e0.personajes[0], condiciones: ['Bendecido', 'Agotamiento 2'], agotamiento: undefined };
    expect(separarAgotamiento(p)).toMatchObject({ condiciones: ['Bendecido'], agotamiento: 2 });
    expect(separarAgotamiento({ ...p, condiciones: ['agotamiento'] }).agotamiento).toBe(1);
    const viejo = { ...e0, version: 8, personajes: [p] };
    expect(migrar(viejo).personajes[0]).toMatchObject({ condiciones: ['Bendecido'], agotamiento: 2 });
  });
});
