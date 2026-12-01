import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe, ajustarDano, cambiarCondicionesActor, danarActor, espacioCriatura, pasarTiempoCondiciones, salvacionesCriatura, velocidadesDeTexto } from './actor';
import { anadirInstancias, mediaPv, prepararInstancias, pvDePlantilla, retirarDerrotadas } from './encuentro';
import { migrar } from './objetos';
import { filasPara } from './acceso';
import { juntar, repartir } from './tablas';
import type { Criatura, Estado } from './tipos';

const goblin: Criatura = {
  id: 'c-gob', nombre: 'Goblin', actitud: 'agresiva', ca: 15, pv: 7, pvDados: '2d6', velocidad: '30 pies',
  caracteristicas: { fue: 8, des: 14, con: 10, int: 10, sab: 8, car: 8 }, habilidades: [], botin: [], creada: 1, actualizada: 1,
};
const esqueleto: Criatura = {
  id: 'c-esq', nombre: 'Esqueleto', actitud: 'agresiva', ca: 13, pv: 13, pvDados: '2d8+4', velocidad: '30 pies',
  vulnerabilidades: 'contundente', inmunidades: 'veneno', resistencias: 'perforante de ataques no mágicos', habilidades: [], botin: [], creada: 1, actualizada: 1,
};
const base: Estado = { ...migrar(estadoInicial()), bestiario: [goblin, esqueleto] };
const [pj1] = base.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jugador: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: pj1.nombre };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));
const cinco = () => 5;

function conGoblins(n = 2, oculta = false): Estado {
  const r = prepararInstancias(base, goblin.id, n, { idBase: 'a1', ahora: 10, oculta });
  if (!r.ok) throw new Error(r.motivo);
  return anadirInstancias(base, r.instancias);
}

describe('plantilla e instancia (A2.2)', () => {
  it('cada instancia tiene sus PV y su número, y se numeran tras las que ya hay', () => {
    const e = conGoblins(2);
    expect(e.instancias!.map((i) => [i.nombre, i.pvActual, i.pvMax])).toEqual([['Goblin 1', 7, 7], ['Goblin 2', 7, 7]]);
    const mas = prepararInstancias(e, goblin.id, 1, { idBase: 'a2' });
    expect(mas.ok && mas.instancias[0].nombre).toBe('Goblin 3');
  });

  it('los PV se tiran con los dados de golpe o salen de la media, sin el tope de dados de la mesa', () => {
    expect(pvDePlantilla(goblin, 'tirada', cinco)).toBe(10);
    expect(pvDePlantilla(esqueleto, 'tirada', cinco)).toBe(14);
    expect(mediaPv('2d8+4')).toBe(13);
    expect(mediaPv('256 (19d12+133)')).toBe(256);
    expect(pvDePlantilla({ ...goblin, pv: undefined, pvDados: '21d20 + 147' }, 'tirada', () => 10)).toBe(357);
  });

  it('herir a una no hiere a las demás ni a la plantilla', () => {
    const e = hacer(conGoblins(2), { tipo: 'cambiar-pv', personajeId: 'a1:0', delta: -4 });
    expect(e.instancias!.map((i) => i.pvActual)).toEqual([3, 7]);
    expect(e.bestiario!.find((c) => c.id === goblin.id)!.pv).toBe(7);
  });

  it('las derrotadas salen del combate y cuentan como abatidas', () => {
    const e = retirarDerrotadas(hacer(conGoblins(2), { tipo: 'cambiar-pv', personajeId: 'a1:1', delta: -20 }));
    expect(e.instancias!.map((i) => i.id)).toEqual(['a1:0']);
    expect(e.bestiario!.find((c) => c.id === goblin.id)!.derrotadas).toBe(1);
  });

  it('solo el DM mete, edita y saca criaturas del combate; el daño lo pone cualquiera que juegue', () => {
    const r = prepararInstancias(base, goblin.id, 1, { idBase: 'x' });
    const crear: CuerpoAccion = { tipo: 'crear-instancias', instancias: r.ok ? r.instancias : [] };
    expect(motivoAccion(base, { ...crear, quien: jugador })).toMatch(/Solo el DM/);
    expect(motivoAccion(base, { ...crear, quien: dm })).toBeNull();
    const e = conGoblins(1);
    expect(motivoAccion(e, { tipo: 'cambiar-pv', personajeId: 'a1:0', delta: -3, quien: jugador })).toBeNull();
    expect(motivoAccion(e, { tipo: 'condiciones', personajeId: 'a1:0', anadir: ['Derribado'], quien: jugador })).toBeNull();
    expect(motivoAccion(e, { tipo: 'editar-instancia', instanciaId: 'a1:0', campos: { ca: 17 }, quien: jugador })).toMatch(/Solo el DM/);
  });

  it('editar baja los PV actuales si bajan los máximos', () => {
    const e = hacer(conGoblins(1), { tipo: 'editar-instancia', instanciaId: 'a1:0', campos: { pvMax: 4, nombre: 'Jefe goblin' } });
    expect(e.instancias![0]).toMatchObject({ nombre: 'Jefe goblin', pvMax: 4, pvActual: 4 });
  });
});

