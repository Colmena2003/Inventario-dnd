// Los objetos mágicos de 5etools, con los JSON de verdad: que estén, que se puedan añadir todos y que hagan lo que dicen.

import { beforeAll, describe, expect, it } from 'vitest';
import { cargarCompendio } from '../data/compendio';
import { estadoInicial } from '../data/semilla';
import { accion as crear, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { anadirEntrada, buscarEnTodo, esObjeto, filtrarCompendio, opcionesColumna, type EntradaCompendio, type EntradaObjeto } from './compendio';
import { describirMod } from './describir';
import { objetoActivo } from './efectos';
import { opcionesDe } from './conjuros';
import { habilidadesDeObjetos, limpiarHabilidadObjeto } from './habilidadesObjeto';
import { hoja } from './hoja';
import { aplicarLanzamiento, prepararLanzamiento } from './lanzamiento';
import { validarObjeto } from './objetos';
import { basesDeMagico, conBase, conConjuro, conjurosParaObjeto, entradaHallada, hallarConBase, hallarObjetos, nombreConBase } from './objetosMagicos';
import { datosDeCompendio } from './plantillasTienda';
import { DESCRIPCION_MAX } from './registro';
import type { Estado, Objeto } from './tipos';

const DM: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
let reloj = 1000;
const accion = (e: Estado, c: CuerpoAccion, q: Quien) => aplicarAccion(e, crear(c, q, reloj++));

let todo: EntradaCompendio[] = [];
let magicos: EntradaObjeto[] = [];
beforeAll(async () => {
  todo = await cargarCompendio();
  magicos = todo.filter(esObjeto).filter((x) => x.categoria === 'magico');
});
const de = (nombre: string, version = '2024') => magicos.find((x) => x.nombre === nombre && x.version === version)!;
const base = (nombre: string, version = '2024') => todo.filter(esObjeto).find((x) => x.categoria === 'objeto' && x.nombre === nombre && x.version === version)!;

/** Un personaje sin nada encima, con la entrada puesta (equipada y sintonizada). */
function puesto(...entradas: EntradaObjeto[]): { e: Estado; id: string; objetos: Objeto[] } {
  const e0 = estadoInicial();
  const id = e0.personajes[0].id;
  let e: Estado = { ...e0, objetos: e0.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === id)) };
  e = { ...e, personajes: e.personajes.map((p) => (p.id === id ? { ...p, habilidades: [], efectos: [], condiciones: [] } : p)) };
  for (const x of entradas) e = anadirEntrada(e, id, x, { id: 'r', actor: 'DM' });
  e = { ...e, objetos: e.objetos.map((o) => (o.propietario.tipo === 'personaje' && o.propietario.id === id
    ? { ...o, sintonizado: !!o.requiereSintonizacion, equipadoEn: o.ranuraEquipo ? { ranura: o.ranuraEquipo, indice: 0 } : null } as Objeto : o)) };
  return { e, id, objetos: e.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === id) };
}
const hojaCon = (...x: EntradaObjeto[]) => { const { e, id } = puesto(...x); return hoja(e, e.personajes.find((p) => p.id === id)!); };

