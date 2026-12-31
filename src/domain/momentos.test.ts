import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { filasPara } from './acceso';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES, nombreDeshacer } from './deshacer';
import { cuadriculaDe, escena, escenasDe } from './escenas';
import { momento, MOMENTOS_MAX, momentosDe, momentosVistos } from './momentos';
import { migrar } from './objetos';
import { nuevoRecurso } from './recursos';
import { juntar, repartir } from './tablas';
import type { Estado } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Uno' };
let reloj = 1000;
const hacer = (e: Estado, ...cs: CuerpoAccion[]) => cs.reduce((x, c) => aplicarAccion(x, accion(c, dm, ++reloj)), e);
const mapa = (id: string, ancho = 1400, alto = 1000, pxCasilla?: number) => {
  const d = nuevoRecurso(id, `${id}.webp`, `https://x/${id}.webp`, { ancho, alto }, { ancho, alto }, {});
  return { ...d, compartido: 'todos' as const, recurso: { ...d.recurso, tipo: 'mapa' as const, ...(pxCasilla ? { pxCasilla } : {}) } };
};
const muro = (id: string, puerta = false) => ({ id, p: [0, 0, 0, 4] as [number, number, number, number], ...(puerta ? { puerta: 'puerta' as const } : {}) });

const sala = hacer(e0,
  { tipo: 'guardar-documento', documento: mapa('entero') },
  { tipo: 'crear-escena', escenaId: 's', nombre: 'Puente', mapaId: 'entero', visible: true },
  { tipo: 'poner-muros', escenaId: 's', muros: [muro('m1'), muro('p1', true)] });
const dos = hacer(sala, { tipo: 'crear-momento', escenaId: 's', momentoId: 'b', inicialId: 'a', nombre: 'Caído', documento: mapa('caido') });
const cambiar = (momentoId: string): CuerpoAccion => ({ tipo: 'cambiar-momento', momentoId });
const llegan = (e: Estado, t: string) => filasPara(repartir(e).filter((f) => f.t === t), { esDm: false, personajes: [pj1.id] }).map((f) => f.id);

