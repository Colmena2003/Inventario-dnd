import type { Novedad } from '../novedades';

export default {
  id: '2026-12-22-2010',
  titulo: 'Las opciones de Tasha del explorador, el bárbaro y el artífice',
  cambios: [
    { tipo: 'nuevo', texto: 'Explorador de 2014: al crearlo o subirlo eliges entre el rasgo del manual y el de Tasha que lo sustituye. Favored Foe o el enemigo predilecto, Deft Explorer o el terreno, Primal Awareness o Primeval Awareness, Nature’s Veil o Hide in Plain Sight. Antes llegaban los dos.' },
    { tipo: 'nuevo', texto: 'Deft Explorer da su pericia y sus dos idiomas; en el nivel 6, 5 pies más de velocidad, trepar y nadar; en el 10, los PV temporales de Tireless. Primal Awareness pone sus conjuros en la ficha, con un uso gratis cada uno.' },
    { tipo: 'nuevo', texto: 'Bárbaro de 2014: en los niveles 3 y 10 puedes coger la habilidad de Primal Knowledge. Es opcional: si tu mesa no la usa, sigue sin elegir.' },
    { tipo: 'nuevo', texto: 'Artífice de 2014: Replicate Magic Item se elige con su objeto (la bolsa de contención, las botas élficas…), tantas veces como quieras y cada uno desde su nivel. Si ya la tenías sin objeto, cámbiala al subir de nivel.' },
    { tipo: 'arreglo', texto: 'El explorador de 2014 contaba dos veces el idioma de cada enemigo predilecto, y el de 2024 no trepaba ni nadaba con Roving.' },
  ],
} satisfies Novedad;
