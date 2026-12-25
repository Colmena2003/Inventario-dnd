// Una imagen que no llega (borrada, sin conexión, servidor caído) no enseña el dibujo de «imagen rota» del navegador:
// `Imagen` pone en su lugar lo mismo que si no hubiera imagen (la inicial, el icono), y las sueltas se esconden.
import { useEffect, useState, type ImgHTMLAttributes, type ReactNode } from 'react';

/** La imagen si se puede usar (`null` sin ella o si ha fallado) y a quién avisar del fallo. Al volver la conexión, otra vez. */
export function useImagen(src?: string | null): [string | null, () => void] {
  const [rota, setRota] = useState<string | null>(null);
  const fallo = !!src && rota === src;
  useEffect(() => {
    if (!fallo) return;
    const otraVez = () => setRota(null);
    window.addEventListener('online', otraVez);
    return () => window.removeEventListener('online', otraVez);
  }, [fallo]);
  return [src && !fallo ? src : null, () => setRota(src ?? null)];
}

/** `<img>` con repuesto: sin `src`, o si no se puede bajar, sale `siFalla`. */
export function Imagen({ src, siFalla, alt = '', ...resto }: Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { src?: string | null; siFalla: ReactNode }) {
  const [buena, alFallar] = useImagen(src);
  return buena ? <img {...resto} src={buena} alt={alt} onError={alFallar} /> : <>{siFalla}</>;
}

/** Se llama una vez al arrancar: marca con `data-rota` las `<img>` sueltas que fallan (se esconden en styles/sistema.css). */
export function vigilarImagenes() {
  const esImg = (e: Event): HTMLImageElement | null => (e.target instanceof HTMLImageElement ? e.target : null);
  // `error` y `load` de una imagen no suben por el árbol: solo se oyen en la captura
  document.addEventListener('error', (e) => { esImg(e)?.setAttribute('data-rota', ''); }, true);
  document.addEventListener('load', (e) => { esImg(e)?.removeAttribute('data-rota'); }, true);
  window.addEventListener('online', () => {
    for (const img of document.querySelectorAll<HTMLImageElement>('img[data-rota]')) { const de = img.src; img.src = de; }
  });
}
