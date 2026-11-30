import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { ORIGEN_KENSEI } from './armasMonje';
import { cambiarEdicion, type Edicion } from './ediciones';
import { hoja } from './hoja';
import type { Estado, HabilidadPj, Objeto, Personaje } from './tipos';

// [5e] Armas de monje y armas kensei (C-3.2): DES y el dado de Artes marciales, sin armadura ni escudo.
const e0 = estadoInicial();
const arma = (id: string, nombre: string, extra: Partial<Objeto>): Objeto => ({
  id, nombre, rareza: 'común', cantidad: 1, icono: 'sword', categoria: 'Armas', tipo: 'arma', pesoKg: 1, valorPo: 1,
  propietario: { tipo: 'personaje', id: 'pj-m' }, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 }, ranuraEquipo: 'cuerpoACuerpo', ...extra,
} as Objeto);
const DAGA = arma('o-daga', 'Dagger', { tipoArma: 'sencilla', dado: '1d4', tipoDano: 'perforante', propiedades: ['sutil', 'ligera', 'arrojadiza'] });
const ESPADA_CORTA = arma('o-ec', 'Shortsword', { tipoArma: 'marcial', dado: '1d6', tipoDano: 'perforante', propiedades: ['sutil', 'ligera'] });
const ESPADA_LARGA = arma('o-el', 'Longsword', { tipoArma: 'marcial', dado: '1d8', tipoDano: 'cortante', propiedades: ['versatil'], dadoVersatil: '1d10' });
const ARCO_LARGO = arma('o-al', 'Longbow', { tipoArma: 'marcial', dado: '1d8', tipoDano: 'perforante', propiedades: ['municion', 'pesada', 'dosManos'], equipadoEn: { ranura: 'distancia', indice: 0 }, ranuraEquipo: 'distancia', rango: '150/600 pies' });
const CUERO = { ...arma('o-cuero', 'Leather', {}), tipo: 'armadura', equipadoEn: { ranura: 'armadura', indice: 0 }, ranuraEquipo: 'armadura', armadura: { tipo: 'ligera', caBase: 11 } } as Objeto;
const kensei = (nombre: string, arma: string): HabilidadPj => ({ id: `k-${arma}`, nombre, tipo: 'subclase', compendioId: `${ORIGEN_KENSEI}path-of-the-kensei:${arma}`, modificadores: [{ objetivo: 'nota', texto: `Competencia con ${arma}` }] });

function ataque(ed: Edicion, nivel: number, objs: Objeto[], habilidades: HabilidadPj[] = []) {
  const p: Personaje = { ...e0.personajes[0], id: 'pj-m', edicion: ed, clases: [{ clase: 'Monje', nivel }], habilidades, fue: 10, des: 16 };
  const e: Estado = cambiarEdicion({ ...e0, personajes: [p], objetos: objs }, ed);
  return hoja(e, e.personajes[0]).ataques;
}

describe('armas de monje', () => {
  it('2014, monje 11 con daga: DES y el dado de Artes marciales (1d8)', () => {
    const [a] = ataque('2014', 11, [DAGA]);
    expect(a.car).toBe('des');
    expect(a.dado).toBe('1d8');
    expect(a.notas).toContain('Arma de monje');
  });

  it('2014: la espada larga no es arma de monje; con armadura, tampoco la daga', () => {
    expect(ataque('2014', 11, [ESPADA_LARGA])[0].notas).not.toContain('Arma de monje');
    const conCuero = ataque('2014', 11, [DAGA, CUERO])[0];
    expect(conCuero.dado).toBe('1d4');
  });

  it('2024, monje 5 con espada corta (marcial ligera): 1d8', () => {
    const [a] = ataque('2024', 5, [ESPADA_CORTA]);
    expect(a.dado).toBe('1d8');
  });
});

describe('armas kensei (2014)', () => {
  it('espada larga elegida: arma de monje, con su dado si es mejor, y la Parada ágil', () => {
    const [a] = ataque('2014', 3, [ESPADA_LARGA], [kensei('Arma kensei cuerpo a cuerpo: Espada larga', 'espada larga')]);
    expect(a.car).toBe('des');
    expect(a.dado).toBe('1d10');
    expect(a.notas).toContain('Arma kensei (arma de monje)');
    expect(a.notas.some((n) => n.startsWith('Parada ágil'))).toBe(true);
  });

  it('arco largo a nivel 6: Disparo kensei y Golpe certero con el dado de Artes marciales', () => {
    const [a] = ataque('2014', 6, [ARCO_LARGO], [kensei('Arma kensei a distancia: Arco largo', 'arco largo')]);
    expect(a.efectos?.map((x) => [x.id, x.formula])).toEqual([['disparo-kensei', '1d4'], ['golpe-certero', '1d6']]);
    expect(a.notas).toContain('Cuenta como mágica contra resistencias e inmunidades');
  });
});
