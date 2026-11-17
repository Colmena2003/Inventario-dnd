import { describe, expect, it } from 'vitest';
import type { Con } from './cargar';
import { prerrequisitoDe } from './dotes';
import { esOpcionDeClase, opcionDe5e } from './opciones';
import { aTexto } from './texto';

const nombreFuente = (s: string) => s;
const opcion = (x: Record<string, unknown>) => ({ name: 'X', source: 'XPHB', edicion: '2024', entries: ['Texto.'], ...x }) as Con;

describe('opciones de clase de 5etools', () => {
  it('prerrequisitos de invocaciones: truco, pacto, otra invocación y objeto', () => {
    expect(prerrequisitoDe([{ spell: ['eldritch blast#c'] }])).toBe('Truco Eldritch Blast');
    expect(prerrequisitoDe([{ spell: ['hex/curse#X'] }])).toBe('Conjuro Hex o un rasgo que maldiga');
    expect(prerrequisitoDe([{ pact: 'Blade', level: { level: 5, class: { name: 'Warlock' } } }])).toBe('Nivel 5 de brujo, Pact of the Blade');
    expect(prerrequisitoDe([{ optionalfeature: ['pact of the blade|xphb'] }])).toBe('Pact of the Blade');
    expect(prerrequisitoDe([{ item: ['A pair of boots (requires attunement)'] }])).toBe('Objeto: A pair of boots (requires attunement)');
  });

  it('dice su tipo y clases, si es repetible y lo que hace en la hoja', () => {
    const arqueria = opcionDe5e(opcion({ name: 'Archery', source: 'PHB', edicion: '2014', featureType: ['FS:F', 'FS:R'] }), {
      curada: { modificadores: [{ objetivo: 'ataque:dist', valor: 2 }] }, nombreFuente,
    });
    expect(arqueria).toMatchObject({ id: 'opcion:archery', tipoOpcion: 'Estilo de combate', clases: ['Guerrero', 'Explorador'], automatizacion: 'completa' });
    const agonizante = opcionDe5e(opcion({ name: 'Agonizing Blast', featureType: ['EI'], entries: ['X.', { type: 'entries', name: 'Repeatable', entries: ['Y.'] }] }), { nombreFuente });
    expect(agonizante).toMatchObject({ id: 'opcion:agonizing-blast-2024', tipoOpcion: 'Invocación sobrenatural', repetible: true, automatizacion: 'texto' });
  });

  it('el renombre de las casas de Eberron no es de clase', () => {
    expect(esOpcionDeClase(opcion({ featureType: ['RP'] }))).toBe(false);
    expect(esOpcionDeClase(opcion({ featureType: ['MV:B'] }))).toBe(true);
  });
});

describe('texto de 5etools', () => {
  it('un título que ya acaba en dos puntos no lleva otro punto', () => {
    expect(aTexto([{ type: 'item', name: 'Skill Proficiencies:', entry: 'Insight' }])).toBe('Skill Proficiencies: Insight');
  });
});
