import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import { estadoInicial } from '../data/semilla';
import { claseEnRegla } from './catalogo';
import type { EntradaCompendio } from './compendio';
import { espaciosDe } from './conjuros';
import type { Edicion } from './ediciones';
import { hoja } from './hoja';
import { idiomasDe } from './idiomas';
import { catalogoDe } from './progresion';
import { ajustarUsosPorNivel, recetaDe } from './rasgosAuto';
import { subirHasta } from './subirPrueba';
import type { Personaje } from './tipos';

const FEMENINA: Record<string, string> = {
  Bárbaro: 'Bárbara', Bardo: 'Barda', Brujo: 'Bruja', Clérigo: 'Clériga', Druida: 'Druidesa', Explorador: 'Exploradora', Guerrero: 'Guerrera',
  Hechicero: 'Hechicera', Mago: 'Maga', Monje: 'Monja', Paladín: 'Paladina', Pícaro: 'Pícara',
};
const todo = [clases, dotes, hechizos, opciones, razas].flatMap((x) => x as unknown as EntradaCompendio[]);
const e0 = estadoInicial();
const nadie = (ed: Edicion): Personaje => ({
  ...e0.personajes[0], id: 'pj-x', edicion: ed, raza: 'Humano', clases: [], habilidades: [], niveles: undefined, efectos: [], condiciones: [], agotamiento: 0,
  fue: 14, des: 14, con: 16, int: 14, sab: 14, car: 14, caracteristicaConjuros: undefined, competencias: { habilidades: ['atletismo', 'sigilo', 'percepcion', 'arcanos'] },
});

/** Lo que hacen las reglas con esa ficha, con la clase escrita de esa forma. */
const reglasDe = (p0: Personaje, escrita: string) => {
  const e = ajustarUsosPorNivel({ ...e0, objetos: [], personajes: [{ ...p0, clases: p0.clases.map((c) => ({ ...c, clase: escrita })) }] }, p0.id), p = e.personajes[0];
  const { p: _suya, ...h } = hoja(e, p);
  return { hoja: h, espacios: espaciosDe(p, [], p.edicion), idiomas: idiomasDe(p, p.edicion!), rasgos: p.habilidades, recetas: p.habilidades!.map((h) => recetaDe(e, p, h)) };
};

describe('la clase escrita en femenino en la ficha', () => {
  it('se llama como en el manual para las reglas; lo que no es una clase del manual no se toca', () => {
    for (const [m, f] of Object.entries(FEMENINA)) expect(claseEnRegla(f)).toBe(m);
    expect(claseEnRegla(' PICARA ')).toBe('Pícaro');
    for (const x of ['Pícaro', 'Rogue', 'Artífice', 'Maga de sangre', 'constructor']) expect(claseEnRegla(x)).toBe(x);
  });

  it('[5e 2014] y [2024]: una pícara embaucadora arcana (Arcane Trickster) y una guerrera con magia (Eldritch Knight) tienen sus espacios', () => {
    const maxDe = (clase: string, subclase: string) => espaciosDe({ ...estadoInicial().personajes[0], clases: [{ clase, nivel: 6, subclase }] }).niveles.map((x) => x.max);
    expect(maxDe('Pícara', 'Arcane Trickster')).toEqual([3]);
    expect(maxDe('Guerrera', 'Eldritch Knight')).toEqual([3]);
  });

  describe.each(['2014', '2024'] as const)('%s: mismas reglas que en masculino a nivel 20, con cada subclase', (ed) => {
    const cat = catalogoDe(todo, ed);
    it.each(cat.clases.filter((c) => FEMENINA[c.nombre]).map((c) => [FEMENINA[c.nombre], c] as const))('%s', (femenina, c) => {
      for (const sub of c.subclases ?? []) {
        const r = subirHasta(cat, nadie(ed), c, sub.id, 20);
        if (r.parado) throw new Error(`${sub.nombre}: ${r.parado}`);
        expect(reglasDe(r.p, femenina), sub.nombre).toEqual(reglasDe(r.p, c.nombre));
      }
    });
  });
});
