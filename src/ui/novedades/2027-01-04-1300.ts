import type { Novedad } from '../novedades';

export default {
  id: '2027-01-04-1300',
  titulo: 'Cienos y Rust Monster que corroen el equipo',
  cambios: [
    { tipo: 'nuevo', texto: 'El golpe de un Black Pudding, un Gray Ooze o un Noggle Ransacker y las antenas del Rust Monster le quitan 1 de CA a la armadura de quien los recibe. El arma corriente que da a un cieno (o, en 2014, al Rust Monster) pierde 1 al daño en 2014 o 1 al ataque en 2024. Se suma golpe a golpe; al llegar al tope, el objeto se destruye y deja de estar equipado, pero no se borra. Lo mágico no se corroe, salvo con el noggle.' },
    { tipo: 'nuevo', texto: 'La ventana del objeto dice cuánto ha perdido y tiene un botón para quitarle la corrosión (Mending, en 2024).' },
    { tipo: 'cambio', texto: 'Máster: las Antennae del Rust Monster son dos acciones, una contra la armadura y otra contra el arma. Si ya lo tienes en el bestiario, ponlo al día desde el Compendio de criaturas.' },
  ],
} satisfies Novedad;
