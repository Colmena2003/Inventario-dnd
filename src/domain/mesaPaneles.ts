// El esqueleto de la Mesa (docs/vtt/ANALISIS.md, A5.1): el lienzo del tablero en medio y, alrededor, paneles que se
// pliegan: la iniciativa arriba, las herramientas del tablero a la izquierda, el grupo y el diario a la derecha y la
// barra de mano abajo (A5.9). Cada navegador recuerda cuáles tiene abiertos; no es de la campaña ni viaja a nadie.
// Aquí solo lo puro: qué hay, cómo se lee lo guardado y cuánto sitio le queda al lienzo.

export type PanelMesa = 'iniciativa' | 'herramientas' | 'grupo' | 'diario' | 'barra';
export type Paneles = Record<PanelMesa, boolean>;

export const PANELES: { id: PanelMesa; titulo: string; lado: 'arriba' | 'izquierda' | 'derecha' | 'abajo' }[] = [
  { id: 'iniciativa', titulo: 'Iniciativa', lado: 'arriba' },
  { id: 'herramientas', titulo: 'Herramientas', lado: 'izquierda' },
  { id: 'grupo', titulo: 'Grupo', lado: 'derecha' },
  { id: 'diario', titulo: 'Diario', lado: 'derecha' },
  { id: 'barra', titulo: 'Barra de mano', lado: 'abajo' },
];

/** La primera vez: todo abierto menos el diario, que es para leer con calma. */
export const PANELES_INICIALES: Paneles = { iniciativa: true, herramientas: true, grupo: true, diario: false, barra: true };

/** Lo guardado en el navegador; si falta, está roto o es de otra versión, lo de por defecto campo a campo. */
export function leerPaneles(texto: string | null | undefined): Paneles {
  let datos: unknown = null;
  try { datos = texto ? JSON.parse(texto) : null; } catch { datos = null; }
  const r: Paneles = { ...PANELES_INICIALES };
  if (datos && typeof datos === 'object' && !Array.isArray(datos)) {
    for (const p of PANELES) {
      const v = (datos as Record<string, unknown>)[p.id];
      if (typeof v === 'boolean') r[p.id] = v;
    }
  }
  return r;
}

export const alternarPanel = (p: Paneles, id: PanelMesa): Paneles => ({ ...p, [id]: !p[id] });

/** Medidas en píxeles de la Mesa (pantalla de 1920 × 1080, como el resto de la app). Plegado, cada panel deja su asa. */
export const MEDIDAS = {
  iniciativa: { abierto: 112, plegado: 30 },
  herramientas: { abierto: 64, plegado: 30 },
  derecha: { abierto: 300, plegado: 30 },
  barra: { abierto: 132, plegado: 30 },
} as const;

/**
 * En tableta y móvil (A5.3, lienzo compacto): la iniciativa más baja, la barra más alta (botones de 48 px y la ficha
 * corta) y la columna de la derecha se abre por encima del lienzo en vez de quitarle sitio: solo reserva su asa.
 */
export const MEDIDAS_COMPACTO = {
  // Las asas, de 40: que se puedan tocar con el dedo
  iniciativa: { abierto: 128, plegado: 40 },
  herramientas: { abierto: 64, plegado: 40 },
  derecha: { abierto: 40, plegado: 40 },
  barra: { abierto: 184, plegado: 40 },
} as const;
/** Lo que ocupa la columna de la derecha, abierta por encima del lienzo, en compacto. */
export const ANCHO_DERECHA_COMPACTO = 300;

/**
 * Lo que ocupa cada lado alrededor del lienzo. La columna de la derecha (grupo y diario) solo se pliega del todo si
 * los dos están cerrados.
 */
export function margenesLienzo(p: Paneles, compacto = false): { arriba: number; izquierda: number; derecha: number; abajo: number } {
  const md = compacto ? MEDIDAS_COMPACTO : MEDIDAS;
  const m = (abierto: boolean, x: { abierto: number; plegado: number }) => (abierto ? x.abierto : x.plegado);
  return {
    arriba: m(p.iniciativa, md.iniciativa),
    izquierda: m(p.herramientas, md.herramientas),
    derecha: m(p.grupo || p.diario, md.derecha),
    abajo: m(p.barra, md.barra),
  };
}
