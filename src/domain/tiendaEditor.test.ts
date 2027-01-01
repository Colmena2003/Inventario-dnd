// Editor de tiendas del Máster (2026-12-25): vaciar el género, poner a la venta un objeto hecho con el editor completo
// (ficha nueva en la Biblioteca, a la vista o secreta) y deshacer el guardado. Con objetos de verdad del compendio.
import { beforeAll, describe, expect, it } from 'vitest';
import { cargarCompendio } from '../data/compendio';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { esObjeto, type EntradaObjeto } from './compendio';
import { huella, restaurar } from './deshacer';
import { migrar } from './objetos';
import { datosDeCompendio } from './plantillasTienda';
import { accionesObjetoEnTienda, articuloNuevo, contarSitios, datosParaTienda, generoAlDia, vaciarLineas } from './tiendaEditor';
import { requisitoCompleto, trastiendaDe } from './tiendas';
import type { DatosFicha, Estado, Objeto } from './tipos';

let reloj = 1000;
const e0: Estado = migrar(estadoInicial());
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, reloj++));

let compendio: EntradaObjeto[] = [];
const del = (nombre: string, version: '2014' | '2024'): DatosFicha => {
  const x = compendio.find((c) => c.nombre === nombre && c.version === version);
  if (!x) throw new Error(`No está ${nombre} (${version}) en el compendio`);
  return datosDeCompendio(x);
};
beforeAll(async () => { compendio = (await cargarCompendio()).filter((x): x is EntradaObjeto => esObjeto(x)); });

/** Una tienda con un artículo en la estantería, otro en la trastienda (con requisito de tirada), servicio descrito y fondo. */
function tienda(): Estado {
  const pocion = del('Potion of Healing', '2014');
  return hacer(e0, {
    tipo: 'guardar-tienda', tiendaId: 'bella',
    datos: {
      nombre: 'La Rosa Encantada', vendedor: { nombre: 'Bella' }, fondoUrl: 'https://x/biblioteca.webp', requisito: { tipo: 'tirada', habilidad: 'persuasion', cd: 14 },
      servicios: [{ id: 's1', nombre: 'Leer un libro raro', tipo: 'otro', precioPo: 5, descripcion: 'Una tarde en la biblioteca del castillo.' }],
      articulos: [{ id: 'a1', datos: pocion, precioPo: 50 }],
    },
    trastienda: { nombre: 'La Rosa Encantada · trastienda', articulos: [{ id: 'a2', datos: pocion, precioPo: 40 }] },
  });
}

describe('Editor de tiendas: vaciar el género', () => {
  const l = [{ id: 'a' }, { id: 'b', dentro: true }, { id: 'c', secreto: true, dentro: true }, { id: 'd' }];
  it('cuenta estantería y trastienda (lo secreto, siempre en la trastienda)', () => {
    expect(contarSitios(l)).toEqual({ estanteria: 2, trastienda: 2 });
    expect(contarSitios([{ secreto: true }])).toEqual({ estanteria: 0, trastienda: 1 });
  });
  it('vacía todo, solo la estantería o solo la trastienda', () => {
    expect(vaciarLineas(l, 'todo')).toEqual([]);
    expect(vaciarLineas(l, 'estanteria').map((x) => x.id)).toEqual(['b', 'c']);
    expect(vaciarLineas(l, 'trastienda').map((x) => x.id)).toEqual(['a', 'd']);
  });
  it('vaciar y guardar quita la trastienda; deshacer el guardado lo devuelve todo', () => {
    const e = tienda();
    const t = e.tiendas!.find((x) => x.id === 'bella')!;
    const { id: _i, creada: _c, actualizada: _a, ...datos } = t;
    const vacia = hacer(e, { tipo: 'guardar-tienda', tiendaId: 'bella', datos: { ...datos, articulos: [] }, trastienda: null });
    const tv = vacia.tiendas!.find((x) => x.id === 'bella')!;
    expect(tv.articulos).toEqual([]);
    expect(trastiendaDe(vacia.tiendas!, tv)).toBeUndefined();
    // Lo demás de la tienda no se toca
    expect(tv.fondoUrl).toBe('https://x/biblioteca.webp');
    expect(tv.servicios?.[0].descripcion).toBe('Una tarde en la biblioteca del castillo.');
    const vuelta = restaurar(vacia, huella(e, vacia));
    const tb = vuelta.tiendas!.find((x) => x.id === 'bella')!;
    expect(tb.articulos.map((a) => a.id)).toEqual(['a1']);
    expect(trastiendaDe(vuelta.tiendas!, tb)?.articulos.map((a) => a.id)).toEqual(['a2']);
  });
});

