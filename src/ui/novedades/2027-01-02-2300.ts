import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-2300',
  titulo: 'Fuego de conjuros y viajes por el Árbol del Mundo',
  cambios: [
    { tipo: 'nuevo', texto: 'Spellfire Burst se usa desde la barra: daño radiante o de fuego a una criatura, o PV temporales para un aliado. Mejora solo con Honed Spellfire.' },
    { tipo: 'nuevo', texto: 'Travel Along the Tree e Ingenious Movement teletransportan eligiendo la casilla en el mapa, también a los compañeros que lleves.' },
    { tipo: 'nuevo', texto: 'Aura of Malevolence hace su daño, del tipo que da tu dios de Dread Allegiance.' },
    { tipo: 'arreglo', texto: 'Con Vigilant Defender, el ataque de oportunidad se ofrece una vez en cada turno de los demás y no gasta tu reacción.' },
  ],
} satisfies Novedad;
