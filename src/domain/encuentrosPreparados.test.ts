import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filaPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES, esSecreto, huella, motivoCambiado, restaurar } from './deshacer';
import { conCuantas, conEscondidas, criaturasDelMapa, dificultadPreparado, enElMapa, gruposDe, idBaseDe, preparado, preparadosDe, sacarPreparado, type DatosEncuentro } from './encuentrosPreparados';
import { escena, escenasDe } from './escenas';
import { fichasDeEscena } from './fichas';
import { migrar } from './objetos';
import { diferencias, juntar, repartir, type FilaGuardada } from './tablas';
import type { Criatura, Estado, Personaje } from './tipos';

let reloj = 1000;
const base = migrar(estadoInicial());
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jugador: Quien = { rol: { tipo: 'jugador', personajeId: base.personajes[0].id }, actor: 'J' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));

const criatura = (id: string, nombre: string, desafio: string, mas: Partial<Criatura> = {}) =>
  ({ id, nombre, desafio, pv: 7, actitud: 'agresiva', habilidades: [], botin: [], creada: 0, actualizada: 0, acceso: 'ninguno', ...mas }) as Criatura;
const GOBLIN = criatura('gob', 'Goblin', '1/4');
const OGRO = criatura('ogro', 'Ogre', '2', { pv: 59, tamano: 'Grande', espacio: '10' });
const AMIGO = criatura('amigo', 'Veteran', '3', { actitud: 'no agresiva' });

const e0: Estado = (() => {
  let e: Estado = { ...base, bestiario: [GOBLIN, OGRO, AMIGO], instancias: [], fichas: [] };
  e = hacer(e, { tipo: 'crear-escena', escenaId: 'cripta', nombre: 'Cripta', visible: true });
  return hacer(e, { tipo: 'crear-escena', escenaId: 'bosque', nombre: 'Bosque' });
})();
const DATOS: DatosEncuentro = {
  escenaId: 'cripta', notas: 'La trampa salta al entrar',
  criaturas: [{ criaturaId: 'gob', x: 4, y: 4 }, { criaturaId: 'gob', x: 6, y: 4, oculta: true, nombre: 'Grishnak', altura: 10 }, { criaturaId: 'ogro', x: 8, y: 4, giro: 90 }, { criaturaId: 'gob' }],
};
const guardar = (e: Estado, datos = DATOS, id = 'p1', nombre = 'Emboscada') => hacer(e, { tipo: 'guardar-preparado', preparadoId: id, nombre, datos });
const e1 = guardar(e0);
const sacar = (e: Estado, escenaId = 'cripta', datos = preparado(e, 'p1')!.encuentro, unico = 'a') => {
  const r = sacarPreparado(e, datos, { escenaId, centro: { x: 20, y: 20 }, idBase: idBaseDe('p1', unico), ahora: 5, meter: (x, y) => ({ x, y }) });
  if (!r.ok) throw new Error(r.motivo);
  return { r, e: hacer(e, { tipo: 'poner-fichas', escenaId, instancias: r.instancias, fichas: r.fichas }) };
};

