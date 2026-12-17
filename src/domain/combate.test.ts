// Mejoras del combate: ventaja y desventaja (también escritas «vt1d20»/«dt1d20»), rango y forma del crítico,
// efectos ligados a un ataque con su confirmación de impacto, y que nada se duplique al sincronizar.

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { tiradaAtaque, tiradaDano, tiradaDeValor } from './ataques';
import {
  combinarModos, crearTirada, criticoDe, dadosCriticos, esTirada, formulaCritica, formulaDe, forzarModo, parsearFormula, total, type Tirada,
} from './dados';
import {
  anotarEfecto, confirmarImpacto, efectosDeTarjeta, efectosParaTarjeta, estadoEfecto, limpiarEfectos, resolucionDe, salvacionDeEfecto, tiradaDeEfecto, tiradasDeEfecto, validarEfecto,
  type ContextoEfecto,
} from './efectosAtaque';
import { prepararTiradaHab, siguienteAtaque } from './habilidades';
import { hoja } from './hoja';
import { editarObjeto } from './objetos';
import { sumarTirada } from './records';
import { crearEntrada, type NuevaEntrada } from './registro';
import type { EfectoAtaque, EntradaRegistro, Estado, TiradaHab } from './tipos';

const e0 = estadoInicial();
const aldric = e0.personajes.find((p) => p.id === 'aldric')!;
const espada = hoja(e0, aldric).ataques.find((a) => a.ranura === 'cuerpoACuerpo')!;
const estilo = { color: '#000000', tinta: '#ffffff', acabado: 'mate' } as const;
const d20 = (valores: number[], extra: Partial<Tirada> = {}): Tirada => ({
  id: 'x', fecha: 0, quien: 'aldric', nombre: 'Aldric', estilo, dados: valores.map((valor) => ({ tipo: 'd20' as const, valor })), modificador: 5, ...extra,
});
/** Un generador que devuelve estos números en orden (y luego 1). */
const secuencia = (...n: number[]) => () => n.shift() ?? 1;

describe('sintaxis vt y dt', () => {
  it('vt1d20+5 tira dos d20 con ventaja; dt1d20+5, con desventaja; 1d20+5, normal', () => {
    expect(parsearFormula('vt1d20+5')).toEqual({ seleccion: { d20: 2 }, modificador: 5, modo: 'ventaja' });
    expect(parsearFormula('dt1d20+5')).toEqual({ seleccion: { d20: 2 }, modificador: 5, modo: 'desventaja' });
    expect(parsearFormula('1d20+5')).toEqual({ seleccion: { d20: 1 }, modificador: 5 });
    expect(parsearFormula('VT d20 - 1')).toEqual({ seleccion: { d20: 2 }, modificador: -1, modo: 'ventaja' });
  });
  it('admite más dados y modificadores detrás', () => {
    expect(parsearFormula('vt1d20+1d4+3')).toEqual({ seleccion: { d20: 2, d4: 1 }, modificador: 3, modo: 'ventaja' });
  });
  it('rechaza lo que no tiene sentido: ventaja de otro dado, de varios d20 o con otro d20 suelto', () => {
    expect(parsearFormula('vt1d6')).toBeNull();
    expect(parsearFormula('vt2d20')).toBeNull();
    expect(parsearFormula('vt1d20+1d20')).toBeNull();
    expect(parsearFormula('vt1d20+vt1d20')).toBeNull();
  });
  it('ventaja y desventaja a la vez se anulan [5e]', () => {
    expect(combinarModos('ventaja', 'desventaja')).toBeUndefined();
    expect(combinarModos('ventaja', 'ventaja', undefined)).toBe('ventaja');
    expect(combinarModos('desventaja', null)).toBe('desventaja');
    expect(combinarModos('ventaja', 'ventaja', 'desventaja')).toBeUndefined();
  });
  it('la tirada sale con ambos dados, cuenta el bueno y la fórmula enseña un solo d20', () => {
    const f = parsearFormula('vt1d20+5')!;
    const t = crearTirada({ quien: 'dm', nombre: 'DM', estilo, ...f }, secuencia(4, 17));
    expect(t.dados.map((d) => d.valor)).toEqual([4, 17]);
    expect(total(t)).toBe(22);
    expect(formulaDe(t)).toBe('1d20 + 5');
    expect(esTirada(t)).toBe(true);
    const mala = crearTirada({ quien: 'dm', nombre: 'DM', estilo, ...parsearFormula('dt1d20+5')! }, secuencia(4, 17));
    expect(total(mala)).toBe(9);
  });
  it('las fórmulas de siempre no cambian', () => {
    expect(parsearFormula('2d6+2')).toEqual({ seleccion: { d6: 2 }, modificador: 2 });
    expect(parsearFormula('1d15', { caseros: true })).toEqual({ seleccion: { d15: 1 }, modificador: 0 });
  });
});

