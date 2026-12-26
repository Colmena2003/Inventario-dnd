// Escaparate de tiendas, fase 1 (2026-12-12): ciudad y reputación, precios con descuento o recargo, vendedor escrito
// en la tienda, trastienda en su propia fila, fichas a la vista y plantillas del compendio.
import { describe, expect, it } from 'vitest';
import { cargarCompendio } from '../data/compendio';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import type { EntradaCompendio, EntradaObjeto } from './compendio';
import { migrar } from './objetos';
import { datosDeCompendio, entradasPlantilla, PLANTILLAS_TIENDA } from './plantillasTienda';
import { repartir } from './tablas';
import { categoriaTienda, cdDeLlamada, cumpleReputacion, esperaA, idTrastienda, pctTienda, precioJusto, precioSugeridoPo, reputacionEn, requisitoCompleto, tiendasDeLista, trastiendaDe, truequeVacio, vendedorDe } from './tiendas';
import type { DatosFicha, Estado } from './tipos';

let reloj = 1000;
const e0: Estado = migrar(estadoInicial());
const [aldric] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const ald: Quien = { rol: { tipo: 'jugador', personajeId: aldric.id }, actor: 'Aldric' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));
const espada: DatosFicha = { nombre: 'Espada larga', icono: 'sword', categoria: 'Armas', tipo: 'arma', tipoArma: 'marcial', rareza: 'común', pesoKg: 1.4, valorPo: 15 } as DatosFicha;
const forja = (e = e0, abierta = true) => hacer(e, {
  tipo: 'guardar-tienda', tiendaId: 't1',
  datos: { nombre: 'La Forja de Brunilda', ciudad: ' Puerto  Ámbar ', diseno: 'mercado', frase: '«Pasa, pasa»', vendedor: { nombre: 'Brunilda', oficio: 'herrera' }, abierta, articulos: [{ id: 'a1', datos: espada, precioPo: 15, quedan: 3 }] },
});

let compendio: EntradaObjeto[] = [];
const cargar = async () => {
  if (!compendio.length) compendio = (await cargarCompendio()).filter((x: EntradaCompendio): x is EntradaObjeto => x.categoria === 'objeto');
  return compendio;
};

