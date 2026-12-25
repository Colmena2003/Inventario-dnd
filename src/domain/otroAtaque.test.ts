// El segundo ataque de la maestría Cleave (2024) y de Horde Breaker (2014 y 2024): otroAtaque.ts.

import { describe, expect, it } from 'vitest';
import { accion, aplicarAccion } from './acciones';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { economiaDe } from './economia';
import { segundosAtaques, sinModificador } from './otroAtaque';
import { pasosPendientes } from './siguePaso';
import type { EntradaRegistro, Estado, HabilidadPj, Instancia, Objeto } from './tipos';

type Tirada = Extract<EntradaRegistro, { tipo: 'tirada' }>;
const yo = (e: Estado) => e.personajes[0];
const maestria = { id: 'm', nombre: 'Greataxe (Cleave)', tipo: 'clase', mecanica: 'texto', compendioId: 'maestria:greataxe' } as HabilidadPj;
const horda = (ed: string) => ({ id: 'hb', nombre: 'Presa del cazador: Horde Breaker', tipo: 'subclase', mecanica: 'texto', compendioId: `x${ed}:horde-breaker` }) as HabilidadPj;

/** Un combate en su turno, con el arma en la mano y las criaturas en esas casillas (él, en la 5). */
function mesa(clase: string, rasgos: HabilidadPj[], casillas: Record<string, number>, arma: Partial<Objeto> = {}): Estado {
  const e = heroe(clase, 5), p = { ...yo(e), pvActual: 50, habilidades: [...yo(e).habilidades!, ...rasgos] };
  const bicho = (id: string) => ({ id, criaturaId: 'c1', nombre: id, pvActual: 20, pvMax: 20, condiciones: [], ca: 12 }) as unknown as Instancia;
  return {
    ...e, personajes: [p, ...e.personajes.slice(1)], registro: [], instancias: Object.keys(casillas).map(bicho),
    objetos: [{ id: 'hacha', nombre: 'Greataxe', tipo: 'arma', dado: '1d12', tipoDano: 'cortante', ranuraEquipo: 'cuerpoACuerpo', equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 }, propietario: { tipo: 'personaje', id: p.id }, categoria: 'arma',
      cantidad: 1, modificadores: [], habilidades: [], propiedades: ['pesada', 'dosManos'], ...arma }] as unknown as Estado['objetos'],
    bestiario: [{ id: 'c1', nombre: 'c1', tipo: 'Humanoide', desafio: '1', fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, ca: 12, pv: 20, habilidades: [] }],
    escenas: [{ id: 's', nombre: 's', ancho: 40, alto: 10 }], mesa: { activa: 's' },
    fichas: [{ id: 'f', actorId: p.id, escenaId: 's', x: 5, y: 1 }, ...Object.entries(casillas).map(([id, n]) => ({ id: `f-${id}`, actorId: id, escenaId: 's', x: n % 100, y: Math.floor(n / 100) }))],
    encuentro: { activo: true, ronda: 1, turno: p.id, turnoDesde: 100, orden: [{ id: p.id, tipo: 'personaje', iniciativa: 20, desempate: 0 }] },
  } as unknown as Estado;
}
/** El ataque ya tirado contra uno, con lo que se sepa de él. */
function ataca(e: Estado, a: string, impacta: boolean | null, id = 'a1', conDano = !!impacta): Estado {
  const at = hoja(e, yo(e)).ataques[0], base = { autor: 'X', quien: yo(e).id };
  const x = { ...base, id, fecha: 110, tipo: 'tirada', objetivos: [a], efectos: at.efectos, tirada: { id: `t${id}`, quien: yo(e).id, dados: [{ tipo: 'd20', valor: 12 }], modificador: 5 }, ataque: { personajeId: yo(e).id, objetoId: at.objeto.id, ranura: at.ranura, indice: at.indice } };
  const imp = impacta === null ? [] : [{ ...base, id: `i${id}`, fecha: 111, tipo: 'impacto', respondeA: id, impacta }];
  const dano = conDano ? [{ ...base, id: `d${id}`, fecha: 112, tipo: 'tirada', respondeA: id, tirada: { id: `td${id}`, quien: yo(e).id, dados: [{ tipo: 'd12', valor: 5 }], modificador: 3 } }] : [];
  return { ...e, registro: [...dano, ...imp, x, ...(e.registro ?? [])] as unknown as EntradaRegistro[] };
}
const otros = (e: Estado, id = 'a1') => segundosAtaques(e, e.registro!.find((x) => x.id === id) as Tirada);
const pagar = (e: Estado, otro: 'cleave' | 'horda') => aplicarAccion(e, accion({ tipo: 'atacar-arma', personajeId: yo(e).id, nombre: 'Greataxe', con: { arma: true, otro } }, { rol: { tipo: 'jugador', personajeId: yo(e).id }, actor: 'X' }));

