import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { datosFichaNueva } from './bibliotecaMaster';
import { botinDeInstancia, cosasDeEscena, enSuelo, montonesDe, motivoAlcance, objetoDeFicha, sitioDeActor } from './cosasMapa';
import { DESHACIBLES, huella, restaurar } from './deshacer';
import { filaPara } from './acceso';
import { migrar } from './objetos';
import { nombreDe } from './reglas';
import { juntar, repartir } from './tablas';
import type { Criatura, Estado, Instancia } from './tipos';
import { vistaPara } from './visibilidad';

let reloj = 1000;
const base = migrar(estadoInicial());
const [aldric, otra] = base.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const ald: Quien = { rol: { tipo: 'jugador', personajeId: aldric.id }, actor: 'Aldric' };
const mira: Quien = { rol: { tipo: 'espectador' }, actor: 'Ana' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));
const motivo = (e: Estado, c: CuerpoAccion, q: Quien) => motivoAccion(e, accion(c, q, reloj++));
const jugador = { esDm: false, personajes: [aldric.id] };

const GOBLIN = {
  id: 'gob', nombre: 'Goblin', actitud: 'agresiva', creada: 0, actualizada: 0, habilidades: [],
  botin: [{ fichaId: 'pocion', cantidad: '1d4' }, { nombre: 'Mapa manchado' }, { nombre: 'Huesos', cantidad: 'varios' }, { fichaId: 'pocion', cantidad: '0' }],
} as unknown as Criatura;
const INST = { id: 'i1', criaturaId: 'gob', nombre: 'Goblin 1', pvActual: 0, pvMax: 7, condiciones: [], creada: 0 } as unknown as Instancia;

/** Dos escenas, la segunda sin enseñar; Aldric en la casilla 5, 5 y un goblin muerto en la 8, 5. */
const e0: Estado = (() => {
  let e = hacer(base, { tipo: 'bib-crear', fichas: [{ id: 'pocion', datos: { ...datosFichaNueva('Poción turbia', { categoria: 'Pociones', rareza: 'poco común' }), valorPo: 50 } }] });
  e = { ...e, bestiario: [GOBLIN], instancias: [INST] };
  e = hacer(e, { tipo: 'crear-escena', escenaId: 'cripta', nombre: 'Cripta', visible: true });
  e = hacer(e, { tipo: 'crear-escena', escenaId: 'secreta', nombre: 'Sala secreta' });
  e = hacer(e, { tipo: 'poner-fichas', escenaId: 'cripta', fichas: [{ fichaId: 'fa', actorId: aldric.id, x: 5, y: 5 }, { fichaId: 'fg', actorId: 'i1', x: 8, y: 5 }] });
  return hacer(e, { tipo: 'guardar-cofre', cofreId: 'c1', datos: { nombre: 'Arcón', tier: 1, visible: true, lineas: [{ id: 'l', tipo: 'fija', fichaId: 'pocion', cantidad: 1 }] } });
})();
const ficha = e0.biblioteca!.find((f) => f.id === 'pocion')!;
const sitio = (x: number, y: number, escenaId = 'cripta') => ({ escenaId, x, y });
const dejar = (e: Estado, s = sitio(6, 5), id = 'p1') => hacer(e, { tipo: 'dejar-en-suelo', sitio: s, objetos: [objetoDeFicha(ficha, id, 2)] });
const enCombate = (e: Estado): Estado => ({ ...e, encuentro: { activo: true, ronda: 1, turno: aldric.id, orden: [{ id: aldric.id, iniciativa: 10 }] } as unknown as Estado['encuentro'] });
const suyo = e0.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === aldric.id && !o.equipadoEn && !o.dentroDe && !o.contenedor)!;

