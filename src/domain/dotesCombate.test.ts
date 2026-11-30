// Dotes y la raza de combate que antes se quedaban en texto (A2.12). Con los JSON reales.
import { describe, expect, it } from 'vitest';
import dotes from '../data/compendio/dotes.json';
import razas from '../data/compendio/razas.json';
import { estadoInicial } from '../data/semilla';
import { rasgoDeEntrada, type EntradaDote, type EntradaRaza } from './compendio';
import { hoja } from './hoja';

const dote = (id: string) => (dotes as unknown as EntradaDote[]).find((x) => x.id === id)!;
const raza = (id: string) => (razas as unknown as EntradaRaza[]).find((x) => x.id === id)!;
const e0 = estadoInicial();
const hojaCon = (h: ReturnType<typeof rasgoDeEntrada>) => { const p = { ...e0.personajes[0], habilidades: [h] }; return hoja({ ...e0, personajes: [p] }, p); };

describe('dotes y razas de combate (A2.12)', () => {
  it('ya no se quedan solo en texto, salvo las que piden una elección sin menú', () => {
    for (const id of ['dote:bountiful-luck-xge', 'dote:survivor-2024-rhw', 'dote:transmuted-anatomy-2024-au', 'dote:vampire-hunter-2024-abh', 'dote:zhentarim-ruffian-2024-frhof']) {
      expect(dote(id).automatizacion, id).toBe('parcial');
    }
    expect(raza('raza:minotaur-mpmm').automatizacion).toBe('parcial');
    // Planar Wanderer elige su resistencia en la ficha (resistenciaVariable.ts); elegir el golpe pide un menú: sigue pendiente
    expect(dote('dote:planar-wanderer-sato').automatizacion).toBe('parcial');
    expect(dote('dote:strike-of-the-giants-bgg').automatizacion).toBe('texto');
  });

  it('Transmuted Anatomy (2024) suma 5 pies de velocidad', () => {
    const base = hoja(e0, e0.personajes[0]).velocidad.caminar.total;
    expect(hojaCon(rasgoDeEntrada(dote('dote:transmuted-anatomy-2024-au'), 'h', { reparto: { con: 1 } })).velocidad.caminar.total).toBe(base + 5);
  });

  it('Vampire Hunter (2024) cuenta su reacción por descanso corto', () => {
    expect(rasgoDeEntrada(dote('dote:vampire-hunter-2024-abh'), 'h', { reparto: { con: 1 } })).toMatchObject({ usosMax: 1, recarga: 'Descanso corto' });
  });
});
