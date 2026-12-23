// Mantener el dedo quieto es el clic derecho. Android ya manda el evento `contextmenu`; Safari en iPad no, así que sus
// menús (el token, un cofre del mapa, un objeto del inventario) no se podían abrir. Aquí se manda por él, una sola vez y
// para toda la web: quien ya escucha `contextmenu` no tiene que hacer nada.
import { useEffect } from 'react';

const ESPERA_MS = 550;
/** Lo que puede temblar el dedo, en píxeles, sin que sea arrastrar. */
const TEMBLOR = 9;

export function useMantenerDedo() {
  useEffect(() => {
    let vivo: { id: number; x: number; y: number; t: number } | null = null;
    let dedos = 0;
    const soltar = () => { if (vivo) window.clearTimeout(vivo.t); vivo = null; };
    const comerClic = () => {
      // Al levantar el dedo llegaría un clic que haría otra cosa (o cerraría el menú)
      const quitar = () => window.removeEventListener('click', comer, true);
      const comer = (e: MouseEvent) => { e.stopPropagation(); e.preventDefault(); quitar(); };
      window.addEventListener('click', comer, true);
      window.addEventListener('pointerup', () => window.setTimeout(quitar, 60), { once: true, capture: true });
    };
    const bajar = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      dedos += 1;
      soltar();
      const el = e.target as Element;
      // Dos dedos son para el zoom; en el lienzo, mantener el dedo señala; en un campo, selecciona el texto
      if (dedos > 1 || !(el instanceof Element) || el.closest('canvas, input, textarea, select, [contenteditable="true"]')) return;
      const { clientX: x, clientY: y, pointerId: id } = e;
      const t = window.setTimeout(() => {
        vivo = null;
        if (!el.isConnected) return;
        const menu = new PointerEvent('contextmenu', { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2, pointerId: id, pointerType: 'touch' });
        el.dispatchEvent(menu);
        // Nadie lo ha atendido: el dedo sigue siendo un toque normal
        if (!menu.defaultPrevented) return;
        el.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: id, pointerType: 'touch' }));
        comerClic();
      }, ESPERA_MS);
      vivo = { id, x, y, t };
    };
    const mover = (e: PointerEvent) => { if (vivo?.id === e.pointerId && Math.hypot(e.clientX - vivo.x, e.clientY - vivo.y) > TEMBLOR) soltar(); };
    const subir = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || !e.isTrusted) return;
      dedos = Math.max(0, dedos - 1);
      soltar();
    };
    // El navegador que sí lo manda ya ha abierto el menú: no se abre dos veces
    const nativo = (e: Event) => { if (e.isTrusted) soltar(); };
    window.addEventListener('pointerdown', bajar, true);
    window.addEventListener('pointermove', mover, true);
    window.addEventListener('pointerup', subir, true);
    window.addEventListener('pointercancel', subir, true);
    window.addEventListener('contextmenu', nativo, true);
    return () => {
      soltar();
      window.removeEventListener('pointerdown', bajar, true);
      window.removeEventListener('pointermove', mover, true);
      window.removeEventListener('pointerup', subir, true);
      window.removeEventListener('pointercancel', subir, true);
      window.removeEventListener('contextmenu', nativo, true);
    };
  }, []);
}
