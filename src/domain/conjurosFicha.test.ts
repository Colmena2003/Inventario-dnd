import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import razas from '../data/compendio/razas.json';
import hechizos from '../data/compendio/hechizos.json';
import { rasgoDeEntrada, type EntradaCompendio } from './compendio';
import { aprenderConjuros, opcionesDe } from './conjuros';
import { rasgosDeConjuros } from './conjurosOtorgados';
import { conConjurosDeSubclase } from './conjurosSubclase';
import { conjurosEnFicha, planesDeFicha, rasgosDeConjurosNuevos, salenPreparados } from './conjurosFicha';
import { estadoVacio } from './objetos';
import { aplicarNivel, catalogoDe, faltaEnNivel, gananciaDeNivel } from './progresion';
import { magiaDeNivel, motivoAprender } from './magiaNivel';
import type { HabilidadPj, Personaje } from './tipos';

const todo = [...(clases as unknown as EntradaCompendio[]), ...(hechizos as unknown as EntradaCompendio[])];
const cat14 = catalogoDe(todo, '2014');
const cat24 = catalogoDe(todo, '2024');
const conjuro = (cat: typeof cat14, nombre: string) => cat.conjuros.find((x) => x.nombre === nombre)!;
const sub = (cat: typeof cat14, clase: string, nombre: RegExp) => cat.clases.find((c) => c.id === clase)!.subclases!.find((s) => nombre.test(s.nombre))!;
const pj = (o: Partial<Personaje>): Personaje => ({ id: 'pj', nombre: 'Prueba', raza: '', clases: [], pvMax: 10, pvActual: 10, condiciones: [], habilidades: [], ...o } as unknown as Personaje);
const ids = () => { let k = 0; return () => `h${k++}`; };

describe('elegir conjuros desde la ficha', () => {
  it('un clérigo de 2024 nivel 5 creado sin conjuros: trucos y preparados que le tocan, hasta nivel 3', () => {
    const p = pj({ clases: [{ clase: 'Clérigo', nivel: 5 }] });
    const [plan] = planesDeFicha(cat24, p);
    expect(plan.clase.id).toBe('clase:cleric-2024');
    expect(plan.nivelMax).toBe(3);
    expect(plan.trucos).toEqual({ cap: 4, hay: 0 });
    expect(plan.conjuros.cap).toBe(9);
    expect(plan.ids).toEqual([]);
    expect(plan.completo).toBe(false);
    expect(salenPreparados(plan)).toBe(true);
  });

  it('lo que ya tiene cuenta como elegido; lo de una dote (con origen) y lo siempre preparado de la subclase, no', () => {
    const life = sub(cat14, 'clase:cleric', /^Life/);
    const nuevo = ids();
    const p = pj({
      clases: [{ clase: 'Clérigo', nivel: 3, subclase: life.nombre, subclaseId: life.id }],
      habilidades: [
        rasgoDeEntrada(conjuro(cat14, 'Guidance'), nuevo()),
        rasgoDeEntrada(conjuro(cat14, 'Healing Word'), nuevo()),
        rasgoDeEntrada(conjuro(cat14, 'Bless'), nuevo()),
        { ...rasgoDeEntrada(conjuro(cat14, 'Light'), nuevo()), origen: 'dote:magic-initiate' },
      ],
    });
    const [plan] = planesDeFicha(cat14, p);
    expect(plan.modo).toBe('lista');
    expect(plan.subclase?.id).toBe(life.id);
    const nombres = plan.ids.map((id) => cat14.conjuros.find((x) => x.id === id)!.nombre).sort();
    expect(nombres).toEqual(['Guidance', 'Healing Word']);
    expect(plan.trucos.hay).toBe(1);
    expect(conjurosEnFicha(cat14, p).size).toBe(4);
  });

  it('multiclase: cada conjuro cuenta en la clase en cuya lista está, o en la que se marcó', () => {
    const nuevo = ids();
    const p = pj({
      clases: [{ clase: 'Mago', nivel: 3 }, { clase: 'Clérigo', nivel: 1 }],
      habilidades: [rasgoDeEntrada(conjuro(cat14, 'Magic Missile'), nuevo()), rasgoDeEntrada(conjuro(cat14, 'Cure Wounds'), nuevo()), rasgoDeEntrada(conjuro(cat14, 'Light'), nuevo())],
    });
    const [mago, clerigo] = planesDeFicha(cat14, p);
    const de = (pl: typeof mago) => pl.ids.map((id) => cat14.conjuros.find((x) => x.id === id)!.nombre).sort();
    expect(mago.clase.id).toBe('clase:wizard');
    expect(mago.modo).toBe('libro');
    expect(mago.nivelMax).toBe(2);
    expect(clerigo.nivelMax).toBe(1);
    expect(clerigo.indice).toBe(1);
    // Light está en las dos listas: va a la primera, salvo que se marque desde la otra
    expect(de(mago)).toEqual(['Light', 'Magic Missile']);
    expect(de(clerigo)).toEqual(['Cure Wounds']);
    const [m2, c2] = planesDeFicha(cat14, p, new Map([[conjuro(cat14, 'Light').id, 1]]));
    expect(de(m2)).toEqual(['Magic Missile']);
    expect(de(c2)).toEqual(['Cure Wounds', 'Light']);
  });

  it('añade varios de una vez, preparados si su clase prepara, sin duplicar, y quita en la misma tanda', () => {
    const nuevo = ids();
    const guia = rasgoDeEntrada(conjuro(cat24, 'Guidance'), 'g1');
    const p = pj({ clases: [{ clase: 'Clérigo', nivel: 5 }], habilidades: [guia] });
    const e = { ...estadoVacio(), personajes: [p] };
    const habs = rasgosDeConjurosNuevos(cat24, p, [conjuro(cat24, 'Bless').id, conjuro(cat24, 'Guidance').id, conjuro(cat24, 'Spirit Guardians').id, conjuro(cat24, 'Thaumaturgy').id], () => true, nuevo);
    expect(habs.map((h) => h.nombre)).toEqual(['Bless', 'Spirit Guardians', 'Thaumaturgy']);
    expect(habs.map((h) => !!h.preparado)).toEqual([true, true, false]);
    const r = aprenderConjuros(e, p.id, habs, ['g1']);
    expect(r.personajes[0].habilidades!.map((h) => h.nombre)).toEqual(['Bless', 'Spirit Guardians', 'Thaumaturgy']);
    // Repetir lo mismo no duplica; sin cambios, avisa
    expect(() => aprenderConjuros(r, p.id, habs, [])).toThrow('No hay cambios');
    expect(() => aprenderConjuros(e, p.id, [{ id: 'x', nombre: 'Rasgo' }], [])).toThrow('Solo se pueden añadir conjuros');
  });

  it('los conjuros escritos a mano o de otra edición se reconocen por el nombre', () => {
    const aMano: HabilidadPj = { id: 'a', nombre: 'bless', tipo: 'conjuro', conjuro: { nivel: 1 } as HabilidadPj['conjuro'] };
    const [plan] = planesDeFicha(cat24, pj({ clases: [{ clase: 'Clérigo', nivel: 1 }], habilidades: [aMano] }));
    expect(plan.ids).toEqual([conjuro(cat24, 'Bless').id]);
  });
});

