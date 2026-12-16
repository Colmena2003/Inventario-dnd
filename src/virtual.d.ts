// Módulos que genera vite.config.ts al compilar.

declare module 'virtual:ids-novedades' {
  /** Ids de los archivos de src/ui/novedades/, de la más nueva a la más vieja. */
  const ids: string[];
  export default ids;
}