describe('Escaparate de tiendas: datos (fase 1)', () => {
  it('la tienda guarda la imagen de fondo que pone el Máster', () => {
    const e = hacer(e0, { tipo: 'guardar-tienda', tiendaId: 'fondo', datos: { nombre: 'Fondo', vendedor: { nombre: 'Brunilda' }, fondoUrl: ' https://x/fondo.webp ', articulos: [] } });
    expect(e.tiendas!.find((t) => t.id === 'fondo')!.fondoUrl).toBe('https://x/fondo.webp');
    const sin = hacer(e, { tipo: 'guardar-tienda', tiendaId: 'fondo', datos: { nombre: 'Fondo', vendedor: { nombre: 'Brunilda' }, articulos: [] } });
    expect(sin.tiendas!.find((t) => t.id === 'fondo')!.fondoUrl).toBeUndefined();
  });

  it('la tienda guarda ciudad, diseño, frase y vendedor escrito; sin vendedor no se guarda', () => {
    const e = forja();
    const t = e.tiendas![0];
    expect(t).toMatchObject({ ciudad: 'Puerto  Ámbar', diseno: 'mercado', frase: '«Pasa, pasa»', vendedor: { nombre: 'Brunilda', oficio: 'herrera' } });
    expect(vendedorDe(e, t)?.nombre).toBe('Brunilda');
    expect(() => hacer(e0, { tipo: 'guardar-tienda', tiendaId: 't2', datos: { nombre: 'Sin nadie', articulos: [] } })).toThrow(/quién atiende/);
    // El diseño por defecto no se guarda
    const e2 = hacer(e0, { tipo: 'guardar-tienda', tiendaId: 't3', datos: { nombre: 'X', diseno: 'taller', vendedor: { nombre: 'Y' }, articulos: [] } });
    expect(e2.tiendas![0].diseno).toBeUndefined();
  });

  it('reputación por ciudad: la comparten sus tiendas, cambia el precio y la regla de mesa se puede cambiar', () => {
    let e = forja();
    const t = e.tiendas![0];
    expect(reputacionEn(e, t.ciudad)).toBe('neutral');
    expect(pctTienda(e, t)).toBe(0);
    expect(motivoAccion(e, { tipo: 'reputacion-tiendas', ciudad: 'Puerto Ámbar', nivel: 'amistosa', quien: ald })).toMatch(/Máster/);
    e = hacer(e, { tipo: 'reputacion-tiendas', ciudad: 'puerto ámbar', nivel: 'amistosa' });
    expect(reputacionEn(e, 'Puerto Ámbar')).toBe('amistosa');
    expect(pctTienda(e, t)).toBe(-10);
    // 15 po con −10 %: 13 po 5 pp
    expect(precioJusto(t, e.objetos, [{ articuloId: 'a1', cantidad: 1 }], [], pctTienda(e, t))).toBe(1350);
    e = hacer(e, { tipo: 'reputacion-tiendas', pct: { amistosa: -15, hostil: 50 } });
    expect(pctTienda(e, t)).toBe(-15);
    e = hacer(e, { tipo: 'reputacion-tiendas', ciudad: 'Puerto Ámbar', nivel: 'hostil' });
    expect(pctTienda(e, t)).toBe(50);
    // Volver a neutral la quita de la lista
    e = hacer(e, { tipo: 'reputacion-tiendas', ciudad: 'Puerto Ámbar', nivel: 'neutral' });
    expect(e.party.reglas?.tiendas?.ciudades).toBeUndefined();
    expect(() => hacer(e, { tipo: 'reputacion-tiendas', pct: { amistosa: Number.NaN } })).toThrow();
  });

  it('el trato propuesto guarda el precio justo con la reputación', () => {
    let e = hacer(forja(), { tipo: 'reputacion-tiendas', ciudad: 'Puerto Ámbar', nivel: 'venerada' });
    e = hacer(e, { tipo: 'proponer-trato', tratoId: 'x1', tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 2 }], vende: [], ofertaPc: 2400 }, ald);
    expect(e.tratos![0].justoPc).toBe(2400); // 2 × 15 po − 20 %
  });

  it('la trastienda va en su propia fila: no sale en la lista y el jugador no la recibe hasta que se abre', () => {
    let e = forja();
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: idTrastienda('t1'), datos: { nombre: 'Trastienda', de: 't1', articulos: [{ id: 'r1', datos: { ...espada, nombre: 'Espada del ahogado', rareza: 'muy raro' }, precioPo: 4000 }] } });
    expect(tiendasDeLista(e.tiendas!).map((t) => t.id)).toEqual(['t1']);
    expect(trastiendaDe(e.tiendas!, { id: 't1' })?.articulos[0].datos.nombre).toBe('Espada del ahogado');
    const lector = { esDm: false, personajes: [aldric.id] };
    const ve = () => filasPara(repartir(e), lector).filter((f) => f.t === 'tiendas').map((f) => f.id);
    expect(ve()).toEqual(['t1']);
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: idTrastienda('t1'), datos: { ...trastiendaDe(e.tiendas!, { id: 't1' })!, abierta: true } });
    expect(ve().sort()).toEqual(['t1', idTrastienda('t1')].sort());
    // Una trastienda de nada no vale; al quitar la tienda se va su trastienda
    expect(() => hacer(e, { tipo: 'guardar-tienda', tiendaId: 'z', datos: { nombre: 'Z', de: 'no-existe', articulos: [] } })).toThrow(/trastienda/);
    e = hacer(e, { tipo: 'borrar-tienda', tiendaId: 't1' });
    expect(e.tiendas ?? []).toEqual([]);
  });

  it('la ficha creada desde la tienda puede nacer a la vista', () => {
    const e = hacer(e0, { tipo: 'bib-crear', fichas: [{ id: 'f1', datos: espada, aLaVista: true }, { id: 'f2', datos: { ...espada, nombre: 'Secreta' } }] });
    expect(e.biblioteca!.find((f) => f.id === 'f1')!.soloDm).toBeUndefined();
    expect(e.biblioteca!.find((f) => f.id === 'f2')!.soloDm).toBe(true);
  });

  it('cada objeto va a su zona y tiene un precio sugerido aunque el compendio no lo traiga', () => {
    expect(categoriaTienda(espada)).toBe('marciales');
    expect(categoriaTienda({ tipo: 'arma', tipoArma: 'sencilla' })).toBe('sencillas');
    expect(categoriaTienda({ tipo: 'escudo' })).toBe('armaduras');
    expect(categoriaTienda({ categoria: 'Armaduras' })).toBe('armaduras');
    expect(categoriaTienda({ tipo: 'pocion' })).toBe('pociones');
    expect(categoriaTienda({ tipo: 'varios' })).toBe('equipo');
    expect(precioSugeridoPo({ valorPo: 15 })).toBe(15);
    expect(precioSugeridoPo({ valorPo: 0, rareza: 'poco común', tipo: 'pocion' })).toBe(150);
  });

  it('las 14 plantillas se llenan con objetos del compendio en las dos ediciones', async () => {
    const c = await cargar();
    expect(PLANTILLAS_TIENDA).toHaveLength(14);
    for (const p of PLANTILLAS_TIENDA) {
      for (const ed of ['2014', '2024'] as const) {
        const l = entradasPlantilla(p, c, ed);
        // Todas las líneas se encuentran (en su edición o en la otra)
        expect(l.length, `${p.nombre} ${ed}`).toBe(p.lineas.length);
        expect(l.filter((x) => x.entrada.version === ed).length, `${p.nombre} ${ed}`).toBeGreaterThanOrEqual(p.lineas.length - 4);
      }
    }
    const larga = c.find((x) => x.nombre === 'Longsword' && x.version === '2024')!;
    const d = datosDeCompendio(larga);
    expect(d.edicion).toBe('2024');
    expect(categoriaTienda(d)).toBe('marciales');
  });
});

