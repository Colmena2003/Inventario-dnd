import { describe, expect, it } from 'vitest';
import { calibrar, casillasQueAbarca, motivoReferencia, zonaDe, type Referencia } from './alineacion';

// Un mapa de 1460 × 1020 con casillas de 73,4 px y las líneas movidas 12 y 30 px (el de la campaña de prueba «Tiana»)
const MAPA = { ancho: 1460, alto: 1020 };
const PX = 73.4, DX = 12, DY = 30;
/** Un rectángulo de línea a línea que empieza en la línea (i, j) y abarca nx × ny casillas, con un temblor de mano. */
const ref = (i: number, j: number, nx: number, ny: number, temblor = 0): Referencia => ({
  x: DX + i * PX + temblor, y: DY + j * PX - temblor, ancho: nx * PX - temblor, alto: ny * PX + temblor, nx, ny,
});

describe('alinear con varias referencias', () => {
  it('con una sola casilla mal medida, el error crece por el mapa; con varias referencias, casa en todas partes', () => {
    // Una casilla marcada a mano con un píxel de más: 74,4 en vez de 73,4
    const una = calibrar([{ ...ref(0, 0, 1, 1), ancho: PX + 1, alto: PX + 1 }], MAPA)!;
    const lineaLejana = (c: { px: number; dx: number }) => Math.abs(c.dx + 19 * c.px - (DX + 19 * PX));
    expect(lineaLejana(una.cuadricula)).toBeGreaterThan(15);
    // Cinco referencias de varias casillas, cada una con su temblor, repartidas por el mapa
    const varias = calibrar([ref(0, 0, 4, 3, 1), ref(15, 0, 4, 3, -1), ref(7, 5, 5, 3, 0.5), ref(0, 9, 4, 3, -0.5), ref(15, 9, 4, 3, 1)], MAPA)!;
    expect(lineaLejana(varias.cuadricula)).toBeLessThan(1.5);
    expect(varias.cuadricula.px).toBeCloseTo(PX, 0);
    expect(varias.cuadricula.dx).toBeCloseTo(DX, 0);
    expect(varias.cuadricula.dy).toBeCloseTo(DY, 0);
    expect(varias.buena).toBe(true);
    expect(varias.avisos).toEqual([]);
  });

  it('dice qué zonas faltan por comprobar', () => {
    const c = calibrar([ref(0, 0, 4, 3)], MAPA)!;
    expect(c.zonas.arribaIzq).toBe(true);
    expect(c.zonas.abajoDcha).toBe(false);
    expect(c.buena).toBe(false);
    expect(c.avisos.join(' ')).toMatch(/Falta comprobar: arriba a la derecha, centro, abajo a la izquierda, abajo a la derecha/);
  });

  it('avisa si las casillas del dibujo no son cuadradas', () => {
    const r = (i: number, j: number) => ({ x: i * 80, y: j * 60, ancho: 4 * 80, alto: 3 * 60, nx: 4, ny: 3 });
    const c = calibrar([r(0, 0), r(14, 0), r(7, 7), r(0, 13), r(14, 13)], { ancho: 1440, alto: 960 })!;
    expect(c.pxAncho).toBe(80);
    expect(c.pxAlto).toBe(60);
    expect(c.buena).toBe(false);
    expect(c.avisos[0]).toMatch(/no parecen cuadradas/);
  });

  it('avisa si el dibujo no es regular (las casillas cambian de tamaño de una zona a otra)', () => {
    // A la izquierda casillas de 70; a la derecha, de 76
    const c = calibrar([
      { x: 0, y: 0, ancho: 280, alto: 280, nx: 4, ny: 4 },
      { x: 1100, y: 0, ancho: 304, alto: 304, nx: 4, ny: 4 },
      { x: 0, y: 700, ancho: 280, alto: 280, nx: 4, ny: 4 },
      { x: 1100, y: 700, ancho: 304, alto: 304, nx: 4, ny: 4 },
    ], { ancho: 1400, alto: 1000 })!;
    expect(c.desvioMax).toBeGreaterThan(5);
    expect(c.avisos.join(' ')).toMatch(/no es regular/);
  });

  it('da igual hacia dónde se arrastre el rectángulo', () => {
    const a = calibrar([ref(2, 2, 3, 3)], MAPA)!;
    const r = ref(2, 2, 3, 3);
    const b = calibrar([{ ...r, x: r.x + r.ancho, y: r.y + r.alto, ancho: -r.ancho, alto: -r.alto }], MAPA)!;
    expect(b.cuadricula).toEqual(a.cuadricula);
  });

  it('una sola casilla sigue valiendo como antes', () => {
    const c = calibrar([{ x: 30, y: 40, ancho: 100, alto: 100, nx: 1, ny: 1 }], { ancho: 1000, alto: 1000 })!;
    expect(c.cuadricula).toEqual({ px: 100, dx: 30, dy: 40 });
  });

  it('sin referencias válidas no hay alineación', () => {
    expect(calibrar([], MAPA)).toBeNull();
    expect(calibrar([{ x: 0, y: 0, ancho: 5, alto: 5, nx: 1, ny: 1 }], MAPA)).toBeNull();
    expect(motivoReferencia({ x: 0, y: 0, ancho: 300, alto: 300, nx: 0, ny: 3 })).toMatch(/casillas enteras/);
  });

  it('adivina cuántas casillas abarca con la casilla de ahora', () => {
    expect(casillasQueAbarca({ ancho: 296, alto: -219 }, 73.4)).toEqual({ nx: 4, ny: 3 });
    expect(casillasQueAbarca({ ancho: 10, alto: 10 }, 73.4)).toEqual({ nx: 1, ny: 1 });
  });

  it('reparte el mapa en el centro y las cuatro esquinas', () => {
    expect(zonaDe(730, 510, 1460, 1020)).toBe('centro');
    expect(zonaDe(10, 10, 1460, 1020)).toBe('arribaIzq');
    expect(zonaDe(1450, 1010, 1460, 1020)).toBe('abajoDcha');
    expect(zonaDe(730, 50, 1460, 1020)).toBeNull();
  });
});