describe('modo elegido para una tirada', () => {
  it('añade el segundo d20 o quita el que sobra, sin tocar lo demás', () => {
    const normal = d20([12]);
    const conV = forzarModo(normal, 'ventaja', secuencia(18));
    expect(conV.modo).toBe('ventaja');
    expect(conV.dados.map((d) => d.valor)).toEqual([12, 18]);
    expect(total(conV)).toBe(23);
    const vuelta = forzarModo(conV, 'normal');
    expect(vuelta.modo).toBeUndefined();
    expect(vuelta.dados.map((d) => d.valor)).toEqual([12]);
    expect(forzarModo(conV, 'desventaja').modo).toBe('desventaja');
    expect(total(forzarModo(conV, 'desventaja'))).toBe(17);
  });
  it('no toca tiradas sin d20 o con varios d20 de base', () => {
    const dano: Tirada = { ...d20([]), dados: [{ tipo: 'd6', valor: 3 }] };
    expect(forzarModo(dano, 'ventaja')).toBe(dano);
    const dos = d20([3, 9]);
    expect(forzarModo(dos, 'ventaja')).toBe(dos);
  });
  it('un arma con desventaja predeterminada y la ventaja de la hoja se anulan [5e]', () => {
    const conDesv = { ...espada, modoBase: 'desventaja' as const };
    expect(tiradaAtaque(conDesv).modo).toBe('desventaja');
    expect(tiradaAtaque({ ...conDesv, bono: { ...conDesv.bono, vent: ['Ayuda'] } }).modo).toBeUndefined();
    // Elegirlo a mano para esta tirada manda (null = normal)
    expect(tiradaAtaque(conDesv, null).modo).toBeUndefined();
    expect(tiradaAtaque(conDesv, 'ventaja').seleccion.d20).toBe(2);
  });
});

describe('rango de crítico', () => {
  it('cuenta solo el d20 natural que vale, sin modificadores', () => {
    expect(criticoDe(d20([19], { critMin: 19 }))).toBe('exito');
    expect(criticoDe(d20([18], { critMin: 19, modificador: 30 }))).toBeNull();
    expect(criticoDe(d20([17], { critMin: 17 }))).toBe('exito');
    expect(criticoDe(d20([1], { critMin: 17 }))).toBe('pifia');
    // Con desventaja, el 19 descartado no cuenta
    expect(criticoDe(d20([19, 5], { critMin: 19, modo: 'desventaja' }))).toBeNull();
  });
  it('las salvaciones no tienen críticos ni pifias', () => {
    expect(criticoDe(d20([20], { sinCritico: true }))).toBeNull();
    expect(criticoDe(d20([1], { sinCritico: true }))).toBeNull();
    const salv = tiradaDeValor(hoja(e0, aldric).salvaciones.des, 'Salvación de Destreza', { salvacion: true });
    expect(salv.sinCritico).toBe(true);
    expect(tiradaDeValor(hoja(e0, aldric).salvaciones.des, 'Atletismo').sinCritico).toBeUndefined();
  });
  it('los récords cuentan los críticos ampliados y no las salvaciones', () => {
    let r = sumarTirada(undefined, d20([18], { critMin: 18, motivo: 'Espada · ataque' }));
    r = sumarTirada(r, d20([20], { sinCritico: true, motivo: 'Salvación de DES' }));
    r = sumarTirada(r, d20([19], { motivo: 'Espada · ataque' }));
    expect(r.aldric.criticos).toBe(1);
  });
  it('un rasgo de ataque lleva su rango de crítico y su modo', () => {
    const t: TiradaHab = { tipo: 'ataque', formula: '1d20+6', critMin: 18, modo: 'ventaja' };
    const prep = prepararTiradaHab({ nombre: 'Golpe' }, t)!;
    expect(prep.critMin).toBe(18);
    expect(prep.modo).toBe('ventaja');
    expect(prep.seleccion.d20).toBe(2);
    // «dt» en la fórmula y ventaja en la tirada se anulan
    expect(prepararTiradaHab({ nombre: 'Golpe' }, { ...t, formula: 'dt1d20+6' })!.seleccion.d20).toBe(1);
    expect(prepararTiradaHab({ nombre: 'Golpe' }, { ...t, formula: 'dt1d20+6' })!.modo).toBeUndefined();
  });
  it('un arma con crítico 18–20 lo manda a la tirada', () => {
    const e = editarObjeto(e0, { ...e0.objetos.find((o) => o.id === espada.objeto.id)!, critico: 18 }, 'Aldric');
    const a = hoja(e, e.personajes.find((p) => p.id === 'aldric')!).ataques.find((x) => x.ranura === 'cuerpoACuerpo')!;
    expect(tiradaAtaque(a).critMin).toBe(18);
  });
});

