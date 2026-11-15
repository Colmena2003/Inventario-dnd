import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import objetos from '../data/compendio/objetos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaCompendio, EntradaRaza } from './compendio';
import { baseDeMetodo, borradorVacio, pendientes, usaTasha, vistaPrevia, type Borrador } from './creador';
import { hoja } from './hoja';
import { catalogoDe } from './progresion';
import { cabeTasha, conBonosTasha, motivoTasha, ponerTasha, tashaAplica } from './tasha';

const todo = [clases, dotes, hechizos, objetos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const c14 = catalogoDe(todo, '2014');
const e0 = estadoInicial();
const tiefling = c14.razas.find((r) => r.nombre === 'Tiefling') as EntradaRaza;
const base = (): Borrador => ({ ...borradorVacio(e0), edicion: '2014', metodo: 'estandar', base: baseDeMetodo('estandar'), equipoListo: true });

describe('reglas opcionales de Tasha', () => {
  it('solo caben un +2 y un +1, o tres +1', () => {
    expect(cabeTasha({ car: 2, int: 1 })).toBe(true);
    expect(cabeTasha({ car: 1, int: 1, sab: 1 })).toBe(true);
    expect(cabeTasha({ car: 2, int: 2 })).toBe(false);
    expect(cabeTasha({ car: 1, int: 1, sab: 1, fue: 1 })).toBe(false);
    expect(ponerTasha({ car: 2, int: 1 }, 'fue', 1)).toBeNull();
    expect(ponerTasha({ car: 1, int: 1 }, 'fue', 2)).toBeNull();
    expect(ponerTasha({ car: 2 }, 'car', 0)).toEqual({});
    expect(motivoTasha({ car: 2 })).not.toBeNull();
    expect(motivoTasha({ car: 2, des: 1 })).toBeNull();
  });

  it('sustituye los bonos de la raza y quita su reparto libre', () => {
    expect(tashaAplica('2014', tiefling)).toBe(true);
    expect(tashaAplica('2024', tiefling)).toBe(false);
    const r = conBonosTasha(tiefling, { fue: 2, des: 1 });
    expect(r.modificadores.filter((m) => m.objetivo.startsWith('car:')).map((m) => [m.objetivo, m.valor])).toEqual([['car:fue', 2], ['car:des', 1]]);
  });

  it('el personaje con Tasha recibe el reparto elegido; con las reglas estándar, los bonos de la raza', () => {
    const comun: Borrador = { ...base(), nombre: 'T', claseId: 'clase:fighter', razaId: tiefling.id, trasfondoId: 'trasfondo:soldier', niveles: [{ habilidades: ['acrobacias', 'percepcion'], elecciones: { 'Fighting Style': [{ nombre: 'Defense' }] } }] };
    const tasha: Borrador = { ...comun, tasha: true };
    expect(usaTasha(tasha, tiefling)).toBe(true);
    expect(pendientes(e0, tasha, c14).origen.some((t) => t.startsWith('Tiefling'))).toBe(true);

    const hecho: Borrador = { ...tasha, bonosTasha: { fue: 2, con: 1 } };
    expect(pendientes(e0, hecho, c14).origen.some((t) => t.startsWith('Tiefling'))).toBe(false);
    const p = vistaPrevia(e0, hecho, c14);
    expect(p.tasha).toBe(true);
    const h = hoja(e0, p);
    const h0 = hoja(e0, vistaPrevia(e0, comun, c14));
    expect(h.car.fue.total - h0.car.fue.total).toBe(2);
    expect(h.car.con.total - h0.car.con.total).toBe(1);
    expect(h.car.car.total - h0.car.car.total).toBe(-2);
  });

  it('en 2024 la opción no se aplica: los bonos los da el trasfondo', () => {
    const b: Borrador = { ...base(), edicion: '2024', tasha: true };
    const especie = catalogoDe(todo, '2024').razas[0];
    expect(usaTasha(b, especie)).toBe(false);
  });
});
