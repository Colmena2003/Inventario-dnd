// El tablero de investigación (herramienta «investigacion», domain/investigacion.ts), en el cofre: una mesa de madera
// donde la party y el DM extienden pergaminos (imágenes, notas, pistas y fichas de la campaña), los sujetan con sellos
// de lacre y los unen con cordel. Arriba, los tableros como cintas de tela; a la izquierda, lo que se puede clavar;
// abajo a la derecha, el zoom.
//
// La mesa es HTML y SVG con la cámara de tablero/camara.ts (no el lienzo de la Mesa: aquí no hay mapa que pintar, solo
// papel, y así no depende de WebGL). Se arrastra el fondo para moverse y la rueda acerca; un pergamino se arrastra por
// el papel; del sello sale el cordel: se suelta en otro sello para atarlos, o en la mesa vacía para clavar una nota ya
// atada. Clic derecho en cualquier cosa: su menú. Doble clic en un pergamino: se ve en grande.

import { forwardRef, memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as EventoPuntero } from 'react';
import type { CuerpoAccionInvestigacion } from '../../domain/accionesInvestigacion';
import { CuotaLlena, estadoCuota, motivoArchivo } from '../../domain/imagenes';
import { loCambiado } from '../../domain/loCambiado';
import {
  autorDe, diasDe, textoDia, zonasDe, NOMBRE_ZONA_MAX, ZONA_MIN, type ZonaInv, type ColorSello, COLORES_CINTA, COLORES_CORDEL, COLORES_SELLO, colorCinta, colorSello, cordelesDe, cordelVisto, curvaCordel, DIBUJOS_SELLO, esSuyo, piezaVista,
  ETIQUETA_MAX, giroDe, puntoCordel, tMasCercano, NOMBRE_SELLO_MAX, pxSello, TAMANOS_SELLO, hexCordel, marcoDe, NOMBRE_TABLERO_MAX, NOTA_MAX, piezasDe, PISTA_MAX, puedeCortar, SELLO_DE_TIPO,
  tableroInicial, tablerosInv, TITULO_MAX, type ColorCinta, type ColorCordel, type CordelInv, type TamanoSello, type DatosCordel, type DatosPieza, type EnlaceInv,
  type PiezaInv, type Sello, type TableroInv, type TipoEnlace, type TipoPieza,
} from '../../domain/investigacion';
import { libroDe } from '../../domain/bestiario';
import { mapaAtlas, marcasAtlas } from '../../domain/atlas';
import { puedeVerDocumento } from '../../domain/diario';
import { primerNombre } from '../../domain/reglas';
import type { Estado } from '../../domain/tipos';
import { aMundo, desplazar, encuadrar, limitarZoom, zoomEn, zoomRueda, type Camara } from '../../tablero/camara';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { useCerrarSinPerder } from '../preguntar';
import { useDetalle } from '../detalleCtx';
import { UI } from '../iconos';
import { ICONOS, JUEGO } from '../iconosJuego';
import { ICONO_CLASE } from '../iconosClase';
import { useLienzo } from '../lienzo';
import { useMenuContextual, type OpcionMenu } from '../Menu';
import { Esquinas, Icono } from '../piezas';
import { DIBUJO_SELLO } from './iconosInvestigacion';
import '../../styles/investigacion.css';
import { Imagen } from '../Imagen';
import { EntradaNumero } from '../EntradaNumero';

/** Lo escondido por el Máster: la capucha (lorc/hood, la del pícaro). */
const CAPUCHA = ICONO_CLASE['Pícaro'];

/** El tablero que se dejó abierto, por campaña y en este navegador. */
const claveTablero = (campana: string) => `investigacion:tablero:${campana}`;
const leerRecordado = (campana: string) => { try { return localStorage.getItem(claveTablero(campana)); } catch { return null; } };
const recordar = (campana: string, id: string) => { try { localStorage.setItem(claveTablero(campana), id); } catch { /* sin almacenamiento */ } };

const ZOOM_PASO = 1.3;
/** Lo que mide el dibujo de la madera antes de repetirse (las vetas y los tablones). */
const TESELA = 420;

/** El color y el trazo con que salen los cordeles nuevos: lo último que se eligió, en este navegador. */
const CLAVE_PLUMA = 'investigacion:pluma';
function leerPluma(): { color: ColorCordel; trazos: boolean } {
  try {
    const p = JSON.parse(localStorage.getItem(CLAVE_PLUMA) ?? 'null') as { color?: ColorCordel; trazos?: boolean } | null;
    if (p && COLORES_CORDEL.some((c) => c.id === p.color)) return { color: p.color!, trazos: !!p.trazos };
  } catch { /* sin almacenamiento */ }
  return { color: 'rojo', trazos: false };
}
const guardarPluma = (p: { color: ColorCordel; trazos: boolean }) => { try { localStorage.setItem(CLAVE_PLUMA, JSON.stringify(p)); } catch { /* sin almacenamiento */ } };
/** Lo que hay que mover el ratón para que un clic pase a ser un arrastre (px de pantalla). */
const UMBRAL = 4;

/** Qué es cada cosa de la campaña al traerla, y su sello. */
const ENLACES: { id: TipoEnlace; nombre: string; sello: Sello }[] = [
  { id: 'personaje', nombre: 'La party', sello: { color: 'oro', dibujo: 'persona' } },
  { id: 'conocido', nombre: 'Personajes conocidos', sello: { color: 'azul', dibujo: 'persona' } },
  { id: 'criatura', nombre: 'Bestiario', sello: { color: 'rojo', dibujo: 'calavera' } },
  { id: 'objeto', nombre: 'Biblioteca', sello: { color: 'oro', dibujo: 'cofre' } },
  { id: 'documento', nombre: 'Diario', sello: { color: 'oro', dibujo: 'pergamino' } },
  { id: 'lugar', nombre: 'Atlas', sello: { color: 'verde', dibujo: 'estrella' } },
];

/** Quién mira, para saber qué tiene a la vista del Diario y del Atlas. */
interface Mira { esDm: boolean; mios: string[] }
const miraDe = (rol: { tipo: string; personajeId?: string } | null): Mira =>
  ({ esDm: rol?.tipo === 'dm', mios: rol?.tipo === 'jugador' && rol.personajeId ? [rol.personajeId] : [] });

/**
 * Lo que se sabe de la ficha a la que lleva un enlace, con lo que ve quien mira (null si ya no está). `estado`: la
 * persona conocida ha muerto o ha desaparecido (su retrato cambia solo). `fuera`: quien mira no la tiene a la vista (una
 * página del Diario que no le han enseñado, un lugar secreto del Atlas).
 */
interface Ficha { nombre: string; sub?: string; imagenUrl?: string; estado?: 'muerto' | 'desaparecido'; fuera?: true }
const FUERA: Ficha = { nombre: 'Algo que no tienes a la vista', fuera: true };

/** Una ficha de la Biblioteca reservada a un personaje (oculta o de su bolsa privada) solo la ve ese personaje. */
const veFicha = (f: { ocultaPara?: string; soloPara?: string }, m: Mira) => { const para = f.ocultaPara ?? f.soloPara; return !para || m.mios.includes(para); };
function fichaDe(e: Estado, en: EnlaceInv, m: Mira): Ficha | null {
  switch (en.tipo) {
    case 'personaje': {
      const p = e.personajes.find((x) => x.id === en.id);
      return p ? { nombre: p.nombre, sub: 'De la party', imagenUrl: p.imagenUrl } : null;
    }
    case 'conocido': {
      const c = (e.conocidos ?? []).find((x) => x.id === en.id);
      if (!c) return null;
      const estado = c.estado === 'muerto' || c.estado === 'desaparecido' ? c.estado : undefined;
      return { nombre: c.nombre, sub: c.cargo || 'Personaje conocido', imagenUrl: c.imagenUrl, ...(estado ? { estado } : {}) };
    }
    case 'criatura': {
      const c = (e.bestiario ?? []).find((x) => x.id === en.id);
      return c ? { nombre: c.nombre, sub: 'Bestiario', imagenUrl: c.imagenUrl ?? c.tokenUrl } : null;
    }
    case 'objeto': {
      const f = (e.biblioteca ?? []).find((x) => x.id === en.id);
      if (!f) return null;
      if (!veFicha(f, m) || !f.nombre) return FUERA;
      return { nombre: f.nombre, sub: 'Biblioteca', imagenUrl: f.imagenUrl };
    }
    case 'documento': {
      const d = (e.documentos ?? []).find((x) => x.id === en.id && !x.recurso);
      if (!d) return null;
      if (!puedeVerDocumento(d, m.esDm, m.mios)) return FUERA;
      return { nombre: d.titulo, sub: d.carpeta ? `Diario · ${d.carpeta}` : 'Diario', imagenUrl: d.imagenUrl };
    }
    case 'lugar': {
      const x = marcasAtlas(e).find((y) => y.id === en.id);
      if (!x) return null;
      if (x.secreta && !m.esDm) return FUERA;
      return { nombre: x.nombre, sub: `Atlas · ${mapaAtlas(e, x.mapaId)?.nombre ?? 'mapa'}` };
    }
  }
}

/** Lo que se puede traer de la campaña, por tipo: solo lo que quien mira tiene a la vista. */
function traibles(e: Estado, tipo: TipoEnlace, m: Mira): { id: string; nombre: string; sub?: string; imagenUrl?: string }[] {
  switch (tipo) {
    case 'personaje': return e.personajes.map((p) => ({ id: p.id, nombre: p.nombre, imagenUrl: p.imagenUrl }));
    case 'conocido': return (e.conocidos ?? []).map((c) => ({ id: c.id, nombre: c.nombre, sub: c.cargo, imagenUrl: c.imagenUrl }));
    // Del bestiario, el de la party (el del Máster no se trae a la mesa de todos)
    case 'criatura': return (e.bestiario ?? []).filter((c) => libroDe(c) === 'party').map((c) => ({ id: c.id, nombre: c.nombre, imagenUrl: c.imagenUrl ?? c.tokenUrl }));
    case 'objeto': return (e.biblioteca ?? []).filter((f) => f.nombre && veFicha(f, m)).map((f) => ({ id: f.id, nombre: f.nombre, imagenUrl: f.imagenUrl }));
    // Las páginas del Diario que quien mira puede leer (sin los recursos: mapas, fichas, retratos)
    case 'documento': return (e.documentos ?? []).filter((d) => !d.recurso && puedeVerDocumento(d, m.esDm, m.mios))
      .map((d) => ({ id: d.id, nombre: d.titulo, sub: d.carpeta, imagenUrl: d.imagenUrl }));
    // Los lugares del Atlas (sin los secretos, salvo para el Máster)
    case 'lugar': return marcasAtlas(e).filter((x) => m.esDm || !x.secreta)
      .map((x) => ({ id: x.id, nombre: x.nombre, sub: mapaAtlas(e, x.mapaId)?.nombre }));
  }
}

/** Una función que no cambia entre dibujos pero llama siempre a la última `f` (para no deshacer el `memo` de los papeles). */
function useFijo<A extends unknown[], R>(f: (...a: A) => R): (...a: A) => R {
  const ultima = useRef(f);
  ultima.current = f;
  return useCallback((...a: A) => ultima.current(...a), []);
}

const autorTexto = (e: Estado, autor: string) => (autor === 'dm' ? 'el Máster' : primerNombre(e.personajes.find((p) => p.id === autor)?.nombre ?? 'otro personaje'));

/** El sello de lacre, con su dibujo grabado. */
function SelloLacre({ sello, tam = 34 }: { sello: Sello; tam?: number }) {
  const c = colorSello(sello.color);
  return (
    <span className="inv-lacre" style={{ '--lacre': c.lacre, '--brillo': c.brillo, width: tam, height: tam } as CSSProperties} aria-hidden="true">
      <svg viewBox="-60 -60 120 120">
        {/* Las gotas que se escapan al apretar el sello */}
        <path className="gotas" d="M-50 8 q-10 14 4 20 M44 22 q14 6 6 18 M-14 48 q4 12 -8 12 M30 -44 q10 -8 16 2" />
        <circle className="disco" r="48" />
        <circle className="aro" r="34" />
      </svg>
      {sello.dibujo !== 'liso' && <svg className="dibujo" viewBox="0 0 512 512"><path d={DIBUJO_SELLO[sello.dibujo]} /></svg>}
    </span>
  );
}

/** Una pieza tal como la ve quien mira: `aMedias`, solo el título (lo demás lo guarda el Máster). */
type PiezaVista = PiezaInv & { aMedias?: true };

/** Quien no ha elegido rol mira como un espectador. */
const MIRON = { tipo: 'espectador' as const };

type Dialogo =
  | { tipo: 'tablero'; tablero?: TableroInv }
  /** El Máster elige quién ve una pieza. */
  | { tipo: 'para-quien'; pieza: PiezaInv }
  /** Nombre y color de una zona de tinta: nueva (con su rectángulo) o una que ya está. */
  | { tipo: 'zona'; rect?: Rect; zona?: ZonaInv }
  | { tipo: 'pieza'; pieza: TipoPieza; x: number; y: number; cordelDesde?: string; archivo?: File }
  | { tipo: 'editar'; pieza: PiezaInv }
  | { tipo: 'traer'; x: number; y: number; cordelDesde?: string }
  | { tipo: 'cordel'; cordel: CordelInv }
  | { tipo: 'ver'; pieza: PiezaInv }
  /** «¿Seguro que quieres borrarlo?» antes de borrar un tablero entero. */
  | { tipo: 'borrar-tablero'; tablero: TableroInv }
  | null;

