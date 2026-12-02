import type { Novedad } from '../novedades';

export default {
  id: '2026-12-03-0130',
  titulo: 'Imágenes en los rasgos y rasgos en privado',
  cambios: [
    { tipo: 'nuevo', texto: 'Al crear o editar un rasgo (en la ficha o en el creador de personajes) puedes subirle una imagen o elegirle un icono, igual que a los objetos. La imagen se ve grande al abrir el rasgo y en su tarjeta del registro.' },
    { tipo: 'nuevo', texto: 'En la pestaña de habilidades del registro hay un selector «Para»: si eliges a alguien, el rasgo que muestres solo lo veréis tú y esa persona (o el DM).' },
    { tipo: 'cambio', texto: 'El editor de objetos avisa mientras prepara la imagen y, si un archivo no se puede abrir, lo dice en vez de quedarse callado.' },
  ],
} satisfies Novedad;
