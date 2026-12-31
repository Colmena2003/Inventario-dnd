// El resumen de un trato de tienda que termina (2026-12-25): qué entregó el personaje (y sus compañeros) y qué recibió de
// la tienda, cómo acabó (cerrado, rechazado, cancelado o sin poder cerrarse, con su motivo) y una frase para contarlo.
// Lo pinta la animación del final del trueque, de la compra y del servicio (ui/tiendas/ResumenTrueque.tsx). Es solo
// lectura: no mueve nada. Se calcula con el estado de ANTES del cierre, porque al cerrarse los objetos vendidos ya no
// están en el inventario; si faltan, tira de los nombres que el trato guardó al cerrarse (`vendido`, `comprado`).
import { CLASE_RAREZA } from './reglas';
import { norm } from './texto';
import { pctPara, truequeVacio, valorTrueque, type Articulo, type Tienda, type Trato } from './tiendas';
import type { Estado, Objeto, Rareza } from './tipos';

export type FinTrato = 'cerrado' | 'rechazado' | 'cancelado' | 'fallido';
export type TipoResumen = 'trueque' | 'compra' | 'servicio' | 'regateo';
/** Por qué no se pudo cerrar: sin existencias, algo que ya no vale (no es tuyo, ya no está), el dinero, u otra cosa. */
export type CausaFallo = 'existencias' | 'invalido' | 'dinero' | 'otro';

/** Una cosa que cambia de manos: su nombre, cuántas y, si se sabe, el objeto (para pintar su ranura). `de`: el
 *  compañero que la puso en el trueque de otro. */
export interface PiezaResumen { nombre: string; cantidad: number; objeto?: Objeto; de?: string }

export interface ResumenTrato {
  tratoId: string;
  tiendaId: string;
  personajeId: string;
  tipo: TipoResumen;
  fin: FinTrato;
  /** Lo que da el personaje (y sus compañeros) a la tienda. */
  entrega: PiezaResumen[];
  /** Lo que da la tienda al personaje. */
  recibe: PiezaResumen[];
  /** Monedas que da el personaje y que da la tienda, en pc. */
  pcEntrega: number;
  pcRecibe: number;
  /** El servicio contratado, si lo es. */
  servicio?: string;
  /** Si no se ha podido cerrar: por qué. */
  motivo?: string;
  causa?: CausaFallo;
  /** Trueque cerrado en el que las dos ofertas valían lo mismo. */
  equilibrado?: boolean;
  titulo: string;
  frase: string;
}

const TERMINADOS = new Set(['cerrado', 'rechazado', 'cancelado']);
/** Un trato que ya terminó (no se puede responder más). */
export const tratoTerminado = (x: Pick<Trato, 'estado'>) => TERMINADOS.has(x.estado);
/** Los tratos que llevan resumen: no las llamadas a la trastienda, ni las filas de ayuda de los compañeros, ni las tiradas
 *  de habilidad de una tienda (tienen su propia ventana, VentanaTirada), ni un trueque que se deja vacío. */
export const conResumen = (x: Trato) => !x.puerta && !x.ayuda && !x.tiradaTienda && !trueque0(x);
/** Un trueque que se deja sin haber puesto nada (se cierra la ventana o la tienda): no hay nada que contar. */
const trueque0 = (x: Trato) => !!x.trueque && x.estado !== 'cerrado' && truequeVacio(x);

/** Clasifica el motivo que devuelve la acción al no poder cerrar (domain/accionesTiendas.ts, cerrarTrato). */
export function causaDeMotivo(motivo: string): CausaFallo {
  const m = norm(motivo);
  if (/no quedan|agotad|ya no esta en la tienda|ya no hay tantos/.test(m)) return 'existencias';
  if (/dinero|monedas|no llega/.test(m)) return 'dinero';
  if (/ya no es|ya no tienes|ya no existe|ya no se ofrece|maldit|vacia .* antes|han cambiado/.test(m)) return 'invalido';
  return 'otro';
}

