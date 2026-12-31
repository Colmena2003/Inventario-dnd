import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { cofresDe } from './cofres';
import { sincronizarBiblioteca } from './biblioteca';
import { datosFichaNueva } from './bibliotecaMaster';
import { botinDeInstancia, cosasDeEscena, enSuelo, monedaEscrita, montonesDe, motivoAlcance, objetoDeFicha, objetoMonedas, sitioDeActor, tiendasEnCriaturas } from './cosasMapa';
import { DESHACIBLES, huella, restaurar } from './deshacer';
import { filaPara } from './acceso';
import { migrar } from './objetos';
import { CERO } from './monedas';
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
    expect(cofresDe(puesto)[0].mapa).toEqual(sitio(9, 5));
    const { id: _i, creada: _c, actualizada: _a, ...datos } = cofresDe(puesto)[0];
    const e = hacer(puesto, { tipo: 'guardar-cofre', cofreId: 'c1', datos: { ...datos, nombre: 'Otro' } });
    expect(cofresDe(e)[0]).toMatchObject({ nombre: 'Otro', mapa: sitio(9, 5) });
    const q = hacer(e, { tipo: 'poner-cosa', cosa: 'cofre', cosaId: 'c1', sitio: null });
    expect('mapa' in cofresDe(q)[0]).toBe(false);
    expect(cofresDe(q)[0].lineas).toHaveLength(1);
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
    expect(cofresDe(b)[0].mapa).toBeUndefined();
    const v = restaurar(b, huella(e, b)!);
    expect(v.objetos.find((o) => o.id === 'p1')!.propietario).toEqual(enSuelo(sitio(6, 5)));
    expect(cofresDe(v)[0].mapa).toEqual(sitio(9, 5));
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

describe('monedas en el suelo', () => {
  const con = (po: number, pp = 0) => ({ ...CERO, po, pp });
  const rico: Estado = { ...e0, personajes: e0.personajes.map((p) => (p.id === aldric.id ? { ...p, monedas: con(30, 5) } : p)) };
  const bolsa = { personajeId: aldric.id };
  const soltar = (e: Estado, q = ald, m = con(10, 5)): Estado => hacer(e, { tipo: 'soltar-monedas', bolsa, monedas: m, sitio: sitio(6, 5), objetoId: 'mo' }, q);
  const de = (e: Estado, id: string) => e.personajes.find((p) => p.id === id)!.monedas;

  it('salen de la bolsa, quedan en la casilla y quien las coge las tiene en la suya', () => {
    const e = soltar(rico);
    expect(de(e, aldric.id)).toEqual(con(20));
    expect(montonesDe(e, 'cripta')[0].objetos[0]).toMatchObject({ nombre: '10 PO · 5 PP', monedas: con(10, 5) });
    const c = hacer(e, { tipo: 'coger-monedas', objetoId: 'mo', bolsa: 'tesoro' }, ald);
    expect(montonesDe(c, 'cripta')).toEqual([]);
    expect(c.party.tesoro.po).toBe(rico.party.tesoro.po + 10);
    expect(() => hacer(c, { tipo: 'coger-monedas', objetoId: 'mo', bolsa }, ald)).toThrow('ya no están');
    expect(restaurar(c, huella(e, c)!).objetos.some((o) => o.id === 'mo')).toBe(true);
  });

  it('no se dejan las que no se tienen ni las de otro, y en combate hay que estar al lado', () => {
    expect(() => soltar(rico, ald, con(31))).toThrow('no tiene tantas');
    expect(() => soltar(rico, ald, con(-5))).toThrow('cuántas');
    expect(motivo(rico, { tipo: 'soltar-monedas', bolsa: { personajeId: otra.id }, monedas: con(1), sitio: sitio(5, 5), objetoId: 'x' }, ald)).toBeTruthy();
    const e = enCombate(soltar(rico));
    expect(motivo(e, { tipo: 'coger-monedas', objetoId: 'mo', bolsa }, ald)).toBeNull();
    const lejos = { ...e, fichas: e.fichas!.map((f) => (f.id === 'fa' ? { ...f, x: 12 } : f)) };
    expect(motivo(lejos, { tipo: 'coger-monedas', objetoId: 'mo', bolsa }, ald)).toContain('Acércate');
    expect(motivo(e, { tipo: 'coger-monedas', objetoId: 'mo', bolsa }, mira)).toBeTruthy();
  });

  it('no acaban en el inventario ni en la biblioteca, y dos montones iguales no se juntan en uno', () => {
    const e = soltar(rico);
    expect(() => hacer(e, { tipo: 'mover-objeto', objetoId: 'mo', destino: { propietario: { tipo: 'alijo' } } })).toThrow('bolsa');
    const d = hacer(e, { tipo: 'dejar-en-suelo', sitio: sitio(6, 5), objetos: [objetoMonedas('m2', con(10, 5))] });
    expect(montonesDe(d, 'cripta')[0].objetos.map((o) => o.cantidad)).toEqual([1, 1]);
    expect(sincronizarBiblioteca(d).biblioteca!.some((f) => /PO/.test(f.nombre))).toBe(false);
    // El Máster arrastra el montón a otra casilla
    const m = hacer(d, { tipo: 'mover-objeto', objetoId: 'm2', destino: { propietario: enSuelo(sitio(9, 9)) } });
    expect(montonesDe(m, 'cripta')).toHaveLength(2);
  });

  it('en una moneda que ya no hay en la campaña, se dan en las que hay con el mismo valor', () => {
    const e = hacer(soltar(rico), { tipo: 'monedas-campana', activas: ['po', 'pc'] });
    expect(de(hacer(e, { tipo: 'coger-monedas', objetoId: 'mo', bolsa }, ald), aldric.id)).toEqual({ ...CERO, po: 30, pc: 50 });
  });

  it('al borrar la escena van a la bolsa común; las que nadie había visto se van con ella', () => {
    const b = hacer(soltar(rico), { tipo: 'borrar-escena', escenaId: 'cripta' });
    expect([b.party.tesoro.po, b.objetos.some((o) => o.monedas)]).toEqual([rico.party.tesoro.po + 10, false]);
    const s = hacer(hacer(e0, { tipo: 'dejar-en-suelo', sitio: sitio(1, 1, 'secreta'), objetos: [objetoMonedas('m', con(9))] }), { tipo: 'borrar-escena', escenaId: 'secreta' });
    expect([s.party.tesoro.po, s.objetos.some((o) => o.monedas)]).toEqual([e0.party.tesoro.po, false]);
  });

  it('las del botín de una criatura se reconocen escritas de cualquier forma y salen juntas', () => {
    expect(monedaEscrita('Monedas de plata')).toEqual({ k: 'pp' });
    expect(monedaEscrita('2d6 po')).toEqual({ k: 'po', formula: '2d6' });
    expect(['Anillo de oro', 'Polvo de plata', 'Moneda rara'].map(monedaEscrita)).toEqual([null, null, null]);
    const g = { ...GOBLIN, botin: [{ nombre: 'po', cantidad: '2d6' }, { nombre: '7 monedas de plata' }, { nombre: 'Daga' }] } as Criatura;
    const l = botinDeInstancia({ ...e0, bestiario: [g] }, 'i1', 'b', () => 0);
    expect(l.map((o) => [o.nombre, o.monedas])).toEqual([['Daga', undefined], ['2 PO · 7 PP', con(2, 7)]]);
  });
});

