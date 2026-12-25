// La composición del tablero virtual (docs/vtt/ANALISIS.md, A5.1, rehecha a lo Baldur's Gate 3): el mapa ocupa toda
// la pantalla y lo demás va en sus bordes. La iniciativa solo aparece con combate; el grupo, en una columna a la
// izquierda, encima del mapa; la barra de mano, incrustada en el borde de abajo (se puede plegar); la navegación y las
// herramientas del mapa, en dos pestañas retráctiles que empiezan cerradas.
// Cada navegador recuerda lo suyo (la barra plegada, la cuadrícula); no es de la campaña ni viaja a nadie.
// Aquí solo lo puro: qué se guarda, cómo se lee y cuánto mide la barra.

export type PanelMesa = 'barra' | 'cuadricula';
export type Paneles = Record<PanelMesa, boolean>;

export const PANELES: { id: PanelMesa; titulo: string }[] = [
  { id: 'barra', titulo: 'Barra de mano' },
  { id: 'cuadricula', titulo: 'Cuadrícula' },
];

/** La primera vez: la barra abierta y la cuadrícula a la vista. */
export const PANELES_INICIALES: Paneles = { barra: true, cuadricula: true };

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

/**
 * Alto de la barra de mano en píxeles de diseño (pantalla de 1080 de alto): crece con las filas de su rejilla (1 a 5,
 * domain/barraMano.ts), casillas de 44 con 4 entre ellas. Plegada queda una franja con su asa.
 */
export const ALTO_BARRA = { borde: 24, casilla: 44, hueco: 4, plegada: 34 } as const;
/** En tableta y móvil (A5.3): una fila más arriba para el token y los botones, y el asa de 44 para el dedo. */
export const ALTO_BARRA_COMPACTO = { borde: 128, casilla: 44, hueco: 4, plegada: 44 } as const;

/** Lo que ocupa la barra de mano en el borde de abajo; el mapa llega hasta ella. `unaFila`: en un móvil apaisado, el token y los botones van al lado de la rejilla. */
export function altoBarra(p: Paneles, compacto = false, filas = 2, unaFila = false): number {
  const m = compacto ? ALTO_BARRA_COMPACTO : ALTO_BARRA;
  const n = Math.max(1, Math.min(5, Math.round(filas)));
  return p.barra ? (unaFila ? ALTO_BARRA.borde : m.borde) + n * m.casilla + (n - 1) * m.hueco : m.plegada;
}

/**
 * El orden de la iniciativa visto desde el turno actual, como en la cinta de arriba: primero quien actúa y luego los
 * que vienen; los que ya actuaron esta ronda pasan al final, tras la marca de la ronda siguiente (`vuelta`).
 * Sin turno (aún no empezó) o con un turno que no está en la lista, el orden tal cual.
 */
export function ordenDesdeTurno<T extends { id: string }>(orden: readonly T[], turno: string | null | undefined): { item: T; vuelta: boolean }[] {
  const i = turno ? orden.findIndex((x) => x.id === turno) : -1;
  if (i <= 0) return orden.map((item) => ({ item, vuelta: false }));
  return [...orden.slice(i).map((item) => ({ item, vuelta: false })), ...orden.slice(0, i).map((item) => ({ item, vuelta: true }))];
}
