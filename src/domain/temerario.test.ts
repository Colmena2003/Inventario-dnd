import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { contraObjetivo } from './apuntar';
import { hoja } from './hoja';
import { recetaDe } from './rasgosAuto';
import type { HabilidadPj, Personaje } from './tipos';
import { aplicarEfecto } from './uso';

// En la semilla: Aldric pega con FUE (espada) e Ysolde con DES (estoque)
const base = estadoInicial();

function temerario(idx: number) {
  const h = { id: 'h-tem', nombre: 'Reckless Attack', tipo: 'clase' } as HabilidadPj;
  const p: Personaje = { ...base.personajes[idx], clases: [{ clase: 'Bárbaro', nivel: 2 }], habilidades: [h], efectos: [], condiciones: [], agotamiento: 0 };
  let e = { ...base, personajes: base.personajes.map((x, i) => (i === idx ? p : x)) };
  e = aplicarEfecto(e, [p.id], recetaDe(e, p, h)!.efecto!);
  return { e, p: e.personajes[idx] };
}

describe('Ataque temerario', () => {
  it('da ventaja a los ataques cuerpo a cuerpo con Fuerza, no a los de Destreza', () => {
    const { e, p } = temerario(0);
    expect(hoja(e, p).ataques.find((a) => a.objeto.nombre === 'Hoja del Alba Cenicienta')!.bono.vent).toContain('Ataque temerario');
    const y = temerario(3);
    expect(hoja(y.e, y.p).ataques.find((a) => a.objeto.nombre === 'Estoque de Rivenhold')!.bono.vent ?? []).not.toContain('Ataque temerario');
  });

  it('quien le ataca lo hace con ventaja', () => {
    const { e, p } = temerario(0);
    expect(contraObjetivo(e, p.id, { cac: true }).vent.some((v) => v.includes('ataque temerario'))).toBe(true);
  });
});
