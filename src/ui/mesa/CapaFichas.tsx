// Las fichas sobre el mapa (M-2 y la selección de M-1d; diseno/Fichas.dc.html). Cada ficha es el token de siempre
// (Token.tsx) del tamaño de lo que ocupa, con su placa, sus condiciones, la concentración, la altura y el candado. Va en
// HTML encima del lienzo, en la capa que sigue la cámara (TableroLienzo, `capa`): se pinta en píxeles del mapa, y lo
// que debe medir lo mismo en pantalla (placa, menús) se escala con 1 / zoom (`--z`).
//
// Aquí vive todo lo de las fichas en la pantalla: arrastrarlas (Alt: duplicar), elegirlas (clic, Mayús, la caja que
// dibuja el lienzo), la barrita bajo lo elegido, el menú del clic derecho, la altura, los atajos y soltar en el mapa a
// los personajes (columna del grupo) y las criaturas (pestaña «Criaturas»). Lo que se hace va por las acciones de
// accionesMesa.ts; los permisos los mira el dominio (y el servidor).

import { afiliacionDe } from '../../domain/hudMesa';
import { actorDe } from '../../domain/actor';
import { botinDeInstancia, cosasDeEscena, objetoDeFicha, objetoMonedas, sitioDeActor, tiendasEnCriaturas } from '../../domain/cosasMapa';
import { herramientasDe } from '../../domain/herramientas';
import { tiendasDeLista, type Tienda } from '../../domain/tiendas';
import { abrirTiendaMesa } from '../../store/tiendaMesa';
import { ICONO_BOLSA } from '../BolsaMonedas';
import type { Monedas } from '../../domain/tipos';
import { agarrados } from '../../domain/agarres';
import {
  useCallback, useEffect, useMemo, useRef, useState,
  type CSSProperties, type DragEvent, type MouseEvent as ME, type MutableRefObject, type PointerEvent as PE, type ReactNode,
} from 'react';
import { camposNombreOculto, editarInstancia as conCambiosInstancia, prepararInstancias } from '../../domain/encuentro';
import { criaturasDelMapa, idBaseDe, preparadosDe, sacarPreparado, type EscenaEncuentro } from '../../domain/encuentrosPreparados';
import { casillasDe, colocarCerca, dentroDelLienzo, fichaDeActor, fichasVivas, FICHAS_DE_GOLPE, limitesLienzo, motivoMover, PIES_CASILLA, aMedia, giroNormal, TAM_MAX, type CambiosFichas, type MovimientoFicha } from '../../domain/fichas';
import { fichasEnCaja, fichasParaVer, type FichaVista } from '../../domain/fichasVista';
import { GolpesPv, RotulosSalvacion } from './GolpesPv';
import { opcionesCaida, prepararCaida, type IdCaida, type OpcionCaida } from '../../domain/caida';
import { textoOportunidad } from '../../domain/oportunidad';
import { nuevoId, primerNombre } from '../../domain/reglas';
import { crearEntrada } from '../../domain/registro';
import type { Ficha } from '../../domain/fichas';
import { esperarTirada } from '../../dados/espera';
import { IconoAccion } from '../IconoAccion';
import { enCombate } from '../../domain/accionesComunes';
import { actoresParaCombate, salenDelCombate } from '../../domain/combateMesa';
import { QUIEN_DM } from '../../domain/dados';
import { economiaDe } from '../../domain/economia';
import {
  avisosOportunidad, costePie, dificilDe, lastreDe, pintarDificil, restanteDe, retirado, rutaPor, ultimoPasoAlcanzable, type Punto as PuntoCasilla, type Ruta, type ZonaDificil,
} from '../../domain/movimiento';
import { COLOR_MASTER, colorValido, type Efimero } from '../../domain/presencia';
import { reglasMesaDe } from '../../domain/reglasMesa';
import { HuecoLuz } from './HuecoLuz';
import { useCofre } from '../../store/cofre';
import { centroEn, DibujoDificil, DibujoRegla, DibujoRuta, Etiqueta, modoDe, type Rejilla } from './Trazos';
import type { VistaEscena } from '../../tablero/vista';
import { useAvisar } from '../avisos';
import { FilaInsignias } from './Insignias';
import { AreasFijas, DibujoArea, EstallidosArea, HacesConjuro, useAreaViva } from './AreaMesa';
import { DibujoFormaMedida, useFormaMedida } from './MedirArea';
import { actoresEnPlantilla } from '../../domain/areasMesa';
import { esFormaMedida, plantillaMedida, rotuloMedida, saleDelBorde, type FormaMedida } from '../../domain/medirArea';
import { UI } from '../iconos';
import { Icono } from '../piezas';
import { EscudoCa, Token } from '../Token';
import type { ControlTablero } from './TableroLienzo';
import { useDibujoNiebla } from './NieblaMesa';
import { CosasMesa } from './CosasMesa';
import type { ImagenSuelta } from './PiezasMesa';
import { useDentroDelMapa } from './dentroDelMapa';
import { PanelLuz, PuertasMesa, useDibujoMuros } from './MurosMesa';
import { useExploradas } from './VisionMesa';
import { campoMesa, mascaraVision, mismoCampo, pasoContraMuro } from '../../domain/visionMesa';
import type { Campo } from '../../domain/vision';
import { useDibujoFiguras } from './FigurasMesa';
import { escena as escenaPorId } from '../../domain/escenas';
import { escenaOMomentoDe } from '../../domain/momentos';
import { asomaDeLaNiebla, hayNiebla, mascaraVisible, tapadoEn } from '../../domain/niebla';
import { DefensasBg3 } from '../danoBg3';
import { condicionDe, DEF_CONDICIONES, type IdCondicion } from '../../domain/condiciones';
import { llevarEnMano } from '../../store/enMano';
import { dejarDeSenalar, senalar } from '../../store/senalado';
import { AlcanceMovimiento, DistanciaSenalado, LuzSenalado } from './Senalado';
import { VistaEmpuje } from './VistaEmpuje';
import { IconoCondicion } from '../IconoCondicion';
import { alternarObjetivo, marcarObjetivo, useObjetivos } from '../../store/objetivo';
import { cancelarPeticion, responderPeticion, ResolverAtaques, usePeticionObjetivo } from './apuntarMesa';
import { callarAtajo, enHoja, escribiendo, tapado } from './teclasMesa';

const SIN_ZONAS: ZonaDificil[] = [];

/** Las herramientas del mapa que se encienden y apagan (M-3 y M-5). */
export type HerramientaMapa = 'mano' | 'regla' | 'dificil' | 'sombra' | 'niebla' | 'muros' | 'figuras' | null;

/** Lo que se arrastra desde la columna del grupo o la pestaña de criaturas hasta el mapa. */
export const MIME_FICHA = 'application/x-mesa-ficha';
/** `objeto`: una ficha de la biblioteca, que cae al suelo (cosasMapa.ts). */
export type SoltarFicha = { personaje: string } | { criatura: string } | { cofre: string } | { tienda: string }
  | { objeto: string; cantidad: number; escondido?: boolean } | { monedas: Monedas; escondido?: boolean }
  /** Una imagen de Recursos, que se pone como objeto del mapa (PiezasMesa.tsx). */
  | { imagen: ImagenSuelta };

/** Un recorte de lo que deja ver la niebla o la visión, para lo que va en HTML encima del lienzo. */
export interface Velo { margen: number; estilo: CSSProperties }

/** Lo que ocupa el token dentro de su hueco (el resto, aire entre fichas vecinas). */
const LLENO = 0.92;
/**
 * El token del mapa se pinta siempre a este lado (en px) y se escala entero a lo que mide su casilla: así la CA, la
 * cifra de la vida y las condiciones guardan la misma proporción con cualquier tamaño de casilla y cualquier zoom
 * (antes llevaban mínimos en px y, con casillas pequeñas, el escudo se comía el token).
 */
const LADO_TOKEN = 120;
/** Insignias (concentración, efectos, condiciones) que caben sobre el token (si hay más, la última es un «+N»). */
const INSIGNIAS_VISIBLES = 4;
/** Arrastrar menos de esto (en casillas) es un clic, no un movimiento. */
const UMBRAL = 0.2;
const CRIATURAS_MAX = 20;

/** Cuántas criaturas, tecleando la cifra (1 y 2 seguidos: 12); lo que se pasa del tope empieza de nuevo. */
export const cuantasAlTeclear = (antes: string, tecla: string): string => {
  const junto = Number(antes + tecla);
  if (junto >= 1 && junto <= CRIATURAS_MAX) return String(junto);
  return tecla === '0' ? antes : tecla;
};

const Ic24 = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" className="mf-ic" aria-hidden="true"><path d={d} /></svg>;
const D = {
  candado: 'M6 10V7a6 6 0 0 1 12 0v3h1a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1zm2 0h8V7a4 4 0 0 0-8 0z',
  esconder: 'M2 5.3 3.3 4 20 20.7 18.7 22l-3.1-3.1A11 11 0 0 1 12 19.5C6 19.5 2 12 2 12a19 19 0 0 1 4.3-5.3zM12 4.5c6 0 10 7.5 10 7.5a19 19 0 0 1-3 4l-3.3-3.3A4 4 0 0 0 11 8.3L8.6 5.9A10 10 0 0 1 12 4.5z',
  ensenar: 'M12 4.5C6 4.5 2 12 2 12s4 7.5 10 7.5S22 12 22 12s-4-7.5-10-7.5zm0 12a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z',
  altura: 'M12 3l6 6h-4v6h-4V9H6zm-7 15h14v2H5z',
  duplicar: 'M8 8h12v12H8zM4 4h12v2H6v10H4z',
  girar: 'M12 4V1L8 5l4 4V6a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z',
  // Dos espadas cruzadas
  combate: 'M3 3h4l9 9-2 2zM21 3h-4l-9 9 2 2zM5.5 15.5l3 3-2 2-1-1-1.5 1.5-1-1L4.5 18.5l-1-1zM18.5 15.5l-3 3 2 2 1-1 1.5 1.5 1-1-1.5-1.5 1-1z',
};

interface Arrastre {
  ids: string[];
  desde: { x: number; y: number };
  dx: number;
  dy: number;
  copiar: boolean;
  puntero: number;
}

