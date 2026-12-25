import { describe, expect, it } from 'vitest';
import listaDotes from '../data/compendio/dotes.json';
import listaOpciones from '../data/compendio/opciones.json';
import { estadoInicial } from '../data/semilla';
import { estilosDe } from './estilosCombate';
import { generadorCon } from './dados';
import { hoja } from './hoja';
import { crearObjeto } from './objetos';
import { moverObjeto } from './reglas';
import type { Estado, HabilidadPj, Modificador, Objeto, Personaje } from './tipos';

const e0 = estadoInicial();
const base = e0.personajes[0];
const de = (id: string) => ({ tipo: 'personaje' as const, id });

/** Un personaje sin nada equipado, con FUE 16 / DES 14 y los rasgos dados. */
function conRasgos(habilidades: HabilidadPj[]): Estado {
  const p: Personaje = { ...base, fue: 16, des: 14, caExtra: 0, efectos: [], habilidades };
  return { ...e0, objetos: e0.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === base.id)), personajes: [p] };
}

function equipar(e: Estado, datos: Partial<Objeto>, indice = 0): Estado {
  const o = { id: '', nombre: 'Prueba', icono: 'sword', categoria: 'Armas', rareza: 'comun', cantidad: 1, pesoKg: 1, valorPo: 1, propietario: de(base.id), equipadoEn: null, ...datos } as Objeto;
  const e1 = crearObjeto(e, o, 'Test');
  const nuevo = e1.objetos[e1.objetos.length - 1];
  return moverObjeto(e1, nuevo.id, { propietario: de(base.id), equipar: { ranura: nuevo.ranuraEquipo!, indice } }, 'Test');
}

const ESPADA: Partial<Objeto> = { nombre: 'Espada larga', tipo: 'arma', ranuraEquipo: 'cuerpoACuerpo', dado: '1d8', dadoVersatil: '1d10', tipoDano: 'cortante', propiedades: ['versatil'] };
const CORTA: Partial<Objeto> = { nombre: 'Espada corta', tipo: 'arma', ranuraEquipo: 'cuerpoACuerpo', dado: '1d6', tipoDano: 'perforante', propiedades: ['ligera'] };
const DAGA: Partial<Objeto> = { ...CORTA, nombre: 'Daga', dado: '1d4' };
const MANDOBLE: Partial<Objeto> = { nombre: 'Mandoble', tipo: 'arma', ranuraEquipo: 'cuerpoACuerpo', dado: '2d6', tipoDano: 'cortante', propiedades: ['pesada', 'dosManos'] };
const JABALINA: Partial<Objeto> = { nombre: 'Jabalina', tipo: 'arma', ranuraEquipo: 'distancia', dado: '1d6', tipoDano: 'perforante', propiedades: ['arrojadiza'], rango: '30/120' };
const COTA: Partial<Objeto> = { nombre: 'Cota de mallas', tipo: 'armadura', ranuraEquipo: 'armadura', armadura: { tipo: 'pesada', caBase: 16 } };

const rasgo = (nombre: string, compendioId?: string): HabilidadPj => ({ id: nombre, nombre, tipo: 'clase', ...(compendioId ? { compendioId } : {}) });
const pj = (e: Estado) => e.personajes[0];
const ataque = (e: Estado, nombre: string) => hoja(e, pj(e)).ataques.find((a) => a.objeto.nombre === nombre)!;