/** Lo que pasa mientras se aprieta el ratón: mover la mesa, arrastrar un pergamino o tirar de un cordel. */
type Gesto =
  | { tipo: 'mesa'; x0: number; y0: number; cam: Camara; movido: boolean }
  /** (x, y): dónde va el pergamino ahora (el último punto, aunque la pantalla aún no lo haya pintado). */
  /** `sello`: se cogió por el sello (un clic suelto ahí empieza un cordel). */
  | { tipo: 'pieza'; id: string; x0: number; y0: number; px: number; py: number; movido: boolean; x?: number; y?: number; rueda?: boolean; sello?: boolean }
  /** Llevando un extremo de un cordel ya atado (botón de la rueda): `fijo` es la pieza del otro extremo. */
  /** Arrastrando la etiqueta de un cordel a lo largo de él (`t`: dónde va ahora). */
  | { tipo: 'etiqueta'; cordelId: string; x0: number; y0: number; movido: boolean; t?: number; mia: boolean }
  | { tipo: 'extremo'; cordelId: string; mueve: 'desde' | 'hasta'; fijo: string; x0: number; y0: number; movido: boolean }
  /** Una zona de tinta: por su nombre se mueve; por la esquina, se cambia de tamaño (`r`: cómo va ahora). */
  | { tipo: 'zona'; id: string; modo: 'mover' | 'tamano'; x0: number; y0: number; z: Rect; movido: boolean; r?: Rect }
  /** Pintando una zona nueva: de `a` (en la mesa) a donde esté el ratón. */
  | { tipo: 'zona-nueva'; a: { x: number; y: number }; x0: number; y0: number; movido: boolean; r?: Rect };

type Rect = { x: number; y: number; ancho: number; alto: number };

interface Props {
  /** Abrir la ficha de un personaje de la party (la pestaña Individual). */
  onVerPersonaje: (id: string) => void;
  /** Ir a otra pestaña con algo abierto (Bestiario, Personajes conocidos). */
  onIr: (pestana: 'bestiario' | 'conocidos' | 'diario' | 'atlas', id: string) => void;
}

