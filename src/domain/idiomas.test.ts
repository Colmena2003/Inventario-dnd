import { describe, expect, it } from 'vitest';
import { idiomaDeIngles, idiomasDe, idiomasDeNota, idiomasParaElegir, type DatosIdiomas } from './idiomas';
import { IDIOMAS_RAZA, IDIOMAS_TRASFONDO } from './idiomasOrigen';

const pj = (x: Partial<DatosIdiomas>): DatosIdiomas => ({ raza: '', clases: [], ...x });

describe('Idiomas (C-6)', () => {
  it('2024: Común y dos a elegir, sea cual sea la especie', () => {
    const i = idiomasDe(pj({ raza: 'Elf', clases: [{ clase: 'Mago', nivel: 1 }] }), '2024');
    expect(i.fijos).toEqual(['Común']);
    expect(i.aElegir).toBe(2);
    expect(i.faltan).toBe(2);
    const con = idiomasDe(pj({ raza: 'Elf', idiomas: ['Élfico', 'Común', 'Enano'] }), '2024');
    expect(con.conocidos).toEqual(['Común', 'Élfico', 'Enano']);
    expect(con.faltan).toBe(0);
  });

  it('2014: los de su raza (rasgo «Languages»), su trasfondo y lo que quede por elegir', () => {
    expect(IDIOMAS_RAZA['2014|Dwarf (Hill)']).toEqual({ fijos: ['Común', 'Enano'] });
    expect(IDIOMAS_RAZA['2014|Elf (High)']).toEqual({ fijos: ['Común', 'Élfico'], elige: 1 });
    expect(IDIOMAS_RAZA['2014|Half-Elf']).toEqual({ fijos: ['Común', 'Élfico'], elige: 1 });
    expect(IDIOMAS_TRASFONDO['2014|Acolyte']).toEqual({ fijos: [], elige: 2 });
    const i = idiomasDe(pj({ raza: 'Elf (High)', trasfondo: 'Acolyte', idiomas: ['Dracónico'] }), '2014');
    expect(i.fijos).toEqual(['Común', 'Élfico']);
    expect(i.aElegir).toBe(3);
    expect(i.faltan).toBe(2);
    expect(i.origenes).toEqual([{ de: 'Raza', cuantos: 1 }, { de: 'Trasfondo', cuantos: 2 }]);
  });

  it('2014: una raza sin rasgo de idiomas (Mordenkainen) sabe Común y otro a elegir', () => {
    expect(IDIOMAS_RAZA['2014|Tabaxi']).toBeUndefined();
    const i = idiomasDe(pj({ raza: 'Tabaxi' }), '2014');
    expect(i.fijos).toEqual(['Común']);
    expect(i.aElegir).toBe(1);
  });

  it('las clases: Druídico, Jerga de ladrones (y otro en 2024) y los del explorador', () => {
    expect(idiomasDe(pj({ clases: [{ clase: 'Druida', nivel: 1 }] }), '2024').fijos).toContain('Druídico');
    const p14 = idiomasDe(pj({ raza: 'Human', clases: [{ clase: 'Pícaro', nivel: 3 }] }), '2014');
    expect(p14.fijos).toContain('Jerga de ladrones');
    expect(p14.aElegir).toBe(1);
    expect(idiomasDe(pj({ clases: [{ clase: 'Pícaro', nivel: 1 }] }), '2024').aElegir).toBe(3);
    // «Pícara» en la ficha es la misma clase
    expect(idiomasDe(pj({ clases: [{ clase: 'Pícara', nivel: 1 }] }), '2024').aElegir).toBe(3);
    expect(idiomasDe(pj({ clases: [{ clase: 'Explorador', nivel: 1 }] }), '2024').aElegir).toBe(2);
    expect(idiomasDe(pj({ clases: [{ clase: 'Explorador', nivel: 2 }] }), '2024').aElegir).toBe(4);
    expect(idiomasDe(pj({ raza: 'Human', clases: [{ clase: 'Explorador', nivel: 6 }] }), '2014').aElegir).toBe(3);
  });

  it('las notas de dotes («Aprende 3 idiomas a elegir»), no las de la raza (ya están en su fila)', () => {
    expect(idiomasDeNota('Aprende 3 idiomas a elegir')).toBe(3);
    expect(idiomasDeNota('Aprende 1 idioma a elegir')).toBe(1);
    const i = idiomasDe(pj({ raza: 'Human', habilidades: [
      { tipo: 'dote', modificadores: [{ objetivo: 'nota', texto: 'Aprende 3 idiomas a elegir' }] },
      { tipo: 'raza', modificadores: [{ objetivo: 'nota', texto: 'Aprende 1 idioma a elegir' }] },
    ] as DatosIdiomas['habilidades'] }), '2014');
    expect(i.aElegir).toBe(4);
  });

  it('nombres y grupos: el Dracónico es exótico en 2014 y estándar en 2024', () => {
    expect(idiomaDeIngles('Elvish')).toBe('Élfico');
    expect(idiomaDeIngles('deep speech')).toBe('Habla profunda');
    const g14 = idiomasParaElegir('2014');
    const g24 = idiomasParaElegir('2024');
    expect(g14[1].idiomas).toContain('Dracónico');
    expect(g24[0].idiomas).toContain('Dracónico');
    expect(g14[0].idiomas).not.toContain('Lengua de signos común');
  });
});
