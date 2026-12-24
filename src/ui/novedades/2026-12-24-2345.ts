import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-2345',
  titulo: 'Tu clase homebrew, con botones',
  cambios: [
    { tipo: 'nuevo', texto: 'Crea tu propia clase, subclase o rasgo suelto en Rasgos › Homebrew, o al crear el personaje: icono, dado de golpe, competencias, espacios y lista de conjuros, y opciones a elegir. Lo activo sale en la barra y se apunta en el mapa; lo pasivo se suma solo.' },
    { tipo: 'nuevo', texto: 'Recursos propios con tu icono o tu PNG sin fondo. Se recuperan al descansar o se llenan jugando: al empezar tu turno, al recibir daño, al caer un enemigo o al empezar el combate.' },
    { tipo: 'nuevo', texto: 'Con subclases o sin ellas, cada una con su icono. La clase tiene su frase, su historia, su ilustración y su página en el compendio, con la tabla de los veinte niveles.' },
    { tipo: 'nuevo', texto: 'Dos formas de subir: escribes los veinte niveles de una vez y los vas ganando, o vas nivel a nivel y la subida te pregunta qué ganas.' },
    { tipo: 'nuevo', texto: 'Todo se puede cambiar cuando ya juegas con ello, y se comparte: copias la clase como texto o la coges de otro personaje de la campaña.' },
  ],
} satisfies Novedad;
