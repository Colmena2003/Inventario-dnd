import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import objetos from '../data/compendio/objetos.json';
import { aplicarAccion } from './acciones';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import type { Edicion } from './ediciones';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { prepararLanzamiento } from './lanzamiento';
import type { Estado, Objeto, Personaje } from './tipos';

const truco = (ed: Edicion) => rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === 'Shillelagh' && x.version === ed)!, 'h-shi');
const quien = { rol: { tipo: 'dm' }, actor: 'DM' };
/** Un druida con SAB 18 y FUE 10, con esa arma en la mano, que acaba de lanzar Shillelagh. */
function druida(ed: Edicion, nivel: number, arma = 'Quarterstaff', cambios: Partial<Personaje> = {}): { antes: Estado; e: Estado } {
  const e0 = heroe(ed === '2014' ? 'clase:druid' : 'clase:druid-2024', nivel, undefined, { fue: 10, des: 10, sab: 18, ...cambios });
  const x = (objetos as unknown as Objeto[]).find((o) => o.nombre === arma && (o as unknown as { version: string }).version === ed)!;
  const p = { ...e0.personajes[0], habilidades: [...(e0.personajes[0].habilidades ?? []), truco(ed)] };
  const o = { ...(x as unknown as { objeto: Objeto }).objeto, id: 'arma', cantidad: 1, propietario: { tipo: 'personaje', id: p.id }, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 } } as unknown as Objeto;
  const antes = { ...e0, personajes: [p, ...e0.personajes.slice(1)], objetos: [o] };
  const r = prepararLanzamiento(antes, { lanzadorId: p.id, hechizo: p.habilidades.at(-1)!, nivel: 0, objetivos: [p.id] });
  if (!r.ok) throw new Error(r.motivo);
  return { antes, e: aplicarAccion(antes, { tipo: 'lanzar-hechizo', plan: r.plan, id: 'x', fecha: 1, quien } as never) };
}
const ataque = (e: Estado) => hoja(e, e.personajes[0]).ataques.find((a) => a.objeto.id === 'arma')!;

describe('Shillelagh cambia el arma', () => {
  it.each([['2014', 1, '1d8'], ['2014', 17, '1d8'], ['2024', 1, '1d8'], ['2024', 5, '1d10'], ['2024', 11, '1d12'], ['2024', 17, '2d6']] as const)('%s a nivel %i: %s con SAB', (ed, nivel, dado) => {
    const { antes, e } = druida(ed, nivel);
    expect(ataque(antes)).toMatchObject({ car: 'fue' });
    expect(ataque(e)).toMatchObject({ car: 'sab', dado, dano: `${dado}+4` });
    expect(ataque(e).bono.total - ataque(antes).bono.total).toBe(4);
    expect(ataque(e).notas.join()).toContain('Shillelagh');
  });
  it('no toca otra arma, ni baja la Fuerza a quien la tiene mejor', () => {
    expect(ataque(druida('2024', 5, 'Mace').e)).toMatchObject({ car: 'fue', dado: '1d6' });
    expect(ataque(druida('2024', 5, 'Club', { fue: 20 }).e)).toMatchObject({ car: 'fue', dado: '1d10' });
  });
  it('con el truco de una dote o raza, usa la característica de ese truco', () => {
    const { e } = druida('2024', 1, 'Club', { int: 20 });
    const p = { ...e.personajes[0], habilidades: e.personajes[0].habilidades!.map((h) => (h.id === 'h-shi' ? { ...h, conjuro: { ...h.conjuro!, caracteristica: 'int' as const } } : h)) };
    expect(ataque({ ...e, personajes: [p] })).toMatchObject({ car: 'int', dano: '1d8+5' });
  });
});