describe('Cleave (2024)', () => {
  // i1 e i2 juntas y a su alcance; i3, junto a i1 pero a 10 pies de él; i4, a su lado y lejos de i1
  const e = mesa('clase:barbarian-2024', [maestria], { i1: 106, i2: 6, i3: 107, i4: 104 });
  it('al acertar, a una segunda criatura a 5 pies de la primera y a su alcance', () => {
    expect(otros(ataca(e, 'i1', true))).toEqual([{ cual: 'cleave', nombre: 'Cleave', objetivos: ['i2'] }]);
    expect(otros(ataca(e, 'i1', false))).toEqual([]);
    expect(otros(ataca(e, 'i1', null))).toEqual([]);
    expect(otros(ataca({ ...e, encuentro: { ...e.encuentro!, turno: 'i1' } }, 'i1', true))).toEqual([]);
    expect(otros(ataca(mesa('clase:barbarian-2024', [], { i1: 106, i2: 6 }), 'i1', true))).toEqual([]);
  });
  it('no gasta nada y es uno por turno', () => {
    const tras = pagar(ataca(e, 'i1', true), 'cleave');
    expect(economiaDe(tras, yo(e).id)).toEqual({ otros: ['cleave'] });
    expect(otros(tras)).toEqual([]);
  });
  it('su daño no suma el modificador, salvo que sea negativo', () => {
    const a = hoja(e, yo(e)).ataques[0], sin = sinModificador(a);
    expect([a.dano, a.danoMod.total]).toEqual(['1d12+3', 3]);
    expect([sin.dano, sin.danoMod.total]).toEqual(['1d12', 0]);
    expect(sinModificador(sin)).toEqual(sin);
    const flojo = { ...e, personajes: [{ ...yo(e), fue: 8 }, ...e.personajes.slice(1)] };
    expect(sinModificador(hoja(flojo, yo(flojo)).ataques[0]).danoMod.total).toBe(-1);
  });
  it('sale sobre la barra cuando el daño del primero ya está tirado', () => {
    const pasos = (x: Estado) => pasosPendientes(x, () => true, 115).map((y) => y.paso);
    expect(pasos(ataca(e, 'i1', true, 'a1', false))).toEqual(['dano']);
    expect(pasos(ataca(e, 'i1', true))).toEqual(['aplicar', 'otro']);
  });
});

describe('Horde Breaker', () => {
  for (const [ed, clase] of [['2014', 'clase:ranger'], ['2024', 'clase:ranger-2024']] as const) {
    it(`(${ed}) dé o no, contra otra a 5 pies de la primera, una vez por turno`, () => {
      const e = mesa(clase, [horda(ed)], { i1: 106, i2: 6, i3: 107 });
      const esperado = [{ cual: 'horda', nombre: 'Horde Breaker', objetivos: ['i2'] }];
      expect(otros(ataca(e, 'i1', true))).toEqual(esperado);
      expect(otros(ataca(e, 'i1', false))).toEqual(esperado);
      expect(otros(pagar(ataca(e, 'i1', true), 'horda'))).toEqual([]);
      // Con un arma a distancia llega a las dos
      const arco = mesa(clase, [horda(ed)], { i1: 120, i2: 121 }, { ranuraEquipo: 'distancia', equipadoEn: { ranura: 'distancia', indice: 0 }, propiedades: ['municion'], rango: '80/320' } as Partial<Objeto>);
      expect(otros(ataca(arco, 'i1', true))[0]?.objetivos).toEqual(['i2']);
      // En 2024, no contra quien ya haya atacado este turno
      expect(otros(ataca(ataca(e, 'i2', false, 'a0'), 'i1', true)).length).toBe(ed === '2024' ? 0 : 1);
    });
  }
});