type Punto = { x: number; y: number };
/** Las asas de estirar (puntos cardinales, como en Roll20) y la de girar. */
type Asa = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'giro';
const ASAS: Exclude<Asa, 'giro'>[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
/** Lo que se ve mientras se estira o gira una ficha (casillas y grados). */
type Forma = { fichaId: string; x: number; y: number; ancho: number; alto: number; giro: number };
const textoPies = (p: number) => String(p).replace('.', ',');
type Pendiente = { criaturaId: string; x: number; y: number; cuantas: number; escondidas: boolean; alCombate: boolean } | null;

interface Opciones {
  esDm: boolean;
  escenaId: string | undefined;
  vista: VistaEscena;
  control: MutableRefObject<ControlTablero | null>;
  onVerFicha: (id: string) => void;
  /** Doble clic en una criatura (el Máster): su bloque. */
  onBloque: (instanciaId: string) => void;
}

/** Las fichas de la escena con todo lo de alrededor. Devuelve la capa para el lienzo y lo que el resto necesita. */
export function useFichasTablero({ esDm, escenaId, vista, control, onVerFicha, onBloque }: Opciones) {
  const { estado, rol, hacerMesa, escribir, moverseActor, sync, actor, editarInstancia, lanzarDados } = useCofre();
  const { efimero, escucharEfimero, yoPresente } = sync;
  const avisar = useAvisar();
  const personajes = useMemo(() => (rol?.tipo === 'jugador' ? [rol.personajeId] : []), [rol]);
  // La visión (M-7): el campo de quien mira, en casillas dentro del lienzo de la escena (null: apagada, se ve todo)
  const rdx = vista.rejilla?.dx ?? 0, rdy = vista.rejilla?.dy ?? 0;
  const limVision = useMemo(() => limitesLienzo({ ancho: vista.ancho, alto: vista.alto, pxCasilla: vista.pxCasilla, dx: rdx, dy: rdy }),
    [vista.ancho, vista.alto, vista.pxCasilla, rdx, rdy]);
  const escenaAbierta = escenaOMomentoDe(estado, escenaId);
  // La luz que arrastra el Máster (MurosMesa.tsx): alumbra ya donde va, antes de soltarla
  const [luzEnMano, setLuzEnMano] = useState<{ id: string; p: Punto } | null>(null);
  const campoNuevo = useMemo(() => campoMesa(estado, escenaId, { esDm, personajes }, limVision, luzEnMano), [estado, escenaId, esDm, personajes, limVision, luzEnMano]);
  // Si sale el mismo de antes (lo normal tras una tirada o un cambio de vida), se sigue con el de antes: así no se
  // repinta la visión ni se recalcula lo explorado ni lo que depende del campo
  const campoAntes = useRef<Campo | null>(null);
  const campo = useMemo(() => (mismoCampo(campoAntes.current, campoNuevo) ? campoAntes.current : campoNuevo), [campoNuevo]);
  useEffect(() => { campoAntes.current = campo; }, [campo]);
  const exploradas = useExploradas(escenaAbierta, campo, limVision, personajes[0] ?? 'grupo', !esDm);
  const vistas = useMemo(() => fichasParaVer(estado, escenaId, { esDm, personajes }, campo), [estado, escenaId, esDm, personajes, campo]);
  const porId = useMemo(() => new Map(vistas.map((v) => [v.ficha.id, v])), [vistas]);
  const [sel, setSel] = useState<Set<string>>(new Set());
  // Editar (las asas azules, el giro y la barrita de debajo) solo con Mayús + clic: un clic normal elige y mueve la ficha
  // sin sacar nada más (la dueña, 2026-12-03). Sin fichas elegidas, se deja de editar
  const [editando, setEditando] = useState(false);
  useEffect(() => { if (!sel.size) setEditando(false); }, [sel]);
  const [arrastre, setArrastre] = useState<Arrastre | null>(null);
  /**
   * Lo que cambia a cada movimiento del arrastre. No va en el estado: la capa de fichas vive dentro de la Mesa entera y
   * repintarla 60 veces por segundo hacía que arrastrar fuera a saltos. Las fichas que se mueven se desplazan tocando
   * su estilo (`translate`) y React solo se entera al empezar y al soltar (con Alt, cuando el fantasma cambia de casilla).
   */
  const arrastreVivo = useRef<{ dx: number; dy: number; els: HTMLElement[] } | null>(null);
  const [menu, setMenu] = useState<Punto | null>(null);
  const [altura, setAltura] = useState<(Punto & { valor: number }) | null>(null);
  // Estirar o girar con las asas (el Máster, una ficha, como en Roll20): la forma que se ve mientras se arrastra
  const [forma, setForma] = useState<Forma | null>(null);
  const asaViva = useRef<{ v: FichaVista; asa: Asa; puntero: number; angulo0: number } | null>(null);
  const [pendiente, setPendiente] = useState<Pendiente>(null);
  const refBarrita = useRef<HTMLDivElement>(null);
  const refPendiente = useRef<HTMLDivElement>(null);
  useDentroDelMapa(refBarrita);
  useDentroDelMapa(refPendiente);
  const px = vista.pxCasilla;
  const ox = vista.rejilla?.dx ?? 0, oy = vista.rejilla?.dy ?? 0;
  const aCasilla = useCallback((p: Punto) => ({ x: (p.x - ox) / px, y: (p.y - oy) / px }), [ox, oy, px]);
  // Las fichas caen siempre dentro del lienzo de la escena (el mapa ya no se estira: domain/escenas.ts, tableroDe)
  const lim = useMemo(() => limitesLienzo({ ancho: vista.ancho, alto: vista.alto, pxCasilla: px, dx: ox, dy: oy }), [vista.ancho, vista.alto, px, ox, oy]);
  const meter = useCallback((x: number, y: number, tam: { ancho: number; alto: number }) =>
    dentroDelLienzo(x, y, tam, lim, tam.ancho < 1 || tam.alto < 1 ? 0.5 : 1), [lim]);
  const turno = estado.encuentro?.activo ? estado.encuentro.turno : null;

  // ---- Mover y medir (M-3, diseno/Movimiento.dc.html) ----
  const g: Rejilla = useMemo(() => ({ px, ox, oy }), [px, ox, oy]);
  const regla = reglasMesaDe(estado).diagonales;
  const dificil = useMemo(() => dificilDe(estado, escenaId), [estado, escenaId]);
  /**
   * El terreno difícil para quien se mueve: además del pintado, las zonas que solo frenan a los enemigos de quien las
   * lanzó (Guardianes espirituales), lo que no le frena a él (Earth Walk) y el espacio de las demás criaturas. Una vez por ficha.
   */
  const dificilPara = useMemo(() => {
    const hechos = new Map<string, ZonaDificil[]>();
    return (actorId: string) => {
      let z = hechos.get(actorId);
      if (!z) { z = dificilDe(estado, escenaId, actorId); hechos.set(actorId, z); }
      return z;
    };
  }, [estado, escenaId]);
  // Lo que queda a la sombra en una escena a pleno sol (sol.ts)
  const sombra = estado.escenas?.find((x) => x.id === escenaId)?.sombra ?? SIN_ZONAS;
  /**
   * La niebla va en el lienzo, debajo de esta capa: lo de aquí que queda bajo ella (el terreno difícil, la ruta o la regla
   * de otro) no lo tapa sola. Quien la ve opaca (`!esDm`: un jugador, o el Máster mirando como jugador) no lo ve.
   */
  const nieblaEsc = escenaPorId(estado, escenaId)?.niebla;
  /**
   * Las fichas que se ven a medias (asoman de la niebla, o medio a oscuras o tras un muro con la visión encendida) solo
   * enseñan lo que queda a la vista: van dentro de un velo por cada cosa que tapa, con la forma de lo que deja ver. Solo
   * para quien la ve opaca, y nunca su propio personaje.
   */
  const velos = useMemo<Velo[]>(() => {
    if (esDm) return [];
    const margen = px * 2;
    const ancho = vista.ancho + 2 * margen, alto = vista.alto + 2 * margen;
    const estilo = (svg: string) => {
      const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
      return {
        left: -margen, top: -margen, width: ancho, height: alto,
        maskImage: url, WebkitMaskImage: url, maskSize: `${ancho}px ${alto}px`, WebkitMaskSize: `${ancho}px ${alto}px`,
        maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat',
      } satisfies CSSProperties;
    };
    const mundo = { ancho: vista.ancho, alto: vista.alto };
    return [
      ...(hayNiebla(nieblaEsc) ? [{ margen, estilo: estilo(mascaraVisible(nieblaEsc, { px, ox, oy }, mundo, margen)) }] : []),
      ...(campo ? [{ margen, estilo: estilo(mascaraVision(campo, { px, ox, oy }, mundo, margen)) }] : []),
    ];
  }, [esDm, nieblaEsc, campo, px, ox, oy, vista.ancho, vista.alto]);
  const miColor = colorValido(estado.personajes.find((p) => p.id === personajes[0])?.color ?? COLOR_MASTER);
  const nombreYo = actor || (esDm ? 'Máster' : 'Alguien');
  /** La ruta de la ficha que arrastro (solo cuando arrastro una): los puntos intermedios y adónde cae ahora. */
  const [ruta, setRuta] = useState<{ fichaId: string; intermedios: PuntoCasilla[]; destino: PuntoCasilla } | null>(null);
  const rutaViva = useRef(ruta);
  rutaViva.current = ruta;
  /** La regla o el pincel de terreno difícil, si están encendidos. */
  const [herramienta, setHerramienta] = useState<HerramientaMapa>(null);
  /** Lo que mido ahora. Con `forma` (Medir con un área, medirArea.ts), `puntos` son de dónde sale y adónde llega. */
  const [medida, setMedida] = useState<{ puntos: PuntoCasilla[]; puntero: number; forma?: Exclude<FormaMedida, 'linea'> } | null>(null);
  const formaMedida = useFormaMedida();
  const medidaViva = useRef(medida);
  medidaViva.current = medida;
  const [pintando, setPintando] = useState<{ zonas: ZonaDificil[]; borrar: boolean; puntero: number } | null>(null);
  /** Lo que arrastran o miden los demás (canal efímero), con cuándo llegó (se borra a los 3 s sin noticias). */
  const [ajenos, setAjenos] = useState<Record<string, Efimero & { llegada: number }>>({});
  useEffect(() => escucharEfimero((e: Efimero) => {
    if (e.quien === yoPresente) return;
    if (e.tipo === 'fin-trazo') { setAjenos((a) => { if (!a[e.quien]) return a; const { [e.quien]: _f, ...r } = a; return r; }); return; }
    if ((e.tipo === 'arrastre' || e.tipo === 'regla') && e.escena === escenaId && Array.isArray(e.puntos) && e.puntos.length <= 50) {
      setAjenos((a) => ({ ...a, [e.quien]: { ...e, llegada: Date.now() } }));
    }
  }), [escucharEfimero, yoPresente, escenaId]);
  const hayAjenos = Object.keys(ajenos).length > 0;
  useEffect(() => {
    if (!hayAjenos) return;
    const t = setInterval(() => setAjenos((a) => {
      const ahora = Date.now();
      const quedan = Object.entries(a).filter(([, x]) => ahora - x.llegada < 3000);
      return quedan.length === Object.keys(a).length ? a : Object.fromEntries(quedan);
    }), 1000);
    return () => clearInterval(t);
  }, [hayAjenos]);
  // La mano se queda al cambiar de escena: no dibuja nada en ella
  useEffect(() => { setHerramienta((h) => (h === 'mano' ? h : null)); setMedida(null); setPintando(null); }, [escenaId]);
  /** Avisa a los demás de mi arrastre (o de mi regla) y lo repite cada segundo mientras dure. */
  const mandarTrazo = useCallback((e: Efimero | null) => { efimero(e ?? { tipo: 'fin-trazo', quien: yoPresente }); }, [efimero, yoPresente]);
  const trazoActual = useRef<Efimero | null>(null);
  useEffect(() => {
    const t = setInterval(() => { if (trazoActual.current) mandarTrazo(trazoActual.current); }, 1000);
    return () => clearInterval(t);
  }, [mandarTrazo]);
  const avisarArrastre = useCallback((r: { fichaId: string; intermedios: PuntoCasilla[]; destino: PuntoCasilla } | null) => {
    trazoActual.current = r ? { tipo: 'arrastre', quien: yoPresente, color: miColor, escena: escenaId ?? null, fichaId: r.fichaId, puntos: r.intermedios, destino: r.destino } : null;
    mandarTrazo(trazoActual.current);
  }, [yoPresente, miColor, escenaId, mandarTrazo]);

  /** La ruta calculada de una ficha por unos puntos. */
  const rutaDe = useCallback((v: FichaVista, intermedios: PuntoCasilla[], destino: PuntoCasilla): Ruta =>
    rutaPor([{ x: v.ficha.x, y: v.ficha.y }, ...intermedios, destino], { regla, tam: v, dificil: dificilPara(v.ficha.actorId), ...lastreDe(estado, v.ficha.actorId) }), [regla, dificilPara, estado]);
  /** Lo de mi arrastre que se dibuja: la ruta, hasta dónde llega, los avisos de ataque de oportunidad. */
  const miRuta = useMemo(() => {
    const v = ruta && porId.get(ruta.fichaId);
    if (!ruta || !v) return null;
    const r = rutaDe(v, ruta.intermedios, ruta.destino);
    const combate = enCombate(estado, v.ficha.actorId);
    const resto = combate ? restanteDe(estado, v.ficha.actorId, modoDe(estado, v.ficha.actorId)) : null;
    const avisos = combate ? avisosOportunidad(estado, v.ficha.id, r, { retirado: retirado(estado, v.ficha.actorId), esDm, modo: modoDe(estado, v.ficha.actorId) }) : [];
    // Un muro en medio (M-7): lo de después, en rojo; el Máster los atraviesa
    const muro = esDm ? -1 : pasoContraMuro(escenaPorId(estado, escenaId), { x: v.ficha.x, y: v.ficha.y }, r.pasos, v);
    const porMovimiento = resto ? ultimoPasoAlcanzable(r, resto.queda) : undefined;
    const alcanzable = muro < 0 ? porMovimiento : Math.min(porMovimiento ?? Infinity, muro - 1);
    return { v, r, resto, avisos, alcanzable, muro: muro >= 0 };
  }, [ruta, porId, rutaDe, estado, esDm, escenaId]);

  // Lo elegido que ya no está (otra escena, una ficha quitada) se suelta
  useEffect(() => {
    setSel((s) => {
      const quedan = [...s].filter((id) => porId.has(id));
      return quedan.length === s.size ? s : new Set(quedan);
    });
  }, [porId]);
  useEffect(() => { setSel(new Set()); setMenu(null); setAltura(null); setPendiente(null); }, [escenaId]);

  const elegidas = useMemo(() => [...sel].map((id) => porId.get(id)).filter((v): v is FichaVista => !!v), [sel, porId]);
  // La barra de mano del Máster lleva a la única ficha elegida (store/enMano.ts); soltarla la devuelve a quien actúa.
  // Al pasar el turno no se vuelve a llevar sola: hace falta otro clic (bajar)
  const unica = esDm && elegidas.length === 1 ? elegidas[0].ficha.actorId : null;
  const turnoVivo = useRef(turno);
  turnoVivo.current = turno;
  useEffect(() => { llevarEnMano(unica ? { actorId: unica, turno: turnoVivo.current } : null); }, [unica]);
  useEffect(() => () => llevarEnMano(null), []);

  // ---- Hacer ----
  const mover = useCallback((movs: MovimientoFicha[]) => {
    // Dentro del lienzo; lo que así ya no se mueve (empujado contra el borde), fuera
    const dentro = movs.map((m) => {
      const v = porId.get(m.fichaId);
      return v ? { ...m, ...meter(m.x, m.y, v) } : m;
    }).filter((m) => { const v = porId.get(m.fichaId); return !v || m.x !== v.ficha.x || m.y !== v.ficha.y || m.altura !== undefined; });
    // El motivo si no se ha podido (null: hecho; 'nada' si no había nada que mover)
    if (!dentro.length) return 'nada';
    // Lo que ha invocado un jugador se lo pide a la ventana del Máster (domain/invocaciones.ts)
    const deOtro = (m: MovimientoFicha) => { const v = porId.get(m.fichaId); return !esDm && !!v && !personajes.includes(v.ficha.actorId); };
    const suyas = dentro.filter((m) => !deOtro(m));
    let motivo = suyas.length ? hacerMesa({ tipo: 'mover-fichas', movs: suyas.slice(0, FICHAS_DE_GOLPE) }) : null;
    for (const m of dentro.filter(deOtro)) motivo = hacerMesa({ tipo: 'mover-invocada', personajeId: personajes[0], actorId: porId.get(m.fichaId)!.ficha.actorId, x: m.x, y: m.y }) ?? motivo;
    return motivo;
  }, [hacerMesa, porId, meter, esDm, personajes]);
  const editar = useCallback((ids: string[], cambios: CambiosFichas) => {
    if (ids.length) hacerMesa({ tipo: 'editar-fichas', fichaIds: ids, cambios });
  }, [hacerMesa]);
  /**
   * Esconder o enseñar a los jugadores. Una criatura puede venir escondida de antes de ponerla en el mapa (las que se
   * meten «escondidas»): eso cuenta como escondida y, al enseñarla, se enseña también ella, no solo su ficha.
   */
  const instanciaOculta = useCallback((v: FichaVista) => !!estado.instancias?.some((i) => i.id === v.ficha.actorId && i.oculta), [estado.instancias]);
  const estaEscondida = useCallback((v: FichaVista) => !!v.ficha.oculta || instanciaOculta(v), [instanciaOculta]);
  const alternarEscondidas = useCallback((vs: FichaVista[]) => {
    const todas = vs.length > 0 && vs.every(estaEscondida);
    editar(vs.map((v) => v.ficha.id), { oculta: !todas });
    if (todas) vs.filter(instanciaOculta).forEach((v) => editarInstancia(v.ficha.actorId, { oculta: false }));
  }, [editar, editarInstancia, estaEscondida, instanciaOculta]);
  /** M-4: mete en el combate a los actores de esas fichas (a la espera de su iniciativa) y avisa de los que ya estaban. */
  const alCombate = useCallback((ids: string[]) => {
    const { nuevos, yaEstan, caidas } = actoresParaCombate(estado, ids);
    const nombrePorActor = new Map<string, string>();
    for (const fichaId of ids) {
      const vista = porId.get(fichaId);
      if (vista && !nombrePorActor.has(vista.ficha.actorId)) nombrePorActor.set(vista.ficha.actorId, vista.nombre);
    }
    const nombres = (xs: string[]) => xs.map((id) => nombrePorActor.get(id) ?? '').filter(Boolean).join(', ');
    if (nuevos.length) {
      const error = hacerMesa({ tipo: 'al-combate', actorIds: nuevos });
      if (error) { avisar(error, true); return; }
      // Con todos aún elegidos, la siguiente flecha o el daño del menú irían a toda la mesa
      if (ids.length > 1) setSel(new Set());
    }
    if (yaEstan.length) avisar(`${nombres(yaEstan)} ya ${yaEstan.length === 1 ? 'estaba' : 'estaban'} en el combate`);
    else if (caidas.length && !nuevos.length) avisar(`${nombres(caidas)}: a 0 PV no ${caidas.length === 1 ? 'entra' : 'entran'} en el combate`, true);
    else if (nuevos.length) avisar(`Al combate: ${nombres(nuevos)}. Tirad la iniciativa en la cinta de arriba.`);
  }, [estado, porId, hacerMesa, avisar]);
  /** Quita las fichas del mapa; dice si se han quitado. */
  const quitar = useCallback((ids: string[]) => {
    if (!ids.length) return false;
    // D-2: la criatura que se queda sin ficha sale también del combate; se dice, y Ctrl+Z lo devuelve todo
    const salen = salenDelCombate(estado, ids).map((id) => actorDe(estado, id)?.nombre).filter(Boolean);
    const error = hacerMesa({ tipo: 'quitar-fichas', fichaIds: ids });
    if (!error) setSel(new Set());
    if (!error && salen.length) avisar(`Fuera del combate: ${salen.join(', ')} (Ctrl+Z para deshacerlo)`);
    return !error;
  }, [estado, hacerMesa, avisar]);
  /** Copias de las criaturas elegidas, donde se suelten (o cada una a su derecha). */
  const duplicar = useCallback((lista: { v: FichaVista; x: number; y: number }[]) => {
    const copias = lista.filter(({ v }) => !v.esPersonaje).map(({ v, x, y }) => ({ fichaId: v.ficha.id, copiaId: nuevoId('ficha'), ...meter(x, y, v) }));
    if (copias.length) hacerMesa({ tipo: 'duplicar-fichas', copias });
  }, [hacerMesa, meter]);
  const flechas = (dx: number, dy: number) => {
    // Una sola ficha: como al arrastrarla, con su ruta (en combate gasta movimiento y avisa del ataque de oportunidad)
    const v = elegidas.length === 1 && elegidas[0].movible ? elegidas[0] : null;
    if (v) { irA(v, [], { x: v.ficha.x + dx, y: v.ficha.y + dy }); return; }
    mover(elegidas.filter((v) => v.movible).map((v) => ({ fichaId: v.ficha.id, x: v.ficha.x + dx, y: v.ficha.y + dy })));
  };
  const flechasVivas = useRef(flechas);
  flechasVivas.current = flechas;

  // ---- Arrastrar fichas ----
  /** Dónde cae una ficha arrastrada: en su casilla (media casilla si es diminuta). */
  const caeEn = (v: FichaVista, dx: number, dy: number) => {
    const paso = v.ancho < 1 || v.alto < 1 ? 0.5 : 1;
    return { x: Math.round((v.ficha.x + dx) / paso) * paso, y: Math.round((v.ficha.y + dy) / paso) * paso };
  };
  const bajar = (v: FichaVista) => (e: PE<HTMLDivElement>) => {
    // El botón de en medio (o Espacio) sobre una ficha mueve el mapa, como fuera de ella
    if (control.current?.arrastrar(e.nativeEvent, herramienta === 'mano' && !peticion)) return;
    if (e.button !== 0 || !control.current) return;
    e.stopPropagation();
    // Eligiendo a quién atacar (M-6): el clic en una ficha la elige, no la mueve
    if (peticion) {
      const no = responderPeticion(v.ficha.actorId);
      if (no) avisar(no, true);
      return;
    }
    setMenu(null);
    setAltura(null);
    const id = v.ficha.id;
    if (e.shiftKey) {
      // La primera vez, edita esa ficha; editando ya, Mayús + clic añade o quita fichas de la elección
      if (!editando) setSel(new Set([id]));
      else setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
      setEditando(true);
      return;
    }
    setEditando(false);
    const ids = sel.has(id) ? [...sel] : [id];
    if (!sel.has(id)) setSel(new Set([id]));
    if (esDm && ids.length === 1) llevarEnMano({ actorId: v.ficha.actorId, turno });
    const copiar = esDm && e.altKey;
    const validas = ids.filter((x) => { const w = porId.get(x); return w && (copiar ? !w.esPersonaje : w.movible); });
    if (!validas.length) {
      // Por qué no se mueve (bloqueada, el movimiento parado, la de otro): solo al intentarlo con la suya o siendo Máster
      const motivo = motivoMover(estado, v.ficha, { esDm, personajes });
      if (motivo && !copiar && (esDm || personajes.includes(v.ficha.actorId))) avisar(motivo);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    // Toda la capa: las fichas a medias en la niebla van dentro de su velo, no al lado de las demás
    const capaEl = e.currentTarget.closest<HTMLElement>('.mesa-tv-capa') ?? e.currentTarget.parentElement;
    const els = copiar || !capaEl ? [] : validas
      .map((x) => capaEl.querySelector<HTMLElement>(`[data-ficha="${CSS.escape(x)}"]`))
      .filter((el): el is HTMLElement => !!el);
    arrastreVivo.current = { dx: 0, dy: 0, els };
    setArrastre({ ids: validas, desde: aCasilla(control.current.aMundo(e.clientX, e.clientY)), dx: 0, dy: 0, copiar, puntero: e.pointerId });
    // Una sola ficha: con su ruta, su coste y lo que ven los demás
    if (!copiar && validas.length === 1) {
      const w = porId.get(validas[0])!;
      setRuta({ fichaId: w.ficha.id, intermedios: [], destino: { x: w.ficha.x, y: w.ficha.y } });
    }
  };
  /** Mientras arrastro una ficha: clic derecho o P dejan un punto intermedio, Retroceso lo quita, Esc lo deja todo. */
  const hayRuta = !!ruta;
  useEffect(() => {
    if (!hayRuta) return;
    const intermedio = () => setRuta((r) => {
      if (!r) return r;
      const ult = r.intermedios[r.intermedios.length - 1];
      const v = porId.get(r.fichaId);
      if ((ult && ult.x === r.destino.x && ult.y === r.destino.y) || (v && v.ficha.x === r.destino.x && v.ficha.y === r.destino.y)) return r;
      const n = { ...r, intermedios: [...r.intermedios, r.destino].slice(0, 30) };
      avisarArrastre(n);
      return n;
    });
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); acabarArrastre(); return; }
      if (e.key.toLowerCase() === 'p' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); intermedio(); return; }
      if (e.key === 'Backspace') {
        e.preventDefault();
        setRuta((r) => { if (!r || !r.intermedios.length) return r; const n = { ...r, intermedios: r.intermedios.slice(0, -1) }; avisarArrastre(n); return n; });
      }
    };
    const menuCtx = (e: MouseEvent) => {
      // Con el dedo quieto sobre la ficha (sin haberla movido) no es un punto intermedio: es pedir su menú (mantenerDedo.ts)
      const v = arrastreVivo.current;
      if ((e as PointerEvent).pointerType === 'touch' && v && Math.hypot(v.dx, v.dy) < UMBRAL) { acabarArrastre(); return; }
      e.preventDefault();
      e.stopPropagation();
      intermedio();
    };
    window.addEventListener('keydown', tecla, true);
    window.addEventListener('contextmenu', menuCtx, true);
    return () => { window.removeEventListener('keydown', tecla, true); window.removeEventListener('contextmenu', menuCtx, true); };
  // acabarArrastre cambia en cada pintado y solo lee referencias
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hayRuta, porId, avisarArrastre]);
  const moverPuntero = (e: PE<HTMLDivElement>) => {
    const vivo = arrastreVivo.current;
    if (!arrastre || !vivo || e.pointerId !== arrastre.puntero || !control.current) return;
    const p = aCasilla(control.current.aMundo(e.clientX, e.clientY));
    const dx = p.x - arrastre.desde.x, dy = p.y - arrastre.desde.y;
    vivo.dx = dx;
    vivo.dy = dy;
    if (!arrastre.copiar) {
      for (const el of vivo.els) el.style.translate = `${dx * px}px ${dy * px}px`;
      // La ruta solo cambia (y se repinta, y se avisa a los demás) cuando cambia la casilla de destino
      const r = rutaViva.current, v = r && porId.get(r.fichaId);
      if (r && v) {
        const c = caeEn(v, dx, dy);
        if (c.x !== r.destino.x || c.y !== r.destino.y) {
          const n = { ...r, destino: c };
          rutaViva.current = n;
          setRuta(n);
          avisarArrastre(n);
        }
      }
      return;
    }
    // Con Alt, el fantasma de las copias va de casilla en casilla: solo se repinta cuando cambia de casilla
    const cambia = arrastre.ids.some((id) => {
      const v = porId.get(id);
      if (!v) return false;
      const a = caeEn(v, arrastre.dx, arrastre.dy), b = caeEn(v, dx, dy);
      return a.x !== b.x || a.y !== b.y;
    });
    if (cambia) setArrastre({ ...arrastre, dx, dy });
  };
  /** Acaba el arrastre: las fichas vuelven a su sitio de React. Devuelve cuánto se arrastró (null: no había). */
  const acabarArrastre = () => {
    const vivo = arrastreVivo.current;
    arrastreVivo.current = null;
    for (const el of vivo?.els ?? []) el.style.translate = '';
    setArrastre(null);
    if (rutaViva.current) { rutaViva.current = null; setRuta(null); avisarArrastre(null); }
    return vivo;
  };
  // Si la ficha que se arrastra desaparece a medias (el Máster cambia de escena, la esconde o la quita), el arrastre se
  // acaba: si no, P, Retroceso y el clic derecho seguían cogidos y la ruta se seguía mandando a los demás cada segundo
  useEffect(() => {
    const ids = arrastre?.ids ?? (ruta ? [ruta.fichaId] : []);
    if (ids.length && !ids.every((id) => porId.has(id))) acabarArrastre();
  // acabarArrastre cambia en cada pintado y solo lee referencias
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [porId, arrastre, ruta]);
  /** Al soltar una ficha por su ruta: en combate, lo movido se gasta de su movimiento y los ataques de oportunidad van al registro. */
  const apuntarRuta = (v: FichaVista, r: Ruta) => {
    const id = v.ficha.actorId;
    if (!enCombate(estado, id) || !r.pasos.length) return;
    moverseActor(id, (economiaDe(estado, id).pies ?? 0) + r.pies);
    for (const a of avisosOportunidad(estado, v.ficha.id, r, { retirado: retirado(estado, id), esDm, modo: modoDe(estado, id) })) {
      escribir({ tipo: 'mensaje', texto: textoOportunidad(v.nombre, a.nombre), oportunidad: { atacante: a.actorId, objetivo: id }, ...(a.oculta ? { para: QUIEN_DM } : {}) });
    }
  };
  /** Lleva una ficha a una casilla por sus puntos intermedios: muros, movimiento gastado y ataques de oportunidad. */
  const irA = (v: FichaVista, intermedios: PuntoCasilla[], destino: PuntoCasilla) => {
    const r = rutaDe(v, intermedios, destino);
    if (!esDm && pasoContraMuro(escenaPorId(estado, escenaId), { x: v.ficha.x, y: v.ficha.y }, r.pasos, v) >= 0) { avisar('Hay un muro en medio'); return; }
    // Contra el borde del lienzo la ficha se queda dentro: entonces no se cuenta la ruta (no es la que ha hecho)
    const dentro = meter(destino.x, destino.y, v);
    const hecho = mover([{ fichaId: v.ficha.id, ...destino, ruta: r.pasos.slice(0, -1).slice(0, 400).map((p) => ({ x: p.x, y: p.y })) }]) === null;
    if (hecho && dentro.x === destino.x && dentro.y === destino.y) apuntarRuta(v, r);
  };
  const subir = (e: PE<HTMLDivElement>) => {
    if (!arrastre || e.pointerId !== arrastre.puntero) return;
    const a = arrastre;
    const conRuta = rutaViva.current;
    const vivo = acabarArrastre();
    const dx = vivo?.dx ?? a.dx, dy = vivo?.dy ?? a.dy;
    if (Math.hypot(dx, dy) < UMBRAL) return;
    // Una ficha con su ruta: va adonde cae, por sus puntos intermedios
    const w = conRuta && porId.get(conRuta.fichaId);
    if (conRuta && w) {
      const destino = caeEn(w, dx, dy);
      if (destino.x === w.ficha.x && destino.y === w.ficha.y) return;
      irA(w, conRuta.intermedios, destino);
      return;
    }
    const lista = a.ids.map((id) => porId.get(id)).filter((v): v is FichaVista => !!v).map((v) => ({ v, ...caeEn(v, dx, dy) }));
    if (a.copiar) duplicar(lista);
    else mover(lista.filter(({ v, x, y }) => x !== v.ficha.x || y !== v.ficha.y).map(({ v, x, y }) => ({ fichaId: v.ficha.id, x, y })));
  };

  // ---- Objetivos (M-6) ----
  // T sobre una ficha la marca como objetivo (o la quita); con Mayús, la añade a las que ya hay; T fuera de las fichas
  // quita todas. Mientras se elige a quién atacar, Esc o el clic derecho lo dejan.
  const peticion = usePeticionObjetivo();
  const sobre = useRef<string | null>(null);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 't') return;
      // Mantenida marcaba y desmarcaba sin parar; con una ventana o un cajón encima, no es para el mapa
      if (callarAtajo(e)) return;
      e.preventDefault();
      if (sobre.current) alternarObjetivo(sobre.current, e.shiftKey);
      else if (!e.shiftKey) marcarObjetivo(null);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
  useEffect(() => {
    if (!peticion) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancelarPeticion(); } };
    const menuCtx = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); cancelarPeticion(); };
    document.body.classList.add('mf-apuntando');
    window.addEventListener('keydown', tecla, true);
    window.addEventListener('contextmenu', menuCtx, true);
    return () => {
      document.body.classList.remove('mf-apuntando');
      window.removeEventListener('keydown', tecla, true);
      window.removeEventListener('contextmenu', menuCtx, true);
    };
  }, [peticion]);
  // Otra escena: lo que se estaba eligiendo ya no vale
  useEffect(() => { cancelarPeticion(); }, [escenaId]);

  // ---- La caja de selección (la dibuja el lienzo) ----
  const caja = useCallback((r: { x: number; y: number; ancho: number; alto: number } | null, mas: boolean) => {
    setMenu(null);
    setAltura(null);
    if (!r) { if (!mas) setSel(new Set()); return; }
    const a = aCasilla(r), b = aCasilla({ x: r.x + r.ancho, y: r.y + r.alto });
    // Un jugador solo elige la suya
    const ids = fichasEnCaja(vistas, { x: a.x, y: a.y, ancho: b.x - a.x, alto: b.y - a.y }).filter((id) => esDm || porId.get(id)?.movible);
    setSel((s) => new Set(mas ? [...s, ...ids] : ids));
    // Con Mayús la caja elige para editar; sin ella, solo elige (para moverlas juntas)
    setEditando(mas);
  }, [aCasilla, vistas, esDm, porId]);

  // ---- Atajos ----
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.defaultPrevented || escribiendo(e.target) || enHoja(e.target)) return;
      if (e.key === 'Escape') {
        if (elegidas.length) { setSel(new Set()); setMenu(null); setAltura(null); e.preventDefault(); }
        return;
      }
      const paso = e.shiftKey ? 5 : 1;
      const dir: Record<string, [number, number]> = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] };
      // Con un cajón o una ventana encima (las Criaturas, la cuadrícula…) las teclas son suyas: Supr borraba las fichas
      // elegidas sin verlas. Mantenida, solo las flechas repiten (mover casilla a casilla)
      if (tapado() || (e.repeat && !dir[e.key])) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a' && vistas.length) {
        e.preventDefault();
        setSel(new Set(vistas.filter((v) => esDm || v.movible).map((v) => v.ficha.id)));
        return;
      }
      if (!elegidas.length) return;
      if (dir[e.key]) { e.preventDefault(); flechasVivas.current(...dir[e.key]); return; }
      if (!esDm) return;
      if (e.key === 'Delete') {
        e.preventDefault();
        // Varias de golpe: que se vea qué ha pasado y cómo volver atrás
        if (quitar(elegidas.map((v) => v.ficha.id)) && elegidas.length > 1) avisar(`${elegidas.length} fichas quitadas del mapa. Ctrl + Z las devuelve`);
        return;
      }
      if (e.key.toLowerCase() === 'c' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); alCombate(elegidas.map((v) => v.ficha.id)); return; }
      if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        alternarEscondidas(elegidas);
      }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [elegidas, vistas, esDm, quitar, alternarEscondidas, alCombate, avisar]);

  // ---- La regla y el pincel de terreno difícil ----
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      // Esc apaga la regla o el pincel aunque otro atajo (soltar lo elegido) lo haya usado ya
      if (e.key === 'Escape' && herramienta) { setHerramienta(null); setMedida(null); setPintando(null); return; }
      // Mantenida, encendía y apagaba la herramienta sin parar. Con un cajón abierto sí valen (el mapa sigue a la vista);
      // con una ventana encima, no
      if (callarAtajo(e, { cajones: false })) return;
      if (e.key.toLowerCase() === 'm' && !arrastreVivo.current) { e.preventDefault(); setHerramienta((h) => (h === 'regla' ? null : 'regla')); return; }
      if (e.key.toLowerCase() === 'v' && !arrastreVivo.current) { e.preventDefault(); setHerramienta((h) => (h === 'mano' ? null : 'mano')); return; }
      if (e.key.toLowerCase() === 'n' && esDm && escenaId && !arrastreVivo.current) { e.preventDefault(); setHerramienta((h) => (h === 'niebla' ? null : 'niebla')); return; }
      if (e.key.toLowerCase() === 'w' && esDm && escenaId && !arrastreVivo.current) { e.preventDefault(); setHerramienta((h) => (h === 'muros' ? null : 'muros')); return; }
      if (e.key.toLowerCase() === 'g' && esDm && escenaId && !arrastreVivo.current) { e.preventDefault(); setHerramienta((h) => (h === 'figuras' ? null : 'figuras')); return; }
      if (e.key.toLowerCase() === 'p' && medidaViva.current) { e.preventDefault(); tramoRegla(); }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
    // Con esDm y escenaId: si no, N, W y G se quedaban con los de cuando se encendió la herramienta (tras crear la
    // primera escena, N no hacía nada). tramoRegla cambia en cada pintado y solo lee referencias
  }, [herramienta, esDm, escenaId]); // eslint-disable-line react-hooks/exhaustive-deps
  /**
   * Mientras mido: clic derecho (o P) deja un punto intermedio y Retroceso lo quita, como al arrastrar una ficha.
   * El clic derecho se escucha en `contextmenu` de la ventana: con el izquierdo pulsado, el navegador no manda otro
   * `pointerdown` por el derecho (botones a la vez), así que la capa de captura nunca se enteraba.
   */
  const midiendo = !!medida;
  useEffect(() => {
    if (!midiendo) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Backspace') return;
      e.preventDefault();
      const m = medidaViva.current;
      if (!m || m.puntos.length <= 2) return;
      const puntos = [...m.puntos.slice(0, -2), m.puntos[m.puntos.length - 1]];
      setMedida({ ...m, puntos });
      avisarRegla(puntos);
    };
    const menuCtx = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); tramoRegla(); };
    window.addEventListener('keydown', tecla, true);
    window.addEventListener('contextmenu', menuCtx, true);
    return () => { window.removeEventListener('keydown', tecla, true); window.removeEventListener('contextmenu', menuCtx, true); };
  // tramoRegla y avisarRegla cambian en cada pintado y solo leen referencias
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [midiendo]);
  const casillaEn = (e: { clientX: number; clientY: number }): PuntoCasilla | null => {
    if (!control.current) return null;
    const c = aCasilla(control.current.aMundo(e.clientX, e.clientY));
    return { x: Math.floor(c.x), y: Math.floor(c.y) };
  };
  const piesRegla = (puntos: PuntoCasilla[]) => rutaPor(puntos, { regla }).pies;
  /** El área que se mide entre dos puntos (Medir con forma), con lo que dice su cartel. */
  const areaMedida = (forma: FormaMedida, puntos: PuntoCasilla[]) =>
    (puntos.length === 2 ? plantillaMedida(forma, puntos[0], puntos[1], piesRegla(puntos)) : null);
  const miArea = useMemo(() => (medida?.forma ? areaMedida(medida.forma, medida.puntos) : null),
    [medida, regla]); // eslint-disable-line react-hooks/exhaustive-deps
  // Las fichas que quedan dentro de mi área se iluminan, como al lanzar un conjuro (con la regla de plantillas de la mesa)
  const reglaPlantillas = reglasMesaDe(estado).plantillas;
  // (el cono y el haz salen de la ficha donde empiezan: esa no cuenta, como quien lanza Manos ardientes)
  const dentroMiArea = useMemo(() => {
    if (!miArea || !medida?.forma) return [];
    const a = medida.puntos[0];
    const deQuien = saleDelBorde(medida.forma)
      ? vistas.find((v) => a.x + 0.5 >= v.ficha.x && a.x + 0.5 <= v.ficha.x + v.ancho && a.y + 0.5 >= v.ficha.y && a.y + 0.5 <= v.ficha.y + v.alto)?.ficha.actorId
      : undefined;
    return actoresEnPlantilla(estado, escenaId, miArea.plantilla, reglaPlantillas, (f) => casillasDe(estado, f), deQuien);
  }, [miArea, medida, vistas, estado, escenaId, reglaPlantillas]);
  /** Fija el tramo que estoy midiendo y empieza otro desde su punta (sin repetir un punto donde ya hay uno). */
  const tramoRegla = () => {
    const m = medidaViva.current;
    // Un área no tiene puntos intermedios
    if (!m || m.forma) return;
    const ult = m.puntos[m.puntos.length - 1], prev = m.puntos[m.puntos.length - 2];
    if (prev && prev.x === ult.x && prev.y === ult.y) return;
    const n = { ...m, puntos: [...m.puntos, ult].slice(0, 30) };
    medidaViva.current = n;
    setMedida(n);
  };
  const avisarRegla = (puntos: PuntoCasilla[] | null) => {
    const forma = medidaViva.current?.forma;
    trazoActual.current = puntos ? { tipo: 'regla', quien: yoPresente, nombre: nombreYo, color: miColor, escena: escenaId ?? null, puntos, pies: piesRegla(puntos), ...(forma ? { forma } : {}) } : null;
    mandarTrazo(trazoActual.current);
  };
  // La niebla (M-5, NieblaMesa.tsx): solo el Máster; los puntos con decimales
  const niebla = useDibujoNiebla({
    escenaId, g, activa: herramienta === 'niebla',
    aCasilla: (e) => (control.current ? aCasilla(control.current.aMundo(e.clientX, e.clientY)) : null),
  });
  // Muros, puertas y luces (M-7, MurosMesa.tsx): solo el Máster
  const muros = useDibujoMuros({
    escena: escenaAbierta, g, activa: herramienta === 'muros', enMano: luzEnMano, onEnMano: setLuzEnMano,
    aCasilla: (e) => (control.current ? aCasilla(control.current.aMundo(e.clientX, e.clientY)) : null),
  });
  // Las figuras de color (FigurasMesa.tsx): el mismo dibujo, con su color
  const figuras = useDibujoFiguras({
    escenaId, g, activa: herramienta === 'figuras',
    aCasilla: (e) => (control.current ? aCasilla(control.current.aMundo(e.clientX, e.clientY)) : null),
  });
  const bajarHerramienta = (e: PE<HTMLDivElement>) => {
    // Con una herramienta encendida, el botón de en medio (o Espacio) sigue moviendo el mapa
    if (control.current?.arrastrar(e.nativeEvent)) return;
    if (herramienta === 'niebla') { niebla.bajar(e); return; }
    if (herramienta === 'muros') { muros.bajar(e); return; }
    if (herramienta === 'figuras') { figuras.bajar(e); return; }
    const c = casillaEn(e);
    if (!c) return;
    e.stopPropagation();
    if (herramienta === 'regla') {
      // El clic derecho a media medida lo recoge `contextmenu` (más arriba)
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const n = { puntos: [c, c], puntero: e.pointerId, ...(formaMedida !== 'linea' ? { forma: formaMedida } : {}) };
      medidaViva.current = n;
      setMedida(n);
      return;
    }
    if ((herramienta === 'dificil' || herramienta === 'sombra') && e.button === 0) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setPintando({ zonas: pintarDificil(herramienta === 'sombra' ? sombra : dificil, [c], e.shiftKey), borrar: e.shiftKey, puntero: e.pointerId });
    }
  };
  const moverHerramienta = (e: PE<HTMLDivElement>) => {
    if (herramienta === 'niebla') { niebla.mover(e); return; }
    if (herramienta === 'muros') { muros.mover(e); return; }
    if (herramienta === 'figuras') { figuras.mover(e); return; }
    const c = casillaEn(e);
    if (!c) return;
    if (medida && e.pointerId === medida.puntero) {
      const ult = medida.puntos[medida.puntos.length - 1];
      if (ult.x === c.x && ult.y === c.y) return;
      const puntos = [...medida.puntos.slice(0, -1), c];
      medidaViva.current = { ...medida, puntos };
      setMedida(medidaViva.current);
      avisarRegla(puntos);
    } else if (pintando && e.pointerId === pintando.puntero) {
      const z = pintarDificil(pintando.zonas, [c], pintando.borrar);
      if (JSON.stringify(z) !== JSON.stringify(pintando.zonas)) setPintando({ ...pintando, zonas: z });
    }
  };
  const subirHerramienta = (e: PE<HTMLDivElement>) => {
    if (herramienta === 'niebla') { niebla.subir(e); return; }
    if (herramienta === 'muros') { muros.subir(e); return; }
    if (herramienta === 'figuras') { figuras.subir(e); return; }
    if (medida && e.pointerId === medida.puntero) { setMedida(null); avisarRegla(null); return; }
    if (pintando && e.pointerId === pintando.puntero) {
      setPintando(null);
      if (escenaId && JSON.stringify(pintando.zonas) !== JSON.stringify(herramienta === 'sombra' ? sombra : dificil)) {
        const zonas = pintando.zonas.length ? pintando.zonas : null;
        hacerMesa({ tipo: 'editar-escena', escenaId, cambios: herramienta === 'sombra' ? { sombra: zonas } : { dificil: zonas } });
      }
    }
  };

  /**
   * Clic derecho con una herramienta: primero, lo suyo (dejar una esquina del muro, los ajustes de una luz, dejar el
   * polígono de la niebla a medias); si no hay nada a medias, la suelta. Con el dedo no: mantener pulsado no es salir.
   */
  const derechoHerramienta = (e: ME<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if ((e.nativeEvent as PointerEvent).pointerType === 'touch' || pintando || medida) return;
    if (herramienta === 'muros' && muros.derecho(e)) return;
    if (herramienta === 'niebla' && niebla.dejar()) return;
    if (herramienta === 'figuras' && figuras.dejar()) return;
    setHerramienta(null);
  };

  // ---- Las tiendas que llevan las criaturas (cosasMapa.ts) ----
  const conTiendas = herramientasDe(estado).tiendas;
  const tiendasCri = useMemo(() => (conTiendas ? tiendasEnCriaturas(estado, { esDm }) : new Map<string, Tienda>()), [conTiendas, estado.tiendas, esDm]); // eslint-disable-line react-hooks/exhaustive-deps
  /** La que vende con esa ficha. Caída no atiende a nadie: solo la sigue viendo el Máster. */
  const tiendaDe = (v: FichaVista) => (v.caido && !esDm ? undefined : tiendasCri.get(v.ficha.actorId));
  const criaturaEn = useCallback((x: number, y: number) => vistas.find((v) => !v.esPersonaje && x + 0.5 >= v.ficha.x && x + 0.5 <= v.ficha.x + v.ancho && y + 0.5 >= v.ficha.y && y + 0.5 <= v.ficha.y + v.alto)?.ficha.actorId, [vistas]);

  // ---- Soltar en el mapa ----
  /** `libre`: viene del botón «Al mapa» (no de soltarlo en una casilla): va a la casilla libre más cercana al centro, para no
   *  tapar una ficha ni otro cofre (auditoría 2026-12-31). */
  const soltarEn = useCallback((d: SoltarFicha, mundo: Punto, libre?: boolean) => {
    if (!esDm || !escenaId || 'imagen' in d) return;
    const c = aCasilla(mundo);
    if ('criatura' in d) {
      tecleado.current = '';
      setPendiente({ criaturaId: d.criatura, x: c.x, y: c.y, cuantas: 1, escondidas: false, alCombate: true });
      return;
    }
    if ('cofre' in d || 'tienda' in d || 'objeto' in d || 'monedas' in d) {
      const una = { ancho: 1, alto: 1 };
      let casilla = { x: Math.floor(c.x), y: Math.floor(c.y) };
      if (libre) {
        const cosas = cosasDeEscena(estado, escenaId, { esDm: true }, null);
        const ocupadas = [
          ...fichasVivas(estado, escenaId).map((f) => ({ x: f.x, y: f.y, ...casillasDe(estado, f) })),
          ...[...cosas.cofres.map((x) => x.mapa!), ...cosas.tiendas.map((x) => x.mapa!), ...cosas.montones.map((m) => m.sitio)].filter(Boolean).map((s) => ({ x: s.x, y: s.y, ...una })),
        ];
        casilla = colocarCerca(ocupadas, casilla.x, casilla.y, una);
      }
      const sitio = { escenaId, ...meter(casilla.x, casilla.y, una) };
      // Un vendedor soltado sobre una criatura: la lleva ella
      const cri = 'tienda' in d ? criaturaEn(sitio.x, sitio.y) : undefined;
      if ('tienda' in d && cri) {
        const m = hacerMesa({ tipo: 'poner-cosa', cosa: 'tienda', cosaId: d.tienda, sitio: null, instanciaId: cri });
        if (m) avisar(m, true);
      } else if ('monedas' in d) {
        const o = objetoMonedas(nuevoId('o'), d.monedas);
        hacerMesa({ tipo: 'dejar-en-suelo', sitio, objetos: [d.escondido ? { ...o, acceso: 'ninguno' } : o] });
      } else if ('objeto' in d) {
        const f = (estado.biblioteca ?? []).find((y) => y.id === d.objeto);
        if (!f) return;
        const o = objetoDeFicha(f, nuevoId('o'), d.cantidad);
        hacerMesa({ tipo: 'dejar-en-suelo', sitio, objetos: [d.escondido ? { ...o, acceso: 'ninguno' } : o] });
      } else hacerMesa({ tipo: 'poner-cosa', cosa: 'cofre' in d ? 'cofre' : 'tienda', cosaId: 'cofre' in d ? d.cofre : d.tienda, sitio });
      return;
    }
    const tam = casillasDe(estado, { actorId: d.personaje });
    const { x, y } = meter(Math.round(c.x - tam.ancho / 2), Math.round(c.y - tam.alto / 2), tam);
    const ya = fichaDeActor(estado, escenaId, d.personaje);
    if (ya) mover([{ fichaId: ya.id, x, y }]);
    else hacerMesa({ tipo: 'poner-fichas', escenaId, fichas: [{ fichaId: nuevoId('ficha'), actorId: d.personaje, x, y }] });
  }, [esDm, escenaId, aCasilla, estado, mover, hacerMesa, meter, criaturaEn, avisar]);

  const hayCombate = !!estado.encuentro && (estado.encuentro.activo || estado.encuentro.orden.length > 0 || !!estado.encuentro.esperando?.length);
  // Cuando ya están en la campaña: en el mismo instante de ponerlas, el combate aún no las conoce
  const [refuerzos, setRefuerzos] = useState<string[] | null>(null);
  useEffect(() => {
    if (!refuerzos || !refuerzos.every((id) => estado.instancias?.some((i) => i.id === id))) return;
    setRefuerzos(null);
    const error = hacerMesa({ tipo: 'al-combate', actorIds: refuerzos });
    avisar(error ?? `Al combate: tira ${refuerzos.length === 1 ? 'su iniciativa' : 'sus iniciativas'} en la cinta de arriba`, !!error);
  }, [refuerzos, estado.instancias, hacerMesa, avisar]);
  /** Saca un encuentro preparado (encuentrosPreparados.ts): cada una en su sitio, o la formación en el centro de la vista. */
  const sacarEncuentro = (x: EscenaEncuentro, alCombateYa: boolean): boolean => {
    if (!esDm || !escenaId || !control.current) return false;
    const r = sacarPreparado(estado, x.encuentro, { escenaId, centro: aCasilla(control.current.centro()), idBase: idBaseDe(x.id, nuevoId('i')), ahora: Date.now(), meter });
    if (!r.ok) { avisar(r.motivo, true); return false; }
    const m = hacerMesa({ tipo: 'poner-fichas', escenaId, instancias: r.instancias, fichas: r.fichas });
    if (m) { avisar(m, true); return false; }
    if (r.faltan) avisar(`${r.faltan === 1 ? 'Una criatura ya no está' : `${r.faltan} criaturas ya no están`} en el bestiario: no ${r.faltan === 1 ? 'ha' : 'han'} salido`, true);
    if (alCombateYa) setRefuerzos(r.instancias.map((i) => i.id));
    else if (!r.faltan) avisar(`${x.nombre}: ${r.fichas.length} en el mapa`);
    return true;
  };
  /** Las criaturas elegidas, como encuentro nuevo. */
  const guardarEncuentro = () => {
    const criaturas = criaturasDelMapa(estado, escenaId, [...sel]);
    if (!criaturas.length) { avisar('Ninguna de esas criaturas se puede guardar', true); return; }
    const nombre = `Encuentro ${preparadosDe(estado).length + 1}`;
    const m = hacerMesa({ tipo: 'guardar-preparado', preparadoId: nuevoId('enc'), nombre, datos: { criaturas, escenaId } });
    avisar(m ?? `${nombre} guardado: está en Criaturas › Encuentros`, !!m);
  };
  const tecleado = useRef('');
  const ponerCriaturas = () => {
    const p = pendiente;
    if (!p || !escenaId) return;
    const prep = prepararInstancias(estado, p.criaturaId, p.cuantas, { idBase: nuevoId('inst'), ahora: Date.now(), oculta: p.escondidas, desconocida: true });
    if (!prep.ok) { avisar(prep.motivo, true); return; }
    const conNuevas = { ...estado, instancias: [...(estado.instancias ?? []), ...prep.instancias] };
    const ocupadas = vistas.map((v) => ({ x: v.ficha.x, y: v.ficha.y, ancho: v.ancho, alto: v.alto }));
    const fichas = prep.instancias.map((i) => {
      const tam = casillasDe(conNuevas, { actorId: i.id });
      // En su casilla: las de una casilla o más, en casillas enteras; las diminutas, en media
      const paso = tam.ancho < 1 || tam.alto < 1 ? 0.5 : 1;
      const encaja = (v: number) => Math.round(v / paso) * paso;
      const desde = meter(encaja(p.x - tam.ancho / 2), encaja(p.y - tam.alto / 2), tam);
      const cerca = colocarCerca(ocupadas, desde.x, desde.y, tam);
      const sitio = meter(cerca.x, cerca.y, tam);
      ocupadas.push({ ...sitio, ...tam });
      return { fichaId: nuevoId('ficha'), actorId: i.id, x: sitio.x, y: sitio.y };
    });
    if (hacerMesa({ tipo: 'poner-fichas', escenaId, instancias: prep.instancias, fichas })) return;
    setPendiente(null);
    // Los refuerzos, con la pelea ya montada: entran a la espera de su iniciativa
    if (hayCombate && p.alCombate) setRefuerzos(prep.instancias.map((i) => i.id));
  };

  const soltar = {
    acepta: (e: DragEvent) => esDm && !!escenaId && [...e.dataTransfer.types].includes(MIME_FICHA),
    /** true si era una ficha (y se ha puesto). */
    onDrop: (e: DragEvent): boolean => {
      let d: SoltarFicha | null = null;
      try { d = JSON.parse(e.dataTransfer.getData(MIME_FICHA)) as SoltarFicha; } catch { d = null; }
      if (!d || !control.current || !('personaje' in d || 'criatura' in d || 'cofre' in d || 'tienda' in d || 'objeto' in d)) return false;
      e.preventDefault();
      soltarEn(d, control.current.aMundo(e.clientX, e.clientY));
      return true;
    },
  };

  // ---- Pintar ----
  const mundo = (x: number, y: number) => ({ left: ox + x * px, top: oy + y * px });
  const nombreCriatura = pendiente ? (estado.bestiario ?? []).find((c) => c.id === pendiente.criaturaId)?.nombre ?? 'Criatura' : '';
  const bajoSel = elegidas.length ? { x: Math.min(...elegidas.map((v) => v.ficha.x)), y: Math.max(...elegidas.map((v) => v.ficha.y + v.alto)) } : null;
  const todasOcultas = elegidas.length > 0 && elegidas.every(estaEscondida);
  const todasBloqueadas = elegidas.length > 0 && elegidas.every((v) => v.ficha.bloqueada);
  const hayCriaturas = elegidas.some((v) => !v.esPersonaje);
  // El nombre escondido (encuentro.ts): las criaturas elegidas que se pueden esconder o revelar
  const conNombre = elegidas.filter((v) => !v.esPersonaje && (v.nombreReal || camposNombreOculto(estado, v.ficha.actorId, true)));
  const todasDesconocidas = conNombre.length > 0 && conNombre.every((v) => v.nombreReal);
  const alternarNombre = () => {
    // Una tras otra sobre el estado que va quedando: así cada desconocida se lleva su propio número
    let x = estado;
    for (const v of conNombre) {
      const campos = camposNombreOculto(x, v.ficha.actorId, !todasDesconocidas);
      if (!campos) continue;
      x = conCambiosInstancia(x, v.ficha.actorId, campos);
      editarInstancia(v.ficha.actorId, campos);
    }
  };
  // ---- Las asas (Roll20): esquinas y lados estiran; la de arriba a la derecha gira ----
  const centroDe = (v: FichaVista) => ({ x: v.ficha.x + v.ancho / 2, y: v.ficha.y + v.alto / 2 });
  const angulo = (v: FichaVista, m: Punto) => { const c = centroDe(v); return (Math.atan2(m.y - c.y, m.x - c.x) * 180) / Math.PI; };
  const empezarAsa = (v: FichaVista, asa: Asa) => (e: PE<HTMLElement>) => {
    if (e.button !== 0 || !control.current) return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setMenu(null);
    setAltura(null);
    const m = aCasilla(control.current.aMundo(e.clientX, e.clientY));
    asaViva.current = { v, asa, puntero: e.pointerId, angulo0: angulo(v, m) };
    setForma({ fichaId: v.ficha.id, x: v.ficha.x, y: v.ficha.y, ancho: v.ancho, alto: v.alto, giro: v.ficha.giro ?? 0 });
  };
  const moverAsa = (e: PE<HTMLElement>) => {
    const a = asaViva.current;
    if (!a || e.pointerId !== a.puntero || !control.current) return;
    const m = aCasilla(control.current.aMundo(e.clientX, e.clientY));
    const f = a.v.ficha;
    if (a.asa === 'giro') {
      const libre = (f.giro ?? 0) + angulo(a.v, m) - a.angulo0;
      // Libre; con Mayús, de 45 en 45
      const giro = e.shiftKey ? Math.round(libre / 45) * 45 : Math.round(libre);
      setForma((x) => x && { ...x, giro });
      return;
    }
    // Las de los lados estiran su lado; las esquinas, los dos. La esquina contraria no se mueve. En medias casillas
    let izq = f.x, arr = f.y, der = f.x + a.v.ancho, abj = f.y + a.v.alto;
    const mx = aMedia(m.x), my = aMedia(m.y);
    if (a.asa.includes('e')) der = Math.min(izq + TAM_MAX, Math.max(izq + 0.5, mx));
    if (a.asa.includes('w')) izq = Math.max(der - TAM_MAX, Math.min(der - 0.5, mx));
    if (a.asa.includes('s')) abj = Math.min(arr + TAM_MAX, Math.max(arr + 0.5, my));
    if (a.asa.includes('n')) arr = Math.max(abj - TAM_MAX, Math.min(abj - 0.5, my));
    setForma((x) => x && { ...x, x: izq, y: arr, ancho: der - izq, alto: abj - arr });
  };
  const soltarAsa = (e: PE<HTMLElement>) => {
    const a = asaViva.current;
    if (!a || e.pointerId !== a.puntero) return;
    asaViva.current = null;
    const fo = forma;
    setForma(null);
    if (!fo) return;
    const f = a.v.ficha;
    const cambios: CambiosFichas = {};
    if (fo.ancho !== a.v.ancho || fo.alto !== a.v.alto) cambios.tam = { ancho: fo.ancho, alto: fo.alto };
    if (fo.x !== f.x) cambios.x = fo.x;
    if (fo.y !== f.y) cambios.y = fo.y;
    if ((giroNormal(fo.giro) ?? 0) !== (f.giro ?? 0)) cambios.giro = fo.giro;
    if (Object.keys(cambios).length) editar([f.id], cambios);
  };
  const abrirAltura = () => {
    const v = elegidas[0];
    if (!v) return;
    setMenu(null);
    setAltura({ x: v.ficha.x + v.ancho, y: v.ficha.y, valor: v.ficha.altura ?? 0 });
  };
  const ponerAltura = (valor: number | null) => {
    if (esDm) editar(elegidas.map((v) => v.ficha.id), { altura: valor });
    else mover(elegidas.filter((v) => v.movible).map((v) => ({ fichaId: v.ficha.id, x: v.ficha.x, y: v.ficha.y, altura: valor })));
    setAltura(null);
  };
  /** Se cae: rueda el daño y, al pararse los dados, la ficha está en el suelo (caida.ts). */
  const caer = async (f: Ficha, opcion: IdCaida) => {
    setAltura(null);
    const r = prepararCaida(estado, f, opcion);
    if (!r.ok) { avisar(r.motivo, true); return; }
    if (r.plan.tirada) { lanzarDados(r.plan.tirada); await esperarTirada(r.plan.tirada.id); }
    const pj = estado.personajes.find((p) => p.id === f.actorId), i = estado.instancias?.find((x) => x.id === f.actorId);
    const entrada = crearEntrada({ autor: pj ? primerNombre(pj.nombre) : 'DM', quien: pj ? pj.id : QUIEN_DM, tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta, ...(i?.oculta ? { para: QUIEN_DM } : {}) } as Parameters<typeof crearEntrada>[0]);
    const m = hacerMesa({ tipo: 'mover-fichas', movs: [{ fichaId: f.id, x: f.x, y: f.y, altura: null }], caida: { plan: r.plan, entrada } });
    avisar(m ?? `${r.plan.tarjeta.objetivos[0].nombre}: ${r.plan.tarjeta.objetivos[0].cambios.join(' · ').toLowerCase()}`, !!m);
  };
  const abrir = (v: FichaVista) => {
    if (v.esPersonaje) onVerFicha(v.ficha.actorId);
    else if (esDm) onBloque(v.ficha.actorId);
    else { const t = tiendaDe(v); if (t) abrirTiendaMesa(t.id); }
  };
  // Las derrotadas que aún llevan lo suyo (el botín apuntado en su ficha del bestiario)
  const conBotin = !esDm ? [] : elegidas.filter((v) => {
    if (v.esPersonaje || !v.caido) return false;
    const i = estado.instancias?.find((y) => y.id === v.ficha.actorId);
    return !!i && !i.botinSuelto && !!(estado.bestiario ?? []).find((c) => c.id === i.criaturaId)?.botin.length;
  });
  const soltarBotin = (lista: FichaVista[]) => {
    const dejado: string[] = [];
    for (const v of lista) {
      const sitio = sitioDeActor(estado, escenaId, v.ficha.actorId);
      const objetos = botinDeInstancia(estado, v.ficha.actorId, nuevoId('botin'));
      if (!sitio || !objetos.length) { avisar(`${v.nombre} no llevaba nada`); continue; }
      if (!hacerMesa({ tipo: 'dejar-en-suelo', sitio, objetos, instanciaId: v.ficha.actorId })) dejado.push(...objetos.map((o) => `${o.cantidad > 1 ? `${o.cantidad} × ` : ''}${o.nombre}`));
    }
    if (dejado.length) avisar(`En el suelo: ${dejado.join(', ')}`);
  };
  const aLaDerecha = () => elegidas.map((v) => ({ v, x: v.ficha.x + v.ancho, y: v.ficha.y }));

  // Lo de mover y medir que se pinta
  const etiquetaRuta = (() => {
    if (!miRuta || !miRuta.r.pasos.length) return null;
    const { v, r, resto } = miRuta;
    const c = centroEn(g, r.pasos[r.pasos.length - 1], v);
    const lastre = lastreDe(estado, v.ficha.actorId);
    const extra = r.pasos.filter((p) => p.dificil).reduce((s, p) => s + p.pies / costePie(true, lastre), 0);
    const pasa = resto ? r.pies - resto.queda : 0;
    return (
      <Etiqueta x={c.x} y={c.y - (v.alto * px) / 2} tono={pasa > 0 || miRuta.muro ? 'rojo' : undefined}>
        {r.pies}{resto ? <small> de {resto.queda} pies{pasa > 0 ? ` · te pasas ${pasa}` : ''}</small> : <small> pies</small>}
        {extra > 0 && <small> · {extra} de terreno difícil</small>}
        {lastre.arrastra && <small> · arrastrándose, {lastre.carga ? 'más caro' : 'cuesta el doble'}</small>}
        {lastre.carga && <small> · lleva a {agarrados(estado, v.ficha.actorId).map((id) => actorDe(estado, id)?.nombre).join(' y ')}{lastre.arrastra ? '' : ', cuesta el doble'}</small>}
        {miRuta.muro && <small> · hay un muro en medio</small>}
      </Etiqueta>
    );
  })();
  const trazos = (
    <>
      <AreasFijas g={g} />
      <EstallidosArea g={g} />
      <HacesConjuro g={g} />
      <RotulosSalvacion registro={estado.registro} />
      <ResolverAtaques />
      <DibujoArea g={g} />
      {miRuta && (
        <>
          <FichaMapa v={miRuta.v} pos={mundo(miRuta.v.ficha.x, miRuta.v.ficha.y)} px={px} esDm={esDm} sel={false} turno={false} fantasma />
          <DibujoRuta g={g} ruta={miRuta.r} tam={miRuta.v} alcanzable={miRuta.alcanzable} intermedios={ruta?.intermedios}
            avisos={miRuta.avisos}
            alcances={miRuta.avisos.map((a) => { const w = porId.get(a.fichaId); return w ? { x: w.ficha.x, y: w.ficha.y, ancho: w.ancho, alto: w.alto, pies: a.alcance } : null; })
              .filter((x): x is NonNullable<typeof x> => !!x)} />
          {etiquetaRuta}
          {miRuta.avisos.map((a) => {
            const p = miRuta.r.pasos[a.paso];
            if (!p) return null;
            const c = centroEn(g, p, miRuta.v);
            return <Etiqueta key={a.fichaId} x={c.x} y={c.y + (miRuta.v.alto * px) / 2} tono="ao" abajo>⚔ Ataque de oportunidad: {a.nombre}{a.oculta ? ' (escondido)' : ''}</Etiqueta>;
          })}
        </>
      )}
      {Object.values(ajenos).map((x) => {
        if (x.tipo === 'regla') {
          const ult = x.puntos[x.puntos.length - 1];
          if (!ult) return null;
          // Una regla que entra en la niebla no se ve (ni sus pies dicen hasta dónde llega)
          if (!esDm && x.puntos.some((p) => tapadoEn(nieblaEsc, p.x + 0.5, p.y + 0.5))) return null;
          const suya = esFormaMedida(x.forma) ? areaMedida(x.forma, x.puntos) : null;
          if (suya && x.forma) {
            return (
              <span key={x.quien}>
                <DibujoFormaMedida g={g} plantilla={suya.plantilla} color={colorValido(x.color)} />
                <Etiqueta x={ox + (ult.x + 0.5) * px} y={oy + ult.y * px} tono="azul">{rotuloMedida(x.forma, suya.pies)} <small>{x.nombre}</small></Etiqueta>
              </span>
            );
          }
          return (
            <span key={x.quien}>
              <DibujoRegla g={g} puntos={x.puntos} color={colorValido(x.color)} />
              <Etiqueta x={ox + (ult.x + 0.5) * px} y={oy + ult.y * px} tono="azul">{x.pies} pies <small>{x.nombre}</small></Etiqueta>
            </span>
          );
        }
        if (x.tipo !== 'arrastre') return null;
        const v = porId.get(x.fichaId);
        if (!v || ruta?.fichaId === v.ficha.id) return null;
        const entera = rutaDe(v, x.puntos, x.destino);
        // La ruta de otro se corta donde entra en la niebla, y su fantasma solo sale si cae a la vista
        const corte = esDm ? -1 : entera.pasos.findIndex((p) => !asomaDeLaNiebla(nieblaEsc, p.x, p.y, v));
        const r = corte < 0 ? entera : { ...entera, pasos: entera.pasos.slice(0, corte) };
        const destinoVisto = esDm || asomaDeLaNiebla(nieblaEsc, x.destino.x, x.destino.y, v);
        return (
          <span key={x.quien}>
            {r.pasos.length > 0 && <DibujoRuta g={g} ruta={r} tam={v} color={colorValido(x.color)} />}
            {destinoVisto && <FichaMapa v={v} pos={mundo(x.destino.x, x.destino.y)} px={px} esDm={esDm} sel={false} turno={false} fantasma />}
          </span>
        );
      })}
      {medida && (() => {
        const ult = medida.puntos[medida.puntos.length - 1];
        if (medida.forma && miArea) {
          return (
            <>
              <DibujoFormaMedida g={g} plantilla={miArea.plantilla} color={miColor} dentro={dentroMiArea} />
              <Etiqueta x={ox + (ult.x + 0.5) * px} y={oy + ult.y * px} tono="azul">{rotuloMedida(medida.forma, miArea.pies)}</Etiqueta>
            </>
          );
        }
        return (
          <>
            <DibujoRegla g={g} puntos={medida.puntos} color={miColor} />
            <Etiqueta x={ox + (ult.x + 0.5) * px} y={oy + ult.y * px} tono="azul">{piesRegla(medida.puntos)} pies</Etiqueta>
          </>
        );
      })()}
    </>
  );

  const capa: ReactNode = (
    <>
      {(!arrastre || miRuta) && !forma && (!herramienta || herramienta === 'mano') && (
        <AlcanceMovimiento escenaId={escenaId} esDm={esDm} vistas={vistas} g={g} lim={lim} campo={campo} arrastrada={miRuta?.resto ? miRuta.v : undefined} />
      )}
      <DibujoDificil g={g} zonas={(herramienta === 'dificil' && pintando?.zonas) || dificil} niebla={nieblaEsc} opaca={!esDm} />
      {(escenaAbierta?.sol || herramienta === 'sombra') && <DibujoDificil sombra g={g} zonas={(herramienta === 'sombra' && pintando?.zonas) || sombra} niebla={nieblaEsc} opaca={!esDm} />}
      {niebla.vista}
      {muros.vista}
      {figuras.vista}
      <PuertasMesa escena={escenaAbierta} g={g} esDm={esDm} campo={campo} />
      <CosasMesa escena={escenaAbierta} g={g} esDm={esDm} campo={campo} quieto={!!herramienta && herramienta !== 'mano'} control={control} enCriatura={criaturaEn} />
      {muros.luz && !luzEnMano && (
        <PanelLuz luz={muros.luz} pos={mundo(muros.luz.x + 1, muros.luz.y - 0.5)} onCambiar={muros.cambiarLuz} onQuitar={muros.quitarLuz} onCerrar={muros.cerrarLuz} />
      )}
      {herramienta && herramienta !== 'mano' && (
        <div className={`mt-captura ${herramienta} ${herramienta === 'muros' ? muros.cursor : ''}`} style={{ ...mundo(lim.x0, lim.y0), width: (lim.x1 - lim.x0) * px, height: (lim.y1 - lim.y0) * px }}
          onPointerDown={bajarHerramienta} onPointerMove={moverHerramienta} onPointerUp={subirHerramienta}
          onPointerCancel={() => { setMedida(null); setPintando(null); avisarRegla(null); niebla.cancelar(); muros.cancelar(); figuras.cancelar(); }}
          onContextMenu={derechoHerramienta} />
      )}
      {(() => {
        const fichas = (lista: FichaVista[]) => lista.map((v0) => {
        // Mientras se estira o gira con las asas, se ve ya con su forma nueva
        const fo = forma?.fichaId === v0.ficha.id ? forma : null;
        const v = fo ? { ...v0, ancho: fo.ancho, alto: fo.alto, ficha: { ...v0.ficha, x: fo.x, y: fo.y, giro: fo.giro } } : v0;
        const f = v.ficha;
        // La que se arrastra no cambia de sitio aquí: la desplaza moverPuntero (arrastreVivo) hasta soltarla
        const mueve = !!arrastre && !arrastre.copiar && arrastre.ids.includes(f.id);
        return (
          <FichaMapa key={f.id} v={v} pos={mundo(f.x, f.y)} px={px} esDm={esDm} sel={sel.has(f.id)} turno={turno === f.actorId}
            arrastrando={mueve} tienda={tiendaDe(v)}
            onPointerEnter={(e) => { sobre.current = f.actorId; if (e.pointerType === 'mouse' && !e.buttons) senalar(f.actorId, 'mapa'); }}
            onPointerLeave={() => { if (sobre.current === f.actorId) sobre.current = null; dejarDeSenalar(f.actorId); }}
            onPointerDown={bajar(v)} onPointerMove={moverPuntero} onPointerUp={subir} onPointerCancel={acabarArrastre}
            onDoubleClick={() => abrir(v)}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!esDm && !v.movible) return;
              if (!sel.has(f.id)) setSel(new Set([f.id]));
              setAltura(null);
              setMenu(control.current ? aCasilla(control.current.aMundo(e.clientX, e.clientY)) : { x: f.x, y: f.y });
            }} />
        );
        });
        if (!velos.length) return fichas(vistas);
        // Mi personaje se ve entero; las demás, solo lo que dejan ver la niebla y la oscuridad
        const mias = vistas.filter((v) => personajes.includes(v.ficha.actorId));
        const otras = vistas.filter((v) => !personajes.includes(v.ficha.actorId));
        const tapadas = velos.reduceRight<ReactNode>((dentro, v) => (
          <div className="mf-velo" style={v.estilo}>
            <div className="mf-velo-dentro" style={{ left: v.margen, top: v.margen }}>{dentro}</div>
          </div>
        ), fichas(otras));
        return (
          <>
            {tapadas}
            {fichas(mias)}
          </>
        );
      })()}
      {/* Alt + arrastrar: el fantasma de las copias donde van a caer */}
      {arrastre?.copiar && arrastre.ids.map((id) => {
        const v = porId.get(id);
        if (!v) return null;
        const c = caeEn(v, arrastre.dx, arrastre.dy);
        return <FichaMapa key={`copia-${id}`} v={v} pos={mundo(c.x, c.y)} px={px} esDm={esDm} sel={false} turno={false} fantasma />;
      })}
      {trazos}
      <LuzSenalado />
      <VistaEmpuje escenaId={escenaId} g={g} />
      {!arrastre && !menu && !altura && !forma && (!herramienta || herramienta === 'mano') && <DistanciaSenalado escenaId={escenaId} esDm={esDm} vistas={vistas} g={g} />}
      {editando && bajoSel && !arrastre && !menu && !altura && !forma && (esDm || elegidas.some((v) => v.movible)) && (
        <div ref={refBarrita} className="mf-flotante mf-barrita" style={mundo(bajoSel.x, bajoSel.y)} role="toolbar" aria-label="Fichas elegidas"
          onPointerDown={(e) => e.stopPropagation()}>
          <span className="mf-cuenta">{elegidas.length === 1 ? elegidas[0].nombreReal ?? elegidas[0].nombre : `${elegidas.length} elegidas`}</span>
          {esDm && <>
            <button type="button" title={todasOcultas ? 'Enseñar a los jugadores (H)' : 'Esconder a los jugadores (H)'}
              aria-label={todasOcultas ? 'Enseñar a los jugadores' : 'Esconder a los jugadores'} aria-pressed={todasOcultas}
              onClick={() => alternarEscondidas(elegidas)}><Ic24 d={todasOcultas ? D.ensenar : D.esconder} /></button>
            <button type="button" title={todasBloqueadas ? 'Desbloquear' : 'Bloquear'} aria-label={todasBloqueadas ? 'Desbloquear' : 'Bloquear'}
              aria-pressed={todasBloqueadas} onClick={() => editar([...sel], { bloqueada: !todasBloqueadas })}><Ic24 d={D.candado} /></button>
          </>}
          {esDm && (
            <button type="button" title="Al combate (C)" aria-label="Al combate" onClick={() => alCombate([...sel])}><Ic24 d={D.combate} /></button>
          )}
          <button type="button" title="Altura" aria-label="Altura" onClick={abrirAltura}><Ic24 d={D.altura} /></button>
          {esDm && hayCriaturas && (
            <button type="button" title="Duplicar (Alt + arrastrar)" aria-label="Duplicar" onClick={() => duplicar(aLaDerecha())}><Ic24 d={D.duplicar} /></button>
          )}
          {esDm && (
            <button type="button" className="mf-peligro" title="Quitar del mapa (Supr)" aria-label="Quitar del mapa" onClick={() => quitar([...sel])}>
              <Icono d={UI.papelera} size={18} />
            </button>
          )}
        </div>
      )}
      {menu && elegidas.length > 0 && (
        <MenuFicha pos={mundo(menu.x, menu.y)} esDm={esDm} elegidas={elegidas} todasOcultas={todasOcultas} todasBloqueadas={todasBloqueadas}
          onCerrar={() => setMenu(null)} onAbrir={() => { setMenu(null); abrir(elegidas[0]); }}
          onEsconder={() => { setMenu(null); alternarEscondidas(elegidas); }}
          onBloquear={() => { setMenu(null); editar([...sel], { bloqueada: !todasBloqueadas }); }}
          nombre={esDm && conNombre.length ? { ocultos: todasDesconocidas, onCambiar: () => { setMenu(null); alternarNombre(); } } : undefined}
          onAltura={abrirAltura}
          onSuTamano={elegidas.some((v) => v.ficha.tam) ? () => { setMenu(null); editar([...sel], { tam: null }); } : undefined}
          onEnderezar={elegidas.some((v) => v.ficha.giro) ? () => { setMenu(null); editar([...sel], { giro: null }); } : undefined}
          onDuplicar={() => { setMenu(null); duplicar(aLaDerecha()); }}
          onAlCombate={() => { setMenu(null); alCombate([...sel]); }}
          onEncuentro={hayCriaturas ? () => { setMenu(null); guardarEncuentro(); } : undefined}
          onBotin={conBotin.length ? () => { setMenu(null); soltarBotin(conBotin); } : undefined}
          tiendas={esDm && conTiendas && elegidas.length === 1 && !elegidas[0].esPersonaje && estado.tiendas?.length ? {
            lista: tiendasDeLista(estado.tiendas), suya: tiendasCri.get(elegidas[0].ficha.actorId),
            onElegir: (t, quita) => {
              setMenu(null);
              const id = elegidas[0].ficha.actorId, suya = tiendasCri.get(id);
              // Cambiar de tienda: la que llevaba se queda sin sitio en el mapa
              if (suya) hacerMesa({ tipo: 'poner-cosa', cosa: 'tienda', cosaId: suya.id, sitio: null });
              if (quita) return;
              const m = hacerMesa({ tipo: 'poner-cosa', cosa: 'tienda', cosaId: t.id, sitio: null, instanciaId: id });
              avisar(m ?? `${elegidas[0].nombre} lleva ${t.nombre}`, !!m);
            },
          } : undefined}
          onQuitar={() => { setMenu(null); quitar([...sel]); }} />
      )}
      {/* Las asas: el Máster, editando (Mayús + clic) una sola ficha sin bloquear */}
      {esDm && editando && elegidas.length === 1 && !arrastre && !menu && !elegidas[0].ficha.bloqueada && (() => {
        const v = elegidas[0];
        const fo = forma?.fichaId === v.ficha.id ? forma : null;
        const r = fo ?? { x: v.ficha.x, y: v.ficha.y, ancho: v.ancho, alto: v.alto };
        return (
          <div className="mf-asas" style={{ ...mundo(r.x, r.y), width: r.ancho * px, height: r.alto * px }} aria-hidden="true">
            {ASAS.map((asa) => (
              <i key={asa} className={`mf-asa ${asa}`} onPointerDown={empezarAsa(v, asa)} onPointerMove={moverAsa} onPointerUp={soltarAsa}
                onPointerCancel={() => { asaViva.current = null; setForma(null); }} />
            ))}
            <i className="mf-asa-giro" title="Girar (Mayús: de 45 en 45; doble clic: derecha)" onPointerDown={empezarAsa(v, 'giro')} onPointerMove={moverAsa}
              onPointerUp={soltarAsa} onPointerCancel={() => { asaViva.current = null; setForma(null); }}
              onDoubleClick={(e) => { e.stopPropagation(); if (v.ficha.giro) editar([v.ficha.id], { giro: null }); }}>
              <Ic24 d={D.girar} />
            </i>
            {fo && <b className="mf-asa-medida">{fo.giro !== (v.ficha.giro ?? 0) ? `${giroNormal(fo.giro) ?? 0}°` : `${textoPies(fo.ancho * PIES_CASILLA)} × ${textoPies(fo.alto * PIES_CASILLA)} pies`}</b>}
          </div>
        );
      })()}
      {altura && <ElegirAltura pos={mundo(altura.x, altura.y)} inicial={altura.valor} caidas={elegidas.length === 1 ? opcionesCaida(estado, elegidas[0].ficha) : []}
        onCaer={(id) => void caer(elegidas[0].ficha, id)} onCancelar={() => setAltura(null)} onPoner={ponerAltura} />}
      {pendiente && (
        <div ref={refPendiente} className="mf-flotante mf-pop" style={mundo(pendiente.x, pendiente.y)} role="dialog" aria-label={`${nombreCriatura} al mapa`}
          onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => { 
            if (e.key === 'Escape') { e.preventDefault(); setPendiente(null); return; }
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const suma = e.key === '+' || e.key === 'ArrowUp' ? 1 : e.key === '-' || e.key === 'ArrowDown' ? -1 : 0;
            if (!suma && !/^[0-9]$/.test(e.key)) return;
            e.preventDefault();
            e.stopPropagation();
            tecleado.current = suma ? '' : cuantasAlTeclear(tecleado.current, e.key);
            const n = suma ? pendiente.cuantas + suma : Number(tecleado.current) || 1;
            setPendiente({ ...pendiente, cuantas: Math.max(1, Math.min(CRIATURAS_MAX, n)) });
          }}>
          <h4>{nombreCriatura} al mapa</h4>
          <div className="mf-contador">
            <button type="button" aria-label="Una menos" disabled={pendiente.cuantas <= 1} onClick={() => setPendiente({ ...pendiente, cuantas: pendiente.cuantas - 1 })}>−</button>
            <b aria-live="polite">{pendiente.cuantas}</b>
            <button type="button" aria-label="Una más" disabled={pendiente.cuantas >= CRIATURAS_MAX} onClick={() => setPendiente({ ...pendiente, cuantas: pendiente.cuantas + 1 })}>+</button>
            <span>o teclea la cifra e Intro</span>
          </div>
          {hayCombate && (
            <label className="mf-check">
              <input type="checkbox" checked={pendiente.alCombate} onChange={(e) => setPendiente({ ...pendiente, alCombate: e.target.checked })} />
              Entran en el combate
            </label>
          )}
          <label className="mf-check">
            <input type="checkbox" checked={pendiente.escondidas} onChange={(e) => setPendiente({ ...pendiente, escondidas: e.target.checked })} />
            Entran escondidas (solo las ves tú)
          </label>
          <div className="mf-pies">
            <button type="button" className="btn sec peq" onClick={() => setPendiente(null)}>Cancelar</button>
            <button type="button" className="btn pri peq" autoFocus onClick={ponerCriaturas}>{pendiente.cuantas === 1 ? 'Ponerla' : 'Ponerlas'}</button>
          </div>
        </div>
      )}
    </>
  );

  const soltarElegidas = useCallback(() => { setSel(new Set()); setMenu(null); setAltura(null); }, []);
  return { capa, caja, velos, soltarElegidas, soltar, soltarEn, sacarEncuentro, vistas, elegidas, herramienta, setHerramienta, campo, exploradas };
}

