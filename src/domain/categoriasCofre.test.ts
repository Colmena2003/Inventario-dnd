// Las categorías de cofre del Máster (cofres.ts, TipoCofre): lo que llevan siempre, sus porcentajes, su imagen y qué ve la party.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { filasPara } from './acceso';
import type { DatosTipoCofre } from './accionesCofres';
import { datosFichaNueva } from './bibliotecaMaster';
import {
  alDia, azarFijo, categoriaDe, categoriasCofre, cofresDe, contextoSorteo, idTipoTier, lineasDe, prepararCofre, sorteosDeTipo, sortearLinea, tierDe, tiposCofreDe, vistaCofre, type LineaCofre,
} from './cofres';
import type { EntradaCompendio } from './compendio';
import { DESHACIBLES, huella, restaurar } from './deshacer';
import { migrar } from './objetos';
import { surtidoDeCompendio } from './surtidoCompendio';
import { juntar, repartir } from './tablas';
import type { Estado } from './tipos';
import { vistaPara } from './visibilidad';

let reloj = 1000;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));
const inicial = migrar(estadoInicial());
const jugador: Quien = { rol: { tipo: 'jugador', personajeId: inicial.personajes[0].id }, actor: 'Rapunzel' };
const base = hacer({ ...inicial, biblioteca: [] }, {
  tipo: 'bib-crear', fichas: [
    { id: 'poc', datos: datosFichaNueva('Poción de curación', { categoria: 'Pociones' }) },
    { id: 'esp', datos: datosFichaNueva('Espada vieja', { categoria: 'Armas' }) },
    { id: 'leg', datos: datosFichaNueva('Espada solar', { categoria: 'Armas', rareza: 'legendario' }) },
    { id: 'l2', datos: datosFichaNueva('Hacha del trueno', { categoria: 'Armas', rareza: 'legendario' }) },
  ],
});
const cero = { común: 0, 'poco común': 0, raro: 0, 'muy raro': 0, legendario: 0, artefacto: 0 };
const pocion: LineaCofre = { id: 'siempre', tipo: 'azar', fuente: { categoria: 'Pociones' }, cuantos: '1' };
const pirata: DatosTipoCofre = { nombre: 'Baúl del pirata', tier: 1, pesos: { ...cero, común: 100 }, imagenUrl: 'https://x/baul.webp', imagenAbiertaUrl: 'https://x/abierto.webp', lineas: [pocion] };
const crearTipo = (e: Estado, datos = pirata, tipoId = 'tc1') => hacer(e, { tipo: 'guardar-tipo-cofre', tipoId, datos, sorteos: sorteosDeTipo(e, tipoId, datos, azarFijo(1)) });
const crearCofre = (e: Estado, d: object = {}) => {
  const datos = { nombre: 'Baúl', tier: 1 as const, tipoId: 'tc1', visible: true, ...d };
  return hacer(e, { tipo: 'guardar-cofre', cofreId: 'c1', datos: { ...datos, ...prepararCofre(datos, e.biblioteca!, azarFijo(2), [], contextoSorteo(e)) } });
};

