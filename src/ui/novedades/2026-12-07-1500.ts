import type { Novedad } from '../novedades';

export default {
  id: '2026-12-07-1500',
  titulo: 'La web se baja menos después de cada actualización',
  cambios: [
    { tipo: 'cambio', texto: 'Cuando la web se actualiza, tu navegador ya no vuelve a bajarla entera: guarda las partes que no han cambiado (los iconos, por ejemplo) y solo trae lo nuevo. En el móvil o con poca cobertura, entrar después de una actualización tarda menos.' },
    { tipo: 'cambio', texto: 'El registro de actualizaciones de Ajustes se trae al abrirlo, no al entrar en la campaña. El punto de aviso sigue saliendo igual.' },
  ],
} satisfies Novedad;