/** Una ficha en el mapa. */
function FichaMapa({ v, pos, px, esDm, sel, turno, arrastrando, fantasma, tienda, ...eventos }: {
  /** La que vende con esta ficha (cosasMapa.ts): su botón la abre. */
  tienda?: Tienda;
  v: FichaVista; pos: { left: number; top: number }; px: number; esDm: boolean; sel: boolean; turno: boolean; arrastrando?: boolean; fantasma?: boolean;
  onPointerDown?: (e: PE<HTMLDivElement>) => void; onPointerMove?: (e: PE<HTMLDivElement>) => void; onPointerUp?: (e: PE<HTMLDivElement>) => void;
  onPointerCancel?: () => void; onDoubleClick?: () => void; onContextMenu?: (e: ME<HTMLDivElement>) => void;
  onPointerEnter?: (e: PE<HTMLDivElement>) => void; onPointerLeave?: () => void;
}) {
  const f = v.ficha;
  const { estado, rol } = useCofre();
  // M-6: la diana de mis objetivos (las puntas, del color de quien apunta) y, mientras se elige a quién atacar, a quién
  // llega el arma y a quién no
  const objetivos = useObjetivos();
  const peticion = usePeticionObjetivo();
  const diana = !fantasma && objetivos.includes(f.actorId);
  const colorDiana = colorValido(rol?.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId)?.color ?? COLOR_MASTER : COLOR_MASTER);
  const eligiendo = !fantasma && peticion && peticion.escenaId === f.escenaId && (peticion.atacanteId !== f.actorId || peticion.conmigo)
    ? (peticion.llega?.(f.actorId) === false ? 'no-llega' : 'apuntable') : '';
  const elegida = !!eligiendo && !!peticion?.varios?.elegidos.includes(f.actorId);
  const cuantos = elegida ? peticion?.varios?.cuantos?.(f.actorId) : undefined;
  const rotulo = eligiendo === 'apuntable' ? peticion?.rotulo?.(f.actorId) : undefined;
  const ancho = v.ancho * px, alto = v.alto * px;
  // Lo que ocupa el token: todo su hueco con imagen (como el aro del disco, que sobresale), algo menos sin ella. Ancho y
  // alto pueden ser distintos (el Máster cambia el tamaño): el token se pinta a LADO_TOKEN en el lado corto y se escala
  // entero, así la CA y la cifra nunca se deforman ni cambian de proporción; solo la imagen se estira.
  const lleno = v.token ? 1 : LLENO;
  const tw = ancho * lleno, th = alto * lleno, lado = Math.min(tw, th);
  const k = lado / LADO_TOKEN;
  const actor = fantasma ? undefined : actorDe(estado, f.actorId);
  // Sus defensas con los iconos de BG3: el Máster, todas (también las vulnerabilidades); los jugadores, la copia
  // pública que dejan las reglas de la mesa (fichaCriatura.ts, defensasVistas), nunca las vulnerabilidades
  const inst = actor && !v.esPersonaje ? (estado.instancias ?? []).find((x) => x.id === f.actorId) : undefined;
  const defensas = !inst ? null : esDm && actor
    ? { resistencias: actor.resistencias, inmunidades: actor.inmunidades, vulnerabilidades: actor.vulnerabilidades }
    : { resistencias: inst.defensasVistas?.resistencias, inmunidades: inst.defensasVistas?.inmunidades };
  const area = useAreaViva();
  const enArea = area && !fantasma ? (area.dentro.has(f.actorId) ? 'en-area' : 'fuera-area') : '';
  const clases = ['mf', sel ? 'sel' : '', v.escondida ? 'escondida' : '', v.movible ? 'movible' : '', arrastrando ? 'arrastrando' : '',
    fantasma ? 'fantasma' : '', f.altura ? 'vuela' : '', enArea, diana ? 'objetivo' : '', eligiendo, elegida ? 'elegida' : ''].filter(Boolean).join(' ');
  return (
    <div className={clases} data-ficha={f.id} data-actor={f.actorId}
      style={{ ...pos, width: ancho, height: alto, ...(area ? { '--ac': area.color } : {}), ...(diana ? { '--dc': colorDiana } : {}) } as CSSProperties}
      aria-label={`${v.nombreReal ?? v.nombre}${v.escondida ? ' (escondida)' : ''}${f.bloqueada && esDm ? ' (bloqueada)' : ''}${f.altura ? `, a ${f.altura} pies de altura` : ''}${diana ? ', tu objetivo' : ''}`}
      {...eventos}>
      {f.altura ? <i className="mf-sombra" aria-hidden="true" /> : null}
      {!fantasma && !v.token && <i className="mf-luz" aria-hidden="true" />}
      {diana && <i className="mf-diana" aria-hidden="true"><b /><b /><b /><b /></i>}
      <span className="mf-token" style={{ width: tw, height: th, '--k': k } as CSSProperties}>
        <span className="mf-escala" style={{ width: tw / k, height: th / k, scale: String(k) }}>
          <Token nombre={v.nombre} token={v.token} color={v.color} tam={LADO_TOKEN} ancho={tw / k} alto={th / k} llena giro={f.giro} pv={v.pv} max={v.max} temp={v.temp}
            modoVida={v.modoVida} ca={v.ca} sinEscudo bando={afiliacionDe(estado, f.actorId)} turno={turno} caido={v.caido} muerte={v.muerte} seleccionado={sel} actorId={fantasma ? undefined : f.actorId} />
        </span>
        {/* Todo lo que se pega al token (CA, insignias, luz, candado, altura, elegido) va aquí dentro: se mide en px de un
            token de LADO_TOKEN y se escala con él, así que guarda la proporción a cualquier zoom, casilla y tamaño.
            Y va por encima de las fichas vecinas, que antes tapaban el escudo. Pulsar una insignia no arrastra la ficha. */}
        <span className="mf-encima" style={{ width: tw / k, height: th / k, scale: String(k), '--t': `${LADO_TOKEN}px` } as CSSProperties}>
          {v.ca !== undefined && <EscudoCa ca={v.ca} />}
          {actor && (
            <span className="mf-ins" onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
              <FilaInsignias actor={actor} max={INSIGNIAS_VISIBLES} lado="arriba" sinTono />
            </span>
          )}
          {elegida && <i className={`mf-sello ${cuantos ? 'cuantos' : ''}`} aria-hidden="true">{cuantos ? `×${cuantos}` : <svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}</i>}
          {f.altura ? <b className="mf-alto">↑ {f.altura} pies</b> : null}
          {!fantasma && v.esPersonaje && <HuecoLuz pjId={f.actorId} sel={sel} esDm={esDm} />}
          {tienda && (
            <button type="button" className={`mf-tienda ${tienda.abierta ? '' : 'cerrada'}`} title={`${tienda.nombre}${tienda.abierta ? ': entrar' : ' · cerrada: la party no la ve'}`} aria-label={`Entrar en ${tienda.nombre}`}
              onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); abrirTiendaMesa(tienda.id); }}>
              <svg viewBox="0 0 512 512" aria-hidden="true"><path d={ICONO_BOLSA} /></svg>
            </button>
          )}
          {f.bloqueada && esDm && <span className="mf-candado" title="Bloqueada"><Ic24 d={D.candado} /></span>}
        </span>
        {!fantasma && <GolpesPv actorId={f.actorId} pv={v.pv} temp={v.temp} modoVida={v.modoVida} concentra={v.concentra} />}
      </span>
      {rotulo && <b className="mf-prob">{rotulo}</b>}
      {defensas && <span className="mf-def" aria-label="Defensas"><DefensasBg3 {...defensas} tam={20} /></span>}
      {!fantasma && <Placa nombre={v.nombreReal ?? v.nombre} escondido={!!v.nombreReal} />}
    </div>
  );
}

