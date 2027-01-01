// Tiradas de habilidad en las tiendas, con control del Máster (2026-12-25): configurar, habilitar, tirar, resolver en la
// app del Máster, intentos, descuentos y recargos, y que lo secreto no llegue al jugador.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES, huella } from './deshacer';
import { hoja } from './hoja';
import { migrar } from './objetos';
import { repartir } from './tablas';
import { esTrato, esperaA, historialTratos, pctPara, precioJusto, tiendasDeLista, trastiendaDe, type Trato } from './tiendas';
import {
  configDe, dadosValidos, hayTiradasPorResolver, filaSecreta, idSecretoTiradas, intentosQuedan, prepararTiradaTienda, resolverTiradas, tiradaNueva, tiradasPara,
  type ConfigTirada, type CuerpoTirarEnTienda,
} from './tiradasTienda';
import type { DatosFicha, Estado } from './tipos';

let reloj = 1000;
const base0: Estado = migrar(estadoInicial());
const [aldric, bryn] = base0.personajes;
// Bryn juega con las reglas de 2024; Aldric, con las de la campaña (2014)
const e0: Estado = { ...base0, personajes: base0.personajes.map((p) => (p.id === bryn.id ? { ...p, edicion: '2024' as const } : p)) };
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const ald: Quien = { rol: { tipo: 'jugador', personajeId: aldric.id }, actor: 'Aldric' };
const bry: Quien = { rol: { tipo: 'jugador', personajeId: bryn.id }, actor: 'Bryn' };
const mirar: Quien = { rol: { tipo: 'espectador' }, actor: 'Mira' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));
const motivo = (e: Estado, c: CuerpoAccion, q: Quien) => motivoAccion(e, { ...c, quien: q } as Parameters<typeof motivoAccion>[1]);
const espada = { nombre: 'Espada larga', icono: 'sword', categoria: 'Armas', tipo: 'arma', tipoArma: 'marcial', rareza: 'común', pesoKg: 1.4, valorPo: 100 } as DatosFicha;

const tienda = (e = e0, abierta = true) => hacer(e, {
  tipo: 'guardar-tienda', tiendaId: 't1',
  datos: { nombre: 'La Jarra Mellada', vendedor: { nombre: 'Brunilda' }, abierta, articulos: [{ id: 'a1', datos: espada, precioPo: 100 }] },
});
const regatear = (x: Partial<ConfigTirada> = {}): ConfigTirada => ({
  ...tiradaNueva('reg'), cd: 15, exito: { descuento: 10, texto: 'El tendero sonríe y te rebaja el precio.' }, fallo: { descuento: -5, texto: 'Se ofende: te sube el precio.' }, ...x,
});
const configurar = (e: Estado, tiradas: ConfigTirada[]) => hacer(e, { tipo: 'configurar-tiradas-tienda', tiendaId: 't1', tiradas });
const lista = (e: Estado) => e.tiendas!.find((t) => t.id === 't1')!;
/** Dados fijos: devuelve los valores en orden. */
const dados = (...v: number[]) => { let i = 0; return () => v[i++ % v.length]; };
const tirar = (e: Estado, pjId: string, tratoId: string, gen = dados(10), tiradaId = 'reg') => prepararTiradaTienda(e, lista(e), tiradaId, pjId, tratoId, gen)!;
const resolver = (e: Estado) => hacer(e, { tipo: 'resolver-tiradas-tienda' });
const trato = (e: Estado, id: string) => e.tratos!.find((x) => x.id === id)!;
const precio = (e: Estado, pjId: string) => precioJusto(lista(e), e.objetos, [{ articuloId: 'a1', cantidad: 1 }], [], pctPara(e, lista(e), pjId));
const textoDe = (r: NonNullable<Estado['registro']>[number] | undefined) => (r && 'texto' in r ? String(r.texto ?? '') : '');
const lector = (pjId: string) => ({ esDm: false, personajes: [pjId] });