describe('en el suelo', () => {
  it('se deja en una casilla y se coge con mover-objeto; queda en el historial y se deshace', () => {
    const e = hacer(e0, { tipo: 'mover-objeto', objetoId: suyo.id, destino: { propietario: enSuelo(sitio(5.6, 5)) } }, ald);
    expect(e.objetos.find((o) => o.id === suyo.id)!.propietario).toEqual({ tipo: 'suelo', escenaId: 'cripta', x: 5, y: 5 });
    expect(nombreDe(e, e.movimientos[0].destino)).toBe('En el suelo');
    const c = hacer(e, { tipo: 'mover-objeto', objetoId: suyo.id, destino: { propietario: { tipo: 'personaje', id: aldric.id } } }, ald);
    expect(montonesDe(c, 'cripta')).toEqual([]);
    expect(DESHACIBLES.has('mover-objeto') && DESHACIBLES.has('poner-cosa') && DESHACIBLES.has('dejar-en-suelo')).toBe(true);
  });

  it('lo de cada casilla es de esa casilla: no se mezcla con el alijo ni con la de al lado', () => {
    const e = dejar(dejar(dejar(e0), sitio(6, 5), 'p2'), sitio(7, 5), 'p3');
    expect(montonesDe(e, 'cripta').map((m) => [m.clave, m.objetos.length])).toEqual([['6,5', 2], ['7,5', 1]]);
    // Llevar una pila encima de otra igual la junta, como en el alijo
    const j = hacer(e, { tipo: 'mover-objeto', objetoId: 'p3', destino: { propietario: enSuelo(sitio(6, 5)) } });
    expect(montonesDe(j, 'cripta')[0].objetos.reduce((s, o) => s + o.cantidad, 0)).toBe(6);
  });

  it('el espectador no toca nada y un jugador no crea botín ni pone cosas', () => {
    const e = dejar(e0);
    const coger: CuerpoAccion = { tipo: 'mover-objeto', objetoId: 'p1', destino: { propietario: { tipo: 'personaje', id: aldric.id } } };
    expect(motivo(e, coger, mira)).toBeTruthy();
    expect(motivo(e, coger, ald)).toBeNull();
    expect(motivo(e, { tipo: 'dejar-en-suelo', sitio: sitio(1, 1), objetos: [objetoDeFicha(ficha, 'x', 1)] }, ald)).toBeTruthy();
    expect(motivo(e, { tipo: 'poner-cosa', cosa: 'cofre', cosaId: 'c1', sitio: sitio(1, 1) }, ald)).toBeTruthy();
  });

  it('no se equipa ni se deja en una escena que no existe', () => {
    expect(() => hacer(e0, { tipo: 'mover-objeto', objetoId: suyo.id, destino: { propietario: enSuelo(sitio(1, 1, 'nada')) } }, ald)).toThrow('Esa escena ya no existe');
  });

  it('en combate hay que estar a 5 pies; fuera de combate no se mide', () => {
    const e = enCombate(dejar(dejar(e0), sitio(9, 5), 'lejos'));
    const coger = (id: string): CuerpoAccion => ({ tipo: 'mover-objeto', objetoId: id, destino: { propietario: { tipo: 'personaje', id: aldric.id } } });
    expect(motivo(e, coger('p1'), ald)).toBeNull();
    expect(motivo(e, coger('lejos'), ald)).toBe('Acércate: estás a 20 pies y hay que estar a 5');
    expect(motivo(e, coger('lejos'), dm)).toBeNull();
    expect(motivo({ ...e, encuentro: undefined }, coger('lejos'), ald)).toBeNull();
    expect(motivoAlcance(e, aldric.id, sitio(5, 5, 'secreta'))).toBe('Tu personaje no está en esa escena');
    // Tirarlo lejos, tampoco
    expect(motivo(e, { tipo: 'mover-objeto', objetoId: suyo.id, destino: { propietario: enSuelo(sitio(12, 5)) } }, ald)).toContain('Acércate');
  });

  it('cae a los pies de quien lo suelta', () => {
    expect(sitioDeActor(e0, 'cripta', aldric.id)).toEqual(sitio(5, 5));
    expect(sitioDeActor(e0, 'cripta', otra.id)).toBeNull();
    const grande: Estado = { ...e0, fichas: e0.fichas!.map((f) => (f.id === 'fa' ? { ...f, tam: { ancho: 3, alto: 3 } } : f)) };
    expect(sitioDeActor(grande, 'cripta', aldric.id)).toEqual(sitio(6, 6));
  });
});

