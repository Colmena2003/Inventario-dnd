import { describe, expect, it } from 'vitest';
import dotes from '../data/compendio/dotes.json';
import razas from '../data/compendio/razas.json';
import { eleccionesDeNotas, modsDeNotas, rasgoDeEntrada, type EntradaDote, type EntradaRaza } from './compendio';
import { competenciasEquipo, textosCompetencias } from './competenciasEquipo';
import type { HabilidadPj } from './tipos';

const raza = (id: string) => (razas as unknown as EntradaRaza[]).find((x) => x.id === id || x.nombre === id)!;
const dote = (nombre: string, version: string) => (dotes as unknown as EntradaDote[]).find((x) => x.nombre === nombre && x.version === version)!;

describe('Elecciones de las notas (C-6, parte 3)', () => {
  it('lee lo que piden las notas de razas y dotes', () => {
    // [PHB 2014] «smith's tools, brewer's supplies, or mason's tools»
    expect(eleccionesDeNotas(raza('Dwarf (Hill)'))).toEqual({ herramientas: 1, deHerramientas: ['herramientas de herrero', 'útiles de cervecero', 'herramientas de albañil'] });
    expect(eleccionesDeNotas(dote('Weapon Master', '2014'))).toEqual({ armas: 4 });
    expect(eleccionesDeNotas(dote('Skill Expert', '2014')).pericias).toBe(1);
    expect(eleccionesDeNotas(raza('raza:elf-wood-elf-lineage-2024')).habilidad).toEqual({ cuantas: 1, de: ['perspicacia', 'percepcion', 'supervivencia'] });
  });

  it('lo elegido pasa a la ficha: herramientas y armas como competencias, pericia y habilidad', () => {
    const r = rasgoDeEntrada(raza('Dwarf (Hill)'), 'r1', { herramientas: ['herramientas de herrero'] });
    const comp = competenciasEquipo({ clases: [{ clase: 'Guerrero', nivel: 1 }], habilidades: [r as HabilidadPj], edicion: '2014', raza: 'Dwarf (Hill)' }, '2014');
    expect(textosCompetencias(comp).herramientas).toMatch(/herrero/i);
    // El elfo de 2024 ya pide su habilidad (eligeHabilidades): la nota solo limita la lista y no añade otra elección
    const elfo = raza('raza:elf-wood-elf-lineage-2024');
    expect(elfo.eligeHabilidades).toBe(1);
    expect(modsDeNotas(elfo, { habilidadesNota: ['percepcion'] })).toEqual([]);
    expect(modsDeNotas({ modificadores: elfo.modificadores }, { habilidadesNota: ['percepcion', 'atletismo'] })).toEqual([{ objetivo: 'compHab', texto: 'percepcion' }]);
    expect(modsDeNotas(dote('Skill Expert', '2014'), { pericias: ['sigilo', 'arcanos'] })).toEqual([{ objetivo: 'pericia', texto: 'sigilo' }]);
    expect(modsDeNotas(dote('Weapon Master', '2014'), { armas: ['espada larga'] })).toEqual([{ objetivo: 'nota', texto: 'Competencia con espada larga' }]);
  });

  it('sin elegir no falla: la nota original se queda en el rasgo', () => {
    const r = rasgoDeEntrada(raza('Dwarf (Hill)'), 'r1', {});
    expect(r.modificadores?.some((m) => m.objetivo === 'nota' && /herramienta a elegir/.test(m.texto ?? ''))).toBe(true);
  });
});
