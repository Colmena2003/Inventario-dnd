// Cambiar un personaje dentro del estado sin tocar los demás. Estaba copiado en cuatro archivos (auditoría, «lógica
// duplicada»). Solo importa tipos, para no crear ciclos entre los módulos de reglas.

import type { Estado, Personaje } from './tipos';

export const conPersonaje = (e: Estado, id: string, f: (p: Personaje) => Personaje): Estado =>
  ({ ...e, personajes: e.personajes.map((p) => (p.id === id ? f(p) : p)) });
