import { describe, expect, it } from 'vitest';
import { abrirHoja, alFrente, cambiarHoja, cerrarHoja, encajar, estirar, filtrarHojas, HOJA_MAX, HOJA_MIN, leerHojas, SIN_HOJAS } from './ventanasHoja';

const L = { ancho: 1920, alto: 1080 };
const M = { x: 300, y: 100, w: 700, h: 700 };

describe('ventanas de las hojas de personaje', () => {
  it('se abren varias a la vez, sin taparse del todo, y abrir una ya abierta la trae delante', () => {
    let s = abrirHoja(abrirHoja(SIN_HOJAS, 'a', L), 'b', L);
    expect(s.orden).toEqual(['a', 'b']);
    expect(s.ventanas.a.marco.x).not.toBe(s.ventanas.b.marco.x);
    s = abrirHoja(s, 'a', L);
    expect(s.orden).toEqual(['b', 'a']);
    expect(alFrente(s, 'b').orden).toEqual(['a', 'b']);
  });

  it('la primera vez sale entre la línea de iniciativa y la barra de mano, y en un lienzo bajo no pasa del mínimo', () => {
    const m = abrirHoja(SIN_HOJAS, 'a', L).ventanas.a.marco;
    expect(m.y).toBeGreaterThanOrEqual(150);
    expect(m.y + m.h).toBeLessThanOrEqual(905);
    // Con varias a la vez, ninguna de las primeras llega a la barra de abajo
    const varias = ['a', 'b', 'c', 'd', 'e'].reduce((s, id) => abrirHoja(s, id, L), SIN_HOJAS);
    for (const v of Object.values(varias.ventanas)) expect(v.marco.y + v.marco.h).toBeLessThanOrEqual(L.alto - 176);
    expect(abrirHoja(SIN_HOJAS, 'a', { ancho: 1200, alto: 700 }).ventanas.a.marco.h).toBe(HOJA_MIN.h);
  });

  it('al estirar por un lado, el contrario no se mueve, ni al llegar al mínimo o al máximo', () => {
    const o = estirar(M, 'o', 5000, 0, L);
    expect(o.w).toBe(HOJA_MIN.w);
    expect(o.x + o.w).toBe(M.x + M.w);
    expect(estirar(M, 'e', 5000, 0, L)).toMatchObject({ x: M.x, w: HOJA_MAX.w });
    const n = estirar(M, 'n', 0, -5000, L);
    expect(n.y).toBeGreaterThanOrEqual(0);
    expect(n.y + n.h).toBe(M.y + M.h);
    expect(estirar(M, 'se', 40, -30, L)).toEqual({ x: 300, y: 100, w: 740, h: 670 });
    expect(estirar(M, 'e', 40, 90, L).h).toBe(M.h);
  });

  it('la cabecera siempre se puede coger, aunque la pantalla sea ahora más pequeña', () => {
    const m = encajar({ x: 5000, y: 5000, w: 1100, h: 960 }, { ancho: 900, alto: 700 });
    expect(m.x).toBeLessThan(900);
    expect(m.y).toBeLessThan(700);
    expect(m.w).toBeLessThanOrEqual(900);
  });

  it('minimizada y vuelta a abrir queda como estaba; cerrada, recuerda sitio, tamaño y pestaña', () => {
    let s = cambiarHoja(abrirHoja(SIN_HOJAS, 'a', L), 'a', { marco: M, pestana: 'tiradas' });
    s = cambiarHoja(s, 'a', { minimizada: true });
    s = cambiarHoja(s, 'a', { minimizada: false });
    expect(s.ventanas.a).toMatchObject({ marco: M, pestana: 'tiradas' });
    s = abrirHoja(leerHojas(JSON.stringify(cerrarHoja(s, 'a'))), 'a', L);
    expect(s.ventanas.a).toMatchObject({ marco: M, pestana: 'tiradas', abierta: true });
    // La pestaña es de cada jugador: otra hoja sale por la misma
    expect(abrirHoja(s, 'b', L).ventanas.b.pestana).toBe('tiradas');
  });

  it('se cierran las de quien ya no está, y lo guardado roto no rompe nada', () => {
    const s = abrirHoja(abrirHoja(SIN_HOJAS, 'a', L), 'b', L);
    expect(filtrarHojas(s, (id) => id !== 'a').orden).toEqual(['b']);
    expect(leerHojas('{{')).toEqual(SIN_HOJAS);
    expect(leerHojas(null)).toEqual(SIN_HOJAS);
    expect(leerHojas('{"ventanas":{"a":{"marco":{"x":"1"}}},"pestana":"nada"}')).toEqual(SIN_HOJAS);
  });
});
