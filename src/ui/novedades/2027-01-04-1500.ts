import type { Novedad } from '../novedades';

export default {
  id: '2027-01-04-1500',
  titulo: 'Más criaturas de 2014 con sus botones',
  cambios: [
    { tipo: 'arreglo', texto: 'Rasgos de criaturas de 2014 que se usan en su turno y solo se podían leer ya están en la barra: Reckless, Aggressive, Rampage, Superior Invisibility, Divine Eminence, Consume Life, Ethereal Jaunt y la mirada que petrifica, también en las criaturas ya guardadas.' },
    { tipo: 'arreglo', texto: 'Reckless da ventaja a los golpes de la criatura ese turno y, hasta que le vuelve a tocar, ventaja a quien la ataca.' },
    { tipo: 'arreglo', texto: 'La mirada de la medusa de 2014 petrifica al momento a quien falla por 5 o más; a los demás los deja apresados y repiten la salvación al final de su turno.' },
  ],
} satisfies Novedad;
