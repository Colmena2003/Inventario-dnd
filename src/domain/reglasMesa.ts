// Las reglas de mesa del tablero (B1, M-1f): lo que depende del gusto del Máster y no de la edición. Se eligen en el
// asistente de campaña (paso «Reglas de la mesa») y en Ajustes › Reglas de la partida, cada opción con un ejemplo
// animado (diseno/Tablero.dc.html §3). Se guardan en party.reglas.mesa; lo que falte vale lo de por defecto.
// Las del tablero: diagonales y plantillas de área. Además, elegidas por la dueña el 2026-11-30: golpes críticos y
// descansos (Guía del Máster). Estas dos las aplica el motor de reglas del Cofre (acciones.ts y los dados), que es del
// otro ordenador: hasta que las use, la pantalla avisa (`aplicada: false`). Flanqueo, PV de monstruos, iniciativa por
// grupos y carga variante: no entran. Puro.

import type { Estado } from './tipos';

/** Cuánto cuesta una casilla en diagonal: siempre 5 pies (Manual del jugador) o 5-10-5 alternas (Guía del Máster). */
export type ReglaDiagonal = '5' | '5-10-5';
/** Qué casillas toca un área: las de centro cubierto, las cubiertas al menos a medias o cualquiera que toque. */
export type ReglaPlantilla = 'centro' | 'mitad' | 'cualquiera';
/** El daño de un golpe crítico: los dados dos veces (Manual del jugador) o el máximo de los dados más una tirada. */
export type ReglaCritico = 'doblar' | 'maximo';
/** Cuánto duran los descansos (Guía del Máster): normales, heroicos (más cortos) o realistas (más largos). */
export type ReglaDescanso = 'normal' | 'heroico' | 'realista';

/**
 * Los empates de iniciativa. El reglamento (2014 y 2024) los deja al Máster y a los jugadores; muchas mesas usan la DES.
 * 'des': gana el de más DES y, si siguen empatados, los personajes. 'personajes': los personajes antes que las criaturas
 * y, entre iguales, la DES. En los dos casos el Máster puede reordenarlos a mano.
 */
export type ReglaEmpate = 'des' | 'personajes';
/**
 * Qué puede cambiar un jugador de la iniciativa de su personaje cuando ya la tiene puesta (tirar la primera vez, siempre):
 * 'antes', corregirla o repetirla hasta que empieza el combate; 'siempre', también durante el combate; 'nunca', solo la
 * cambia el Máster. El Máster puede siempre.
 */
export type ReglaIniciativaJugadores = 'antes' | 'siempre' | 'nunca';

/** Qué ven los jugadores de la vida de los monstruos (vidaToken.ts, ModoVida): el velo a cuartos, todo o nada (M-2). */
export type ReglaVidaMonstruos = 'barra' | 'cifras' | 'oculta';

export interface ReglasMesa {
  diagonales?: ReglaDiagonal;
  plantillas?: ReglaPlantilla;
  critico?: ReglaCritico;
  descansos?: ReglaDescanso;
  vidaMonstruos?: ReglaVidaMonstruos;
  defensasMonstruos?: ReglaDefensasMonstruos;
  empateIniciativa?: ReglaEmpate;
  iniciativaJugadores?: ReglaIniciativaJugadores;
  rehacerNiveles?: ReglaRehacerNiveles;
  /** Las monedas cuentan para la carga (50 monedas = 1 libra). Apagada por defecto (la dueña, 2026-12-11). */
  monedasPesan?: ReglaMonedasPesan;
  /** Quién ve lo que tira el Máster desde la hoja de un personaje (tiradasHoja.ts). */
  tiradasMaster?: ReglaTiradasMaster;
}

/** Quién puede bajar de nivel a un personaje o cambiar lo que eligió al subir: solo el Máster o también quien lo lleva. */
export type ReglaRehacerNiveles = 'master' | 'jugador';