export function Investigacion({ onVerPersonaje, onIr }: Props) {
  const { estado, rol, sync, hacerInvestigacion, prepararImagen, usoImagenes } = useCofre();
  const avisar = useAvisar();
  const menu = useMenuContextual();
  const detalle = useDetalle();
  const { escala } = useLienzo();
  const campana = sync.activa?.id ?? 'local';
  const firma = rol ? autorDe(rol) : null;

  const tableros = tablerosInv(estado);
  const [elegido, setElegido] = useState<string | null>(() => leerRecordado(campana));
  const tablero = tableroInicial(estado, elegido);
  const elegir = (id: string) => { setElegido(id); recordar(campana, id); };
  // Cada uno ve lo que el Máster ha enseñado: lo escondido no se pinta y la pista a medias, solo con su título
  const quienMira = rol ?? MIRON;
  const piezas = useMemo(
    () => (tablero ? piezasDe(estado, tablero.id).map((p) => piezaVista(p, quienMira)).filter((p): p is PiezaVista => !!p) : []),
    [estado, tablero, quienMira],
  );
  const cordeles = useMemo(
    () => (tablero ? cordelesDe(estado, tablero.id).filter((c) => cordelVisto(estado, c, quienMira)) : []),
    [estado, tablero, quienMira],
  );
  const zonas = useMemo(() => (tablero ? zonasDe(estado, tablero.id) : []), [estado, tablero]);
  // La línea del tiempo: ver el tablero como estaba un día (lo descubierto después se aparta)
  const dias = useMemo(() => diasDe(piezas), [piezas]);
  const [hasta, setHasta] = useState<number | null>(null);
  useEffect(() => { setHasta(null); }, [tablero?.id]);
  const futuras = useMemo(
    () => (hasta === null ? new Set<string>() : new Set(piezas.filter((p) => p.dia !== undefined && p.dia > hasta).map((p) => p.id))),
    [piezas, hasta],
  );
  const esDm = rol?.tipo === 'dm';
  const mira = useMemo(() => miraDe(rol), [rol]);
  /** El Máster puede poner cosas en secreto: lo nuevo no lo ve nadie más hasta que lo revele. */
  const [secreto, setSecreto] = useState(false);
  const secreta = esDm && secreto ? { secreta: true as const } : {};

  // La revelación: lo que el Máster enseña aparece ante todos con el lacre estampándose (una vez, y se puede saltar
  // con un clic). Lo que ya estaba revelado al abrir el tablero no se anima.
  const revelados = useRef<Map<string, number> | null>(null);
  const [estampando, setEstampando] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const ahora = new Map<string, number>();
    for (const p of piezas) if (p.revelada) ahora.set(p.id, p.revelada);
    for (const c of cordeles) if (c.revelada) ahora.set(c.id, c.revelada);
    const antes = revelados.current;
    revelados.current = ahora;
    if (!antes) return;
    const nuevos = [...ahora].filter(([id, f]) => antes.get(id) !== f).map(([id]) => id);
    if (!nuevos.length) return;
    setEstampando((s) => new Set([...s, ...nuevos]));
    // Cada estampa se apaga sola (aunque entretanto cambie otra cosa del tablero)
    window.setTimeout(() => setEstampando((s) => { const z = new Set(s); nuevos.forEach((id) => z.delete(id)); return z.size === s.size ? s : z; }), 1600);
  }, [piezas, cordeles]);
  // Al cambiar de tablero, lo que ya hay no se anima
  useEffect(() => { revelados.current = null; }, [tablero?.id]);
  // «Brom lo está moviendo»: por el canal rápido de la campaña, solo al coger y al soltar (la posición se guarda al
  // soltar, como siempre). Sin servidor no va a ningún sitio.
  const miNombre = rol?.tipo === 'dm' ? 'El Máster' : primerNombre(estado.personajes.find((x) => rol?.tipo === 'jugador' && x.id === rol.personajeId)?.nombre ?? 'Alguien');
  const [mueven, setMueven] = useState<Readonly<Record<string, string>>>({});
  const avisarMovimiento = useCallback((coge: boolean, piezaId: string) => {
    sync.efimero(coge ? { tipo: 'inv-coge', quien: sync.yoPresente, nombre: miNombre, piezaId } : { tipo: 'inv-suelta', quien: sync.yoPresente, piezaId });
  }, [sync, miNombre]);
  useEffect(() => {
    const caducan = new Map<string, number>();
    const quitar = (piezaId: string) => setMueven((m) => { if (!(piezaId in m)) return m; const { [piezaId]: _fuera, ...resto } = m; return resto; });
    const parar = sync.escucharEfimero((e) => {
      if (e.tipo !== 'inv-coge' && e.tipo !== 'inv-suelta') return;
      window.clearTimeout(caducan.get(e.piezaId));
      if (e.tipo === 'inv-suelta') { quitar(e.piezaId); return; }
      setMueven((m) => ({ ...m, [e.piezaId]: String(e.nombre).slice(0, 40) }));
      // Si se pierde el «suelta» (se cerró la pestaña), el aviso se va solo
      caducan.set(e.piezaId, window.setTimeout(() => quitar(e.piezaId), 20000));
    });
    return () => { parar(); caducan.forEach((t) => window.clearTimeout(t)); };
  }, [sync]);

  const saltarEstampa = useCallback((id: string) => setEstampando((s) => { if (!s.has(id)) return s; const z = new Set(s); z.delete(id); return z; }), []);

  const [dialogo, setDialogo] = useState<Dialogo>(null);

  const hacer = useCallback((c: CuerpoAccionInvestigacion) => {
    const motivo = hacerInvestigacion(c);
    if (motivo) avisar(motivo, true);
    return !motivo;
  }, [hacerInvestigacion, avisar]);

  /** Si quien mira puede poner cosas; si no, lo dice. */
  const puedePoner = useCallback(() => {
    if (firma) return true;
    avisar(rol?.tipo === 'espectador' ? 'Modo espectador: solo puedes mirar' : 'Elige tu personaje para usar el tablero', true);
    return false;
  }, [firma, rol, avisar]);

  // ── La cámara ──
  const mesa = useRef<HTMLDivElement>(null);
  const mundo = useRef<HTMLDivElement>(null);
  const cam = useRef<Camara>({ x: 0, y: 0, zoom: 1 });
  const madera = useRef<HTMLDivElement>(null);
  const cifraZoom = useRef<HTMLOutputElement>(null);
  // Todo lo de la cámara va directo a la pantalla, sin redibujar el tablero (ni al desplazar ni con la rueda)
  const pintar = useCallback(() => {
    const c = cam.current;
    if (mundo.current) mundo.current.style.transform = `translate(${c.x}px, ${c.y}px) scale(${c.zoom})`;
    // La veta de la madera se mueve con la mesa: una capa que solo se traslada (lo que se repite cada 420 px)
    const resto = (v: number) => ((v % TESELA) + TESELA) % TESELA - TESELA;
    if (madera.current) madera.current.style.transform = `translate3d(${resto(c.x)}px, ${resto(c.y)}px, 0)`;
    if (cifraZoom.current) cifraZoom.current.textContent = `${Math.round(limitarZoom(c.zoom) * 100)} %`;
  }, []);
  const ponerCam = useCallback((c: Camara) => { cam.current = c; pintar(); }, [pintar]);

  /** Un punto de la pantalla (clientX, clientY) en el lienzo de la mesa, y en la mesa. */
  const local = useCallback((cx: number, cy: number) => {
    const r = mesa.current?.getBoundingClientRect();
    return r ? { x: (cx - r.left) / escala, y: (cy - r.top) / escala } : { x: 0, y: 0 };
  }, [escala]);
  const enMesa = useCallback((cx: number, cy: number) => aMundo(cam.current, local(cx, cy)), [local]);
  const medida = () => ({ ancho: (mesa.current?.clientWidth ?? 1600), alto: (mesa.current?.clientHeight ?? 800) });
  const centroMesa = () => { const m = medida(); return aMundo(cam.current, { x: m.ancho / 2, y: m.alto / 2 }); };

  /** «Centrar»: todo lo clavado a la vista (o el centro de la mesa si está vacía). */
  const centrar = useCallback(() => {
    const m = { ancho: mesa.current?.clientWidth ?? 1600, alto: mesa.current?.clientHeight ?? 800 };
    const marco = marcoDe(piezas, zonas);
    ponerCam(marco ? encuadrar(marco, m, 60) : { x: m.ancho / 2, y: m.alto / 3, zoom: 1 });
  }, [piezas, zonas, ponerCam]);
  // Al cambiar de tablero, se ve entero
  const tableroId = tablero?.id;
  useEffect(() => { const t = setTimeout(centrar, 30); return () => clearTimeout(t); }, [tableroId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Espacio dos veces seguidas: todo lo clavado a la vista (como «Centrar»). No mientras se escribe ni con una ventana abierta.
  const ultimoEspacio = useRef(0);
  useEffect(() => {
    if (!tableroId) return;
    const f = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault(); // que no pulse el botón que tenga el foco ni desplace la página
      const ahora = performance.now();
      if (ahora - ultimoEspacio.current < 400) { ultimoEspacio.current = 0; centrar(); } else ultimoEspacio.current = ahora;
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [tableroId, centrar]);

  const zoomPor = (k: number) => { const m = medida(); ponerCam(zoomEn(cam.current, cam.current.zoom * k, { x: m.ancho / 2, y: m.alto / 2 })); };

  // La rueda acerca y aleja donde está el ratón
  useEffect(() => {
    const el = mesa.current;
    if (!el) return;
    const f = (e: WheelEvent) => {
      e.preventDefault();
      ponerCam(zoomEn(cam.current, zoomRueda(cam.current.zoom, e.deltaY), local(e.clientX, e.clientY)));
    };
    el.addEventListener('wheel', f, { passive: false });
    return () => el.removeEventListener('wheel', f);
  }, [ponerCam, local, tableroId]);

  // ── Arrastres ──
  const gesto = useRef<Gesto | null>(null);
  const [arrastre, setArrastre] = useState<{ id: string; x: number; y: number } | null>(null);
  /** El cordel que se está tirando (de un sello nuevo, o un extremo de uno que ya estaba: `cordelId`). */
  const [tirando, setTirando] = useState<{ desde: string; x: number; y: number; cordelId?: string } | null>(null);
  /** La pieza que hay bajo el cordel que se tira: se ilumina (`ok`: se puede atar ahí). */
  const [objetivo, setObjetivo] = useState<{ id: string; ok: boolean } | null>(null);
  const ultimoClic = useRef<{ id: string; t: number } | null>(null);
  /** Lo marcado con un clic (un papel o sello, o un cordel): Supr lo borra. */
  const [marcado, setMarcado] = useState<{ tipo: 'pieza' | 'cordel' | 'zona'; id: string } | null>(null);
  /** Con «Tinta» en la mano: arrastrar en la mesa pinta una zona nueva. */
  const [pintando, setPintando] = useState(false);
  /** El sello elegido para atar con dos clics (clic en un sello y luego en otro). */
  const [origen, setOrigen] = useState<string | null>(null);
  /** Colocando un sello suelto: sigue al ratón, translúcido, hasta el clic que lo clava. */
  const [colocando, setColocando] = useState<{ tipo: TipoPieza; x: number; y: number } | null>(null);
  const [pluma, setPluma] = useState<{ color: ColorCordel; trazos: boolean }>(leerPluma);
  const cambiarPluma = (p: { color: ColorCordel; trazos: boolean }) => { setPluma(p); guardarPluma(p); };
  const datosPluma = (): DatosCordel => ({ color: pluma.color, ...(pluma.trazos ? { trazos: true } : {}) });

  const sitio = (p: PiezaInv) => ({ x: p.x, y: p.y });
  const sitios = useMemo(() => new Map(piezas.map((p) => [p.id, sitio(p)])), [piezas]); // eslint-disable-line react-hooks/exhaustive-deps

  const piezaBajo = (cx: number, cy: number) => (document.elementFromPoint(cx, cy)?.closest('[data-pieza]') as HTMLElement | null)?.dataset.pieza ?? null;
  /** ¿Se puede atar `desde` con `hasta`? (otra pieza, y que no estén ya atadas por otro cordel) */
  const sePuedeAtar = (desde: string, hasta: string, salvo?: string) =>
    desde !== hasta && !cordeles.some((c) => c.id !== salvo && ((c.desde === desde && c.hasta === hasta) || (c.desde === hasta && c.hasta === desde)));

  const bajarMesa = (e: EventoPuntero) => {
    if (e.button !== 0) return;
    if (pintando) {
      gesto.current = { tipo: 'zona-nueva', a: enMesa(e.clientX, e.clientY), x0: e.clientX, y0: e.clientY, movido: false };
      mesa.current?.setPointerCapture(e.pointerId);
      return;
    }
    gesto.current = { tipo: 'mesa', x0: e.clientX, y0: e.clientY, cam: cam.current, movido: false };
    mesa.current?.setPointerCapture(e.pointerId);
  };
  const bajarPieza = (e: EventoPuntero, p: PiezaInv) => {
    if (e.button !== 0 || colocando) return;
    e.stopPropagation();
    e.preventDefault(); // que no se seleccione el texto al arrastrar
    gesto.current = { tipo: 'pieza', id: p.id, x0: e.clientX, y0: e.clientY, px: p.x, py: p.y, movido: false };
    mesa.current?.setPointerCapture(e.pointerId);
  };
  /** El sello, como el papel: arrastrándolo se mueve; con un clic suelto empieza un cordel (o lo ata, si ya había uno). */
  const bajarSello = (e: EventoPuntero, p: PiezaInv) => {
    if (colocando || (e.button !== 0 && e.button !== 1)) return;
    e.preventDefault();
    e.stopPropagation();
    gesto.current = { tipo: 'pieza', id: p.id, x0: e.clientX, y0: e.clientY, px: p.x, py: p.y, movido: false, sello: true, ...(e.button === 1 ? { rueda: true } : {}) };
    mesa.current?.setPointerCapture(e.pointerId);
  };
  /** Botón de la rueda apretado sobre un cordel: coge el extremo más cercano para llevarlo a otra pieza. */
  const bajarCordel = (e: EventoPuntero, c: CordelInv) => {
    if (e.button !== 1) return;
    e.preventDefault();
    e.stopPropagation();
    if (!rol || !esSuyo(c, rol)) { avisar(`Ese cordel lo ató ${autorTexto(estado, c.autor)}: solo lo cambia quien lo ató`, true); return; }
    const a = sitios.get(c.desde), b = sitios.get(c.hasta);
    if (!a || !b) return;
    const m = enMesa(e.clientX, e.clientY);
    const mueve = Math.hypot(m.x - a.x, m.y - a.y) <= Math.hypot(m.x - b.x, m.y - b.y) ? 'desde' : 'hasta';
    gesto.current = { tipo: 'extremo', cordelId: c.id, mueve, fijo: mueve === 'desde' ? c.hasta : c.desde, x0: e.clientX, y0: e.clientY, movido: true };
    setTirando({ desde: mueve === 'desde' ? c.hasta : c.desde, x: m.x, y: m.y, cordelId: c.id });
    mesa.current?.setPointerCapture(e.pointerId);
  };

  /** Una zona de tinta: por el nombre se arrastra; por la esquina de abajo a la derecha, se agranda o se encoge. */
  const bajarZona = (e: EventoPuntero, z: ZonaInv, modo: 'mover' | 'tamano') => {
    if (e.button !== 0 || colocando || pintando) return;
    e.stopPropagation();
    e.preventDefault();
    gesto.current = { tipo: 'zona', id: z.id, modo, x0: e.clientX, y0: e.clientY, z: { x: z.x, y: z.y, ancho: z.ancho, alto: z.alto }, movido: false };
    mesa.current?.setPointerCapture(e.pointerId);
  };
  /** Pinta una zona en pantalla en este rectángulo (sin guardar nada). */
  const pintarZona = (el: HTMLElement | null | undefined, r: Rect) => {
    if (!el) return;
    el.style.left = `${r.x}px`; el.style.top = `${r.y}px`; el.style.width = `${r.ancho}px`; el.style.height = `${r.alto}px`;
  };
  const elZona = (id: string) => mundo.current?.querySelector<HTMLElement>(`[data-zona="${CSS.escape(id)}"]`);
  const boceto = useRef<HTMLDivElement>(null);

  /** La etiqueta de un cordel: arrastrándola se lleva a lo largo del cordel; con un clic, sus opciones. */
  const [etiqueta, setEtiqueta] = useState<{ id: string; t: number } | null>(null);
  const bajarEtiqueta = (e: EventoPuntero, c: CordelInv) => {
    if (e.button === 1) { bajarCordel(e, c); return; }
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    gesto.current = { tipo: 'etiqueta', cordelId: c.id, x0: e.clientX, y0: e.clientY, movido: false, mia: !!rol && esSuyo(c, rol) };
    mesa.current?.setPointerCapture(e.pointerId);
  };

  // ── Lo que se mueve con el ratón, sin redibujar la mesa entera ──
  // Mientras se arrastra, React no vuelve a pintar todos los papeles y cordeles a cada movimiento (eso daba retraso):
  // se mueve directamente lo que se lleva en la mano y lo que cuelga de ello, una vez por fotograma. Al soltar, la
  // acción guarda el sitio y la mesa se pinta como siempre.
  const fantasma = useRef<HTMLDivElement>(null);
  const cordelNuevo = useRef<SVGPathElement>(null);
  const objetivoVisto = useRef<string | null>(null);
  const punto = useRef<{ x: number; y: number } | null>(null);
  const fotograma = useRef<number | null>(null);

  /**
   * Lleva el papel `id` a (x, y) y redibuja sus cordeles y sus etiquetas. El papel no se mueve de su sitio en la página:
   * se desplaza con una traslación (`--dx`, `--dy`) en su propia capa, así el navegador no lo repinta a cada paso. Sin
   * (x, y), vuelve a su sitio de verdad (al soltarlo, o si no se pudo mover).
   */
  const moverEnLaMesa = (id: string, x?: number, y?: number) => {
    const raiz = mundo.current;
    if (!raiz) return;
    const p = piezas.find((q) => q.id === id);
    if (!p) return;
    const el = raiz.querySelector<HTMLElement>(`[data-pieza="${CSS.escape(id)}"]`);
    if (x === undefined || y === undefined) {
      x = p.x; y = p.y;
      el?.style.removeProperty('--dx'); el?.style.removeProperty('--dy');
    } else if (el) {
      el.style.setProperty('--dx', `${x - p.x}px`); el.style.setProperty('--dy', `${y - p.y}px`);
    }
    for (const c of cordeles) {
      if (c.desde !== id && c.hasta !== id) continue;
      const a = c.desde === id ? { x, y } : sitios.get(c.desde), b = c.hasta === id ? { x, y } : sitios.get(c.hasta);
      if (!a || !b) continue;
      const d = curvaCordel(a, b).d;
      raiz.querySelectorAll(`[data-cordel="${CSS.escape(c.id)}"] path`).forEach((p) => p.setAttribute('d', d));
      const t = raiz.querySelector<HTMLElement>(`[data-tirilla="${CSS.escape(c.id)}"]`);
      if (t) { const q = puntoCordel(a, b, c.pos ?? 0.5); t.style.left = `${q.x}px`; t.style.top = `${q.y}px`; }
    }
  };

  const procesarMovimiento = () => {
    fotograma.current = null;
    const pt = punto.current;
    if (!pt) return;
    if (colocando && fantasma.current) {
      const m = enMesa(pt.x, pt.y);
      fantasma.current.style.left = `${m.x}px`;
      fantasma.current.style.top = `${m.y}px`;
    }
    const g = gesto.current;
    if (!g && origen) {
      // Un cordel empezado con un clic: va del sello al ratón, y lo de debajo se ilumina si se puede atar
      const m = enMesa(pt.x, pt.y);
      const a = sitios.get(origen);
      if (a && cordelNuevo.current) cordelNuevo.current.setAttribute('d', curvaCordel(a, m).d);
      const bajo = piezaBajo(pt.x, pt.y);
      const ok = bajo && bajo !== origen ? sePuedeAtar(origen, bajo) : null;
      const clave = bajo && ok !== null ? `${bajo}:${ok}` : null;
      if (clave !== objetivoVisto.current) { objetivoVisto.current = clave; setObjetivo(bajo && ok !== null ? { id: bajo, ok } : null); }
      return;
    }
    if (!g) return;
    const dx = (pt.x - g.x0) / escala, dy = (pt.y - g.y0) / escala;
    if (!g.movido && Math.hypot(dx, dy) * escala < UMBRAL) return;
    const primero = !g.movido;
    g.movido = true;
    if (g.tipo === 'mesa') {
      // Mientras se desplaza, la mesa va en su propia capa: se mueve entera sin volver a pintarla
      if (primero) mesa.current?.classList.add('desplazando');
      cam.current = desplazar(g.cam, dx, dy); pintar(); return;
    }
    if (g.tipo === 'pieza') {
      const z = cam.current.zoom;
      g.x = g.px + dx / z;
      g.y = g.py + dy / z;
      if (primero) { setArrastre({ id: g.id, x: g.px, y: g.py }); if (firma) avisarMovimiento(true, g.id); }
      moverEnLaMesa(g.id, g.x, g.y);
      return;
    }
    if (g.tipo === 'zona') {
      const z = cam.current.zoom, k = { x: dx / z, y: dy / z };
      g.r = g.modo === 'mover' ? { ...g.z, x: g.z.x + k.x, y: g.z.y + k.y }
        : { ...g.z, ancho: Math.max(ZONA_MIN, g.z.ancho + k.x), alto: Math.max(ZONA_MIN, g.z.alto + k.y) };
      pintarZona(elZona(g.id), g.r);
      return;
    }
    if (g.tipo === 'zona-nueva') {
      const b = enMesa(pt.x, pt.y);
      g.r = { x: Math.min(g.a.x, b.x), y: Math.min(g.a.y, b.y), ancho: Math.abs(b.x - g.a.x), alto: Math.abs(b.y - g.a.y) };
      if (boceto.current) { boceto.current.hidden = false; pintarZona(boceto.current, g.r); }
      return;
    }
    if (g.tipo === 'etiqueta') {
      if (!g.mia) return;
      const c = cordeles.find((x) => x.id === g.cordelId);
      const a = c && sitios.get(c.desde), b = c && sitios.get(c.hasta);
      if (!a || !b) return;
      g.t = tMasCercano(a, b, enMesa(pt.x, pt.y));
      if (primero) setEtiqueta({ id: g.cordelId, t: g.t });
      const t = mundo.current?.querySelector<HTMLElement>(`[data-tirilla="${CSS.escape(g.cordelId)}"]`);
      if (t) { const q = puntoCordel(a, b, g.t); t.style.left = `${q.x}px`; t.style.top = `${q.y}px`; }
      return;
    }
    // Tirando de un cordel: sigue al ratón y se ilumina la pieza de debajo
    const m = enMesa(pt.x, pt.y);
    const desde = g.fijo;
    if (primero) setTirando({ desde, x: m.x, y: m.y, cordelId: g.cordelId });
    const a = sitios.get(desde);
    if (a && cordelNuevo.current) cordelNuevo.current.setAttribute('d', curvaCordel(a, m).d);
    const bajo = piezaBajo(pt.x, pt.y);
    const ok = bajo && bajo !== desde ? sePuedeAtar(desde, bajo, g.cordelId) : null;
    const clave = bajo && ok !== null ? `${bajo}:${ok}` : null;
    if (clave !== objetivoVisto.current) {
      objetivoVisto.current = clave;
      setObjetivo(bajo && ok !== null ? { id: bajo, ok } : null);
    }
  };

  const moverPuntero = (e: EventoPuntero) => {
    if (!gesto.current && !colocando && !origen) return;
    punto.current = { x: e.clientX, y: e.clientY };
    if (fotograma.current === null) fotograma.current = requestAnimationFrame(procesarMovimiento);
  };

  /** La etiqueta, a donde estaba (si no se pudo guardar donde se soltó). */
  const devolverEtiqueta = (c: CordelInv) => {
    const a = sitios.get(c.desde), b = sitios.get(c.hasta);
    const t = mundo.current?.querySelector<HTMLElement>(`[data-tirilla="${CSS.escape(c.id)}"]`);
    if (a && b && t) { const q = puntoCordel(a, b, c.pos ?? 0.5); t.style.left = `${q.x}px`; t.style.top = `${q.y}px`; }
  };
  /** Suelta lo que se lleve en la mano sin guardar nada: lo que el ratón había movido vuelve a su sitio. */
  const soltarTodo = () => {
    const g = gesto.current;
    if (g?.tipo === 'pieza') { moverEnLaMesa(g.id); if (g.movido && firma) avisarMovimiento(false, g.id); }
    if (g?.tipo === 'etiqueta') { const c = cordeles.find((x) => x.id === g.cordelId); if (c) devolverEtiqueta(c); }
    if (g?.tipo === 'zona') pintarZona(elZona(g.id), g.z);
    if (boceto.current) boceto.current.hidden = true;
    if (fotograma.current !== null) { cancelAnimationFrame(fotograma.current); fotograma.current = null; }
    gesto.current = null; objetivoVisto.current = null;
    setArrastre(null); setTirando(null); setObjetivo(null); setEtiqueta(null);
  };

  const subirPuntero = (e: EventoPuntero) => {
    // Lo último cuenta: el punto exacto donde se suelta, aunque el fotograma pendiente no haya llegado
    if (fotograma.current !== null) cancelAnimationFrame(fotograma.current);
    if (gesto.current) { punto.current = { x: e.clientX, y: e.clientY }; procesarMovimiento(); }
    fotograma.current = null;
    objetivoVisto.current = null;
    const g = gesto.current;
    gesto.current = null;
    setObjetivo(null);
    if (!g) return;
    if (g.tipo === 'mesa') {
      if (g.movido) { mesa.current?.classList.remove('desplazando'); return; }
      setMarcado(null);
      if (origen && !colocando) { const desde = origen; setOrigen(null); menuClavarAtado(e, enMesa(e.clientX, e.clientY), desde); return; }
      setOrigen(null);
      // Colocando algo de la barra: este clic dice dónde va, y se abre su editor
      if (colocando) { const m = enMesa(e.clientX, e.clientY); setColocando(null); nueva(colocando.tipo, m); }
      return;
    }
    if (g.tipo === 'pieza') {
      setArrastre(null);
      if (!g.movido) {
        if (g.rueda) return;
        // Con un cordel empezado, un clic en otra cosa la ata
        if (origen && origen !== g.id) { atar(origen, g.id); setOrigen(null); return; }
        setMarcado({ tipo: 'pieza', id: g.id });
        // Doble clic (la mesa tiene el ratón mientras se aprieta: el dblclick del papel no llega): el papel se ve en
        // grande; el sello suelto abre su nombre, color y tamaño
        const u = ultimoClic.current;
        const ahora = performance.now();
        ultimoClic.current = { id: g.id, t: ahora };
        const p = piezas.find((x) => x.id === g.id);
        if (u?.id === g.id && ahora - u.t < 400 && p) {
          ultimoClic.current = null;
          setOrigen(null);
          if (p.tipo !== 'sello') setDialogo({ tipo: 'ver', pieza: p });
          else if (rol && esSuyo(p, rol)) setDialogo({ tipo: 'editar', pieza: p });
          else avisar(`Ese sello lo puso ${autorTexto(estado, p.autor)}: solo lo cambia quien lo puso`, true);
          return;
        }
        // Un clic suelto en el sello empieza un cordel (otro clic en el mismo, lo suelta)
        if (g.sello && firma) setOrigen((o) => (o === g.id ? null : g.id));
        return;
      }
      if (firma) avisarMovimiento(false, g.id);
      if (g.x === undefined || g.y === undefined) return;
      const a = { x: g.x, y: g.y };
      const p = piezas.find((x) => x.id === g.id);
      // Si no se puede mover, vuelve a su sitio (lo había movido el ratón, no la mesa)
      const devolver = () => moverEnLaMesa(g.id);
      if (p?.bloqueada) { devolver(); avisar('Está bloqueado: desbloquéalo antes de moverlo', true); return; }
      if (!firma) { devolver(); puedePoner(); return; }
      // Fuera la traslación: la mesa lo pinta ya en su sitio nuevo (en el mismo paso, sin que se vea el salto)
      const el = mundo.current?.querySelector<HTMLElement>(`[data-pieza="${CSS.escape(g.id)}"]`);
      el?.style.removeProperty('--dx'); el?.style.removeProperty('--dy');
      if (!hacer({ tipo: 'mover-pieza-inv', piezaId: g.id, x: Math.round(a.x), y: Math.round(a.y) })) devolver();
      return;
    }
    if (g.tipo === 'zona-nueva') {
      if (boceto.current) boceto.current.hidden = true;
      const r = g.r;
      if (!g.movido || !r || r.ancho < ZONA_MIN || r.alto < ZONA_MIN) { avisar('Arrastra en la mesa para pintar la zona (un poco más grande)', true); return; }
      setPintando(false);
      setDialogo({ tipo: 'zona', rect: { x: Math.round(r.x), y: Math.round(r.y), ancho: Math.round(r.ancho), alto: Math.round(r.alto) } });
      return;
    }
    if (g.tipo === 'zona') {
      const z = zonas.find((x) => x.id === g.id);
      if (!z) return;
      if (!g.movido) {
        setMarcado({ tipo: 'zona', id: z.id });
        // Doble clic en el nombre: su nombre y su color
        const u = ultimoClic.current, ahora = performance.now();
        ultimoClic.current = { id: z.id, t: ahora };
        if (u?.id === z.id && ahora - u.t < 400) {
          ultimoClic.current = null;
          if (rol && esSuyo(z, rol)) setDialogo({ tipo: 'zona', zona: z });
          else avisar(`Esa zona la pintó ${autorTexto(estado, z.autor)}: solo la cambia quien la pintó`, true);
        }
        return;
      }
      if (!g.r || !firma) { pintarZona(elZona(z.id), g.z); if (!firma) puedePoner(); return; }
      const r = g.r;
      if (!hacer({ tipo: 'mover-zona-inv', zonaId: z.id, x: Math.round(r.x), y: Math.round(r.y), ancho: Math.round(r.ancho), alto: Math.round(r.alto) })) pintarZona(elZona(z.id), g.z);
      return;
    }
    if (g.tipo === 'etiqueta') {
      setEtiqueta(null);
      const c = cordeles.find((x) => x.id === g.cordelId);
      if (!c) return;
      if (!g.movido) { setMarcado({ tipo: 'cordel', id: c.id }); return; }
      if (!g.mia) { avisar(`Ese cordel lo ató ${autorTexto(estado, c.autor)}: solo lo cambia quien lo ató`, true); return; }
      if (g.t !== undefined && !hacer({ tipo: 'editar-cordel-inv', cordelId: c.id, cambios: { pos: g.t } })) devolverEtiqueta(c);
      return;
    }
    setTirando(null);
    if (g.tipo === 'extremo') {
      // Soltado en otra pieza: el extremo se ata ahí; en la mesa vacía, el cordel se queda como estaba
      const otra = piezaBajo(e.clientX, e.clientY);
      if (otra && otra !== g.fijo) hacer({ tipo: 'reatar-cordel-inv', cordelId: g.cordelId, extremo: g.mueve, piezaId: otra });
      return;
    }
  };

  /** «Clavar aquí, ya atado»: algo nuevo en este punto de la mesa, atado a `desde`. */
  const menuClavarAtado = (e: { clientX: number; clientY: number }, m: { x: number; y: number }, desde: string) => {
    if (!puedePoner()) return;
    menu(e, [
      { titulo: 'Clavar aquí, ya atado' },
      ...(['nota', 'pista', 'imagen', 'sello'] as const).map((t) => ({
        texto: t === 'sello' ? 'Un sello suelto' : t === 'nota' ? 'Una nota' : t === 'pista' ? 'Una pista' : 'Una imagen',
        icono: iconoTipo(t),
        onClick: () => (t === 'sello' ? clavarSello(m.x, m.y, desde) : setDialogo({ tipo: 'pieza', pieza: t, x: m.x, y: m.y, cordelDesde: desde })),
      })),
      { texto: 'Algo de la campaña', icono: UI.enlace, onClick: () => setDialogo({ tipo: 'traer', x: m.x, y: m.y, cordelDesde: desde }) },
    ]);
  };

  const atar = (desde: string, hasta: string) => {
    if (!puedePoner()) return;
    hacer({ tipo: 'atar-cordel-inv', cordelId: crypto.randomUUID(), desde, hasta, datos: datosPluma(), ...secreta });
  };

  // Escape suelta lo que se tenga en la mano: el sello elegido para atar, el que se coloca o el cordel que se tira
  /** Borra un papel (con sus cordeles) o un cordel. Se deshace con Ctrl+Z. */
  const borrar = (x: { tipo: 'pieza' | 'cordel' | 'zona'; id: string }) => {
    const ok = x.tipo === 'pieza' ? hacer({ tipo: 'quitar-pieza-inv', piezaId: x.id })
      : x.tipo === 'zona' ? hacer({ tipo: 'quitar-zona-inv', zonaId: x.id })
      : hacer({ tipo: 'cortar-cordel-inv', cordelId: x.id });
    if (ok) setMarcado(null);
  };
  // Supr (o Retroceso) borra lo marcado; Esc lo desmarca. No mientras se escribe ni con una ventana abierta.
  useEffect(() => {
    if (!marcado) return;
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, [contenteditable]') || document.querySelector('[aria-modal="true"]')) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); borrar(marcado); }
      else if (e.key === 'Escape') setMarcado(null);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }); // eslint-disable-line react-hooks/exhaustive-deps
  // Si lo marcado desaparece (lo borró otro, o se cambió de tablero), se desmarca
  useEffect(() => {
    const lista: { id: string }[] = marcado?.tipo === 'pieza' ? piezas : marcado?.tipo === 'zona' ? zonas : cordeles;
    if (marcado && !lista.some((x) => x.id === marcado.id)) setMarcado(null);
  }, [marcado, piezas, cordeles, zonas]);

  // Al soltar el cordel empezado (o atarlo), se apaga lo que estaba iluminado
  useEffect(() => { if (!origen && !gesto.current) { objetivoVisto.current = null; setObjetivo(null); } }, [origen]);

  const enLaMano = !!(origen || colocando || tirando || arrastre || etiqueta || pintando);
  useEffect(() => {
    if (!enLaMano) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOrigen(null); setColocando(null); setPintando(false); soltarTodo(); } };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [enLaMano]);

  // ── Clavar ──
  /** Clava un sello suelto y abre su editor (nombre, color y tamaño). */
  const clavarSello = (x: number, y: number, cordelDesde?: string) => {
    if (!tablero || !puedePoner() || !firma) return;
    const piezaId = crypto.randomUUID();
    const ok = hacer({
      tipo: 'poner-pieza-inv', piezaId, tableroId: tablero.id, pieza: 'sello', x: Math.round(x), y: Math.round(y), datos: { sello: SELLO_DE_TIPO.sello }, ...secreta,
      ...(cordelDesde ? { cordel: { cordelId: crypto.randomUUID(), desde: cordelDesde, datos: datosPluma() } } : {}),
    });
    if (ok) {
      const pieza: PiezaInv = { clase: 'pieza', id: piezaId, tableroId: tablero.id, tipo: 'sello', x: Math.round(x), y: Math.round(y), sello: SELLO_DE_TIPO.sello, autor: firma, creada: 0, actualizada: 0 };
      setDialogo({ tipo: 'editar', pieza });
    }
  };
  /**
   * Algo nuevo en la mesa. Desde la barra (sin `donde`) se coge con el ratón y un segundo clic dice dónde va; entonces
   * se abre su editor. Desde el clic derecho, va donde se pulsó.
   */
  const nueva = (t: TipoPieza, donde?: { x: number; y: number }) => {
    if (!tablero || !puedePoner()) return;
    if (!donde) {
      setOrigen(null);
      setPintando(false);
      setColocando((c) => (c?.tipo === t ? null : { tipo: t, ...centroMesa() }));
      return;
    }
    if (t === 'sello') { clavarSello(donde.x, donde.y); return; }
    if (t === 'enlace') { setDialogo({ tipo: 'traer', x: donde.x, y: donde.y }); return; }
    setDialogo({ tipo: 'pieza', pieza: t, x: donde.x, y: donde.y });
  };

  // Pegar una imagen (Ctrl+V) la clava en el centro de la vista
  const tieneTablero = !!tablero;
  useEffect(() => {
    const f = (e: ClipboardEvent) => {
      const dentro = (e.target as HTMLElement | null)?.closest?.('input, textarea, [contenteditable]');
      if (dentro || !tieneTablero || dialogo) return;
      const archivo = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
      if (!archivo || !firma) return;
      e.preventDefault();
      const p = centroMesa();
      setDialogo({ tipo: 'pieza', pieza: 'imagen', x: p.x, y: p.y, archivo });
    };
    window.addEventListener('paste', f);
    return () => window.removeEventListener('paste', f);
  }, [tieneTablero, dialogo, firma]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Sube una imagen elegida o pegada y devuelve su dirección (o null si no se pudo). */
  const subirImagen = async (f: File): Promise<string | null> => {
    const motivo = motivoArchivo(f.size, f.type);
    if (motivo) { avisar(`«${f.name}»: ${motivo}`, true); return null; }
    try {
      const url = await prepararImagen(f);
      const uso = await usoImagenes();
      if (uso !== null) { const c = estadoCuota(uso); if (c.nivel !== 'bien') avisar(c.texto, c.nivel === 'lleno'); }
      return url;
    } catch (e) {
      if (!(e instanceof CuotaLlena)) avisar(`No se pudo leer «${f.name}»`, true);
      return null;
    }
  };

  // ── Abrir la ficha de verdad ──
  const abrirFicha = (en: EnlaceInv) => {
    const f = fichaDe(estado, en, mira);
    if (!f) { avisar('Eso ya no está en la campaña', true); return; }
    if (f.fuera) { avisar('Eso no lo tienes a la vista', true); return; }
    if (en.tipo === 'personaje') onVerPersonaje(en.id);
    else if (en.tipo === 'objeto') { const f = (estado.biblioteca ?? []).find((x) => x.id === en.id); if (f) detalle.verFicha(f); }
    else onIr(({ criatura: 'bestiario', conocido: 'conocidos', documento: 'diario', lugar: 'atlas' } as const)[en.tipo], en.id);
  };

  // ── Menús ──
  /** Lo que solo hace el Máster: esconder, dejar a medias, elegir para quién y revelar. */
  const opcionesSecreto = (p: PiezaInv): OpcionMenu[] => {
    const o: OpcionMenu[] = ['separador', { titulo: 'Lo que ve la party' }];
    const poner = (oculta: 'todo' | 'texto' | null) => hacer({ tipo: 'ocultar-pieza-inv', piezaId: p.id, oculta, loVen: p.loVen ?? null });
    if (p.oculta) o.push({ texto: 'Revelar a la party', icono: UI.ojo, onClick: () => poner(null) });
    if (p.oculta !== 'texto' && p.tipo !== 'sello') o.push({ texto: p.oculta ? 'Enseñar solo el título' : 'Esconder el contenido (solo el título)', icono: UI.ojo, onClick: () => poner('texto') });
    if (p.oculta !== 'todo') o.push({ texto: 'Esconder de la party', icono: CAPUCHA, onClick: () => poner('todo') });
    o.push({ texto: p.loVen ? `Para quién: ${p.loVen.map((id) => autorTexto(estado, id)).join(', ')}` : 'Para quién…', icono: UI.persona, onClick: () => setDialogo({ tipo: 'para-quien', pieza: p }) });
    return o;
  };

  const opcionesPieza = (p: PiezaVista): OpcionMenu[] => {
    const o: OpcionMenu[] = [{ titulo: p.aMedias ? (p.titulo || 'Por descubrir') : tituloPieza(estado, p, mira) }];
    if (p.tipo !== 'sello') o.push({ texto: 'Ver en grande', icono: UI.lupa, onClick: () => setDialogo({ tipo: 'ver', pieza: p }) });
    if (p.enlace) o.push({ texto: 'Abrir su ficha', icono: UI.enlace, onClick: () => abrirFicha(p.enlace!) });
    if (firma) o.push({ texto: 'Atar un cordel desde aquí', icono: UI.enlace, onClick: () => setOrigen(p.id) });
    if (!rol || !esSuyo(p, rol)) {
      o.push({ texto: `Lo puso ${autorTexto(estado, p.autor)}: solo lo cambia quien lo puso`, icono: UI.persona, onClick: () => {}, desactivada: true });
      return o;
    }
    o.push({ texto: p.tipo === 'sello' ? 'Cambiar el sello' : 'Editar', icono: UI.lapiz, onClick: () => setDialogo({ tipo: 'editar', pieza: p }) });
    if (p.tipo !== 'sello') {
      const ponerEstado = (estado: 'teoria' | 'confirmado' | 'descartado') => hacer({ tipo: 'estado-pieza-inv', piezaId: p.id, estado });
      if (p.estado !== 'confirmado') o.push({ texto: 'Confirmado', icono: UI.check, onClick: () => ponerEstado('confirmado') });
      if (p.estado !== 'descartado') o.push({ texto: 'Descartado', icono: UI.cruz, onClick: () => ponerEstado('descartado') });
      if (p.estado) o.push({ texto: 'Volver a teoría', icono: JUEGO.desconocida, onClick: () => ponerEstado('teoria') });
    }
    o.push({ texto: p.bloqueada ? 'Desbloquear' : 'Bloquear (que nadie lo mueva)', icono: UI.chincheta, onClick: () => hacer({ tipo: 'bloquear-pieza-inv', piezaId: p.id, bloqueada: !p.bloqueada }) });
    if (esDm) o.push(...opcionesSecreto(p));
    o.push('separador', { texto: 'Borrar  (Supr)', icono: UI.papelera, peligro: true, onClick: () => borrar({ tipo: 'pieza', id: p.id }) });
    return o;
  };

  const opcionesCordel = (c: CordelInv): OpcionMenu[] => {
    const o: OpcionMenu[] = [{ titulo: c.etiqueta ? `Cordel · ${c.etiqueta}` : 'Cordel' }];
    if (rol && esSuyo(c, rol)) o.push({ texto: 'Color, trazo y etiqueta', icono: UI.lapiz, onClick: () => setDialogo({ tipo: 'cordel', cordel: c }) });
    else o.push({ texto: `Lo ató ${autorTexto(estado, c.autor)}`, icono: UI.persona, onClick: () => {}, desactivada: true });
    if (esDm) {
      o.push(c.oculta
        ? { texto: 'Revelar a la party', icono: UI.ojo, onClick: () => hacer({ tipo: 'ocultar-cordel-inv', cordelId: c.id, oculta: false }) }
        : { texto: 'Esconder de la party', icono: CAPUCHA, onClick: () => hacer({ tipo: 'ocultar-cordel-inv', cordelId: c.id, oculta: true }) });
    }
    if (rol && puedeCortar(estado, c, rol)) o.push('separador', { texto: 'Borrar el cordel  (Supr)', icono: UI.papelera, peligro: true, onClick: () => borrar({ tipo: 'cordel', id: c.id }) });
    return o;
  };

  const opcionesZona = (z: ZonaInv): OpcionMenu[] => {
    const o: OpcionMenu[] = [{ titulo: z.nombre }];
    if (!rol || !esSuyo(z, rol)) {
      o.push({ texto: `La pintó ${autorTexto(estado, z.autor)}: solo la cambia quien la pintó`, icono: UI.persona, onClick: () => {}, desactivada: true });
      return o;
    }
    o.push({ texto: 'Nombre y color', icono: UI.lapiz, onClick: () => setDialogo({ tipo: 'zona', zona: z }) });
    o.push('separador', { texto: 'Borrar la zona  (Supr)', icono: UI.papelera, peligro: true, onClick: () => borrar({ tipo: 'zona', id: z.id }) });
    return o;
  };

  const opcionesTablero = (t: TableroInv): OpcionMenu[] => {
    const o: OpcionMenu[] = [{ titulo: t.nombre }];
    if (!rol || !esSuyo(t, rol)) {
      o.push({ texto: `Lo creó ${autorTexto(estado, t.autor)}`, icono: UI.persona, onClick: () => {}, desactivada: true });
      return o;
    }
    o.push({ texto: 'Nombre y color', icono: UI.lapiz, onClick: () => setDialogo({ tipo: 'tablero', tablero: t }) });
    o.push('separador', {
      texto: 'Borrar el tablero', icono: UI.papelera, peligro: true, onClick: () => setDialogo({ tipo: 'borrar-tablero', tablero: t }),
    });
    return o;
  };

  const menuMesa = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!tablero) return;
    const m = enMesa(e.clientX, e.clientY);
    const o: OpcionMenu[] = [{ titulo: 'Clavar aquí' }];
    if (firma) {
      for (const t of ['nota', 'pista', 'imagen', 'sello', 'enlace'] as const) {
        o.push({ texto: t === 'enlace' ? 'Algo de la campaña' : nombreTipo(t), icono: iconoTipo(t), onClick: () => nueva(t, m) });
      }
      o.push('separador');
    }
    o.push({ texto: 'Centrar la vista', icono: UI.radar, onClick: centrar });
    menu(e, o);
  };

  // Las funciones que reciben los papeles no cambian de un dibujo a otro (llaman siempre a la última versión): así
  // marcar algo, iluminar un destino o abrir un menú solo vuelve a pintar el papel que cambia, no todos
  const fBajarPieza = useFijo(bajarPieza);
  const fBajarSello = useFijo(bajarSello);
  const fMenuPieza = useFijo((e: React.MouseEvent, p: PiezaVista) => menu(e, opcionesPieza(p)));
  const fVer = useFijo((p: PiezaInv) => { if (p.tipo !== 'sello') setDialogo({ tipo: 'ver', pieza: p }); });
  const fAbrir = useFijo((p: PiezaInv) => { if (p.enlace) abrirFicha(p.enlace); });

  // ── Lo que se pinta ──
  const tiranDesde = tirando ? sitios.get(tirando.desde) : undefined;

  return (
    <main className="investigacion">
      <Letreros />
      <header className="panel bib-cab inv-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={UI.lupa} />
          <div>
            <h1>Investigación</h1>
            <span>{tablero ? `${piezas.length} ${piezas.length === 1 ? 'cosa clavada' : 'cosas clavadas'} · ${cordeles.length} ${cordeles.length === 1 ? 'cordel' : 'cordeles'}` : 'Las pistas de la party, sobre la mesa'}</span>
          </div>
        </div>
        <nav className="inv-cintas" aria-label="Tableros">
          {tableros.map((t) => {
            const c = colorCinta(t.color);
            return (
              <button key={t.id} type="button" className={`inv-cinta${t.id === tablero?.id ? ' on' : ''}`} style={{ '--tela': c.tela, '--letra': c.letra } as CSSProperties}
                aria-current={t.id === tablero?.id ? 'page' : undefined} onClick={() => elegir(t.id)}
                onContextMenu={(e) => { e.preventDefault(); menu(e, opcionesTablero(t)); }}>
                {t.nombre}
              </button>
            );
          })}
          {firma && (
            <button type="button" className="inv-cinta-mas" aria-label="Tablero nuevo" data-tip="Tablero nuevo" onClick={() => setDialogo({ tipo: 'tablero' })}>
              <Icono d={UI.mas} />
            </button>
          )}
        </nav>
      </header>

      <section className="panel inv-visor">
        <Esquinas />
        {tablero ? (
          <div
            ref={mesa} className={`inv-mesa${tirando ? ' tirando' : ''}${origen ? ' atando' : ''}${colocando ? ' colocando' : ''}${pintando ? ' pintando' : ''}`}
            onPointerDown={bajarMesa} onPointerMove={moverPuntero} onPointerUp={subirPuntero} onPointerCancel={soltarTodo}
            onAuxClick={(e) => e.preventDefault()} onMouseDown={(e) => { if (e.button === 1) e.preventDefault(); }}
            onContextMenu={menuMesa}
          >
            <div ref={madera} className="inv-madera" aria-hidden="true" />
            {/* El borde irregular de las manchas de tinta */}
            <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
              <filter id="inv-tinta" x="-10%" y="-10%" width="120%" height="120%">
                <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="3" seed="7" />
                <feDisplacementMap in="SourceGraphic" scale="34" />
              </filter>
            </svg>
            <div ref={mundo} className="inv-mundo">
              {/* Las zonas de tinta, debajo de todo (las grandes primero) */}
              {zonas.map((z) => {
                const c = colorSello(z.color);
                return (
                  <div key={z.id} data-zona={z.id} className={`inv-zona${marcado?.tipo === 'zona' && marcado.id === z.id ? ' marcada' : ''}`}
                    style={{ left: z.x, top: z.y, width: z.ancho, height: z.alto, '--tinta': c.lacre, '--tinta-clara': c.brillo } as CSSProperties}>
                    <svg className="mancha" aria-hidden="true"><rect x="1.5%" y="2%" width="97%" height="96%" rx="48" filter="url(#inv-tinta)" /></svg>
                    <button type="button" className="inv-zona-nombre" onPointerDown={(e) => bajarZona(e, z, 'mover')}
                      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); menu(e, opcionesZona(z)); }}>{z.nombre}</button>
                    {firma && <span className="inv-zona-asa" aria-hidden="true" onPointerDown={(e) => bajarZona(e, z, 'tamano')} />}
                  </div>
                );
              })}
              <div ref={boceto} className="inv-zona boceto" hidden aria-hidden="true" />
              <svg className="inv-cordeles" aria-hidden="true">
                {cordeles.map((c) => {
                  const a = sitios.get(c.desde), b = sitios.get(c.hasta);
                  if (!a || !b || tirando?.cordelId === c.id) return null;
                  const k = curvaCordel(a, b);
                  return (
                    <g key={c.id} data-cordel={c.id} className={`inv-cordel${c.trazos ? ' trazos' : ''}${c.oculta ? ' oculto' : ''}${estampando.has(c.id) ? ' tensandose' : ''}${futuras.has(c.desde) || futuras.has(c.hasta) ? ' futuro' : ''}${marcado?.tipo === 'cordel' && marcado.id === c.id ? ' marcado' : ''}`} style={{ '--cordel': hexCordel(c.color) } as CSSProperties}
                      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); menu(e, opcionesCordel(c)); }}
                      onPointerDown={(e) => { if (e.button === 1) bajarCordel(e, c); else e.stopPropagation(); }}
                      onClick={(e) => { e.stopPropagation(); setMarcado({ tipo: 'cordel', id: c.id }); }}
                      onDoubleClick={() => { if (rol && esSuyo(c, rol)) setDialogo({ tipo: 'cordel', cordel: c }); }}>
                      <path className="toque" d={k.d} />
                      <path className="sombra" d={k.d} transform="translate(3 6)" />
                      <path className="hilo" d={k.d} />
                      <path className="hebra" d={k.d} />
                    </g>
                  );
                })}
              </svg>
              {cordeles.map((c) => {
                const a = sitios.get(c.desde), b = sitios.get(c.hasta);
                if (!a || !b || !c.etiqueta || tirando?.cordelId === c.id) return null;
                const t = etiqueta?.id === c.id ? etiqueta.t : c.pos ?? 0.5;
                const punto = puntoCordel(a, b, t);
                return (
                  <button key={c.id} type="button" data-tirilla={c.id} className={`inv-tirilla${etiqueta?.id === c.id ? ' moviendo' : ''}${futuras.has(c.desde) || futuras.has(c.hasta) ? ' futuro' : ''}${marcado?.tipo === 'cordel' && marcado.id === c.id ? ' marcado' : ''}`}
                    style={{ left: punto.x, top: punto.y, '--giro': `${giroDe(c.id) * 1.6}deg`, '--cordel': hexCordel(c.color) } as CSSProperties}
                    onPointerDown={(e) => bajarEtiqueta(e, c)}
                    onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); menu(e, opcionesCordel(c)); }}>
                    {c.etiqueta}
                  </button>
                );
              })}
              {/* Lo último que se tocó (movido, editado) queda encima de lo demás, como al dejar un papel sobre la mesa */}
              {[...piezas].sort((x, y) => x.actualizada - y.actualizada).map((p) => (
                <Pergamino
                  key={p.id} pieza={p} estado={estado} mira={mira} sitio={sitios.get(p.id)!} arrastrando={arrastre?.id === p.id} elegido={origen === p.id}
                  objetivo={objetivo?.id === p.id ? (objetivo.ok ? 'si' : 'no') : null} marcado={marcado?.tipo === 'pieza' && marcado.id === p.id}
                  estampa={estampando.has(p.id)} onSaltar={saltarEstampa} futura={futuras.has(p.id)} movidoPor={arrastre?.id === p.id ? undefined : mueven[p.id]}
                  onBajar={fBajarPieza} onBajarSello={fBajarSello} onMenu={fMenuPieza} onVer={fVer} onAbrir={fAbrir}
                />
              ))}
              {/* Encima de todo: el cordel que se está tirando y el sello que se coloca (al soltarlo, el cordel pasa detrás) */}
              <svg className="inv-cordeles encima" aria-hidden="true">
                {(() => {
                  const desde = tirando ? tiranDesde : origen ? sitios.get(origen) : undefined;
                  if (!desde) return null;
                  const c = tirando?.cordelId ? cordeles.find((x) => x.id === tirando.cordelId) : undefined;
                  const color = c ? hexCordel(c.color) : hexCordel(pluma.color);
                  return <path ref={cordelNuevo} className={`inv-cordel-nuevo${(c ? c.trazos : pluma.trazos) ? ' trazos' : ''}`} style={{ '--cordel': color } as CSSProperties} d={curvaCordel(desde, tirando ?? desde).d} />;
                })()}
              </svg>
              {colocando && <Fantasma ref={fantasma} tipo={colocando.tipo} x={colocando.x} y={colocando.y} />}
              {(dialogo?.tipo === 'pieza' || dialogo?.tipo === 'traer') && !dialogo.cordelDesde && (
                <Fantasma tipo={dialogo.tipo === 'pieza' ? dialogo.pieza : 'enlace'} x={dialogo.x} y={dialogo.y} quieto />
              )}
            </div>
          </div>
        ) : (
          <div className="inv-vacio">
            <SelloLacre sello={{ color: 'rojo', dibujo: 'interrogacion' }} tam={86} />
            <h2>La mesa está vacía</h2>
            <p>Cread un tablero para cada misterio: la trama principal, las facciones, lo que pasó en el puerto… Clavad pistas, retratos y sospechas, y unidlas con cordel.</p>
            {firma ? <button type="button" className="inv-placa pri" onClick={() => setDialogo({ tipo: 'tablero' })}><Icono d={UI.mas} />Crear el primer tablero</button>
              : <p className="inv-nota">{rol?.tipo === 'espectador' ? 'Modo espectador: solo puedes mirar.' : 'Elige tu personaje para empezar.'}</p>}
          </div>
        )}

        {tablero && (
          <>
            {firma && (
              <nav className="inv-herramientas" aria-label="Clavar en la mesa">
                {(['imagen', 'nota', 'pista', 'sello', 'enlace'] as const).map((t) => (
                  <button key={t} type="button" className={`inv-herramienta${colocando?.tipo === t ? ' on' : ''}`} data-tip-lado="der" onClick={() => nueva(t)}
                    data-tip={t === 'enlace' ? 'Traer' : nombreTipo(t)}>
                    <MiniTipo tipo={t} />
                    <span>{t === 'enlace' ? 'Traer' : nombreTipo(t)}</span>
                  </button>
                ))}
                <button type="button" className="inv-herramienta pluma" data-tip-lado="der" data-tip="Cordel"
                  onClick={(e) => menu(e, [
                    { titulo: 'Los cordeles nuevos salen así' },
                    ...COLORES_CORDEL.map((c) => ({ texto: `${c.id === pluma.color ? '● ' : ''}${c.nombre} · ${c.significado}`, onClick: () => cambiarPluma({ ...pluma, color: c.id }) })),
                    'separador' as const,
                    { texto: `${!pluma.trazos ? '● ' : ''}Liso · relación confirmada`, onClick: () => cambiarPluma({ ...pluma, trazos: false }) },
                    { texto: `${pluma.trazos ? '● ' : ''}A trazos · sospecha`, onClick: () => cambiarPluma({ ...pluma, trazos: true }) },
                  ])}>
                  <svg viewBox="0 0 40 24" aria-hidden="true"><path d="M3 6 Q20 26 37 6" style={{ stroke: hexCordel(pluma.color) }} strokeDasharray={pluma.trazos ? '6 4' : undefined} /></svg>
                  <span>Cordel</span>
                </button>
                <button type="button" className={`inv-herramienta tinta${pintando ? ' on' : ''}`} data-tip-lado="der" aria-pressed={pintando}
                  data-tip="Zona de tinta: arrastra en la mesa para pintarla" onClick={() => { setColocando(null); setOrigen(null); setPintando((v) => !v); }}>
                  <svg viewBox="0 0 40 30" aria-hidden="true"><path d="M8 6c8-5 20-3 26 3s3 15-5 18-19 2-24-4S0 11 8 6z" /></svg>
                  <span>Tinta</span>
                </button>
                {esDm && (
                  <button type="button" className={`inv-herramienta secreto${secreto ? ' on' : ''}`} data-tip-lado="der" aria-pressed={secreto}
                    data-tip={secreto ? 'En secreto: lo nuevo solo lo ves tú' : 'A la vista: lo nuevo lo ve la party'} onClick={() => setSecreto((v) => !v)}>
                    <Icono d={secreto ? CAPUCHA : UI.ojo} />
                    <span>{secreto ? 'Secreto' : 'A la vista'}</span>
                  </button>
                )}
              </nav>
            )}
            {dias.length > 1 && (() => {
              const i = hasta === null ? dias.length - 1 : Math.max(0, dias.findIndex((d) => d >= hasta));
              return (
                <div className={`inv-tiempo${hasta !== null ? ' on' : ''}`} role="group" aria-label="Línea del tiempo">
                  <span className="k">Lo que se sabía</span>
                  <input type="range" min={0} max={dias.length - 1} step={1} value={i} aria-valuetext={textoDia(estado, dias[i])}
                    onChange={(e) => { const n = Number(e.target.value); setHasta(n >= dias.length - 1 ? null : dias[n]); }} />
                  <output>{hasta === null ? 'Todo' : `Hasta el ${textoDia(estado, dias[i])}`}</output>
                  {hasta !== null && <button type="button" className="inv-placa" onClick={() => setHasta(null)}>Ver todo</button>}
                </div>
              );
            })()}
            <div className="inv-zoom" role="group" aria-label="Zoom">
              <button type="button" className="inv-placa" onClick={() => zoomPor(1 / ZOOM_PASO)} aria-label="Alejar" data-tip="Alejar"><Icono d={UI.menos} /></button>
              <output ref={cifraZoom} className="inv-cifra">100 %</output>
              <button type="button" className="inv-placa" onClick={() => zoomPor(ZOOM_PASO)} aria-label="Acercar" data-tip="Acercar"><Icono d={UI.mas} /></button>
              <button type="button" className="inv-placa" onClick={centrar} data-tip="Centrar">Centrar</button>
            </div>
            <p className="inv-ayuda">
              {pintando ? <>Arrastra en la mesa para pintar una zona de tinta · <kbd>Esc</kbd> para dejarlo</>
                : colocando ? <>Haz clic donde quieras {colocando.tipo === 'enlace' ? 'traer algo de la campaña' : `clavar ${{ imagen: 'la imagen', nota: 'la nota', pista: 'la pista', sello: 'el sello', enlace: '' }[colocando.tipo]}`} · <kbd>Esc</kbd> para dejarlo</>
                : tirando?.cordelId ? <>Suéltalo en otra cosa para atar ahí ese extremo · <kbd>Esc</kbd> para dejarlo como estaba</>
                : origen ? <>Clic en otra cosa para atarla · clic en la mesa para clavar algo ya atado · <kbd>Esc</kbd> para soltar el cordel</>
                : esDm && secreto ? 'En secreto: lo que clavas o atas ahora solo lo ves tú · clic derecho en algo para revelarlo a la party'
                : firma ? 'Arrastra para mover · clic en un sello para tirar un cordel · rueda apretada sobre un cordel: mover su extremo · Espacio dos veces: verlo todo'
                : 'Arrastra la mesa para moverte · doble clic en un pergamino para verlo en grande · Espacio dos veces: verlo todo'}
            </p>
          </>
        )}
      </section>

      {dialogo?.tipo === 'tablero' && (
        <DialogoTablero
          inicial={dialogo.tablero}
          onCancelar={() => setDialogo(null)}
          onGuardar={(nombre, color) => {
            if (dialogo.tablero) { if (hacer({ tipo: 'editar-tablero-inv', tableroId: dialogo.tablero.id, cambios: { nombre, color } })) setDialogo(null); return; }
            const id = crypto.randomUUID();
            if (hacer({ tipo: 'crear-tablero-inv', tableroId: id, nombre, color })) { elegir(id); setDialogo(null); }
          }}
        />
      )}
      {(dialogo?.tipo === 'pieza' || dialogo?.tipo === 'editar') && tablero && (
        <DialogoPieza
          estado={estado}
          tipo={dialogo.tipo === 'pieza' ? dialogo.pieza : dialogo.pieza.tipo}
          inicial={dialogo.tipo === 'editar' ? dialogo.pieza : undefined}
          archivo={dialogo.tipo === 'pieza' ? dialogo.archivo : undefined}
          subir={subirImagen}
          onCancelar={() => setDialogo(null)}
          onGuardar={(datos) => {
            if (dialogo.tipo === 'editar') {
              // Solo lo tocado: otra persona puede estar editando la misma a la vez
              const { titulo = '', texto = '' } = dialogo.pieza;
              const cambios = loCambiado<DatosPieza>({ ...dialogo.pieza, titulo, texto }, { ...datos, titulo: datos.titulo ?? '', texto: datos.texto ?? '' });
              if (!Object.keys(cambios).length || hacer({ tipo: 'editar-pieza-inv', piezaId: dialogo.pieza.id, cambios })) setDialogo(null);
              return;
            }
            const ok = hacer({
              tipo: 'poner-pieza-inv', piezaId: crypto.randomUUID(), tableroId: tablero.id, pieza: dialogo.pieza, x: Math.round(dialogo.x), y: Math.round(dialogo.y), datos, ...secreta,
              ...(dialogo.cordelDesde ? { cordel: { cordelId: crypto.randomUUID(), desde: dialogo.cordelDesde, datos: datosPluma() } } : {}),
            });
            if (ok) setDialogo(null);
          }}
        />
      )}
      {dialogo?.tipo === 'traer' && tablero && (
        <DialogoTraer
          estado={estado} mira={mira}
          onCancelar={() => setDialogo(null)}
          onElegir={(enlace, sello) => {
            const ok = hacer({
              tipo: 'poner-pieza-inv', piezaId: crypto.randomUUID(), tableroId: tablero.id, pieza: 'enlace', x: Math.round(dialogo.x), y: Math.round(dialogo.y),
              datos: { enlace, sello }, ...secreta,
              ...(dialogo.cordelDesde ? { cordel: { cordelId: crypto.randomUUID(), desde: dialogo.cordelDesde, datos: datosPluma() } } : {}),
            });
            if (ok) setDialogo(null);
          }}
        />
      )}
      {dialogo?.tipo === 'borrar-tablero' && (() => {
        const t = dialogo.tablero;
        const n = piezasDe(estado, t.id).length, k = cordelesDe(estado, t.id).length;
        return (
          <Dialogo titulo="¿Borrar el tablero?" ancho={520} onCancelar={() => setDialogo(null)}>
            <p className="inv-pregunta">
              Vas a borrar <b>«{t.nombre}»</b>{n || k ? <> con todo lo que tiene: {n} {n === 1 ? 'cosa clavada' : 'cosas clavadas'} y {k} {k === 1 ? 'cordel' : 'cordeles'}</> : ''}.
              {' '}Puedes recuperarlo justo después con Ctrl+Z.
            </p>
            <div className="acciones">
              <button type="button" className="inv-placa" autoFocus onClick={() => setDialogo(null)}>Cancelar</button>
              <button type="button" className="inv-placa peligro" onClick={() => { if (hacer({ tipo: 'borrar-tablero-inv', tableroId: t.id })) setDialogo(null); }}>Borrar el tablero</button>
            </div>
          </Dialogo>
        );
      })()}
      {dialogo?.tipo === 'cordel' && (
        <DialogoCordel
          inicial={dialogo.cordel}
          onCancelar={() => setDialogo(null)}
          onGuardar={(d) => {
            const cambios = loCambiado<DatosCordel>({ ...dialogo.cordel, etiqueta: dialogo.cordel.etiqueta ?? '' }, { ...d, etiqueta: d.etiqueta ?? '' });
            if (!Object.keys(cambios).length || hacer({ tipo: 'editar-cordel-inv', cordelId: dialogo.cordel.id, cambios })) setDialogo(null);
          }}
        />
      )}
      {dialogo?.tipo === 'zona' && tablero && (
        <DialogoZona
          inicial={dialogo.zona}
          onCancelar={() => setDialogo(null)}
          onGuardar={(nombre, color) => {
            if (dialogo.zona) { if (hacer({ tipo: 'editar-zona-inv', zonaId: dialogo.zona.id, cambios: { nombre, color } })) setDialogo(null); return; }
            const r = dialogo.rect!;
            if (hacer({ tipo: 'poner-zona-inv', zonaId: crypto.randomUUID(), tableroId: tablero.id, ...r, nombre, color })) setDialogo(null);
          }}
        />
      )}
      {dialogo?.tipo === 'para-quien' && (
        <DialogoParaQuien
          estado={estado} pieza={dialogo.pieza}
          onCancelar={() => setDialogo(null)}
          onGuardar={(loVen) => { if (hacer({ tipo: 'ocultar-pieza-inv', piezaId: dialogo.pieza.id, oculta: dialogo.pieza.oculta ?? null, loVen })) setDialogo(null); }}
        />
      )}
      {dialogo?.tipo === 'ver' && (
        <VerEnGrande
          pieza={piezas.find((x) => x.id === dialogo.pieza.id) ?? dialogo.pieza} estado={estado} mira={mira}
          onCerrar={() => setDialogo(null)}
          onAbrir={(en) => { setDialogo(null); abrirFicha(en); }}
        />
      )}
    </main>
  );
}

