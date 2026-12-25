// Una parte de la web que se carga al tocar un botón (lanzar un conjuro, usar un rasgo, el detalle de un objeto…) puede
// no estar ya en el servidor si se ha publicado una versión nueva con la página abierta: sus ficheros llevan otro nombre.
// Antes eso dejaba la página en blanco (los «pantallazos» del 2026-12-01). Ahora la página se recarga sola, como mucho
// una vez cada minuto (la partida está guardada), y si vuelve a fallar lo recoge ui/BarreraErrores.tsx.

const CLAVE = 'cofre:recarga-por-version';
const ESPERA_MS = 60_000;

/** ¿Es el fallo de traer un trozo de la web (versión nueva publicada o sin conexión)? */
export function esFalloDeCarga(e: unknown): boolean {
  const m = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  return /dynamically imported module|Importing a module script failed|error loading dynamically|ChunkLoadError|Unable to preload CSS/i.test(m);
}

/** Recarga la página si no se ha recargado por esto hace poco. Devuelve si lo ha hecho. */
export function recargarPorVersion(): boolean {
  // Sin conexión no hay versión nueva: recargar solo dejaría a la persona sin la partida delante
  if (!navigator.onLine) return false;
  let ultima = 0;
  try { ultima = Number(sessionStorage.getItem(CLAVE)) || 0; } catch { /* sin almacenamiento */ }
  if (Date.now() - ultima < ESPERA_MS) return false;
  try { sessionStorage.setItem(CLAVE, String(Date.now())); } catch { /* sin almacenamiento */ }
  window.location.reload();
  return true;
}

/** Se llama una vez al arrancar: Vite avisa con `vite:preloadError` cuando no puede traer un trozo. */
export function vigilarVersionNueva() {
  window.addEventListener('vite:preloadError', (e) => {
    if (recargarPorVersion()) e.preventDefault();
  });
}