/**
 * La placa con el nombre. El número de las criaturas repetidas («Lobo 2») va aparte: si el nombre no cabe (mapa alejado),
 * se recorta el nombre y el número se sigue leyendo, que es lo que las distingue.
 */
function Placa({ nombre, escondido }: { nombre: string; escondido?: boolean }) {
  const m = /^(.*\S)\s+(\d{1,3})$/.exec(nombre);
  // `escondido`: el Máster ve el nombre de verdad, con el borde a trazos (los jugadores leen «Criatura desconocida»)
  return <span className={`mf-placa ${m ? 'con-n' : ''} ${escondido ? 'escondido' : ''}`}>{m ? <><span>{m[1]}</span> <b>{m[2]}</b></> : nombre}</span>;
}

/** Lo que se escribe en el campo de la vida: «7» o «-7», daño; «+7», curar. null: aún no es un número. */
export function leerVida(texto: string): number | null {
  const m = /^\s*([+\-−]?)\s*(\d{1,4})\s*$/.exec(texto);
  const n = m ? Number(m[2]) : 0;
  return m && n > 0 ? (m[1] === '+' ? n : -n) : null;
}

/**
 * La vida desde el menú de la ficha: el campo sale ya listo para escribir, así que el daño son un clic derecho, la
 * cifra e Intro. Con varias elegidas, va a todas de una vez (una sola línea en el registro y un solo Ctrl + Z).
 */
