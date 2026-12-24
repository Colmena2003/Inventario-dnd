import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { cambiarMusica, loQueSuena, segundoActual, segundoDeEnlace, videoDeEnlace, type CambioMusica, type MusicaMesa } from './musica';
import { migrar } from './objetos';
import { repartir } from './tablas';
import type { Estado } from './tipos';

const base: Estado = migrar(estadoInicial());
const [pj1] = base.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const j1: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: pj1.nombre };
const hacer = (e: Estado, cambio: CambioMusica, fecha: number, q: Quien = dm) => aplicarAccion(e, accion({ tipo: 'musica', cambio } as CuerpoAccion, q, fecha));
const motivo = (e: Estado, cambio: CambioMusica, q: Quien) => motivoAccion(e, { tipo: 'musica', cambio, quien: q } as never);

/** Una lista «Taberna» con tres canciones. */
function conTaberna(): MusicaMesa {
  let m = cambiarMusica(undefined, { op: 'crear-lista', listaId: 'l1', nombre: '  Taberna  ' }, 0);
  for (const [i, v] of ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc'].entries()) {
    m = cambiarMusica(m, { op: 'anadir', listaId: 'l1', cancionId: `c${i + 1}`, video: v, titulo: `Canción ${i + 1}` }, 0);
  }
  return m;
}

describe('enlaces de YouTube', () => {
  it('saca el vídeo de todas las formas de enlace', () => {
    for (const enlace of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'youtube.com/watch?list=PL1&v=dQw4w9WgXcQ&t=30',
      'https://youtu.be/dQw4w9WgXcQ?si=abc',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://music.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      'dQw4w9WgXcQ',
    ]) expect(videoDeEnlace(enlace), enlace).toBe('dQw4w9WgXcQ');
  });
  it('no acepta lo que no es un vídeo de YouTube', () => {
    for (const enlace of ['', 'hola', 'https://vimeo.com/123456', 'https://www.youtube.com/watch?v=corto', 'https://www.youtube.com/@canal', 'https://evil.com/watch?v=dQw4w9WgXcQ']) {
      expect(videoDeEnlace(enlace), enlace).toBeNull();
    }
  });
  it('lee el segundo de inicio del enlace', () => {
    expect(segundoDeEnlace('https://youtu.be/dQw4w9WgXcQ?t=90')).toBe(90);
    expect(segundoDeEnlace('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s')).toBe(90);
    expect(segundoDeEnlace('https://youtu.be/dQw4w9WgXcQ')).toBe(0);
  });
});

describe('listas y canciones', () => {
  it('crea listas con nombre limpio y canciones en orden', () => {
    const m = conTaberna();
    expect(m.listas).toHaveLength(1);
    expect(m.listas[0].nombre).toBe('Taberna');
    expect(m.listas[0].canciones.map((c) => c.id)).toEqual(['c1', 'c2', 'c3']);
  });
  it('mueve una canción a otro puesto', () => {
    const m = cambiarMusica(conTaberna(), { op: 'mover', listaId: 'l1', cancionId: 'c3', a: 0 }, 0);
    expect(m.listas[0].canciones.map((c) => c.id)).toEqual(['c3', 'c1', 'c2']);
  });
  it('rechaza lo que no vale', () => {
    const m = conTaberna();
    expect(() => cambiarMusica(m, { op: 'crear-lista', listaId: 'l2', nombre: '   ' }, 0)).toThrow(/nombre/);
    expect(() => cambiarMusica(m, { op: 'crear-lista', listaId: 'l1', nombre: 'Otra' }, 0)).toThrow(/ya existe/);
    expect(() => cambiarMusica(m, { op: 'anadir', listaId: 'l1', cancionId: 'c9', video: 'no-vale', titulo: '' }, 0)).toThrow(/YouTube/);
    expect(() => cambiarMusica(m, { op: 'anadir', listaId: 'nada', cancionId: 'c9', video: 'aaaaaaaaaaa', titulo: '' }, 0)).toThrow(/ya no está/);
  });
  it('una canción sin nombre se queda con uno genérico', () => {
    const m = cambiarMusica(conTaberna(), { op: 'anadir', listaId: 'l1', cancionId: 'c4', video: 'ddddddddddd', titulo: ' ' }, 0);
    expect(m.listas[0].canciones[3].titulo).toBe('Canción de YouTube');
  });
});

