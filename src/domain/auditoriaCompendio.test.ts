// Trinquete de automatización: ningún hueco nuevo (una elección que se queda en texto) entra sin que se vea, y cada uno
// que se arregla se tacha de la lista. Si falla, `npx tsx scripts/auditoria.ts` dice qué ha cambiado:
//   - hueco nuevo: automatízalo (elección con menú + efecto en la ficha); solo si de verdad no se puede, actualiza la lista;
//   - hueco resuelto: `npx tsx scripts/auditoria.ts --actualizar` para tacharlo (así la lista solo baja).

import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import pendientes from './auditoriaCompendio.pendientes.json';
import { huecosDeAutomatizacion } from './auditoriaCompendio';
import type { EntradaCompendio } from './compendio';

const huecos = huecosDeAutomatizacion([clases, dotes, opciones, razas, trasfondos, hechizos].flatMap((x) => x as unknown as EntradaCompendio[]));
const conocidos = new Set(pendientes as string[]);

describe('auditoría de automatización del compendio', () => {
  it('ninguna ficha manda al jugador a añadir algo a mano', () => {
    expect(huecos.filter((h) => h.tipo === 'añadir-a-mano').map((h) => `${h.donde}: ${h.detalle}`)).toEqual([]);
  });

  it('no hay elecciones nuevas sin automatizar (npx tsx scripts/auditoria.ts)', () => {
    expect(huecos.filter((h) => !conocidos.has(h.clave)).map((h) => `${h.donde}: ${h.detalle}`)).toEqual([]);
  });

  it('lo ya resuelto está tachado de la lista de pendientes (npx tsx scripts/auditoria.ts --actualizar)', () => {
    const ahora = new Set(huecos.map((h) => h.clave));
    expect([...conocidos].filter((c) => !ahora.has(c))).toEqual([]);
  });
});

describe('prioridad de combate (A2.12)', () => {
  it('va primero lo que toca salvaciones, daño, ataques, reacciones, CA o resistencias', async () => {
    const { esDeCombate } = await import('./auditoriaCompendio');
    expect(esDeCombate({ detalle: 'Resistencia a un daño a elegir' })).toBe(true);
    expect(esDeCombate({ detalle: 'You can use your reaction to halve the damage' })).toBe(true);
    expect(esDeCombate({ detalle: 'La app no aplica nada de esto', texto: 'You gain a +1 bonus to AC.' })).toBe(true);
    expect(esDeCombate({ detalle: 'Aprende 1 idioma a elegir' })).toBe(false);
    expect(esDeCombate({ detalle: 'Tamaño a elegir' })).toBe(false);
  });
});