/** Las tiradas que hace el Máster por un personaje, desde su hoja: a la vista de la mesa o solo para él. */
export type ReglaTiradasMaster = 'visibles' | 'ocultas';

/** Si las monedas pesan (50 = 1 libra, 0,45 kg) o no. */
export type ReglaMonedasPesan = 'no' | 'si';

/** Qué saben los jugadores de las defensas de los monstruos (fichaCriatura.ts): las vulnerabilidades, nunca. */
export type ReglaDefensasMonstruos = 'visibles' | 'ocultas';

export const REGLAS_MESA_DEFECTO: Required<ReglasMesa> = { diagonales: '5', plantillas: 'centro', critico: 'doblar', descansos: 'normal', vidaMonstruos: 'barra', defensasMonstruos: 'visibles', rehacerNiveles: 'master', empateIniciativa: 'des', iniciativaJugadores: 'antes', monedasPesan: 'no', tiradasMaster: 'visibles' };

/** Las reglas que aún no aplica la app (las del Cofre: «pide al Cofre» en docs/hoja-de-ruta/ESTADO-MESA.md). */
export const REGLAS_SIN_APLICAR: ReadonlySet<keyof ReglasMesa> = new Set<keyof ReglasMesa>([]);

/** Las opciones de cada regla, en el orden en que se enseñan (la primera, la de por defecto). */
export const OPCIONES_REGLAS_MESA = {
  diagonales: [
    { id: '5', nombre: 'Siempre 5 pies', texto: 'Como en el Manual del jugador: cada casilla cuesta lo mismo.' },
    { id: '5-10-5', nombre: '5-10-5, alternas', texto: 'Regla opcional de la Guía del Máster: la segunda diagonal cuesta 10.' },
  ],
  plantillas: [
    { id: 'centro', nombre: 'El centro de la casilla', texto: 'Cuenta si el área cubre su centro.' },
    { id: 'mitad', nombre: 'Al menos la mitad', texto: 'Cuenta si el área cubre media casilla o más.' },
    { id: 'cualquiera', nombre: 'Cualquier parte', texto: 'Basta con que el área toque la casilla.' },
  ],
  critico: [
    { id: 'doblar', nombre: 'Doblar los dados', texto: 'Como en el Manual del jugador: se tiran los dados de daño dos veces.' },
    { id: 'maximo', nombre: 'Máximo + tirada', texto: 'Una tanda de dados vale su máximo y la otra se tira: los críticos pegan más.' },
  ],
  descansos: [
    { id: 'normal', nombre: 'Normales', texto: 'Descanso corto de 1 hora y largo de 8 horas.' },
    { id: 'heroico', nombre: 'Heroicos', texto: 'Corto de 5 minutos y largo de 1 hora: para campañas de mucha acción.' },
    { id: 'realista', nombre: 'Realistas', texto: 'Corto de 8 horas y largo de 7 días: el viaje y el descanso pesan.' },
  ],
  vidaMonstruos: [
    { id: 'barra', nombre: 'Solo la barra', texto: 'El velo a cuartos, sin cifras: se ve si está herido o casi muerto, no cuánto.' },
    { id: 'cifras', nombre: 'La barra y los puntos de golpe', texto: 'El velo exacto y las cifras: se sabe lo que le queda.' },
    { id: 'oculta', nombre: 'Nada', texto: 'Ni velo ni cifras: el Máster lo cuenta. Caído sí se ve.' },
  ],
  defensasMonstruos: [
    { id: 'visibles', nombre: 'Resistencias e inmunidades a la vista', texto: 'Los jugadores ven en el token a qué resiste o es inmune. Las vulnerabilidades, solo el Máster.' },
    { id: 'ocultas', nombre: 'Todo oculto', texto: 'Los jugadores lo descubren pegando: ni resistencias ni inmunidades a la vista.' },
  ],
  rehacerNiveles: [
    { id: 'master', nombre: 'Solo el Máster', texto: 'Bajar de nivel o cambiar lo elegido en uno anterior lo hace el Máster.' },
    { id: 'jugador', nombre: 'También quien lo lleva', texto: 'Cada jugador puede rehacer los niveles de su personaje.' },
  ],
  empateIniciativa: [
    { id: 'des', nombre: 'Más Destreza primero', texto: 'Con el mismo número, va antes el de más DES; si siguen igual, los personajes. El Máster puede reordenarlos.' },
    { id: 'personajes', nombre: 'Los personajes primero', texto: 'Con el mismo número, los personajes van antes que las criaturas; entre iguales, la DES.' },
  ],
  iniciativaJugadores: [
    { id: 'antes', nombre: 'Hasta que empieza el combate', texto: 'Cada jugador tira y puede corregir o repetir su iniciativa hasta empezar. Luego, solo el Máster.' },
    { id: 'siempre', nombre: 'También en combate', texto: 'Cada jugador puede corregir su iniciativa en cualquier momento. El cambio cuenta desde la ronda siguiente.' },
    { id: 'nunca', nombre: 'Solo la primera tirada', texto: 'Cada jugador tira una vez; cualquier corrección la hace el Máster.' },
  ],
  tiradasMaster: [
    { id: 'visibles', nombre: 'A la vista', texto: 'Salen en el registro de todos, con «Tirada por el Máster».' },
    { id: 'ocultas', nombre: 'Solo el Máster', texto: 'Lo que tira por un personaje desde su hoja solo lo ve él.' },
  ],
  monedasPesan: [
    { id: 'no', nombre: 'No pesan', texto: 'Las monedas de la bolsa no cuentan para la carga.' },
    { id: 'si', nombre: 'Sí pesan', texto: 'Cada 50 monedas pesan 1 libra (0,45 kg) y cuentan para la carga de quien las lleva.' },
  ],
} as const satisfies { [K in keyof ReglasMesa]-?: readonly { id: NonNullable<ReglasMesa[K]>; nombre: string; texto: string }[] };

