import { describe, expect, it } from 'vitest';
import type { Con } from './cargar';
import { prerrequisitoDe } from './dotes';
import { esOpcionDeClase, opcionDe5e } from './opciones';
import { doteDeTrasfondo, trasfondoDe5e } from './trasfondos';
import { aTexto } from './texto';

const nombreFuente = (s: string) => s;
const opcion = (x: Record<string, unknown>) => ({ name: 'X', source: 'XPHB', edicion: '2024', entries: ['Texto.'], ...x }) as Con;

describe('opciones de clase de 5etools', () => {
  it('prerrequisitos de invocaciones: truco, pacto, otra invocación y objeto', () => {
    expect(prerrequisitoDe([{ spell: ['eldritch blast#c'] }])).toBe('Truco Eldritch Blast');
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

describe('trasfondos de 5etools', () => {
  it('la dote de origen, con su variante', () => {
    expect(doteDeTrasfondo([{ 'magic initiate; cleric|xphb': true }])).toEqual({ nombre: 'Magic Initiate (Cleric)', dote: 'magic initiate', fuente: 'xphb' });
    expect(doteDeTrasfondo([{ 'Skilled|xphb': true }])?.dote).toBe('skilled');
    expect(doteDeTrasfondo([{ anyFromCategory: { category: ['O'] } }])?.nombre).toBe('Una dote de origen a elegir');
  });

  it('uno de 2024 reparte +2/+1 entre tres y enlaza su dote', () => {
    const t = trasfondoDe5e({
      name: 'Acolyte', source: 'XPHB', edicion: '2024', entries: [],
      ability: [{ choose: { weighted: { from: ['int', 'wis', 'cha'], weights: [2, 1] } } }],
      feats: [{ 'magic initiate; cleric|xphb': true }], skillProficiencies: [{ insight: true, religion: true }],
    } as Con, { nombreFuente, idDote: (n, f) => (n === 'magic initiate' && f === 'xphb' ? 'dote:magic-initiate-2024' : undefined) });
    expect(t).toMatchObject({
      id: 'trasfondo:acolyte-2024', habilidades: ['perspicacia', 'religion'], eleccion: { opciones: ['int', 'sab', 'car'], puntos: 3, maxPorCar: 2 },
      dote: 'Magic Initiate (Cleric)', doteId: 'dote:magic-initiate-2024',
    });
    expect(t.modificadores).toContainEqual({ objetivo: 'compHab', texto: 'perspicacia' });
  });

  it('uno de 2014 lleva su rasgo, sus idiomas y nada que repartir', () => {
    const t = trasfondoDe5e({
      name: 'Acolyte', source: 'PHB', edicion: '2014', skillProficiencies: [{ insight: true }], languageProficiencies: [{ anyStandard: 2 }, { dwarvish: true }],
      entries: [{ type: 'entries', name: 'Feature: Shelter of the Faithful', entries: ['X.'], data: { isFeature: true } }],
    } as Con, { nombreFuente, idDote: () => undefined });
    expect(t).toMatchObject({ id: 'trasfondo:acolyte', rasgo: 'Shelter of the Faithful' });
    expect(t.eleccion).toBeUndefined();
    expect(t.modificadores).toContainEqual({ objetivo: 'nota', texto: 'Aprende 2 idiomas a elegir' });
    expect(t.modificadores).toContainEqual({ objetivo: 'nota', texto: 'Idioma: Dwarvish' });
  });

  it('un título que ya acaba en dos puntos no lleva otro punto', () => {
    expect(aTexto([{ type: 'item', name: 'Skill Proficiencies:', entry: 'Insight' }])).toBe('Skill Proficiencies: Insight');
  });
});