describe('Categorías de cofre', () => {
  it('sin tocar nada, están las cinco de siempre con sus porcentajes', () => {
    expect(categoriasCofre([]).map((c) => [c.nombre, c.romano, c.pesos])).toEqual([1, 2, 3, 4, 5].map((n) => { const t = tierDe(n); return [t.nombre, t.romano, t.pesos]; }));
    expect(vistaCofre({ tier: 3 })).toMatchObject({ nombre: 'Cofre de plata', romano: 'III', imagen: undefined });
  });

  it('solo el Máster las toca', () => {
    expect(motivoAccion(base, accion({ tipo: 'guardar-tipo-cofre', tipoId: 'tc1', datos: pirata }, jugador))).toMatch(/Máster/);
    expect(motivoAccion(base, accion({ tipo: 'borrar-tipo-cofre', tipoId: 'tc1' }, jugador))).toMatch(/Máster/);
  });

  it('un cofre de una categoría lleva siempre lo suyo, y al abrirlo va al alijo', () => {
    let e = crearCofre(crearTipo(base));
    expect(cofresDe(e)[0].preparado).toEqual([{ lineaId: 'siempre', objetos: [{ fichaId: 'poc', cantidad: 1 }] }]);
    e = hacer(e, { tipo: 'abrir-cofre', cofreId: 'c1' });
    expect(cofresDe(e)[0].abierto!.salio.objetos.map((o) => o.nombre)).toEqual(['Poción de curación']);
  });

  it('añadir algo a la categoría llega a sus cofres sin abrir, sin volver a tirar lo demás; quitarlo, también', () => {
    let e = crearCofre(crearTipo(base));
    const antes = cofresDe(e)[0].preparado![0];
    const con: DatosTipoCofre = { ...pirata, lineas: [pocion, { id: 'arma', tipo: 'fija', fichaId: 'esp', cantidad: 2 }] };
    e = crearTipo(e, con);
    expect(cofresDe(e)[0].preparado).toEqual([antes, { lineaId: 'arma', objetos: [{ fichaId: 'esp', cantidad: 2 }] }]);
    e = crearTipo(e, { ...pirata, lineas: [] });
    expect(cofresDe(e)[0].preparado).toBeUndefined();
  });

  it('uno ya abierto no cambia por dentro, y una categoría de serie también puede llevar algo siempre', () => {
    let e = hacer(crearCofre(base, { tipoId: undefined }), { tipo: 'abrir-cofre', cofreId: 'c1' });
    e = crearTipo(e, { nombre: 'Arcón', tier: 1, pesos: pirata.pesos, lineas: [pocion] }, idTipoTier(1));
    expect(cofresDe(e)[0].preparado ?? []).toEqual([]);
    const nuevo = hacer(e, { tipo: 'guardar-cofre', cofreId: 'c2', datos: { nombre: '', tier: 1 } });
    expect(cofresDe(nuevo)[1]).toMatchObject({ nombre: 'Arcón', aspecto: { nombre: 'Arcón' } });
    expect(alDia(cofresDe(nuevo)[1], nuevo.biblioteca!, [], contextoSorteo(nuevo))[0].objetos).toEqual([{ fichaId: 'poc', cantidad: 1 }]);
    // Y vuelve a ser la de fábrica
    const r = hacer(nuevo, { tipo: 'borrar-tipo-cofre', tipoId: idTipoTier(1) });
    expect(tiposCofreDe(r)).toEqual([]);
    expect(cofresDe(r)[1].aspecto).toBeUndefined();
    expect(vistaCofre(cofresDe(r)[1]).nombre).toBe('Arcón de madera');
  });

  it('los porcentajes son los de la categoría, haya los objetos que haya de cada rareza', () => {
    const l: LineaCofre = { id: 'x', tipo: 'azar', fuente: { categoria: 'Armas' }, cuantos: '1' };
    const pesos = { ...cero, común: 90, legendario: 10 };
    const solo = base.biblioteca!.filter((f) => ['esp', 'leg', 'l2'].includes(f.id));
    const rng = azarFijo(7);
    let leg = 0;
    // Una común y dos legendarias: un 10 % son legendarias, no un 18 %
    for (let i = 0; i < 4000; i++) if (['leg', 'l2'].includes(sortearLinea(l, solo, pesos, rng).objetos[0].fichaId)) leg++;
    expect(leg / 4000).toBeGreaterThan(0.08);
    expect(leg / 4000).toBeLessThan(0.12);
  });

  it('una línea con probabilidad sale esa parte de las veces', () => {
    const l: LineaCofre = { id: 'x', tipo: 'fija', fichaId: 'poc', cantidad: 1, prob: 30 };
    expect(sortearLinea(l, base.biblioteca!, 1, () => 0.29).objetos).toHaveLength(1);
    expect(sortearLinea(l, base.biblioteca!, 1, () => 0.3).objetos).toHaveLength(0);
    const e = crearTipo(base, { ...pirata, lineas: [{ ...pocion, prob: 100 }, { ...l, id: 'y' }] });
    expect(tiposCofreDe(e)[0].lineas!.map((x) => x.prob)).toEqual([undefined, 30]);
  });

  it('la party ve el nombre y la imagen, nunca los porcentajes ni lo que lleva', () => {
    const e = crearCofre(crearTipo(base));
    const lector = { esDm: false, personajes: [inicial.personajes[0].id] };
    for (const v of [vistaPara(e, lector), juntar(filasPara(repartir(e), lector))]) {
      expect(tiposCofreDe(v)).toEqual([]);
      const c = cofresDe(v)[0];
      expect(vistaCofre(c)).toMatchObject({ nombre: 'Baúl del pirata', imagen: 'https://x/baul.webp', imagenAbierta: 'https://x/abierto.webp' });
      expect(vistaCofre(c)).not.toHaveProperty('romano');
      expect(JSON.stringify(c)).not.toMatch(/pesos|lineas|preparado|siempre/);
    }
    // Y al Máster le vuelve todo del servidor
    expect(tiposCofreDe(juntar(repartir(e)))).toEqual(tiposCofreDe(e));
  });

  it('un cofre puede tener su propia imagen; no se abre con la de su categoría', () => {
    const e = crearCofre(crearTipo(base), { imagenUrl: 'https://x/mio.webp' });
    expect(vistaCofre(cofresDe(e)[0])).toMatchObject({ imagen: 'https://x/mio.webp', imagenAbierta: undefined });
    expect(cofresDe(crearCofre(crearTipo(base), { imagenUrl: 'javascript:alert(1)' }))[0].imagenUrl).toBeUndefined();
  });

  it('al quitar una categoría, sus cofres se quedan con lo que llevaban y con su imagen; se deshace', () => {
    const e = crearCofre(crearTipo(base), { lineas: [{ id: 'po', tipo: 'monedas', moneda: 'po', formula: '10' }] });
    const r = hacer(e, { tipo: 'borrar-tipo-cofre', tipoId: 'tc1' });
    const c = cofresDe(r)[0];
    expect(c.tipoId).toBeUndefined();
    expect(c.imagenUrl).toBe('https://x/baul.webp');
    expect(c.lineas!.map((l) => l.id)).toEqual(['siempre', 'po']);
    expect(c.lineas![0]).toMatchObject({ pesos: pirata.pesos });
    expect(c.preparado).toEqual(cofresDe(e)[0].preparado);
    expect(DESHACIBLES.has('borrar-tipo-cofre')).toBe(true);
    const v = restaurar(r, huella(e, r)!);
    expect(tiposCofreDe(v)).toEqual(tiposCofreDe(e));
    expect(cofresDe(v)[0]).toEqual(cofresDe(e)[0]);
  });

  it('los de una categoría propia no suben de tier; los de serie suben a la siguiente, con su imagen', () => {
    const e = crearCofre(crearTipo(base), { mejora: 100 });
    expect(cofresDe(e)[0]).not.toHaveProperty('sube');
    let s = crearTipo(base, { nombre: 'Cofre de hierro negro', tier: 2, pesos: pirata.pesos, imagenUrl: 'https://x/negro.webp' }, idTipoTier(2));
    s = hacer(s, { tipo: 'guardar-cofre', cofreId: 'c1', datos: { nombre: 'Arcón', tier: 1, visible: true, sube: true, mejora: 100 } });
    s = hacer(s, { tipo: 'abrir-cofre', cofreId: 'c1' });
    const c = cofresDe(s)[0];
    expect(vistaCofre(c)).toMatchObject({ nombre: 'Cofre de hierro negro', imagen: 'https://x/negro.webp' });
    expect(vistaCofre(c, { antes: true })).toMatchObject({ nombre: 'Arcón de madera', imagen: undefined });
  });

  it('un cofre de antes, sin categoría del Máster, sigue igual', () => {
    const viejo = { id: 'v', nombre: 'Viejo', tier: 4 as const, lineas: [pocion], preparado: [], creada: 1, actualizada: 1 };
    expect(lineasDe(viejo)).toEqual([pocion]);
    expect(categoriaDe(viejo).pesos).toEqual(tierDe(4).pesos);
  });
});

