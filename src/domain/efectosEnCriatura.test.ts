// Lo que un conjuro le da o le quita a una criatura cuenta igual que en un personaje: un lobo aliado con Fly, Barkskin, Mage Armor,
// Darkvision, Gift of Alacrity o Death Ward, y uno enemigo con Ray of Enfeeblement o Enthrall. Textos del PHB, el XPHB, el EGW y el TCE.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { actorDe, danarActor } from './actor';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { pasivaDe } from './esconderse';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { conReglaConjuro, dejaAlFallar, reglaDeConjuro } from './efectosConjuro';
import { heroe } from './heroePrueba';
import { bonoIniciativa } from './iniciativa';
import { conModo } from './modosConjuro';
import { sentidosDe } from './vision';
import type { Criatura, EfectoTemporal, Estado, Modificador } from './tipos';

type Ed = '2014' | '2024';
const EDS: Ed[] = ['2014', '2024'];
const LOBO = { id: 'c1', nombre: 'Lobo', ca: 13, velocidad: '40 pies', sentidos: 'passive Perception 13', caracteristicas: { fue: 12, des: 15, con: 12, int: 3, sab: 12, car: 6 }, competencia: 2,
  habilidades: [{ id: 'm', nombre: 'Mordisco', tipo: 'accion', ataque: { tirada: { clase: 'arma', alcance: 'cac', car: 'fue', competente: true }, danos: [{ cantidad: 2, caras: 4, car: 'fue', tipo: 'perforante' }] } },
    { id: 't', nombre: 'Bite', tipo: 'accion', descripcion: 'Melee Weapon Attack: +3 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) piercing damage.' }], creada: 1, actualizada: 1 } as unknown as Criatura;
const con = (ed: Ed, nombre = '', modificadores: Modificador[] = []): Estado => {
  const e = heroe(ed === '2024' ? 'clase:cleric-2024' : 'clase:cleric', 9);
  return { ...e, personajes: e.personajes.map((p) => ({ ...p, agotamiento: 0 })), party: { ...e.party, reglas: { ...e.party?.reglas, edicion: ed } }, bestiario: [LOBO],
    instancias: [{ id: 'a', nombre: 'Lobo', criaturaId: 'c1', pvActual: 11, pvMax: 11, condiciones: [], creada: 0, efectos: nombre ? [{ id: 'ef', nombre, modificadores, duracion: { tipo: 'indefinida' } } as EfectoTemporal] : [] }] } as unknown as Estado;
};
/** Con el efecto que deja ese conjuro, tal como lo trae el compendio con su regla. */
const conjuro = (ed: Ed, nombre: string) => {
  const h = rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === nombre && x.version === ed)!, 'h');
  return con(ed, nombre, conReglaConjuro(conModo(h, undefined), reglaDeConjuro(nombre, ed)).conjuro!.efecto!.modificadores as Modificador[]);
};

describe.each(EDS)('en %s', (ed) => {
  it('sin nada encima, lo de su ficha', () => {
    const a = actorDe(con(ed), 'a')!;
    expect([a.ca, a.velocidad]).toEqual([13, { caminar: 40 }]);
  });
  it('Fly, Spider Climb y Haste: gana la velocidad que no tenía', () => {
    expect(actorDe(conjuro(ed, 'Fly'), 'a')!.velocidad).toEqual({ caminar: 40, volar: 60 });
    expect(actorDe(conjuro(ed, 'Spider Climb'), 'a')!.velocidad).toEqual({ caminar: 40, trepar: 40 });
    expect(actorDe(conjuro(ed, 'Haste'), 'a')!.velocidad).toEqual({ caminar: 80 });
  });
  it('Barkskin no baja de su número y Mage Armor cuenta si sale mejor', () => {
    expect(actorDe(conjuro(ed, 'Barkskin'), 'a')!.ca).toBe(ed === '2014' ? 16 : 17);
    expect(actorDe(conjuro(ed, 'Mage Armor'), 'a')!.ca).toBe(15);
    expect(actorDe(conjuro(ed, 'Shield of Faith'), 'a')!.ca).toBe(15);
  });
  it('Darkvision le deja ver en la oscuridad', () => {
    expect(sentidosDe(con(ed), 'a').oscuridad).toBe(0);
    const pies = ed === '2014' ? 60 : 150, e = conjuro(ed, 'Darkvision');
    expect(sentidosDe(e, 'a').oscuridad).toBe(pies);
    // Y a un personaje
    expect(sentidosDe({ ...e, personajes: e.personajes.map((p) => ({ ...p, raza: 'Humano', habilidades: [], efectos: e.instancias![0].efectos })) }, e.personajes[0].id).oscuridad).toBe(pies);
  });
  it('Death Ward: se queda a 1 PV y el conjuro se acaba', () => {
    const e = danarActor(conjuro(ed, 'Death Ward'), 'a', 50).estado, i = e.instancias![0];
    expect([i.pvActual, i.efectos]).toEqual([1, []]);
    expect(danarActor(e, 'a', 50).estado.instancias![0].pvActual).toBe(0);
  });
});

describe('solo en una edición', () => {
  it('[2014] Gift of Alacrity suma su 1d8 a la iniciativa', () => {
    expect(bonoIniciativa(conjuro('2014', 'Gift of Alacrity'), 'a')!.valor.dados?.map((x) => x.dado)).toEqual(['1d8']);
    expect(bonoIniciativa(con('2014'), 'a')!.valor.dados).toBeUndefined();
  });
  it('Enthrall: peor Percepción pasiva, una sola vez, en una criatura y en un personaje', () => {
    for (const [ed, menos] of [['2014', 5], ['2024', 10]] as const) {
      const e0 = con(ed), id = e0.personajes[0].id;
      const mods = dejaAlFallar(reglaDeConjuro('Enthrall', ed), { nivel: 2, base: 2, objetivo: actorDe(e0, 'a')! })!.mods!, e = con(ed, 'Enthrall', mods);
      const pj = { ...e0, personajes: e0.personajes.map((p) => ({ ...p, efectos: e.instancias![0].efectos })) };
      expect(pasivaDe(e0, 'a') - pasivaDe(e, 'a')).toBe(menos);
      expect(pasivaDe(e0, id) - pasivaDe(pj, id)).toBe(menos);
    }
  });
  it('[2024] Ray of Enfeeblement: desventaja en sus ataques con Fuerza, también en los que vienen de texto', () => {
    const e0 = con('2024'), d = dejaAlFallar(reglaDeConjuro('Ray of Enfeeblement', '2024'), { nivel: 2, base: 2, objetivo: actorDe(e0, 'a')! })!;
    for (const habilidadId of ['m', 't']) {
      const modo = (e: Estado) => { const r = prepararAtaqueCriatura(e, { instanciaId: 'a', habilidadId, objetivos: [e.personajes[0].id] }, () => 2); return r.ok && r.plan.dados[0].modo; };
      expect(modo(con('2024', 'Ray of Enfeeblement', d.mods!))).toBe('desventaja');
      expect(modo(e0)).toBeUndefined();
    }
  });
});