describe('Escaparate de tiendas: guardar de una vez', () => {
  it('la tienda, su trastienda y la reputación se guardan en un solo paso (y se quitan con null)', () => {
    let e = hacer(e0, {
      tipo: 'guardar-tienda', tiendaId: 't9', reputacion: 'amistosa', pct: { amistosa: -12 },
      datos: { nombre: 'Forja', ciudad: 'Villarroble', vendedor: { nombre: 'Brunilda' }, articulos: [{ id: 'a1', datos: espada, precioPo: 15 }] },
      trastienda: { nombre: 'Forja · trastienda', articulos: [{ id: 'r1', datos: espada, precioPo: 100 }] },
    });
    expect(e.tiendas!.map((t) => t.id)).toEqual(['t9', idTrastienda('t9')]);
    expect(trastiendaDe(e.tiendas!, { id: 't9' })!.de).toBe('t9');
    expect(reputacionEn(e, 'villarroble')).toBe('amistosa');
    expect(pctTienda(e, e.tiendas![0])).toBe(-12);
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't9', datos: { ...e.tiendas![0] }, trastienda: null });
    expect(e.tiendas!.map((t) => t.id)).toEqual(['t9']);
  });
});

describe('Escaparate de tiendas: comprar al precio marcado (fase 2)', () => {
  it('el jugador compra en el acto: paga con la reputación aplicada, recibe el objeto y bajan las existencias', () => {
    let e = hacer(forja(), { tipo: 'reputacion-tiendas', ciudad: 'Puerto Ámbar', nivel: 'amistosa' });
    e = { ...e, personajes: e.personajes.map((p) => (p.id === aldric.id ? { ...p, monedas: { ppt: 0, po: 100, pe: 0, pp: 0, pc: 0 } } : p)) };
    const antes = e.objetos.length;
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'c1', respuesta: 'comprar', comprar: { tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 2 }] } }, ald);
    const pj = e.personajes.find((p) => p.id === aldric.id)!;
    // 2 × 15 po − 10 % = 27 po
    expect(pj.monedas.po * 100 + pj.monedas.pp * 10 + pj.monedas.pc).toBe(10000 - 2700);
    expect(e.objetos.length).toBe(antes + 1);
    expect(e.objetos.at(-1)).toMatchObject({ nombre: 'Espada larga', cantidad: 2, propietario: { tipo: 'personaje', id: aldric.id } });
    expect(e.tiendas![0].articulos[0].quedan).toBe(1);
    expect(e.tratos![0]).toMatchObject({ estado: 'cerrado', alPrecio: true, precioPc: 2700 });
    // No quedan tantos; sin dinero; en tienda cerrada; por otro personaje
    expect(() => hacer(e, { tipo: 'responder-trato', tratoId: 'c2', respuesta: 'comprar', comprar: { tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 2 }] } }, ald)).toThrow(/No quedan/);
    const cerrada = forja(e0, false);
    expect(motivoAccion(cerrada, { tipo: 'responder-trato', tratoId: 'c3', respuesta: 'comprar', comprar: { tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }] }, quien: ald })).toMatch(/cerrada/);
    expect(motivoAccion(e, { tipo: 'responder-trato', tratoId: 'c4', respuesta: 'comprar', comprar: { tiendaId: 't1', personajeId: 'otro', pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }] }, quien: ald })).toMatch(/tu personaje/);
    const pobre = { ...forja(), personajes: e0.personajes.map((p) => (p.id === aldric.id ? { ...p, monedas: { ppt: 0, po: 1, pe: 0, pp: 0, pc: 0 } } : p)) };
    expect(() => hacer(pobre, { tipo: 'responder-trato', tratoId: 'c5', respuesta: 'comprar', comprar: { tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'a1', cantidad: 1 }] } }, ald)).toThrow(/dinero/);
  });
});

