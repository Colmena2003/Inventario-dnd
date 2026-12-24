import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-2030',
  titulo: 'Tu clase homebrew, con botones',
  cambios: [
    { tipo: 'nuevo', texto: 'Crea tu propia clase, subclase o rasgo suelto en Rasgos › Homebrew, o al crear el personaje. Le pones su icono (subes el tuyo o eliges entre más de mil), su dado de golpe, sus competencias, sus recursos y sus conjuros.' },
    { tipo: 'nuevo', texto: 'Los rasgos se montan con piezas: daño con salvación, área en el mapa, curar, un estado como la furia, un ataque propio, algo que pasa al golpear, una reacción, bonos a la ficha… Lo activo sale en la barra y se apunta en el mapa; lo pasivo se suma solo.' },
    { tipo: 'nuevo', texto: 'Dos formas de subir: escribes los veinte niveles de una vez y los vas ganando, o vas nivel a nivel y la subida te pregunta qué ganas.' },
    { tipo: 'nuevo', texto: 'Todo se puede cambiar cuando ya juegas con ello, y se comparte: copias la clase como texto o la coges de otro personaje de la campaña.' },
  ],
} satisfies Novedad;
