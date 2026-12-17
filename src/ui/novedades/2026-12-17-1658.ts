import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1658',
  titulo: 'Reglas más fieles: críticos grandes, mitades y descansos',
  cambios: [
    { tipo: 'arreglo', texto: 'Un crítico con más de 20 dados (un Ataque furtivo de 11d6, por ejemplo) ya no pierde dados: los que no caben en la mesa suman su media y la tirada lo dice («2 dados como media»).' },
    { tipo: 'arreglo', texto: 'La mitad de daño por superar la salvación se calcula sobre el total: 7 de fuego y 7 de frío hacen 7, no 6. Vale para conjuros y para los ataques de las criaturas.' },
    { tipo: 'arreglo', texto: 'Durante un descanso el tiempo pasa para todos, descansen o no: los efectos de quien hace guardia también se acaban. Y las condiciones con duración (Envenenado 10 minutos…) también bajan al descansar.' },
    { tipo: 'arreglo', texto: 'Con las reglas de 2024, quien está a 0 PV no puede hacer un descanso corto (en 2014 sí).' },
    { tipo: 'arreglo', texto: 'Acelerar dobla la velocidad (un enano de 25 pies pasa a 50) en vez de sumar 30, y en 2024 ya da su acción de más. La Ayuda del botón de efectos habituales sube también los PV actuales, como el conjuro.' },
    { tipo: 'nuevo', texto: 'La carga variante (Cargado y Sobrecargado) es una herramienta de la campaña que se puede apagar en Ajustes. Apagada, solo cuenta la carga máxima.' },
  ],
} satisfies Novedad;