describe('Escaparate de tiendas: la puerta de la trastienda (fase 3)', () => {
  const conTras = () => hacer(e0, {
    tipo: 'guardar-tienda', tiendaId: 't1', datos: { nombre: 'Forja', ciudad: 'Puerto Ámbar', abierta: true, vendedor: { nombre: 'Brunilda' }, requisito: { tipo: 'tirada', habilidad: 'persuasion', cd: 15 }, articulos: [{ id: 'a1', datos: espada, precioPo: 15 }] },
    trastienda: { nombre: 'Trastienda', articulos: [{ id: 'r1', datos: { ...espada, nombre: 'Espada del ahogado' }, precioPo: 100 }] },
  });
  const lector = { esDm: false, personajes: [aldric.id] };
  const recibe = (e: Estado) => filasPara(repartir(e), lector).filter((f) => f.t === 'tiendas').map((f) => f.id);

  it('el jugador llama, el Máster pide la tirada, el jugador tira y el Máster abre: la trastienda llega a la party', () => {
    let e = conTras();
    expect(e.tiendas![0].conTrastienda).toBe(true);
    e = hacer(e, { tipo: 'pedir-trastienda', tratoId: 'p1', tiendaId: 't1', personajeId: aldric.id }, ald);
    expect(e.tratos![0]).toMatchObject({ puerta: { paso: 'pide' }, estado: 'propuesto' });
    expect(() => hacer(e, { tipo: 'pedir-trastienda', tratoId: 'p2', tiendaId: 't1', personajeId: aldric.id }, ald)).toThrow(/espera/);
    expect(motivoAccion(e, { tipo: 'responder-trastienda', tratoId: 'p1', respuesta: 'abrir', quien: ald })).toMatch(/Máster/);
    e = hacer(e, { tipo: 'responder-trastienda', tratoId: 'p1', respuesta: 'tirada' });
    expect(e.tratos![0].puerta).toEqual({ paso: 'tirada', habilidad: 'persuasion' });
    expect(cdDeLlamada(e.tiendas!, e.tiendas![0], e.tratos![0])).toBe(15);
    e = hacer(e, { tipo: 'tirar-trastienda', tratoId: 'p1', total: 17 }, ald);
    expect(e.tratos![0].puerta).toMatchObject({ paso: 'tirado', total: 17 });
    expect(recibe(e)).toEqual(['t1']);
    e = hacer(e, { tipo: 'responder-trastienda', tratoId: 'p1', respuesta: 'abrir' });
    expect(e.tratos![0].estado).toBe('cerrado');
    expect(recibe(e).sort()).toEqual(['t1', idTrastienda('t1')].sort());
    // Dentro se compra como en los estantes
    e = { ...e, personajes: e.personajes.map((p) => (p.id === aldric.id ? { ...p, monedas: { ppt: 0, po: 200, pe: 0, pp: 0, pc: 0 } } : p)) };
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'c1', respuesta: 'comprar', comprar: { tiendaId: idTrastienda('t1'), personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: 'r1', cantidad: 1 }] } }, ald);
    expect(e.objetos.at(-1)?.nombre).toBe('Espada del ahogado');
    // Y el Máster la vuelve a cerrar
    e = hacer(e, { tipo: 'abrir-trastienda', tiendaId: 't1', abierta: false });
    expect(recibe(e)).toEqual(['t1']);
  });

  it('el Máster se niega: queda apuntado y se puede volver a llamar; la llamada no sale como trato', () => {
    let e = hacer(conTras(), { tipo: 'pedir-trastienda', tratoId: 'p1', tiendaId: 't1', personajeId: aldric.id }, ald);
    expect(esperaA(e.tratos![0])).toBeNull();
    e = hacer(e, { tipo: 'responder-trastienda', tratoId: 'p1', respuesta: 'negar' });
    expect(e.tratos![0].estado).toBe('rechazado');
    expect(JSON.stringify(e.registro?.at(-1))).toMatch(/no deja pasar/);
    expect(motivoAccion(e, { tipo: 'pedir-trastienda', tratoId: 'p2', tiendaId: 't1', personajeId: aldric.id, quien: ald })).toBeNull();
    expect(motivoAccion(e, { tipo: 'tirar-trastienda', tratoId: 'p1', total: 20, quien: ald })).toMatch(/pedido/);
  });

  it('la CD no llega al jugador: va en la trastienda, y se queda al abrir y cerrar la tienda o al pedir la tirada', () => {
    const conCd = (cd: number) => hacer(e0, {
      tipo: 'guardar-tienda', tiendaId: 't1', datos: { nombre: 'Forja', abierta: true, vendedor: { nombre: 'Brunilda' }, requisito: { tipo: 'tirada', habilidad: 'engano', cd }, articulos: [] },
      trastienda: { nombre: 'Trastienda', articulos: [{ id: 'r1', datos: espada, precioPo: 100 }] },
    });
    let e = conCd(23);
    const t = () => e.tiendas!.find((x) => x.id === 't1')!;
    expect(t().requisito).toEqual({ tipo: 'tirada', habilidad: 'engano' });
    expect(requisitoCompleto(e.tiendas!, t())).toEqual({ tipo: 'tirada', habilidad: 'engano', cd: 23 });
    const alJugador = () => JSON.stringify(filasPara(repartir(e), lector));
    expect(alJugador()).not.toMatch(/"cd"/);
    // El escaparate reenvía la tienda tal cual (sin la CD) para abrirla o cerrarla: la CD se queda
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { ...t(), abierta: false } });
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { ...t(), abierta: true } });
    expect(requisitoCompleto(e.tiendas!, t())).toEqual({ tipo: 'tirada', habilidad: 'engano', cd: 23 });
    // La llamada: la tirada pedida no lleva la CD; el Máster la saca del requisito
    e = hacer(e, { tipo: 'pedir-trastienda', tratoId: 'p1', tiendaId: 't1', personajeId: aldric.id }, ald);
    e = hacer(e, { tipo: 'responder-trastienda', tratoId: 'p1', respuesta: 'tirada' });
    expect(e.tratos![0].puerta).toEqual({ paso: 'tirada', habilidad: 'engano' });
    expect(cdDeLlamada(e.tiendas!, t(), e.tratos![0])).toBe(23);
    expect(alJugador()).not.toMatch(/"cd"/);
    // Una tienda de antes (la CD en la tienda): al guardarla, la CD pasa a la trastienda
    const vieja = { ...e, tiendas: e.tiendas!.map((x) => (x.id === 't1' ? { ...x, requisito: { tipo: 'tirada' as const, habilidad: 'engano', cd: 12 } } : (({ requisito: _r, ...y }) => y)(x))) };
    expect(requisitoCompleto(vieja.tiendas, vieja.tiendas.find((x) => x.id === 't1')!)).toMatchObject({ cd: 12 });
    e = hacer(vieja, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { ...vieja.tiendas.find((x) => x.id === 't1')! } });
    expect(t().requisito).toEqual({ tipo: 'tirada', habilidad: 'engano' });
    expect(requisitoCompleto(e.tiendas!, t())).toMatchObject({ cd: 12 });
    // Sin requisito, ninguna de las dos lo lleva
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { nombre: 'Forja', abierta: true, vendedor: { nombre: 'Brunilda' }, articulos: [] }, trastienda: { nombre: 'Trastienda', articulos: [] } });
    expect(e.tiendas!.some((x) => x.requisito)).toBe(false);
  });

  it('el requisito de reputación se cumple desde ese nivel', () => {
    const t = { ciudad: 'Puerto Ámbar', requisito: { tipo: 'reputacion' as const, nivel: 'amistosa' as const } };
    expect(cumpleReputacion(e0, t)).toBe(false);
    expect(cumpleReputacion(hacer(e0, { tipo: 'reputacion-tiendas', ciudad: 'Puerto Ámbar', nivel: 'venerada' }), t)).toBe(true);
    expect(cumpleReputacion(e0, { requisito: { tipo: 'tirada', habilidad: 'persuasion', cd: 10 } })).toBeNull();
  });
});

