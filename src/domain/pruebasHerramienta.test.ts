// Pruebas con herramientas (pruebasHerramienta.ts), con los textos del compendio.
import { describe, expect, it } from 'vitest';
import objetos from '../data/compendio/objetos.json';
import razas from '../data/compendio/razas.json';
import { rasgoDeEntrada, type EntradaRaza } from './compendio';
import { heroe } from './heroePrueba';
import { nombreHerramienta } from './competenciasEquipo';
import { hoja } from './hoja';
import { prepararForzar, prepararRespuesta, textoQue, validarPedida } from './pedidas';
import { carHerramienta, LADRON, pruebaHerramienta } from './pruebasHerramienta';
import { conCaracteristica, prepararTiradaDeHoja, tiradasDeHoja } from './tiradasHoja';
import type { Estado, HabilidadPj, Personaje } from './tipos';

const CAR = { Strength: 'fue', Dexterity: 'des', Constitution: 'con', Intelligence: 'int', Wisdom: 'sab', Charisma: 'car' } as const;
const mesa = (clase: string, nivel: number, mas: Partial<Personaje> = {}, rasgos: Partial<HabilidadPj>[] = []): Estado => {
  const e = heroe(clase, nivel, undefined, { des: 16, int: 16 });
  return { ...e, objetos: [], personajes: e.personajes.map((p, i) => (i ? p : { ...p, efectos: [], condiciones: [], ...mas, habilidades: [...(p.habilidades ?? []), ...rasgos.map((h, j) => ({ id: `x${j}`, tipo: 'clase' as const, ...h } as HabilidadPj))] })) };
};
const con = (e: Estado, n: string, car?: 'int' | 'des') => pruebaHerramienta(hoja(e, e.personajes[0]), n, car);
const experto = { nombre: 'Experto (nivel 1)', origen: 'clase:rogue:expertise', descripcion: 'Tu bonificador de competencia se duplica en: Sigilo y herramientas de ladrón.' };

const raza = (n: string) => rasgoDeEntrada((razas as unknown as EntradaRaza[]).map((x) => ({ ...x, eligeHabilidades: undefined })).find((x) => x.nombre === n)! as never, 'raza');

describe('pruebas con herramientas', () => {
  it('la característica es la que dice la ficha de 2024 de cada una', () => {
    const l = (objetos as { nombre: string; version: string; descripcion?: string }[]).flatMap((x) => {
      const m = x.version === '2024' && x.descripcion?.match(/Ability: (\w+)/);
      return m ? [[nombreHerramienta(x.nombre === 'Playing Cards' ? 'Playing Card Set' : x.nombre), CAR[m[1] as keyof typeof CAR]] as const] : [];
    });
    expect(l.length).toBeGreaterThan(30);
    expect(l.filter(([n, c]) => carHerramienta(n) !== c)).toEqual([]);
  });
  it('Experto del pícaro duplica la de ladrón, también al forzar un cofre', () => {
    const sin = mesa('clase:rogue', 5), e = mesa('clase:rogue', 5, {}, [experto]);
    expect(con(sin, LADRON)).toMatchObject({ comp: 1, valor: { total: 6 } });
    expect(con(e, LADRON)).toMatchObject({ comp: 2, valor: { total: 9 } });
    expect(prepararForzar(e, e.personajes[0].id, 'herramientas', 'Cofre', () => 10)!.modificador).toBe(9);
  });
  it('Talento fiable vale con ellas en las dos ediciones (11 en 2014, 7 en 2024)', () => {
    for (const [c, n] of [['clase:rogue', 11], ['clase:rogue-2024', 7]] as const) expect(con(mesa(c, n), LADRON).valor.ajusteD20?.minimo).toBe(10);
  });
  it('Tool Expertise [2014, artífice 6] duplica todas; sin competencia, la característica sola', () => {
    expect(con(mesa('clase:artificer', 5), 'herramientas de manitas').valor.total).toBe(6);
    expect(con(mesa('clase:artificer', 6), 'herramientas de manitas')).toMatchObject({ comp: 2, valor: { total: 9 } });
    expect(con(mesa('clase:artificer', 6), 'herramientas de herrero', 'int')).toMatchObject({ comp: 0, valor: { total: 3 } });
  });
  it('Jack of All Trades [2014] no se suma a la competencia entera', () => {
    const e = mesa('clase:bard', 5, { competencias: { herramientas: [LADRON] } as never });
    expect(con(e, LADRON).valor.total).toBe(6);
    expect(con(e, 'herramientas de manitas').valor.total).toBe(4);
  });
  it("Warder's Intuition [2014]: +1d4 con las de ladrón", () => {
    const e = mesa('clase:rogue', 1, {}, [raza('Dwarf (Mark of Warding)')]);
    expect(con(e, LADRON).valor.dados?.map((d) => d.dado)).toEqual(['1d4']);
    expect(con(e, 'herramientas de manitas').valor.dados ?? []).toEqual([]);
  });
  it('Tireless Precision [2014, vedalken]: +1d4 con la herramienta que eligió', () => {
    const v = raza('Vedalken');
    const e = mesa('clase:rogue', 1, {}, [{ ...v, modificadores: v.modificadores!.map((m) => (m.texto === 'Competencia con 1 herramienta a elegir' ? { ...m, texto: 'Competencia con útiles de pintor' } : m)) }]);
    expect(con(e, 'útiles de pintor')).toMatchObject({ comp: 1, valor: { dados: [{ dado: '1d4' }] } });
  });
  it('sale entre lo que puede tirar, y con otra característica si se elige', () => {
    const e = mesa('clase:rogue', 1), p = e.personajes[0], f = tiradasDeHoja(e, p).find((x) => x.herramienta === LADRON)!;
    expect(f).toMatchObject({ motivo: 'Herramientas de ladrón', car: 'des', comp: 1 });
    const conLaud = mesa('clase:bard', 1, { competencias: { herramientas: ['instrumento musical (laúd)'] } as never });
    expect(tiradasDeHoja(conLaud, conLaud.personajes[0]).filter((x) => x.herramienta).map((x) => x.motivo)).toContain('Laúd');
    expect(conCaracteristica(hoja(e, p), f, 'int').car).toBe('int');
    expect(prepararTiradaDeHoja(e, p, f, 'normal', null, () => 10)).toMatchObject({ motivo: 'Herramientas de ladrón (DES)', modificador: 5 });
  });
  it('el Máster la pide y se tira con la hoja de cada uno', () => {
    const e = mesa('clase:rogue', 1), q = { tipo: 'herramienta' as const, herramienta: LADRON, car: 'des' as const }, id = e.personajes[0].id;
    expect(textoQue(q)).toBe('Herramientas de ladrón (DES)');
    expect(validarPedida(e, { que: q, a: [id], cd: 15 })).toBe(null);
    const t = prepararRespuesta(e, { id: 'x', fecha: 1, autor: 'DM', quien: 'dm', tipo: 'pedida', que: q, a: [id] } as never, id, () => 10)!;
    expect(t).toMatchObject({ modificador: 5, motivo: 'Herramientas de ladrón (DES)' });
  });
});