describe('actor común (A2.1)', () => {
  it('personaje e instancia se leen igual', () => {
    const e = conGoblins(1);
    const g = actorDe(e, 'a1:0')!;
    expect(g).toMatchObject({ tipo: 'criatura', ca: 15, pvMax: 7, velocidad: { caminar: 30 }, caido: false });
    expect(g.salvaciones).toMatchObject({ des: 2, sab: -1 });
    const p = actorDe(e, pj1.id)!;
    expect(p.tipo).toBe('personaje');
    expect(p.pvMax).toBeGreaterThan(0);
    expect(typeof p.ca).toBe('number');
  });

  it('lee salvaciones y velocidades escritas a mano', () => {
    expect(salvacionesCriatura({ ...goblin, salvaciones: 'Des +6, Sab −1' })).toMatchObject({ des: 6, sab: -1, fue: -1 });
    expect(velocidadesDeTexto('40 pies, volar 80 pies, nadar 30')).toEqual({ caminar: 40, volar: 80, nadar: 30 });
  });

  it('el daño pasa por inmunidades, resistencias y vulnerabilidades', () => {
    const def = { resistencias: ['perforante de ataques no mágicos'], inmunidades: ['veneno'], vulnerabilidades: ['contundente'] };
    expect(ajustarDano(def, 9, 'Bludgeoning')).toEqual({ dano: 18, defensa: 'vulnerable' });
    expect(ajustarDano(def, 9, 'veneno')).toEqual({ dano: 0, defensa: 'inmune' });
    expect(ajustarDano(def, 9, 'perforante')).toEqual({ dano: 4, defensa: 'resistente' });
    expect(ajustarDano(def, 9, 'perforante', true)).toEqual({ dano: 9, defensa: null });
    expect(ajustarDano(def, 9)).toEqual({ dano: 9, defensa: null });
  });

  it('cambiar-pv con tipo de daño lo aplica a la criatura', () => {
    const r = prepararInstancias(base, esqueleto.id, 1, { idBase: 'e' });
    const e = anadirInstancias(base, r.ok ? r.instancias : []);
    const x = hacer(e, { tipo: 'cambiar-pv', personajeId: 'e:0', delta: -5, tipoDano: 'contundente' });
    expect(x.instancias![0].pvActual).toBe(3);
    const y = hacer(e, { tipo: 'cambiar-pv', personajeId: 'e:0', delta: -5, tipoDano: 'veneno' });
    expect(y.instancias![0].pvActual).toBe(13);
  });

  it('los PV temporales de una criatura se gastan antes', () => {
    let e = hacer(conGoblins(1), { tipo: 'pv-temporales', personajeId: 'a1:0', n: 5 });
    e = danarActor(e, 'a1:0', 7).estado;
    expect(e.instancias![0]).toMatchObject({ pvActual: 5 });
    expect(e.instancias![0].pvTemporales).toBeUndefined();
  });

  it('los efectos (Bendecir, Perdición…) se ponen también a una criatura y pasan con el tiempo', () => {
    let e = hacer(conGoblins(1), { tipo: 'aplicar-efecto', ids: ['a1:0'], efecto: { id: 'ef1', nombre: 'Perdición', modificadores: [], duracion: { tipo: 'tiempo', segundos: 12 } } });
    expect(e.instancias![0].efectos!.map((x) => x.nombre)).toEqual(['Perdición']);
    e = hacer(e, { tipo: 'pasar-tiempo', segundos: 12 });
    expect(e.instancias![0].efectos).toEqual([]);
  });
});

describe('condiciones con detalle (A2.4)', () => {
  it('guardan quién, de qué, cuánto dura y la salvación; quitarlas borra el detalle', () => {
    const detalle = { origen: pj1.id, fuente: 'Hold Person', desde: 5, duracion: { tipo: 'tiempo' as const, segundos: 60 }, salvacion: { car: 'sab' as const, cd: 14, cuando: 'fin' as const } };
    let e = hacer(conGoblins(1), { tipo: 'condiciones', personajeId: 'a1:0', anadir: ['Paralizado'], detalle }, jugador);
    expect(e.instancias![0].condiciones).toEqual(['Paralizado']);
    expect(e.instancias![0].detalleCondiciones).toEqual({ paralizado: detalle });
    e = hacer(e, { tipo: 'condiciones', personajeId: 'a1:0', quitar: ['paralizado'] });
    expect(e.instancias![0].condiciones).toEqual([]);
    expect(e.instancias![0].detalleCondiciones).toBeUndefined();
  });

  it('en un personaje también; con el tiempo acaban solo las que tienen duración', () => {
    let e = cambiarCondicionesActor(base, pj1.id, { anadir: ['Envenenado'], detalle: { desde: 1, duracion: { tipo: 'tiempo', segundos: 6 } } });
    e = cambiarCondicionesActor(e, pj1.id, { anadir: ['Derribado'] });
    const p = e.personajes.find((x) => x.id === pj1.id)!;
    expect(p.condiciones).toEqual(expect.arrayContaining(['Envenenado', 'Derribado']));
    const r = pasarTiempoCondiciones(e, 6);
    const q = r.estado.personajes.find((x) => x.id === pj1.id)!;
    expect(q.condiciones).not.toContain('Envenenado');
    expect(q.condiciones).toContain('Derribado');
    expect(r.terminadas).toEqual([`Envenenado (${pj1.nombre})`]);
  });
});