describe('Escaparate de tiendas: trueque (fase 4)', () => {
  const rica = (e: Estado) => ({ ...e, personajes: e.personajes.map((p) => (p.id === aldric.id ? { ...p, monedas: { ppt: 0, po: 50, pe: 0, pp: 0, pc: 0 } } : p)) });
  const suyo = (e: Estado) => e.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === aldric.id && !o.dentroDe && !o.contenedor && o.cantidad === 1)!;

  it('los dos ofrecen; un cambio quita las aceptaciones; al aceptar los dos todo cambia de manos a la vez', () => {
    let e = rica(forja());
    const mio = suyo(e);
    e = hacer(e, { tipo: 'abrir-trueque', tratoId: 'q1', tiendaId: 't1', personajeId: aldric.id }, ald);
    expect(motivoAccion(e, { tipo: 'abrir-trueque', tratoId: 'q2', tiendaId: 't1', personajeId: aldric.id, quien: ald })).toMatch(/Ya tienes/);
    // Con las dos ofertas vacías no hay trato que aceptar
    expect(truequeVacio(e.tratos!.find((x) => x.id === 'q1')!)).toBe(true);
    // El jugador pide la espada y ofrece un objeto suyo y 5 po; el Máster pone 2 po
    e = hacer(e, { tipo: 'cambiar-trueque', tratoId: 'q1', compra: [{ articuloId: 'a1', cantidad: 1 }], vende: [{ objetoId: mio.id, cantidad: 1 }], pcJug: 500 }, ald);
    expect(motivoAccion(e, { tipo: 'cambiar-trueque', tratoId: 'q1', pcDm: 900, quien: ald })).toMatch(/Máster/);
    expect(motivoAccion(e, { tipo: 'cambiar-trueque', tratoId: 'q1', vende: [], quien: dm })).toMatch(/jugador/);
    e = hacer(e, { tipo: 'cambiar-trueque', tratoId: 'q1', pcDm: 200 });
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'q1', respuesta: 'aceptar' }, ald);
    expect(e.tratos![0].trueque).toMatchObject({ aceptaJug: true });
    // El Máster cambia su oferta: se anulan las aceptaciones
    e = hacer(e, { tipo: 'cambiar-trueque', tratoId: 'q1', pcDm: 100 });
    expect(e.tratos![0].trueque?.aceptaJug).toBeUndefined();
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'q1', respuesta: 'aceptar' });
    expect(e.tratos![0].estado).toBe('propuesto');
    const antes = e.personajes.find((p) => p.id === aldric.id)!.monedas;
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'q1', respuesta: 'aceptar' }, ald);
    expect(e.tratos![0].estado).toBe('cerrado');
    const despues = e.personajes.find((p) => p.id === aldric.id)!.monedas;
    const pc = (m: typeof antes) => m.po * 100 + m.pp * 10 + m.pc;
    expect(pc(antes) - pc(despues)).toBe(400); // paga 5 po y recibe 1 po
    expect(e.objetos.some((o) => o.id === mio.id)).toBe(false);
    expect(e.objetos.at(-1)).toMatchObject({ nombre: 'Espada larga', propietario: { tipo: 'personaje', id: aldric.id } });
    expect(e.tiendas![0].articulos[0].quedan).toBe(2);
  });

  it('lo vendido pasa a los estantes: se puede volver a comprar, se junta con lo igual y lo sin identificar no sale', () => {
    let e = { ...forja(), personajes: e0.personajes.map((p) => (p.id === aldric.id ? { ...p, monedas: { ppt: 0, po: 100000, pe: 0, pp: 0, pc: 0 } } : p)) };
    const mio = suyo(e);
    const vender = (e1: Estado, id: string, objetoId: string, n = 1) => {
      let r = hacer(e1, { tipo: 'abrir-trueque', tratoId: id, tiendaId: 't1', personajeId: aldric.id }, ald);
      r = hacer(r, { tipo: 'cambiar-trueque', tratoId: id, vende: [{ objetoId, cantidad: n }] }, ald);
      r = hacer(r, { tipo: 'responder-trato', tratoId: id, respuesta: 'aceptar' });
      return hacer(r, { tipo: 'responder-trato', tratoId: id, respuesta: 'aceptar' }, ald);
    };
    e = vender(e, 'q1', mio.id);
    const art = e.tiendas![0].articulos.find((a) => a.datos.nombre === mio.nombre)!;
    expect(art).toMatchObject({ id: 'q1-v0', quedan: 1, precioPo: precioSugeridoPo(art.datos) });
    expect(art.datos).not.toHaveProperty('propietario');
    // El jugador lo vuelve a comprar
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'c1', respuesta: 'comprar', comprar: { tiendaId: 't1', personajeId: aldric.id, pagaCon: 'personaje', compra: [{ articuloId: art.id, cantidad: 1 }] } }, ald);
    const otra = e.objetos.at(-1)!;
    expect(otra).toMatchObject({ nombre: mio.nombre, propietario: { tipo: 'personaje', id: aldric.id } });
    expect(e.tiendas![0].articulos.find((a) => a.id === art.id)!.quedan).toBe(0);
    // Venderlo otra vez lo junta con el que ya había (no sale otro artículo)
    e = vender(e, 'q2', otra.id);
    expect(e.tiendas![0].articulos.filter((a) => a.datos.nombre === mio.nombre).map((a) => a.quedan)).toEqual([1]);
    // Lo que la party no sabe qué es no se pone a la vista
    const secreto = { ...suyo(e), acceso: 'limitado' as const };
    e = { ...e, objetos: e.objetos.map((o) => (o.id === secreto.id ? secreto : o)) };
    const n = e.tiendas![0].articulos.length;
    e = vender(e, 'q3', secreto.id);
    expect(e.objetos.some((o) => o.id === secreto.id)).toBe(false);
    expect(e.tiendas![0].articulos.length).toBe(n);
  });

  it('el trueque no sale como trato de regateo y se puede cancelar', () => {
    let e = hacer(forja(), { tipo: 'abrir-trueque', tratoId: 'q1', tiendaId: 't1', personajeId: aldric.id }, ald);
    expect(esperaA(e.tratos![0])).toBeNull();
    expect(motivoAccion(e, { tipo: 'responder-trato', tratoId: 'q1', respuesta: 'contraofertar', precioPc: 5, quien: dm })).toMatch(/acepta o se cancela/);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'q1', respuesta: 'cancelar' }, ald);
    expect(e.tratos![0].estado).toBe('cancelado');
    expect(() => hacer(e, { tipo: 'cambiar-trueque', tratoId: 'q1', pcJug: 1 }, ald)).toThrow(/terminó/);
  });
});