// ── Letreros ───────────────────────────────────────────────────

/**
 * Los letreros al pasar el ratón (`data-tip`), con los colores de la app (como el del botón del tablero), en vez del
 * cartel blanco del navegador. `data-tip-lado="der"`: a la derecha; si no, debajo.
 */
function Letreros() {
  const { escala } = useLienzo();
  const [l, setL] = useState<{ texto: string; left: number; top: number; der: boolean } | null>(null);
  useEffect(() => {
    const sobre = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-tip]') as HTMLElement | null;
      if (!el || !el.closest('.investigacion, .inv-dialogo')) { setL(null); return; }
      const base = document.querySelector('.lienzo')?.getBoundingClientRect();
      if (!base) return;
      const r = el.getBoundingClientRect();
      const der = el.dataset.tipLado === 'der';
      setL({
        texto: el.dataset.tip ?? '', der,
        left: ((der ? r.right + 10 : r.left + r.width / 2) - base.left) / escala,
        top: ((der ? r.top + r.height / 2 : r.bottom + 8) - base.top) / escala,
      });
    };
    const fuera = () => setL(null);
    document.addEventListener('pointerover', sobre);
    document.addEventListener('pointerdown', fuera);
    return () => { document.removeEventListener('pointerover', sobre); document.removeEventListener('pointerdown', fuera); };
  }, [escala]);
  if (!l?.texto) return null;
  return <Capa><div className={`inv-letrero${l.der ? ' der' : ''}`} style={{ left: l.left, top: l.top }} role="tooltip">{l.texto}</div></Capa>;
}

