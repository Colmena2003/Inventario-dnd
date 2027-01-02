// La luz y las criaturas: Light Sensitivity, el sol que quema y frena a los vampiros, y Shadow Stealth, con las fichas de los dos manuales.
import { describe, expect, it } from 'vitest';
import conjuradas from '../data/criaturas/conjuradas.json';
import manual from '../data/criaturas/manual.json';
import { adicionalDe } from './accionesComunes';
import { contraObjetivo } from './apuntar';
import { heroe } from './heroePrueba';
import { pruebasDelToken } from './monstruo';
import { pendientesPorTurno } from './porTurno';
import { percepcionAlSol } from './sol';
import { luzDondeEsta } from './visionMesa';
import type { Criatura, Estado } from './tipos';

type Ed = '2014' | '2024';
const ficha = (nombre: string, ed: Ed) => {
  const x = ([...manual, ...conjuradas] as unknown as { clave: string; edicion: Ed; ficha: Criatura }[]).find((y) => y.ficha.nombre === nombre && y.edicion === ed);
  if (!x) throw new Error(`No está ${nombre} (${ed})`);
  return { ...x.ficha, id: 'c' };
};
/** Un héroe en (0,0) y la criatura en (6,0), con esa luz en la escena. */
function mesa(c: Criatura, escena: object): Estado {
  const e = heroe('clase:fighter', 5), yo = e.personajes[0];
  return {
    ...e, objetos: [], personajes: [yo], escenas: [{ id: 's', nombre: 'S', ...escena }], mesa: { activa: 's' }, bestiario: [c],
    instancias: [{ id: 'i1', criaturaId: 'c', nombre: 'Bicho', pvActual: 20, pvMax: 90, condiciones: [] }],
    fichas: [{ id: 'f1', escenaId: 's', actorId: yo.id, x: 0, y: 0 }, { id: 'f2', escenaId: 's', actorId: 'i1', x: 6, y: 0 }],
  } as unknown as Estado;
}
const DIA = { vision: { ambiente: 'dia' } }, PENUMBRA = { vision: { ambiente: 'penumbra' } }, OSCURO = { vision: { ambiente: 'oscuridad' } };
const ANTORCHA = { vision: { ambiente: 'oscuridad' }, luces: [{ id: 'l', x: 4, y: 0.5, brillante: 20, tenue: 40 }] };
const LEJOS = { vision: { ambiente: 'oscuridad' }, luces: [{ id: 'l', x: -1, y: 0.5, brillante: 20, tenue: 40 }] };
const desv = (e: Estado) => contraObjetivo(e, e.personajes[0].id, { cac: true, atacante: 'i1', escenaId: 's' }).desv;

describe('la luz que le da a una ficha', () => {
  it('la de la escena o la de una luz cercana; sin la visión encendida, no se sabe', () => {
    const c = ficha('Shadow', '2014');
    expect([{}, DIA, PENUMBRA, OSCURO, ANTORCHA, LEJOS].map((x) => luzDondeEsta(mesa(c, x), 'i1'))).toEqual([null, 'brillante', 'tenue', 'oscuridad', 'brillante', 'tenue']);
  });
});

describe('Light Sensitivity: «While in bright light, … has disadvantage on attack rolls»', () => {
  it.each(['2014', '2024'] as const)('en %s, con luz brillante ataca con desventaja; en penumbra, no', (ed) => {
    const c = ficha('Cloaker', ed);
    expect(desv(mesa(c, DIA))).toEqual(['Light Sensitivity: con luz brillante']);
    expect(desv(mesa(c, ANTORCHA))).toHaveLength(1);
    expect(desv(mesa(c, { sol: true }))).toHaveLength(1);
    for (const x of [{}, PENUMBRA, OSCURO]) expect(desv(mesa(c, x))).toEqual([]);
    // La Percepción con la vista, solo en 2014
    expect(percepcionAlSol(mesa(c, DIA), 'i1')).toBe(ed === '2014' ? 'Light Sensitivity: con luz brillante' : null);
  });
  it('[2024] Shadow Demon: «Disadvantage on ability checks and attack rolls»', () => {
    const fue = (x: object) => pruebasDelToken(mesa(ficha('Shadow Demon', '2024'), x), mesa(ficha('Shadow Demon', '2024'), x).instancias![0], 'habilidad')[0].valor.desv ?? [];
    expect([fue(DIA).length, fue(PENUMBRA).length]).toEqual([1, 0]);
  });
});

describe('el vampiro al sol', () => {
  const claves = (e: Estado) => pendientesPorTurno(e, 'i1').map((x) => (x.tipo === 'por-turno' ? `${x.nombre} ${x.efecto.formula}${x.efecto.cura ? ' cura' : ` ${x.efecto.tipoDano}`}` : 'recarga'));
  it('«takes 20 radiant damage when it starts its turn in sunlight», y en 2014 no regenera; a la sombra, al revés', () => {
    const v14 = ficha('Vampire', '2014'), v24 = ficha('Vampire', '2024');
    expect(claves(mesa(v14, { sol: true }))).toEqual(['Empieza al sol 20 radiante']);
    expect(claves(mesa(v14, {}))).toEqual(['Regeneration 20 cura']);
    expect(claves(mesa(v24, { sol: true }))).toEqual(['Empieza al sol 20 radiante']);
    expect(claves(mesa(v14, { sol: true, vision: { ambiente: 'oscuridad' } }))).toEqual(['Regeneration 20 cura']);
    expect(claves(mesa(v14, { sol: true, sombra: [{ x: 6, y: 0, ancho: 1, alto: 1 }] }))).toEqual(['Regeneration 20 cura']);
  });
  it('una criatura cualquiera al sol, nada', () => expect(claves(mesa(ficha('Shadow', '2014'), { sol: true }))).toEqual([]));
});

describe('Shadow Stealth', () => {
  it('se esconde como acción adicional en penumbra u oscuridad; con luz brillante, no', () => {
    for (const ed of ['2014', '2024'] as const) expect([{}, PENUMBRA, OSCURO, DIA, ANTORCHA].map((x) => adicionalDe(mesa(ficha('Shadow', ed), x), 'i1', 'esconderse')), ed).toEqual([true, true, true, false, false]);
  });
  it('[2014] «Its stealth bonus is also improved to +6»', () => {
    const sigilo = (x: object) => { const e = mesa(ficha('Shadow', '2014'), x); return pruebasDelToken(e, e.instancias![0], 'habilidad').find((y) => y.id === 'sigilo')!.valor.total; };
    expect([sigilo(DIA), sigilo(PENUMBRA), sigilo({})]).toEqual([4, 6, 4]);
  });
});
