// Los ataques (de arma o de conjuro) tirados desde este navegador. La Mesa los usa para dos cosas: confirmar solo si
// impactan cuando se conoce la CA (ui/mesa/apuntarMesa.tsx, ResolverAtaques) y saber cuáles le toca seguir al Máster,
// que ataca por cualquiera (ui/mesa/SiguePaso.tsx).

const aqui = new Set<string>();
/** Ya tirados que esperan a estar en el registro para confirmar si impactan. */
export const porResolver = new Set<string>();
let resolver: ((id: string) => void) | null = null;

/** Se ha tirado un ataque desde aquí. `resolver`: con objetivo, se mira solo si impacta. */
export function ataqueLanzado(id: string, conObjetivo: boolean) {
  aqui.add(id);
  if (conObjetivo) { porResolver.add(id); resolver?.(id); }
}
export const lanzadoAqui = (id: string) => aqui.has(id);

/** Quien los resuelve (la capa de fichas, una vez). Devuelve cómo dejar de hacerlo. */
export function resolverAtaquesCon(f: (id: string) => void) {
  resolver = f;
  return () => { if (resolver === f) resolver = null; };
}