describe('daño crítico', () => {
  it('por defecto dobla los dados, no el modificador [5e]', () => {
    expect(dadosCriticos({ seleccion: { d4: 2 }, modificador: 3 })).toEqual({ seleccion: { d4: 4 }, modificador: 3 });
  });
  it('Jim\'s Magic Missile: 2d4 con crítico 3d4 son 5d4', () => {
    expect(dadosCriticos({ seleccion: { d4: 2 }, modificador: 0 }, { modo: 'extra', formula: '3d4' })).toEqual({ seleccion: { d4: 5 }, modificador: 0 });
    expect(formulaCritica('2d4', { modo: 'extra', formula: '3d4' })).toBe('5d4');
  });
  it('máximo + tirada: el máximo de los dados se suma como fijo', () => {
    expect(dadosCriticos({ seleccion: { d8: 1 }, modificador: 3 }, { modo: 'maximo' })).toEqual({ seleccion: { d8: 1 }, modificador: 11 });
  });
  it('el arma usa su crítico propio al tirar el daño crítico', () => {
    const cuenta = (s: Record<string, number | undefined>) => Object.values(s).reduce<number>((n, x) => n + (x ?? 0), 0);
    const normal = tiradaDano(espada)!;
    expect(cuenta(tiradaDano(espada, { critico: true })!.seleccion)).toBe(cuenta(normal.seleccion) * 2);
    const propio = tiradaDano({ ...espada, critDano: { modo: 'extra', formula: '1d12' } }, { critico: true })!;
    expect(propio.seleccion.d12).toBe((normal.seleccion.d12 ?? 0) + 1);
    expect(propio.danoCritico).toBe(true);
  });
  it('un rasgo pasa su crítico al botón de daño del ataque', () => {
    const tiradas: TiradaHab[] = [{ tipo: 'ataque', formula: '1d20+5' }, { tipo: 'dano', formula: '2d4', critDano: { modo: 'extra', formula: '3d4' } }];
    expect(siguienteAtaque({ nombre: 'Jim' }, tiradas, {})!.crit).toEqual({ modo: 'extra', formula: '3d4' });
    expect(prepararTiradaHab({ nombre: 'Jim' }, tiradas[1], {}, { critico: true })!.seleccion).toEqual({ d4: 5 });
  });
});

// ── Efectos ligados al ataque ─────────────────────────────────────

const veneno: EfectoAtaque = { id: 'ef-v', nombre: 'Veneno', disparo: 'impacto', tipo: 'dano', formula: '1d6', etiqueta: 'veneno' };
const derribo: EfectoAtaque = { id: 'ef-d', nombre: 'Derribo', disparo: 'critico', tipo: 'condicion', condicion: 'Derribado', salvacion: { car: 'fue', cdConjuros: true } };
const ctx = (c: Partial<ContextoEfecto> = {}): ContextoEfecto => ({ esAtaque: true, crit: null, resolucion: null, danoHecho: false, conDano: true, ...c });

