import type { Novedad } from '../novedades';

export default {
  id: '2026-12-21-1610',
  titulo: 'La web se baja menos después de cada actualización',
  cambios: [
    { tipo: 'cambio', texto: 'Cuando la web se actualiza, tu navegador ya no vuelve a bajarla entera: guarda las partes que no han cambiado (los iconos, por ejemplo) y solo trae lo nuevo. En el móvil o con poca cobertura, entrar después de una actualización tarda menos.' },
  ],
} satisfies Novedad;