export const reglasMesaDe = (e: Estado): Required<ReglasMesa> => ({ ...REGLAS_MESA_DEFECTO, ...(e.party.reglas?.mesa ?? {}) });

/** Por qué no valen estas reglas (null si valen). */
export function motivoReglasMesa(r: ReglasMesa): string | null {
  for (const k of Object.keys(r) as (keyof ReglasMesa)[]) {
    const opciones = OPCIONES_REGLAS_MESA[k] as readonly { id: string }[] | undefined;
    if (!opciones) return 'Esa regla de mesa no existe';
    if (r[k] !== undefined && !opciones.some((o) => o.id === r[k])) return 'Esa opción de la regla de mesa no existe';
  }
  return null;
}

/** Por qué no puede rehacer niveles quien mira (null si puede): el Máster siempre; quien lo lleva, si la mesa lo deja. */
export function motivoRehacer(e: Estado, esDm: boolean): string | null {
  if (esDm || reglasMesaDe(e).rehacerNiveles === 'jugador') return null;
  return 'Bajar de nivel o cambiar lo elegido lo hace el Máster. Puede dejártelo en Ajustes › Reglas de la partida.';
}

// ── Críticos y descansos (los aplica el Cofre: dados.ts, ataqueCriatura.ts, uso.ts y acciones.ts) ──

/** Lo que dura un descanso según la regla, en segundos. */
export function segundosDescanso(regla: ReglaDescanso, tipo: 'corto' | 'largo'): number {
  const h = 3600;
  if (regla === 'heroico') return tipo === 'corto' ? 5 * 60 : h;
  if (regla === 'realista') return tipo === 'corto' ? 8 * h : 7 * 24 * h;
  return tipo === 'corto' ? h : 8 * h;
}

