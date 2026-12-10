import type { Novedad } from '../novedades';

export default {
  id: '2026-12-10-1400',
  titulo: 'Repaso de las reacciones: Púas plateadas, Indomable, Absorber ante alientos y más',
  cambios: [
    { tipo: 'nuevo', texto: 'Cuando una criatura ataca, la espera para reaccionar ya no es solo para el atacado: si un compañero puede hacer fallar el golpe (Púas plateadas, Palabras cortantes, el estilo Protección, Escudo rúnico, Destello protector…), le sale el botón a él también, en el mismo aviso del tablero. Un clic y se tira lo que haga falta.' },
    { tipo: 'nuevo', texto: 'Nuevos botones de un clic que gastan solos su reacción, sus usos, sus puntos o su espacio: Púas plateadas, Doblar la suerte, Augurio cósmico, Destello protector, Esquiva sombría, Guarda entrópica, Protección, Duelista defensivo, Defensa gloriosa, Desvío arcano, Maniobra protectora, Escudo rúnico y Momento de presciencia.' },
    { tipo: 'nuevo', texto: 'Si fallas una salvación y tienes con qué repetirla (Indomable, Alma de diamante, Suerte, tu Inspiración bárdica, los Pies afortunados del harengon), la app te lo ofrece antes de aplicar nada: «Fallas (9 contra CD 15)», el botón y «Aceptar».' },
    { tipo: 'nuevo', texto: 'Absorber elementos ya sirve ante un aliento o un área con salvación: sale junto a «Tirar salvación», rebaja el daño a la mitad y te deja la resistencia hasta tu próximo turno.' },
    { tipo: 'nuevo', texto: 'Aguante de piedra (goliat), Esquiva hadozee y Contragolpe (Backlash) restan su tirada al daño en la ventana del golpe, como Desviar.' },
    { tipo: 'cambio', texto: 'Palabras cortantes ahora gasta tu reacción, como debe. Y la Suerte contra un ataque ya hace esperar al golpe aunque no tengas otra reacción.' },
  ],
} satisfies Novedad;
