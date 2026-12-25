import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import trasfondos from '../data/compendio/trasfondos.json';
import type { EntradaClase, EntradaTrasfondo } from './compendio';
import { HERRAMIENTAS_CONOCIDAS } from './herramientasManual';
import { herramientasDeClase, herramientasDeTrasfondo, herramientasElegidas, herramientasFijas, textoHerramienta } from './herramientasOrigen';

const C = clases as unknown as EntradaClase[], T = trasfondos as unknown as EntradaTrasfondo[];
const clase = (id: string) => C.find((x) => x.id === `clase:${id}`)!;
const tras = (id: string) => T.find((x) => x.id === `trasfondo:${id}`)!;

describe('herramientas a elegir de la clase y del trasfondo', () => {
  it('solo bardo (3 instrumentos), monje y artífice eligen, igual en 2014 y en 2024', () => {
    const quien = C.filter((c) => herramientasDeClase(c)).map((c) => c.ingles);
    expect(quien.sort()).toEqual(['Artificer', 'Artificer', 'Bard', 'Bard', 'Monk', 'Monk']);
    for (const v of ['', '-2024']) {
      expect(herramientasDeClase(clase(`bard${v}`))).toMatchObject({ cuantas: 3 });
      expect(herramientasDeClase(clase(`bard${v}`))!.de.every((h) => h.startsWith('instrumento'))).toBe(true);
      expect(herramientasDeClase(clase(`monk${v}`))).toMatchObject({ cuantas: 1 });
      expect(herramientasDeClase(clase(`monk${v}`))!.de).toEqual(expect.arrayContaining(['instrumento musical (laúd)', 'herramientas de herrero']));
      expect(herramientasDeClase(clase(`artificer${v}`))).toMatchObject({ cuantas: 1 });
      // Al entrar como multiclase, el bardo solo gana uno y el monje ninguno
      expect(herramientasDeClase(clase(`bard${v}`), true)).toMatchObject({ cuantas: 1 });
      expect(herramientasDeClase(clase(`monk${v}`), true)).toBeNull();
    }
  });

  it('todo trasfondo que deja elegir ofrece herramientas del manual, y ninguna elegible sale como fija', () => {
    const eligen = T.filter((t) => herramientasDeTrasfondo(t));
    expect(eligen.length).toBeGreaterThan(50);
    for (const t of eligen) {
      const x = herramientasDeTrasfondo(t)!;
      expect(x.de.length, t.id).toBeGreaterThanOrEqual(x.cuantas);
      for (const h of x.de) expect(HERRAMIENTAS_CONOCIDAS, `${t.id}: ${h}`).toContain(h);
    }
    for (const t of T) for (const h of herramientasFijas(t)) expect(HERRAMIENTAS_CONOCIDAS, `${t.id}: ${h}`).toContain(h);
  });

  it('las fijas siguen siéndolo: Criminal (2014) sabe usar las de ladrón y elige un juego', () => {
    expect(herramientasFijas(tras('criminal'))).toEqual(['herramientas de ladrón']);
    expect(herramientasDeTrasfondo(tras('criminal'))!.de).toHaveLength(4);
    expect(herramientasDeTrasfondo(tras('sage'))).toBeNull();
    expect(herramientasFijas(tras('carouser-2024-abh'))).toEqual([]);
  });

  it('House Agent (ERLW) da dos, no las de las trece casas; Urban Bounty Hunter (SCAG), dos de tres clases', () => {
    expect(herramientasFijas(tras('house-agent-erlw'))).toEqual([]);
    expect(herramientasDeTrasfondo(tras('house-agent-erlw'))!.cuantas).toBe(2);
    expect(herramientasDeTrasfondo(tras('urban-bounty-hunter-scag'))!.cuantas).toBe(2);
  });

  it('lo elegido que no es de la lista, repetido o de más, no cuenta', () => {
    const x = herramientasDeTrasfondo(tras('criminal'));
    expect(herramientasElegidas(x, ['juego de dados', 'juego de dados', 'juego de naipes', 'herramientas de herrero'])).toEqual(['juego de dados']);
    expect(herramientasElegidas(null, ['juego de dados'])).toEqual([]);
  });

  it('se lee en español', () => {
    expect(textoHerramienta('uno de: anyArtisansTool, musical instrument')).toBe('unas herramientas de artesano o un instrumento, a elegir');
    expect(textoHerramienta("Thieves' Tools")).toBe("Thieves' Tools");
  });
});
