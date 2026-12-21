import type { Novedad } from '../novedades';

export default {
  id: '2026-12-21-2345',
  titulo: 'Forma salvaje a tu medida y Polimorfar que transforma de verdad',
  cambios: [
    { tipo: 'cambio', texto: 'Forma salvaje enseña solo las bestias que puedes tomar por tu nivel, tu círculo y tu edición, con un filtro para ver las del manual de 2014 o de 2024 y lo que ganas en el siguiente nivel.' },
    { tipo: 'nuevo', texto: 'Con «Editar», en el rasgo Forma salvaje, quitas o añades bestias a tu lista. «Sin límites» deja añadir cualquiera, si el Máster lo permite.' },
    { tipo: 'nuevo', texto: 'Los demás círculos tienen su propia ventana, con iconos de Baldur’s Gate 3: Forma estelar (Arquero, Cáliz o Dragón), Entidad simbiótica, Ira del mar, Ayuda de la tierra y más. Gastan el uso de Forma salvaje y ponen su efecto.' },
    { tipo: 'nuevo', texto: 'Polimorfar: al lanzarlo eliges la bestia y el objetivo se convierte en ella, sea personaje o criatura, con su token, sus ataques y sus PV (PV temporales en 2024). Vuelve al acabarse el conjuro o al quedarse sin vida la bestia.' },
    { tipo: 'nuevo', texto: 'También Polimorfar en masa, Formas animales, Cambio de forma (hasta un dragón) y Polimorfar verdadero. Con Cambio de forma y Formas animales puedes cambiar de forma sin gastar otro espacio.' },
    { tipo: 'nuevo', texto: 'La ficha dice en qué estás convertido y los PV que tendrás al volver.' },
    { tipo: 'arreglo', texto: 'El druida de la tormenta de 2024 ya no tiene siempre las resistencias que solo da con Ira del mar activa.' },
  ],
} satisfies Novedad;
