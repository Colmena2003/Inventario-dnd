import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-1400',
  titulo: 'Más rasgos que hacen lo que dicen',
  cambios: [
    { tipo: 'nuevo', texto: 'El Máster puede pedir una tirada con una herramienta: cada uno la tira con su competencia y su pericia.' },
    { tipo: 'arreglo', texto: 'Alter Self: la adaptación acuática da velocidad de nado y las armas naturales cambian tu golpe desarmado. Con Wondrous Alteration (mago de 2024), el golpe sube a 2d6.' },
    { tipo: 'arreglo', texto: 'Accursed Specter (brujo de 2014) trae de verdad al espectro, con sus PV temporales y tu Carisma a su ataque.' },
    { tipo: 'arreglo', texto: 'Mantle of Whispers (bardo de 2014): primero capturas la sombra con tu reacción y después te pones su aspecto con tu acción.' },
  ],
} satisfies Novedad;
