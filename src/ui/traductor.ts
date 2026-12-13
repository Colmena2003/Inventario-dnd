// El traductor del navegador (Google Translate en Chrome) cambia los textos de la página por sus propias etiquetas
// <font>. React no lo sabe: cuando luego quita o mete un nodo al lado de un texto traducido, el padre que recuerda ya
// no es el de verdad y el navegador lanza «Failed to execute 'insertBefore' on 'Node'» (o 'removeChild'), que tumbaba
// la pantalla entera (reporte de Discord del 2026-12-12, al abrir la ventana de PNJ con el traductor puesto).
// Este parche hace que esas dos operaciones aguanten: si el nodo ya no cuelga de ese padre, se busca dónde está de
// verdad en vez de fallar. Sin traductor nunca se da el caso, así que no cambia nada para nadie más.

/** El hijo directo de `padre` que contiene a `nodo` (el envoltorio del traductor), o null si no está dentro. */
function hijoQueContiene(padre: Node, nodo: Node): Node | null {
  let n: Node | null = nodo;
  while (n && n.parentNode !== padre) n = n.parentNode;
  return n;
}

let puesto = false;

export function protegerDelTraductor(): void {
  if (puesto || typeof Node !== 'function' || !Node.prototype) return;
  puesto = true;
  const quitarOriginal = Node.prototype.removeChild;
  const meterOriginal = Node.prototype.insertBefore;

  Node.prototype.removeChild = function <T extends Node>(this: Node, hijo: T): T {
    if (hijo.parentNode === this) return quitarOriginal.call(this, hijo) as T;
    // Envuelto por el traductor: se quita de donde esté de verdad, si sigue dentro de este padre
    if (hijo.parentNode && hijoQueContiene(this, hijo)) return quitarOriginal.call(hijo.parentNode, hijo) as T;
    return hijo;
  } as typeof Node.prototype.removeChild;

  Node.prototype.insertBefore = function <T extends Node>(this: Node, nuevo: T, referencia: Node | null): T {
    if (!referencia || referencia.parentNode === this) return meterOriginal.call(this, nuevo, referencia) as T;
    // La referencia está envuelta: se mete antes de su envoltorio; si ya no está, al final
    return meterOriginal.call(this, nuevo, hijoQueContiene(this, referencia)) as T;
  } as typeof Node.prototype.insertBefore;
}
