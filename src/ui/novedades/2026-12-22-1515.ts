import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-1515',
  titulo: 'Los rasgos de nivel alto, con su efecto',
  cambios: [
    { tipo: 'nuevo', texto: 'Lo que deja un golpe se pone solo: Eldritch Strike (salva peor contra tu siguiente conjuro) y las maestrías Vex, Sap y Slow al impactar; Studied Attacks al fallar.' },
    { tipo: 'nuevo', texto: 'Un 1 natural ya se puede salvar: Golpe de suerte, Leyenda viva y Duelista maestro salen en la tarjeta de la pifia.' },
    { tipo: 'nuevo', texto: 'Monje: la Ráfaga cura o daña con Flurry of Healing and Harm sin gastar puntos, el Paso sombrío da su ventaja, Drunkard’s Luck quita la desventaja y, en 5.5e, Defensa paciente da PV temporales desde el nivel 10.' },
    { tipo: 'nuevo', texto: 'Paladín: Cleansing Touch enseña los conjuros que lleva la party y acaba con el que elijas (5e); Restoring Touch quita condiciones con los puntos de Imposición de manos (5.5e).' },
    { tipo: 'nuevo', texto: 'Hechicero de 5.5e: con la Hechicería innata activa puedes juntar dos metamagias y, desde el nivel 20, una es gratis en cada uno de tus turnos.' },
    { tipo: 'nuevo', texto: 'También hacen su efecto Strength before Death, Curving Shot, Masterful Shots, Echo Avatar, Infectious Inspiration, Master’s Flourish, Unstable Backlash, Vengeful Ancestors, Convergent Future, Magical Ambush, Supreme Sneak, Steady Eye, Durable Summons y Celestial Resilience.' },
    { tipo: 'arreglo', texto: 'Cuando ventaja y desventaja se anulan después de tirar, cuenta el primer d20 y no el peor.' },
  ],
} satisfies Novedad;
