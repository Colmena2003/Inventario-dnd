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
import { esHueco, huecosDeAutomatizacion, soloEligeObjetivos } from './auditoriaCompendio';
import type { EntradaCompendio } from './compendio';

const huecos = huecosDeAutomatizacion([clases, dotes, opciones, razas, trasfondos, hechizos].flatMap((x) => x as unknown as EntradaCompendio[]));
const conocidos = new Set(pendientes as string[]);

describe('auditoría de automatización del compendio', () => {
  it('un rasgo cuya elección ya es un menú del creador, aunque se llame distinto, no cuenta (A2.12)', () => {
    const claves = new Set(huecos.map((h) => h.clave));
    for (const c of ['subclase:fighter-battle-master|3|combat superiority', 'subclase:fighter-battle-master|7|additional maneuvers',
      'subclase:fighter-arcane-archer-xge|3|arcane shot', 'subclase:fighter-rune-knight-tce|3|rune carver',
      'subclase:monk-four-elements|3|disciple of the elements', 'clase:artificer|2|infuse item']) expect(claves.has(c)).toBe(false);
    // Lo que ya tiene menú desde C-6 deja de contar (herramientas del Maestro de batalla, trucos del Iniciado arcano); lo
    // que no, sigue. El dominio a elegir de los Conjuros del vestigio tiene menú desde el 2026-12-21
    expect(claves.has('subclase:fighter-battle-master|3|student of war')).toBe(false);
    expect(claves.has('subclase:cleric-arcana-scag|1|arcane initiate')).toBe(false);
    expect(claves.has('subclase:warlock-vestige-2024-au|3|vestige spells')).toBe(false);
  });

  it('lo que solo pide elegir a quién afecta al usarlo va aparte y no cuenta como hueco (decidido el 2026-11-30)', () => {
    expect(soloEligeObjetivos('Each creature of your choice within 30 feet of you takes radiant damage.')).toBe(true);
    expect(soloEligeObjetivos('As a bonus action, choose one creature you can see within 30 feet of you.')).toBe(true);
    expect(soloEligeObjetivos('Then one ally of your choice within 30 feet of you can also move.')).toBe(true);
    // Una elección de verdad (opciones, tipo de daño) o una segunda elección cada vez: sigue siendo hueco
    expect(soloEligeObjetivos('You gain one of the following options of your choice. Bear. …')).toBe(false);
    expect(soloEligeObjetivos('Creatures of your choice take lightning or thunder damage (choose each time this ability activates).')).toBe(false);
    expect(soloEligeObjetivos('Each creature of your choice … You can also choose one of the following.')).toBe(false);
    const aparte = huecos.filter((h) => !esHueco(h));
    expect(aparte.length).toBeGreaterThan(50);
    expect(aparte.every((h) => h.tipo === 'objetivos-al-usar')).toBe(true);
    expect(aparte.some((h) => h.clave === 'subclase:warlock-celestial-xge|14|searing vengeance')).toBe(true);
    expect(aparte.some((h) => h.clave === 'subclase:sorcerer-storm-xge|6|heart of the storm')).toBe(false);
  });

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