describe('instancias en tablas', () => {
  it('se reparten y se vuelven a juntar; la oculta y las notas del DM no les llegan a los jugadores', () => {
    const e = hacer(conGoblins(2), { tipo: 'editar-instancia', instanciaId: 'a1:1', campos: { oculta: true, notasDm: 'lleva la llave' } });
    const filas = repartir(e);
    expect(juntar(filas).instancias).toEqual(e.instancias);
    const vistas = filasPara(filas, { esDm: false, personajes: [pj1.id] }).filter((f) => f.t === 'instancias');
    expect(vistas.map((f) => f.id)).toEqual(['a1:0']);
    const delDm = filasPara(filas, { esDm: true, personajes: [] }).find((f) => f.id === 'a1:1')!;
    expect(delDm.d.notasDm).toBe('lleva la llave');
  });
});

describe('espacio de criaturas y personajes (A2.10 bis)', () => {
  const kraken: Criatura = {
    id: 'c-kra', nombre: 'Kraken', actitud: 'agresiva', tamano: 'Gargantuesco', ca: 18, pv: 472, pvDados: '27d20+189', velocidad: '20 pies, nadar 60 pies',
    habilidades: [{ id: 'h1', tipo: 'rasgo', nombre: 'Siege Monster', descripcion: 'The kraken occupies a 30-by-30-foot space and deals double damage to objects.' }],
    botin: [], creada: 1, actualizada: 1,
  };
  const con = (c: Criatura, campos: Partial<Criatura> = {}) => {
    const plantilla = { ...c, ...campos };
    const e0 = { ...base, bestiario: [plantilla] };
    const r = prepararInstancias(e0, plantilla.id, 1, { idBase: 'k', ahora: 1 });
    if (!r.ok) throw new Error(r.motivo);
    return anadirInstancias(e0, r.instancias);
  };

  it('una gargantuesca sin más ocupa 20 × 20; la del rasgo «occupies», más', () => {
    const sin = con({ ...kraken, habilidades: [] });
    expect(actorDe(sin, sin.instancias![0].id)!.espacio).toEqual({ ancho: 20, largo: 20 });
    const e = con(kraken);
    expect(actorDe(e, e.instancias![0].id)!.espacio).toEqual({ ancho: 30, largo: 30 });
  });

  it('con «occupies» toma la medida de esa frase, no otra anterior del texto', () => {
    const rasgo = { id: 'h2', tipo: 'rasgo' as const, nombre: 'Huge Body', descripcion: 'It exhales acid in a 5 by 30 ft. line. The creature occupies a 20-by-20-foot space.' };
    const e = con({ ...kraken, habilidades: [rasgo] });
    expect(actorDe(e, e.instancias![0].id)!.espacio).toEqual({ ancho: 20, largo: 20 });
    expect(espacioCriatura({ habilidades: [{ ...rasgo, descripcion: 'Ocupa un espacio de 15 pies. Su aliento es una línea de 5 por 60 pies.' }] })).toEqual({ ancho: 15, largo: 15 });
  });

  it('el espacio apuntado manda sobre el rasgo y el de la instancia sobre la plantilla', () => {
    const e = con(kraken, { espacio: '40' });
    const id = e.instancias![0].id;
    expect(actorDe(e, id)!.espacio).toEqual({ ancho: 40, largo: 40 });
    const otra = hacer(e, { tipo: 'editar-instancia', instanciaId: id, campos: { espacio: '20 × 60' } });
    expect(actorDe(otra, id)!.espacio).toEqual({ ancho: 20, largo: 60 });
    expect(() => hacer(e, { tipo: 'editar-instancia', instanciaId: id, campos: { espacio: 'enorme' } })).toThrow(/pies/);
  });

  it('un personaje ocupa lo de su tamaño o su espacio propio', () => {
    expect(actorDe(base, pj1.id)!.espacio.ancho).toBeLessThanOrEqual(5);
    const e = { ...base, personajes: base.personajes.map((p) => (p.id === pj1.id ? { ...p, espacio: '10' } : p)) };
    expect(actorDe(e, pj1.id)!.espacio).toEqual({ ancho: 10, largo: 10 });
  });
});
