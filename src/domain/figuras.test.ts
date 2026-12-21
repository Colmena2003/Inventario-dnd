// Figuras de color sobre el mapa (figuras.ts) y el color de las áreas de conjuro (areasMesa.ts), con las acciones.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { DESHACIBLES } from './deshacer';
import { escenasDe } from './escenas';
import { FIGURAS_MAX, motivoFigura, type FiguraMesa } from './figuras';
import { migrar } from './objetos';
import type { Estado } from './tipos';

const e0 = migrar(estadoInicial());
const pj = e0.personajes[0];
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj.id }, actor: 'Uno' };
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, 1000));
const e1 = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'Cripta', visible: true });
const figuras = (e: Estado) => escenasDe(e).find((x) => x.id === 'a')!.figuras;
const agua: FiguraMesa = { id: 'f1', f: 'rect', x: 6, y: 4, ancho: -3, alto: -2, color: '#3D7FB8', opacidad: 0.333, borde: true };

describe('Figuras de color', () => {
  it('se guardan limpias: rectángulo hacia abajo, color en minúsculas, opacidad en centésimas', () => {
    expect(figuras(hacer(e1, { tipo: 'figura-poner', escenaId: 'a', figura: agua }))).toEqual([
      { id: 'f1', f: 'rect', x: 3, y: 2, ancho: 3, alto: 2, color: '#3d7fb8', opacidad: 0.33, borde: true },
    ]);
  });

  it('valen las cuatro formas de la niebla; no un color raro, una opacidad fuera de rango ni «quita»', () => {
    expect(motivoFigura({ id: 'c', f: 'circulo', x: 1, y: 1, r: 2, color: '#ffffff', opacidad: 1 })).toBeNull();
    expect(motivoFigura({ id: 'p', f: 'poligono', p: [0, 0, 2, 0, 1, 2], color: '#ffffff', opacidad: 0.5 })).toBeNull();
    expect(motivoFigura({ id: 'b', f: 'pincel', p: [0, 0, 3, 3], r: 1, color: '#ffffff', opacidad: 0.5 })).toBeNull();
    expect(motivoFigura({ ...agua, color: 'azul' })).toMatch(/color/);
    expect(motivoFigura({ ...agua, opacidad: 0 })).toMatch(/opacidad/i);
    expect(motivoFigura({ ...agua, opacidad: 1.5 })).toMatch(/opacidad/i);
    expect(motivoFigura({ ...agua, quita: true } as never)).not.toBeNull();
    expect(motivoFigura({ ...agua, id: 'a b' })).not.toBeNull();
  });

  it('se editan (color, opacidad, borde), se borran una a una o todas, y se deshacen', () => {
    let e = hacer(e1, { tipo: 'figura-poner', escenaId: 'a', figura: agua });
    e = hacer(e, { tipo: 'figura-poner', escenaId: 'a', figura: { id: 'f2', f: 'circulo', x: 1, y: 1, r: 2, color: '#d0542f', opacidad: 0.6 } });
    e = hacer(e, { tipo: 'figura-editar', escenaId: 'a', figuraId: 'f1', cambios: { color: '#5F9A3A', opacidad: 0.8, borde: false } });
    expect(figuras(e)![0]).toMatchObject({ id: 'f1', color: '#5f9a3a', opacidad: 0.8 });
    expect(figuras(e)![0].borde).toBeUndefined();
    // Una opacidad fuera de rango se queda en el borde
    expect(figuras(hacer(e, { tipo: 'figura-editar', escenaId: 'a', figuraId: 'f2', cambios: { opacidad: 0 } }))![1].opacidad).toBe(0.05);
    expect(figuras(hacer(e, { tipo: 'figura-quitar', escenaId: 'a', figuraIds: ['f1'] }))!.map((f) => f.id)).toEqual(['f2']);
    expect(figuras(hacer(e, { tipo: 'figura-quitar', escenaId: 'a' }))).toBeUndefined();
    expect(DESHACIBLES.has('figura-poner') && DESHACIBLES.has('figura-editar') && DESHACIBLES.has('figura-quitar')).toBe(true);
  });

  it('solo las dibuja el Máster, y con un tope por escena', () => {
    expect(motivoAccion(e1, accion({ tipo: 'figura-poner', escenaId: 'a', figura: agua }, jug, 1000))).toMatch(/Máster/);
    let e = e1;
    for (let i = 0; i < FIGURAS_MAX; i++) e = hacer(e, { tipo: 'figura-poner', escenaId: 'a', figura: { ...agua, id: `f${i}` } });
    expect(() => hacer(e, { tipo: 'figura-poner', escenaId: 'a', figura: { ...agua, id: 'otra' } })).toThrow(/Como mucho/);
  });
});

describe('Color de las áreas de conjuro', () => {
  const area = { escenaId: 'a', plantilla: { forma: 'circulo' as const, c: { x: 5, y: 5 }, r: 4 }, forma: { forma: 'esfera', pies: 20 } as never, color: '#e9a64a' };
  const conArea = hacer(e1, { tipo: 'aplicar-efecto', ids: [pj.id], efecto: { id: 'ef-luna', nombre: 'Rayo de luna', modificadores: [], duracion: { tipo: 'indefinida' }, area } });
  const color = (e: Estado) => e.personajes.find((p) => p.id === pj.id)!.efectos!.find((x) => x.id === 'ef-luna')!.area!.color;

  it('lo cambia quien lanzó el conjuro o el Máster, y se deshace', () => {
    expect(color(hacer(conArea, { tipo: 'color-area', actorId: pj.id, efectoId: 'ef-luna', color: '#8A5BC4' }, jug))).toBe('#8a5bc4');
    expect(DESHACIBLES.has('color-area')).toBe(true);
    const otro = e0.personajes[1];
    expect(motivoAccion(conArea, accion({ tipo: 'color-area', actorId: pj.id, efectoId: 'ef-luna', color: '#8a5bc4' }, { rol: { tipo: 'jugador', personajeId: otro.id }, actor: 'Dos' }, 1000))).not.toBeNull();
  });

  it('no acepta un color que no sea #rrggbb', () => {
    expect(() => hacer(conArea, { tipo: 'color-area', actorId: pj.id, efectoId: 'ef-luna', color: 'url(x)' })).toThrow(/color/);
  });
});
