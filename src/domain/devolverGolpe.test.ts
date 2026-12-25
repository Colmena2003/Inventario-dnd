// Lo que recibe quien golpea, con los textos del compendio de cada edición: los conjuros (Fire Shield, Armor of Agathys…), la
// Represalia de la magia salvaje, Shadowmoor Hexer y las criaturas que queman a quien las toca.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import bestias from '../data/criaturas/bestias.json';
import companeros from '../data/criaturas/companeros.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import invocaciones from '../data/criaturas/invocaciones.json';
import manual from '../data/criaturas/manual.json';
import { aplicarAccion } from './acciones';
import { aplicarAtaqueCriatura, prepararAtaqueCriatura } from './ataqueCriatura';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import type { EntradaCriatura } from './compendioCriaturas';
import { ESTILO_DM } from './dados';
import { conRepresalias, represaliasContra } from './devolverGolpe';
import { disparosDe } from './fichaCriatura';
import { heroe } from './heroePrueba';
import { prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import { crearEntrada } from './registro';
import type { Criatura, EntradaRegistro, Estado, HabilidadPj } from './tipos';

type Ed = '2014' | '2024';
const EDS: Ed[] = ['2014', '2024'];
const todos = hechizos as unknown as EntradaConjuro[];
const hechizo = (nombre: string, ed: Ed) => rasgoDeEntrada(todos.find((x) => x.nombre === nombre && x.version === ed)!, nombre);
const bichos = ([manual, bestias, companeros, conjuradas, invocaciones] as unknown[]).flat() as EntradaCriatura[];
const criatura = (nombre: string, ed: Ed) => ({ ...bichos.find((x) => x.ficha.nombre === nombre && x.edicion === ed)!.ficha, id: 'c1', creada: 1, actualizada: 1 }) as Criatura;
const LOBO = { id: 'c1', nombre: 'Lobo', habilidades: [{ id: 'm', nombre: 'Mordisco', tipo: 'accion', ataque: { bono: 30, danos: [{ cantidad: 1, caras: 4, tipo: 'perforante' }] } }], creada: 1, actualizada: 1 } as unknown as Criatura;

function mesa(ed: Ed, sabe: HabilidadPj[] = [], c: Criatura = LOBO, lejos = 1): Estado {
  const e0 = heroe(ed === '2024' ? 'clase:wizard-2024' : 'clase:wizard', 20), p = e0.personajes[0];
  return {
    ...e0, party: { ...e0.party, reglas: { ...e0.party?.reglas, edicion: ed } }, registro: [], bestiario: [c],
    personajes: [{ ...p, agotamiento: 0, espaciosUsados: [], efectos: [], condiciones: [], habilidades: sabe, pvTemporales: undefined }],
    instancias: [{ id: 'a', nombre: 'Bicho', criaturaId: 'c1', pvActual: 50, pvMax: 50, ca: 5, condiciones: [], creada: 0 }],
    escenas: [{ id: 's', nombre: 's' }], fichas: [[p.id, 0], ['a', lejos]].map(([actorId, x]) => ({ id: `f-${actorId}`, escenaId: 's', actorId, x, y: 0 })),
  } as unknown as Estado;
}
const DM = { rol: { tipo: 'dm' }, actor: 'DM' };
function lanza(e: Estado, nombre: string, nivel: number, x: Partial<EleccionLanzamiento> = {}): Estado {
  const p = e.personajes[0];
  const r = prepararLanzamiento(e, { lanzadorId: p.id, hechizo: p.habilidades!.find((y) => y.nombre === nombre)!, nivel, objetivos: [p.id], ...x }, () => 1);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarAccion(e, { tipo: 'lanzar-hechizo', plan: r.plan, id: r.plan.id, fecha: 1, quien: DM } as never);
}
const yo = (e: Estado) => e.personajes[0].id;
/** El lobo le muerde y acierta. */
let n = 0;
function muerde(e: Estado): Estado {
  const r = prepararAtaqueCriatura(e, { instanciaId: 'a', habilidadId: 'm', objetivos: [yo(e)] } as never, () => 3);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarAtaqueCriatura(e, r.plan, crearEntrada({ autor: 'DM', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta, id: `e${n++}` } as never));
}
const vida = (e: Estado) => e.instancias![0].pvActual;
const dados = (e: Estado, cac = true) => represaliasContra(e, 'a', yo(e), { cac }).map((x) => `${x.nombre}: ${x.dados} ${x.tipo}`);

describe.each(EDS)('Los conjuros que devuelven el golpe (%s)', (ed) => {
  it('Fire Shield: el que resiste el frío quema, y el que resiste el fuego hiela; solo cuerpo a cuerpo y a 5 pies', () => {
    const frio = lanza(mesa(ed, [hechizo('Fire Shield', ed)]), 'Fire Shield', 4, { elegido: 'frío' });
    expect(dados(frio)).toEqual(['Fire Shield: 2d8 fuego']);
    expect(dados(lanza(mesa(ed, [hechizo('Fire Shield', ed)]), 'Fire Shield', 4, { elegido: 'fuego' }))).toEqual(['Fire Shield: 2d8 frío']);
    expect(dados(frio, false)).toEqual([]);
    expect(dados(lanza(mesa(ed, [hechizo('Fire Shield', ed)], LOBO, 3), 'Fire Shield', 4, { elegido: 'frío' }))).toEqual([]);
    expect(vida(muerde(frio))).toBe(44);
  });
  it('Armor of Agathys: 5 de frío por nivel del espacio mientras queden PV temporales; sin ellos, se acaba', () => {
    const e = lanza(mesa(ed, [hechizo('Armor of Agathys', ed)]), 'Armor of Agathys', 1);
    expect(e.personajes[0].pvTemporales).toBe(5);
    expect(dados(lanza(mesa(ed, [hechizo('Armor of Agathys', ed)]), 'Armor of Agathys', 3))).toEqual(['Armor of Agathys: 15 frío']);
    const uno = muerde(e);
    expect([vida(uno), uno.personajes[0].pvTemporales, uno.personajes[0].efectos!.length]).toEqual([45, 2, 1]);
    const dos = muerde(uno);
    expect([vida(dos), dos.personajes[0].pvTemporales, dos.personajes[0].efectos]).toEqual([40, undefined, []]);
    expect(vida(muerde(dos))).toBe(40);
  });
});

it('[2024] Death Armor: una vez por turno', () => {
  const e = { ...lanza(mesa('2024', [hechizo('Death Armor', '2024')]), 'Death Armor', 2), encuentro: { activo: true, ronda: 1, turno: 0, turnoDesde: 7, orden: [] } } as unknown as Estado;
  const uno = muerde(e);
  expect([dados(e), dados(uno)]).toEqual([['Death Armor: 2d4 necrótico'], []]);
  expect(dados({ ...uno, encuentro: { ...uno.encuentro!, turnoDesde: 8 } })).toHaveLength(1);
});
it('[2014] Shadow of Moil: también a distancia, si está a 10 pies', () => {
  const en = (x: number) => dados(lanza(mesa('2014', [hechizo('Shadow of Moil', '2014')], LOBO, x), 'Shadow of Moil', 4), false);
  expect([en(2), en(3)]).toEqual([['Shadow of Moil: 2d8 necrótico'], []]);
});
it('[2024] Shadowmoor Hexer: solo a quien ha maldecido con Hex, su bono de competencia', () => {
  const dote = { id: 'd', nombre: 'Shadowmoor Hexer', tipo: 'dote' } as unknown as HabilidadPj, e = mesa('2024', [dote]);
  const maldito = { ...e, instancias: e.instancias!.map((x) => ({ ...x, efectos: [{ id: 'h', nombre: 'Hex', modificadores: [], duracion: { tipo: 'indefinida' }, lanzadorId: yo(e) }] })) } as unknown as Estado;
  expect([dados(e), dados(maldito, false)]).toEqual([[], ['Shadowmoor Hexer: 6 psíquico']]);
});

describe('Las criaturas que queman a quien las golpea', () => {
  const quema = (nombre: string, ed: Ed) => disparosDe(criatura(nombre, ed), 'al-recibir-dano').map((x) => [x.formula, x.tipo, x.pies]);
  it('se leen de su texto', () => {
    expect(quema('Azer', '2014')).toEqual([['1d10', 'fuego', 5]]);
    expect(quema('Balor', '2014')).toEqual([['3d6', 'fuego', 5]]);
    expect(quema('Black Pudding', '2014')).toEqual([['1d8', 'ácido', 5]]);
    expect(quema('Black Pudding', '2024')).toEqual([['1d8', 'ácido', undefined]]);
    expect(quema('Construct Spirit (Metal)', '2024')).toEqual([['1d10', 'fuego', undefined]]);
    // Solo en una de sus formas: a mano
    expect(quema('Animated Breath', '2014')).toEqual([]);
  });
  const ataque = (e: Estado, ranura: string): EntradaRegistro => crearEntrada({
    autor: 'x', quien: yo(e), tipo: 'tirada', id: `at-${ranura}`, objetivos: ['a'], ataque: { personajeId: yo(e), objetoId: 'o', ranura, indice: 0 },
    tirada: { id: 't', quien: yo(e), nombre: 'x', estilo: ESTILO_DM, fecha: 1, dados: [{ tipo: 'd20', valor: 20 }], modificador: 0, motivo: 'Espada · ataque' },
  } as never);
  const vidaTras = (e: Estado, x: EntradaRegistro) => aplicarAccion(e, { tipo: 'anotar-tirada', entrada: x, tirada: (x as { tirada: unknown }).tirada, id: x.id, fecha: 1, quien: DM } as never);
  it('un personaje que da a un azer cuerpo a cuerpo se quema al acertar; con el arco o con alcance, no', () => {
    const e = mesa('2014', [], criatura('Azer', '2014')), antes = e.personajes[0].pvActual;
    const x = conRepresalias(e, ataque(e, 'cuerpoACuerpo'), () => 7);
    const r = vidaTras(e, x);
    expect(r.personajes[0].pvActual).toBe(antes - 7);
    expect(JSON.stringify(r.registro)).toContain('Recibe 7 de daño de fuego (1d10)');
    expect('alImpactar' in conRepresalias(e, ataque(e, 'distancia'))).toBe(false);
    const lejos = mesa('2014', [], criatura('Azer', '2014'), 2);
    expect('alImpactar' in conRepresalias(lejos, ataque(lejos, 'cuerpoACuerpo'))).toBe(false);
  });
});