describe('guardar', () => {
  it('se crea, se cambia y se borra sin tocar las escenas ni aparecer entre ellas', () => {
    expect(escenasDe(e1).map((x) => x.id)).toEqual(escenasDe(e0).map((x) => x.id));
    expect(escena(e1, 'p1')).toBeUndefined();
    expect(preparado(e1, 'p1')).toMatchObject({ nombre: 'Emboscada', encuentro: DATOS });
    const e2 = guardar(e1, { criaturas: [] }, 'p1', 'Otra');
    expect(preparadosDe(e2)).toHaveLength(1);
    expect(preparado(e2, 'p1')!.encuentro).toEqual({ criaturas: [] });
    expect(preparadosDe(hacer(e2, { tipo: 'borrar-preparado', preparadoId: 'p1' }))).toEqual([]);
  });
  it('cambiar, ordenar, duplicar o borrar escenas no se lleva los encuentros', () => {
    let e = hacer(e1, { tipo: 'editar-escena', escenaId: 'cripta', cambios: { nombre: 'Cripta honda' } });
    e = hacer(e, { tipo: 'duplicar-escena', escenaId: 'cripta', copiaId: 'c2' });
    e = hacer(e, { tipo: 'ordenar-escenas', orden: ['bosque', 'cripta'] });
    e = hacer(e, { tipo: 'niebla-entera', escenaId: 'cripta', tapada: true });
    e = hacer(e, { tipo: 'borrar-escena', escenaId: 'cripta' });
    expect(preparado(e, 'p1')!.encuentro).toEqual(DATOS);
    expect(escenasDe(e).some((x) => x.id === 'cripta')).toBe(false);
  });
  it('solo el Máster, con nombre y sin pisar una escena; repetirla da lo mismo', () => {
    const c: CuerpoAccion = { tipo: 'guardar-preparado', preparadoId: 'p1', nombre: 'X', datos: DATOS };
    expect(motivoAccion(e0, accion(c, jugador, 1))).toMatch(/Máster/);
    expect(motivoAccion(e1, accion({ tipo: 'borrar-preparado', preparadoId: 'p1' }, jugador, 1))).toMatch(/Máster/);
    expect(() => hacer(e0, { ...c, nombre: ' ' })).toThrow(/nombre/);
    expect(() => hacer(e0, { ...c, preparadoId: 'cripta' })).toThrow(/escena/);
    expect(() => hacer(e0, { ...c, datos: { criaturas: Array.from({ length: 61 }, () => ({ criaturaId: 'gob' })) } })).toThrow(/60/);
    const a = accion(c, dm, 7);
    expect(aplicarAccion(aplicarAccion(e0, a), a)).toEqual(aplicarAccion(e0, a));
  });
  it('viaja en tablas, no le llega a un jugador y se deshace en secreto', () => {
    const f = repartir(e1).find((x) => x.id === 'p1')!;
    expect(f).toMatchObject({ t: 'escenas', acceso: 'ninguno' });
    expect(filaPara(f, { esDm: false, personajes: [base.personajes[0].id] })).toBeNull();
    expect(preparado(juntar(repartir(e1)), 'p1')).toEqual(preparado(e1, 'p1'));
    const antes = new Map<string, FilaGuardada>(repartir(e0).map((x) => [`${x.t}:${x.id}`, { f: x, v: 1 }]));
    expect(diferencias(antes, repartir(e1)).filter((x) => x.t === 'escenas').map((x) => x.id)).toEqual(['p1']);
    expect(DESHACIBLES.has('guardar-preparado') && DESHACIBLES.has('borrar-preparado')).toBe(true);
    const borrado = hacer(e1, { tipo: 'borrar-preparado', preparadoId: 'p1' });
    const h = huella(e1, borrado);
    expect(motivoCambiado(borrado, h)).toBeNull();
    expect(esSecreto(borrado, h)).toBe(true);
    expect(preparado(restaurar(borrado, h), 'p1')).toEqual(preparado(e1, 'p1'));
  });
});

describe('sacarlo al mapa', () => {
  it('en su escena, cada una en su sitio, con su nombre, escondida, altura y giro; la suelta, al lado', () => {
    const { r, e } = sacar(e1);
    // Salen con el nombre escondido, salvo la que se guardó con uno propio; su número de plantilla se guarda para revelarlas
    expect(r.instancias.map((i) => i.nombre)).toEqual(['Criatura desconocida 1', 'Grishnak', 'Criatura desconocida 2', 'Criatura desconocida 3']);
    expect(r.instancias.map((i) => [i.criaturaId, i.numero])).toEqual([['gob', 1], ['gob', 2], ['ogro', 1], ['gob', 3]]);
    expect(r.instancias.map((i) => !!i.oculta)).toEqual([false, true, false, false]);
    const fs = fichasDeEscena(e, 'cripta');
    expect(fs.slice(0, 3)).toMatchObject([{ x: 4, y: 4 }, { x: 6, y: 4, altura: 10 }, { x: 8, y: 4, giro: 90 }]);
    // El ogro ocupa 2 × 2: la suelta no cae encima de nadie
    const suelta = fs[3];
    const encima = (a: { x: number; y: number }, b: { x: number; y: number }, lado: number) => a.x < b.x + lado && b.x < a.x + 1 && a.y < b.y + lado && b.y < a.y + 1;
    expect(encima(suelta, fs[0], 1) || encima(suelta, fs[1], 1) || encima(suelta, fs[2], 2)).toBe(false);
    expect(enElMapa(e, 'p1', 'cripta')).toBe(4);
    expect(enElMapa(e, 'p1', 'bosque')).toBe(0);
    expect(e.instancias!.find((i) => i.criaturaId === 'ogro')!.pvMax).toBe(59);
  });
  it('en otra escena, la misma formación alrededor del centro', () => {
    const { r } = sacar(e1, 'bosque');
    const [a, b, c] = r.fichas;
    expect([b.x - a.x, b.y - a.y, c.x - a.x, c.y - a.y]).toEqual([2, 0, 4, 0]);
    expect([a.x, a.y]).toEqual([18, 20]);
  });
  it('sacarlo dos veces no las amontona ni repite número', () => {
    const uno = sacar(e1).e;
    const { r } = sacar(uno, 'cripta', undefined, 'b');
    const sitios = [...fichasDeEscena(uno, 'cripta'), ...r.fichas].map((f) => `${f.x},${f.y}`);
    expect(new Set(sitios).size).toBe(sitios.length);
    expect(r.instancias[0]).toMatchObject({ nombre: 'Criatura desconocida 4', numero: 4 });
  });
  it('las que ya no están en el bestiario no salen, y lo dice', () => {
    const sin = { ...e1, bestiario: [GOBLIN] };
    expect(sacar(sin).r).toMatchObject({ faltan: 1 });
    const o = { escenaId: 'cripta', centro: { x: 0, y: 0 }, idBase: 'z', ahora: 1, meter: (x: number, y: number) => ({ x, y }) };
    expect(sacarPreparado({ ...e1, bestiario: [] }, DATOS, o)).toMatchObject({ ok: false });
    expect(sacarPreparado(e1, { criaturas: [] }, o)).toMatchObject({ ok: false });
  });
  it('lo que se guarda del mapa vuelve igual; sin las caídas ni las de un conjuro', () => {
    const { e } = sacar(e1);
    const d = criaturasDelMapa(e, 'cripta');
    expect(d).toHaveLength(4);
    expect(d[1]).toEqual({ criaturaId: 'gob', x: 6, y: 4, oculta: true, nombre: 'Grishnak', altura: 10 });
    expect(d[0]).toEqual({ criaturaId: 'gob', x: 4, y: 4 });
    const f = fichasDeEscena(e, 'cripta');
    expect(criaturasDelMapa(e, 'cripta', [f[2].id])).toEqual([{ criaturaId: 'ogro', x: 8, y: 4, giro: 90 }]);
    const herido = { ...e, instancias: e.instancias!.map((i, k) => (k === 0 ? { ...i, pvActual: 0 } : k === 2 ? { ...i, invocada: { personajeId: 'x', efectoId: 'y' } } : i)) };
    expect(criaturasDelMapa(herido, 'cripta')).toHaveLength(2);
  });
});