describe('Editor de tiendas: objeto nuevo con el editor completo', () => {
  const objeto = (o: Partial<Objeto>): Objeto => ({
    id: '', nombre: 'Espejo encantado', rareza: 'raro', cantidad: 1, icono: 'gem', categoria: 'Varios', pesoKg: 1, valorPo: 0, propietario: { tipo: 'alijo' }, equipadoEn: null, tipo: 'varios',
    cargasMax: 3, descripcion: 'Enseña lo que pidas ver.', ...o,
  });

  it('sin nombre, o con uno demasiado largo, no vale; el nombre se guarda sin espacios de más', () => {
    expect(datosParaTienda(objeto({ nombre: '   ' }))).toEqual({ ok: false, motivo: 'Ponle un nombre' });
    expect(datosParaTienda(objeto({ nombre: 'x'.repeat(121) })).ok).toBe(false);
    const r = datosParaTienda(objeto({ nombre: '  Espejo encantado ', cantidad: 4 }));
    expect(r.ok && r.datos).toMatchObject({ nombre: 'Espejo encantado', cargasMax: 3, descripcion: 'Enseña lo que pidas ver.' });
    // Lo que no es del objeto en sí (dueño, cantidad) no pasa a la ficha
    expect(r.ok && 'cantidad' in r.datos).toBe(false);
    expect(r.ok && 'propietario' in r.datos).toBe(false);
  });

  it('el precio por defecto es el sugerido (2014: valor de la poción; 2024 igual) y las existencias se redondean', () => {
    const p14 = del('Potion of Healing', '2014');
    const p24 = del('Potion of Healing', '2024');
    expect(articuloNuevo({ datos: p14, aLaVista: true }, 'f', 'a').precioPo).toBe(p14.valorPo);
    expect(articuloNuevo({ datos: p24, aLaVista: true, quedan: 2.7 }, 'f', 'a')).toMatchObject({ precioPo: p24.valorPo, quedan: 2 });
    // Un raro sin valor: el de su rareza
    const r = datosParaTienda(objeto({}));
    expect(r.ok && articuloNuevo({ datos: r.datos, aLaVista: true, precioPo: undefined }, 'f', 'a').precioPo).toBeGreaterThan(0);
    expect(r.ok && articuloNuevo({ datos: r.datos, aLaVista: true, precioPo: 12.345 }, 'f', 'a').precioPo).toBe(12.35);
  });

  it('a la vista va a la estantería; secreto, siempre a la trastienda', () => {
    const d = del('Bag of Holding', '2024');
    expect(articuloNuevo({ datos: d, aLaVista: true }, 'f', 'a')).not.toHaveProperty('dentro');
    expect(articuloNuevo({ datos: d, aLaVista: true, dentro: true }, 'f', 'a')).toMatchObject({ dentro: true });
    expect(articuloNuevo({ datos: d, aLaVista: false, dentro: false }, 'f', 'a')).toMatchObject({ dentro: true, secreto: true });
  });

  it('sin editor de tienda abierto: ficha a la vista en la Biblioteca y artículo en la estantería, sin tocar lo demás', () => {
    const e = tienda();
    const t = e.tiendas!.find((x) => x.id === 'bella')!;
    const d = del('Bag of Holding', '2014');
    const { biblioteca, tienda: at } = accionesObjetoEnTienda(e.tiendas!, t, { datos: d, aLaVista: true, quedan: 1 }, { fichaId: 'fbolsa', articuloId: 'abolsa' });
    const r = hacer(hacer(e, biblioteca), at);
    const f = r.biblioteca!.find((x) => x.id === 'fbolsa')!;
    expect(f).toMatchObject({ nombre: 'Bag of Holding' });
    expect(f.soloDm).toBeUndefined();
    const tr = r.tiendas!.find((x) => x.id === 'bella')!;
    expect(tr.articulos.find((a) => a.id === 'abolsa')).toMatchObject({ fichaId: 'fbolsa', quedan: 1, precioPo: d.valorPo });
    expect(tr).toMatchObject({ fondoUrl: 'https://x/biblioteca.webp', nombre: 'La Rosa Encantada' });
    expect(trastiendaDe(r.tiendas!, tr)?.articulos.map((a) => a.id)).toEqual(['a2']);
    expect(requisitoCompleto(r.tiendas!, tr)).toEqual({ tipo: 'tirada', habilidad: 'persuasion', cd: 14 });
  });

  it('secreto: ficha solo del Máster y artículo en la trastienda, que conserva su requisito con la CD', () => {
    const e = tienda();
    const t = e.tiendas!.find((x) => x.id === 'bella')!;
    const r0 = datosParaTienda(objeto({}));
    if (!r0.ok) throw new Error('debería valer');
    const { biblioteca, tienda: at } = accionesObjetoEnTienda(e.tiendas!, t, { datos: r0.datos, aLaVista: false, precioPo: 300 }, { fichaId: 'fesp', articuloId: 'aesp' });
    const r = hacer(hacer(e, biblioteca), at);
    expect(r.biblioteca!.find((x) => x.id === 'fesp')!.soloDm).toBe(true);
    const tr = r.tiendas!.find((x) => x.id === 'bella')!;
    expect(tr.articulos.map((a) => a.id)).toEqual(['a1']);
    expect(trastiendaDe(r.tiendas!, tr)?.articulos.map((a) => a.id)).toEqual(['a2', 'aesp']);
    expect(requisitoCompleto(r.tiendas!, tr)).toEqual({ tipo: 'tirada', habilidad: 'persuasion', cd: 14 });
  });

  it('una tienda sin trastienda estrena una para lo secreto', () => {
    const e = hacer(e0, { tipo: 'guardar-tienda', tiendaId: 'ariel', datos: { nombre: 'La Gruta', vendedor: { nombre: 'Ariel' }, articulos: [] } });
    const t = e.tiendas!.find((x) => x.id === 'ariel')!;
    const { biblioteca, tienda: at } = accionesObjetoEnTienda(e.tiendas!, t, { datos: del('Potion of Healing', '2024'), aLaVista: false }, { fichaId: 'f', articuloId: 'a' });
    const r = hacer(hacer(e, biblioteca), at);
    const tr = r.tiendas!.find((x) => x.id === 'ariel')!;
    expect(tr.conTrastienda).toBe(true);
    expect(trastiendaDe(r.tiendas!, tr)).toMatchObject({ nombre: 'La Gruta · trastienda', articulos: [{ id: 'a', fichaId: 'f' }] });
  });
});

