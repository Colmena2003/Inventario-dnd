import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { editarObjeto, eliminarObjeto, validarObjeto } from './objetos';
import { alternarSintonia, moverObjeto, validarMovimiento } from './reglas';
import type { Estado, Objeto } from './tipos';

const e0 = estadoInicial();
const aldric = { tipo: 'personaje' as const, id: 'aldric' };
// La espada que Aldric lleva en la mano principal, maldita
const espada = e0.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === 'aldric' && o.equipadoEn?.ranura === 'cuerpoACuerpo' && o.equipadoEn.indice === 0)!;
const conMaldicion = (o: Objeto, extra: Partial<Objeto> = {}): Estado => ({ ...e0, objetos: e0.objetos.map((x) => (x.id === o.id ? { ...x, maldito: true, ...extra } : x)) });

describe('objetos malditos', () => {
  it('equipado no se puede desequipar, dar ni llevar al alijo', () => {
    const e = conMaldicion(espada);
    expect(validarMovimiento(e, espada.id, { propietario: aldric }).ok).toBe(false);
    expect(validarMovimiento(e, espada.id, { propietario: { tipo: 'alijo' } })).toMatchObject({ ok: false, motivo: expect.stringMatching(/maldito/) });
    expect(validarMovimiento(e, espada.id, { propietario: { tipo: 'personaje', id: 'nerys' } }).ok).toBe(false);
    expect(() => moverObjeto(e, espada.id, { propietario: aldric }, 'Aldric')).toThrow(/maldito/);
  });
  it('no se puede quitar poniendo otra arma en su ranura', () => {
    const e = conMaldicion(espada);
    const otra = e.objetos.find((o) => o.id !== espada.id && o.ranuraEquipo === 'cuerpoACuerpo' && !o.equipadoEn && o.propietario.tipo === 'personaje' && o.propietario.id === 'aldric')
      ?? e.objetos.find((o) => o.id !== espada.id && o.ranuraEquipo === 'cuerpoACuerpo' && !o.equipadoEn)!;
    const e2 = otra.propietario.tipo === 'personaje' && otra.propietario.id === 'aldric' ? e : moverObjeto(e, otra.id, { propietario: aldric }, 'DM');
    expect(validarMovimiento(e2, otra.id, { propietario: aldric, equipar: { ranura: 'cuerpoACuerpo', indice: 0 } })).toMatchObject({ ok: false, motivo: expect.stringMatching(/maldito/) });
  });
  it('sin equipar se mueve con normalidad', () => {
    const e = conMaldicion(espada, { equipadoEn: null });
    expect(validarMovimiento(e, espada.id, { propietario: { tipo: 'alijo' } }).ok).toBe(true);
  });
  it('la sintonía no se rompe', () => {
    const e = conMaldicion(espada, { requiereSintonizacion: true, sintonizado: true });
    expect(alternarSintonia(e, espada.id)).toMatchObject({ ok: false, motivo: expect.stringMatching(/maldito/) });
  });
  it('el editor no lo cambia de dueño mientras está equipado, pero al levantar la maldición sí', () => {
    const e = conMaldicion(espada);
    const o = e.objetos.find((x) => x.id === espada.id)!;
    expect(validarObjeto(e, { ...o, propietario: { tipo: 'alijo' } })).toMatch(/maldito/);
    const libre = editarObjeto(e, { ...o, maldito: undefined }, 'DM');
    expect(validarMovimiento(libre, espada.id, { propietario: aldric }).ok).toBe(true);
    expect(eliminarObjeto(libre, espada.id).objetos.some((x) => x.id === espada.id)).toBe(false);
  });
});