describe('Tiradas de tienda: lo que pone el Máster', () => {
  it('solo el Máster las configura; lo público va en la tienda y lo secreto en su fila aparte', () => {
    let e = tienda();
    expect(motivo(e, { tipo: 'configurar-tiradas-tienda', tiendaId: 't1', tiradas: [regatear()] }, ald)).toMatch(/Máster/);
    e = configurar(e, [regatear({ habilitada: true })]);
    const t = lista(e);
    expect(t.tiradas).toEqual([{ id: 'reg', nombre: 'Regatear', habilidad: 'persuasion', criterio: 'cd', habilitada: true, intentos: 1 }]);
    expect(JSON.stringify(t)).not.toMatch(/sonríe|"cd":/);
    const sec = e.tiendas!.find((x) => x.id === idSecretoTiradas('t1'))!;
    expect(sec).toMatchObject({ de: 't1', secretoTiradas: [{ id: 'reg', cd: 15, exito: { descuento: 10 }, fallo: { descuento: -5 } }] });
    expect(sec.abierta).toBeUndefined();
    // No es una trastienda ni sale en la lista de tiendas
    expect(trastiendaDe(e.tiendas!, t)).toBeUndefined();
    expect(tiendasDeLista(e.tiendas!).map((x) => x.id)).toEqual(['t1']);
    // El Máster la ve entera para editarla
    expect(configDe(e, t)[0]).toMatchObject({ cd: 15, exito: { texto: 'El tendero sonríe y te rebaja el precio.' } });
  });

  it('limpia lo que no vale: límites de CD, %, intentos, descuento y recargo; sin nombre no se guarda', () => {
    let e = configurar(tienda(), [regatear({ cd: 99, intentos: 0, exito: { descuento: 150 }, fallo: { descuento: -900 } }), { ...tiradaNueva('pct', 'Suerte'), criterio: 'pct', porcentaje: 0 }]);
    const [a, b] = configDe(e, lista(e));
    expect(a).toMatchObject({ cd: 40, intentos: 1, exito: { descuento: 90 }, fallo: { descuento: -200 } });
    expect(b).toMatchObject({ criterio: 'pct', porcentaje: 1 });
    expect(b.cd).toBeUndefined();
    expect(() => configurar(e, [regatear({ nombre: '  ' })])).toThrow(/nombre/);
    expect(() => configurar(e, [regatear({ habilidad: 'cocinar' as never })])).toThrow(/habilidad/);
    // Sin tiradas, fuera la fila secreta
    e = configurar(e, []);
    expect(lista(e).tiradas).toBeUndefined();
    expect(e.tiendas!.some((x) => x.id === idSecretoTiradas('t1'))).toBe(false);
  });

  it('guardar la tienda desde el editor no toca las tiradas ni los efectos; borrarla se lleva la fila secreta', () => {
    let e = configurar(tienda(), [regatear({ habilitada: true })]);
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { nombre: 'La Jarra', vendedor: { nombre: 'Brunilda' }, abierta: true, articulos: [] } });
    expect(lista(e).tiradas?.[0].id).toBe('reg');
    e = hacer(e, { tipo: 'borrar-tienda', tiendaId: 't1' });
    expect(e.tiendas ?? []).toEqual([]);
  });

  it('la configuración y reiniciar se deshacen; tirar y resolver no', () => {
    expect(DESHACIBLES.has('configurar-tiradas-tienda')).toBe(true);
    expect(DESHACIBLES.has('reiniciar-tiradas-tienda')).toBe(true);
    expect(DESHACIBLES.has('tirar-en-tienda')).toBe(false);
    expect(DESHACIBLES.has('resolver-tiradas-tienda')).toBe(false);
    const e = tienda();
    const cambios = huella(e, configurar(e, [regatear()]));
    expect(cambios.every((c) => c.t === 'tiendas')).toBe(true);
  });
});

