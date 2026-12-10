import type { Novedad } from '../novedades';

export default {
  id: '2026-12-10-2000',
  titulo: 'Metamagia al lanzar y rasgos caseros que responden a las tiradas',
  cambios: [
    { tipo: 'nuevo', texto: 'Metamagia: si tu hechicera conoce alguna, al lanzar un conjuro sale una fila pequeña con las que valen para él y tus puntos de hechicería. Un clic y al lanzar se gastan los puntos y el conjuro cambia solo: Intensificado (el primer objetivo tira con desventaja), Cuidadoso (los tuyos la superan solos), Potenciado (se repiten los dados de daño más bajos), Gemelo (un objetivo más), Acelerado (con la acción adicional), Transmutado (eliges el tipo de daño), Extendido (dura el doble), Distante y Sutil (quedan anotados).' },
    { tipo: 'nuevo', texto: 'Hechizo buscador: si tu ataque de conjuro falla, te sale el botón para repetirlo gastando los puntos.' },
    { tipo: 'nuevo', texto: 'Rasgos y conjuros caseros que responden a una tirada: al crearlos, una línea discreta «Responder a una tirada…» se abre en una frase con huecos: «Tras ver [un ataque] [de un enemigo] [contra ti o un aliado], si acierta: [resta] [1d6] · reacción». Desde ese momento funciona como los oficiales: sale su botón en esa tirada, hace esperar al golpe si puede pararlo y gasta solo su reacción, su uso o su espacio. Vale con dados, números, «prof», tu característica («car») o tu nivel.' },
    { tipo: 'nuevo', texto: 'Presagio (adivino): al acabar un descanso largo se tiran y se guardan tus dos d20 (tres con Presagio mayor). En cualquier tirada con d20, la tuya o la de otro, te sale «Presagio 17»: un clic y el d20 pasa a valer eso.' },
    { tipo: 'nuevo', texto: 'Aguante incansable (semiorco, orco): si un golpe te deja a 0 PV sin matarte, te quedas a 1 PV y se gasta su uso hasta el descanso largo.' },
    { tipo: 'cambio', texto: 'Arreglado: algunos botones (como los nuevos) solo salían en el aviso del ataque de una criatura; ahora salen en cualquier tirada en la que valgan.' },
  ],
} satisfies Novedad;
