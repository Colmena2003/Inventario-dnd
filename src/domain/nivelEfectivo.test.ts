// Lo que quedaba a mano en la ronda 62: un nivel más al conjuro (nivelEfectivo.ts), Tactical Master (pasivas.ts), las defensas de
// una criatura (Hunter's Sense, Know Your Enemy) y los rasgos que llevan o dejan algo a otro. Con los textos de su edición.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { clases, heroe } from './heroePrueba';
import { aplicarLanzamiento, prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import { maestriaDeArma } from './maestrias';
import { alPulsar, pasivasDe } from './pasivas';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import type { Estado, HabilidadPj, Personaje } from './tipos';

const yo = (e: Estado) => e.personajes[0];
const con = (e: Estado, c: Partial<Personaje>): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, ...c })) });
function de(sub: string, nivel: number, conjuros: string[] = [], ficha: object = {}): Estado {
  const c = clases.find((x) => x.subclases?.some((s) => s.id === `subclase:${sub}`))!;
  const e = heroe(c.id, nivel, `subclase:${sub}`, { espaciosUsados: [] });
  const hs = conjuros.map((n) => rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === n && x.version === c.version)!, n));
  const x = {
    ...con(e, { habilidades: [...yo(e).habilidades!, ...hs] }), bestiario: [{ id: 'c1', nombre: 'c1', fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, ca: 12, pv: 90, habilidades: [], ...ficha }],
    instancias: ['a', 'b', 'c'].map((id) => ({ id, criaturaId: 'c1', nombre: id, pvActual: 90, pvMax: 90, condiciones: [], ca: 12 })),
  } as unknown as Estado;
  return ajustarUsosPorNivel(x, yo(x).id);
}
const rasgo = (e: Estado, n: string) => yo(e).habilidades!.find((h) => h.nombre === n)!;
const usa = (e: Estado, n: string, x: object = {}) => {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, n).id, opcion: recetaDe(e, yo(e), rasgo(e, n))!.opciones![0].id, ...x }, {}, () => 3);
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, e: aplicarRasgo(e, r.plan) };
};
const lanza = (e: Estado, n: string, nivel: number, x: Partial<EleccionLanzamiento>) => prepararLanzamiento(e, { lanzadorId: yo(e).id, hechizo: rasgo(e, n) as HabilidadPj, nivel, objetivos: [], ...x }, () => 3);

describe('«you can increase the spell\'s effective level by 1» (2024)', () => {
  it('Split Enchantment: Hold Person a nivel 2 llega a dos, gasta el espacio de 2 y el botón', () => {
    const e = de('wizard-enchanter-2024-au', 6, ['Hold Person', 'Sleep']);
    expect(lanza(e, 'Hold Person', 2, { criaturas: ['a', 'b'] }).ok).toBe(false);
    const listo = usa(e, 'Split Enchantment').e;
    expect(rasgo(listo, 'Split Enchantment').usos).toBe(2);
    const r = lanza(listo, 'Hold Person', 2, { criaturas: ['a', 'b'] });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.tarjeta!.pasivas!.join()).toContain('cuenta como de nivel 3');
    const tras = aplicarLanzamiento(listo, r.plan);
    expect(yo(tras).espaciosUsados).toEqual([0, 1]);
    expect(yo(tras).efectos!.some((x) => /Split/.test(x.nombre))).toBe(false);
    // Sleep no admite más objetivos con un espacio mayor
    const s = lanza(listo, 'Sleep', 1, {});
    expect(s.ok && s.plan.subeNivel).toBeUndefined();
  });
  it('Empowered Transmutation: Fly sí; Disintegrate, que pide una salvación, no', () => {
    const e = usa(de('wizard-transmuter-2024-au', 12, ['Fly', 'Disintegrate']), 'Empowered Transmutation').e;
    expect(lanza(e, 'Fly', 3, { objetivos: [e.personajes[0].id, e.personajes[1].id] }).ok).toBe(true);
    const d = lanza(e, 'Disintegrate', 6, { criaturas: ['a'] });
    expect(d.ok && d.plan.subeNivel).toBeUndefined();
  });
});