describe('Tiradas de tienda: tirar', () => {
  const lista1 = () => configurar(tienda(), [regatear({ habilitada: true })]);

  it('sin habilitar no se ve ni se puede tirar; habilitada para unos, solo esos', () => {
    let e = configurar(tienda(), [regatear()]);
    expect(tiradasPara(lista(e), aldric.id)).toEqual([]);
    expect(motivo(e, tirar(e, aldric.id, 'x1'), ald)).toMatch(/no ha habilitado/);
    e = configurar(e, [regatear({ habilitada: true, para: [bryn.id] })]);
    expect(tiradasPara(lista(e), aldric.id)).toEqual([]);
    expect(tiradasPara(lista(e), bryn.id)).toHaveLength(1);
    expect(motivo(e, tirar(e, aldric.id, 'x1'), ald)).toMatch(/no ha habilitado/);
    expect(motivo(e, tirar(e, bryn.id, 'x2'), bry)).toBeNull();
  });

  it('ni con la tienda cerrada, ni por un personaje ajeno, ni mirando', () => {
    const e = lista1();
    expect(motivo(e, tirar(e, bryn.id, 'x1'), ald)).toMatch(/tu personaje/);
    expect(motivo(e, tirar(e, aldric.id, 'x1'), mirar)).toBeTruthy();
    const cerrada = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { ...lista(e), abierta: false } });
    expect(motivo(cerrada, tirar(cerrada, aldric.id, 'x1'), ald)).toMatch(/cerrada/);
    // El Máster puede tirar por cualquiera, con las mismas condiciones de juego
    expect(motivo(e, tirar(e, aldric.id, 'x1'), dm)).toBeNull();
  });

  it('d20 + la habilidad de la ficha en las dos ediciones; ventaja del Máster; porcentaje con d100', () => {
    let e = lista1();
    for (const p of [aldric, bryn]) {
      const pj = e.personajes.find((x) => x.id === p.id)!;
      const c = tirar(e, p.id, `x-${p.id}`, dados(12, 5));
      expect(c.modificador).toBe(hoja(e, pj).habilidades.persuasion.total);
    }
    expect(e.personajes.find((x) => x.id === bryn.id)!.edicion).toBe('2024');
    // Nerys (2024), sin nada en contra: un d20
    expect(tirar(e, bryn.id, 'xb', dados(12, 5)).dados.filter((d) => d.tipo === 'd20')).toEqual([{ tipo: 'd20', valor: 12 }]);
    // Aldric arrastra Agotamiento 1 (2014: desventaja en las pruebas de característica): dos d20, cuenta el menor
    const a = tirar(e, aldric.id, 'xa', dados(12, 5));
    expect(a.modo).toBe('desventaja');
    expect(hacer(e, a, ald).tratos!.find((x) => x.id === 'xa')!.tiradaTienda!.total).toBe(5 + a.modificador);
    e = configurar(e, [regatear({ habilitada: true, modo: 'ventaja' })]);
    // La ventaja del Máster y la desventaja de la ficha se anulan [5e]
    expect(tirar(e, aldric.id, 'xa2', dados(12)).modo).toBeUndefined();
    const v = tirar(e, bryn.id, 'xv', dados(4, 17));
    expect(v.modo).toBe('ventaja');
    expect(v.dados.filter((d) => d.tipo === 'd20').map((d) => d.valor)).toEqual([4, 17]);
    e = hacer(e, v, bry);
    expect(trato(e, 'xv').tiradaTienda!.total).toBe(17 + v.modificador);
    e = configurar(e, [{ ...tiradaNueva('pct', 'Engatusar'), criterio: 'pct', porcentaje: 30, habilitada: true }]);
    const p = tirar(e, aldric.id, 'xp', dados(55), 'pct');
    expect(p).toMatchObject({ dados: [{ tipo: 'd100', valor: 55 }], modificador: 0 });
    expect(dadosValidos('pct', { ...p, modificador: 3 })).toBe(false);
    expect(dadosValidos('cd', p)).toBe(false);
  });

  it('un intento por defecto; repetir la misma acción no cuenta doble; reiniciar devuelve los intentos', () => {
    let e = lista1();
    const c = tirar(e, aldric.id, 'x1', dados(11));
    const ac = accion(c, ald, reloj++);
    e = aplicarAccion(e, ac);
    expect(trato(e, 'x1').estado).toBe('propuesto');
    expect(intentosQuedan(e.tratos!, 't1', lista(e).tiradas![0], aldric.id)).toBe(0);
    // La misma acción otra vez: nada cambia
    expect(aplicarAccion(e, ac)).toBe(e);
    // Otra tirada: ya no quedan
    expect(motivo(e, tirar(e, aldric.id, 'x2'), ald)).toMatch(/Ya has hecho/);
    // Otro personaje sí puede
    expect(motivo(e, tirar(e, bryn.id, 'x3'), bry)).toBeNull();
    // Reiniciar solo los de Aldric
    expect(motivo(e, { tipo: 'reiniciar-tiradas-tienda', tiendaId: 't1', intentos: true }, ald)).toMatch(/Máster/);
    e = hacer(e, { tipo: 'reiniciar-tiradas-tienda', tiendaId: 't1', tiradaId: 'reg', personajeId: aldric.id, intentos: true });
    expect(motivo(e, tirar(e, aldric.id, 'x2'), ald)).toBeNull();
    expect(intentosQuedan(e.tratos!, 't1', lista(e).tiradas![0], aldric.id)).toBe(1);
  });

  it('una tirada no es un trato: no espera respuesta ni sale en el historial', () => {
    let e = lista1();
    e = hacer(e, tirar(e, aldric.id, 'x1'), ald);
    const x = trato(e, 'x1');
    expect(esTrato(x)).toBe(false);
    expect(esperaA(x)).toBeNull();
    e = resolver(e);
    expect(historialTratos(e)).toEqual([]);
  });
});

