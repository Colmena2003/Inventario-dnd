// Devuelve a siete criaturas del Monster Manual los ataques que el importador se dejaba: los de «(Yuan-ti Form Only)» en las tres
// clases de Malison y el golpe de una acción que además elige un efecto («Greatsword … and one of the following effects:»). El
// importador ya no los pierde; esto los pone en los JSON sin bajar 5etools otra vez, con el mismo traductor. Es repetible.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { EntradaCriatura } from '../src/domain/compendioCriaturas';
import { criaturaDe5e, type Crudo5e } from './5etools/criaturas';
import { conMultiataque } from './5etools/multiataque';

type Accion = { name: string; entries: unknown[] };
const SOLO = '(Yuan-ti Form Only)';
const ataque = (name: string, texto: string): Accion => ({ name, entries: [texto] });
const conEfectos = (name: string, texto: string, efectos: Record<string, string>): Accion => ({
  name, entries: [`${texto}, and one of the following effects:`, { type: 'list', items: Object.entries(efectos).map(([n, entry]) => ({ type: 'item', name: n, entries: [entry] })) }],
});
const cimitarra = ataque(`Scimitar ${SOLO}`, '{@atk mw} {@hit 5} to hit, reach 5 ft., one target. {@h}6 ({@damage 1d6 + 3}) slashing damage.');
const arco = (mas: string) => ataque(`Longbow ${SOLO}`, `{@atk rw} {@hit 4} to hit, range 150/600 ft., one target. {@h}6 ({@damage 1d8 + 2}) piercing damage${mas}.`);

const FALTAN: Record<string, Accion[]> = {
  'Yuan-ti Malison (Type 1) 2014': [ataque(`Multiattack ${SOLO}`, 'The yuan-ti makes two ranged attacks or two melee attacks, but can use its bite only once.'), cimitarra, arco(' plus 7 ({@damage 2d6}) poison damage')],
  'Yuan-ti Malison (Type 2) 2014': [ataque(`Multiattack ${SOLO}`, 'The yuan-ti makes two bite attacks using its snake arms.')],
  'Yuan-ti Malison (Type 3) 2014': [
    ataque(`Multiattack ${SOLO}`, 'The yuan-ti makes two ranged attacks or two melee attacks, but can constrict only once.'),
    ataque('Bite (Snake Form Only)', '{@atk mw} {@hit 5} to hit, reach 5 ft., one creature. {@h}5 ({@damage 1d4 + 3}) piercing damage plus 7 ({@damage 2d6}) poison damage.'), cimitarra, arco(''),
  ],
  'Yuan-ti Malison (Type 1) 2024': [ataque(`Poison Ray ${SOLO}`, '{@atkr r} {@hit 5}, range 120 ft. {@h}12 ({@damage 2d8 + 3}) Poison damage.')],
  'Yuan-ti Malison (Type 3) 2024': [ataque(`Poison Burst ${SOLO}`, '{@atkr m,r} {@hit 5}, reach 5 ft. or range 120 ft. {@h}12 ({@damage 2d8 + 3}) Poison damage.')],
  'Warrior Commander 2024': [conEfectos('Greatsword', '{@atkr m} {@hit 9}, reach 5 ft. {@h}19 ({@damage 4d6 + 5}) Slashing damage', {
    Sap: "The target has Disadvantage on its next attack roll before the start of the warrior's next turn.",
    Maneuver: "One ally who can see or hear the warrior can take a Reaction to move up to half the ally's Speed without provoking Opportunity Attacks.",
  })],
  'Pirate Admiral 2024': [conEfectos('Scimitar', '{@atkr m} {@hit 10}, reach 5 ft. {@h}16 ({@damage 3d6 + 6}) Slashing damage plus 7 ({@damage 2d6}) Poison damage', {
    Awestruck: "The target has the {@condition Charmed|XPHB} condition until the start of the pirate's next turn.",
    Poison: "The target has the {@condition Poisoned|XPHB} condition until the start of the pirate's next turn.",
  })],
};

const ruta = resolve(import.meta.dirname, '../src/data/criaturas/manual.json');
const lista = JSON.parse(readFileSync(ruta, 'utf8')) as EntradaCriatura[];
let n = 0;
const ahora = lista.map((x) => {
  const action = FALTAN[`${x.ficha.nombre} ${x.edicion}`];
  if (!action) return x;
  const q = x.ficha.caracteristicas!;
  const cruda = {
    name: x.ficha.nombre, source: x.edicion === '2024' ? 'XMM' : 'MM', size: ['M'], type: 'humanoid', ac: [10], hp: { average: 1, formula: '1d8' }, speed: { walk: 30 },
    str: q.fue, dex: q.des, con: q.con, int: q.int, wis: q.sab, cha: q.car, cr: x.ficha.desafio, action,
  } as unknown as Crudo5e;
  const habilidades = [...x.ficha.habilidades];
  for (const h of criaturaDe5e(cruda, x.edicion).ficha.habilidades) {
    const k = habilidades.findIndex((y) => y.nombre === h.nombre && (y.tipo === h.tipo || h.tipo === 'rasgo'));
    // La que ya estaba conserva su id; la nueva va con las demás acciones
    if (k >= 0) habilidades[k] = { ...h, id: habilidades[k].id };
    else if (/^Multiattack/.test(h.nombre)) habilidades.splice(habilidades.findIndex((y) => y.tipo === 'accion'), 0, { ...h, id: 'hx-multiattack' });
    else habilidades.splice(habilidades.findLastIndex((y) => y.tipo === 'accion' && y.gasto === 'accion') + 1, 0, { ...h, id: `hx-${h.nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '')}` });
  }
  n++;
  return conMultiataque({ ...x, ficha: { ...x.ficha, habilidades } });
});
writeFileSync(ruta, `${JSON.stringify(ahora)}\n`);
console.log(`${n} criaturas de ${Object.keys(FALTAN).length}`);
