import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import type { EntradaClase } from './compendio';
import { REPAROS, textoReparado } from './textoReparado';

const rasgos = (clases as unknown as EntradaClase[]).flatMap((c) => [...(c.rasgos ?? []), ...(c.subclases ?? []).flatMap((s) => s.rasgos)]);

describe('textos de rasgos guardados con el libro en el sitio del nombre', () => {
  it.each(Object.entries(REPAROS))('%s: el de un personaje de antes se lee como en el compendio', (nombre, pares) => {
    const bien = rasgos.find((r) => r.nombre === nombre && pares.every(([, bueno]) => r.descripcion.includes(bueno)))!.descripcion;
    const guardado = pares.reduce((t, [malo, bueno]) => t.replace(bueno, malo), bien);
    expect(guardado).not.toBe(bien);
    expect(textoReparado({ nombre, descripcion: guardado })).toBe(bien);
    expect(textoReparado({ nombre, descripcion: bien })).toBe(bien);
  });

  it('no toca lo que alguien ha escrito a mano ni los demás rasgos', () => {
    expect(textoReparado({ nombre: 'Armor Model', descripcion: 'Mi armadura: EFA' })).toBe('Mi armadura: EFA');
    expect(textoReparado({ nombre: 'Rage', descripcion: 'use of your XPHB' })).toBe('use of your XPHB');
    expect(textoReparado({ nombre: 'Armor Model' })).toBeUndefined();
  });
});