/** «Una hora de pausa.», «Siete días.»: lo que dura un descanso, para la ventana de descanso. */
export function textoDescanso(regla: ReglaDescanso, tipo: 'corto' | 'largo'): string {
  const textos: Record<ReglaDescanso, [string, string]> = {
    normal: ['Una hora de pausa.', 'Ocho horas.'],
    heroico: ['Cinco minutos de pausa.', 'Una hora.'],
    realista: ['Ocho horas de pausa.', 'Siete días.'],
  };
  return textos[regla][tipo === 'corto' ? 0 : 1];
}

/** El daño de los dados de un crítico: `tiradas` son los dados tirados de la primera tanda y `segunda` los de la otra. */
export function danoCritico(regla: ReglaCritico, caras: number, tiradas: number[], segunda: number[]): number {
  const suma = (l: number[]) => l.reduce((a, b) => a + b, 0);
  return regla === 'maximo' ? tiradas.length * caras + suma(segunda) : suma(tiradas) + suma(segunda);
}

// ── Distancias en la cuadrícula ───────────────────────────────────

/**
 * Los pies que cuesta ir de una casilla a otra que está `dx` casillas a un lado y `dy` al otro, en línea recta por la
 * cuadrícula (las diagonales primero). Con '5-10-5', una de cada dos diagonales cuesta 10. `diagonalesPrevias`: las
 * que ya se llevan en este movimiento (la cuenta sigue al medir por tramos).
 */
export function piesEntreCasillas(dx: number, dy: number, regla: ReglaDiagonal, diagonalesPrevias = 0): number {
  const a = Math.abs(Math.round(dx)), b = Math.abs(Math.round(dy));
  const diag = Math.min(a, b), recto = Math.max(a, b) - diag;
  if (regla === '5') return (diag + recto) * 5;
  // Las diagonales pares de la cuenta total (2.ª, 4.ª…) cuestan 10
  const pares = Math.floor((diagonalesPrevias + diag) / 2) - Math.floor(diagonalesPrevias / 2);
  return (diag + recto) * 5 + pares * 5;
}

// ── Plantillas de área ────────────────────────────────────────────

/** Un área en píxeles del mapa. De momento la esfera/cilindro (círculo); el resto llega con B5. */
export interface AreaCirculo { tipo: 'circulo'; cx: number; cy: number; r: number }

/** Las casillas (columna, fila) que toca un área, según la regla. `px`, `dx`, `dy`: la cuadrícula de la escena. */
export function casillasEnArea(area: AreaCirculo, regla: ReglaPlantilla, g: { px: number; dx?: number; dy?: number }): [number, number][] {
  const { px } = g, ox = g.dx ?? 0, oy = g.dy ?? 0;
  const dentro = (x: number, y: number) => (x - area.cx) ** 2 + (y - area.cy) ** 2 <= area.r ** 2 + 1e-9;
  const c0 = Math.floor((area.cx - area.r - ox) / px), c1 = Math.floor((area.cx + area.r - ox) / px);
  const f0 = Math.floor((area.cy - area.r - oy) / px), f1 = Math.floor((area.cy + area.r - oy) / px);
  const res: [number, number][] = [];
  for (let f = f0; f <= f1; f++) {
    for (let c = c0; c <= c1; c++) {
      const x0 = ox + c * px, y0 = oy + f * px;
      let toca: boolean;
      if (regla === 'centro') toca = dentro(x0 + px / 2, y0 + px / 2);
      else if (regla === 'cualquiera') {
        // El punto de la casilla más cercano al centro del círculo (y que no sea solo rozar el borde)
        const nx = Math.min(Math.max(area.cx, x0), x0 + px), ny = Math.min(Math.max(area.cy, y0), y0 + px);
        toca = (nx - area.cx) ** 2 + (ny - area.cy) ** 2 < area.r ** 2 - 1e-9;
      } else {
        // Al menos la mitad: se cuenta en una rejilla de 10 × 10 puntos dentro de la casilla
        let n = 0;
        for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) if (dentro(x0 + (i + 0.5) * px / 10, y0 + (j + 0.5) * px / 10)) n++;
        toca = n >= 50;
      }
      if (toca) res.push([c, f]);
    }
  }
  return res;
}
