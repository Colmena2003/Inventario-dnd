// Figuras de color sobre el mapa (un trozo de B7 de docs/vtt/ANALISIS.md): el Máster dibuja un rectángulo, un círculo,
// un polígono o un trazo de pincel con un color de relleno y una opacidad, y queda encima del mapa como un filtro (agua,
// lava, una zona de magia, la luz de una hoguera). Con la opacidad alta tapa; con la baja tiñe. No esconde nada: lo que
// debe estar escondido va en la niebla o en la capa del Máster.
//
// Las formas son las de la niebla (niebla.ts: mismas medidas en casillas, misma limpieza y los mismos límites); cada
// figura lleva además su id, su color y su opacidad, y se puede cambiar o borrar después. Se guardan en la escena
// (`Escena.figuras`) en el orden en que se pintan (la última, encima). Puro.

import { limpiarTrazo, motivoTrazo, type FormaNiebla } from './niebla';

export type FiguraMesa = FormaNiebla & {
  id: string;
  /** «#rrggbb». */
  color: string;
  /** Del relleno, de 0.05 a 1. */
  opacidad: number;
  /** Con un borde del mismo color, opaco: marca el límite aunque el relleno sea casi transparente. */
  borde?: true;
};

export type CambiosFigura = Partial<Pick<FiguraMesa, 'color' | 'opacidad'>> & { borde?: boolean };

export const FIGURAS_MAX = 200;
export const OPACIDAD_MIN = 0.05;
/** Lo que se ofrece al empezar: un ámbar que tiñe sin tapar. */
export const FIGURA_INICIAL = { color: '#e0ba62', opacidad: 0.3, borde: true } as const;
/** Unos colores a mano en la paleta (agua, lava, veneno, magia, sombra, luz); cualquier otro, con el selector. */
export const COLORES_FIGURA = ['#3d7fb8', '#d0542f', '#5f9a3a', '#8a5bc4', '#14110f', '#f2e3b3'] as const;

const HEX = /^#[0-9a-f]{6}$/i;
const ID = /^[\w-]{1,60}$/;

/** Una opacidad válida, redondeada a centésimas. */
export const opacidadLimpia = (n: number) => Math.round(Math.max(OPACIDAD_MIN, Math.min(1, n)) * 100) / 100;

/** Por qué no vale esta figura (null si vale). */
export function motivoFigura(f: FiguraMesa | null | undefined): string | null {
  if (!f || typeof f !== 'object') return 'Esa figura no es válida';
  if (typeof f.id !== 'string' || !ID.test(f.id)) return 'Esa figura no es válida';
  if (typeof f.color !== 'string' || !HEX.test(f.color)) return 'Ese color no es válido';
  if (typeof f.opacidad !== 'number' || !Number.isFinite(f.opacidad) || f.opacidad < OPACIDAD_MIN || f.opacidad > 1) return 'La opacidad va del 5 al 100 %';
  if (f.borde !== undefined && f.borde !== true) return 'Esa figura no es válida';
  // La forma, con los mismos límites que la niebla (sin «quita»: una figura no destapa nada)
  if ((f as { quita?: unknown }).quita !== undefined) return 'Esa figura no es válida';
  const m = motivoTrazo(f);
  return m ? m.replace('trozo de niebla', 'figura') : null;
}

/** La figura tal como se guarda: la forma limpia (rectángulo hacia abajo y a la derecha, pincel simplificado). */
export function limpiarFigura(f: FiguraMesa): FiguraMesa {
  const forma = limpiarTrazo(f);
  return { ...forma, id: f.id, color: f.color.toLowerCase(), opacidad: opacidadLimpia(f.opacidad), ...(f.borde ? { borde: true as const } : {}) };
}

/** Las figuras con una más (al final: encima de las demás). */
export function conFigura(lista: readonly FiguraMesa[] | undefined, f: FiguraMesa): FiguraMesa[] {
  const m = motivoFigura(f);
  if (m) throw new Error(m);
  const actuales = lista ?? [];
  if (actuales.some((x) => x.id === f.id)) return [...actuales];
  if (actuales.length >= FIGURAS_MAX) throw new Error(`Como mucho ${FIGURAS_MAX} figuras por escena: borra alguna`);
  return [...actuales, limpiarFigura(f)];
}

/** Cambia el color, la opacidad o el borde de una figura. Si ya no está, no hace nada. */
export function editarFigura(lista: readonly FiguraMesa[] | undefined, id: string, c: CambiosFigura): FiguraMesa[] {
  if (c.color !== undefined && (typeof c.color !== 'string' || !HEX.test(c.color))) throw new Error('Ese color no es válido');
  if (c.opacidad !== undefined && (typeof c.opacidad !== 'number' || !Number.isFinite(c.opacidad))) throw new Error('La opacidad va del 5 al 100 %');
  if (c.borde !== undefined && typeof c.borde !== 'boolean') throw new Error('Esa figura no es válida');
  return (lista ?? []).map((f) => {
    if (f.id !== id) return f;
    const { borde: _b, ...resto } = f;
    const borde = c.borde ?? !!f.borde;
    return {
      ...resto, ...(c.color !== undefined ? { color: c.color.toLowerCase() } : {}),
      ...(c.opacidad !== undefined ? { opacidad: opacidadLimpia(c.opacidad) } : {}), ...(borde ? { borde: true as const } : {}),
    };
  });
}

/** Quita esas figuras (o todas, sin ids). */
export const quitarFiguras = (lista: readonly FiguraMesa[] | undefined, ids?: readonly string[]): FiguraMesa[] =>
  (ids ? (lista ?? []).filter((f) => !ids.includes(f.id)) : []);

/** «Rectángulo», «Círculo»… para la lista de la paleta. */
export const NOMBRE_FORMA: Record<FormaNiebla['f'], string> = { rect: 'Rectángulo', circulo: 'Círculo', poligono: 'Polígono', pincel: 'Trazo' };
