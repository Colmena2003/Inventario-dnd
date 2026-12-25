import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-0735',
  titulo: 'Apuntar en el mapa y fichas de los demás',
  cambios: [
    { tipo: 'cambio', texto: 'Si apuntas con un arma a alguien que está demasiado lejos, te lo dice y sigues eligiendo, sin tener que volver a pulsar el arma.' },
    { tipo: 'arreglo', texto: 'Agarrar, Empujar, Derribar y Ayudar, cuando hay que elegir a quién en el mapa, ya no se pueden usar contra alguien que está a más de 5 pies.' },
    { tipo: 'arreglo', texto: 'En la tarjeta de «Tirar daño», los daños de más de un arma ya no se salen del marco.' },
    { tipo: 'cambio', texto: 'La ficha de otro jugador se mira, pero ya no enseña botones de editar que al final no te dejaban guardar.' },
    { tipo: 'cambio', texto: 'Los textos llaman siempre igual a lo mismo: rondas, conjuros y puntos de golpe.' },
  ],
} satisfies Novedad;
