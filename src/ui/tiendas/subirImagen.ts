// Subir una imagen para una tienda (el vendedor, el fondo del escaparate): la prepara el store (la reduce y la sube al
// almacén de la campaña) y avisa si no se puede. La usan el editor de tiendas y el escaparate.
//
//   const { subiendo, subir } = useSubirImagen();
//   const url = await subir(archivo, { lado: LADO_FONDO_TIENDA });   // undefined si no se ha podido
import { useState } from 'react';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';

/** Lado mayor del fondo de una tienda: se ve a pantalla completa, así que más que un retrato (900). */
export const LADO_FONDO_TIENDA = 1920;
/** Lo más largo que guarda una tienda en una dirección de imagen (`limpiarTienda`, accionesTiendas.ts). */
export const URL_IMAGEN_TIENDA_MAX = 2000;

export function useSubirImagen() {
  const { prepararImagen } = useCofre();
  const avisar = useAvisar();
  const [subiendo, setSubiendo] = useState(false);
  const subir = async (f: File, op?: { lado?: number }): Promise<string | undefined> => {
    setSubiendo(true);
    try {
      const url = await prepararImagen(f, op?.lado);
      // Sin almacén (campaña solo en este navegador, o si falla la subida) la imagen va escrita entera dentro y no cabe:
      // al guardar se cortaría y saldría rota
      if (url.length > URL_IMAGEN_TIENDA_MAX) { avisar('No se ha podido subir la imagen al almacén de la campaña: prueba otra vez con conexión', true); return undefined; }
      return url;
    } catch {
      avisar('No se ha podido abrir la imagen', true);
      return undefined;
    } finally {
      setSubiendo(false);
    }
  };
  return { subiendo, subir };
}