describe('Estilos de combate automáticos (antes eran una nota)', () => {
  it('se reconocen en 2014 (opción), 2024 (dote) y por el nombre en castellano', () => {
    expect([...estilosDe({ habilidades: [rasgo('Dueling', 'opcion:dueling')] })]).toEqual(['duelo']);
    expect([...estilosDe({ habilidades: [rasgo('Dueling', 'dote:dueling-2024')] })]).toEqual(['duelo']);
    expect([...estilosDe({ habilidades: [rasgo('Estilo de combate: Defensa')] })]).toEqual(['defensa']);
    expect([...estilosDe({ habilidades: [rasgo('Defensa sin armadura')] })]).toEqual([]);
  });

  it('Defensa: +1 a la CA solo con armadura', () => {
    const sin = conRasgos([rasgo('Defense', 'opcion:defense')]);
    expect(hoja(sin, pj(sin)).ca.total).toBe(12);
    const con = equipar(sin, COTA);
    expect(hoja(con, pj(con)).ca.total).toBe(17);
  });

  it('Duelo: +2 al daño con la espada a una mano (y no la usa a dos manos)', () => {
    const e = equipar(conRasgos([rasgo('Dueling', 'dote:dueling-2024')]), ESPADA);
    expect(ataque(e, 'Espada larga').dano).toBe('1d8+5');
    const sinEstilo = equipar(conRasgos([]), ESPADA);
    expect(ataque(sinEstilo, 'Espada larga').dano).toBe('1d10+3');
  });

  it('Duelo: no con un arma a dos manos ni con un arma en cada mano', () => {
    const grande = equipar(conRasgos([rasgo('Dueling', 'opcion:dueling')]), MANDOBLE);
    expect(ataque(grande, 'Mandoble').dano).toBe('2d6+3');
    const dos = equipar(equipar(conRasgos([rasgo('Dueling', 'opcion:dueling')]), CORTA), DAGA, 1);
    expect(ataque(dos, 'Espada corta').dano).toBe('1d6+3');
  });

  it('Dos armas: la mano secundaria suma el modificador', () => {
    const sin = equipar(equipar(conRasgos([]), CORTA), DAGA, 1);
    expect(ataque(sin, 'Daga').dano).toBe('1d4');
    const con = equipar(equipar(conRasgos([rasgo('Two-Weapon Fighting', 'opcion:two-weapon-fighting')]), CORTA), DAGA, 1);
    expect(ataque(con, 'Daga').dano).toBe('1d4+3');
  });

  it('Arrojadizas: +2 al daño al lanzarla', () => {
    const e = equipar(conRasgos([rasgo('Thrown Weapon Fighting', 'opcion:thrown-weapon-fighting-tce')]), JABALINA);
    expect(ataque(e, 'Jabalina').dano).toBe('1d6+5');
  });

  it('Armas a dos manos: repite los 1 y 2 (2014) o cuentan como 3 (2024), solo a dos manos', () => {
    const gwf = rasgo('Great Weapon Fighting', 'opcion:great-weapon-fighting');
    expect(ataque(equipar(conRasgos([gwf]), MANDOBLE), 'Mandoble').ajusteDados).toEqual({ repetir: 2, origen: 'Estilo de combate: Armas a dos manos' });
    // Versátil a dos manos también; a una mano (con escudo) no
    expect(ataque(equipar(conRasgos([gwf]), ESPADA), 'Espada larga').ajusteDados?.repetir).toBe(2);
    expect(ataque(equipar(conRasgos([gwf]), CORTA), 'Espada corta').ajusteDados).toBeUndefined();
    const e24 = conRasgos([rasgo('Great Weapon Fighting', 'dote:great-weapon-fighting-2024')]);
    const e24b = { ...e24, personajes: [{ ...e24.personajes[0], edicion: '2024' as const }] };
    expect(ataque(equipar(e24b, MANDOBLE), 'Mandoble').ajusteDados?.minimo).toBe(3);
  });

  it('el generador ajustado: repite una vez o sube al mínimo', () => {
    const serie = (xs: number[]) => () => xs.shift()!;
    expect(generadorCon({ repetir: 2, origen: '' }, serie([1, 1]))(6)).toBe(1);
    expect(generadorCon({ repetir: 2, origen: '' }, serie([2, 5]))(6)).toBe(5);
    expect(generadorCon({ minimo: 3, origen: '' }, serie([1]))(6)).toBe(3);
    expect(generadorCon({ minimo: 3, origen: '' }, serie([4]))(6)).toBe(4);
  });
});

describe('Armas cuerpo a cuerpo lanzadas: atacan a distancia, pero no son armas a distancia', () => {
  // [PHB 2014] Archery: «You gain a +2 bonus to attack rolls you make with ranged weapons.» (y la dote de 2024, igual)
  // Sneak Attack (2014 y 2024): «The attack must use a finesse or a ranged weapon.»
  const opciones = listaOpciones as unknown as { nombre: string; version: string; id: string; modificadores: Modificador[] }[];
  const dotes = listaDotes as unknown as typeof opciones;
  const archery = (ed: '2014' | '2024'): HabilidadPj => {
    const x = (ed === '2014' ? opciones : dotes).find((o) => o.nombre === 'Archery' && o.version === ed)!;
    return { id: `arco${ed}`, nombre: x.nombre, tipo: 'clase', compendioId: x.id, modificadores: x.modificadores };
  };
  const ARCO: Partial<Objeto> = { nombre: 'Arco corto', tipo: 'arma', ranuraEquipo: 'distancia', dado: '1d6', tipoDano: 'perforante', propiedades: ['municion', 'dosManos'], rango: '80/320' };
  const DAGA_LANZADA: Partial<Objeto> = { nombre: 'Daga', tipo: 'arma', ranuraEquipo: 'distancia', dado: '1d4', tipoDano: 'perforante', propiedades: ['sutil', 'ligera', 'arrojadiza'], rango: '20/60' };
  it('Tiro con arco: +2 con el arco, no con la jabalina lanzada (2014 y 2024)', () => {
    for (const ed of ['2014', '2024'] as const) {
      const sin = conRasgos([]), con = conRasgos([archery(ed)]);
      expect(ataque(equipar(con, ARCO), 'Arco corto').bono.total - ataque(equipar(sin, ARCO), 'Arco corto').bono.total, ed).toBe(2);
      expect(ataque(equipar(con, JABALINA), 'Jabalina').bono.total, ed).toBe(ataque(equipar(sin, JABALINA), 'Jabalina').bono.total);
    }
  });
  it('Ataque furtivo: con la daga lanzada (sutil) y el arco, no con la jabalina', () => {
    const picaro = (e: Estado): Estado => ({ ...e, personajes: [{ ...pj(e), clases: [{ clase: 'Pícaro', nivel: 3 }], habilidades: [rasgo('Sneak Attack')] }] });
    const furtivo = (e: Estado, nombre: string) => ataque(e, nombre).extras.some((x) => x.origen === 'Sneak Attack');
    expect(furtivo(picaro(equipar(conRasgos([]), JABALINA)), 'Jabalina')).toBe(false);
    expect(furtivo(picaro(equipar(conRasgos([]), DAGA_LANZADA)), 'Daga')).toBe(true);
    expect(furtivo(picaro(equipar(conRasgos([]), ARCO)), 'Arco corto')).toBe(true);
  });
});
