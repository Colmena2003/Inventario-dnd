import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { extrasCondicionales, tiradaDano } from './ataques';
import { hoja } from './hoja';
import { alternarExtra, extrasOfrecidos, motivoFurtivo } from './furtivo';
import { CONDICION_FURTIVO } from './pasivasClase';
import { crearObjeto } from './objetos';
import { moverObjeto } from './reglas';
import type { Ficha } from './fichas';
import type { Estado, Objeto, Personaje } from './tipos';

const e0 = estadoInicial();
const base = e0.personajes[0];

function estado(fichas: Partial<Ficha>[] = [], aliado: Partial<Personaje> = {}): Estado {
  const picaro: Personaje = { ...base, id: 'p0', nombre: 'Pícara Uno', pvActual: 20, condiciones: [], efectos: [], clases: [{ clase: 'Pícaro', nivel: 5 }], habilidades: [{ id: 's', nombre: 'Sneak Attack', tipo: 'clase' }] };
  const otro: Personaje = { ...base, id: 'p1', nombre: 'Rapunzel Torre', pvActual: 20, condiciones: [], efectos: [], habilidades: [], ...aliado };
  return { ...e0, objetos: [], personajes: [picaro, otro], fichas: fichas.map((f, i) => ({ id: `f${i}`, escenaId: 'esc', actorId: 'p0', x: 0, y: 0, creada: 0, actualizada: 0, ...f }) as Ficha) };
}

function conArma(e: Estado, datos: Partial<Objeto>) {
  const de = { tipo: 'personaje' as const, id: 'p0' };
  const e1 = crearObjeto(e, { id: '', icono: 'sword', categoria: 'Armas', rareza: 'común', cantidad: 1, pesoKg: 1, valorPo: 1, propietario: de, equipadoEn: null, tipo: 'arma', ...datos } as Objeto, 'Test');
  const o = e1.objetos[e1.objetos.length - 1];
  const e2 = moverObjeto(e1, o.id, { propietario: de, equipar: { ranura: o.ranuraEquipo!, indice: 0 } }, 'Test');
  return hoja(e2, e2.personajes[0]).ataques.find((a) => a.objeto.nombre === datos.nombre)!;
}

describe('Ataque furtivo al estilo BG3', () => {
  it('es un daño a elegir solo en armas sutiles o a distancia, con la mitad del nivel en d6', () => {
    const daga = conArma(estado(), { nombre: 'Daga', ranuraEquipo: 'cuerpoACuerpo', dado: '1d4', tipoDano: 'perforante', propiedades: ['sutil', 'ligera'] });
    const i = extrasCondicionales(daga).findIndex((x) => x.condicion === CONDICION_FURTIVO);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(tiradaDano(daga, { condicionales: [i] })!.seleccion).toEqual({ d4: 1, d6: 3 });
    // En un crítico se doblan también sus dados
    expect(tiradaDano(daga, { condicionales: [i], critico: true })!.seleccion).toEqual({ d4: 2, d6: 6 });
    const maza = conArma(estado(), { nombre: 'Maza', ranuraEquipo: 'cuerpoACuerpo', dado: '1d6', tipoDano: 'contundente', propiedades: [] });
    expect(extrasCondicionales(maza).some((x) => x.condicion === CONDICION_FURTIVO)).toBe(false);
  });

  it('vale con ventaja, o sin desventaja con un aliado en pie junto al objetivo', () => {
    const lobo = { actorId: 'lobo' };
    expect(motivoFurtivo(estado(), 'p0', 'lobo', 'ventaja')).toBe('con ventaja');
    const junto = estado([{ ...lobo, x: 5, y: 5 }, { actorId: 'p1', x: 6, y: 5 }]);
    expect(motivoFurtivo(junto, 'p0', 'lobo', undefined)).toBe('Rapunzel junto al objetivo');
    expect(motivoFurtivo(junto, 'p0', 'lobo', 'desventaja')).toBeNull();
    const lejos = estado([{ ...lobo, x: 5, y: 5 }, { actorId: 'p1', x: 8, y: 5 }]);
    expect(motivoFurtivo(lejos, 'p0', 'lobo', undefined)).toBeNull();
    const caido = estado([{ ...lobo, x: 5, y: 5 }, { actorId: 'p1', x: 6, y: 5 }], { pvActual: 0 });
    expect(motivoFurtivo(caido, 'p0', 'lobo', undefined)).toBeNull();
  });

  it('[2024] con Golpe astuto se elige entre el entero y el de un dado menos, solo si se cumple, y nunca los dos', () => {
    const e = estado(), p = { ...e.personajes[0], edicion: '2024' as const, habilidades: [...e.personajes[0].habilidades!, { id: 'g', nombre: 'Cunning Strike' }] } as Personaje;
    const e2 = { ...e, personajes: [p, e.personajes[1]] }, daga = conArma(e2, { nombre: 'Daga', ranuraEquipo: 'cuerpoACuerpo', dado: '1d4', tipoDano: 'perforante', propiedades: ['sutil', 'ligera'] });
    const golpe = { atacanteId: 'p0', objetivoId: 'lobo' };
    expect(extrasOfrecidos(e2, daga, golpe)).toEqual([]);
    const l = extrasOfrecidos(e2, daga, { ...golpe, modo: 'ventaja' });
    expect(l.map((x) => [x.texto, !!x.furtivo])).toEqual([['3d6 perforante', true], ['2d6 perforante', false]]);
    expect(alternarExtra([l[1].i], l, l[0].i)).toEqual([l[0].i]);
  });

  it('al dar se ofrecen los daños que solo cuentan si toca; el furtivo, solo si se cumple', () => {
    const e = estado([], {}), daga = conArma({ ...e, personajes: [{ ...e.personajes[0], efectos: [{ id: 'x', nombre: 'Colmillo', modificadores: [{ objetivo: 'danoExtra', texto: '1d6 radiante', condicion: 'una vez por turno' }], duracion: { tipo: 'indefinida' } }] }, e.personajes[1]] }, { nombre: 'Daga', ranuraEquipo: 'cuerpoACuerpo', dado: '1d4', tipoDano: 'perforante', propiedades: ['sutil', 'ligera'] });
    const golpe = { atacanteId: 'p0', objetivoId: 'lobo' };
    const sin = extrasOfrecidos(e, daga, golpe);
    expect(sin).toMatchObject([{ texto: '1d6 radiante', origen: 'Colmillo', cuando: 'una vez por turno' }]);
    expect(tiradaDano(daga, { condicionales: sin.map((x) => x.i) })!.seleccion).toEqual({ d4: 1, d6: 1 });
    const con = extrasOfrecidos(e, daga, { ...golpe, modo: 'ventaja' });
    expect(con.map((x) => !!x.furtivo).sort()).toEqual([false, true]);
    expect(tiradaDano(daga, { condicionales: con.map((x) => x.i) })!.seleccion).toEqual({ d4: 1, d6: 4 });
  });
});