describe('lo que no se ha enseñado no llega a los jugadores', () => {
  const lector = { esDm: false, personajes: [aldric.id] };
  const recibe = (e: Estado) => juntar(repartir(e).map((f) => filaPara(f, lector)).filter((f): f is NonNullable<typeof f> => !!f));

  it('lo del suelo de una escena preparada, ni el objeto ni su ficha; al enseñarla, sí', () => {
    const e = dejar(e0, sitio(2, 2, 'secreta'));
    expect(recibe(e).objetos.some((o) => o.id === 'p1')).toBe(false);
    expect(recibe(e).biblioteca!.some((f) => f.id === 'pocion')).toBe(false);
    expect(vistaPara(e, lector).objetos.some((o) => o.id === 'p1')).toBe(false);
    const v = hacer(e, { tipo: 'editar-escena', escenaId: 'secreta', cambios: { visible: true } });
    expect(recibe(v).objetos.some((o) => o.id === 'p1')).toBe(true);
    expect(vistaPara(v, lector).objetos.some((o) => o.id === 'p1')).toBe(true);
  });

  it('un cofre enseñado, si está en una escena preparada, tampoco', () => {
    const e = hacer(e0, { tipo: 'poner-cosa', cosa: 'cofre', cosaId: 'c1', sitio: sitio(2, 2, 'secreta') });
    expect(recibe(e).cofres ?? []).toEqual([]);
    expect(vistaPara(e, lector).cofres).toEqual([]);
    expect(recibe(hacer(e, { tipo: 'poner-cosa', cosa: 'cofre', cosaId: 'c1', sitio: sitio(2, 2) })).cofres).toHaveLength(1);
  });

  it('lo que tapa la niebla no se pinta, y lo escondido solo lo ve el Máster', () => {
    const escondido = hacer(e0, { tipo: 'dejar-en-suelo', sitio: sitio(6, 5), objetos: [{ ...objetoDeFicha(ficha, 'p1', 1), acceso: 'ninguno' }] });
    expect(cosasDeEscena(escondido, 'cripta', { esDm: true }).montones).toHaveLength(1);
    expect(cosasDeEscena(escondido, 'cripta', jugador).montones).toHaveLength(0);
    const e = hacer(dejar(e0), { tipo: 'niebla-entera', escenaId: 'cripta', tapada: true });
    expect(cosasDeEscena(e, 'cripta', jugador).montones).toHaveLength(0);
    expect(cosasDeEscena(e, 'cripta', { esDm: true }).montones).toHaveLength(1);
  });
});