function VidaFichas({ elegidas, esDm, onHecho }: { elegidas: FichaVista[]; esDm: boolean; onHecho: () => void }) {
  const { estado, cambiarPvActor, aplicarTirada } = useCofre();
  const avisar = useAvisar();
  const [texto, setTexto] = useState('');
  const actores = [...new Set(elegidas.map((v) => v.ficha.actorId))].map((id) => actorDe(estado, id)).filter((a): a is NonNullable<typeof a> => !!a);
  if (!actores.length) return null;
  const n = leerVida(texto);
  const aplicar = (delta: number) => {
    let motivo: string | null = null;
    if (actores.length === 1) { const r = cambiarPvActor(actores[0].id, delta); if (!r.ok) motivo = r.motivo; }
    else motivo = aplicarTirada({ ...(delta > 0 ? { cura: true } : {}), objetivos: actores.map((a) => ({ id: a.id, cantidad: Math.abs(delta) })) }) ?? null;
    if (motivo) { avisar(motivo, true); return; }
    avisar(`${actores.length === 1 ? actores[0].nombre : `${actores.length} fichas`}: ${delta < 0 ? `${-delta} de daño` : `cura ${delta}`}`);
    onHecho();
  };
  const uno = actores.length === 1 ? actores[0] : null;
  return (
    <form className="mf-vida" onSubmit={(e) => { e.preventDefault(); if (n) aplicar(n); }}>
      <span className="mf-vida-t">{uno ? <>Vida <b>{Math.max(0, uno.pvActual)}</b> / {uno.pvMax}{uno.pvTemporales ? ` (+${uno.pvTemporales})` : ''}</> : `Vida de ${actores.length} fichas`}</span>
      <input type="text" inputMode="numeric" autoComplete="off" value={texto} placeholder="Cuánto" aria-label={`Puntos de golpe${esDm ? '' : ' de tu personaje'}: 7 hace daño, +7 cura`}
        title="Intro: daño. Con un + delante, cura" autoFocus onChange={(e) => setTexto(e.target.value)} />
      <button type="submit" className="dano" disabled={!n}>Daño</button>
      <button type="button" className="dano" disabled={!n || Math.abs(n) < 2} title="La mitad, hacia abajo: quien ha superado la salvación o tiene resistencia" onClick={() => n && aplicar(-Math.floor(Math.abs(n) / 2))}>Mitad</button>
      <button type="button" className="cura" disabled={!n} onClick={() => n && aplicar(Math.abs(n))}>Curar</button>
    </form>
  );
}

