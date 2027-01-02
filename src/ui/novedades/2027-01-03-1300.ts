import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-1300',
  titulo: 'Tirar con herramientas',
  cambios: [
    { tipo: 'nuevo', texto: 'La hoja del tablero, en Tiradas, tiene un botón por cada herramienta en la que eres competente, con su característica. Si el Máster te pide otra, púlsala antes de tirar. También salen en el buscador rápido (Ctrl + K).' },
    { tipo: 'arreglo', texto: 'La pericia del pícaro con las herramientas de ladrón ya cuenta, también al forzar la cerradura de un cofre. Lo mismo con Tool Expertise del artífice y la Fire Rune.' },
    { tipo: 'arreglo', texto: 'El d4 que dan algunas razas con una herramienta (marcas del dragón, vedalken) se tira solo.' },
    { tipo: 'arreglo', texto: 'Al forzar un cofre, el bardo ya no suma a la vez la competencia entera y la mitad de Jack of All Trades.' },
  ],
} satisfies Novedad;