describe('Escaparate de tiendas: ayuda de los compañeros (fase 5)', () => {
  const [, bryn] = e0.personajes;
  const bry: Quien = { rol: { tipo: 'jugador', personajeId: bryn.id }, actor: 'Bryn' };
  const pc = (e: Estado, id: string) => { const m = e.personajes.find((p) => p.id === id)!.monedas; return m.po * 100 + m.pp * 10 + m.pc; };
  const de = (e: Estado, id: string) => e.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === id && !o.dentroDe && !o.contenedor && o.cantidad === 1);
  const sinc = (e: Estado) => hacer(e, { tipo: 'sincronizar-trueques' });
  const abierto = () => sinc(hacer({ ...forja(), personajes: forja().personajes.map((p) => (p.id === aldric.id ? { ...p, monedas: { ppt: 0, po: 50, pe: 0, pp: 0, pc: 0 } } : p)) }, { tipo: 'abrir-trueque', tratoId: 'q1', tiendaId: 't1', personajeId: aldric.id }, ald));

  it('la app del Máster apunta en la tienda quién trata (lo ven los compañeros) y lo quita al terminar', () => {
    let e = abierto();
    expect(e.tiendas![0].truecan).toEqual([{ truequeId: 'q1', personajeId: aldric.id }]);
    expect(motivoAccion(e, { tipo: 'sincronizar-trueques', quien: bry })).toMatch(/Máster/);
    // La fila de la tienda llega a la party; el trueque, solo a quien trata
    const filas = filasPara(repartir(e), { esDm: false, personajes: [bryn.id] });
    expect(filas.some((f) => f.t === 'tiendas' && f.id === 't1')).toBe(true);
    expect(filas.some((f) => f.t === 'tratos' && f.id === 'q1')).toBe(false);
    e = sinc(hacer(e, { tipo: 'responder-trato', tratoId: 'q1', respuesta: 'cancelar' }, ald));
    expect(e.tiendas![0].truecan).toBeUndefined();
  });

  it('un compañero pasa objetos en su fila; el trueque los copia con su dueño y quita las aceptaciones; se retiran', () => {
    let e = abierto();
    const [daga, yelmo] = de(e, bryn.id);
    expect(motivoAccion(e, { tipo: 'ayudar-trueque', tiendaId: 't1', truequeId: 'q1', personajeId: aldric.id, lineas: [], quien: ald })).toMatch(/propio trueque/);
    expect(motivoAccion(e, { tipo: 'ayudar-trueque', tiendaId: 't1', truequeId: 'q1', personajeId: aldric.id, lineas: [], quien: bry })).toMatch(/tu personaje/);
    expect(() => hacer(e, { tipo: 'ayudar-trueque', tiendaId: 't1', truequeId: 'q1', personajeId: bryn.id, lineas: [{ objetoId: de(e, aldric.id)[0].id, cantidad: 1, modo: 'trato' }] }, bry)).toThrow(/lo que llevas/);
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'q1', respuesta: 'aceptar' }, ald);
    e = hacer(e, { tipo: 'ayudar-trueque', tiendaId: 't1', truequeId: 'q1', personajeId: bryn.id, lineas: [{ objetoId: daga.id, cantidad: 1, modo: 'trato' }, { objetoId: yelmo.id, cantidad: 1, modo: 'vende' }] }, bry);
    const fila = e.tratos!.find((x) => x.ayuda)!;
    expect(fila).toMatchObject({ personajeId: bryn.id, estado: 'propuesto' });
    expect(filasPara(repartir(e), { esDm: false, personajes: [bryn.id] }).some((f) => f.t === 'tratos' && f.id === fila.id)).toBe(true);
    expect(esperaA(fila)).toBeNull();
    e = sinc(e);
    const q = e.tratos!.find((x) => x.id === 'q1')!;
    expect(q.trueque?.ayudas).toEqual([
      { objetoId: daga.id, cantidad: 1, modo: 'trato', personajeId: bryn.id, nombre: daga.nombre },
      { objetoId: yelmo.id, cantidad: 1, modo: 'vende', personajeId: bryn.id, nombre: yelmo.nombre },
    ]);
    expect(q.trueque?.aceptaJug).toBeUndefined();
    // Retirar: la copia sigue a la fila
    e = sinc(hacer(e, { tipo: 'ayudar-trueque', tiendaId: 't1', truequeId: 'q1', personajeId: bryn.id, lineas: [] }, bry));
    expect(e.tratos!.find((x) => x.id === 'q1')!.trueque?.ayudas).toBeUndefined();
    expect(de(e, bryn.id).map((o) => o.id)).toContain(daga.id);
  });

  it('al aceptar los dos cierra el Máster: lo cedido va a la tienda y lo vendido se le paga a su dueño', () => {
    let e = abierto();
    const [daga, yelmo] = de(e, bryn.id);
    e = hacer(e, { tipo: 'cambiar-trueque', tratoId: 'q1', compra: [{ articuloId: 'a1', cantidad: 1 }], pcJug: 500 }, ald);
    e = sinc(hacer(e, { tipo: 'ayudar-trueque', tiendaId: 't1', truequeId: 'q1', personajeId: bryn.id, lineas: [{ objetoId: daga.id, cantidad: 1, modo: 'trato' }, { objetoId: yelmo.id, cantidad: 1, modo: 'vende' }] }, bry));
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'q1', respuesta: 'aceptar' });
    const [a0, b0] = [pc(e, aldric.id), pc(e, bryn.id)];
    // El jugador acepta el último: con ayudas no cierra él (no puede mover lo de su compañero), espera a la app del Máster
    e = hacer(e, { tipo: 'responder-trato', tratoId: 'q1', respuesta: 'aceptar' }, ald);
    expect(e.tratos!.find((x) => x.id === 'q1')!.estado).toBe('propuesto');
    e = sinc(e);
    expect(e.tratos!.find((x) => x.id === 'q1')!.estado).toBe('cerrado');
    expect(e.tratos!.find((x) => x.ayuda)!.estado).toBe('cerrado');
    expect(pc(e, aldric.id)).toBe(a0 - 500);
    const venta = Math.floor(((yelmo.valorPo ?? 0) * 100) / 2);
    expect(pc(e, bryn.id) - b0).toBe(venta);
    expect(e.objetos.some((o) => o.id === daga.id || o.id === yelmo.id)).toBe(false);
    // Lo cedido y lo vendido por el compañero quedan en los estantes
    expect(e.tiendas![0].articulos.map((a) => a.datos.nombre)).toEqual(expect.arrayContaining([daga.nombre, yelmo.nombre]));
    expect(e.tiendas![0].truecan).toBeUndefined();
    expect((e.registro?.at(-1) as { texto?: string } | undefined)?.texto).toMatch(/; \S+ puso .* y vendió .* por /);
  });

  it('si el trueque se cancela, el compañero no pierde nada y su ayuda queda cancelada', () => {
    let e = abierto();
    const [daga] = de(e, bryn.id);
    e = sinc(hacer(e, { tipo: 'ayudar-trueque', tiendaId: 't1', truequeId: 'q1', personajeId: bryn.id, lineas: [{ objetoId: daga.id, cantidad: 1, modo: 'trato' }] }, bry));
    e = sinc(hacer(e, { tipo: 'responder-trato', tratoId: 'q1', respuesta: 'cancelar' }, ald));
    expect(e.tratos!.find((x) => x.ayuda)!.estado).toBe('cancelado');
    expect(e.objetos.some((o) => o.id === daga.id)).toBe(true);
    expect(motivoAccion(e, { tipo: 'ayudar-trueque', tiendaId: 't1', truequeId: 'q1', personajeId: bryn.id, lineas: [], quien: bry })).toMatch(/terminó/);
  });
});