/** Las condiciones de lo elegido, con un clic cada una: encendida si la tienen todas. El menú sigue abierto. */
function CondicionesFichas({ elegidas }: { elegidas: FichaVista[] }) {
  const { estado, condicionesActor } = useCofre();
  const actores = [...new Set(elegidas.map((v) => v.ficha.actorId))].map((id) => actorDe(estado, id)).filter((a): a is NonNullable<typeof a> => !!a);
  const tiene = (a: (typeof actores)[number], id: IdCondicion) => a.condiciones.some((x) => condicionDe(x) === id);
  return (
    <div className="mf-conds" role="group" aria-label="Condiciones">
      {DEF_CONDICIONES.map((d) => {
        const todas = actores.every((a) => tiene(a, d.id));
        return (
          <button key={d.id} type="button" className={todas ? 'on' : ''} aria-pressed={todas} title={todas ? `Quitar ${d.nombre}` : d.nombre} aria-label={d.nombre}
            onClick={() => {
              for (const a of actores) {
                const suyas = a.condiciones.filter((x) => condicionDe(x) === d.id);
                if (todas) condicionesActor(a.id, { quitar: suyas });
                else if (!suyas.length) condicionesActor(a.id, { anadir: [d.id] });
              }
            }}>
            <IconoCondicion id={d.id} tam={28} />
          </button>
        );
      })}
    </div>
  );
}