describe('objetos mágicos del compendio', () => {
  it('están los de las dos ediciones, de libros oficiales y casi todos con su dibujo o el de su base', () => {
    expect(magicos.filter((x) => x.version === '2014').length).toBeGreaterThan(1100);
    expect(magicos.filter((x) => x.version === '2024').length).toBeGreaterThan(550);
    for (const x of magicos) {
      expect(x.libro, x.nombre).toBeTruthy();
      expect(x.descripcion.length, x.nombre).toBeGreaterThan(0);
      expect(x.descripcion, x.nombre).not.toMatch(/\{[@=#]|undefined|\[object/);
    }
    expect(magicos.filter((x) => /\/compendio\/magicos\//.test(x.iconoUrl ?? '')).length).toBeGreaterThan(1100);
    expect(opcionesColumna(magicos, 'rareza')).toEqual(['Común', 'Poco común', 'Raro', 'Muy raro', 'Legendario', 'Artefacto']);
  });

  it('cada uno sobre cada una de sus bases es un objeto válido, con su nombre y sus números', () => {
    let hechos = 0;
    const e = estadoInicial();
    for (const x of magicos.filter((y) => y.bases)) {
      const bases = basesDeMagico(x, todo);
      expect(bases.length, x.nombre).toBe(x.bases!.length);
      for (const b of bases) {
        const h = conBase(x, b);
        const datos = { ...(h.objeto as Objeto), id: '', cantidad: 1, propietario: { tipo: 'alijo' as const }, equipadoEn: null };
        expect(validarObjeto(e, datos), h.nombre).toBeNull();
        expect(h.bases, h.nombre).toBeUndefined();
        expect(h.objeto.nombre).toBe(nombreConBase(x, b));
        expect(h.objeto.dado, h.nombre).toBe(b.objeto.dado);
        hechos++;
      }
    }
    expect(hechos).toBeGreaterThan(2000);
  });

  it('sin base elegida no se añade; con ella lleva el nombre, el daño y la magia', () => {
    const x = de('+1 Weapon');
    const e = estadoInicial();
    expect(() => anadirEntrada(e, e.personajes[0].id, x, { id: 'r', actor: 'DM' })).toThrow(/Elige/);
    const { objetos } = puesto(conBase(x, base('Longsword')));
    expect(objetos[0]).toMatchObject({ nombre: '+1 Longsword', dado: '1d8', tipoDano: 'cortante', bonoMagico: 1, armaBase: 'Longsword', rareza: 'poco común', edicion: '2024', tipo: 'arma' });
    expect(objetos[0].imagenUrl).toMatch(/^https:/);
  });

  it('todos se pueden añadir, equipar y sintonizar, y la hoja sale con números', () => {
    for (const y of magicos) {
      const sobre = y.bases ? conBase(y, basesDeMagico(y, todo)[0]) : y;
      const x = sobre.eligeConjuro ? conConjuro(sobre, conjurosParaObjeto(sobre, todo)[0]) : sobre;
      // Un barco o un carro no caben en la mochila: la app avisa del sobrepeso, y es lo correcto
      if (x.objeto.pesoKg > 60) continue;
      const { e, id, objetos } = puesto(x);
      const h = hoja(e, e.personajes.find((p) => p.id === id)!);
      expect([h.ca, h.pvMax, h.velocidad.caminar, h.iniciativa, ...Object.values(h.salvaciones)].every((v) => Number.isFinite(v.total)), x.nombre).toBe(true);
      expect(habilidadesDeObjetos(e, { id }).length, x.nombre).toBe(objetoActivo(objetos[0]) ? x.objeto.habilidades?.length ?? 0 : 0);
      for (const m of x.objeto.modificadores ?? []) expect(describirMod(m), x.nombre).not.toMatch(/undefined|NaN|—/);
    }
  });

  it('cambian la hoja: características, CA, salvaciones y resistencias', () => {
    expect(hojaCon(de('Amulet of Health')).car.con.total).toBe(19);
    const nada = hojaCon();
    const capa = hojaCon(de('Cloak of Protection'));
    expect(capa.ca.total).toBe(nada.ca.total + 1);
    expect(capa.salvaciones.sab.total).toBe(nada.salvaciones.sab.total + 1);
    const mr = de('Ring of Fire Resistance', '2024') ?? de('Ring of Resistance (Fire)');
    expect(mr?.objeto.modificadores).toContainEqual({ objetivo: 'resistencia', texto: 'fuego' });
  });

  it('lo que pide ir sin armadura o sin escudo no cuenta con ellos puestos', () => {
    const nada = hojaCon();
    const brazales = de('Bracers of Defense');
    expect(hojaCon(brazales).ca.total).toBe(nada.ca.total + 2);
    expect(hojaCon(brazales, base('Chain Mail')).ca.total).toBe(16);
    expect(hojaCon(brazales, base('Shield')).ca.total).toBe(nada.ca.total + 2);
    expect(describirMod(brazales.objeto.modificadores![0])).toMatch(/sin armadura ni escudo/);
    const des = nada.car.des.total;
    const mod = Math.floor((des - 10) / 2);
    expect(hojaCon(de('Robe of the Archmagi')).ca.total).toBe(Math.max(nada.ca.total, 15 + mod));
    expect(hojaCon(de('Barrier Tattoo (Medium)', '2014')).ca.total).toBe(Math.max(nada.ca.total, 15 + Math.min(2, mod)));
  });

  it('lo que el texto condiciona no se pone como fijo', () => {
    for (const v of ['2014', '2024']) {
      expect(de('Defender', v).objeto.modificadores, v).toBeUndefined();
      expect(de('Moonblade', v).objeto.danosExtra, v).toBeUndefined();
    }
    expect(de('Deck of Many More Things', '2014').objeto.modificadores).toBeUndefined();
    expect(de('Ring of Fire Elemental Command', '2014').objeto.modificadores).toEqual([{ objetivo: 'resistencia', texto: 'fuego' }]);
    // Ninguno da a la vez resistencia e inmunidad o vulnerabilidad al mismo daño
    for (const x of magicos) {
      const m = x.objeto.modificadores ?? [];
      const t = (o: string) => m.filter((y) => y.objetivo === o).map((y) => y.texto);
      expect(t('resistencia').filter((y) => t('inmunidad').includes(y) || t('vulnerabilidad').includes(y)), x.nombre).toEqual([]);
    }
  });

  it('las cargas entran llenas y los conjuros que lanzan salen como rasgos de quien lo lleva', () => {
    const { e, id, objetos } = puesto(de('Wand of Fireballs'));
    expect(objetos[0]).toMatchObject({ cargas: 7, cargasMax: 7 });
    const r = habilidadesDeObjetos(e, { id });
    expect(r.some((h) => /Fireball/.test(h.nombre))).toBe(true);
    expect(de('Staff of the Magi').objeto.habilidades!.length).toBeGreaterThan(10);
  });

  it('la CD de sus conjuros es la de los conjuros, no la de otra cosa que haga el objeto', () => {
    const cds = (n: string, v: string) => [...new Set(de(n, v).objeto.habilidades!.filter((h) => h.conjuro && h.salvacion).map((h) => h.salvacion!.cd ?? 'propia'))];
    for (const v of ['2014', '2024']) {
      // Los dos dicen una CD 17: la de su explosión. Sus conjuros van con la de quien lo empuña
      expect(cds('Staff of the Magi', v), v).toEqual(['propia']);
      expect(cds('Staff of Power', v), v).toEqual(['propia']);
      expect(cds('Wand of Fireballs', v), v).toEqual([15]);
      expect(cds('Helm of Brilliance', v), v).toEqual([18]);
    }
  });

  it('una varita lanza su conjuro entero: con su área, gastando cargas y subiendo de nivel con más', () => {
    const { e, id, objetos } = puesto(de('Wand of Fireballs'));
    const p = e.personajes.find((x) => x.id === id)!;
    const h = habilidadesDeObjetos(e, { id })[0];
    expect(h).toMatchObject({ tipo: 'conjuro', preparado: true, conjuro: { nivel: 3, innato: true, alcancePies: { pies: 150, area: { forma: 'esfera', pies: 20 } } } });
    // 2024: «no more than 3 charges»
    expect(opcionesDe(p, h).map((o) => [o.nivel, o.usos])).toEqual([[3, 1], [4, 2], [5, 3]]);
    const enemigo = e.personajes.find((x) => x.id !== id)!.id;
    const r = prepararLanzamiento(e, { lanzadorId: id, hechizo: h, nivel: 5, objetivos: [enemigo] }, () => 3);
    if (!r.ok) throw new Error(r.motivo);
    expect(JSON.stringify(r.plan.tarjeta)).toMatch(/10d6|8d6\+1d6\+1d6|8d6\+2d6/);
    expect(JSON.stringify(r.plan.tarjeta)).toContain('"cd":15');
    const tras = aplicarLanzamiento(e, r.plan);
    expect(tras.objetos.find((o) => o.id === objetos[0].id)!.cargas).toBe(4);
    expect(tras.personajes.find((x) => x.id === id)!.espaciosUsados).toEqual(p.espaciosUsados);
    // Sin cargas, no se lanza
    const vacia: Estado = { ...e, objetos: e.objetos.map((o) => (o.id === objetos[0].id ? { ...o, cargas: 0 } : o)) };
    expect(prepararLanzamiento(vacia, { lanzadorId: id, hechizo: habilidadesDeObjetos(vacia, { id })[0], nivel: 3, objetivos: [enemigo] }).ok).toBe(false);
    expect(() => aplicarLanzamiento(vacia, r.plan)).toThrow();
  });

  it('curar con el Staff of Healing cuesta una carga por nivel, hasta cuatro', () => {
    for (const v of ['2014', '2024']) {
      const h = de('Staff of Healing', v).objeto.habilidades!.find((x) => x.nombre === 'Cure Wounds')!;
      expect(h, v).toMatchObject({ cargas: 1, conjuro: { subeConUsos: 4 } });
    }
  });

  it('todos los conjuros de los objetos se pueden lanzar: traen sus datos y siguen al guardar el objeto', () => {
    let n = 0;
    for (const x of magicos) {
      for (const h of (x.objeto.habilidades ?? []).filter((y) => y.conjuroAsociado)) {
        expect(h.conjuro, `${x.nombre}: ${h.nombre}`).toMatchObject({ innato: true });
        expect(h.conjuro!.tipo, `${x.nombre}: ${h.nombre}`).toBeTruthy();
        expect(limpiarHabilidadObjeto(h).conjuro, h.nombre).toEqual(h.conjuro);
        n++;
      }
    }
    expect(n).toBeGreaterThan(800);
  });

  it('los Wraps of Unarmed Power suman solo al golpe desarmado', () => {
    const nada = hojaCon();
    const con = hojaCon(de('+2 Wraps of Unarmed Power'));
    expect(con.desarmado.bono.total).toBe(nada.desarmado.bono.total + 2);
    expect(con.desarmado.danoMod.total).toBe(nada.desarmado.danoMod.total + 2);
    const armado = (x: EntradaObjeto[]) => hojaCon(base('Longsword'), ...x).ataques[0]?.bono.total;
    expect(armado([de('+2 Wraps of Unarmed Power')])).toBe(armado([]));
  });

  it('se buscan por su nombre ya hecho: «+1 longsword» es «+1 Weapon» sobre esa espada', () => {
    const h = hallarConBase(todo, '+1 longsword');
    expect(h[0]).toMatchObject({ nombre: '+1 Longsword' });
    expect(h[0].x.nombre).toBe('+1 Weapon');
    expect(entradaHallada(h[0]).objeto).toMatchObject({ nombre: '+1 Longsword', bonoMagico: 1 });
    expect(hallarObjetos(todo, 'cloak of prot', '2014')[0].x).toMatchObject({ nombre: 'Cloak of Protection', version: '2014' });
    expect(hallarObjetos(todo, 'longsword', '2024')[0].nombre).toBe('Longsword');
    expect(hallarObjetos(todo, 'x', '2024')).toEqual([]);
    // «Wraps of Unarmed Power» solo es de 2024: en una campaña de 2014 sale detrás, con su edición
    expect(hallarObjetos(todo, 'wraps of unarmed power', '2014')).toEqual([]);
    expect(hallarObjetos(todo, 'wraps of unarmed power', '2014', 12, true)[0].x.version).toBe('2024');
    expect(buscarEnTodo(todo, 'vorpal').length).toBeGreaterThan(0);
    expect(filtrarCompendio(magicos, { columnas: { rareza: ['Legendario'], sintonia: ['Sí'], ed: ['2024'] } }).length).toBeGreaterThan(20);
  });

  it('el Máster los mete en un cofre y, al abrirlo, van al alijo con sus cargas y su dibujo', () => {
    const x = de('Wand of Fireballs');
    let e = estadoInicial();
    e = accion(e, { tipo: 'bib-crear', fichas: [{ id: 'fm', datos: datosDeCompendio(x) }] }, DM);
    expect(e.biblioteca!.find((f) => f.id === 'fm')).toMatchObject({ nombre: 'Wand of Fireballs', soloDm: true, cargasMax: 7 });
    const lineas = [{ id: 'l1', tipo: 'fija' as const, fichaId: 'fm', cantidad: 1 }];
    e = accion(e, { tipo: 'guardar-cofre', cofreId: 'c1', datos: { nombre: 'Cofre', tier: 3, lineas, preparado: [{ lineaId: 'l1', objetos: [{ fichaId: 'fm', cantidad: 1 }] }] } }, DM);
    e = accion(e, { tipo: 'abrir-cofre', cofreId: 'c1' }, DM);
    const o = e.objetos.find((y) => y.nombre === 'Wand of Fireballs' && y.propietario.tipo === 'alijo')!;
    expect(o).toMatchObject({ cargas: 7, cargasMax: 7, requiereSintonizacion: true, imagenUrl: x.iconoUrl });
    expect(o.habilidades?.length).toBe(x.objeto.habilidades?.length);
  });

  it('todos, también los de texto largo, valen como ficha de la biblioteca', () => {
    for (const x of magicos.filter((y) => !y.bases)) expect((datosDeCompendio(x).descripcion ?? '').length, x.nombre).toBeLessThanOrEqual(DESCRIPCION_MAX);
    let e = estadoInicial();
    const sueltos = magicos.filter((y) => !y.bases);
    for (let i = 0; i < sueltos.length; i += 500) e = accion(e, { tipo: 'bib-crear', fichas: sueltos.slice(i, i + 500).map((x, k) => ({ id: `m${i + k}`, datos: datosDeCompendio(x) })) }, DM);
    expect(e.biblioteca!.length).toBeGreaterThanOrEqual(sueltos.length);
  });
});
