import type { Novedad } from '../novedades';

export default {
  id: '2026-12-03-0300',
  titulo: 'Los iconos de Baldur\'s Gate 3, en todo el tablero',
  cambios: [
    { tipo: 'nuevo', texto: 'Los rasgos de clase y de subclase, los de raza, las dotes, la metamagia, las invocaciones, las maniobras, los estilos de combate y las acciones comunes (correr, retirarse, empujar, saltar, lanzar, ataque desarmado…) salen con su icono de Baldur\'s Gate 3 en la barra, las ventanas informativas, el registro y la ficha. Lo que el juego no tiene conserva el icono de antes, y el icono que elijas a mano para un rasgo manda sobre el del juego.' },
    { tipo: 'nuevo', texto: 'Los recursos de clase salen en la cresta de la barra, junto a los espacios de conjuro y con su icono del juego: ki, puntos de hechicería, furia, canalizar divinidad, inspiración bárdica, dados de superioridad, forma salvaje, imposición de manos… Los gastados se apagan.' },
    { tipo: 'cambio', texto: 'Los espacios de conjuro usan el icono de BG3: el normal para los de clase y el morado para la magia del pacto del brujo. También al lanzar un conjuro y en la pestaña de conjuros.' },
    { tipo: 'cambio', texto: 'Las armas de la barra llevan el dibujo de su arma base en BG3 (espada larga, ballesta de mano, gran hacha…), salvo que les hayas puesto una imagen propia.' },
    { tipo: 'cambio', texto: 'Los tipos de daño y las condiciones (cegado, hechizado, asustado, derribado, envenenado…) tienen los iconos del juego.' },
  ],
} satisfies Novedad;
