// Soltar un archivo donde la app no lo espera: el navegador lo abría en lugar de la página y se perdía lo que hubiera a
// medio escribir. Las zonas que sí lo aceptan (el mapa, Recursos, el retrato) ya paran el gesto ellas; aquí, lo que sobra.

const traeArchivos = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files');

/** Se llama una vez al arrancar. */
export function vigilarArchivosSueltos() {
  window.addEventListener('dragover', (e) => {
    if (e.defaultPrevented || !traeArchivos(e)) return;
    e.preventDefault();
    e.dataTransfer!.dropEffect = 'none'; // el cursor dice que aquí no se puede
  });
  window.addEventListener('drop', (e) => { if (!e.defaultPrevented && traeArchivos(e)) e.preventDefault(); });
}