describe('Traer del compendio', () => {
  const x = (nombre: string, rareza: string, version = '2024') => ({ id: nombre, categoria: 'magico', nombre, version, objeto: { ...datosFichaNueva(nombre, { categoria: 'Pociones' }), rareza } }) as unknown as EntradaCompendio;
  it('reparte entre rarezas, de la edición pedida y sin repetir lo que ya hay', () => {
    const comp = [x('A', 'común'), x('B', 'común'), x('C', 'común'), x('D', 'raro'), x('Vieja', 'raro', '2014'), x('Poción de curación', 'común')];
    expect(surtidoDeCompendio(comp, base.biblioteca!, 'Pociones', '2024', 2, azarFijo(3)).map((d) => d.rareza)).toEqual(['común', 'raro']);
    expect(surtidoDeCompendio(comp, base.biblioteca!, 'Pociones', '2024').map((d) => d.nombre).sort()).toEqual(['A', 'B', 'C', 'D']);
    expect(surtidoDeCompendio(comp, base.biblioteca!, 'Pociones', '2014').map((d) => d.nombre)).toEqual(['Vieja']);
  });
});

describe('Una línea que se quedó sin nada', () => {
  // Solo estas: la campaña de ejemplo ya trae otras pociones
  const bib = base.biblioteca!.filter((f) => ['poc', 'esp'].includes(f.id));
  it('si la biblioteca no tenía de dónde sacarlo, al llegar fichas la línea se tira en sus cofres', () => {
    const vacio = { ...base, objetos: [], biblioteca: bib.filter((f) => f.id === 'esp') };
    const e = crearCofre(crearTipo(vacio));
    expect(cofresDe(e)[0].preparado).toEqual([{ lineaId: 'siempre', objetos: [] }]);
    const con = { ...e, biblioteca: bib };
    expect(sorteosDeTipo(con, 'tc1', pirata, azarFijo(1))).toEqual({});
    expect(sorteosDeTipo(con, 'tc1', pirata, azarFijo(1), 'siempre').c1).toEqual([{ lineaId: 'siempre', objetos: [{ fichaId: 'poc', cantidad: 1 }] }]);
  });

  it('y aunque nadie lo vuelva a tirar, al abrirlo está: «siempre» es siempre', () => {
    const c = { tier: 1 as const, lineas: [pocion, { ...pocion, id: 'suerte', prob: 30 }, { ...pocion, id: 'quiza', cuantos: '1d2-1' }] };
    const previo = c.lineas.map((l) => ({ lineaId: l.id, objetos: [] }));
    const r = alDia(c, bib, previo, {}, undefined, azarFijo(3));
    expect(r[0].objetos).toEqual([{ fichaId: 'poc', cantidad: 1 }]);
    // Las que podían no traer nada se quedan como salieron
    expect(r.slice(1).every((s) => !s.objetos.length)).toBe(true);
  });

  it('lo que ya tiene la party se mira cada vez, aunque la biblioteca sea la misma', () => {
    const l: LineaCofre = { ...pocion, nuevo: true };
    expect(sortearLinea(l, bib, 1, azarFijo(1), { tiene: new Set() }).objetos).toHaveLength(1);
    expect(sortearLinea(l, bib, 1, azarFijo(1), { tiene: new Set(['poc']) }).objetos).toHaveLength(0);
  });
});