describe('efectos: cuándo se pueden usar', () => {
  it('al impactar espera a que se confirme; un crítico impacta solo y una pifia falla sola', () => {
    expect(estadoEfecto(veneno, ctx()).listo).toBe(false);
    expect(estadoEfecto(veneno, ctx({ resolucion: { impacta: true, como: 'confirmado' } })).listo).toBe(true);
    expect(estadoEfecto(veneno, ctx({ resolucion: { impacta: false, como: 'confirmado' } })).descartado).toBe(true);
    expect(resolucionDe([], 'a', 'exito')).toEqual({ impacta: true, como: 'critico' });
    expect(resolucionDe([], 'a', 'pifia')).toEqual({ impacta: false, como: 'pifia' });
  });
  it('en un crítico solo si lo fue; al fallar solo si falló; al atacar y al usar, siempre', () => {
    expect(estadoEfecto(derribo, ctx()).descartado).toBe(true);
    expect(estadoEfecto(derribo, ctx({ crit: 'exito' })).listo).toBe(true);
    expect(estadoEfecto({ disparo: 'fallo' }, ctx({ resolucion: { impacta: false, como: 'pifia' } })).listo).toBe(true);
    expect(estadoEfecto({ disparo: 'fallo' }, ctx({ resolucion: { impacta: true, como: 'dano' } })).descartado).toBe(true);
    expect(estadoEfecto({ disparo: 'ataque' }, ctx()).listo).toBe(true);
    expect(estadoEfecto({ disparo: 'uso' }, ctx()).listo).toBe(true);
  });
  it('al hacer daño espera al daño (y no pasa si el ataque falló)', () => {
    expect(estadoEfecto({ disparo: 'dano' }, ctx()).listo).toBe(false);
    expect(estadoEfecto({ disparo: 'dano' }, ctx({ danoHecho: true, resolucion: { impacta: true, como: 'dano' } })).listo).toBe(true);
    expect(estadoEfecto({ disparo: 'dano' }, ctx({ resolucion: { impacta: false, como: 'confirmado' } })).descartado).toBe(true);
  });
  it('en una tarjeta sin ataque, todo está disponible', () => {
    expect(estadoEfecto(veneno, ctx({ esAtaque: false })).listo).toBe(true);
    expect(efectosDeTarjeta([veneno], true)).toBeUndefined();
    expect(efectosDeTarjeta([veneno], false)).toEqual([veneno]);
  });
});

describe('efectos: tiradas', () => {
  it('el daño de un efecto se dobla en un crítico; la curación no', () => {
    expect(tiradaDeEfecto(veneno)!.seleccion).toEqual({ d6: 1 });
    expect(tiradaDeEfecto(veneno, { critico: true })!.seleccion).toEqual({ d6: 2 });
    expect(tiradaDeEfecto({ ...veneno, critDano: { modo: 'extra', formula: '2d6' } }, { critico: true })!.seleccion).toEqual({ d6: 3 });
    expect(tiradaDeEfecto({ ...veneno, tipo: 'curacion' }, { critico: true })!.seleccion).toEqual({ d6: 1 });
    expect(tiradaDeEfecto(veneno)!.motivo).toBe('Veneno · daño veneno');
  });
  it('la salvación del objetivo no tiene críticos y la CD de conjuros se fija al atacar', () => {
    const s = salvacionDeEfecto(derribo, 3)!;
    expect(s.sinCritico).toBe(true);
    expect(s.seleccion).toEqual({ d20: 1 });
    expect(efectosParaTarjeta([derribo], { cd: 15 })![0].salvacion).toEqual({ car: 'fue', cd: 15 });
  });
  it('valida y limpia lo que no aplica a su tipo', () => {
    expect(validarEfecto({ ...veneno, nombre: '' })).toMatch(/nombre/);
    expect(validarEfecto({ ...veneno, formula: 'mucho' })).toMatch(/no se entiende/);
    expect(validarEfecto({ ...derribo, condicion: '' })).toMatch(/condición/);
    expect(validarEfecto(derribo)).toBeNull();
    const [l] = limpiarEfectos([{ ...veneno, condicion: 'Derribado', salvacion: { car: 'des', cd: 12 }, critDano: { modo: 'doblar' } }])!;
    expect(l).toEqual({ id: 'ef-v', nombre: 'Veneno', disparo: 'impacto', tipo: 'dano', formula: '1d6', etiqueta: 'veneno' });
    expect(limpiarEfectos([])).toBeUndefined();
  });
});