describe('Tactical Master (2024, nivel 9)', () => {
  const espada = { nombre: 'Greatsword' } as never;
  const e = con(de('fighter-champion-2024', 9), {});
  const conMaestria = con(e, { habilidades: [...yo(e).habilidades!, { id: 'm', nombre: 'Greatsword (Graze)', tipo: 'clase', mecanica: 'texto', compendioId: 'maestria:greatsword' }] });
  it('cambia la maestría del arma por Push, Sap o Slow, y encender una apaga las otras', () => {
    const p = yo(conMaestria);
    expect(maestriaDeArma(p, espada)).toBe('Graze');
    expect(maestriaDeArma({ ...p, pasivas: { 'tactica-sap': true } }, espada)).toBe('Sap');
    expect(alPulsar({ id: 'tactica-slow', encendida: false })).toEqual({ 'tactica-push': false, 'tactica-sap': false, 'tactica-slow': true });
    expect(alPulsar({ id: 'tactica-slow', encendida: true })).toEqual({ 'tactica-slow': false });
    // Un arma sin maestría sigue sin tenerla
    expect(maestriaDeArma({ ...p, pasivas: { 'tactica-sap': true } }, { nombre: 'Dagger' })).toBeNull();
  });
  it('sale en la barra desde el nivel 9', () => {
    expect(pasivasDe(e, yo(e)).map((x) => x.id)).toEqual(expect.arrayContaining(['tactica-push', 'tactica-sap', 'tactica-slow']));
    const antes = de('fighter-champion-2024', 8);
    expect(pasivasDe(antes, yo(antes)).some((x) => x.id.startsWith('tactica'))).toBe(false);
  });
});

describe.each([['ranger-monster-slayer-xge', "Hunter's Sense"], ['fighter-battle-master-2024', 'Know Your Enemy']] as const)('%s: %s dice sus defensas', (sub, n) => {
  const notas = (e: Estado) => usa(e, n, { criaturas: ['a'] }).e.instancias![0].efectos!.flatMap((x) => x.modificadores.map((m) => m.texto));
  it('las escribe en la marca y gasta su uso', () => {
    const e = de(sub, 7, [], { inmunidades: 'veneno', vulnerabilidades: 'fuego' });
    expect(notas(e)).toEqual(['Inmune a: veneno', 'Vulnerable a: fuego']);
    expect(notas(de(sub, 7))).toEqual(['Sin resistencias, inmunidades ni vulnerabilidades']);
  });
  it('si la criatura es «solo de vista», no se inventa', () => {
    expect(notas(de(sub, 7, [], { acceso: 'limitado' }))).toEqual(['Sus defensas te las dice el Máster']);
  });
});

it('[2014] Hidden Paths lleva a otro con la acción; Distant Strike no gasta nada; Unfailing Inspiration devuelve el dado', () => {
  const h = de('druid-dreams-xge', 10), op = recetaDe(h, yo(h), rasgo(h, 'Hidden Paths'))!.opciones!;
  expect(op.map((o) => [o.id, o.recurso, o.teleporta])).toEqual([['tu', 'adicional', undefined], ['otro', 'accion', 30]]);
  const d = de('ranger-horizon-walker-xge', 11);
  expect(recetaDe(d, yo(d), rasgo(d, 'Distant Strike'))!.opciones![0].sinAccion).toBe(true);
  const b = de('bard-eloquence-tce', 6), otro = b.personajes[1].id;
  const r = usa({ ...b, personajes: b.personajes.map((p) => ({ ...p, efectos: [] })) }, 'Unfailing Inspiration', { objetivoId: otro }).e;
  expect(r.personajes[1].efectos![0].nombre).toBe('Inspiración bárdica');
});
it('Exceptional Training da las órdenes de su edición', () => {
  const ops = (sub: string) => { const e = de(sub, 7); return recetaDe(e, yo(e), rasgo(e, 'Exceptional Training'))!.opciones!.map((o) => o.texto); };
  expect(ops('ranger-beast-master')).toEqual(['Correr', 'Destrabarse', 'Ayudar']);
  expect(ops('ranger-beast-master-2024')).toEqual(['Correr', 'Destrabarse', 'Esquivar', 'Ayudar']);
});