describe('cofres y vendedores', () => {
  const puesto = hacer(e0, { tipo: 'poner-cosa', cosa: 'cofre', cosaId: 'c1', sitio: sitio(9.4, 5) });

  it('el cofre se pone, se mueve y se quita sin perder lo que lleva; editarlo no lo quita del mapa', () => {
    expect(puesto.cofres![0].mapa).toEqual(sitio(9, 5));
    const { id: _i, creada: _c, actualizada: _a, ...datos } = puesto.cofres![0];
    const e = hacer(puesto, { tipo: 'guardar-cofre', cofreId: 'c1', datos: { ...datos, nombre: 'Otro' } });
    expect(e.cofres![0]).toMatchObject({ nombre: 'Otro', mapa: sitio(9, 5) });
    const q = hacer(e, { tipo: 'poner-cosa', cosa: 'cofre', cosaId: 'c1', sitio: null });
    expect('mapa' in q.cofres![0]).toBe(false);
    expect(q.cofres![0].lineas).toHaveLength(1);
  });

  it('en combate se abre al lado', () => {
    const pedir: CuerpoAccion = { tipo: 'pedir-cofre', cofreId: 'c1', personajeId: aldric.id };
    expect(motivo(puesto, pedir, ald)).toBeNull();
    expect(motivo(enCombate(puesto), pedir, ald)).toContain('Acércate');
    expect(motivo(enCombate(hacer(puesto, { tipo: 'poner-cosa', cosa: 'cofre', cosaId: 'c1', sitio: sitio(6, 6) })), pedir, ald)).toBeNull();
  });

  it('una plantilla o una trastienda no van en el mapa; la tienda, sí, y se queda al editarla', () => {
    const p = hacer(e0, { tipo: 'guardar-cofre', cofreId: 'pl', datos: { nombre: 'Molde', tier: 1, plantilla: true } });
    expect(() => hacer(p, { tipo: 'poner-cosa', cosa: 'cofre', cosaId: 'pl', sitio: sitio(1, 1) })).toThrow('plantilla');
    const datos = { nombre: 'La Forja', vendedor: { nombre: 'Brunna' }, articulos: [] };
    let e = hacer(e0, { tipo: 'guardar-tienda', tiendaId: 't1', datos, trastienda: { nombre: 'Atrás', articulos: [] } });
    const tras = e.tiendas!.find((t) => t.de)!;
    expect(() => hacer(e, { tipo: 'poner-cosa', cosa: 'tienda', cosaId: tras.id, sitio: sitio(1, 1) })).toThrow('trastienda');
    e = hacer(e, { tipo: 'poner-cosa', cosa: 'tienda', cosaId: 't1', sitio: sitio(1, 1) });
    expect(cosasDeEscena(e, 'cripta', jugador).tiendas).toHaveLength(0);
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { ...datos, abierta: true } });
    expect(cosasDeEscena(e, 'cripta', jugador).tiendas.map((t) => t.mapa)).toEqual([sitio(1, 1)]);
  });

  it('al borrar la escena, lo del suelo va al alijo y cofres y tiendas siguen; deshacerlo lo devuelve', () => {
    const e = dejar(puesto);
    const a = accion({ tipo: 'borrar-escena', escenaId: 'cripta' }, dm, reloj++);
    const b = aplicarAccion(e, a);
    expect(b.objetos.find((o) => o.id === 'p1')).toMatchObject({ propietario: { tipo: 'alijo' } });
    expect(b.objetos.find((o) => o.id === 'p1')!.acceso).toBeUndefined();
    expect(b.cofres![0].mapa).toBeUndefined();
    const v = restaurar(b, huella(e, b)!);
    expect(v.objetos.find((o) => o.id === 'p1')!.propietario).toEqual(enSuelo(sitio(6, 5)));
    expect(v.cofres![0].mapa).toEqual(sitio(9, 5));
    // De una escena que la party no veía, al alijo escondido
    const s = hacer(dejar(e0, sitio(2, 2, 'secreta')), { tipo: 'borrar-escena', escenaId: 'secreta' });
    expect(s.objetos.find((o) => o.id === 'p1')).toMatchObject({ propietario: { tipo: 'alijo' }, acceso: 'ninguno' });
  });
});

describe('el botín de una criatura', () => {
  it('sale de su ficha con las cantidades tiradas, y una sola vez', () => {
    const l = botinDeInstancia(e0, 'i1', 'b', () => 0.99);
    expect(l.map((o) => [o.nombre, o.cantidad])).toEqual([['Poción turbia', 4], ['Mapa manchado', 1], ['Huesos (varios)', 1]]);
    const e = hacer(e0, { tipo: 'dejar-en-suelo', sitio: sitio(8, 5), objetos: l, instanciaId: 'i1' });
    expect(montonesDe(e, 'cripta')[0].objetos).toHaveLength(3);
    expect(() => hacer(e, { tipo: 'dejar-en-suelo', sitio: sitio(8, 5), objetos: botinDeInstancia(e0, 'i1', 'c'), instanciaId: 'i1' })).toThrow('ya ha soltado su botín');
  });
});