// Drow Magic (2014): «you can cast the faerie fire spell once with this trait and regain the ability to do so when you finish a
// long rest». No deja gastar espacios: si la clase o la subclase también lo dan, es otro. En 2024: «You can also cast the spell using any spell slots».
describe('el conjuro que la raza da una vez al día no quita el de la clase', () => {
  const deRaza = (cat: typeof cat14, id: string, nivel: number) => rasgosDeConjuros((razas as unknown as Parameters<typeof rasgosDeConjuros>[0][]).find((r) => r.id === id)!, undefined, nivel, cat.conjuros, ids());
  const conEspacios = (p: Personaje, nombre: string) => p.habilidades!.filter((h) => h.nombre === nombre && opcionesDe(p, h).some((o) => !o.innato && !o.gratis && !o.ritual));

  it('2014: el tiefling Oathbreaker lanza Darkness con espacios, y conserva el de su raza', () => {
    const s = sub(cat14, 'clase:paladin', /Oathbreaker/), base = pj({ clases: [{ clase: 'Paladín', nivel: 5, subclase: s.nombre, subclaseId: s.id }], habilidades: deRaza(cat14, 'raza:asmodeus-tiefling', 5) });
    const p = conConjurosDeSubclase(cat14, base, ids());
    expect(p.habilidades!.filter((h) => h.nombre === 'Darkness')).toHaveLength(2);
    expect(conEspacios(p, 'Darkness')).toMatchObject([{ origen: s.id, preparado: true }]);
    expect(p.habilidades!.find((h) => h.nombre === 'Darkness' && h.conjuro!.innato)).toMatchObject({ usosMax: 1 });
    // Repetirlo no pone otro
    expect(conConjurosDeSubclase(cat14, p, ids())).toBe(p);
  });

  it('2014: el drow druida aprende Faerie Fire desde la ficha, y solo una vez', () => {
    const p = pj({ clases: [{ clase: 'Druida', nivel: 5 }], habilidades: deRaza(cat14, 'raza:lolth-sworn-drow', 5) }), x = conjuro(cat14, 'Faerie Fire');
    expect(conjurosEnFicha(cat14, p).has(x.id)).toBe(false);
    const e = aprenderConjuros({ ...estadoVacio(), personajes: [p] }, 'pj', rasgosDeConjurosNuevos(cat14, p, [x.id], () => true, () => 'nuevo'), []);
    expect(conEspacios(e.personajes[0], 'Faerie Fire')).toHaveLength(1);
    expect(() => aprenderConjuros(e, 'pj', [rasgoDeEntrada(x, 'otro')], [])).toThrow('No hay cambios');
  });

  it('2014: también al subir de nivel', () => {
    const clase = cat14.clases.find((c) => c.id === 'clase:bard')!, x = conjuro(cat14, 'Faerie Fire');
    const p = pj({ clases: [{ clase: 'Bardo', nivel: 4, subclase: 'College of Lore', subclaseId: sub(cat14, 'clase:bard', /Lore/).id }], habilidades: deRaza(cat14, 'raza:lolth-sworn-drow', 5), fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 16 } as Partial<Personaje>);
    const g = gananciaDeNivel(clase, 5, p), d = { conjuros: [x.id] };
    expect(motivoAprender(magiaDeNivel(cat14, g, p, {}), x)).toBeNull();
    expect(faltaEnNivel(cat14, g, d, p)).toEqual([]);
    expect(conEspacios(aplicarNivel(p, cat14, clase, 5, d, ids()), 'Faerie Fire')).toHaveLength(1);
  });

  it('2024: el del linaje ya se lanza con espacios, así que no se repite', () => {
    const drow = (razas as { id: string; nombre: string; version: string }[]).find((r) => r.version === '2024' && /drow/i.test(r.nombre))!;
    const p = pj({ clases: [{ clase: 'Druida', nivel: 5 }], habilidades: deRaza(cat24, drow.id, 5) }), x = conjuro(cat24, 'Faerie Fire');
    expect(conEspacios(p, 'Faerie Fire')).toHaveLength(1);
    expect(conjurosEnFicha(cat24, p).has(x.id)).toBe(true);
  });
});
