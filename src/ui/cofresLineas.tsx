// Las piezas con las que el Máster prepara lo que hay en un cofre, comunes al cofre (Cofres.tsx) y a su categoría
// (CategoriasCofre.tsx): cada línea con su probabilidad, los porcentajes de rareza, lo que se puede añadir y las imágenes.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cargarCompendio } from '../data/compendio';
import { arbolCarpetas, coincideBusqueda, datosFichaNueva, etiquetasUsadas } from '../domain/bibliotecaMaster';
import { fichasDeFuente, formulaValida, PESOS_NIVEL, rangoFormula, type CategoriaCofre, type FuenteAzar, type LineaCofre } from '../domain/cofres';
import type { EntradaCompendio, EntradaObjeto } from '../domain/compendio';
import { edicionDe } from '../domain/ediciones';
import { CLAVES, NOMBRE_MONEDA, type ClaveMoneda } from '../domain/monedas';
import { entradaHallada, hallarObjetos, porElegir } from '../domain/objetosMagicos';
import { datosDeCompendio } from '../domain/plantillasTienda';
import { CATEGORIAS, COLOR_RAREZA, fmtNum, RAREZAS } from '../domain/reglas';
import { SURTIDO_MAX, surtidoDeCompendio } from '../domain/surtidoCompendio';
import type { Categoria, FichaObjeto, Rareza } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { EtiquetaEdicion } from './Edicion';
import { VentanaBase } from './ElegirBase';
import { GemaRareza } from './GemaRareza';
import { UI } from './iconos';
import { Icono, ImagenObjeto, Moneda } from './piezas';
import { SelectorImagen } from './SelectorImagen';
import '../styles/editor.css';

export const CARPETA_NUEVOS = 'Creados en cofres';
const CARPETA_COMPENDIO = 'Del compendio';
export const nuevoIdLinea = () => `l${crypto.randomUUID().slice(0, 8)}`;

/** Un número entero entre dos, para `Campo`. */
export const entre = (min: number, max: number) => (v: string) => /^\d+$/.test(v) && +v >= min && +v <= max;

/** Una línea de contenido, editable en su sitio. */
export function LineaEditor(p: PropsLinea) {
  const { l, onCambiar } = p;
  return (
    <div className="co-l-todo">
      <ContenidoLinea {...p} />
      <label className="co-l-prob" title="En cuántos cofres de cada cien sale esta línea. Con 100, siempre">Sale el
        <Campo className="co-num" valor={String(l.prob ?? 100)} etiqueta="Probabilidad de que salga, en %" valida={entre(1, 100)}
          onGuardar={(v) => onCambiar({ ...l, prob: +v < 100 ? +v : undefined })} />%
      </label>
    </div>
  );
}

interface PropsLinea {
  l: LineaCofre; bib: FichaObjeto[]; /** De quién son los porcentajes si la línea no tiene los suyos. */ cat: Pick<CategoriaCofre, 'nombre' | 'pesos'>;
  /** `con`: la biblioteca con lo recién traído del compendio. */
  onCambiar: (l: LineaCofre, con?: FichaObjeto[]) => void;
}

function ContenidoLinea({ l, bib, cat, onCambiar }: PropsLinea) {
  if (l.tipo === 'fija') {
    const f = bib.find((x) => x.id === l.fichaId);
    return (
      <div className="co-l-cuerpo">
        <span className="co-l-ic"><ImagenObjeto o={f} /></span>
        <span className="co-l-nombre">{f ? <><GemaRareza rareza={f.rareza} size={14} />{f.nombre}</> : 'Ficha quitada de la biblioteca'}</span>
        <label className="co-l-num">×<Campo className="co-num" valor={String(l.cantidad)} etiqueta="Cantidad" valida={entre(1, 999)} onGuardar={(v) => onCambiar({ ...l, cantidad: +v })} /></label>
      </div>
    );
  }
  if (l.tipo === 'monedas') {
    const [min, max] = formulaValida(l.formula) ? rangoFormula(l.formula) : [0, 0];
    return (
      <div className="co-l-cuerpo">
        <span className="co-l-ic"><Moneda k={l.moneda} tam={22} titulo={false} /></span>
        <Campo className="co-l-formula" valor={l.formula} etiqueta="Cuántas monedas" valida={formulaValida} onGuardar={(formula) => onCambiar({ ...l, formula })} />
        <select value={l.moneda} aria-label="Moneda" onChange={(e) => onCambiar({ ...l, moneda: e.target.value as ClaveMoneda })}>
          {CLAVES.map((k) => <option key={k} value={k}>{NOMBRE_MONEDA[k]}</option>)}
        </select>
        <span className="co-l-rango">{min === max ? fmtNum(min) : `${fmtNum(min)}–${fmtNum(max)}`}</span>
      </div>
    );
  }
  return <LineaAzar l={l} bib={bib} cat={cat} onCambiar={onCambiar} />;
}

