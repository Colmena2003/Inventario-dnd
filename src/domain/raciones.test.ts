// D3 (decisión de la dueña, 2026-12-26): las raciones del compendio son comida, 4 de saciedad por ración (escala 0–7).
// [PHB 2014] «Rations (1 day)» y [XPHB 2024] «Rations», con los JSON de verdad del compendio.
import { describe, expect, it } from 'vitest';
import objetosJson from '../data/compendio/objetos.json';
import { estadoInicial } from '../data/semilla';
import { anadirEntrada, type EntradaCompendio, type EntradaObjeto } from './compendio';
import { datosDeCompendio } from './plantillasTienda';
import { migrar } from './objetos';
import { entradaComoComida, esRacion, racionComoComida, racionesComoComida, SACIEDAD_RACION } from './raciones';
import { comer, SACIEDAD_MAX } from './reglas';
import type { Objeto } from './tipos';
import type { Tienda } from './tiendas';

const json = objetosJson as unknown as EntradaObjeto[];
const leidas = json.map((x) => entradaComoComida(x as EntradaCompendio) as EntradaObjeto);
const por = (id: string) => leidas.find((x) => x.id === id)!;

describe('al leer el compendio', () => {
  it('la ración de cada edición llega como comida con 4 de saciedad', () => {
    for (const id of ['objeto:rations-1-day', 'objeto:rations-2024']) {
      const o = por(id).objeto;
      expect(o, id).toMatchObject({ categoria: 'Comida', tipo: 'comida', saciedad: SACIEDAD_RACION });
    }
    expect(SACIEDAD_RACION).toBeLessThanOrEqual(SACIEDAD_MAX);
  });
  it('también las que van dentro de un paquete (Explorer\'s Pack de 2014 y 2024)', () => {
    const paquetes = leidas.filter((x) => x.contenido?.some((c) => esRacion(c.objeto.nombre)));
    expect(paquetes.map((x) => x.version)).toEqual(expect.arrayContaining(['2014', '2024']));
    for (const x of paquetes) for (const c of x.contenido!.filter((c) => esRacion(c.objeto.nombre))) expect(c.objeto.saciedad, x.id).toBe(SACIEDAD_RACION);
  });
  it('lo demás no cambia (ni se copia)', () => {
    const otras = json.filter((x) => !esRacion(x.nombre) && !x.contenido?.some((c) => esRacion(c.objeto.nombre)));
    expect(otras.length).toBeGreaterThan(100);
    for (const x of otras) expect(entradaComoComida(x as EntradaCompendio)).toBe(x);
    expect(esRacion('Ring of Regeneration')).toBe(false);
    expect(esRacion('Iron Rations')).toBe(false);
  });
});

describe('lo que ya estaba guardado', () => {
  const e0 = migrar(estadoInicial());
  const pj = e0.personajes[0];
  const viejo = (id: string, extra: Partial<Objeto>): Objeto => ({
    ...(json.find((x) => x.id === 'objeto:rations-1-day')!.objeto as Objeto), id, cantidad: 10, propietario: { tipo: 'personaje', id: pj.id }, equipadoEn: null, ...extra,
  });
  const guardado = {
    ...e0,
    objetos: [
      ...e0.objetos,
      viejo('r-viejas', {}),
      viejo('r-a-mano', { categoria: 'Comida', tipo: 'comida', saciedad: 2 }),
      viejo('r-otra', { categoria: 'Materiales', tipo: 'material' }),
    ],
    tiendas: [{ id: 't1', nombre: 'Mercado', articulos: [{ id: 'a1', datos: datosDeCompendio(json.find((x) => x.id === 'objeto:rations-2024')!), precioPo: 0.5 }] } as Tienda],
  };
  const e = migrar(guardado);
  const o = (id: string) => e.objetos.find((x) => x.id === id)!;

  it('la ración de antes pasa a comida; la saciedad puesta a mano y otra categoría elegida se respetan', () => {
    expect(o('r-viejas')).toMatchObject({ categoria: 'Comida', tipo: 'comida', saciedad: 4, cantidad: 10 });
    expect(o('r-a-mano').saciedad).toBe(2);
    expect(o('r-otra').categoria).toBe('Materiales');
    expect(e.tiendas![0].articulos[0].datos).toMatchObject({ categoria: 'Comida', saciedad: 4 });
  });
  it('sin raciones que cambiar, el mismo estado (no vuelve a pintar nada)', () => {
    expect(racionesComoComida(e)).toBe(e);
    expect(racionComoComida(o('r-viejas'))).toBe(o('r-viejas'));
  });
  it('comer una ración suma 4 y gasta una', () => {
    const hambriento = { ...e, personajes: e.personajes.map((p) => (p.id === pj.id ? { ...p, saciedad: 1 } : p)) };
    const r = comer(hambriento, pj.id, 'r-viejas');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.estado.personajes.find((p) => p.id === pj.id)!.saciedad).toBe(5);
    expect(r.estado.objetos.find((x) => x.id === 'r-viejas')!.cantidad).toBe(9);
  });
});

it('añadida desde el compendio (creador, Biblioteca), llega a la mochila como comida', () => {
  const e = migrar(estadoInicial());
  const pj = e.personajes[0];
  const r = anadirEntrada(e, pj.id, por('objeto:rations-2024'), { id: 'x', actor: 'DM' });
  const nueva = r.objetos[r.objetos.length - 1];
  expect(nueva).toMatchObject({ nombre: 'Rations', categoria: 'Comida', saciedad: 4 });
  // Un paquete trae sus raciones dentro de la bolsa, ya comestibles
  const pack = leidas.find((x) => x.version === '2024' && x.contenido?.some((c) => esRacion(c.objeto.nombre)))!;
  const r2 = anadirEntrada(e, pj.id, pack, { id: 'y', actor: 'DM', propietario: { tipo: 'alijo' } });
  const dentro = r2.objetos.filter((x) => esRacion(x.nombre) && x.dentroDe);
  expect(dentro.length).toBe(1);
  expect(dentro[0]).toMatchObject({ categoria: 'Comida', saciedad: 4 });
});