describe('una tienda que lleva una criatura', () => {
  const datos = { nombre: 'La Forja', vendedor: { nombre: 'Brunna' }, articulos: [] };
  const t0 = hacer(hacer(e0, { tipo: 'guardar-tienda', tiendaId: 't1', datos }), { tipo: 'guardar-tienda', tiendaId: 't2', datos: { ...datos, nombre: 'Otra' } });
  const lleva = (e: Estado, cosaId = 't1') => hacer(e, { tipo: 'poner-cosa', cosa: 'tienda', cosaId, sitio: null, instanciaId: 'i1' });

  it('va con su ficha y no en una casilla; los jugadores, solo si está abierta', () => {
    let e = lleva(hacer(t0, { tipo: 'poner-cosa', cosa: 'tienda', cosaId: 't1', sitio: sitio(1, 1) }));
    expect(e.tiendas!.find((t) => t.id === 't1')).toMatchObject({ enCriatura: 'i1' });
    expect(cosasDeEscena(e, 'cripta', { esDm: true }).tiendas).toHaveLength(0);
    expect(tiendasEnCriaturas(e, jugador).size).toBe(0);
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { ...datos, abierta: true } });
    expect(tiendasEnCriaturas(e, jugador).get('i1')?.id).toBe('t1');
    // Y vuelve a una casilla, o se quita
    const c = hacer(e, { tipo: 'poner-cosa', cosa: 'tienda', cosaId: 't1', sitio: sitio(3, 3) });
    expect([tiendasEnCriaturas(c, jugador).size, cosasDeEscena(c, 'cripta', jugador).tiendas.length]).toEqual([0, 1]);
  });

  it('una criatura lleva una sola tienda, y un cofre no lo lleva nadie', () => {
    expect(() => lleva(lleva(t0), 't2')).toThrow('Ya lleva La Forja');
    expect(() => hacer(t0, { tipo: 'poner-cosa', cosa: 'cofre', cosaId: 'c1', sitio: null, instanciaId: 'i1' })).toThrow('cofre');
    expect(motivo(t0, { tipo: 'poner-cosa', cosa: 'tienda', cosaId: 't1', sitio: null, instanciaId: 'i1' }, ald)).toBeTruthy();
  });
});
