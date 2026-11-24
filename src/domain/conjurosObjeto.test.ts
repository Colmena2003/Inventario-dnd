import { describe, expect, it } from 'vitest';
import { espaciosDe, gastarEspacio, lanzarConjuro, opcionesDe } from './conjuros';
import { conjurosDeObjetos, espaciosDeObjetos, idConjuroObjeto, listaDeObjetos } from './conjurosObjeto';
import type { Estado, HabilidadPj, Objeto, Personaje } from './tipos';
import { aplicarRecarga, prepararRecarga } from './uso';

const pasoNiebla: HabilidadPj = { id: '', nombre: 'Misty Step', tipo: 'conjuro', compendioId: 'conjuro:misty-step', conjuro: { nivel: 2 } };
const mago = { id: 'p', nombre: 'Elmo', clases: [{ clase: 'Mago', nivel: 3 }], habilidades: [], espaciosUsados: [] } as unknown as Personaje;
const anillo = (o: Partial<Objeto> = {}) => ({
  id: 'o1', nombre: 'Anillo del salto', propietario: { tipo: 'personaje', id: 'p' }, funcionaSinEquipar: true, equipadoEn: null,
  conjuros: [{ hechizo: pasoNiebla, modo: 'aprender', gratis: { usos: 1, descanso: 'largo' } }, { hechizo: { ...pasoNiebla, nombre: 'Shield', compendioId: 'conjuro:shield', conjuro: { nivel: 1 } }, modo: 'lista' }],
  espaciosExtra: [1, 0, 1], ...o,
} as unknown as Objeto);
const estado = (o: Objeto): Estado => ({ personajes: [mago], objetos: [o] } as unknown as Estado);

describe('conjuros y espacios de objetos', () => {
  it('el conjuro que enseña sale en la ficha, siempre preparado y marcado como del objeto, con sus usos gratis', () => {
    const [h] = conjurosDeObjetos(estado(anillo()), mago);
    expect(h).toMatchObject({ id: idConjuroObjeto('o1', 0), nombre: 'Misty Step', preparado: true, fuente: { tipo: 'objeto', nombre: 'Anillo del salto' }, usosGratis: true, usosMax: 1, usos: 1 });
    expect(listaDeObjetos(estado(anillo()), mago).map((x) => x.hechizo.nombre)).toEqual(['Shield']);
  });

  it('sin hacer efecto (otro dueño o sin sintonizar) no da nada', () => {
    expect(conjurosDeObjetos(estado(anillo({ requiereSintonizacion: true })), mago)).toEqual([]);
    expect(espaciosDeObjetos(estado(anillo({ propietario: { tipo: 'alijo' } as Objeto['propietario'] })), mago)).toEqual([]);
  });

  it('se lanza gratis una vez, gasta el uso en el objeto y vuelve con el descanso largo', () => {
    const e = estado(anillo());
    const [h] = conjurosDeObjetos(e, mago);
    expect(opcionesDe(mago, h)[0]).toMatchObject({ gratis: true, nivel: 2, libres: 1 });
    const e1 = lanzarConjuro(e, 'p', h.id, { nivel: 2, gratis: true });
    expect(e1.objetos[0].usosConjuros).toEqual({ 0: 1 });
    expect(conjurosDeObjetos(e1, mago)[0].usos).toBe(0);
    expect(() => lanzarConjuro(e1, 'p', h.id, { nivel: 2, gratis: true })).toThrow();
    expect(aplicarRecarga(e1, prepararRecarga(e1, ['p'], 'corto')).objetos[0].usosConjuros).toEqual({ 0: 1 });
    expect(aplicarRecarga(e1, prepararRecarga(e1, ['p'], 'largo')).objetos[0].usosConjuros).toBeUndefined();
  });

  it('sus espacios se suman a los de la clase, se pintan aparte y se pueden gastar', () => {
    const e = estado(anillo());
    const extra = espaciosDeObjetos(e, mago);
    expect(extra).toEqual([1, 0, 1]);
    // Mago 3: 4 de nivel 1 y 2 de nivel 2; el anillo suma uno de nivel 1 y uno de nivel 3
    expect(espaciosDe(mago, extra).niveles).toEqual([{ nivel: 1, max: 5, usados: 0, extra: 1 }, { nivel: 2, max: 2, usados: 0 }, { nivel: 3, max: 1, usados: 0, extra: 1 }]);
    const e1 = gastarEspacio(e, 'p', 3, 1);
    expect(e1.personajes[0].espaciosUsados?.[2]).toBe(1);
    expect(() => gastarEspacio(estado(anillo({ espaciosExtra: undefined })), 'p', 3, 1)).toThrow();
  });
});
