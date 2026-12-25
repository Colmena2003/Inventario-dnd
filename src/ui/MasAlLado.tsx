// Una fila que se desplaza de lado (los personajes del inventario, la iniciativa) no dice por sí sola que hay más: muchos
// navegadores esconden la barra. Este botón cuenta los que quedan fuera a la derecha y lleva hasta ellos; al final, vuelve.
import { useEffect, useState, type RefObject } from 'react';

export function MasAlLado({ fila, quienes, className = '' }: { fila: RefObject<HTMLElement>; /** «personajes», «en la iniciativa»… */ quienes: string; className?: string }) {
  /** Cuántos quedan fuera a la derecha; null si caben todos. */
  const [fuera, setFuera] = useState<number | null>(null);
  useEffect(() => {
    const el = fila.current;
    if (!el) return;
    const mirar = () => {
      if (el.scrollWidth <= el.clientWidth + 4) { setFuera(null); return; }
      const borde = el.getBoundingClientRect().right;
      setFuera([...el.children].filter((h) => { const r = h.getBoundingClientRect(); return r.left + r.width / 2 > borde; }).length);
    };
    mirar();
    const tam = new ResizeObserver(mirar), hijos = new MutationObserver(mirar);
    tam.observe(el);
    hijos.observe(el, { childList: true });
    el.addEventListener('scroll', mirar, { passive: true });
    return () => { tam.disconnect(); hijos.disconnect(); el.removeEventListener('scroll', mirar); };
  }, [fila]);
  if (fuera === null) return null;
  const texto = fuera ? `${fuera} más ${quienes}` : 'Volver al principio';
  const ir = () => {
    const el = fila.current;
    el?.scrollTo({ left: fuera ? el.scrollLeft + el.clientWidth * 0.8 : 0, behavior: 'smooth' });
  };
  return <button type="button" className={`mas-lado ${className}`} title={texto} aria-label={texto} onClick={ir}>{fuera ? <><b>+{fuera}</b><i aria-hidden="true">›</i></> : <i aria-hidden="true">‹</i>}</button>;
}
