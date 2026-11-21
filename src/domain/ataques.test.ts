import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { compararAtaques, tiradaAtaque, tiradaDano } from './ataques';
import { criticoDe, crearTirada, descartados, esTirada, parsearFormula, total, type Tirada } from './dados';
import { hoja } from './hoja';

const e0 = estadoInicial();
const aldric = e0.personajes.find((p) => p.id === 'aldric')!;
const espada = hoja(e0, aldric).ataques.find((a) => a.ranura === 'cuerpoACuerpo')!;

describe('combate comparado', () => {
  const desarmado = { ...hoja(e0, aldric).desarmado, dado: '1', extras: [], danoMod: { base: 0, total: 0, fuentes: [] } };
  const precisa = { ...espada, dado: '1d4', bono: { ...espada.bono, total: 12 }, danoMod: desarmado.danoMod,
    extras: [{ dado: '10d6', condicion: 'contra no muertos', origen: 'Consagrada' }] };
  const potente = { ...espada, dado: '1d6+1d4+2', bono: { ...espada.bono, total: 6 }, danoMod: desarmado.danoMod,
    extras: [{ dado: '1d8+1', origen: 'Fuego' }] };

  it('elige por separado la precisión y el daño de una tirada normal', () => {
    const secundaria = { ...potente, indice: 1, dado: '12d12', bono: { ...espada.bono, total: 20 } };
    const invalida = { ...secundaria, indice: 0, valido: false };
    const resultado = compararAtaques({ ataques: [precisa, potente, secundaria, invalida], desarmado });
    expect(resultado.mejorBono).toBe(precisa);
    expect(resultado.mejorDano?.ataque).toBe(potente);
    expect(resultado.mejorDano?.media).toBe(13.5);
    expect(compararAtaques({ ataques: [precisa], desarmado }).mejorDano?.media).toBe(2.5);
  });

  it('incluye el golpe desarmado aunque su daño fijo quede en cero', () => {
    const golpe = { ...desarmado, danoMod: { ...desarmado.danoMod, total: -2 } };
    const resultado = compararAtaques({ ataques: [], desarmado: golpe });
    expect(resultado.mejorBono).toBe(golpe);
    expect(resultado.mejorDano).toMatchObject({ ataque: golpe, media: 0 });
  });
});

describe('fórmulas de dados', () => {
  it('entiende varias formas y rechaza lo que no se puede tirar en 3D', () => {
    expect(parsearFormula('2d6+2')).toEqual({ seleccion: { d6: 2 }, modificador: 2 });
    expect(parsearFormula('1d8 + 1d6 − 1')).toEqual({ seleccion: { d8: 1, d6: 1 }, modificador: -1 });
    expect(parsearFormula('d20')).toEqual({ seleccion: { d20: 1 }, modificador: 0 });
    expect(parsearFormula('1d3')).toBeNull();
    expect(parsearFormula('5')).toBeNull();
    expect(parsearFormula('2d6 de fuego')).toBeNull();
    expect(parsearFormula('30d6')).toBeNull();
  });
});

describe('ventaja y crítico', () => {
  const t = (valores: number[], extra: Partial<Tirada> = {}): Tirada => ({
    id: 'x', fecha: 0, quien: 'dm', nombre: 'DM', estilo: { color: '#000000', tinta: '#ffffff', acabado: 'mate' },
    dados: valores.map((valor) => ({ tipo: 'd20' as const, valor })), modificador: 3, ...extra,
  });
  it('con ventaja cuenta el d20 más alto; con desventaja, el más bajo', () => {
    expect(total(t([4, 17], { modo: 'ventaja' }))).toBe(20);
    expect(total(t([4, 17], { modo: 'desventaja' }))).toBe(7);
    expect([...descartados(t([4, 17], { modo: 'ventaja' }))]).toEqual([0]);
  });
  it('el crítico mira solo el dado que cuenta y el rango del arma', () => {
    expect(criticoDe(t([20, 3], { modo: 'desventaja' }))).toBeNull();
    expect(criticoDe(t([19], { critMin: 19 }))).toBe('exito');
    expect(criticoDe(t([1]))).toBe('pifia');
  });
  it('una tirada creada pasa la validación al llegar a otro jugador', () => {
    const x = crearTirada({ quien: 'aldric', nombre: 'Aldric', estilo: { color: '#112233', tinta: '#ffffff', acabado: 'metal' }, seleccion: { d20: 2 }, modificador: 5, modo: 'ventaja', motivo: 'Espada · ataque' });
    expect(esTirada(x)).toBe(true);
    expect(esTirada({ ...x, modo: 'trampa' })).toBe(false);
  });
});

describe('tiradas de armas', () => {
  it('ataque: 1d20 + bono, o 2d20 con ventaja', () => {
    expect(tiradaAtaque(espada)).toMatchObject({ seleccion: { d20: 1 }, modificador: espada.bono.total });
    expect(tiradaAtaque(espada, 'ventaja')).toMatchObject({ seleccion: { d20: 2 }, modo: 'ventaja' });
  });
  it('daño: dados del arma, modificador y extras; en crítico se doblan los dados', () => {
    const d = tiradaDano(espada)!;
    expect(d.modificador).toBe(espada.danoMod.total);
    const crit = tiradaDano(espada, { critico: true })!;
    for (const [tipo, n] of Object.entries(d.seleccion)) expect(crit.seleccion[tipo as 'd8']).toBe(n! * 2);
    expect(crit.modificador).toBe(d.modificador);
  });
});

describe('daño mínimo', () => {
  it('el daño de un arma no baja de 0 aunque el modificador sea negativo', async () => {
    const { total } = await import('./dados');
    const d = tiradaDano({ ...espada, dado: '1d4', extras: [], danoMod: { ...espada.danoMod, total: -3 } })!;
    expect(d.minimo).toBe(0);
    expect(total({ dados: [{ tipo: 'd4', valor: 1 }], modificador: d.modificador, minimo: d.minimo })).toBe(0);
    expect(total({ dados: [{ tipo: 'd4', valor: 1 }], modificador: -3 })).toBe(-2);
  });
});