describe('los momentos de una escena', () => {
  it('el primero guarda lo que había, el nuevo sale de copia y no se enseña', () => {
    expect(momentosVistos(dos, escena(dos, 's'))).toEqual([
      { id: 'a', nombre: 'Al principio', puesto: true, mapaId: 'entero' }, { id: 'b', nombre: 'Caído', puesto: false, mapaId: 'caido' }]);
    expect(escena(dos, 's')).toMatchObject({ mapaId: 'entero', momento: 'a' });
    expect(momento(dos, 'b')?.muros).toHaveLength(2);
    // Para el resto de la app no son escenas, y vuelven de las tablas igual
    expect(escenasDe(dos).map((x) => x.id)).toEqual(escenasDe(sala).map((x) => x.id));
    expect(juntar(repartir(dos)).escenas).toEqual(dos.escenas);
  });

  it('se prepara sin que la escena cambie, y al enseñarlo trae su mapa, sus muros y sus luces', () => {
    let e = hacer(dos,
      { tipo: 'quitar-muros', escenaId: 'b', muroIds: ['m1'] },
      { tipo: 'poner-luces', escenaId: 'b', luces: [{ id: 'l', x: 3, y: 3, brillante: 20, tenue: 20 }] },
      { tipo: 'editar-escena', escenaId: 'b', cambios: { vision: { ambiente: 'oscuridad' }, dificil: [{ x: 0, y: 0, ancho: 1, alto: 1 }] } });
    expect(escena(e, 's')).toEqual(escena(dos, 's'));
    e = hacer(e, cambiar('b'));
    expect(escena(e, 's')).toMatchObject({ nombre: 'Puente', visible: true, mapaId: 'caido', momento: 'b', vision: { ambiente: 'oscuridad' } });
    expect(escena(e, 's')?.muros?.map((m) => m.id)).toEqual(['p1']);
    expect(escena(e, 's')?.luces).toHaveLength(1);
    // Y volver deja lo de antes, sin restos del otro
    const v = escena(hacer(e, cambiar('a')), 's')!;
    expect({ ...v, actualizada: 0 }).toEqual({ ...escena(dos, 's')!, actualizada: 0 });
  });

  it('lo que se toca con un momento puesto se queda en él', () => {
    const e = hacer(dos, { tipo: 'poner-muros', escenaId: 's', muros: [muro('nuevo')] }, cambiar('b'));
    expect(escena(e, 's')?.muros?.some((m) => m.id === 'nuevo')).toBe(false);
    expect(escena(hacer(e, cambiar('a')), 's')?.muros?.some((m) => m.id === 'nuevo')).toBe(true);
  });

  it('fichas, niebla y puertas abiertas siguen como estaban', () => {
    const e = hacer(dos,
      { tipo: 'poner-fichas', escenaId: 's', fichas: [{ fichaId: 'f1', actorId: pj1.id, x: 4, y: 3 }] },
      { tipo: 'puerta', escenaId: 's', muroId: 'p1', abierta: true },
      { tipo: 'niebla-entera', escenaId: 's', tapada: true });
    const r = hacer(e, cambiar('b'));
    expect(r.fichas).toEqual(e.fichas);
    expect(escena(r, 's')).toMatchObject({ abiertas: ['p1'], niebla: escena(e, 's')!.niebla });
    expect(() => hacer(dos, { tipo: 'niebla-entera', escenaId: 'b', tapada: true })).toThrow('toda la escena');
    expect(() => hacer(dos, { tipo: 'editar-escena', escenaId: 'b', cambios: { visible: true } })).toThrow('con su escena');
  });

  it('nada de lo que viene llega al jugador antes de tiempo: ni el momento ni su mapa', () => {
    expect(llegan(dos, 'escenas')).toContain('s');
    expect(llegan(dos, 'escenas')).not.toContain('b');
    expect(llegan(dos, 'documentos')).toEqual(llegan(sala, 'documentos'));
    // Una vez visto, su mapa se queda en Recursos aunque se vuelva atrás
    const e = hacer(dos, cambiar('b'));
    expect(llegan(e, 'documentos')).toEqual(expect.arrayContaining(['entero', 'caido']));
    expect(llegan(hacer(e, cambiar('a')), 'documentos')).toEqual(expect.arrayContaining(['entero', 'caido']));
    // Si la escena no está a la vista, ensayar el cambio no lo estrena
    const ensayo = hacer(dos, { tipo: 'editar-escena', escenaId: 's', cambios: { visible: false } }, cambiar('b'), cambiar('a'));
    expect(llegan(ensayo, 'documentos')).not.toContain('caido');
  });

  it('un objeto puede salir solo en algunos momentos', () => {
    const url = 'https://x/huevo.webp', e = hacer(dos,
      { tipo: 'poner-pieza', escenaId: 's', pieza: { piezaId: 'huevo', url, nombre: 'Huevo', x: 1, y: 1, ancho: 1, alto: 1, momentos: ['b'] } },
      { tipo: 'poner-pieza', escenaId: 's', pieza: { piezaId: 'nido', url, nombre: 'Nido', x: 1, y: 1, ancho: 1, alto: 1 } });
    expect(llegan(e, 'fichas')).toEqual(['nido']);
    expect(llegan(hacer(e, cambiar('b')), 'fichas')).toEqual(['huevo', 'nido']);
    expect(llegan(hacer(e, { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { momentos: [] } }), 'fichas')).toEqual(['huevo', 'nido']);
    expect(() => hacer(e, { tipo: 'editar-pieza', piezaId: 'huevo', cambios: { momentos: ['zz'] } })).toThrow('ya no existe');
    // Al borrar su único momento se va con él
    expect(hacer(e, { tipo: 'borrar-momento', momentoId: 'b' }).fichas?.map((f) => f.id)).toEqual(['nido']);
    // Y si se borra el otro, sale siempre
    const f = hacer(e, cambiar('b'), { tipo: 'borrar-momento', momentoId: 'a' });
    expect(f.fichas?.find((x) => x.id === 'huevo')?.pieza).toEqual({ url, nombre: 'Huevo' });
  });

  it('al quedar uno, la escena vuelve a ser normal; el que está puesto no se borra', () => {
    expect(() => hacer(dos, { tipo: 'borrar-momento', momentoId: 'a' })).toThrow('está puesto');
    const e = hacer(dos, { tipo: 'borrar-momento', momentoId: 'b' });
    expect(momentosDe(e, 's')).toEqual([]);
    expect(escena(e, 's')).not.toHaveProperty('momento');
  });

  it('la copia de una escena se lleva sus momentos, y borrarla los borra', () => {
    const url = 'https://x/h.webp', e = hacer(dos, { tipo: 'poner-pieza', escenaId: 's', pieza: { piezaId: 'h', url, nombre: 'H', x: 1, y: 1, ancho: 1, alto: 1, momentos: ['a'] } }, { tipo: 'duplicar-escena', escenaId: 's', copiaId: 'c' });
    const suyos = momentosDe(e, 'c');
    expect(suyos.map((m) => m.nombre)).toEqual(['Al principio', 'Caído']);
    expect(escena(e, 'c')?.momento).toBe(suyos[0].id);
    expect(e.fichas?.find((f) => f.escenaId === 'c')?.pieza?.momentos).toEqual([suyos[0].id]);
    const b = hacer(e, { tipo: 'borrar-escena', escenaId: 's' });
    expect(momentosDe(b, 's')).toEqual([]);
    expect(momentosDe(b, 'c')).toHaveLength(2);
  });

  it('las demás escenas y los encuentros preparados no se los llevan por delante', () => {
    const e = hacer(dos, { tipo: 'guardar-preparado', preparadoId: 'p', nombre: 'Lobos', datos: { criaturas: [] } },
      { tipo: 'crear-escena', escenaId: 'otra', nombre: 'Otra' }, { tipo: 'ordenar-escenas', orden: ['otra', 's'] }, { tipo: 'borrar-preparado', preparadoId: 'p' });
    expect(momentosDe(e, 's')).toHaveLength(2);
  });
});

