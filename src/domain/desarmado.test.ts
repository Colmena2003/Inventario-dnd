import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { tiradaAtaque, tiradaDano } from './ataques';
import { dadoMonje } from './desarmado';
import { cambiarEdicion, type Edicion } from './ediciones';
import { hoja } from './hoja';
import type { Estado, HabilidadPj, Objeto, Personaje } from './tipos';

const e0 = estadoInicial();
const base = e0.personajes[0];
/** Sin objetos: nada le cambia las estadísticas ni le ocupa las manos. */
const vacio: Estado = { ...e0, objetos: e0.objetos.filter((o) => o.propietario.tipo !== 'personaje' || o.propietario.id !== base.id) };

const rasgo = (nombre: string, extra: Partial<HabilidadPj> = {}): HabilidadPj => ({ id: nombre, nombre, ...extra });
const pj = (c: Partial<Personaje> = {}): Personaje => ({
  ...base, raza: 'Humano', clases: [{ clase: 'Guerrero', nivel: 5 }], fue: 14, des: 18, habilidades: [], condiciones: [], efectos: [], agotamiento: 0, ...c,
});
const desarmado = (c: Partial<Personaje> = {}, e: Estado = vacio, ed: Edicion = '2014') => hoja(cambiarEdicion(e, ed), pj(c)).desarmado;

/** Le equipa un objeto en una ranura. */
const conObjeto = (datos: Partial<Objeto>): Estado => ({
  ...vacio,
  objetos: [...vacio.objetos, { id: 'x', nombre: 'X', icono: 'sword', categoria: 'Varios', rareza: 'común', cantidad: 1, pesoKg: 0, valorPo: 0, propietario: { tipo: 'personaje', id: base.id }, ...datos } as Objeto],
});
const espada = conObjeto({ dado: '1d8', ranuraEquipo: 'cuerpoACuerpo', equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 } });
const coraza = conObjeto({ tipo: 'armadura', ranuraEquipo: 'armadura', equipadoEn: { ranura: 'armadura', indice: 0 }, armadura: { tipo: 'media', caBase: 14 } });

describe('ataque desarmado', () => {
  it('de base: FUE + competencia y 1 + FUE contundente, sin dados', () => {
    const a = desarmado();
    expect(a.car).toBe('fue');
    expect(a.bono.total).toBe(2 + 3);
    expect(a.dano).toBe('3');
    expect(a.tipo).toBe('contundente');
    expect(tiradaDano(a)).toMatchObject({ seleccion: {}, modificador: 3 });
  });
  it('no baja de 0 de daño aunque la FUE sea muy baja', () => {
    const a = desarmado({ fue: 6 });
    expect(a.dano).toBe('0');
    expect(tiradaDano(a)?.modificador).toBe(0);
  });
  it('un crítico no cambia un daño fijo; el ataque sí se tira con d20', () => {
    const d = tiradaDano(desarmado(), { critico: true })!;
    expect(d.modificador).toBe(3);
    expect(d.danoCritico).toBeUndefined();
    expect(tiradaAtaque(desarmado()).seleccion).toEqual({ d20: 1 });
  });
  it('el monje usa la mejor entre FUE y DES y su dado sube con el nivel y la edición', () => {
    expect([1, 5, 11, 17].map((n) => dadoMonje(n, '2014'))).toEqual(['1d4', '1d6', '1d8', '1d10']);
    expect([1, 5, 11, 17].map((n) => dadoMonje(n, '2024'))).toEqual(['1d6', '1d8', '1d10', '1d12']);
    const monje = { clases: [{ clase: 'Monje', nivel: 5 }] };
    const a = desarmado(monje);
    expect(a.car).toBe('des');
    expect(a.dano).toBe('1d6+4');
    expect(desarmado(monje, vacio, '2024').dado).toBe('1d8');
    expect(desarmado({ ...monje, fue: 20 }).car).toBe('fue');
  });
  it('multiclase: solo cuentan los niveles de monje', () => {
    expect(desarmado({ clases: [{ clase: 'Guerrero', nivel: 10 }, { clase: 'Monje', nivel: 2 }] }).dado).toBe('1d4');
  });
  it('con armadura el monje pierde las Artes marciales', () => {
    const a = desarmado({ clases: [{ clase: 'Monje', nivel: 5 }] }, coraza);
    expect(a.car).toBe('fue');
    expect(a.dado).toBe('1');
    expect(a.notas.join()).toMatch(/Sin Artes marciales/);
  });
  it('Camorrista y Matón de taberna: 1d4', () => {
    expect(desarmado({ habilidades: [rasgo('Camorrista', { tipo: 'dote' })] }).dano).toBe('1d4+2');
    expect(desarmado({ habilidades: [rasgo('Matón de taberna')] }).dado).toBe('1d4');
    expect(desarmado({ habilidades: [rasgo('Tavern Brawler')] }).dado).toBe('1d4');
  });
  it('estilo de combate desarmado: 1d8 con las manos libres y 1d6 con un arma', () => {
    const h = { habilidades: [rasgo('Estilo de combate: combate desarmado')] };
    expect(desarmado(h).dado).toBe('1d8');
    expect(desarmado(h, espada).dado).toBe('1d6');
  });
  it('un arma natural de la raza cambia dado y tipo; un rasgo con dados manda sobre la raza', () => {
    const tabaxi = desarmado({ raza: 'Tabaxi' });
    expect(tabaxi.dado).toBe('1d6');
    expect(tabaxi.tipo).toBe('cortante');
    const propio = desarmado({ raza: 'Tabaxi', habilidades: [rasgo('Garras', { tipo: 'raza', tiradas: [{ tipo: 'dano', formula: '1d4', etiqueta: 'cortante' }] })] });
    expect(propio.dado).toBe('1d4');
    const texto = desarmado({ habilidades: [rasgo('Cuernos', { tipo: 'raza', descripcion: 'Haces 1d10 de daño perforante.' })] });
    expect(texto.dado).toBe('1d10');
    expect(texto.tipo).toBe('perforante');
  });
  it('un monje con garras sigue cortando aunque el dado sea el suyo', () => {
    const a = desarmado({ raza: 'Tabaxi', clases: [{ clase: 'Monje', nivel: 11 }] });
    expect(a.dado).toBe('1d8');
    expect(a.tipo).toBe('cortante');
  });
  it('un conjuro con nombre de arma natural no cuenta', () => {
    expect(desarmado({ habilidades: [rasgo('Garras de Hadar', { tipo: 'conjuro' })] }).dado).toBe('1');
  });
  it('lo que solo vale mientras dura pide un efecto o condición activa', () => {
    const h = { habilidades: [rasgo('Forma de la bestia', { tipo: 'subclase' })] };
    expect(desarmado(h).dado).toBe('1');
    const a = desarmado({ ...h, condiciones: ['Furia'] });
    expect(a.dado).toBe('1d8');
    expect(a.tipo).toBe('perforante');
    const brazos = { clases: [{ clase: 'Monje', nivel: 5 }], sab: 20, habilidades: [rasgo('Brazos del yo astral', { tipo: 'subclase' })], condiciones: ['Brazos astrales'] };
    expect(desarmado(brazos).car).toBe('sab');
    expect(desarmado(brazos).tipo).toBe('fuerza');
  });
  it('en 2024 avisa de que también agarra o empuja, con su CD', () => {
    expect(desarmado({}, vacio, '2024').notas.join()).toMatch(/CD 13/);
    expect(desarmado().notas.join()).not.toMatch(/agarra/);
  });
});
