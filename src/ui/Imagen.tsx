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

interface PropsRetrato { de: { imagenUrl?: string | null; tokenUrl?: string | null }; alt?: string; siFalla: ReactNode }

/** La imagen de una criatura o un PNJ y, si no tiene o no se puede bajar, la de su token (muchas de los libros solo traen token). */
function useRetrato(de: PropsRetrato['de']) {
  const [imagen, fallaImagen] = useImagen(de.imagenUrl);
  const [token, fallaToken] = useImagen(de.tokenUrl);
  return imagen ? { url: imagen, esToken: false, alFallar: fallaImagen } : token ? { url: token, esToken: true, alFallar: fallaToken } : null;
}

/** La de su carta. El token sale entero (`es-token`): recortarlo como un retrato le quitaría el marco. */
export function ImagenRetrato({ de, alt = '', siFalla }: PropsRetrato) {
  const r = useRetrato(de);
  return r ? <img src={r.url} alt={alt} loading="lazy" className={r.esToken ? 'es-token' : undefined} onError={r.alFallar} /> : <>{siFalla}</>;
}

/** La grande de su ficha, con ella misma desenfocada detrás. */
export function RetratoFicha({ de, alt = '', siFalla }: PropsRetrato) {
  const r = useRetrato(de);
  return (
    <div className={`cr-imagen ${r ? '' : 'vacia'}`}>
      {r ? <><img className="cr-imagen-fondo" src={r.url} alt="" aria-hidden="true" /><img className={r.esToken ? 'es-token' : undefined} src={r.url} alt={alt} onError={r.alFallar} /></> : siFalla}
    </div>
  );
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
