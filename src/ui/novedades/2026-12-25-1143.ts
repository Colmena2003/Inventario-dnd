import type { Novedad } from '../novedades';

export default {
  id: '2026-12-25-1143',
  titulo: 'Medir con un área en la Mesa',
  cambios: [
    { tipo: 'nuevo', texto: 'Medir (tecla M) ya no mide solo en línea: al encenderlo sale una fila para elegir círculo, cuadrado, cono o haz. Arrastra por el mapa y verás el área con su tamaño de 5 en 5 pies y las fichas que quedan dentro iluminadas, sin lanzar ningún conjuro.' },
    { tipo: 'nuevo', texto: 'Como la regla, los demás ven tu área mientras la arrastras y se borra al soltar. El cono y el haz salen de la casilla donde empiezas, así que quien está en ella no cuenta como dentro.' },
  ],
} satisfies Novedad;
