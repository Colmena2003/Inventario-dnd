// Lo que una clase homebrew dice de sí misma aparte de sus reglas: qué papel hace en el grupo, y las ideas de arranque para
// quien no sabe qué escribir. Puro.

export interface PapelCasero { id: string; nombre: string; ayuda: string; /** Archivo de src/assets/bg3. */ icono: string }

export const PAPELES: PapelCasero[] = [
  { id: 'aguanta', nombre: 'Aguanta', ayuda: 'Se pone delante y recibe por los demás', icono: 'armour-class' },
  { id: 'pega', nombre: 'Pega', ayuda: 'Hace mucho daño a uno', icono: 'colossus-slayer' },
  { id: 'arrasa', nombre: 'Arrasa', ayuda: 'Hace daño a muchos a la vez', icono: 'fireball' },
  { id: 'cura', nombre: 'Cura', ayuda: 'Mantiene en pie al grupo', icono: 'chalice-healing' },
  { id: 'controla', nombre: 'Controla', ayuda: 'Decide dónde y cómo se pelea', icono: 'charmed-condition' },
  { id: 'apoya', nombre: 'Apoya', ayuda: 'Hace mejores a los demás', icono: 'aid' },
  { id: 'explora', nombre: 'Explora', ayuda: 'Se cuela, rastrea y abre camino', icono: 'darkvision' },
  { id: 'habla', nombre: 'Habla', ayuda: 'Convence, engaña y averigua', icono: 'cutting-words' },
];

/** Preguntas para arrancar, por si no sale ninguna. Valen para cualquier clase. */
export const PREGUNTAS_EJEMPLO = [
  '¿Quién te enseñó, y qué le debes todavía?',
  '¿Qué perdiste el día que despertó tu poder?',
  '¿Qué hace la gente cuando se entera de lo que eres?',
  '¿Qué línea has jurado no cruzar, y quién sabe que ya la cruzaste?',
  '¿Qué llevas siempre encima que nadie más entendería?',
  '¿Quién más tiene este don y por qué no os habláis?',
];
