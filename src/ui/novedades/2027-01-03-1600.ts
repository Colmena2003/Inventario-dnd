import type { Novedad } from '../novedades';

export default {
  id: '2027-01-03-1600',
  titulo: 'Los conjuros sobre criaturas cuentan como en un personaje',
  cambios: [
    { tipo: 'arreglo', texto: 'Darkvision da 60 pies de visión en la oscuridad (150 en 2024). Antes daba 18.' },
    { tipo: 'arreglo', texto: 'Fly, Spider Climb y los demás conjuros de movimiento funcionan con criaturas y compañeros, aunque no supieran volar o trepar.' },
    { tipo: 'arreglo', texto: 'Barkskin y Mage Armor cambian la CA de una criatura.' },
    { tipo: 'arreglo', texto: 'Death Ward deja a una criatura con 1 PV al caer, y se acaba.' },
    { tipo: 'arreglo', texto: 'Lo que sube o baja la iniciativa y la Percepción pasiva cuenta también en las criaturas.' },
    { tipo: 'arreglo', texto: 'Ray of Enfeeblement (2024) pone desventaja a los ataques con Fuerza de una criatura. Enthrall (2024) resta 10 a la Percepción pasiva, no 20.' },
  ],
} satisfies Novedad;
