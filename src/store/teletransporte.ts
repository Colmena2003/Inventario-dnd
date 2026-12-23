// Pide en el mapa la casilla de quien se teletransporta. El tablero se apunta aquí (AreaMesa.tsx); fuera de él no hay mapa y
// no hace nada. Lo llaman el conjuro o el rasgo al usarse y el botón de su tarjeta.

export interface PedidoDestino { actorId: string; nombre: string; pies: number; /** Se mueve en vez de aparecer: los muros lo paran. */ andando?: boolean }

let pide: ((p: PedidoDestino) => void) | null = null;

export function ponerTeletransporte(f: (p: PedidoDestino) => void): () => void {
  pide = f;
  return () => { if (pide === f) pide = null; };
}

export function teletransportar(p: PedidoDestino): boolean {
  pide?.(p);
  return !!pide;
}