function MenuFicha({ pos, esDm, elegidas, todasOcultas, todasBloqueadas, nombre, onCerrar, onAbrir, onEsconder, onBloquear, onAltura, onSuTamano, onEnderezar, onDuplicar, onAlCombate, onEncuentro, onBotin, tiendas, onQuitar }: {
  pos: { left: number; top: number }; esDm: boolean; elegidas: FichaVista[]; todasOcultas: boolean; todasBloqueadas: boolean;
  onCerrar: () => void; onAbrir: () => void; onEsconder: () => void; onBloquear: () => void; onAltura: () => void; onSuTamano?: () => void; onEnderezar?: () => void; onDuplicar: () => void; onAlCombate: () => void; onEncuentro?: () => void; onBotin?: () => void; onQuitar: () => void;
  /** Esconder o revelar el nombre de las criaturas elegidas (`ocultos`: todas lo tienen ya escondido). */
  nombre?: { ocultos: boolean; onCambiar: () => void };
  /** Las que puede llevar esa criatura y la que lleva. */
  tiendas?: { lista: Tienda[]; suya?: Tienda; onElegir: (t: Tienda, quitar: boolean) => void };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [conds, setConds] = useState(false);
  const [verTiendas, setVerTiendas] = useState(false);
  const cerrar = useRef(onCerrar);
  cerrar.current = onCerrar;
  useEffect(() => {
    // El campo de la vida, listo para escribir (es lo que más se hace); si no lo hay, la primera opción
    ref.current?.querySelector<HTMLElement>('.mf-vida input, button:not(:disabled)')?.focus();
    const fuera = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) cerrar.current(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); cerrar.current(); } };
    window.addEventListener('pointerdown', fuera);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', esc); };
  }, []);
  useDentroDelMapa(ref);
  const una = elegidas.length === 1 ? elegidas[0] : null;
  const abrir = una ? (una.esPersonaje ? 'Abrir su hoja' : esDm ? 'Abrir su bloque' : null) : null;
  return (
    <div ref={ref} className="mf-flotante mf-menu" style={pos} role="menu" aria-label={una ? una.nombre : `${elegidas.length} fichas`} onPointerDown={(e) => e.stopPropagation()}>
      <VidaFichas elegidas={elegidas} esDm={esDm} onHecho={onCerrar} />
      <button type="button" role="menuitem" aria-expanded={conds} onClick={() => setConds((v) => !v)}>Condiciones<small>{conds ? 'cerrar' : 'poner o quitar'}</small></button>
      {conds && <CondicionesFichas elegidas={elegidas} />}
      <hr />
      {abrir && <button type="button" role="menuitem" className="mf-pri" onClick={onAbrir}>{abrir}<small>doble clic</small></button>}
      {abrir && <hr />}
      {esDm && <button type="button" role="menuitem" onClick={onEsconder}>{todasOcultas ? 'Enseñar a los jugadores' : 'Esconder a los jugadores'}<small>H</small></button>}
      {nombre && <button type="button" role="menuitem" onClick={nombre.onCambiar}>{nombre.ocultos ? 'Revelar su nombre' : 'Esconder su nombre'}<small>{nombre.ocultos ? 'a los jugadores' : '«Criatura desconocida»'}</small></button>}
      {esDm && <button type="button" role="menuitem" onClick={onBloquear}>{todasBloqueadas ? 'Desbloquear' : 'Bloquear'}</button>}
      <button type="button" role="menuitem" onClick={onAltura}>Altura…<small>pies</small></button>
      {esDm && onSuTamano && <button type="button" role="menuitem" onClick={onSuTamano}>Volver a su tamaño</button>}
      {esDm && onEnderezar && <button type="button" role="menuitem" onClick={onEnderezar}>Quitar el giro</button>}
      {esDm && elegidas.some((v) => !v.esPersonaje) && <button type="button" role="menuitem" onClick={onDuplicar}>Duplicar<small>Alt + arrastrar</small></button>}
      {esDm && <button type="button" role="menuitem" onClick={onAlCombate}>Al combate<small>C</small></button>}
      {esDm && onEncuentro && <button type="button" role="menuitem" onClick={onEncuentro}>Guardar como encuentro</button>}
      {esDm && onBotin && <button type="button" role="menuitem" onClick={onBotin}>Dejar su botín en el suelo</button>}
      {tiendas && <button type="button" role="menuitem" aria-expanded={verTiendas} onClick={() => setVerTiendas((v) => !v)}>Su tienda<small>{tiendas.suya?.nombre ?? 'ninguna'}</small></button>}
      {tiendas && verTiendas && (
        <div className="mf-tiendas">
          {tiendas.lista.map((t) => (
            <button key={t.id} type="button" role="menuitemcheckbox" aria-checked={t.id === tiendas.suya?.id} className={t.id === tiendas.suya?.id ? 'on' : ''} onClick={() => tiendas.onElegir(t, t.id === tiendas.suya?.id)}>
              {t.nombre}{t.id === tiendas.suya?.id && <small>quitar</small>}
            </button>
          ))}
        </div>
      )}
      {esDm && <hr />}
      {esDm && <button type="button" role="menuitem" className="mf-peligro" onClick={onQuitar}>Quitar del mapa<small>Supr</small></button>}
    </div>
  );
}

