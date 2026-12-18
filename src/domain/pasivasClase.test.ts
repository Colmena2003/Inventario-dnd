import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { hoja } from './hoja';
import type { Ficha } from './fichas';
import type { Edicion } from './ediciones';
import type { Estado, HabilidadPj, Personaje } from './tipos';

const e0 = estadoInicial();
const base = e0.personajes[0];
const rasgo = (nombre: string): HabilidadPj => ({ id: nombre, nombre, tipo: 'clase', compendioId: `clase:x:${nombre.toLowerCase().replace(/[^a-z]+/g, '-')}` });

/** Personajes sin objetos (ni armadura), nivel 5 (competencia +3) salvo que se diga. */
function estado(pjs: Partial<Personaje>[], edicion?: Edicion, fichas: Partial<Ficha>[] = []): Estado {
  const personajes = pjs.map((x, i) => ({ ...base, id: `p${i}`, nombre: `Pj${i} Apellido`, fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, pvActual: 20, agotamiento: 0, condiciones: [], efectos: [], competencias: { habilidades: [], salvaciones: [] }, clases: [{ clase: 'Guerrero', nivel: 5 }], ...(edicion ? { edicion } : {}), ...x }) as Personaje);
  return {
    ...e0, objetos: [], personajes,
    fichas: fichas.map((f, i) => ({ id: `f${i}`, escenaId: 'esc', actorId: 'p0', x: 0, y: 0, creada: 0, actualizada: 0, ...f }) as Ficha),
  };
}
const h = (e: Estado, i = 0) => hoja(e, e.personajes[i]);

describe('Pasivos de clase que la hoja aplica sola', () => {
  it('Movimiento rápido del bárbaro: +10 pies sin armadura pesada', () => {
    const e = estado([{ habilidades: [rasgo('Fast Movement')] }]);
    expect(h(e).velocidad.caminar.total).toBe(40);
  });

  it('Movimiento sin armadura del monje escala con su nivel de monje', () => {
    const e = estado([{ clases: [{ clase: 'Monje', nivel: 10 }], habilidades: [rasgo('Unarmored Movement')] }]);
    expect(h(e).velocidad.caminar.total).toBe(50);
  });

  it('Sentido del peligro: ventaja en las salvaciones de DES', () => {
    const e = estado([{ habilidades: [rasgo('Danger Sense')] }]);
    expect(h(e).salvaciones.des.vent).toContain('Danger Sense');
    expect(h(e).salvaciones.fue.vent ?? []).toHaveLength(0);
  });

  it('Alma de diamante: competencia en todas las salvaciones; Mente escurridiza: SAB (y CAR en 2024)', () => {
    const alma = estado([{ habilidades: [rasgo('Diamond Soul')] }]);
    expect(Object.values(h(alma).salvaciones).every((s) => s.competente)).toBe(true);
    expect(h(estado([{ habilidades: [rasgo('Slippery Mind')] }], '2014')).salvaciones.car.competente).toBe(false);
    expect(h(estado([{ habilidades: [rasgo('Slippery Mind')] }], '2024')).salvaciones.car.competente).toBe(true);
  });

  it('Campeón primigenio: +4 FUE y CON, hasta 24 en 2014 y 25 en 2024', () => {
    expect(h(estado([{ fue: 22, habilidades: [rasgo('Primal Champion')] }], '2014')).car.fue.total).toBe(24);
    expect(h(estado([{ fue: 22, habilidades: [rasgo('Primal Champion')] }], '2024')).car.fue.total).toBe(25);
  });

  it('Aprendiz de mucho: media competencia en lo que no domina (2014 también en pruebas de característica)', () => {
    const e14 = estado([{ competencias: { habilidades: ['sigilo'], salvaciones: [] }, habilidades: [rasgo('Jack of All Trades')] }], '2014');
    expect(h(e14).habilidades.arcanos.total).toBe(1);
    expect(h(e14).habilidades.sigilo.total).toBe(3);
    expect(h(e14).pruebas.fue.total).toBe(1);
    const e24 = estado([{ habilidades: [rasgo('Jack of All Trades')] }], '2024');
    expect(h(e24).habilidades.arcanos.total).toBe(1);
    expect(h(e24).pruebas.fue.total).toBe(0);
  });

  it('Atleta excepcional: media hacia arriba en FUE/DES/CON (2014) o ventaja en Atletismo (2024)', () => {
    expect(h(estado([{ habilidades: [rasgo('Remarkable Athlete')] }], '2014')).habilidades.atletismo.total).toBe(2);
    const e24 = h(estado([{ habilidades: [rasgo('Remarkable Athlete')] }], '2024'));
    expect(e24.habilidades.atletismo.total).toBe(0);
    expect(e24.habilidades.atletismo.vent).toContain('Remarkable Athlete');
  });

  it('Aura de protección: el CAR del paladín a las salvaciones de quien esté a 10 pies, y Aura de valor', () => {
    const paladin = { clases: [{ clase: 'Paladín', nivel: 10 }], car: 16, habilidades: [rasgo('Aura of Protection'), rasgo('Aura of Courage')] };
    const cerca = estado([paladin, {}], undefined, [{ actorId: 'p0', x: 0, y: 0 }, { actorId: 'p1', x: 2, y: 0 }]);
    expect(h(cerca).salvaciones.int.total).toBe(3);
    expect(h(cerca, 1).salvaciones.int.fuentes.some((f) => f.origen.startsWith('Aura of Protection'))).toBe(true);
    expect(h(cerca, 1).salvaciones.int.total).toBe(3);
    const lejos = estado([paladin, {}], undefined, [{ actorId: 'p0', x: 0, y: 0 }, { actorId: 'p1', x: 3, y: 0 }]);
    expect(h(lejos, 1).salvaciones.int.total).toBe(0);
    // Inconsciente, no da aura (ni a sí mismo)
    const caido = estado([{ ...paladin, pvActual: 0 }, {}], undefined, [{ actorId: 'p0', x: 0, y: 0 }, { actorId: 'p1', x: 1, y: 0 }]);
    expect(h(caido, 1).salvaciones.int.total).toBe(0);
  });
});
