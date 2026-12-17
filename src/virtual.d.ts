// Módulos que genera vite.config.ts al compilar.

declare module 'virtual:ids-novedades' {
  /** Ids de los archivos de src/ui/novedades/, de la más nueva a la más vieja. */
  const ids: string[];
  export default ids;
}

/** Marca de cada compilación de la web (vite.config.ts): cambia con cada versión publicada. */
declare const __COMPILACION__: string;
