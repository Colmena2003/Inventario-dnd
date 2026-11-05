// Ordenar una lista de rasgos arrastrando la fila entera: no hay asa, así que pulsar y soltar sin mover sigue siendo
// un clic y los botones de la fila no arrastran. La fila sigue al puntero en vertical y una línea marca dónde caerá.
// El orden vive en el personaje, así que la ficha y el registro ven siempre el mismo. Va con ratón; con teclado o en
// una pantalla táctil, Alt+↑/↓ sobre la fila o las flechas del editor.

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPE } from 'react';

export type Lado = 'antes' | 'despues';
type Marca = { origen: string; destino: string | null; lado: Lado };

/** Hasta aquí del borde de la lista, se desplaza sola al arrastrar. */
const BORDE = 36;
const VELOCIDAD = 9;

export function useOrdenRasgos(ids: string[], colocar: (id: string, destino: string, lado: Lado) => void) {
  const [marca, setMarca] = useState<Marca | null>(null);
  const limpiar = useRef<(() => void) | null>(null);
  useEffect(() => () => limpiar.current?.(), []);

  const empezar = (e: RPE<HTMLElement>, id: string) => {
    // En táctil, mover el dedo es desplazar la lista
    if (e.button !== 0 || e.pointerType === 'touch') return;
    const fila = e.currentTarget;
    // Un diálogo abierto desde la fila va en un portal: sus eventos llegan aquí aunque esté fuera
    if (!fila.contains(e.target as Node) || (e.target as Element).closest('[data-sin-arrastre]')) return;
    const lista = fila.closest<HTMLElement>('[data-orden-lista]');
    if (!lista) return;
    const y0 = e.clientY, x0 = e.clientX, scroll0 = lista.scrollTop;
    // El lienzo va escalado: los píxeles de pantalla no son los de dentro
    const escala = fila.getBoundingClientRect().height / (fila.offsetHeight || 1) || 1;
    let activo = false, yActual = y0, pedido = 0;
    let ultima: { destino: string | null; lado: Lado } = { destino: null, lado: 'antes' };

    const pintar = () => {
      fila.style.transform = `translateY(${(yActual - y0) / escala + lista.scrollTop - scroll0}px)`;
      const otras = [...lista.querySelectorAll<HTMLElement>('[data-rasgo]')].filter((x) => x !== fila);
      let destino: string | null = null, lado: Lado = 'despues';
      for (const o of otras) {
        const r = o.getBoundingClientRect();
        destino = o.dataset.rasgo!;
        if (yActual < r.top + r.height / 2) { lado = 'antes'; break; }
        lado = 'despues';
      }
      if (destino !== ultima.destino || lado !== ultima.lado) {
        ultima = { destino, lado };
        setMarca({ origen: id, destino, lado });
      }
    };
    const bucle = () => {
      const r = lista.getBoundingClientRect();
      const paso = yActual < r.top + BORDE ? -VELOCIDAD : yActual > r.bottom - BORDE ? VELOCIDAD : 0;
      if (paso) { lista.scrollTop += paso; pintar(); }
      pedido = requestAnimationFrame(bucle);
    };
    const mover = (ev: PointerEvent) => {
      yActual = ev.clientY;
      if (!activo) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
        activo = true;
        fila.classList.add('arrastrada');
        document.body.classList.add('ordenando-rasgo');
        window.getSelection()?.removeAllRanges();
        pedido = requestAnimationFrame(bucle);
      }
      pintar();
    };
    const acabar = () => {
      cancelAnimationFrame(pedido);
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', acabar);
      window.removeEventListener('blur', acabar);
      window.removeEventListener('keydown', tecla);
      fila.classList.remove('arrastrada');
      fila.style.transform = '';
      document.body.classList.remove('ordenando-rasgo');
      setMarca(null);
      limpiar.current = null;
    };
    const soltar = () => {
      const fue = activo;
      acabar();
      if (!fue) return;
      if (ultima.destino) colocar(id, ultima.destino, ultima.lado);
      // El clic que sigue a soltar no debe abrir ni elegir la fila que se acaba de mover
      const parar = (ev: MouseEvent) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', parar, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', parar, { capture: true }), 0);
    };
    const tecla = (ev: globalThis.KeyboardEvent) => { if (ev.key === 'Escape') acabar(); };

    limpiar.current?.();
    limpiar.current = acabar;
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', acabar);
    window.addEventListener('blur', acabar);
    window.addEventListener('keydown', tecla);
  };

  /** Alt+↑/↓ sobre una fila la mueve un puesto entre las que se ven. */
  const conTeclado = (e: KeyboardEvent, id: string) => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    e.preventDefault();
    const i = ids.indexOf(id), j = e.key === 'ArrowUp' ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= ids.length) return;
    colocar(id, ids[j], e.key === 'ArrowUp' ? 'antes' : 'despues');
  };

  /** Lo que lleva cada fila de la lista. */
  const fila = (id: string) => ({
    'data-rasgo': id,
    onPointerDown: (e: RPE<HTMLElement>) => empezar(e, id),
    'data-caer': marca?.destino === id ? marca.lado : undefined,
  });

  return { fila, conTeclado };
}
