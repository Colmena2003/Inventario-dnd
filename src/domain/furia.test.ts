import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { cambiarEdicion, type Edicion } from './ediciones';
import { hoja } from './hoja';
import { recetaDe } from './rasgosAuto';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import { aplicarEfecto } from './uso';

// [5e] La Furia suma su daño solo con Fuerza: en 2014, en ataques cuerpo a cuerpo; en 2024, en cualquier ataque con
// Fuerza (también las armas lanzadas). Con Destreza (estoque, daga) no suma nunca.
const base = estadoInicial();
// En la semilla: Aldric pega con FUE (espada y jabalinas lanzadas) e Ysolde con DES (estoque, daga y arco)
const ALDRIC = 0, YSOLDE = 3;

function enFuria(idx: number, ed: Edicion, conFuria: boolean, efectos: Personaje['efectos'] = []): { e: Estado; p: Personaje } {
  const h = { id: 'h-furia', nombre: 'Furia' } as HabilidadPj;
  const p: Personaje = { ...base.personajes[idx], edicion: ed, clases: [{ clase: 'Bárbaro', nivel: 3 }], habilidades: [h], efectos };
  let e = cambiarEdicion({ ...base, personajes: base.personajes.map((x, i) => (i === idx ? p : x)) }, ed);
  if (conFuria) e = aplicarEfecto(e, [p.id], recetaDe(e, p, h)!.efecto!);
  return { e, p: e.personajes[idx] };
}
/** Lo que suma al daño cada arma (por nombre), y el golpe desarmado. */
function danos(idx: number, ed: Edicion, conFuria: boolean, efectos?: Personaje['efectos']): Record<string, number> {
  const { e, p } = enFuria(idx, ed, conFuria, efectos);
  const h = hoja(e, p);
  return { ...Object.fromEntries(h.ataques.map((a) => [a.objeto.nombre, a.danoMod.total])), desarmado: h.desarmado.danoMod.total };
}
const extra = (idx: number, ed: Edicion, arma: string) => danos(idx, ed, true)[arma] - danos(idx, ed, false)[arma];

describe('daño de la Furia según la característica y la edición', () => {
  it('con Fuerza cuerpo a cuerpo suma en las dos ediciones (también desarmado)', () => {
    for (const ed of ['2014', '2024'] as const) {
      expect(extra(ALDRIC, ed, 'Hoja del Alba Cenicienta')).toBe(2);
      expect(extra(ALDRIC, ed, 'desarmado')).toBe(2);
    }
  });

  it('con Destreza (estoque, daga, arco) no suma nunca', () => {
    for (const ed of ['2014', '2024'] as const) {
      expect(extra(YSOLDE, ed, 'Estoque de Rivenhold')).toBe(0);
      expect(extra(YSOLDE, ed, 'Daga')).toBe(0);
      expect(extra(YSOLDE, ed, 'Arco corto de tejo')).toBe(0);
    }
  });

  it('un arma lanzada con Fuerza: no suma en 2014 y sí en 2024', () => {
    expect(extra(ALDRIC, '2014', 'Jabalinas')).toBe(0);
    expect(extra(ALDRIC, '2024', 'Jabalinas')).toBe(2);
  });

  it('los demás bonos al daño cuerpo a cuerpo siguen sumando con Destreza', () => {
    const mas2 = [{ id: 'ef-prueba', nombre: 'Bendición de prueba', duracion: { tipo: 'tiempo' as const, segundos: 60 }, modificadores: [{ objetivo: 'dano:cac' as const, valor: 2 }] }];
    expect(danos(YSOLDE, '2014', false, mas2)['Estoque de Rivenhold'] - danos(YSOLDE, '2014', false)['Estoque de Rivenhold']).toBe(2);
  });
});