describe('la imagen de un momento', () => {
  const cuad = (e: Estado) => { const m = momento(e, 'b')!; return cuadriculaDe(m, e.documentos?.find((d) => d.id === m.mapaId)); };
  const con = (ajuste: CuerpoAccion[], doc: ReturnType<typeof mapa>) => hacer(sala, ...ajuste, { tipo: 'crear-momento', escenaId: 's', momentoId: 'b', inicialId: 'a', nombre: 'B', documento: doc });
  const ajuste: CuerpoAccion = { tipo: 'editar-escena', escenaId: 's', cambios: { cuadricula: { px: 50, dx: 10, dy: 4, color: 'blanco' } } };

  it('con el doble de resolución, cada casilla cae en el mismo sitio del dibujo', () => {
    expect(cuad(con([ajuste], mapa('doble', 2800, 2000)))).toMatchObject({ px: 100, dx: 20, dy: 8, color: 'blanco' });
    // También si la medida salía de la de siempre y no de la escena
    expect(cuad(con([], mapa('doble', 2800, 2000)))).toMatchObject({ px: 140 });
  });
  it('si es de otra forma, manda su propia medida', () => {
    expect(cuad(con([ajuste], mapa('otro', 900, 1600, 90)))).toMatchObject({ px: 90, dx: 0, color: 'blanco' });
  });
  it('cambiarla en el que está puesto cambia la escena', () => {
    const e = hacer(dos, { tipo: 'editar-momento', momentoId: 'a', nombre: 'Entero', documento: mapa('hd', 2800, 2000) });
    expect(escena(e, 's')).toMatchObject({ mapaId: 'hd', cuadricula: { px: 140 } });
    expect(momento(e, 'a')?.nombre).toBe('Entero');
  });
});

describe('lo que se repasó', () => {
  it('cambiar la imagen de un momento ya enseñado no la destripa: la nueva espera a que se enseñe', () => {
    const vuelto = hacer(dos, cambiar('b'), cambiar('a'));
    expect(llegan(vuelto, 'documentos')).toContain('caido');
    const e = hacer(vuelto, { tipo: 'editar-momento', momentoId: 'b', documento: mapa('ardiendo') });
    expect(llegan(e, 'documentos')).not.toContain('ardiendo');
    expect(llegan(hacer(e, cambiar('b')), 'documentos')).toContain('ardiendo');
    // También por el camino de la escena, y sin tocar los que solo cambian de nombre
    const f = hacer(vuelto, { tipo: 'guardar-documento', documento: mapa('hundido') }, { tipo: 'editar-escena', escenaId: 'b', cambios: { mapaId: 'hundido' } });
    expect(llegan(f, 'documentos')).not.toContain('hundido');
    expect(llegan(hacer(vuelto, { tipo: 'editar-momento', momentoId: 'b', nombre: 'Roto' }), 'documentos')).toContain('caido');
  });
  it('el que sale de copia se lleva los objetos que solo salían en el de ahora', () => {
    const p = { piezaId: 'huevo', url: 'https://x/h.webp', nombre: 'Huevo', x: 1, y: 1, ancho: 1, alto: 1 };
    const e = hacer(dos, { tipo: 'poner-pieza', escenaId: 's', pieza: { ...p, momentos: ['a'] } }, { tipo: 'poner-pieza', escenaId: 's', pieza: { ...p, piezaId: 'roca', momentos: ['b'] } },
      { tipo: 'crear-momento', escenaId: 's', momentoId: 'c', inicialId: 'i', nombre: 'C' });
    expect(e.fichas?.find((f) => f.id === 'huevo')?.pieza?.momentos).toEqual(['a', 'c']);
    expect(e.fichas?.find((f) => f.id === 'roca')?.pieza?.momentos).toEqual(['b']);
  });
});

describe('quién y hasta dónde', () => {
  it('solo el Máster, y se deshace con su nombre', () => {
    for (const c of [{ tipo: 'crear-momento', escenaId: 's', momentoId: 'c', inicialId: 'i', nombre: 'C' }, cambiar('b'), { tipo: 'editar-momento', momentoId: 'b', nombre: 'X' }, { tipo: 'borrar-momento', momentoId: 'b' }] as CuerpoAccion[]) {
      expect(motivoAccion(dos, { ...c, quien: jug })).toBeTruthy();
      expect(DESHACIBLES.has(c.tipo)).toBe(true);
    }
    expect(nombreDeshacer(dos, cambiar('b'))).toBe('Cambiar el mapa a Caído');
  });
  it('tiene un tope y no repite ids', () => {
    const crear = (n: number): CuerpoAccion => ({ tipo: 'crear-momento', escenaId: 's', momentoId: `n${n}`, inicialId: 'i', nombre: `N${n}` });
    expect(() => hacer(dos, { ...crear(1), momentoId: 'a' } as CuerpoAccion)).toThrow('ya existe');
    const lleno = hacer(dos, ...Array.from({ length: MOMENTOS_MAX - 2 }, (_, i) => crear(i)));
    expect(() => hacer(lleno, crear(99))).toThrow(`${MOMENTOS_MAX}`);
  });
});