describe('efectos en el registro: vinculados y sin duplicados', () => {
  const ataque = (e: Estado): { e: Estado; id: string } => {
    const t = crearTirada({ quien: 'aldric', nombre: 'Aldric', estilo, ...tiradaAtaque(espada) }, secuencia(12));
    const entrada = crearEntrada({ autor: 'Aldric', quien: 'aldric', tipo: 'tirada', tirada: t, efectos: [veneno, derribo] } as NuevaEntrada);
    return { e: { ...e, registro: [entrada] }, id: entrada.id };
  };
  const tiradaEf = (respondeA: string, efectoId: string): EntradaRegistro => crearEntrada({
    autor: 'Aldric', quien: 'aldric', tipo: 'tirada', respondeA, efectoId,
    tirada: crearTirada({ quien: 'aldric', nombre: 'Aldric', estilo, ...tiradaDeEfecto(veneno)! }),
  } as NuevaEntrada);

  it('confirmar el impacto se anota una vez: el segundo que lo intenta no cambia nada', () => {
    const { e, id } = ataque(e0);
    const si = crearEntrada({ autor: 'Aldric', quien: 'aldric', tipo: 'impacto', respondeA: id, impacta: true } as NuevaEntrada);
    const no = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'impacto', respondeA: id, impacta: false } as NuevaEntrada);
    const r1 = confirmarImpacto(e, si);
    expect(resolucionDe(r1.registro!, id, null)).toEqual({ impacta: true, como: 'confirmado' });
    expect(confirmarImpacto(r1, no)).toBe(r1);
    // Repetir el mismo cambio (sincronización) tampoco
    expect(confirmarImpacto(r1, si)).toBe(r1);
  });
  it('tirar el daño cuenta como impacto', () => {
    const { e, id } = ataque(e0);
    const dano = crearEntrada({ autor: 'Aldric', quien: 'aldric', tipo: 'tirada', respondeA: id, tirada: crearTirada({ quien: 'aldric', nombre: 'Aldric', estilo, ...tiradaDano(espada)! }) } as NuevaEntrada);
    expect(resolucionDe([dano, ...e.registro!], id, null)).toEqual({ impacta: true, como: 'dano' });
  });
  it('varios efectos quedan colgados del ataque y cada uno se tira una sola vez', () => {
    const { e, id } = ataque(e0);
    let r = anotarEfecto(e, tiradaEf(id, 'ef-v'));
    r = anotarEfecto(r, tiradaEf(id, 'ef-v'));
    r = anotarEfecto(r, tiradaEf(id, 'ef-d:salv'));
    expect(tiradasDeEfecto(r.registro!, id, 'ef-v')).toHaveLength(1);
    expect(tiradasDeEfecto(r.registro!, id, 'ef-d:salv')).toHaveLength(1);
    expect(r.registro!.filter((x) => x.tipo === 'tirada' && x.respondeA === id)).toHaveLength(2);
    // Las tiradas de efectos no cuentan como el daño del ataque
    expect(resolucionDe(r.registro!, id, null)).toBeNull();
  });
});

describe('compatibilidad', () => {
  it('un arma, un rasgo y una tirada de antes funcionan igual sin los campos nuevos', () => {
    expect(tiradaAtaque(espada).critMin).toBeUndefined();
    expect(tiradaAtaque(espada).modo).toBeUndefined();
    expect(prepararTiradaHab({ nombre: 'Viejo' }, { tipo: 'dano', formula: '2d6' }, {}, { critico: true })!.seleccion).toEqual({ d6: 4 });
    expect(esTirada(d20([10]))).toBe(true);
    expect(criticoDe(d20([20]))).toBe('exito');
  });
  it('limpiar un arma guarda solo lo nuevo que aporta', () => {
    const o = e0.objetos.find((x) => x.id === espada.objeto.id)!;
    const e = editarObjeto(e0, { ...o, critico: 20, critDano: { modo: 'doblar' }, efectosAtaque: [] }, 'Aldric');
    const g = e.objetos.find((x) => x.id === o.id)!;
    expect(g.critico).toBeUndefined();
    expect(g.critDano).toBeUndefined();
    expect(g.efectosAtaque).toBeUndefined();
  });
});
