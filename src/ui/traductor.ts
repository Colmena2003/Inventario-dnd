// El traductor del navegador (Google Translate en Chrome) cambia los textos de la página por sus propias etiquetas
// <font>. React no lo sabe: cuando luego quita o mete un nodo al lado de un texto traducido, el padre que recuerda ya
// no es el de verdad y el navegador lanza «Failed to execute 'insertBefore' on 'Node'» (o 'removeChild'), que tumbaba
// la pantalla entera (reporte de Discord del 2026-12-12, al abrir la ventana de PNJ con el traductor puesto).
// Este parche hace que esas dos operaciones aguanten: si el nodo ya no cuelga de ese padre, se busca dónde está de
// verdad en vez de fallar.
//
// Y otra cosa: el traductor cambia cada texto por su <font> y deja el original fuera de la página. React seguía escribiendo
// en ese original, así que en pantalla se quedaba lo de antes (los PV de hace un rato, la carta anterior). Se apunta qué
// <font> tapa a cada texto; cuando React lo cambia, en su sitio se pone un texto recién hecho con lo nuevo y el traductor lo
// traduce. Recién hecho, y no el original: Google no vuelve a traducir un texto por el que ya pasó (se quedaría en inglés).
// Sin traductor nunca se da el caso, así que no cambia nada para nadie más.

/** El hijo directo de `padre` que contiene a `nodo` (el envoltorio del traductor), o null si no está dentro. */
function hijoQueContiene(padre: Node, nodo: Node): Node | null {
  let n: Node | null = nodo;
  while (n && n.parentNode !== padre) n = n.parentNode;
  return n;
}

/** Lo que hay en la página en el sitio de cada texto: la etiqueta del traductor o el texto nuevo que la sustituyó. */
const tapadoPor = new WeakMap<Node, ChildNode>();

/** Lo que está en la página en lugar de este texto, siguiendo los cambios que haya habido (null si no hay). */
function envoltorioDe(nodo: Node): ChildNode | null {
  let n: Node | undefined = nodo;
  while (n && !n.parentNode) n = tapadoPor.get(n);
  return n && n !== nodo ? n as ChildNode : null;
}

let puesto = false;

export function protegerDelTraductor(): void {
  if (puesto || typeof Node !== 'function' || !Node.prototype) return;
  puesto = true;
  const quitarOriginal = Node.prototype.removeChild;
  const meterOriginal = Node.prototype.insertBefore;
  const colgarOriginal = Node.prototype.appendChild;
  const valor = Object.getOwnPropertyDescriptor(Node.prototype, 'nodeValue');

  /** El texto vuelve a la página por su cuenta: fuera su traducción, o saldría dos veces. */
  const destapar = (nodo: Node) => {
    const f = envoltorioDe(nodo);
    if (f) quitarOriginal.call(f.parentNode!, f);
  };

  Node.prototype.removeChild = function <T extends Node>(this: Node, hijo: T): T {
    if (hijo.parentNode === this) return quitarOriginal.call(this, hijo) as T;
    // Envuelto por el traductor: se quita de donde esté de verdad, si sigue dentro de este padre
    if (hijo.parentNode && hijoQueContiene(this, hijo)) return quitarOriginal.call(hijo.parentNode, hijo) as T;
    destapar(hijo);
    return hijo;
  } as typeof Node.prototype.removeChild;

  Node.prototype.insertBefore = function <T extends Node>(this: Node, nuevo: T, referencia: Node | null): T {
    destapar(nuevo);
    if (!referencia || referencia.parentNode === this) return meterOriginal.call(this, nuevo, referencia) as T;
    // La referencia está envuelta: se mete antes de su envoltorio; si ya no está, al final
    return meterOriginal.call(this, nuevo, hijoQueContiene(this, envoltorioDe(referencia) ?? referencia)) as T;
  } as typeof Node.prototype.insertBefore;

  Node.prototype.appendChild = function <T extends Node>(this: Node, nuevo: T): T {
    destapar(nuevo);
    return colgarOriginal.call(this, nuevo) as T;
  } as typeof Node.prototype.appendChild;

  if (valor?.set && valor.get) {
    Object.defineProperty(Node.prototype, 'nodeValue', {
      ...valor,
      set(this: Node, v: string | null) {
        valor.set!.call(this, v);
        const f = this.nodeType === Node.TEXT_NODE ? envoltorioDe(this) : null;
        if (!f) return;
        const nuevo = document.createTextNode(v ?? '');
        f.replaceWith(nuevo);
        tapadoPor.set(this, nuevo);
      },
    });
  }

  // El traductor pone su <font> justo delante del texto y luego quita el texto
  new MutationObserver((cambios) => {
    for (const c of cambios) {
      const tapado = c.nextSibling;
      if (!tapado || tapado.nodeType !== Node.TEXT_NODE) continue;
      for (const n of c.addedNodes) if (n.nodeName === 'FONT') tapadoPor.set(tapado, n as ChildNode);
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
}