describe('Escaparate de tiendas: datos para el tablero de investigación (fase 6)', () => {
  it('tiendas, vendedores y objetos: solo lo que se tiene a la vista; la trastienda cerrada no sale', async () => {
    const { fichaTiendaTablero, traiblesTienda, enlaceArticulo, enlaceVendedor } = await import('./tiendasTablero');
    let e = forja();
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { ...e.tiendas![0] }, trastienda: { nombre: 'Trastienda', articulos: [{ id: 's1', datos: { ...espada, nombre: 'Espada del ahogado' }, precioPo: 4000, fichaId: 'f-x' }] } });
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't2', datos: { nombre: 'Cerrada', vendedor: { nombre: 'Nadie' }, articulos: [] } });
    expect(fichaTiendaTablero(e, 'tienda', 't1', false)).toMatchObject({ nombre: 'La Forja de Brunilda', sub: 'Puerto  Ámbar · Puesto de mercado' });
    expect(fichaTiendaTablero(e, 'vendedor', 't1', false)).toMatchObject({ nombre: 'Brunilda', sub: 'herrera · La Forja de Brunilda' });
    expect(fichaTiendaTablero(e, 'tienda', 't2', false)).toMatchObject({ fuera: true });
    expect(fichaTiendaTablero(e, 'tienda', 'nada', true)).toBeNull();
    const tras = e.tiendas!.find((t) => t.de === 't1')!;
    expect(fichaTiendaTablero(e, 'articulo', `${tras.id}:s1`, false)).toMatchObject({ fuera: true });
    expect(fichaTiendaTablero(e, 'articulo', `${tras.id}:s1`, true)).toMatchObject({ nombre: 'Espada del ahogado', sub: 'Trastienda de La Forja de Brunilda' });
    expect(traiblesTienda(e, 'tienda', false).map((x) => x.id)).toEqual(['t1']);
    expect(traiblesTienda(e, 'tienda', true).map((x) => x.id).sort()).toEqual(['t1', 't2']);
    expect(traiblesTienda(e, 'articulo', false).map((x) => x.nombre)).toEqual(['Espada larga']);
    e = hacer(e, { tipo: 'abrir-trastienda', tiendaId: 't1', abierta: true });
    expect(traiblesTienda(e, 'articulo', false).map((x) => x.nombre)).toContain('Espada del ahogado');
    expect(enlaceArticulo(e, tras.id, 's1')).toEqual({ tipo: 'objeto', id: 'f-x' });
    expect(enlaceArticulo(e, 't1', 'a1')).toEqual({ tipo: 'articulo', id: 't1:a1' });
    expect(enlaceVendedor(e, 't1')).toEqual({ tipo: 'vendedor', id: 't1' });
  });
});
