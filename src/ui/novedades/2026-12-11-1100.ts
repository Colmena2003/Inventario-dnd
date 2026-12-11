import type { Novedad } from '../novedades';

export default {
  id: '2026-12-11-1100',
  titulo: 'Cofres de botín: llaves, cerraduras que se fuerzan y repartir el botín',
  cambios: [
    { tipo: 'nuevo', texto: 'Un cofre cerrado puede tener llave: si alguien de la party la lleva (o está en el alijo), le sale «Abrir con la llave».' },
    { tipo: 'nuevo', texto: 'O se puede forzar: «Forzar · Herramientas de ladrón» (o la habilidad que diga el Máster) tira con tu hoja, con tus bonos y tus ventajas. Si llegas a la CD se abre; si no, la cerradura resiste y queda anotado el intento.' },
    { tipo: 'nuevo', texto: 'Al terminar la apertura, cada objeto tiene su «Me lo quedo»: un clic y pasa a tu personaje, y los demás ven para quién es. Lo que nadie coja se queda en el alijo.' },
    { tipo: 'nuevo', texto: 'A veces un cofre resulta ser mejor de lo que parecía: al abrir la tapa cambia y sale «¡Era un cofre de plata!», con lo que le toca.' },
    { tipo: 'nuevo', texto: 'La apertura suena: cruje la tapa, cada carta tintinea más aguda cuanto más rara y la mejor remata. Se quita con «Con sonido» y se recuerda.' },
    { tipo: 'nuevo', texto: 'Para el Máster: plantillas de cofre («Guardar como plantilla» y «Desde plantilla…»), la cerradura (llave, con qué se fuerza y la CD, que solo ves tú), «Mejora sorpresa» en %, y en las líneas al azar una garantía («al menos un raro»), «Nada que ya tengan» y pesos por nivel de la party (1–4, 5–10, 11–16, 17–20).' },
    { tipo: 'nuevo', texto: 'Para el Máster: debajo de lo que saldrá, lo que se puede esperar de ese cofre: cuánto vale de media, la probabilidad de algo raro o mejor y la de que suba de tier. Y en el resumen, «Dárselo a…» para repartir tú.' },
  ],
} satisfies Novedad;
