import { describe, expect, it } from 'vitest';
import objetos from '../data/compendio/objetos.json';
import { estadoInicial } from '../data/semilla';
import { ARMAS, OTRAS_ARMAS_MAESTRIA } from './catalogo';
import type { EntradaClase, EntradaObjeto } from './compendio';
import { tiradaDeEfecto } from './efectosAtaque';
import { hoja } from './hoja';
import clasesJson from '../data/compendio/clases.json';
import { cambiarMaestria, cambioDeMaestrias, efectoMaestria, idMaestria, maestriasDe, tipoDeArma } from './maestrias';

describe('maestría con armas (2024)', () => {
  it('cada maestría elegida es un rasgo que dice de qué arma es', () => {
    expect(idMaestria({ arma: 'Hand Crossbow' })).toBe('maestria:hand-crossbow');
    expect(idMaestria({})).toBeUndefined();
    const p = { habilidades: [
      { id: 'a', nombre: 'Longsword (Sap)', compendioId: 'maestria:longsword' },
      { id: 'c', nombre: 'Greatsword (Graze)', compendioId: 'maestria:greatsword' },
      { id: 'b', nombre: 'Second Wind', compendioId: 'clase:fighter-2024:second-wind' },
    ] };
    expect([...maestriasDe(p)]).toEqual([['longsword', 'Sap'], ['greatsword', 'Graze']]);
  });

  it('el tipo de arma de un objeto: su armaBase o el principio de su nombre', () => {
    const tipos = ['light-crossbow', 'light-hammer', 'longsword', 'dagger'];
    expect(tipoDeArma({ nombre: 'Longsword' }, tipos)).toBe('longsword');
    expect(tipoDeArma({ nombre: 'Light Crossbow +1' }, tipos)).toBe('light-crossbow');
    expect(tipoDeArma({ nombre: 'Hoja del Alba', armaBase: 'Longsword' }, tipos)).toBe('longsword');
    // Con armaBase manda ella, aunque el nombre parezca otra arma
    expect(tipoDeArma({ nombre: 'Dagger of Doom', armaBase: 'Shortsword' }, tipos)).toBeNull();
    expect(tipoDeArma({ nombre: 'Daggerfall' }, tipos)).toBeNull();
    // El nombre en español del manual también vale
    expect(tipoDeArma({ nombre: 'Espada larga' }, tipos)).toBe('longsword');
    expect(tipoDeArma({ nombre: 'Martillo ligero +1' }, tipos)).toBe('light-hammer');
    expect(tipoDeArma({ nombre: 'Espada corta' }, tipos)).toBeNull();
  });
});

it('las plantillas del editor cubren los 38 tipos de arma con maestría del compendio', () => {
  const tipos = (objetos as unknown as EntradaObjeto[]).filter((x) => x.version === '2024' && x.maestria && x.objeto.tipoArma).map((x) => x.nombre);
  expect(tipos).toHaveLength(38);
  expect([...ARMAS.map((a) => a.ingles), ...OTRAS_ARMAS_MAESTRIA].sort()).toEqual([...tipos].sort());
});

describe('maestría en la tarjeta del ataque', () => {
  const e0 = estadoInicial();
  const pj = e0.personajes.find((p) => p.id === 'aldric')!;
  const arma = hoja(e0, pj).ataques.find((a) => a.ranura === 'cuerpoACuerpo')!.objeto;
  const con = (prop: string) => {
    const p = { ...pj, habilidades: [...(pj.habilidades ?? []), { id: 'm', nombre: `Battleaxe (${prop})`, compendioId: 'maestria:battleaxe' }] };
    const e = { ...e0, personajes: e0.personajes.map((x) => (x.id === pj.id ? p : x)), objetos: e0.objetos.map((o) => (o.id === arma.id ? { ...o, armaBase: 'Battleaxe' } : o)) };
    return { h: hoja(e, p), a: hoja(e, p).ataques.find((x) => x.objeto.id === arma.id)! };
  };

  it('Topple: salvación de CON con CD 8 + modificador del ataque + competencia, y derriba', () => {
    const { h, a } = con('Topple');
    const ef = a.efectos!.find((x) => x.id === 'maestria-topple')!;
    expect(ef).toMatchObject({ disparo: 'impacto', tipo: 'salvacion', condicion: 'Derribado', salvacion: { car: 'con' } });
    expect(ef.salvacion!.cd).toBe(8 + h.mod[a.car] + h.competencia.total);
    expect(a.notas).toContain('Maestría: Topple');
  });

  it('Graze: al fallar, el modificador del ataque como daño del tipo del arma', () => {
    const { h, a } = con('Graze');
    const ef = a.efectos!.find((x) => x.id === 'maestria-graze')!;
    expect(ef).toMatchObject({ disparo: 'fallo', tipo: 'dano', formula: String(h.mod[a.car]) });
    // Se tira aunque no lleve dados: es un número fijo
    expect(tiradaDeEfecto(ef)).toMatchObject({ seleccion: {}, modificador: h.mod[a.car] });
  });

  it('sin la maestría de ese tipo de arma, nada', () => {
    expect(hoja(e0, pj).ataques.find((x) => x.objeto.id === arma.id)!.efectos?.some((x) => x.id.startsWith('maestria-')) ?? false).toBe(false);
    expect(efectoMaestria('Graze', { mod: 0, competencia: 2 })).toBeNull();
    expect(efectoMaestria('Vex', { mod: 3, competencia: 2 })).toMatchObject({ disparo: 'dano', tipo: 'otro' });
  });
});

describe('cambiar de arma tras un descanso largo', () => {
  const clases = (ids: string[]) => ids.map((id) => (clasesJson as unknown as EntradaClase[]).find((c) => c.id === id));
  it('el bárbaro y el guerrero cambian una; el paladín, el explorador y el pícaro, todas', () => {
    expect(cambioDeMaestrias(clases(['clase:fighter-2024']))?.cambia).toBe('una');
    expect(cambioDeMaestrias(clases(['clase:barbarian-2024', 'clase:fighter-2024']))?.cambia).toBe('una');
    expect(cambioDeMaestrias(clases(['clase:rogue-2024']))?.cambia).toBe('todas');
    expect(cambioDeMaestrias(clases(['clase:fighter-2024', 'clase:rogue-2024']))?.eleccion.opciones).toHaveLength(38);
    expect(cambioDeMaestrias(clases(['clase:barbarian-2024']))?.eleccion.opciones).toHaveLength(28);
    expect(cambioDeMaestrias(clases(['clase:wizard-2024', 'clase:fighter']))).toBeNull();
  });

  it('el rasgo sigue siendo el mismo, con la otra arma', () => {
    const h = { id: 'h1', nombre: 'Longsword (Sap)', tipo: 'clase' as const, mecanica: 'texto' as const, descripcion: 'x', compendioId: 'maestria:longsword' };
    const o = cambioDeMaestrias(clases(['clase:fighter-2024']))!.eleccion.opciones!.find((x) => x.arma === 'Maul')!;
    expect(cambiarMaestria(h, o)).toMatchObject({ id: 'h1', nombre: 'Maul (Topple)', compendioId: 'maestria:maul', tipo: 'clase' });
    expect(() => cambiarMaestria({ ...h, compendioId: 'clase:fighter-2024:x' }, o)).toThrow(/no es una maestría/);
  });
});