describe('a mano', () => {
  it('más y menos de una criatura, y esconder las suyas', () => {
    const mas = conCuantas(DATOS, 'gob', 5);
    expect(gruposDe(e1, mas)).toMatchObject([{ criaturaId: 'gob', cuantas: 5, ocultas: 1, conSitio: 2 }, { criaturaId: 'ogro', cuantas: 1 }]);
    expect(conCuantas(mas, 'gob', 1).criaturas).toEqual([DATOS.criaturas[0], DATOS.criaturas[2]]);
    expect(conCuantas(DATOS, 'ogro', 0).criaturas.some((c) => c.criaturaId === 'ogro')).toBe(false);
    const todas = conEscondidas(DATOS, 'gob', true);
    expect(gruposDe(e1, todas)[0].ocultas).toBe(3);
    expect(conCuantas(todas, 'gob', 4).criaturas.at(-1)).toEqual({ criaturaId: 'gob', oculta: true });
    expect(gruposDe(e1, conEscondidas(todas, 'gob', false))[0].ocultas).toBe(0);
  });
});

describe('dificultad', () => {
  const de = (nivel: number, id: string) => ({ ...base.personajes[0], id, clases: [{ ...base.personajes[0].clases[0], nivel }] }) as Personaje;
  const e: Estado = { ...e1, personajes: ['a', 'b', 'c', 'd'].map((id) => de(3, id)) };
  // 4 goblins de 50 PX y un ogro de 450: 650 PX contra cuatro personajes de nivel 3
  const d: DatosEncuentro = { criaturas: [...Array.from({ length: 4 }, () => ({ criaturaId: 'gob' })), { criaturaId: 'ogro' }] };
  it('2014 multiplica por el número de monstruos; 2024 no', () => {
    expect(dificultadPreparado(e, d, '2014')).toMatchObject({ px: 650, multiplicador: 2, pxDificultad: 1300, nombre: 'Difícil' });
    expect(dificultadPreparado(e, d, '2024')).toMatchObject({ px: 650, pxDificultad: 650, nombre: 'Moderada' });
  });
  it('quien no viene no cuenta, los amigos tampoco, y sin nadie no se mide', () => {
    expect(dificultadPreparado(e, { ...d, faltan: ['a', 'b'] }, '2014')).toMatchObject({ multiplicador: 2.5, nombre: 'Mortal' });
    expect(dificultadPreparado(e, { criaturas: [...d.criaturas, { criaturaId: 'amigo' }] }, '2024')!.px).toBe(650);
    expect(dificultadPreparado(e, { ...d, faltan: ['a', 'b', 'c', 'd'] }, '2024')).toBeNull();
  });
});
