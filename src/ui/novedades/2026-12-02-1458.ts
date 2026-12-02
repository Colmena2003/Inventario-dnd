import type { Novedad } from '../novedades';

export default {
  id: '2026-12-02-1458',
  titulo: 'El asistente pide las herramientas, armas y pericias a elegir',
  cambios: [
    { tipo: 'nuevo', texto: 'Las razas y dotes que dan herramientas, armas o una pericia a elegir (enano de las colinas, Crafter, Weapon Master, Skill Expert…) las piden ahora en «Tu elección», al crear el personaje o al elegir la dote al subir de nivel. Lo elegido sale en la ficha, en «Competencias e idiomas».' },
    { tipo: 'arreglo', texto: 'Los linajes élficos de 2024 dejan elegir solo entre Perspicacia, Percepción y Supervivencia, como dice el manual (antes ofrecían cualquier habilidad).' },
  ],
} satisfies Novedad;