describe('lo que suena', () => {
  it('poner marca desde cuándo suena y cada uno calcula por dónde va', () => {
    const m = cambiarMusica(conTaberna(), { op: 'poner', listaId: 'l1', cancionId: 'c2' }, 10_000);
    expect(loQueSuena(m)?.cancion.id).toBe('c2');
    expect(segundoActual(m.sonando!, 25_000)).toBe(15);
  });
  it('pausar se queda en su segundo y seguir continúa desde ahí', () => {
    let m = cambiarMusica(conTaberna(), { op: 'poner', listaId: 'l1', cancionId: 'c1' }, 0);
    m = cambiarMusica(m, { op: 'pausar', segundo: 42 }, 42_000);
    expect(segundoActual(m.sonando!, 999_000)).toBe(42);
    m = cambiarMusica(m, { op: 'seguir' }, 100_000);
    expect(m.sonando!.pausa).toBeUndefined();
    expect(segundoActual(m.sonando!, 110_000)).toBe(52);
  });
  it('siguiente y anterior dan la vuelta a la lista', () => {
    let m = cambiarMusica(conTaberna(), { op: 'poner', listaId: 'l1', cancionId: 'c3' }, 0);
    m = cambiarMusica(m, { op: 'siguiente' }, 1000);
    expect(m.sonando).toEqual({ listaId: 'l1', cancionId: 'c1', inicio: 1000 });
    m = cambiarMusica(m, { op: 'anterior' }, 2000);
    expect(m.sonando?.cancionId).toBe('c3');
  });
  it('al acabar una canción, solo la primera petición de «siguiente» cuenta', () => {
    let m = cambiarMusica(conTaberna(), { op: 'poner', listaId: 'l1', cancionId: 'c1' }, 0);
    m = cambiarMusica(m, { op: 'siguiente', trasDe: 'c1' }, 200_000);
    m = cambiarMusica(m, { op: 'siguiente', trasDe: 'c1' }, 200_500);
    expect(m.sonando).toEqual({ listaId: 'l1', cancionId: 'c2', inicio: 200_000 });
  });
  it('borrar la lista o la canción que suena la para', () => {
    const sonando = cambiarMusica(conTaberna(), { op: 'poner', listaId: 'l1', cancionId: 'c2' }, 0);
    expect(cambiarMusica(sonando, { op: 'quitar', listaId: 'l1', cancionId: 'c2' }, 0).sonando).toBeUndefined();
    expect(cambiarMusica(sonando, { op: 'quitar', listaId: 'l1', cancionId: 'c1' }, 0).sonando?.cancionId).toBe('c2');
    expect(cambiarMusica(sonando, { op: 'borrar-lista', listaId: 'l1' }, 0)).toEqual({ listas: [] });
  });
});

describe('la acción en la campaña', () => {
  it('solo el Máster pone la música', () => {
    expect(motivo(base, { op: 'crear-lista', listaId: 'l1', nombre: 'Taberna' }, dm)).toBeNull();
    expect(motivo(base, { op: 'crear-lista', listaId: 'l1', nombre: 'Taberna' }, j1)).toMatch(/Máster/);
  });
  it('se guarda en los ajustes de la campaña, que leen todos', () => {
    let e = hacer(base, { op: 'crear-lista', listaId: 'l1', nombre: 'Taberna' }, 1000);
    e = hacer(e, { op: 'anadir', listaId: 'l1', cancionId: 'c1', video: 'aaaaaaaaaaa', titulo: 'Fuego' }, 2000);
    e = hacer(e, { op: 'poner', listaId: 'l1', cancionId: 'c1' }, 3000);
    expect(e.party.musica?.sonando).toEqual({ listaId: 'l1', cancionId: 'c1', inicio: 3000 });
    const ajustes = repartir(e).find((f) => f.t === 'party' && f.id === 'ajustes');
    expect((ajustes?.d as { musica?: MusicaMesa }).musica?.listas[0].nombre).toBe('Taberna');
  });
  it('una campaña de antes, sin música, sigue igual', () => {
    expect(base.party.musica).toBeUndefined();
    expect(loQueSuena(base.party.musica)).toBeNull();
  });
});
