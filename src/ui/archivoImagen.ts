// Elegir una imagen del ordenador: la reduce y la sube al almacén de la campaña, y dice por qué si no se puede. Con
// `prepararImagen` a secas, un archivo que el navegador no sabe abrir (una foto HEIC del iPhone, uno estropeado) no hacía
// nada ni avisaba.
//
//   const abrirImagen = useAbrirImagen();
//   const url = await abrirImagen(archivo);   // undefined si no se ha podido, y ya se ha avisado

import { CuotaLlena } from '../domain/imagenes';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';

export function useAbrirImagen() {
  const { prepararImagen } = useCofre();
  const avisar = useAvisar();
  return async (f: File, lado?: number): Promise<string | undefined> => {
    try {
      return await prepararImagen(f, lado);
    } catch (e) {
      // Con el almacén lleno ya avisa quien prepara la imagen
      if (!(e instanceof CuotaLlena)) avisar(`«${f.name}» no se puede abrir como imagen. Prueba con PNG, JPG o WebP`, true);
      return undefined;
    }
  };
}