describe('Tiradas de tienda: la app del Máster resuelve', () => {
  const lista1 = (x: Partial<ConfigTirada> = {}) => configurar(tienda(), [regatear({ habilitada: true, ...x })]);
  const mod = (e: Estado, pjId: string) => hoja(e, e.personajes.find((p) => p.id === pjId)!).habilidades.persuasion.total;

  it('con el Máster desconectado espera; al conectarse se resuelve: éxito con descuento, el texto y el registro', () => {
    let e = lista1();
    const d20 = Math.max(1, Math.min(20, 15 - mod(e, aldric.id)));
    e = hacer(e, tirar(e, aldric.id, 'x1', dados(d20)), ald);
    expect(hayTiradasPorResolver(e)).toBe(true);
    expect(trato(e, 'x1').tiradaTienda!.resultado).toBeUndefined();
    const antes = precio(e, aldric.id);
    expect(motivo(e, { tipo: 'resolver-tiradas-tienda' }, ald)).toMatch(/app del Máster/);
    e = resolver(e);
    const x = trato(e, 'x1');
    const exito = d20 + mod(e, aldric.id) >= 15;
    expect(x.estado).toBe('cerrado');
    expect(x.tiradaTienda!.resultado).toMatchObject({ exito, descuento: exito ? 10 : -5 });
    expect(precio(e, aldric.id)).toBe(exito ? Math.round(antes * 0.9) : Math.round(antes * 1.05));
    // A Bryn no le cambia el precio
    expect(precio(e, bryn.id)).toBe(antes);
    expect(textoDe(e.registro![0])).toMatch(/Regatear.*La Jarra Mellada/);
    expect(textoDe(e.registro![0])).not.toMatch(/CD/);
    expect(hayTiradasPorResolver(e)).toBe(false);
    // Resolver otra vez no cambia nada
    expect(resolver(e).tiendas).toEqual(e.tiendas);
  });

  it('fallo con recargo; 0 % solo con texto; porcentaje: se supera si sale igual o menos', () => {
    let e = lista1({ cd: 40 });
    e = resolver(hacer(e, tirar(e, aldric.id, 'x1', dados(1)), ald));
    expect(trato(e, 'x1').tiradaTienda!.resultado).toMatchObject({ exito: false, descuento: -5, texto: 'Se ofende: te sube el precio.' });
    expect(pctPara(e, lista(e), aldric.id)(undefined)).toBe(5);
    e = configurar(e, [regatear({ habilitada: true, cd: 1, exito: { descuento: 0, texto: 'Te mira con respeto.' } })]);
    e = hacer(e, { tipo: 'reiniciar-tiradas-tienda', tiendaId: 't1', intentos: true });
    e = resolver(hacer(e, tirar(e, aldric.id, 'x2', dados(20)), ald));
    expect(trato(e, 'x2').tiradaTienda!.resultado).toEqual({ exito: true, descuento: 0, texto: 'Te mira con respeto.' });
    expect(lista(e).efectos).toHaveLength(1); // solo el recargo de antes
    // Quitar los efectos
    e = hacer(e, { tipo: 'reiniciar-tiradas-tienda', tiendaId: 't1', personajeId: aldric.id, efectos: true });
    expect(lista(e).efectos).toBeUndefined();
    e = configurar(e, [{ ...tiradaNueva('pct', 'Suerte'), criterio: 'pct', porcentaje: 30, habilitada: true, intentos: 2, exito: { descuento: 20 }, fallo: { descuento: 0 } }]);
    e = resolver(hacer(hacer(e, tirar(e, aldric.id, 'p1', dados(30), 'pct'), ald), tirar(e, aldric.id, 'p2', dados(31), 'pct'), ald));
    expect(trato(e, 'p1').tiradaTienda!.resultado).toMatchObject({ exito: true, descuento: 20 });
    expect(trato(e, 'p2').tiradaTienda!.resultado).toMatchObject({ exito: false, descuento: 0 });
  });

  it('lo secreto no llega al jugador: ni la fila secreta, ni la CD, ni los desenlaces antes de resolver', () => {
    let e = lista1();
    e = hacer(e, tirar(e, aldric.id, 'x1', dados(10)), ald);
    const alJugador = () => filasPara(repartir(e), lector(aldric.id));
    expect(alJugador().some((f) => f.id === idSecretoTiradas('t1'))).toBe(false);
    expect(JSON.stringify(alJugador())).not.toMatch(/sonríe|ofende|"cd":15|secretoTiradas/);
    // Su tirada sí la ve; la de otro, no
    expect(alJugador().some((f) => f.t === 'tratos' && f.id === 'x1')).toBe(true);
    expect(filasPara(repartir(e), lector(bryn.id)).some((f) => f.t === 'tratos' && f.id === 'x1')).toBe(false);
    // El Máster sí recibe la fila secreta
    expect(filasPara(repartir(e), { esDm: true, personajes: [] }).some((f) => f.id === idSecretoTiradas('t1'))).toBe(true);
    // Resuelta, el jugador ve si lo consigue, pero no la CD (decisión de la dueña, 2027-01-01); el Máster sí la guarda
    e = resolver(e);
    expect(JSON.stringify(alJugador().find((f) => f.id === 'x1'))).toMatch(/"exito":/);
    expect(JSON.stringify(alJugador().find((f) => f.id === 'x1'))).not.toMatch(/"objetivo"/);
    expect(filaSecreta(e.tiendas ?? [], 't1')?.hechas?.[0].resultado.objetivo).toBe(15);
  });

  it('tiradas de más escritas saltándose la pantalla: solo cuentan las primeras N, las demás se rechazan', () => {
    let e = lista1({ intentos: 2 });
    const c = (id: string, v: number) => hacer(e, tirar(e, aldric.id, id, dados(v)), ald).tratos!.find((x) => x.id === id)!;
    // El jugador escribe tres filas directamente (sin pasar por motivoAccion)
    const filas: Trato[] = [c('f1', 20), { ...c('f2', 20), creada: reloj + 1 }, { ...c('f3', 20), creada: reloj + 2 }];
    e = { ...e, tratos: [...(e.tratos ?? []), ...filas] };
    e = resolver(e);
    expect(['f1', 'f2', 'f3'].map((id) => trato(e, id).estado)).toEqual(['cerrado', 'cerrado', 'rechazado']);
    expect(trato(e, 'f3').tiradaTienda!.resultado!.rechazo).toMatch(/intentos/);
    expect(lista(e).efectos).toHaveLength(2);
    expect(e.registro!.some((r) => /no cuenta/.test(textoDe(r)))).toBe(true);
    // Y si vuelve a poner una resuelta a la espera, recupera su resultado sin contar otra vez
    const tocada = { ...trato(e, 'f1'), estado: 'propuesto' as const, tiradaTienda: { ...trato(e, 'f1').tiradaTienda!, resultado: undefined } };
    e = resolver({ ...e, tratos: e.tratos!.map((x) => (x.id === 'f1' ? tocada : x)) });
    expect(trato(e, 'f1').estado).toBe('cerrado');
    expect(lista(e).efectos).toHaveLength(2);
  });

  it('dados falsos escritos a mano se rechazan', () => {
    let e = lista1();
    const c: CuerpoTirarEnTienda = { ...tirar(e, aldric.id, 'f1'), dados: [{ tipo: 'd20', valor: 25 }] };
    expect(() => hacer(e, c, ald)).toThrow(/no vale/);
    const fila = hacer(e, tirar(e, aldric.id, 'f1', dados(10)), ald).tratos!.find((x) => x.id === 'f1')!;
    e = { ...e, tratos: [{ ...fila, tiradaTienda: { ...fila.tiradaTienda!, dados: [{ tipo: 'd20', valor: 30 }] } }] };
    e = resolver(e);
    expect(trato(e, 'f1').tiradaTienda!.resultado!.rechazo).toMatch(/dados/);
  });

  it('cambiar la config entre la tirada y la resolución: vale la de ahora (CD nueva; sin habilitar o reiniciada, no cuenta)', () => {
    let e = lista1({ cd: 30 });
    e = hacer(e, tirar(e, aldric.id, 'x1', dados(10)), ald);
    e = hacer(e, tirar(e, bryn.id, 'x2', dados(10)), bry);
    e = configurar(e, [regatear({ habilitada: true, cd: 2, para: [aldric.id] })]);
    e = resolver(e);
    expect(trato(e, 'x1').tiradaTienda!.resultado).toMatchObject({ exito: true });
    expect(trato(e, 'x2').tiradaTienda!.resultado!.rechazo).toMatch(/habilitada/);
    // Reiniciar con una pendiente: la de antes no cuenta y se puede tirar otra vez
    e = hacer(e, { tipo: 'reiniciar-tiradas-tienda', tiendaId: 't1', intentos: true });
    e = configurar(e, [regatear({ habilitada: true })]);
    e = hacer(e, tirar(e, bryn.id, 'x3', dados(10)), bry);
    const vieja = { ...trato(e, 'x3'), id: 'x0', tiradaTienda: { ...trato(e, 'x3').tiradaTienda!, ronda: '0.0' } };
    e = resolver({ ...e, tratos: [...e.tratos!, vieja] });
    expect(trato(e, 'x0').tiradaTienda!.resultado!.rechazo).toMatch(/reiniciar/);
    expect(trato(e, 'x3').estado).toBe('cerrado');
  });

  it('borrar la tirada o cerrar la tienda con tiradas pendientes: se rechazan diciendo por qué', () => {
    let e = lista1();
    e = hacer(e, tirar(e, aldric.id, 'x1'), ald);
    e = configurar(e, []);
    e = resolver(e);
    expect(trato(e, 'x1').tiradaTienda!.resultado!.rechazo).toMatch(/quitado/);
    e = lista1();
    e = hacer(e, tirar(e, aldric.id, 'x2'), ald);
    e = hacer(e, { tipo: 'guardar-tienda', tiendaId: 't1', datos: { ...lista(e), abierta: false } });
    e = resolver(e);
    expect(trato(e, 'x2').tiradaTienda!.resultado!.rechazo).toMatch(/cerrada/);
  });

  it('dos jugadores a la vez, cada uno con sus intentos y su descuento', () => {
    let e = lista1({ cd: 1 });
    e = hacer(e, tirar(e, aldric.id, 'a1', dados(15)), ald);
    e = hacer(e, tirar(e, bryn.id, 'b1', dados(15)), bry);
    e = resolver(e);
    expect([trato(e, 'a1').estado, trato(e, 'b1').estado]).toEqual(['cerrado', 'cerrado']);
    expect(pctPara(e, lista(e), aldric.id)(undefined)).toBe(-10);
    expect(pctPara(e, lista(e), bryn.id)(undefined)).toBe(-10);
    expect(pctPara(e, lista(e), undefined)(undefined)).toBe(0);
    expect(lista(e).efectos!.map((x) => x.personajeId).sort()).toEqual([aldric.id, bryn.id].sort());
  });

  it('resolverTiradas no toca nada si no hay tiradas pendientes', () => {
    const e = lista1();
    expect(resolverTiradas(e, 1).estado).toBe(e);
  });
});
