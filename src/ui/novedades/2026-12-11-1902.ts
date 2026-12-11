import type { Novedad } from '../novedades';

export default {
  id: '2026-12-11-1902',
  titulo: 'Adiós a Tesoro: cada uno lleva su bolsa de monedas',
  cambios: [
    { tipo: 'quitado', texto: 'Ya no está la pestaña Tesoro ni la herramienta «Tesoro y monedas». Todo lo que hacía sigue estando, ahora en las bolsas. No se ha perdido ni una moneda: lo de cada personaje está en su bolsa y lo del tesoro, en la bolsa común.' },
    { tipo: 'nuevo', texto: 'Cada personaje lleva siempre su bolsa de monedas: en su ficha (abajo, junto a la carga) y en Grupo (las po de la cabecera). Al abrirla ves las monedas con sus iconos, aunque tengas cero, y cuánto vale todo en po. No se puede soltar, vender ni borrar.' },
    { tipo: 'nuevo', texto: 'La bolsa común de la party está en el alijo. El contador de monedas de arriba se queda como estaba y ahora abre la bolsa común.' },
    { tipo: 'nuevo', texto: 'Cambio de divisa dentro de la bolsa: eliges qué entregas, qué quieres y cuánto, y antes de confirmar ves lo que entregas, lo que recibes y lo que se queda igual porque no llega a una moneda entera. Nunca se gana ni se pierde valor.' },
    { tipo: 'nuevo', texto: '«Juntar monedas»: pasa todo a las monedas más grandes posibles (sin electro) para llevar menos.' },
    { tipo: 'nuevo', texto: 'Para dar monedas, arrastra una moneda de tu bolsa al retrato de otro personaje o al alijo, y elige cuántas. También con el botón «Pasar…».' },
    { tipo: 'nuevo', texto: 'Cada bolsa tiene su historial: qué entró, qué salió, cuándo y quién lo hizo. Lo que había en el historial de Tesoro se ve en la bolsa común, como «Historial anterior».' },
    { tipo: 'cambio', texto: 'El Máster reparte la bolsa común a partes iguales entre quien elija; lo que sobra se queda en ella. En la bolsa común, «Resumen de la party» enseña el dinero de todos.' },
    { tipo: 'nuevo', texto: 'Nueva regla de la partida «Las monedas pesan» (50 monedas = 1 libra, 0,45 kg). Viene apagada: desde hoy las monedas no cuentan para la carga, salvo que el Máster la encienda.' },
    { tipo: 'cambio', texto: 'Ajustes › «Reglas de la partida» se llama ahora «Configuración de la partida», ordenada por apartados: Edición, Monedas de la campaña, Reglas de la partida y Lo que hace la app sola.' },
    { tipo: 'arreglo', texto: 'Configuración de la partida ya no se sale de la pantalla: se puede bajar con la rueda hasta el final, también desde la Mesa.' },
  ],
} satisfies Novedad;
