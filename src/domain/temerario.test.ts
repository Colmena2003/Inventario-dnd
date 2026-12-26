import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { contraObjetivo } from './apuntar';
import { cambiarEdicion, type Edicion } from './ediciones';
import { hoja } from './hoja';
import { recetaDe } from './rasgosAuto';
import type { HabilidadPj, Personaje } from './tipos';
import { aplicarEfecto } from './uso';

// En la semilla: Aldric pega con FUE (espada y jabalinas lanzadas) e Ysolde con DES (estoque)
const base = estadoInicial();

function temerario(idx: number, ed: Edicion = '2014') {
  const h = { id: 'h-tem', nombre: 'Reckless Attack', tipo: 'clase' } as HabilidadPj;
  const p: Personaje = { ...base.personajes[idx], edicion: ed, clases: [{ clase: 'Bárbaro', nivel: 2 }], habilidades: [h], efectos: [], condiciones: [], agotamiento: 0 };
  let e = cambiarEdicion({ ...base, personajes: base.personajes.map((x, i) => (i === idx ? p : x)) }, ed);
  const r = recetaDe(e, p, h)!;
  e = aplicarEfecto(e, [p.id], r.efecto!);
  if (r.efectoYo) e = aplicarEfecto(e, [p.id], r.efectoYo);
  return { e, p: e.personajes[idx], r };
}
const conVentaja = (idx: number, ed: Edicion, arma: string) => {
  const { e, p } = temerario(idx, ed);
  return (hoja(e, p).ataques.find((a) => a.objeto.nombre === arma)!.bono.vent ?? []).some((v) => v.startsWith('Ataque temerario'));
};

describe('Ataque temerario', () => {
  it('da ventaja a los ataques cuerpo a cuerpo con Fuerza, no a los de Destreza (2014 y 2024)', () => {
    for (const ed of ['2014', '2024'] as const) {
      expect(conVentaja(0, ed, 'Hoja del Alba Cenicienta')).toBe(true);
      expect(conVentaja(3, ed, 'Estoque de Rivenhold')).toBe(false);
    }
  });

  it('[2024] «Advantage on attack rolls using Strength»: también las jabalinas lanzadas; [2014] «melee weapon attack rolls», no', () => {
    expect(conVentaja(0, '2024', 'Jabalinas')).toBe(true);
    expect(conVentaja(0, '2014', 'Jabalinas')).toBe(false);
  });

  it('[2014] «during this turn»: la ventaja propia acaba al final de este turno; [2024] «until the start of your next turn»', () => {
    const v14 = temerario(0, '2014').r;
    expect(v14.efectoYo?.duracion).toEqual({ tipo: 'turno', momento: 'fin', enTurno: -1 });
    expect(v14.efectoYo?.modificadores.some((m) => m.objetivo === 'ventaja')).toBe(true);
    expect(v14.efecto!.modificadores.some((m) => m.objetivo === 'ventaja')).toBe(false);
    const v24 = temerario(0, '2024').r;
    expect(v24.efectoYo).toBeUndefined();
    expect(v24.efecto!.duracion).toEqual({ tipo: 'turno', momento: 'inicio' });
    expect(v24.efecto!.modificadores.some((m) => m.objetivo === 'ventaja')).toBe(true);
  });

  it('quien le ataca lo hace con ventaja hasta su próximo turno (2014 y 2024)', () => {
    for (const ed of ['2014', '2024'] as const) {
      const { e, p, r } = temerario(0, ed);
      expect(r.efecto!.duracion).toEqual({ tipo: 'turno', momento: 'inicio' });
      expect(contraObjetivo(e, p.id, { cac: true }).vent.some((v) => v.includes('ataque temerario'))).toBe(true);
    }
  });
});
