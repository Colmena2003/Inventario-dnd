import { describe, expect, it } from 'vitest';
import conjuros from '../data/compendio/hechizos.json';
import dotes from '../data/compendio/dotes.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { habilidadesAElegir, type EntradaCompendio, type EntradaDote, type EntradaTrasfondo } from './compendio';
import { borradorVacio, dotesDeTrasfondo, elegidoDe, pendientes, vistaPrevia } from './creador';
import { estadoInicial } from '../data/semilla';
import { catalogoDe } from './progresion';

const T = trasfondos as unknown as EntradaTrasfondo[], D = dotes as unknown as EntradaDote[];
const tras = (nombre: string, version: string) => T.find((x) => x.nombre === nombre && x.version === version)!;

describe('lo que un trasfondo deja elegir', () => {
  it('todo trasfondo de 2024 da una dote que existe o deja elegirla, y ninguno de 2014 la nombra sin darla', () => {
    const sin = T.filter((t) => /Feat: /.test(t.descripcion) && !D.some((d) => d.id === t.dote?.id) && !dotesDeTrasfondo({ dotes: D }, t).length);
    expect(sin.map((t) => `${t.version} ${t.nombre}`)).toEqual([]);
    // Genie Touched: «Feat: Magic Initiate (Wizard)»
    expect(tras('Genie Touched', '2024').dote).toEqual({ nombre: 'Magic Initiate (Wizard)', id: 'dote:magic-initiate-2024' });
  });

  it('[RHW] «A Dark Gift feat of your choice»: se elige entre los dones oscuros, y es obligatorio', () => {
    const cat = catalogoDe([...T, ...D, ...(conjuros as unknown as EntradaCompendio[])] as EntradaCompendio[], '2024'), e = estadoInicial();
    const b = (nombre: string, doteId?: string) => ({ ...borradorVacio(e), edicion: '2024' as const, nombre: 'Prueba', trasfondoId: tras(nombre, '2024').id, ...(doteId ? { doteOrigen: { doteId } } : {}) });
    const nombres = dotesDeTrasfondo(cat, tras('Mist Wanderer', '2024')).map((d) => d.nombre);
    expect(nombres).toHaveLength(9);
    expect(nombres).toContain('Gathered Whispers');
    expect(pendientes(e, b('Mist Wanderer'), cat).origen).toContain('Mist Wanderer: elige un don oscuro');
    const suya = b('Mist Wanderer', 'dote:mist-walker-2024-rhw');
    expect(pendientes(e, suya, cat).origen).not.toContain('Mist Wanderer: elige un don oscuro');
    expect(vistaPrevia(e, suya, cat).habilidades!.map((h) => h.nombre)).toContain('Mist Walker');
    // «Survivor or a Dark Gift feat of your choice»: Survivor si no se dice otra
    expect(dotesDeTrasfondo(cat, tras('Haunted One', '2024'))[0].nombre).toBe('Survivor');
    expect(elegidoDe(b('Haunted One'), cat).dote?.nombre).toBe('Survivor');
    expect(elegidoDe(b('Haunted One', 'dote:watchers-2024-rhw'), cat).dote?.nombre).toBe('Watchers');
    expect(dotesDeTrasfondo(cat, tras('Sage', '2024'))).toEqual([]);
  });

  it('[2014] las habilidades a elegir, solo entre las que dice su texto', () => {
    const de = (n: string) => habilidadesAElegir(tras(n, '2014'));
    expect(de('Cloistered Scholar')).toEqual(['arcanos', 'naturaleza', 'religion']);
    expect(de('Haunted One')).toEqual(['arcanos', 'investigacion', 'religion', 'supervivencia']);
    expect(de('Knight of the Order')).toEqual(['arcanos', 'historia', 'naturaleza', 'religion']);
    expect(de('Urban Bounty Hunter')).toEqual(['engano', 'perspicacia', 'persuasion', 'sigilo']);
    // «one Intelligence, Wisdom, or Charisma skill of your choice»
    expect(de('Faction Agent')).toHaveLength(14);
    expect(de('Faction Agent')).not.toContain('atletismo');
    expect(de('Custom Background')).toHaveLength(18);
    expect(de('Planar Philosopher')).toHaveLength(18);
  });
});
