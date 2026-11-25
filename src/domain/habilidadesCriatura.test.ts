import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { crearCriatura, criaturaVacia, validarCriatura } from './bestiario';
import { rasgoACriatura } from './pnj';
import type { HabilidadCriatura } from './tipos';

const datos = (habilidades: HabilidadCriatura[]) => ({ ...criaturaVacia(), nombre: 'Lobo', habilidades });

describe('habilidades de criatura con tiradas, como los rasgos de la ficha', () => {
  it('guarda un mordisco con ataque y daño, y limpia sus dados', () => {
    const r = crearCriatura(estadoInicial(), datos([
      { id: 'h1', tipo: 'accion', nombre: ' Mordisco ', mecanica: 'tirada', tiradas: [{ tipo: 'ataque', formula: '1d20 + 4' }, { tipo: 'dano', formula: '2d4+2', etiqueta: 'perforante' }] },
    ]), 'dm');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const h = r.estado.bestiario!.at(-1)!.habilidades[0];
    expect(h).toMatchObject({ nombre: 'Mordisco', mecanica: 'tirada', tiradas: [{ tipo: 'ataque', formula: '1d20+4' }, { tipo: 'dano', formula: '2d4+2', etiqueta: 'perforante' }] });
  });

  it('una salvación necesita CD y unos dados que se entiendan', () => {
    expect(validarCriatura(datos([{ id: 'h', tipo: 'accion', nombre: 'Aliento', mecanica: 'salvacion', salvacion: { car: 'des' } }]))).toMatch(/Aliento: pon la CD/);
    expect(validarCriatura(datos([{ id: 'h', tipo: 'accion', nombre: 'Garra', mecanica: 'tirada', tiradas: [{ tipo: 'dano', formula: 'mucho' }] }]))).toMatch(/no se entiende/);
    expect(validarCriatura(datos([{ id: 'h', tipo: 'accion', nombre: 'Aliento', mecanica: 'salvacion', salvacion: { car: 'des', cd: 13 }, tiradas: [{ tipo: 'dano', formula: '6d6' }] }]))).toBeNull();
  });

  it('las de solo texto y las «sin descubrir» siguen valiendo sin nombre ni tiradas', () => {
    expect(validarCriatura(datos([{ id: 'h', tipo: 'rasgo' }]))).toBeNull();
    const r = crearCriatura(estadoInicial(), datos([{ id: 'h', tipo: 'rasgo', mecanica: 'texto', tiradas: [{ tipo: 'dano', formula: '1d6' }] }]), 'dm');
    expect(r.ok && r.estado.bestiario!.at(-1)!.habilidades[0].tiradas).toBeUndefined();
  });

  it('al pasar un PNJ al bestiario, su CD y su ataque de conjuros quedan sumados', () => {
    const h = rasgoACriatura({
      id: 'x', nombre: 'Rayo', coste: 'Acción', mecanica: 'tirada',
      tiradas: [{ tipo: 'ataque', formula: '1d20', bonoConjuros: true }, { tipo: 'dano', formula: '1d10', modConjuros: true }],
    }, 'c1', { ataque: 6, cd: 14, mod: 3 });
    expect(h).toMatchObject({ tipo: 'accion', tiradas: [{ tipo: 'ataque', formula: '1d20+6' }, { tipo: 'dano', formula: '1d10+3' }] });
    const s = rasgoACriatura({ id: 'y', nombre: 'Orden', coste: 'Reacción', mecanica: 'salvacion', salvacion: { car: 'sab', cdConjuros: true } }, 'c2', { cd: 14 });
    expect(s).toMatchObject({ tipo: 'reaccion', salvacion: { car: 'sab', cd: 14 } });
    expect(s.salvacion).not.toHaveProperty('cdConjuros');
  });
});