// ── Piezas ──────────────────────────────────────────────────────

const nombreTipo = (t: TipoPieza) => ({ imagen: 'Imagen', nota: 'Nota', pista: 'Pista', enlace: 'Ficha', sello: 'Sello' })[t];
const iconoTipo = (t: TipoPieza) => ({ imagen: UI.camara, nota: UI.lapiz, pista: ICONOS.scroll, enlace: UI.enlace, sello: UI.chincheta })[t];

/** El título que se lee de una pieza (el de su ficha si viene de la campaña). */
function tituloPieza(e: Estado, p: PiezaInv, m: Mira): string {
  if (p.enlace) return fichaDe(e, p.enlace, m)?.nombre ?? 'Ya no está en la campaña';
  if (p.tipo === 'sello') return 'Sello suelto';
  return p.titulo || (p.texto ? `${p.texto.slice(0, 40)}${p.texto.length > 40 ? '…' : ''}` : nombreTipo(p.tipo));
}

/** Lo que se está colocando: sigue al ratón, translúcido (o se queda quieto donde irá mientras se rellena). */
const Fantasma = forwardRef<HTMLDivElement, { tipo: TipoPieza; x: number; y: number; quieto?: boolean }>(function Fantasma({ tipo, x, y, quieto }, ref) {
  return (
    <div ref={ref} className={`inv-fantasma ${tipo}${quieto ? ' quieto' : ''}`} style={{ left: x, top: y }} aria-hidden="true">
      {tipo !== 'sello' && <span className="papel-fantasma"><MiniTipo tipo={tipo} /></span>}
      <SelloLacre sello={SELLO_DE_TIPO[tipo]} tam={38} />
    </div>
  );
});

