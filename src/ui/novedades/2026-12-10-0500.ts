import type { Novedad } from '../novedades';

export default {
  id: '2026-12-10-0500',
  titulo: 'Modificar una tirada ya hecha',
  cambios: [
    { tipo: 'nuevo', texto: 'Cada tirada del registro tiene un «±» discreto junto al resultado. Al pulsarlo salen las piezas de casi cualquier rasgo: sumar o restar un dado (d4 a d12), sumar un número, repetir el d20 (quedándote el nuevo, el mayor o el menor), darle ventaja o desventaja después de tirar, o cambiar el d20 por un valor. Un clic y listo; los dados nuevos salen en la mesa.' },
    { tipo: 'nuevo', texto: 'Puedes escribir de qué es («Inspiración bárdica», «Presagio»…): la tirada se queda con una nota de quién, con qué y de cuánto a cuánto, por ejemplo «Palabras cortantes (Bram): −4 · 17 → 13».' },
    { tipo: 'nuevo', texto: 'Todo se recalcula solo: si un ataque pasa a llegar a la CA, ahora impacta. También vale en el ataque de una criatura mientras espera reacciones: si con el ajuste ya no te da, no te llega el golpe.' },
    { tipo: 'cambio', texto: 'Lo que ya se ha aplicado (un daño, un golpe) no se modifica: se corrige a mano. Un ajuste equivocado se puede deshacer.' },
  ],
} satisfies Novedad;
