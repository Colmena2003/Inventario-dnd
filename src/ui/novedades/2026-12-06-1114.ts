import type { Novedad } from '../novedades';

export default {
  id: '2026-12-06-1114',
  titulo: 'Reglas de la mesa: críticos y descansos',
  cambios: [
    { tipo: 'nuevo', texto: 'Golpes críticos «Máximo + tirada» (Ajustes › Reglas de la partida): en un crítico, una tanda de dados vale su máximo y la otra se tira. Vale para armas, conjuros, rasgos y criaturas; si un arma tiene su propio crítico, manda el suyo.' },
    { tipo: 'nuevo', texto: 'Descansos heroicos (corto de 5 minutos, largo de 1 hora) o realistas (corto de 8 horas, largo de 7 días): el reloj de la campaña y los efectos con duración avanzan lo que dura el descanso. Lo que se recupera no cambia.' },
    { tipo: 'cambio', texto: 'El rango de crítico de armas, conjuros, rasgos y criaturas se elige en un desplegable del 20 al 1. Las armas y rasgos que lo bajan ya no se paran en el 15. Si llega hasta el 1, un 1 natural también es crítico.' },
  ],
} satisfies Novedad;