const rarezaDe = (r: unknown): Rareza => (typeof r === 'string' && r in CLASE_RAREZA ? r as Rareza : 'común');
const deArticulo = (a: Articulo, cantidad: number): Objeto => ({ ...(a.datos as Objeto), rareza: rarezaDe(a.datos.rareza), id: `art:${a.id}`, cantidad, propietario: { tipo: 'alijo' }, equipadoEn: null });
/** «2 × Espada larga» → 2 y «Espada larga». */
const leerNombre = (s: string): PiezaResumen => { const m = /^(\d+) × (.+)$/.exec(s); return m ? { nombre: m[2], cantidad: Number(m[1]) } : { nombre: s, cantidad: 1 }; };

/**
 * El resumen de `x`, ya terminado (o que no se ha podido cerrar: pasa `motivo`). `antes`, el estado justo antes de que
 * terminara: de ahí salen los objetos vendidos y los artículos comprados con su icono.
 */
export function resumenTrato(antes: Pick<Estado, 'objetos' | 'tiendas' | 'party'> & Partial<Pick<Estado, 'personajes'>>, x: Trato, motivo?: string): ResumenTrato {
  const t: Tienda | undefined = (antes.tiendas ?? []).find((y) => y.id === x.tiendaId);
  const tipo: TipoResumen = x.trueque ? 'trueque' : x.servicio ? 'servicio' : x.alPrecio ? 'compra' : 'regateo';
  const fin: FinTrato = motivo ? 'fallido' : x.estado === 'cerrado' ? 'cerrado' : x.estado === 'rechazado' ? 'rechazado' : 'cancelado';

  // Lo que da la tienda: los artículos (con su icono si siguen en la tienda; si no, el nombre guardado al cerrar)
  const nombresComprados = (x.comprado ?? []).map(leerNombre);
  const recibe: PiezaResumen[] = x.compra.map((c, i) => {
    const a = t?.articulos.find((y) => y.id === c.articuloId);
    return a ? { nombre: a.datos.nombre, cantidad: c.cantidad, objeto: deArticulo(a, c.cantidad) } : { nombre: nombresComprados[i]?.nombre ?? 'Un artículo que ya no está', cantidad: c.cantidad };
  });
  // Lo que da el personaje: sus objetos y lo que pusieron los compañeros
  const nombresVendidos = (x.vendido ?? []).map(leerNombre);
  const entrega: PiezaResumen[] = x.vende.map((v, i) => {
    const o = antes.objetos.find((y) => y.id === v.objetoId);
    return o ? { nombre: o.nombre, cantidad: v.cantidad, objeto: { ...o, cantidad: v.cantidad } } : { nombre: nombresVendidos[i]?.nombre ?? 'Un objeto que ya no está', cantidad: v.cantidad };
  });
  for (const y of x.trueque?.ayudas ?? []) {
    const o = antes.objetos.find((z) => z.id === y.objetoId);
    entrega.push({ nombre: o?.nombre ?? y.nombre, cantidad: y.cantidad, de: y.personajeId, ...(o ? { objeto: { ...o, cantidad: y.cantidad } } : {}) });
  }

  // Las monedas: en el trueque, cada uno las suyas; en lo demás, el precio (negativo: paga la tienda)
  let pcEntrega = 0;
  let pcRecibe = 0;
  if (x.trueque) { pcEntrega = x.trueque.pcJug; pcRecibe = x.trueque.pcDm; }
  else {
    const precio = fin === 'cerrado' ? x.precioPc ?? x.ofertaPc : x.estado === 'contraoferta' ? x.contraofertaPc ?? x.ofertaPc : x.ofertaPc;
    if (precio > 0) pcEntrega = precio; else pcRecibe = -precio;
  }

  const valor = x.trueque && t ? valorTrueque(t, antes.objetos, x, pctPara(antes, t, x.personajeId)) : undefined;
  const equilibrado = fin === 'cerrado' && !!valor && valor.dm === valor.jugador;
  const causa = motivo ? causaDeMotivo(motivo) : undefined;
  const servicio = x.servicio?.nombre;

  const titulo = fin === 'fallido' ? (causa === 'existencias' ? 'Sin existencias' : causa === 'dinero' ? 'No llega el dinero' : causa === 'invalido' ? 'Algo ya no vale' : 'No se ha cerrado')
    : fin === 'rechazado' ? (tipo === 'servicio' ? 'El vendedor no acepta el encargo' : 'El vendedor no acepta')
    : fin === 'cancelado' ? 'No hay trato'
    : tipo === 'compra' ? 'Compra hecha'
    : tipo === 'servicio' ? 'Servicio contratado'
    : equilibrado ? 'Trato justo' : '¡Trato cerrado!';
  const frase = fin === 'fallido' ? `No se ha cerrado: ${motivo}. Nadie ha perdido nada.`
    : fin === 'rechazado' || fin === 'cancelado' ? 'Cada uno se queda con lo suyo: nada ha cambiado de manos.'
    : tipo === 'servicio' ? `${servicio ?? 'El servicio'}: hecho.`
    : equilibrado ? 'Las dos ofertas valían lo mismo. Todo ha cambiado de manos.'
    : 'Todo ha cambiado de manos.';

  return {
    tratoId: x.id, tiendaId: x.tiendaId, personajeId: x.personajeId, tipo, fin, entrega, recibe, pcEntrega, pcRecibe,
    ...(servicio ? { servicio } : {}), ...(motivo ? { motivo, causa } : {}), ...(equilibrado ? { equilibrado } : {}), titulo, frase,
  };
}

