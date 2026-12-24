// Los cuadros que salen sobre el mapa no se salen de él (menús de fichas, cofres, botín…).
import { useLayoutEffect, type RefObject } from 'react';

/**
 * Lo que sale junto a una ficha (la barrita, el menú, los cuadros de altura, tamaño o criaturas) se queda siempre dentro
 * del mapa, como en Roll20 o Foundry: si se iba a salir por un borde, se corre lo justo hacia dentro. Va en píxeles de
 * pantalla, así que se pasa a los del mapa con lo que mide el cuadro de verdad (zoom de la cámara, 1 / zoom y lienzo).
 */
export function useDentroDelMapa(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    const mapa = el?.closest('.mesa-tv-mapa');
    const marco = mapa?.getBoundingClientRect();
    if (!el || !mapa || !marco) return;
    // El mapa sigue por debajo de la barra de mano y de su cresta: el final del hueco libre es donde empiezan ellas
    const suelo = Math.min(marco.bottom, ...[...mapa.parentElement!.querySelectorAll('.mesa-tv-barra, .bm-cresta')].map((x) => x.getBoundingClientRect().top));
    el.style.translate = '';
    const r = el.getBoundingClientRect();
    if (!r.width || !el.offsetWidth) return;
    const MARGEN = 8;
    // Tampoco debajo de la pestaña del Registro, pegada al borde derecho (con él abierto, la pestaña va a su izquierda)
    const derecha = Math.min(marco.right, document.querySelector('.chat-pestana')?.getBoundingClientRect().left ?? Infinity);
    const dx = r.right > derecha - MARGEN ? Math.max(derecha - MARGEN - r.right, marco.left + MARGEN - r.left) : r.left < marco.left + MARGEN ? marco.left + MARGEN - r.left : 0;
    const dy = r.bottom > suelo - MARGEN ? Math.max(suelo - MARGEN - r.bottom, marco.top + MARGEN - r.top) : r.top < marco.top + MARGEN ? marco.top + MARGEN - r.top : 0;
    if (!dx && !dy) return;
    const propia = Number.parseFloat(getComputedStyle(el).scale) || 1;
    const k = (el.offsetWidth * propia) / r.width;
    el.style.translate = `${dx * k}px ${dy * k}px`;
  });
}