/** El dibujito de cada cosa que se puede clavar, para la barra de la izquierda. */
function MiniTipo({ tipo }: { tipo: TipoPieza }) {
  if (tipo === 'sello') return <SelloLacre sello={{ color: 'rojo', dibujo: 'liso' }} tam={30} />;
  return <span className={`inv-mini ${tipo}`} aria-hidden="true">{tipo === 'enlace' && <Icono d={UI.enlace} />}</span>;
}

const Pergamino = memo(function Pergamino({ pieza: p, estado, mira, sitio, arrastrando, elegido, objetivo, marcado, estampa, movidoPor, futura, onBajar, onBajarSello, onMenu, onVer, onAbrir, onSaltar }: {
  pieza: PiezaVista;
  estado: Estado;
  mira: Mira;
  sitio: { x: number; y: number };
  arrastrando: boolean;
  elegido: boolean;
  /** Bajo el cordel que se tira: se ilumina (si se puede atar ahí) o se pone en rojo (si no). */
  objetivo: 'si' | 'no' | null;
  /** Marcado con un clic: Supr lo borra. */
  marcado: boolean;
  /** Recién revelado: el lacre se estampa (un clic lo salta). */
  estampa: boolean;
  /** Otro lo tiene cogido ahora mismo (su nombre). */
  movidoPor?: string;
  /** Se descubrió después del día que se está mirando en la línea del tiempo: se aparta. */
  futura: boolean;
  onSaltar: (id: string) => void;
  onBajar: (e: EventoPuntero, p: PiezaInv) => void;
  onBajarSello: (e: EventoPuntero, p: PiezaInv) => void;
  onMenu: (e: React.MouseEvent, p: PiezaInv) => void;
  onVer: (p: PiezaInv) => void;
  onAbrir: (p: PiezaInv) => void;
}) {
  const ficha = p.enlace ? fichaDe(estado, p.enlace, mira) : null;
  // Lo que el Máster esconde: él (y quien lo puso) lo ve medio transparente, con una etiqueta que dice qué ve la party
  const secreto = p.aMedias ? null
    : p.oculta === 'todo' ? 'Oculto a la party'
    : p.oculta === 'texto' ? 'La party solo ve el título'
    : p.loVen ? `Solo para ${p.loVen.map((id) => autorTexto(estado, id)).join(', ')}` : null;
  const clases = `inv-pieza ${p.tipo}${arrastrando ? ' arrastrando' : ''}${p.bloqueada ? ' bloqueada' : ''}${elegido ? ' elegida' : ''}`
    + `${objetivo ? ` objetivo ${objetivo}` : ''}${marcado ? ' marcada' : ''}${p.estado ? ` ${p.estado}` : ''}`
    + `${p.oculta === 'todo' && !p.aMedias ? ' oculta' : ''}${secreto && p.oculta !== 'todo' ? ' a-medias-dm' : ''}${p.aMedias ? ' a-medias' : ''}${estampa ? ' estampa' : ''}${movidoPor ? ' movida-por-otro' : ''}${futura ? ' futura' : ''}`;
  const menuAqui = (e: React.MouseEvent) => { e.preventDefault(); e.stopPropagation(); onMenu(e, p); };
  return (
    <div
      className={clases} data-pieza={p.id} style={{ left: sitio.x, top: sitio.y, '--giro': `${giroDe(p.id)}deg` } as CSSProperties}
      onContextMenu={menuAqui} onPointerDownCapture={estampa ? () => onSaltar(p.id) : undefined}
    >
      {p.tipo !== 'sello' && (
        <div className="papel" onPointerDown={(e) => onBajar(e, p)} onKeyDown={(e) => { if (e.key === 'Enter') onVer(p); }} tabIndex={0} aria-label={p.aMedias ? (p.titulo || 'Por descubrir') : tituloPieza(estado, p, mira)}>
          {p.aMedias ? (
            <>
              {p.tipo === 'imagen' && <div className="marco velado"><span>?</span></div>}
              <h3>{p.titulo || 'Por descubrir'}</h3>
              <p className="velado">El Máster aún no lo ha enseñado todo</p>
            </>
          ) : <>
          {p.tipo === 'imagen' && (
            <>
              <div className="marco"><img src={p.imagenUrl} alt="" draggable={false} /></div>
              {p.titulo && <h3>{p.titulo}</h3>}
            </>
          )}
          {p.tipo === 'nota' && (
            <>
              {p.titulo && <h3>{p.titulo}</h3>}
              {p.texto && <p>{p.texto}</p>}
            </>
          )}
          {p.tipo === 'pista' && (
            <>
              {p.titulo && <h3>{p.titulo}</h3>}
              {p.texto && <p>{p.texto}</p>}
            </>
          )}
          {p.tipo === 'enlace' && (
            ficha ? (
              <>
                <div className={`retrato${ficha.estado ? ` ${ficha.estado}` : ''}${ficha.fuera ? ' fuera' : ''}`}>
                  <Imagen src={ficha.imagenUrl} alt="" draggable={false} siFalla={<span>{ficha.fuera ? '?' : ficha.nombre.charAt(0)}</span>} />
                </div>
                <div className="quien">
                  <h3>{ficha.nombre}</h3>
                  {ficha.estado ? <small className={`inv-luto ${ficha.estado}`}>{ficha.estado === 'muerto' ? '† Muerto' : 'Desaparecido'}</small> : ficha.sub && <small>{ficha.sub}</small>}
                </div>
                {!ficha.fuera && <button type="button" className="abrir" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onAbrir(p); }}>{p.enlace?.tipo === 'documento' ? 'Leer en el Diario' : p.enlace?.tipo === 'lugar' ? 'Ver en el Atlas' : 'Abrir su ficha'}</button>}
              </>
            ) : <p className="perdida">Ya no está en la campaña</p>
          )}
          </>}
          {p.estado && <span className={`inv-estampa ${p.estado}`} aria-label={p.estado === 'confirmado' ? 'Confirmado' : 'Descartado'}>{p.estado === 'confirmado' ? 'Confirmado' : 'Descartado'}</span>}
          {secreto && <span className="inv-secreto"><Icono d={CAPUCHA} />{secreto}</span>}
          <small className="firma">{p.autor === 'dm' ? 'Máster' : primerNombre(estado.personajes.find((x) => x.id === p.autor)?.nombre ?? '')}{p.dia !== undefined && ` · ${textoDia(estado, p.dia)}`}</small>
        </div>
      )}
      <button type="button" className="inv-sello" aria-label={p.tipo === 'sello' && p.titulo ? p.titulo : 'Sello'} style={{ '--t': `${pxSello(p.tamano)}px` } as CSSProperties}
        onPointerDown={(e) => onBajarSello(e, p)} onContextMenu={menuAqui}>
        <SelloLacre sello={p.sello} tam={pxSello(p.tamano)} />
      </button>
      {movidoPor && <span className="inv-moviendo" role="status">{movidoPor} lo está moviendo</span>}
      {p.tipo === 'sello' && p.titulo && <span className="inv-nombre-sello" style={{ '--t': `${pxSello(p.tamano)}px` } as CSSProperties}>{p.titulo}</span>}
    </div>
  );
});