/** Junta varios resúmenes del mismo momento en uno (una compra de la tienda y otra de la trastienda a la vez). */
export function unirResumenes(rs: ResumenTrato[]): ResumenTrato {
  const [r0, ...resto] = rs;
  if (!resto.length) return r0;
  return resto.reduce((a, b) => ({
    ...a,
    entrega: [...a.entrega, ...b.entrega], recibe: [...a.recibe, ...b.recibe],
    pcEntrega: a.pcEntrega + b.pcEntrega, pcRecibe: a.pcRecibe + b.pcRecibe,
  }), r0);
}

/**
 * Los tratos que acaban de terminar entre dos estados, con su resumen: los que estaban abiertos en `antes` y ya no, y los
 * que nacen ya cerrados (las compras del escaparate) si son de después de `desde` (para no contar los viejos al cargar la
 * campaña). Varias compras al precio del mismo personaje a la vez salen juntas.
 */
export function tratosTerminados(antes: Estado, ahora: Estado, desde: number, vale: (x: Trato) => boolean = () => true): ResumenTrato[] {
  const previos = new Map((antes.tratos ?? []).map((x) => [x.id, x]));
  const fuera: ResumenTrato[] = [];
  const compras = new Map<string, ResumenTrato[]>();
  for (const x of ahora.tratos ?? []) {
    if (!conResumen(x) || !tratoTerminado(x) || !vale(x)) continue;
    const p = previos.get(x.id);
    if (p) { if (!tratoTerminado(p)) fuera.push(resumenTrato(antes, x)); continue; }
    // Nace terminado: solo las compras recientes de una tienda que ya estaba cargada
    if (!x.alPrecio || x.actualizada < desde || !(antes.tiendas ?? []).some((t) => t.id === x.tiendaId)) continue;
    const r = resumenTrato(antes, x);
    compras.set(x.personajeId, [...(compras.get(x.personajeId) ?? []), r]);
  }
  return [...fuera, ...[...compras.values()].map(unirResumenes)];
}

/**
 * Los resúmenes que siguen siendo verdad cuando el servidor ya ha contestado: el trato sigue terminado en el estado
 * guardado. Una compra que el servidor rechaza (otra jugadora se llevó lo último a la vez) desaparece al deshacerse en
 * este navegador, y su «Compra hecha» no se enseña (auditoría 2026-12-31, C1).
 */
export function resumenesConfirmados(espera: ResumenTrato[], ahora: Estado): ResumenTrato[] {
  const tratos = new Map((ahora.tratos ?? []).map((x) => [x.id, x]));
  return espera.filter((r) => r.fin === 'fallido' || (tratos.has(r.tratoId) && tratoTerminado(tratos.get(r.tratoId)!)));
}