function LineaAzar({ l, bib, cat, onCambiar }: PropsLinea & { l: Extract<LineaCofre, { tipo: 'azar' }> }) {
  const [pesosAbiertos, setPesosAbiertos] = useState(false);
  const carpetas = useMemo(() => arbolCarpetas(bib), [bib]);
  const etiquetas = useMemo(() => etiquetasUsadas(bib), [bib]);
  const posibles = fichasDeFuente(bib, l.fuente).length;
  const pesos = l.pesos ?? cat.pesos;
  const valor = l.fuente.carpeta ? `c:${l.fuente.carpeta}` : l.fuente.etiqueta ? `e:${l.fuente.etiqueta}` : l.fuente.categoria ? `k:${l.fuente.categoria}` : '';
  const elegirFuente = (v: string) => {
    const fuente: FuenteAzar = v.startsWith('c:') ? { carpeta: v.slice(2) } : v.startsWith('e:') ? { etiqueta: v.slice(2) } : v.startsWith('k:') ? { categoria: v.slice(2) as Categoria } : {};
    onCambiar({ ...l, fuente });
  };
  return (
    <div className="co-l-azar">
      <div className="co-l-cuerpo">
        <span className="co-l-ic"><Icono d={UI.dado} size={18} /></span>
        <Campo className="co-l-formula" valor={l.cuantos} etiqueta="Cuántos objetos" valida={formulaValida} onGuardar={(cuantos) => onCambiar({ ...l, cuantos })} />
        <span className="co-l-de">al azar de</span>
        <select value={valor} aria-label="De dónde salen" onChange={(e) => elegirFuente(e.target.value)}>
          <option value="">Toda la biblioteca</option>
          {carpetas.length > 0 && <optgroup label="Carpetas">{carpetas.map((n) => <option key={n.ruta} value={`c:${n.ruta}`}>{'  '.repeat(n.nivel)}{n.nombre} ({n.total})</option>)}</optgroup>}
          {etiquetas.length > 0 && <optgroup label="Etiquetas">{etiquetas.map((x) => <option key={x.etiqueta} value={`e:${x.etiqueta}`}>#{x.etiqueta} ({x.total})</option>)}</optgroup>}
          <optgroup label="Categorías">{CATEGORIAS.map((k) => <option key={k} value={`k:${k}`}>{k}</option>)}</optgroup>
        </select>
        <span className={`co-l-posibles ${posibles ? '' : 'vacio'}`}>{posibles ? `${posibles} ${posibles === 1 ? 'posible' : 'posibles'}` : 'no hay ninguno en tu biblioteca'}</span>
        {l.fuente.categoria && <Surtir key={l.fuente.categoria} categoria={l.fuente.categoria} bib={bib} onTraidas={(con) => onCambiar(l, con)} />}
      </div>
      <div className="co-l-pesos">
        {/* La barra de pesos: cuánto sale cada rareza (con su gema, no solo su color) */}
        <BarraPesos pesos={pesos} abierta={pesosAbiertos} onClick={() => setPesosAbiertos(!pesosAbiertos)} />
        <span className="co-l-pesos-txt">{l.pesos ? 'Porcentajes propios' : `Los de ${cat.nombre}`}</span>
        <label className="co-check"><input type="checkbox" checked={!!l.repetir} onChange={(e) => onCambiar({ ...l, repetir: e.target.checked || undefined })} />Puede repetir</label>
        <label className="co-check" title="No sale nada de lo que ya lleva la party (ni lo del alijo)"><input type="checkbox" checked={!!l.nuevo} onChange={(e) => onCambiar({ ...l, nuevo: e.target.checked || undefined })} />Nada que ya tengan</label>
        <label className="co-garantia" title="Si no sale, lo menos raro se cambia por algo de esa rareza o mejor">
          Garantía
          <select value={l.garantia ?? ''} onChange={(e) => onCambiar({ ...l, garantia: (e.target.value || undefined) as Rareza | undefined })}>
            <option value="">ninguna</option>
            {RAREZAS.slice(1).map((r) => <option key={r} value={r}>al menos un {r}</option>)}
          </select>
        </label>
      </div>
      {pesosAbiertos && (
        <PesosRareza pesos={pesos} onCambiar={(p) => onCambiar({ ...l, pesos: p })}>
          {l.pesos && <button type="button" className="btn sec" onClick={() => { const { pesos: _p, ...sin } = l; onCambiar(sin); }}>Usar los de la categoría</button>}
        </PesosRareza>
      )}
    </div>
  );
}

const parte = (p: Record<Rareza, number>, r: Rareza) => Math.round((p[r] / (RAREZAS.reduce((s, x) => s + p[x], 0) || 1)) * 100);

/** Cuánto sale cada rareza, de un vistazo (y, si se pulsa, para cambiarlo). */
export function BarraPesos({ pesos, abierta, onClick }: { pesos: Record<Rareza, number>; abierta?: boolean; onClick?: () => void }) {
  const titulo = RAREZAS.filter((r) => pesos[r] > 0).map((r) => `${r}: ${parte(pesos, r)} %`).join(' · ');
  const tramos = RAREZAS.filter((r) => pesos[r] > 0).map((r) => <span key={r} className="cof-barra-tramo" style={{ flexGrow: pesos[r], background: COLOR_RAREZA[r] }} />);
  return onClick
    ? <button type="button" className="cof-barra" onClick={onClick} aria-expanded={abierta} aria-label={`Porcentajes: ${titulo}`} title={titulo}>{tramos}</button>
    : <span className="cof-barra" role="img" aria-label={titulo} title={titulo}>{tramos}</span>;
}

/** El porcentaje de cada rareza, a mano o según el nivel de la party. */
export function PesosRareza({ pesos, onCambiar, children }: { pesos: Record<Rareza, number>; onCambiar: (p: Record<Rareza, number>) => void; children?: ReactNode }) {
  const suma = RAREZAS.reduce((s, r) => s + pesos[r], 0);
  return (
    <div className="co-pesos">
      {RAREZAS.map((r) => (
        <label key={r} className="co-peso">
          <GemaRareza rareza={r} size={14} texto />
          <Campo className="co-num" valor={String(pesos[r])} etiqueta={`Porcentaje de ${r}`} valida={entre(0, 100)} onGuardar={(v) => onCambiar({ ...pesos, [r]: +v })} />%
        </label>
      ))}
      {suma !== 100 && <span className="co-suma">Suman {suma}: se reparten en proporción ({RAREZAS.filter((r) => pesos[r] > 0).map((r) => `${r} ${parte(pesos, r)} %`).join(', ')})</span>}
      <span className="co-preajustes" role="group" aria-label="Porcentajes según el nivel de la party">
        {PESOS_NIVEL.map((n) => <button key={n.nombre} type="button" className="btn sec" onClick={() => onCambiar({ ...n.pesos })}>{n.nombre}</button>)}
      </span>
      {children}
    </div>
  );
}

/**
 * Llena la biblioteca con objetos de un tipo del compendio (de la edición de la campaña). `traer` devuelve la biblioteca con
 * ellos, o null si no hay ninguno o no ha podido; `aviso` lo cuenta.
 */
function useSurtir(bib: FichaObjeto[]) {
  const { estado, hacerBiblioteca } = useCofre();
  const [aviso, setAviso] = useState('');
  const [trayendo, setTrayendo] = useState(false);
  // El compendio tarda: se parte de la biblioteca de cuando llega
  const alLlegar = useRef({ bib, hacerBiblioteca });
  alLlegar.current = { bib, hacerBiblioteca };
  const traer = async (categoria: Categoria): Promise<FichaObjeto[] | null> => {
    setAviso('Trayendo del compendio…'); setTrayendo(true);
    try {
      const compendio = await cargarCompendio();
      const { bib: ahora, hacerBiblioteca: hacer } = alLlegar.current;
      const fichas = surtidoDeCompendio(compendio, ahora, categoria, edicionDe(estado))
        .map((datos) => ({ id: `f${crypto.randomUUID().slice(0, 10)}`, datos: { ...datos, carpeta: `${CARPETA_COMPENDIO}/${categoria.replace('/', ' y ')}` } }));
      if (!fichas.length) { setAviso(`El compendio no tiene ${fichasDeFuente(ahora, { categoria }).length ? 'más' : 'nada'} de «${categoria}»`); return null; }
      if (hacer({ tipo: 'bib-crear', fichas })) { setAviso(''); return null; }
      setAviso(`${fichas.length} de «${categoria}» más en tu biblioteca`);
      return [...ahora, ...fichas.map(({ id, datos }) => ({ ...datos, id }) as FichaObjeto)];
    } catch { setAviso('No ha llegado el compendio: prueba otra vez'); return null; } finally { setTrayendo(false); }
  };
  return { traer, aviso, trayendo };
}

/** «Traer del compendio», junto a una línea al azar. La línea solo se vuelve a tirar si antes no tenía de dónde salir. */
function Surtir({ categoria, bib, onTraidas }: { categoria: Categoria; bib: FichaObjeto[]; onTraidas: (con: FichaObjeto[]) => void }) {
  const { traer: traerDe, aviso } = useSurtir(bib);
  const traidas = useRef(onTraidas);
  traidas.current = onTraidas;
  const traer = async () => {
    const vacia = !fichasDeFuente(bib, { categoria }).length;
    const con = await traerDe(categoria);
    if (con && vacia) traidas.current(con);
  };
  return aviso ? <span className="co-l-posibles" role="status">{aviso}</span>
    : <button type="button" className="enlace" title={`Añade a tu biblioteca hasta ${SURTIDO_MAX} del compendio, de todas las rarezas`} onClick={() => void traer()}>Traer del compendio</button>;
}

/**
 * Lo que se puede añadir a un cofre o a una categoría: un objeto concreto (de la biblioteca, del compendio o creado ahí
 * mismo), un tipo de objeto, algo al azar o monedas. `onLinea` recibe la biblioteca con la ficha nueva, si la ha habido.
 */
export function AnadirLinea({ bib, onLinea }: { bib: FichaObjeto[]; onLinea: (l: LineaCofre, bib: FichaObjeto[]) => void }) {
  const { hacerBiblioteca } = useCofre();
  const [tipos, setTipos] = useState(false);
  const { traer, aviso, trayendo } = useSurtir(bib);
  const anadir = useRef(onLinea);
  anadir.current = onLinea;
  /** «Siempre una poción» tiene que poder cumplirse: si no hay ninguna en la biblioteca, se traen del compendio. */
  const unTipo = async (categoria: Categoria) => {
    setTipos(false);
    const con = fichasDeFuente(bib, { categoria }).length ? bib : await traer(categoria);
    anadir.current({ id: nuevoIdLinea(), tipo: 'azar', fuente: { categoria }, cuantos: '1' }, con ?? bib);
  };
  const fija = (fichaId: string, con = bib) => onLinea({ id: nuevoIdLinea(), tipo: 'fija', fichaId, cantidad: 1 }, con);
  const crear = (datos: ReturnType<typeof datosFichaNueva>) => {
    const id = `f${crypto.randomUUID().slice(0, 10)}`;
    if (!hacerBiblioteca({ tipo: 'bib-crear', fichas: [{ id, datos }] })) fija(id, [...bib, { ...datos, id } as FichaObjeto]);
  };
  /** Del compendio: la ficha que ya hubiera con su nombre y edición o, si no, una nueva (secreta, en «Del compendio»). */
  const deCompendio = (x: EntradaObjeto) => {
    const datos = datosDeCompendio(x);
    const ya = bib.find((f) => f.nombre === datos.nombre && (f.edicion ?? x.version) === x.version);
    if (ya) fija(ya.id); else crear({ ...datos, carpeta: CARPETA_COMPENDIO });
  };
  return (
    <>
      <div className="co-anadir">
        <BuscarFicha bib={bib} onElegir={(id) => fija(id)} onCrear={(nombre) => crear(datosFichaNueva(nombre, { carpeta: CARPETA_NUEVOS }))} onCompendio={deCompendio} />
        <button type="button" className={`btn ${tipos ? 'pri' : 'sec'}`} aria-expanded={tipos} disabled={trayendo} onClick={() => setTipos(!tipos)}><Icono d={UI.mas} size={15} />Un tipo de objeto</button>
        <button type="button" className="btn sec" onClick={() => onLinea({ id: nuevoIdLinea(), tipo: 'azar', fuente: {}, cuantos: '1' }, bib)}><Icono d={UI.dado} size={15} />Al azar</button>
        <button type="button" className="btn sec" onClick={() => onLinea({ id: nuevoIdLinea(), tipo: 'monedas', moneda: 'po', formula: '2d6 × 10' }, bib)}>Monedas</button>
      </div>
      {aviso && !tipos && <p className="co-ayuda" role="status">{aviso}</p>}
      {tipos && (
        <div className="co-tipos-obj" role="group" aria-label="Qué tipo de objeto">
          {CATEGORIAS.map((k) => (
            <button key={k} type="button" className="co-tipo-obj" onClick={() => void unTipo(k)}>
              <span className="co-l-ic"><ImagenObjeto o={{ icono: datosFichaNueva('x', { categoria: k }).icono }} /></span>{k}<small>{fichasDeFuente(bib, { categoria: k }).length}</small>
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/** Las imágenes propias de un cofre o de una categoría: cerrado y, si se quiere, abierto. */
export function ImagenesCofre({ imagenUrl, imagenAbiertaUrl, onCambiar }: { imagenUrl?: string; imagenAbiertaUrl?: string; onCambiar: (d: { imagenUrl?: string; imagenAbiertaUrl?: string }) => void }) {
  return (
    <div className="co-imagenes">
      <div><span className="co-rot">Cerrado</span><SelectorImagen etiqueta="Imagen del cofre cerrado" url={imagenUrl} lado={512} galeria={<></>} onIcono={() => {}}
        onImagen={(url) => onCambiar(url ? { imagenUrl: url } : { imagenUrl: undefined, imagenAbiertaUrl: undefined })} /></div>
      {imagenUrl && <div><span className="co-rot">Abierto</span><SelectorImagen etiqueta="Imagen del cofre abierto" url={imagenAbiertaUrl} lado={512} galeria={<></>} onIcono={() => {}} onImagen={(url) => onCambiar({ imagenAbiertaUrl: url })} /></div>}
      <p className="co-ayuda">{imagenUrl ? 'La de abierto es opcional: sin ella, se ve la misma con la luz del botín.' : 'Sin imagen se usa el dibujo. Quedan mejor las que tienen el fondo transparente.'}</p>
    </div>
  );
}

/**
 * Añadir un objeto fijo: buscar en la biblioteca, en el compendio (con `onCompendio`: normales y mágicos, de la edición
 * de la campaña) o crearlo ahí mismo (queda en «Creados en cofres», secreto).
 */
export function BuscarFicha({ bib, onElegir, onCrear, onCompendio, texto = onCompendio ? 'Añadir objeto: de tu biblioteca o del compendio…' : 'Añadir objeto: escribe su nombre…' }: { bib: FichaObjeto[]; onElegir: (id: string) => void; onCrear: (nombre: string) => void; onCompendio?: (x: EntradaObjeto) => void; texto?: string }) {
  const { estado } = useCofre();
  const edicion = edicionDe(estado);
  const [compendio, setCompendio] = useState<EntradaCompendio[]>();
  // Un «+1 Weapon» suelto: hay que decir sobre qué arma
  const [sinBase, setSinBase] = useState<EntradaObjeto | null>(null);
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const listaId = useId();
  const encontradas = q.trim() ? bib.filter((f) => coincideBusqueda(f, q)).slice(0, 8) : [];
  const exacta = bib.some((f) => f.nombre.trim().toLowerCase() === q.trim().toLowerCase());
  // El compendio pesa: se trae al empezar a escribir
  const conCompendio = !!onCompendio && q.trim().length >= 2;
  useEffect(() => {
    if (!conCompendio) return;
    let vivo = true;
    cargarCompendio().then((l) => { if (vivo) setCompendio(l); }).catch(() => { /* sin compendio, queda la biblioteca */ });
    return () => { vivo = false; };
  }, [conCompendio]);
  // Lo que ya está en la biblioteca no se repite
  const enBib = useMemo(() => new Set(bib.map((f) => `${f.nombre}|${f.edicion ?? edicion}`)), [bib, edicion]);
  const delCompendio = useMemo(() => (conCompendio && compendio ? hallarObjetos(compendio, q, edicion, 40, true).filter((h) => !enBib.has(`${h.nombre}|${h.x.version}`)).slice(0, 20) : []), [conCompendio, compendio, q, edicion, enBib]);
  const lista = useRef<HTMLUListElement>(null);
  useEffect(() => { lista.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }, [i]);
  type Opcion = { id: string; f?: FichaObjeto; h?: (typeof delCompendio)[number] };
  const opciones: Opcion[] = [
    ...encontradas.map((f) => ({ id: f.id, f })), ...delCompendio.map((h) => ({ id: h.x.id + (h.base?.id ?? ''), h })), ...(q.trim() && !exacta ? [{ id: '' }] : []),
  ];
  const elegir = (k: number) => {
    const o = opciones[k];
    if (!o) return;
    if (o.f) onElegir(o.f.id);
    else if (o.h) { const x = entradaHallada(o.h); if (porElegir(x)) setSinBase(x); else onCompendio?.(x); }
    else onCrear(q.trim());
    setQ(''); setI(0);
  };
  const tecla = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(opciones.length - 1, x + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); elegir(i); }
    else if (e.key === 'Escape') setQ('');
  };
  return (
    <div className="co-buscar">
      {sinBase && <VentanaBase x={sinBase} compendio={compendio ?? []} onCerrar={() => setSinBase(null)} onElegir={(x) => { onCompendio?.(x); setSinBase(null); }} />}
      <label className="buscar">
        <span className="sr-only">Añadir un objeto</span>
        <Icono d={UI.lupa} />
        <input type="search" value={q} placeholder={texto} onChange={(e) => { setQ(e.target.value); setI(0); }} onKeyDown={tecla}
          role="combobox" aria-expanded={opciones.length > 0} aria-controls={listaId} aria-autocomplete="list" />
      </label>
      {opciones.length > 0 && (
        <ul ref={lista} id={listaId} className="co-sugerencias" role="listbox">
          {opciones.map((o, k) => (
            <li key={o.id || 'crear'} role="option" aria-selected={k === i} className={k === i ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); elegir(k); }} onMouseEnter={() => setI(k)}>
              {o.f ? <><span className="co-l-ic"><ImagenObjeto o={o.f} /></span><GemaRareza rareza={o.f.rareza} size={13} />{o.f.nombre}{o.f.carpeta && <small>{o.f.carpeta}</small>}</>
                : o.h ? <><span className="co-l-ic"><ImagenObjeto o={{ imagenUrl: o.h.x.iconoUrl ?? o.h.base?.iconoUrl, icono: o.h.x.objeto.icono }} /></span><GemaRareza rareza={o.h.x.objeto.rareza} size={13} />{o.h.nombre}<small>Compendio</small><EtiquetaEdicion edicion={o.h.x.version} /></>
                : <><Icono d={UI.mas} size={14} />Crear «{q.trim()}»<small>en {CARPETA_NUEVOS}, secreto</small></>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Un texto que se guarda al salir de él o con Enter (y vuelve a lo guardado con Escape o si no vale). */
export function Campo({ valor, etiqueta, onGuardar, valida, multilinea, placeholder, className = '' }: {
  valor: string; etiqueta: string; onGuardar: (v: string) => void; valida?: (v: string) => boolean; multilinea?: boolean; placeholder?: string; className?: string;
}) {
  const [v, setV] = useState(valor);
  const [antes, setAntes] = useState(valor);
  if (valor !== antes) { setAntes(valor); setV(valor); }
  const malo = !!valida && !valida(v);
  const guardar = () => { if (v !== valor && !malo) onGuardar(v); else if (malo) setV(valor); };
  const props = {
    value: v, 'aria-label': etiqueta, placeholder, className: `co-campo ${malo ? 'malo' : ''} ${className}`,
    onChange: (e: { target: { value: string } }) => setV(e.target.value), onBlur: guardar,
  };
  return multilinea
    ? <textarea {...props} rows={3} />
    : <input {...props} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setV(valor); }} />;
}
