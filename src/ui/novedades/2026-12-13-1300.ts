import type { Novedad } from '../novedades';

export default {
  id: '2026-12-13-1300',
  titulo: 'Rasgos de raza: armadura natural y usos con contador',
  cambios: [
    { tipo: 'arreglo', texto: 'La armadura natural ya cuenta en la CA: Tortle 17, Lizardfolk, Autognome y Thri-kreen 13 + DES, Loxodon 12 + CON (si sale mejor que tu CA sin armadura), y el Warforged suma +1. Vale también para los personajes que ya teníais.' },
    { tipo: 'arreglo', texto: 'Defensa del caparazón (Shell Defense) se usa con su botón: pone +4 a la CA y ventaja en salvaciones de FUE y CON hasta que quites el efecto al salir.' },
    { tipo: 'nuevo', texto: 'Los rasgos de raza que se gastan (Shifting, Breath Weapon, Relentless Endurance, Fey Gift, Adrenaline Rush…) salen como rasgos propios con su contador. En su texto pone cuántos usos tienes, de dónde salen (tu bonificador de competencia o uno por descanso) y cuándo vuelven. Los que dependen de la competencia suben solos al subir de nivel.' },
    { tipo: 'cambio', texto: 'Los personajes que ya estaban hechos reciben esos contadores en su próximo descanso.' },
    { tipo: 'arreglo', texto: 'El Shifter de Mordenkainen vuelve a decir cuántas veces puede transformarse (tantas como su bonificador de competencia).' },
  ],
} satisfies Novedad;