// ── Diálogos ────────────────────────────────────────────────────

function Dialogo({ titulo, ancho, onCancelar, children }: { titulo: string; ancho?: number; onCancelar: () => void; children: React.ReactNode }) {
  useEscape(onCancelar);
  return (
    <Capa>
      <div className="velo" onClick={onCancelar} />
      <section role="dialog" aria-modal="true" aria-label={titulo} className="panel dialogo inv-dialogo" style={ancho ? { width: ancho } : undefined}>
        <Esquinas />
        <header><h2>{titulo}</h2></header>
        {children}
      </section>
    </Capa>
  );
}

function ElegirSello({ sello, onCambiar }: { sello: Sello; onCambiar: (s: Sello) => void }) {
  return (
    <div className="inv-campo">
      <span className="k">El sello</span>
      <div className="inv-sellos">
        <div className="inv-sello-grande"><SelloLacre sello={sello} tam={92} /></div>
        <div>
          <div className="inv-lacres" role="radiogroup" aria-label="Color del lacre">
            {COLORES_SELLO.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={sello.color === c.id} className={`inv-lacre-op${sello.color === c.id ? ' on' : ''}`}
                data-tip={c.nombre} onClick={() => onCambiar({ ...sello, color: c.id })}>
                <SelloLacre sello={{ color: c.id, dibujo: 'liso' }} tam={30} /><small>{c.significado}</small>
              </button>
            ))}
          </div>
          <div className="inv-dibujos" role="radiogroup" aria-label="Dibujo del sello">
            {DIBUJOS_SELLO.map((d) => (
              <button key={d.id} type="button" role="radio" aria-checked={sello.dibujo === d.id} className={`inv-dibujo-op${sello.dibujo === d.id ? ' on' : ''}`}
                data-tip={d.nombre} aria-label={d.nombre} onClick={() => onCambiar({ ...sello, dibujo: d.id })}>
                {d.id === 'liso' ? <span className="liso" /> : <svg viewBox="0 0 512 512" aria-hidden="true"><path d={DIBUJO_SELLO[d.id]} /></svg>}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function DialogoTablero({ inicial, onGuardar, onCancelar }: { inicial?: TableroInv; onGuardar: (n: string, c: ColorCinta) => void; onCancelar: () => void }) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [color, setColor] = useState<ColorCinta>(inicial?.color ?? 'rojo');
  const vale = !!nombre.trim();
  return (
    <Dialogo titulo={inicial ? 'El tablero' : 'Tablero nuevo'} ancho={520} onCancelar={onCancelar}>
      <label className="inv-campo">
        <span className="k">Nombre</span>
        <input autoFocus value={nombre} maxLength={NOMBRE_TABLERO_MAX} placeholder="Trama principal, Facciones, El misterio del puerto…"
          onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && vale) onGuardar(nombre, color); }} />
      </label>
      <div className="inv-campo">
        <span className="k">Color de la cinta</span>
        <div className="inv-telas" role="radiogroup" aria-label="Color de la cinta">
          {COLORES_CINTA.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={color === c.id} className={`inv-tela${color === c.id ? ' on' : ''}`}
              style={{ '--tela': c.tela, '--letra': c.letra } as CSSProperties} onClick={() => setColor(c.id)}>{c.nombre}</button>
          ))}
        </div>
      </div>
      <div className="acciones">
        <button type="button" className="inv-placa" onClick={onCancelar}>Cancelar</button>
        <button type="button" className="inv-placa pri" disabled={!vale} onClick={() => onGuardar(nombre, color)}>{inicial ? 'Guardar' : 'Crear'}</button>
      </div>
    </Dialogo>
  );
}

