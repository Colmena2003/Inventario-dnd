import type { Novedad } from '../novedades';

export default {
  id: '2026-12-11-1250',
  titulo: 'Iniciativa completa: ventaja, a mano, desglose y rasgos',
  cambios: [
    { tipo: 'nuevo', texto: 'En el tablero, pulsa el número de iniciativa de un retrato para ver de dónde sale: los d20, cuál contó, cada bonificador con su origen y quién la puso.' },
    { tipo: 'nuevo', texto: 'Al tirar la iniciativa («Opciones…» o clic derecho en tu retrato) puedes elegir ventaja, desventaja o tirada normal, quitar un bonificador opcional, usar Emboscada y añadir algo circunstancial con su motivo.' },
    { tipo: 'nuevo', texto: '¿La has tirado con tus dados? Escribe lo que salió en el d20 (o solo el total) y la web pone el resto.' },
    { tipo: 'nuevo', texto: 'La web reconoce Alerta (+5 en 2014; tu bonificador por competencia en 2024), Conciencia temporal de Cronurgia, Acechador de la penumbra, Instinto salvaje, Audacia del espadachín, Ingenio táctico y más, cada uno con la regla de la edición de tu personaje. Lo que pide elegir (Afortunado, Presagio, el intercambio de Alerta) se ofrece, no se hace solo.' },
    { tipo: 'nuevo', texto: 'El Máster puede repetir el d20, sumar o restar un ajuste con su motivo (y quitarlo luego), intercambiar dos iniciativas y sacar a alguien del combate desde la misma ventana.' },
    { tipo: 'nuevo', texto: 'Reglas de la mesa nuevas: cómo se deshacen los empates (más Destreza o los personajes primero) y hasta cuándo puede un jugador corregir su iniciativa.' },
    { tipo: 'cambio', texto: 'Si cambia una iniciativa con el combate empezado, el turno sigue siendo de quien era y el nuevo puesto cuenta desde la ronda siguiente: nadie repite turno ni se lo salta.' },
    { tipo: 'cambio', texto: 'Terminar el combate ahora pide confirmación en una ventana de la propia web, que explica qué se borra y qué no.' },
    { tipo: 'arreglo', texto: 'Un doble clic en «Tirar iniciativa» ya no tira dos veces, y el botón dice «Tirando…» mientras ruedan los dados.' },
    { tipo: 'arreglo', texto: 'Mayús + Z sobre el retrato de una criatura oculta ya no enseña su nombre a los jugadores.' },
  ],
} satisfies Novedad;