it('guardar la tienda no deshace lo que se ha comprado o vendido con el editor abierto', () => {
  const alAbrir = [{ id: 'pocion', quedan: 5, precioPo: 50 }, { id: 'cuerda', quedan: 3, precioPo: 1 }, { id: 'mapa', quedan: 1, precioPo: 9 }, { id: 'vela', precioPo: 1 }];
  // Mientras: compran dos pociones y una cuerda, y venden una espada a la tienda
  const ahora = [{ id: 'pocion', quedan: 3, precioPo: 50 }, { id: 'cuerda', quedan: 2, precioPo: 1 }, { id: 'mapa', quedan: 1, precioPo: 9 }, { id: 'vela', precioPo: 1 }, { id: 'espada', quedan: 1, precioPo: 15 }];
  // El Máster rebaja la poción, pone diez cuerdas, quita el mapa y añade un escudo
  const editado = [{ id: 'pocion', quedan: 5, precioPo: 40 }, { id: 'cuerda', quedan: 10, precioPo: 1 }, { id: 'vela', precioPo: 1 }, { id: 'escudo', quedan: 2, precioPo: 10 }];
  expect(generoAlDia(alAbrir, ahora, editado)).toEqual([
    { id: 'pocion', quedan: 3, precioPo: 40 }, { id: 'cuerda', quedan: 10, precioPo: 1 }, { id: 'vela', precioPo: 1 }, { id: 'escudo', quedan: 2, precioPo: 10 }, { id: 'espada', quedan: 1, precioPo: 15 },
  ]);
  expect(generoAlDia(alAbrir, alAbrir, editado)).toEqual(editado);
});