function DialogoPieza({ estado, tipo, inicial, archivo, subir, onGuardar, onCancelar }: {
  estado: Estado;
  tipo: TipoPieza;
  inicial?: PiezaInv;
  archivo?: File;
  subir: (f: File) => Promise<string | null>;
  onGuardar: (d: DatosPieza) => void;
  onCancelar: () => void;
}) {
  const [titulo, setTitulo] = useState(inicial?.titulo ?? '');
  const [texto, setTexto] = useState(inicial?.texto ?? '');
  const [sello, setSello] = useState<Sello>(inicial?.sello ?? SELLO_DE_TIPO[tipo]);
  const [imagen, setImagen] = useState<string | undefined>(inicial?.imagenUrl);
  const [tamano, setTamano] = useState<TamanoSello>(inicial?.tamano ?? 'mediano');
  const [dia, setDia] = useState<string>(inicial?.dia !== undefined ? String(inicial.dia) : '');
  const diaNum = /^-?\d+$/.test(dia.trim()) ? Number(dia.trim()) : null;
  const [subiendo, setSubiendo] = useState(false);
  const elegir = useRef<HTMLInputElement>(null);
  const cargar = useCallback(async (f: File | undefined) => {
    if (!f) return;
    setSubiendo(true);
    const url = await subir(f);
    setSubiendo(false);
    if (url) setImagen(url);
  }, [subir]);
  // La imagen pegada (Ctrl+V) se sube al abrir
  const pegada = useRef(archivo);
  useEffect(() => { if (pegada.current) { void cargar(pegada.current); pegada.current = undefined; } }, [cargar]);

  const cerrar = useCerrarSinPerder([titulo, texto, sello, imagen, tamano, dia], onCancelar);

  const conTexto = tipo === 'nota' || tipo === 'pista' || tipo === 'imagen' || tipo === 'enlace';
  const vale = !subiendo && (tipo === 'imagen' ? !!imagen : tipo === 'nota' || tipo === 'pista' ? !!(titulo.trim() || texto.trim()) : true);
  const guardar = () => {
    if (!vale) return;
    onGuardar({
      sello,
      ...(tipo !== 'enlace' && titulo.trim() ? { titulo } : {}),
      ...(tipo === 'sello' ? { tamano } : {}),
      ...(conTexto && texto.trim() ? { texto } : {}),
      ...(tipo === 'imagen' && imagen ? { imagenUrl: imagen } : {}),
      ...(inicial && diaNum !== null && diaNum !== inicial.dia ? { dia: diaNum } : {}),
    });
  };
  const nombre = { imagen: 'imagen', nota: 'nota', pista: 'pista', enlace: 'ficha', sello: 'sello' }[tipo];

  return (
    <Dialogo titulo={inicial ? (tipo === 'sello' ? 'El sello suelto' : `Editar la ${nombre}`) : tipo === 'imagen' ? 'Clavar una imagen' : `Una ${nombre} nueva`} ancho={760} onCancelar={cerrar}>
      {tipo === 'imagen' && (
        <div className="inv-campo">
          <span className="k">La imagen <small>· un retrato, una carta, un documento… también puedes pegarla con Ctrl+V</small></span>
          <button type="button" className={`inv-subir${imagen ? ' con' : ''}`} onClick={() => elegir.current?.click()} disabled={subiendo}>
            <Imagen src={imagen} alt="" siFalla={<span>{subiendo ? 'Subiendo…' : 'Elegir una imagen'}</span>} />
          </button>
          <input ref={elegir} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void cargar(f); }} />
        </div>
      )}
      {tipo !== 'sello' && tipo !== 'enlace' && (
        <label className="inv-campo">
          <span className="k">Título{tipo !== 'imagen' && <small> · corto</small>}</span>
          <input autoFocus={tipo !== 'imagen'} value={titulo} maxLength={TITULO_MAX}
            placeholder={tipo === 'nota' ? '¿El alcalde nos miente?' : tipo === 'pista' ? 'Huellas en el muelle' : 'La carta sellada'}
            onChange={(e) => setTitulo(e.target.value)} />
        </label>
      )}
      {conTexto && (
        <label className="inv-campo">
          <span className="k">{tipo === 'nota' ? 'Lo que pensáis' : 'Anotaciones'} <small>· {texto.length} / {tipo === 'nota' ? NOTA_MAX : PISTA_MAX}</small></span>
          <textarea rows={tipo === 'nota' ? 3 : 6} value={texto} maxLength={tipo === 'nota' ? NOTA_MAX : PISTA_MAX}
            placeholder={tipo === 'nota' ? 'Una teoría o un recordatorio' : 'Todo lo que sabéis de esto'}
            onChange={(e) => setTexto(e.target.value)} />
        </label>
      )}
      {tipo === 'sello' && (
        <>
          <label className="inv-campo">
            <span className="k">Nombre <small>· se lee junto al sello; puede ir vacío</small></span>
            <input autoFocus value={titulo} maxLength={NOMBRE_SELLO_MAX} placeholder="La noche del robo, El puerto, ¿Quién paga?…"
              onChange={(e) => setTitulo(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') guardar(); }} />
          </label>
          <div className="inv-campo">
            <span className="k">Tamaño</span>
            <div className="inv-tamanos" role="radiogroup" aria-label="Tamaño del sello">
              {TAMANOS_SELLO.map((t) => (
                <button key={t.id} type="button" role="radio" aria-checked={tamano === t.id} className={`inv-tamano${tamano === t.id ? ' on' : ''}`} onClick={() => setTamano(t.id)}>
                  <SelloLacre sello={sello} tam={t.px} /><span>{t.nombre}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      {inicial && tipo !== 'sello' && (
        <label className="inv-campo inv-dia">
          <span className="k">Se descubrió el día <small>· del reloj de la campaña{diaNum !== null ? ` · ${textoDia(estado, diaNum)}` : ''}</small></span>
          <EntradaNumero step={1} value={dia} onChange={(e) => setDia(e.target.value)} />
        </label>
      )}
      <ElegirSello sello={sello} onCambiar={setSello} />
      <div className="acciones">
        <button type="button" className="inv-placa" onClick={onCancelar}>Cancelar</button>
        <button type="button" className="inv-placa pri" disabled={!vale || (!!inicial && tipo !== 'sello' && dia.trim() !== '' && diaNum === null)} onClick={guardar}>{inicial ? 'Guardar' : 'Clavar'}</button>
      </div>
    </Dialogo>
  );
}

function DialogoTraer({ estado, mira, onElegir, onCancelar }: { estado: Estado; mira: Mira; onElegir: (en: EnlaceInv, s: Sello) => void; onCancelar: () => void }) {
  const [tipo, setTipo] = useState<TipoEnlace>('personaje');
  const [q, setQ] = useState('');
  const def = ENLACES.find((x) => x.id === tipo)!;
  const normal = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const lista = traibles(estado, tipo, mira).filter((x) => !q || normal(x.nombre).includes(normal(q))).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return (
    <Dialogo titulo="Traer de la campaña" ancho={720} onCancelar={onCancelar}>
      <div className="inv-pestanas" role="tablist">
        {ENLACES.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={tipo === x.id} className={`inv-pestana${tipo === x.id ? ' on' : ''}`} onClick={() => setTipo(x.id)}>{x.nombre}</button>
        ))}
      </div>
      <input className="inv-buscar" autoFocus value={q} placeholder="Buscar por nombre" onChange={(e) => setQ(e.target.value)} />
      <div className="inv-traibles">
        {lista.length ? lista.map((x) => (
          <button key={x.id} type="button" className="inv-traible" onClick={() => onElegir({ tipo, id: x.id }, def.sello)}>
            <span className="retrato"><Imagen src={x.imagenUrl} alt="" siFalla={x.nombre.charAt(0)} /></span>
            <span><b>{x.nombre}</b>{x.sub && <small>{x.sub}</small>}</span>
          </button>
        )) : <p className="inv-nota">{q ? 'Nada con ese nombre.' : 'Aquí no hay nada todavía.'}</p>}
      </div>
      <div className="acciones"><button type="button" className="inv-placa" onClick={onCancelar}>Cancelar</button></div>
    </Dialogo>
  );
}

function DialogoCordel({ inicial, onGuardar, onCancelar }: { inicial: CordelInv; onGuardar: (d: DatosCordel) => void; onCancelar: () => void }) {
  const [d, setD] = useState<DatosCordel>({ color: inicial.color, trazos: !!inicial.trazos, etiqueta: inicial.etiqueta ?? '' });
  return (
    <Dialogo titulo="El cordel" ancho={600} onCancelar={onCancelar}>
      <div className="inv-campo">
        <span className="k">Color <small>· el tipo de relación</small></span>
        <div className="inv-cordeles-op" role="radiogroup" aria-label="Color del cordel">
          {COLORES_CORDEL.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={d.color === c.id} className={`inv-cordel-op${d.color === c.id ? ' on' : ''}`}
              style={{ '--cordel': c.hex } as CSSProperties} onClick={() => setD({ ...d, color: c.id })}>
              <i aria-hidden="true" /><span>{c.significado}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="inv-campo">
        <span className="k">Cómo es</span>
        <div className="inv-trazos" role="radiogroup" aria-label="Trazo">
          <button type="button" role="radio" aria-checked={!d.trazos} className={`inv-trazo${!d.trazos ? ' on' : ''}`} onClick={() => setD({ ...d, trazos: false })}>
            <svg viewBox="0 0 80 20" aria-hidden="true"><path d="M2 6 Q40 22 78 6" /></svg><b>Liso</b><small>Relación confirmada</small>
          </button>
          <button type="button" role="radio" aria-checked={!!d.trazos} className={`inv-trazo${d.trazos ? ' on' : ''}`} onClick={() => setD({ ...d, trazos: true })}>
            <svg viewBox="0 0 80 20" aria-hidden="true"><path d="M2 6 Q40 22 78 6" strokeDasharray="7 5" /></svg><b>A trazos</b><small>Sospecha o teoría</small>
          </button>
        </div>
      </div>
      <label className="inv-campo">
        <span className="k">Etiqueta <small>· una tirilla de papel atada al cordel</small></span>
        <input autoFocus value={d.etiqueta ?? ''} maxLength={ETIQUETA_MAX} placeholder="Trabaja para, Le debe dinero, ¿Traidor?, Visto aquí…"
          onChange={(e) => setD({ ...d, etiqueta: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') onGuardar(d); }} />
      </label>
      <div className="acciones">
        <button type="button" className="inv-placa" onClick={onCancelar}>Cancelar</button>
        <button type="button" className="inv-placa pri" onClick={() => onGuardar(d)}>Guardar</button>
      </div>
    </Dialogo>
  );
}

/** El nombre y el color de una zona de tinta (el color dice lo mismo que el del lacre). */
function DialogoZona({ inicial, onGuardar, onCancelar }: { inicial?: ZonaInv; onGuardar: (nombre: string, color: ColorSello) => void; onCancelar: () => void }) {
  const [nombre, setNombre] = useState(inicial?.nombre ?? '');
  const [color, setColor] = useState<ColorSello>(inicial?.color ?? 'azul');
  const vale = !!nombre.trim();
  return (
    <Dialogo titulo={inicial ? 'La zona de tinta' : 'Una zona de tinta nueva'} ancho={560} onCancelar={onCancelar}>
      <label className="inv-campo">
        <span className="k">Nombre <small>· una facción, un lugar, una época…</small></span>
        <input autoFocus value={nombre} maxLength={NOMBRE_ZONA_MAX} placeholder="La Mano Negra, El puerto, Antes del incendio…"
          onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && vale) onGuardar(nombre, color); }} />
      </label>
      <div className="inv-campo">
        <span className="k">Color de la tinta</span>
        <div className="inv-tintas" role="radiogroup" aria-label="Color de la tinta">
          {COLORES_SELLO.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={color === c.id} className={`inv-tinta${color === c.id ? ' on' : ''}`}
              style={{ '--tinta': c.lacre, '--tinta-clara': c.brillo } as CSSProperties} onClick={() => setColor(c.id)}>
              <span className="gota" />{c.significado}
            </button>
          ))}
        </div>
      </div>
      <div className="acciones">
        <button type="button" className="inv-placa" onClick={onCancelar}>Cancelar</button>
        <button type="button" className="inv-placa pri" disabled={!vale} onClick={() => onGuardar(nombre, color)}>{inicial ? 'Guardar' : 'Pintar'}</button>
      </div>
    </Dialogo>
  );
}

/** El Máster elige quién ve una pieza: toda la party o solo algunos personajes. */
function DialogoParaQuien({ estado, pieza, onGuardar, onCancelar }: { estado: Estado; pieza: PiezaInv; onGuardar: (loVen: string[] | null) => void; onCancelar: () => void }) {
  const [elegidos, setElegidos] = useState<string[]>(pieza.loVen ?? []);
  const cambiar = (id: string) => setElegidos((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  return (
    <Dialogo titulo="¿Quién lo ve?" ancho={460} onCancelar={onCancelar}>
      <p className="inv-pregunta">Si no marcas a nadie, lo ve toda la party. Tú lo ves siempre.</p>
      <div className="inv-para-quien">
        {estado.personajes.map((x) => (
          <label key={x.id} className={elegidos.includes(x.id) ? 'on' : ''}>
            <input type="checkbox" checked={elegidos.includes(x.id)} onChange={() => cambiar(x.id)} />
            {x.nombre}
          </label>
        ))}
      </div>
      <div className="acciones">
        <button type="button" className="inv-placa" onClick={onCancelar}>Cancelar</button>
        <button type="button" className="inv-placa pri" onClick={() => onGuardar(elegidos.length ? elegidos : null)}>
          {elegidos.length ? `Solo para ${elegidos.length} ${elegidos.length === 1 ? 'personaje' : 'personajes'}` : 'Para toda la party'}
        </button>
      </div>
    </Dialogo>
  );
}

function VerEnGrande({ pieza: p, estado, mira, onCerrar, onAbrir }: { pieza: PiezaVista; estado: Estado; mira: Mira; onCerrar: () => void; onAbrir: (en: EnlaceInv) => void }) {
  const ficha = p.enlace ? fichaDe(estado, p.enlace, mira) : null;
  const imagen = p.tipo === 'imagen' ? p.imagenUrl : ficha?.imagenUrl;
  const titulo = p.aMedias ? (p.titulo || 'Por descubrir') : tituloPieza(estado, p, mira);
  useEscape(onCerrar);
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-label={titulo} className={`inv-grande ${p.tipo}${p.estado ? ` ${p.estado}` : ''}`}>
        <div className="sello-grande"><SelloLacre sello={p.sello} tam={70} /></div>
        {imagen && <div className="marco"><img src={imagen} alt="" /></div>}
        <div className="texto">
          <h2>{titulo}</h2>
          {p.estado && <span className={`inv-estampa ${p.estado}`}>{p.estado === 'confirmado' ? 'Confirmado' : 'Descartado'}</span>}
          {ficha?.sub && <small className="sub">{ficha.sub}</small>}
          {ficha?.estado && <small className={`inv-luto ${ficha.estado}`}>{ficha.estado === 'muerto' ? '† Muerto' : 'Desaparecido'}</small>}
          {p.aMedias && <p className="velado">El Máster aún no ha enseñado el resto de esta pista.</p>}
          {p.texto && <p>{p.texto}</p>}
          <small className="firma">Lo clavó {autorTexto(estado, p.autor)}{p.dia !== undefined && ` · se descubrió: ${textoDia(estado, p.dia)}`}</small>
          <div className="acciones">
            {p.enlace && ficha && !ficha.fuera && <button type="button" className="inv-placa pri" onClick={() => onAbrir(p.enlace!)}>{p.enlace.tipo === 'documento' ? 'Leer en el Diario' : p.enlace.tipo === 'lugar' ? 'Ver en el Atlas' : 'Abrir su ficha'}</button>}
            <button type="button" className="inv-placa" autoFocus onClick={onCerrar}>Cerrar</button>
          </div>
        </div>
      </section>
    </Capa>
  );
}