function ElegirAltura({ pos, inicial, caidas, onCaer, onCancelar, onPoner }: {
  pos: { left: number; top: number }; inicial: number; caidas: OpcionCaida[]; onCaer: (id: IdCaida) => void; onCancelar: () => void; onPoner: (v: number | null) => void;
}) {
  const [valor, setValor] = useState(inicial);
  const ref = useRef<HTMLDivElement>(null);
  useDentroDelMapa(ref);
  const cambiar = (d: number) => setValor((v) => Math.max(0, Math.min(10000, v + d)));
  return (
    <div ref={ref} className="mf-flotante mf-pop mf-alt" style={pos} role="dialog" aria-label="Altura" onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onCancelar(); } }}>
      <h4>Altura</h4>
      <div className="mf-contador">
        <button type="button" aria-label="5 pies menos" disabled={valor <= 0} onClick={() => cambiar(-5)}>−</button>
        <input type="number" min={0} max={10000} step={5} value={valor} aria-label="Pies de altura" autoFocus
          onChange={(e) => setValor(Math.max(0, Math.min(10000, Number(e.target.value) || 0)))}
          onKeyDown={(e) => { if (e.key === 'Enter') onPoner(valor > 0 ? valor : null); }} />
        <button type="button" aria-label="5 pies más" onClick={() => cambiar(5)}>+</button>
        <span>pies</span>
      </div>
      <div className="mf-pies">
        <button type="button" className="btn sec peq" onClick={() => onPoner(null)}>Al suelo</button>
        <button type="button" className="btn pri peq" onClick={() => onPoner(valor > 0 ? valor : null)}>Hecho</button>
      </div>
      {caidas.length > 0 && (
        <div className="mf-caidas" role="group" aria-label={`Caerse desde ${inicial} pies`}>
          {caidas.map((o) => (
            <button key={o.id} type="button" className="btn sec peq" disabled={!!o.motivo} title={o.motivo} onClick={() => onCaer(o.id)}>
              <span>{o.nombre}{o.reaccion && <IconoAccion tipo="reaccion" tam={16} />}</span><small>{o.motivo ?? o.texto}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Para arrastrar al mapa un personaje o una criatura (columna del grupo, pestaña de criaturas). */
export function propsArrastrar(d: SoltarFicha) {
  return {
    draggable: true,
    onDragStart: (e: DragEvent) => {
      e.dataTransfer.setData(MIME_FICHA, JSON.stringify(d));
      e.dataTransfer.effectAllowed = 'copyMove';
    },
  };
}
