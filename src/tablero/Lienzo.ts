// El lienzo del tablero (B1) con PixiJS 8 (decisión A.6 §1). Solo lo importa ui/mesa/TableroLienzo.tsx, y de forma
// diferida: PixiJS no entra en el paquete principal, se baja al abrir el tablero.
//
// React pone el marco y los paneles; esto pinta el mundo: el mapa en mosaicos de 2048 px, la cuadrícula y las capas
// fijas por tipo (capas.ts). La cámara (camara.ts) se mueve arrastrando el fondo (o con el botón de en medio), con la
// rueda (zoom en el cursor) y, en tableta, con un dedo (mover) y dos (pinza).
//
// El lienzo vive dentro del lienzo de la app, que está escalado con CSS (ui/lienzo.ts): su tamaño va en píxeles de
// diseño y su resolución es `escala × devicePixelRatio`, así cada píxel de la textura cae en uno de la pantalla.
// PixiJS ya pasa las coordenadas del ratón a píxeles de diseño (divide por el tamaño en pantalla del canvas).

import { Application, BlurFilter, ColorMatrixFilter, Container, Graphics, ImageSource, RenderTexture, Sprite, Texture, type FederatedPointerEvent } from 'pixi.js';
import { hayNiebla, type FormaNiebla, type Niebla } from '../domain/niebla';
import { COLOR_LUZ_DEFECTO, type Campo, type Nivel } from '../domain/vision';
import { recortarCono, recortarRadio, veloExplorado } from '../domain/visionMesa';
import type { FiguraMesa } from '../domain/figuras';
import type { FormaPieza } from '../domain/piezas';
import { aMundo, centrarEn, desplazar, encuadrar, limitarZoom, zoomEn, zoomRueda, type Camara, type Punto, type Rect } from './camara';
import { CAPAS, visibilidadCapa, type IdCapa } from './capas';
import { mosaicos } from './mosaicos';
import { espacioEsDelMapa } from './teclas';
import { encajeDe, lineasCuadricula, type VistaEscena } from './vista';

export interface OpcionesLienzo {
  resolucion: number;
  esDm: boolean;
  cuadricula: boolean;
}

/** Lo que el lienzo cuenta hacia fuera (M-1e). Los puntos, en píxeles del mapa. */
export interface OyentesLienzo {
  /** Alt + clic, o mantener el dedo quieto: un ping. `centrar`: con Mayús (el Máster lleva ahí a todos). */
  ping?: (p: Punto, centrar: boolean) => void;
  /** La cámara ha cambiado: el centro de la vista y el zoom. */
  camara?: (c: { x: number; y: number; zoom: number }) => void;
  /**
   * Con él, arrastrar con el botón izquierdo del ratón sobre el mapa dibuja una caja de selección (M-1d) y el mapa se
   * mueve con el botón de en medio, con la barra espaciadora pulsada o con el dedo. `r` en píxeles del mapa; null: un
   * clic sin arrastrar (soltar la selección). `mas`: con Mayús (añadir a la selección).
   */
  caja?: (r: Rect | null, mas: boolean) => void;
}

/** Una referencia ya marcada al alinear: su rectángulo (en píxeles del mapa) y las casillas que abarca. */
export interface MarcaAlinear extends Rect { nx: number; ny: number }

/** Mantener el dedo quieto este tiempo hace un ping (en tableta no hay Alt). */
const PING_TACTIL_MS = 600;
const PING_MS = 1600;
/** Lo que tarda en fundirse la imagen de un momento de la escena con la del siguiente. */
const FUNDIDO_MS = 700;
const colorNum = (c: string) => Number.parseInt(c.slice(1), 16) || 0xe0ba62;

/** El color de la cuadrícula: oscura sobre un mapa, de latón sobre el tablero vacío. */
const REJILLA_MAPA = { color: 0x0b0907, alpha: 0.45 };
const REJILLA_VACIA = { color: 0xc8a85e, alpha: 0.16 };
/** El tablero vacío: un paño oscuro con borde de latón. */
const FONDO_VACIO = 0x1b1611;
const BORDE = 0x8f774e;
/** La niebla: casi negra, con un punto frío; el Máster la ve a esta opacidad. */
const COLOR_NIEBLA = 0x0b0e11;
const ALFA_NIEBLA_MASTER = 0.55;

/** La oscuridad de la visión (M-7): casi negra; lo que no se ve, del todo; lo explorado que no se ve ahora, velado. */
const COLOR_OSCURO = 0x040507;
/** Lo oscuro que queda cada luz de la escena sin luces: de día nada, en penumbra a medias, de noche casi negro. */
const OSCURO_AMBIENTE: Record<Nivel, number> = { brillante: 0, tenue: 0.5, oscuridad: 0.9 };
/** Lo oscuro que queda la luz tenue y lo visto solo con visión en la oscuridad (en gris). */
const OSCURO_TENUE = 0.45;
const OSCURO_GRIS = 0.6;
/** El Máster ve la oscuridad de sus jugadores velada: sabe qué no ven sin dejar de ver el mapa. */
const ALFA_VISION_MASTER = 0.4;
/** Lo que tiñe el color de una luz, de noche (en penumbra, la mitad; de día, nada): se suma a lo que alumbra. */
const ALFA_TINTE = 0.2;

/** Un objeto del mapa que se pinta en el suelo (domain/piezas.ts), en casillas. */
export interface PiezaLienzo extends FormaPieza { id: string; url: string; alfa: number }

type CapaVision = 'luz' | 'tinte' | 'gris' | 'velo';
const ORDEN_VISION: readonly CapaVision[] = ['luz', 'tinte', 'velo'];

/** Lo que pinta la capa de visión: el campo de quien mira, si lo ve como jugador y lo que ya ha explorado. */
export interface DibujoVision {
  campo: Campo;
  opaca: boolean;
  exploradas?: ReadonlySet<string> | null;
}

/**
 * Dibuja una forma de la niebla o de una figura (en casillas) en píxeles del mapa, con ese relleno. Con `borde`, el
 * contorno opaco del mismo color (el pincel no lleva: es una línea gruesa).
 */
function formaNiebla(g: Graphics, t: FormaNiebla, px: number, ox: number, oy: number, relleno: { color: number; alpha?: number } = { color: COLOR_NIEBLA }, borde?: number) {
  const X = (x: number) => ox + x * px, Y = (y: number) => oy + y * px;
  const linea = borde ? { color: relleno.color, width: borde, alpha: 1 } : null;
  switch (t.f) {
    case 'rect': g.rect(X(t.x), Y(t.y), t.ancho * px, t.alto * px).fill(relleno); if (linea) g.stroke(linea); break;
    case 'circulo': g.circle(X(t.x), Y(t.y), t.r * px).fill(relleno); if (linea) g.stroke(linea); break;
    case 'poligono': g.poly(t.p.map((n, i) => (i % 2 ? Y(n) : X(n)))).fill(relleno); if (linea) g.stroke(linea); break;
    case 'pincel':
      if (t.p.length === 2) { g.circle(X(t.p[0]), Y(t.p[1]), t.r * px).fill(relleno); break; }
      g.moveTo(X(t.p[0]), Y(t.p[1]));
      for (let i = 2; i + 1 < t.p.length; i += 2) g.lineTo(X(t.p[i]), Y(t.p[i + 1]));
      g.stroke({ ...relleno, width: 2 * t.r * px, cap: 'round', join: 'round' });
      break;
  }
}

/**
 * La última cámara de cada mapa en esta pestaña. El lienzo se rehace cada vez que se vuelve a la Mesa (al ir al Cofre
 * se desmonta); con esto se vuelve a ver lo mismo que antes en vez de la escena entera encuadrada.
 */
const CAMARAS = new Map<string, Camara>();
const claveMundo = (v: VistaEscena) => `${v.ancho}x${v.alto}|${v.mapa?.url ?? ''}`;

/** La imagen de un mapa, o null si no hay manera. Un corte de red se reintenta solo dos veces; un archivo que no está, no. */
async function bajarImagen(url: string, sobra: () => boolean): Promise<ImageBitmap | null> {
  for (const espera of [800, 2500, 0]) {
    try {
      const resp = await fetch(url);
      if (resp.ok) return await createImageBitmap(await resp.blob()).catch(() => null);
      if (resp.status < 500) return null;
    } catch { /* sin red: se vuelve a probar */ }
    if (!espera) break;
    await new Promise((r) => setTimeout(r, espera));
    if (sobra()) return null;
  }
  return null;
}

export class LienzoTablero {
  private app: Application;
  private mundo = new Container();
  private capas = new Map<IdCapa, Container>();
  /** Dentro de la capa del mapa: la imagen (o el paño del tablero vacío) y, encima, el borde del mundo. */
  private imagen = new Container({ label: 'imagen' });
  private marco = new Graphics({ label: 'marco' });
  /** El paño del fondo, debajo del mapa, y la máscara que corta el mapa en el borde del lienzo. */
  private pano = new Graphics({ label: 'fondo' });
  private recorte = new Graphics({ label: 'recorte' });
  /** Los objetos del mapa que van en el suelo: encima del mapa y debajo de la cuadrícula, la luz, la niebla y las fichas. */
  private capaPiezas = new Container({ label: 'piezas' });
  /** Los corta en el borde del lienzo, como al mapa: la niebla no llega más allá y lo que asomara se vería. */
  private recortePiezas = new Graphics({ label: 'recorte-piezas' });
  private camara: Camara = { x: 0, y: 0, zoom: 1 };
  private vista: VistaEscena | null = null;
  private texturas: Texture[] = [];
  /** La imagen del momento anterior, que se desvanece encima de la nueva (domain/momentos.ts). */
  private fundido: { c: Container; desde: number; texturas: Texture[] } | null = null;
  /** La imagen que viene es otro momento de lo que se ve: al llegar, se funde. */
  private fundir = false;
  /** La niebla que se pinta y su textura (M-5). */
  private niebla: { niebla: Niebla | null; opaca: boolean } = { niebla: null, opaca: false };
  private texturaNiebla: RenderTexture | null = null;
  /** La visión y la luz (M-7) y sus texturas. */
  private vision: DibujoVision | null = null;
  /**
   * Las texturas de la visión, cada una con su sprite. En la capa de visión, de abajo arriba: la luz (la oscuridad con
   * las luces borradas), el tinte del color de cada luz y lo que no se ve. La de «gris» es la máscara de la copia sin
   * color del mapa (`imagenGris`): lo que solo se ve con visión en la oscuridad.
   */
  private texturasVision: Partial<Record<CapaVision, { t: RenderTexture; s: Sprite }>> = {};
  /** Las veces que se ha pintado cada textura de la visión (para las pruebas: lo explorado no repinta la luz). */
  private pintadasVision: Record<CapaVision, number> = { luz: 0, tinte: 0, gris: 0, velo: 0 };
  /** Encima del mapa: el mismo mapa sin color, que solo asoma donde se ve en gris (visión en la oscuridad, de noche). */
  private imagenGris = new Container({ label: 'imagen-gris' });
  private mosaicosGris = new Container({ label: 'mosaicos-gris' });
  /** Para descartar un mapa que termina de cargar cuando ya se ha pedido otro. */
  private carga = 0;
  /** La imagen del mapa de ahora no se ha podido cargar: el tablero sigue, sin ella (`reintentarMapa`). */
  mapaFallido = false;
  private opciones: OpcionesLienzo;
  private punteros = new Map<number, Punto>();
  private arrastre: { ultimo: Punto } | null = null;
  private pinza: { distancia: number; centro: Punto } | null = null;
  private destruido = false;
  private alRueda = (e: WheelEvent) => this.rueda(e);
  private oyentes: OyentesLienzo = {};
  /** Mantener el dedo: el temporizador del ping táctil y dónde empezó. */
  private pulsacion: { t: ReturnType<typeof setTimeout>; desde: Punto } | null = null;
  private pings: { g: Graphics; desde: number; color: number }[] = [];
  /**
   * El lienzo se dibuja solo cuando algo cambia (cámara, escena, punteros, pings…), no a cada fotograma: con el mapa
   * quieto la tarjeta gráfica descansa (batería y calor en tabletas y portátiles). Cada cambio llama a `pintar()`, que
   * junta todos los de un mismo fotograma en un solo dibujo. Mientras haya pings, se sigue dibujando para animarlos.
   */
  private fotograma = 0;
  private pintar() {
    if (this.destruido || this.fotograma) return;
    this.fotograma = requestAnimationFrame(() => {
      this.fotograma = 0;
      if (this.destruido) return;
      this.animarPings();
      this.animarFundido();
      this.app.render();
      if (this.pings.length || this.fundido) this.pintar();
    });
  }
  /**
   * «Alinear con el mapa» (M-1c): arrastrar marca un rectángulo en vez de mover la cámara. `n`: cuántas casillas
   * abarca el que se está marcando; `marcas`: las referencias ya añadidas (domain/alineacion.ts).
   */
  private alinear: {
    rect: Rect | null; desde: Punto | null; velo: Graphics; avisar: (r: Rect | null) => void;
    n: { nx: number; ny: number } | null; marcas: MarcaAlinear[];
  } | null = null;
  /** La caja de selección que se está dibujando (M-1d): desde dónde (mapa y pantalla) y con Mayús o no. */
  private caja: { desde: Punto; pantalla: Punto; rect: Rect; mas: boolean; g: Graphics } | null = null;
  /** La barra espaciadora pulsada: arrastrar con el botón izquierdo mueve el mapa aunque haya caja de selección. */
  private espacio = false;
  private alTecla = (e: KeyboardEvent) => {
    if (e.code !== 'Space') return;
    // Soltarla cuenta siempre, esté donde esté el foco: si no, se quedaba pegada y el clic en una ficha movía el mapa
    if (e.type === 'keyup') this.ponerEspacio(false);
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    // Espacio es del mapa: ni baja la página ni vuelve a pulsar el último botón que se tocó con el ratón (quitaba la
    // pausa, «Seguid mi cámara»…). Un botón al que se ha llegado con Tab sí se sigue pulsando con Espacio.
    if (espacioEsDelMapa(t) && !e.defaultPrevented) e.preventDefault();
    if (e.type === 'keydown') this.ponerEspacio(true);
  };
  /** Al irse a otra ventana (Alt+Tab) con Espacio pulsado, la tecla se suelta fuera y aquí no llega: se da por soltada. */
  private alPerderFoco = () => this.ponerEspacio(false);
  private ponerEspacio(v: boolean) {
    this.espacio = v;
    if (!this.arrastre) this.app.canvas.style.cursor = v ? 'grab' : '';
  }
  /** Quienes siguen la cámara tal cual (la capa de fichas, que va en HTML por encima del lienzo). */
  private observadores = new Set<(c: Camara) => void>();

  private constructor(app: Application, opciones: OpcionesLienzo) {
    this.app = app;
    this.opciones = opciones;
  }

  /** Crea el lienzo dentro de `host` (lo llena y sigue su tamaño). */
  static async crear(host: HTMLElement, opciones: OpcionesLienzo): Promise<LienzoTablero> {
    const app = new Application();
    await app.init({
      resizeTo: host, backgroundAlpha: 0, antialias: true, preference: 'webgl',
      resolution: opciones.resolucion, autoDensity: true,
      // Sin reloj de dibujo continuo: se dibuja con pintar() (al cambiar el tamaño, PixiJS ya dibuja él solo)
      autoStart: false,
    });
    const l = new LienzoTablero(app, opciones);
    l.montar(host);
    return l;
  }

  private montar(host: HTMLElement) {
    const { app } = this;
    // Al girar el móvil o cambiar el tamaño de la ventana, se sigue viendo lo mismo en el centro (no en la esquina)
    let antes = this.tamano();
    app.renderer.on('resize', () => {
      const ahora = this.tamano();
      const dx = (ahora.ancho - antes.ancho) / 2, dy = (ahora.alto - antes.alto) / 2;
      const habia = antes.ancho > 0 && antes.alto > 0;
      antes = ahora;
      if (habia && (dx || dy)) this.ponerCamara(desplazar(this.camara, dx, dy), false);
    });
    app.canvas.classList.add('mesa-tv-canvas');
    host.appendChild(app.canvas);
    app.stage.addChild(this.mundo);
    for (const c of CAPAS) {
      const capa = new Container({ label: c.id });
      this.capas.set(c.id, capa);
      this.mundo.addChild(capa);
    }
    this.capas.get('mapa')!.addChild(this.pano, this.imagen, this.imagenGris, this.recorte, this.capaPiezas, this.recortePiezas, this.marco);
    this.capaPiezas.mask = this.recortePiezas;
    const sinColor = new ColorMatrixFilter();
    sinColor.desaturate();
    this.mosaicosGris.filters = [sinColor];
    this.imagenGris.addChild(this.mosaicosGris);
    this.imagenGris.visible = false;
    this.imagen.mask = this.recorte;
    this.aplicarCapas();

    // El fondo entero recibe el ratón: arrastrar mueve la cámara (lo que se ponga encima, como las fichas, para el evento)
    app.stage.eventMode = 'static';
    app.stage.hitArea = app.screen;
    app.stage.on('pointerdown', (e) => this.bajar(e));
    app.stage.on('globalpointermove', (e) => this.mover(e));
    app.stage.on('pointerup', (e) => this.subir(e));
    app.stage.on('pointerupoutside', (e) => this.subir(e));
    app.canvas.addEventListener('wheel', this.alRueda, { passive: false });
    window.addEventListener('keydown', this.alTecla);
    window.addEventListener('keyup', this.alTecla);
    window.addEventListener('blur', this.alPerderFoco);
    // El menú del navegador estorba al arrastrar con el botón derecho; el menú propio llega con la selección (M-1d)
    app.canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); this.cancelarReferencia(); });
  }

  // ---- Cámara ----

  private ponerCamara(c: Camara, avisar = true) {
    this.camara = c;
    if (this.vista) CAMARAS.set(claveMundo(this.vista), c);
    this.mundo.position.set(c.x, c.y);
    this.mundo.scale.set(c.zoom);
    // Los punteros y los pings miden lo mismo en pantalla a cualquier zoom
    for (const h of this.capas.get('puntero')?.children ?? []) if (h.label !== 'alinear' && h.label !== 'caja') h.scale.set(1 / c.zoom);
    for (const f of this.observadores) f(c);
    this.pintar();
    if (avisar && this.oyentes.camara) {
      const m = aMundo(c, { x: this.app.screen.width / 2, y: this.app.screen.height / 2 });
      this.oyentes.camara({ x: m.x, y: m.y, zoom: c.zoom });
    }
  }

  /** Pone en el centro de la vista este punto del mapa (y este zoom, si se da). No se avisa: lo ha pedido otro. */
  mirar(x: number, y: number, zoom?: number, zoomMinimo = 0) {
    const base = zoom || zoomMinimo > this.camara.zoom ? { ...this.camara, zoom: limitarZoom(zoom ?? zoomMinimo) } : this.camara;
    this.ponerCamara(centrarEn(base, { x, y }, this.tamano()), false);
  }

  private tamano() {
    return { ancho: this.app.screen.width, alto: this.app.screen.height };
  }

  /** Avisa de cada cambio de la cámara (y ahora mismo, con la de ahora). Devuelve cómo dejar de seguirla. */
  observarCamara(f: (c: Camara) => void): () => void {
    this.observadores.add(f);
    f(this.camara);
    return () => { this.observadores.delete(f); };
  }

  /** Un punto de la pantalla (clientX, clientY de un evento) en píxeles del mapa. */
  aMundoCliente(clientX: number, clientY: number): Punto {
    const p = { x: 0, y: 0 };
    this.app.renderer.events.mapPositionToPoint(p, clientX, clientY);
    return aMundo(this.camara, p);
  }

  /** La rueda sobre algo que está encima del lienzo (una ficha): hace zoom igual que sobre el mapa. */
  ruedaDesde(e: WheelEvent) {
    this.rueda(e);
  }

  /**
   * Un botón pulsado sobre algo que está encima del lienzo (una herramienta encendida, una ficha): si es el de en medio,
   * o el izquierdo con Espacio (o con la herramienta de mano: `mano`), mueve el mapa como sobre el fondo. Devuelve si lo ha cogido (quien llama ya no hace nada).
   */
  arrastrarDesde(e: PointerEvent, mano = false): boolean {
    if (!(e.button === 1 || (e.button === 0 && (this.espacio || mano)))) return false;
    e.preventDefault();
    e.stopPropagation();
    const enPantalla = (cx: number, cy: number) => { const p = { x: 0, y: 0 }; this.app.renderer.events.mapPositionToPoint(p, cx, cy); return p; };
    let ultimo = enPantalla(e.clientX, e.clientY);
    const cursor = document.body.style.cursor;
    document.body.style.cursor = 'grabbing';
    const mover = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      const p = enPantalla(m.clientX, m.clientY);
      this.ponerCamara(desplazar(this.camara, p.x - ultimo.x, p.y - ultimo.y));
      ultimo = p;
    };
    const acabar = (m: PointerEvent) => {
      if (m.pointerId !== e.pointerId) return;
      window.removeEventListener('pointermove', mover, true);
      window.removeEventListener('pointerup', acabar, true);
      window.removeEventListener('pointercancel', acabar, true);
      document.body.style.cursor = cursor;
    };
    window.addEventListener('pointermove', mover, true);
    window.addEventListener('pointerup', acabar, true);
    window.addEventListener('pointercancel', acabar, true);
    return true;
  }

  // ---- Caja de selección (M-1d) ----

  private pintarCaja() {
    const k = this.caja;
    if (!k) return;
    const r = k.rect;
    const x = Math.min(r.x, r.x + r.ancho), y = Math.min(r.y, r.y + r.alto);
    k.g.clear().rect(x, y, Math.abs(r.ancho), Math.abs(r.alto)).fill({ color: 0xf0d38a, alpha: 0.07 }).stroke({ color: 0xf0d38a, width: 1.5, pixelLine: true });
    this.pintar();
  }

  /** Enseña la escena entera, centrada. */
  encuadrar() {
    if (!this.vista) return;
    this.ponerCamara(encuadrar({ x: 0, y: 0, ancho: this.vista.ancho, alto: this.vista.alto }, this.tamano()));
  }

  private bajar(e: FederatedPointerEvent) {
    if (e.button === 2) return;
    if (this.alinear && e.button === 0) {
      const p = this.mundo.toLocal(e.global);
      this.alinear.desde = { x: p.x, y: p.y };
      this.alinear.rect = { x: p.x, y: p.y, ancho: 0, alto: 0 };
      this.pintarAlineacion();
      return;
    }
    // Alt + clic: ping (con Mayús, centra a todos), sin mover la cámara
    if (e.altKey && e.button === 0) {
      this.oyentes.ping?.(this.mundo.toLocal(e.global), e.shiftKey);
      return;
    }
    // Con el ratón, el botón izquierdo dibuja la caja de selección (si la hay); el mapa, con el de en medio o Espacio
    if (e.pointerType === 'mouse' && e.button === 0 && !this.espacio && this.oyentes.caja) {
      const p = this.mundo.toLocal(e.global);
      const g = new Graphics({ label: 'caja' });
      this.capas.get('puntero')!.addChild(g);
      this.caja = { desde: { x: p.x, y: p.y }, pantalla: { x: e.global.x, y: e.global.y }, rect: { x: p.x, y: p.y, ancho: 0, alto: 0 }, mas: e.shiftKey, g };
      return;
    }
    this.punteros.set(e.pointerId, { x: e.global.x, y: e.global.y });
    if (this.punteros.size === 2) {
      // Dos dedos: la pinza manda y el arrastre de un dedo se olvida
      const [a, b] = [...this.punteros.values()];
      this.pinza = { distancia: Math.hypot(a.x - b.x, a.y - b.y), centro: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
      this.arrastre = null;
    } else if (this.punteros.size === 1) {
      this.arrastre = { ultimo: { x: e.global.x, y: e.global.y } };
      this.app.canvas.style.cursor = 'grabbing';
      // Con el dedo: mantenerlo quieto hace un ping
      if (e.pointerType === 'touch' && this.oyentes.ping) {
        const desde = { x: e.global.x, y: e.global.y };
        this.pulsacion = { desde, t: setTimeout(() => { this.pulsacion = null; this.oyentes.ping?.(this.mundo.toLocal(desde), false); }, PING_TACTIL_MS) };
      }
    } else this.cancelarPulsacion();
  }

  private cancelarPulsacion() {
    if (this.pulsacion) clearTimeout(this.pulsacion.t);
    this.pulsacion = null;
  }

  private mover(e: FederatedPointerEvent) {
    if (this.alinear?.desde) {
      const p = this.mundo.toLocal(e.global), d = this.alinear.desde;
      // Cuadrado: la referencia es un bloque de 3 × 3 casillas, que en el dibujo es cuadrado
      const lado = Math.max(Math.abs(p.x - d.x), Math.abs(p.y - d.y));
      this.alinear.rect = { x: d.x, y: d.y, ancho: Math.sign(p.x - d.x || 1) * lado, alto: Math.sign(p.y - d.y || 1) * lado };
      this.pintarAlineacion();
      return;
    }
    if (this.caja) {
      const p = this.mundo.toLocal(e.global), d = this.caja.desde;
      this.caja.rect = { x: d.x, y: d.y, ancho: p.x - d.x, alto: p.y - d.y };
      this.pintarCaja();
      return;
    }
    if (this.pulsacion && Math.hypot(e.global.x - this.pulsacion.desde.x, e.global.y - this.pulsacion.desde.y) > 8) this.cancelarPulsacion();
    if (!this.punteros.has(e.pointerId)) return;
    this.punteros.set(e.pointerId, { x: e.global.x, y: e.global.y });
    if (this.pinza && this.punteros.size >= 2) {
      const [a, b] = [...this.punteros.values()];
      const distancia = Math.hypot(a.x - b.x, a.y - b.y);
      const centro = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const c = desplazar(this.camara, centro.x - this.pinza.centro.x, centro.y - this.pinza.centro.y);
      this.ponerCamara(zoomEn(c, c.zoom * (distancia / Math.max(1, this.pinza.distancia)), centro));
      this.pinza = { distancia, centro };
    } else if (this.arrastre) {
      const p = e.global;
      this.ponerCamara(desplazar(this.camara, p.x - this.arrastre.ultimo.x, p.y - this.arrastre.ultimo.y));
      this.arrastre.ultimo = { x: p.x, y: p.y };
    }
  }

  private subir(e: FederatedPointerEvent) {
    if (this.alinear?.desde) {
      this.alinear.desde = null;
      this.alinear.avisar(this.alinear.rect);
      return;
    }
    if (this.caja) {
      const k = this.caja;
      this.caja = null;
      k.g.destroy();
      this.pintar();
      // Menos de 4 píxeles de pantalla es un clic, no una caja
      const clic = Math.hypot(e.global.x - k.pantalla.x, e.global.y - k.pantalla.y) < 4;
      const r = k.rect;
      this.oyentes.caja?.(clic ? null : { x: Math.min(r.x, r.x + r.ancho), y: Math.min(r.y, r.y + r.alto), ancho: Math.abs(r.ancho), alto: Math.abs(r.alto) }, k.mas);
      return;
    }
    this.cancelarPulsacion();
    this.punteros.delete(e.pointerId);
    if (this.punteros.size < 2) this.pinza = null;
    // Al levantar uno de dos dedos, el que queda sigue moviendo desde donde está
    const queda = [...this.punteros.values()][0];
    this.arrastre = queda ? { ultimo: queda } : null;
    if (!queda) this.app.canvas.style.cursor = '';
  }

  private rueda(e: WheelEvent) {
    e.preventDefault();
    const p = { x: 0, y: 0 };
    this.app.renderer.events.mapPositionToPoint(p, e.clientX, e.clientY);
    // Con la rueda en modo línea (Firefox) deltaY viene en líneas: se pasa a píxeles
    const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    this.ponerCamara(zoomEn(this.camara, zoomRueda(this.camara.zoom, delta), p));
  }

  // ---- Escena ----

  /** Pinta otra escena: el fondo, el mapa (en mosaicos) y la cuadrícula. Encuadra si es otro mundo (otro momento del mismo, no). */
  async ponerEscena(v: VistaEscena) {
    const antes = this.vista;
    this.vista = v;
    const encaje = encajeDe(antes, v);
    if (encaje) this.encajar(encaje);
    const mismoMundo = !!antes && antes.ancho === v.ancho && antes.alto === v.alto && antes.mapa?.url === v.mapa?.url;
    this.pintarCuadricula();
    this.pintarFondo();
    this.colocarPiezas();
    this.pintarFiguras();
    this.pintarNiebla();
    this.pintarVision();
    this.pintar();
    // Al volver a la Mesa (desde el Cofre) el lienzo es nuevo: vuelve a la vista que tenía en ese mapa
    const recordada = !antes ? CAMARAS.get(claveMundo(v)) : undefined;
    if (recordada) this.ponerCamara(recordada, false);
    else if (!mismoMundo && !encaje) this.encuadrar();
    if (antes?.mapa?.url === v.mapa?.url && antes?.mapa?.ancho === v.mapa?.ancho && antes?.mapa?.alto === v.mapa?.alto) return;
    this.fundir = !!encaje && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    await this.cargarMapa(v);
  }

  /**
   * Otro momento de la misma escena, quizá con otra resolución: lo que se ve no se mueve. La imagen de antes, mientras
   * llega la nueva, y la cámara se llevan a las medidas de ahora.
   */
  private encajar({ k, x, y }: { k: number; x: number; y: number }) {
    for (const c of [this.imagen, this.mosaicosGris]) {
      c.position.set(c.position.x * k + x, c.position.y * k + y);
      c.scale.set(c.scale.x * k);
    }
    const { zoom } = this.camara;
    this.ponerCamara({ x: this.camara.x - (x * zoom) / k, y: this.camara.y - (y * zoom) / k, zoom: zoom / k }, false);
  }

  private animarFundido() {
    const f = this.fundido;
    if (!f) return;
    const k = (performance.now() - f.desde) / FUNDIDO_MS;
    if (k >= 1) this.acabarFundido(); else f.c.alpha = 1 - k;
  }
  private acabarFundido() {
    const f = this.fundido;
    if (!f) return;
    this.fundido = null;
    f.c.destroy({ children: true, context: true });
    for (const t of f.texturas) t.destroy(true);
  }

  /** Vuelve a pedir la imagen que falló (el botón del aviso, o al volver la conexión). */
  async reintentarMapa() {
    if (this.mapaFallido && this.vista) await this.cargarMapa(this.vista);
  }

  /**
   * El fondo del tablero: el paño de debajo del mapa (lo que el mapa no tapa, si el lienzo es más grande) y lo de
   * alrededor del mundo. Sin color elegido, el de siempre: el paño semitransparente y alrededor, la Mesa.
   */
  private pintarFondo() {
    const v = this.vista;
    if (!v) return;
    this.pano.clear().rect(0, 0, v.ancho, v.alto).fill(v.fondo != null ? { color: v.fondo, alpha: 1 } : { color: FONDO_VACIO, alpha: v.mapa ? 0 : 0.7 });
    this.app.renderer.background.color = v.fondo ?? 0x000000;
    this.app.renderer.background.alpha = v.fondo != null ? 1 : 0;
    // Si el lienzo es más pequeño que el mapa, el mapa se corta en el borde
    for (const r of [this.recorte, this.recortePiezas]) r.clear().rect(0, 0, v.ancho, v.alto).fill({ color: 0xffffff });
  }

  private async cargarMapa(v: VistaEscena) {
    const n = ++this.carga;
    this.mapaFallido = false;
    const capa = this.imagen;
    const viejas = this.texturas;
    const limpiar = (fundir = false) => {
      this.acabarFundido();
      for (const h of this.mosaicosGris.removeChildren()) h.destroy();
      this.mosaicosGris.position.set(0); this.mosaicosGris.scale.set(1);
      if (fundir && capa.children.length) {
        const c = new Container({ label: 'momento-anterior' });
        c.position.copyFrom(capa.position); c.scale.copyFrom(capa.scale);
        c.addChild(...capa.removeChildren());
        this.fundido = { c, desde: performance.now(), texturas: viejas };
      }
      capa.position.set(0); capa.scale.set(1);
      if (this.fundido) return;
      for (const h of capa.removeChildren()) h.destroy();
      for (const t of viejas) t.destroy(true);
      this.pintar();
    };
    if (!v.mapa) {
      limpiar();
      this.texturas = [];
      return;
    }
    // Se baja la imagen una vez y se corta en trozos que cualquier tarjeta gráfica acepta
    const entera = await bajarImagen(v.mapa.url, () => n !== this.carga || this.destruido);
    if (n !== this.carga || this.destruido) { entera?.close(); return; }
    if (!entera) {
      // Sin la imagen no se queda el mapa de la escena anterior debajo de las fichas de esta
      limpiar();
      this.texturas = [];
      this.mapaFallido = true;
      return;
    }
    // Las medidas, antes de cerrar la imagen (cerrada mide 0)
    const { width: w, height: h } = entera;
    const trozos = await Promise.all(mosaicos(w, h).map(async (r) => ({
      r, img: await createImageBitmap(entera, r.x, r.y, r.ancho, r.alto),
    })));
    entera.close();
    if (n !== this.carga || this.destruido) { for (const t of trozos) t.img.close(); return; }
    limpiar(this.fundir);
    this.fundir = false;
    // Si la imagen guardada no mide lo que dice el recurso, se lleva a lo que dice (el lienzo puede ser más grande)
    const fx = v.mapa.ancho / w, fy = v.mapa.alto / h;
    this.texturas = trozos.map(({ r, img }) => {
      const t = Texture.from(img);
      const s = new Sprite(t);
      s.position.set(r.x * fx, r.y * fy);
      s.width = r.ancho * fx; s.height = r.alto * fy;
      capa.addChild(s);
      return t;
    });
    // La de antes, encima, desvaneciéndose
    if (this.fundido) capa.addChild(this.fundido.c);
    this.copiarMapaGris();
    this.pintar();
  }

  private pintarCuadricula() {
    const capa = this.capas.get('cuadricula')!;
    for (const h of capa.removeChildren()) h.destroy();
    const v = this.vista;
    if (!v) return;
    const g = new Graphics();
    const r = v.rejilla ?? { dx: 0, dy: 0, grosor: 1, ...(v.mapa ? REJILLA_MAPA : REJILLA_VACIA) };
    for (const x of lineasCuadricula(v.ancho, v.pxCasilla, r.dx)) g.moveTo(x, 0).lineTo(x, v.alto);
    for (const y of lineasCuadricula(v.alto, v.pxCasilla, r.dy)) g.moveTo(0, y).lineTo(v.ancho, y);
    // Grosor 1: pixelLine, un píxel de pantalla a cualquier zoom. Más gruesa, se escala con el mapa (como el dibujo)
    const alpha = 'opacidad' in r ? r.opacidad : r.alpha;
    g.stroke(r.grosor === 1 ? { color: r.color, alpha, width: 1, pixelLine: true } : { color: r.color, alpha, width: r.grosor * (v.pxCasilla / 70) });
    capa.addChild(g);
    // El borde del mundo va siempre, aunque se oculte la cuadrícula: dice dónde acaba el mapa
    this.marco.clear().rect(0, 0, v.ancho, v.alto).stroke({ color: BORDE, alpha: 0.5, width: 1, pixelLine: true });
  }

  // ---- Figuras de color (B7, domain/figuras.ts) ----

  private figuras: readonly FiguraMesa[] = [];

  /** Las figuras de la escena: en la capa de dibujo, encima del mapa y debajo de las fichas y de la niebla. */
  ponerFiguras(figuras: readonly FiguraMesa[] | null | undefined) {
    this.figuras = figuras ?? [];
    this.pintarFiguras();
  }

  private pintarFiguras() {
    const capa = this.capas.get('dibujo')!;
    for (const h of capa.removeChildren()) h.destroy();
    const v = this.vista;
    if (v && this.figuras.length) {
      const px = v.pxCasilla, ox = v.rejilla?.dx ?? 0, oy = v.rejilla?.dy ?? 0;
      // El borde, fino pero visible a cualquier tamaño de casilla
      const borde = Math.max(1.5, px / 30);
      for (const f of this.figuras) {
        const g = new Graphics({ label: `figura:${f.id}` });
        formaNiebla(g, f, px, ox, oy, { color: colorNum(f.color), alpha: f.opacidad }, f.borde ? borde : undefined);
        capa.addChild(g);
      }
    }
    this.pintar();
  }

  // ---- Objetos del mapa (domain/piezas.ts) ----

  private piezas: readonly PiezaLienzo[] = [];
  private spritesPieza = new Map<string, Sprite>();
  /** La imagen de cada objeto, una vez aunque salga repetido. Null: se está bajando o no ha podido ser. */
  private texturasPieza = new Map<string, Texture | null>();

  /** Los objetos que van en el suelo, en su orden (el último, encima). */
  ponerPiezas(piezas: readonly PiezaLienzo[]) {
    this.piezas = piezas;
    const usadas = new Set(piezas.map((p) => p.url));
    for (const [url, t] of this.texturasPieza) {
      if (usadas.has(url)) continue;
      // Los sprites antes que su textura
      for (const [id, s] of this.spritesPieza) if (s.texture === t) { s.destroy(); this.spritesPieza.delete(id); }
      t?.destroy(true);
      this.texturasPieza.delete(url);
    }
    for (const url of usadas) if (!this.texturasPieza.has(url)) void this.cargarPieza(url);
    this.colocarPiezas();
  }

  private async cargarPieza(url: string) {
    this.texturasPieza.set(url, null);
    const sobra = () => this.destruido || this.texturasPieza.get(url) !== null;
    const img = await bajarImagen(url, sobra);
    if (!img) { if (!sobra()) this.texturasPieza.delete(url); return; }
    if (sobra()) { img.close(); return; }
    // Una foto grande en una casilla pequeña: con mipmaps no parpadea ni sale dentada al alejarse
    this.texturasPieza.set(url, new Texture({ source: new ImageSource({ resource: img, autoGenerateMipmaps: true, scaleMode: 'linear' }) }));
    this.colocarPiezas();
  }

  private colocarPiezas() {
    const quedan = new Set(this.piezas.map((p) => p.id));
    for (const [id, s] of this.spritesPieza) if (!quedan.has(id)) { s.destroy(); this.spritesPieza.delete(id); }
    this.piezas.forEach((p, i) => {
      const t = this.texturasPieza.get(p.url);
      if (!t) return;
      let s = this.spritesPieza.get(p.id);
      if (!s) {
        s = new Sprite(t);
        s.anchor.set(0.5);
        this.spritesPieza.set(p.id, s);
        this.capaPiezas.addChild(s);
      } else if (s.texture !== t) s.texture = t;
      s.alpha = p.alfa;
      s.zIndex = i;
      this.formaPieza(p.id, p);
    });
    this.capaPiezas.sortChildren();
    this.pintar();
  }

  /** Un objeto en otro sitio o con otra forma, sin guardarla: mientras el Máster lo arrastra, lo estira o lo gira. */
  formaPieza(id: string, f: FormaPieza) {
    const s = this.spritesPieza.get(id), v = this.vista;
    if (!s || !v) return;
    const px = v.pxCasilla;
    s.position.set((v.rejilla?.dx ?? 0) + (f.x + f.ancho / 2) * px, (v.rejilla?.dy ?? 0) + (f.y + f.alto / 2) * px);
    s.width = f.ancho * px;
    s.height = f.alto * px;
    s.angle = f.giro;
    this.pintar();
  }

  // ---- Niebla (M-5, domain/niebla.ts, diseno/Niebla.dc.html) ----

  /** La niebla de la escena y cómo se ve: `opaca` para un jugador (y el Máster mirando como jugador). */
  ponerNiebla(niebla: Niebla | null | undefined, opaca: boolean) {
    this.niebla = { niebla: niebla ?? null, opaca };
    this.pintarNiebla();
  }

  /**
   * Se dibujan los trazos en orden en una textura a poca resolución (los que destapan, borrando) y se estira encima del
   * mapa: así cuesta lo mismo con 3 trazos que con 300, y el borde sale suave. Al jugador, opaca y difuminada; al
   * Máster, translúcida para ver qué hay debajo.
   */
  private pintarNiebla() {
    const capa = this.capas.get('niebla')!;
    for (const h of capa.removeChildren()) h.destroy();
    this.texturaNiebla?.destroy(true);
    this.texturaNiebla = null;
    const v = this.vista;
    const { niebla, opaca } = this.niebla;
    if (!v || !hayNiebla(niebla)) { this.pintar(); return; }
    const px = v.pxCasilla, ox = v.rejilla?.dx ?? 0, oy = v.rejilla?.dy ?? 0;
    // Un margen alrededor del mundo, para que al difuminar el borde del mapa no se aclare
    const m = px * 2;
    const k = Math.min(0.25, 2048 / (v.ancho + 2 * m), 2048 / (v.alto + 2 * m));
    const dentro = new Container();
    dentro.scale.set(k);
    dentro.position.set(m * k, m * k);
    if (niebla.tapada) dentro.addChild(new Graphics().rect(-m, -m, v.ancho + 2 * m, v.alto + 2 * m).fill({ color: COLOR_NIEBLA }));
    for (const t of niebla.trazos) {
      const g = new Graphics();
      formaNiebla(g, t, px, ox, oy);
      if (t.quita) g.blendMode = 'erase';
      dentro.addChild(g);
    }
    const rt = RenderTexture.create({ width: Math.max(1, Math.ceil((v.ancho + 2 * m) * k)), height: Math.max(1, Math.ceil((v.alto + 2 * m) * k)), antialias: true });
    this.app.renderer.render({ container: dentro, target: rt, clear: true });
    dentro.destroy({ children: true, context: true }); // sin context, cada Graphics hijo deja su geometría en la GPU (fuga al repintar)
    const final = opaca ? this.difuminar(rt, 3) : rt;
    this.texturaNiebla = final;
    const s = new Sprite(final);
    s.position.set(-m, -m);
    s.width = v.ancho + 2 * m;
    s.height = v.alto + 2 * m;
    if (!opaca) s.alpha = ALFA_NIEBLA_MASTER;
    capa.addChild(s);
    this.pintar();
  }

  /**
   * El borde suave de la niebla y de la visión del jugador, hecho una sola vez sobre la textura pequeña. Con el
   * difuminado puesto en el dibujo, se volvía a calcular en cada fotograma al mover o acercar el mapa. La fuerza va en
   * píxeles de la textura (a un cuarto del mundo, más o menos): con el zoom normal, el borde de antes.
   */
  private difuminar(rt: RenderTexture, fuerza: number): RenderTexture {
    const s = new Sprite(rt);
    const filtro = new BlurFilter({ strength: fuerza, quality: 3 });
    s.filters = [filtro];
    const out = RenderTexture.create({ width: rt.width, height: rt.height, antialias: true });
    this.app.renderer.render({ container: s, target: out, clear: true });
    s.destroy();
    filtro.destroy();
    rt.destroy(true);
    return out;
  }

  // ---- Visión y luz (M-7, domain/vision.ts, diseno/Vision.dc.html) ----

  /** El campo de visión de quien mira (null: la escena no tiene la visión encendida, se ve todo). */
  ponerVision(v: DibujoVision | null) {
    const antes = this.vision;
    this.vision = v;
    // Si solo cambia lo explorado (pasa justo después de cada movimiento), la luz sigue igual: solo se repinta el velo
    const soloVelo = !!antes && !!v && antes.campo === v.campo && antes.opaca === v.opaca;
    this.pintarVision(soloVelo);
  }

  /**
   * Dos texturas a poca resolución, como la niebla. Debajo, la luz: la oscuridad de la escena con cada luz borrada (la
   * tenue a medias, la brillante entera) y lo que alcanza la visión en la oscuridad. Encima, lo que no se ve: negro
   * entero, con lo que ven los ojos borrado y lo ya explorado velado.
   */
  private pintarVision(soloVelo = false) {
    const capa = this.capas.get('vision')!;
    const quitar = (cual: CapaVision) => {
      const h = this.texturasVision[cual];
      if (!h) return;
      h.s.parent?.removeChild(h.s);
      if (cual === 'gris') this.mosaicosGris.mask = null;
      h.s.destroy();
      h.t.destroy(true);
      delete this.texturasVision[cual];
    };
    const todas: CapaVision[] = ['luz', 'tinte', 'gris', 'velo'];
    for (const c of todas) if (!soloVelo || c === 'velo') quitar(c);
    const v = this.vista, d = this.vision;
    if (!v || !d) { for (const c of todas) quitar(c); this.imagenGris.visible = false; this.pintar(); return; }
    const px = v.pxCasilla, ox = v.rejilla?.dx ?? 0, oy = v.rejilla?.dy ?? 0;
    const enPx = (p: readonly number[]) => p.map((n, i) => (i % 2 ? oy + n * px : ox + n * px));
    const m = px * 2;
    const k = Math.min(0.35, 2048 / (v.ancho + 2 * m), 2048 / (v.alto + 2 * m));
    const ancho = Math.max(1, Math.ceil((v.ancho + 2 * m) * k)), alto = Math.max(1, Math.ceil((v.alto + 2 * m) * k));
    const alfaVista = d.opaca ? 1 : ALFA_VISION_MASTER;
    const textura = (cual: CapaVision, dibujar: (c: Container) => void, o: { difuminar?: number; alfa?: number; suma?: boolean } = {}) => {
      const dentro = new Container();
      dentro.scale.set(k);
      dentro.position.set(m * k, m * k);
      dibujar(dentro);
      const rt = RenderTexture.create({ width: ancho, height: alto, antialias: true });
      this.app.renderer.render({ container: dentro, target: rt, clear: true });
      dentro.destroy({ children: true, context: true }); // sin context, cada Graphics hijo deja su geometría en la GPU (fuga al repintar)
      const fuerza = o.difuminar ?? (d.opaca ? 3 : 0);
      const final = fuerza ? this.difuminar(rt, fuerza) : rt;
      const s = new Sprite(final);
      s.position.set(-m, -m);
      s.width = v.ancho + 2 * m;
      s.height = v.alto + 2 * m;
      s.alpha = o.alfa ?? alfaVista;
      if (o.suma) s.blendMode = 'add';
      if (cual === 'gris') {
        // La máscara de la copia sin color del mapa
        this.imagenGris.addChild(s);
        this.mosaicosGris.mask = s;
      } else {
        // En su sitio: la luz debajo, el tinte en medio y el velo encima
        const antes = ORDEN_VISION.slice(0, ORDEN_VISION.indexOf(cual)).filter((c) => this.texturasVision[c]).length;
        capa.addChildAt(s, antes);
      }
      this.texturasVision[cual] = { t: final, s };
      this.pintadasVision[cual]++;
    };
    const fondo = (c: Container, alpha: number) => c.addChild(new Graphics().rect(-m, -m, v.ancho + 2 * m, v.alto + 2 * m).fill({ color: COLOR_OSCURO, alpha }));
    const forma = (c: Container, poli: readonly number[], color: number, alpha: number, borra = false) => {
      if (poli.length < 6 || alpha <= 0) return;
      const g = new Graphics().poly(enPx(poli)).fill({ color, alpha: Math.min(1, alpha) });
      if (borra) g.blendMode = 'erase';
      c.addChild(g);
    };
    const borrar = (c: Container, poli: readonly number[], alpha: number) => forma(c, poli, 0xffffff, alpha, true);
    const { campo } = d;
    const oscuro = OSCURO_AMBIENTE[campo.ambiente];
    // Borrar con alfa a deja a × (1 − a): para quedar en «objetivo» desde lo oscuro de la escena
    const hasta = (objetivo: number) => (oscuro > objetivo ? 1 - objetivo / oscuro : 0);
    const zonas = campo.luces.map((l) => {
      const tenue = l.cono ? recortarCono(l.zona, l.o, l.cono) : l.zona;
      return { l, tenue, brillante: l.brillante > 0 ? recortarRadio(tenue, l.o, l.brillante) : null };
    });
    // Un jugador solo ve la luz que cae en lo que ven sus ojos: la de una antorcha al otro lado de un muro no asoma ni
    // por el borde difuminado ni por lo ya explorado. El Máster las ve todas
    const enVista = (c: Container): Container => {
      if (!d.opaca) return c;
      const dentro = new Container();
      const recorte = new Graphics();
      for (const o of campo.ojos) if (o.vista.length >= 6) recorte.poly(enPx(o.vista)).fill({ color: 0xffffff });
      dentro.addChild(recorte);
      dentro.mask = recorte;
      c.addChild(dentro);
      return dentro;
    };
    if (!soloVelo && oscuro > 0) {
      textura('luz', (c) => {
        fondo(c, oscuro);
        const v = campo.ojos.length || !d.opaca ? enVista(c) : null;
        if (v) for (const z of zonas) {
          borrar(v, z.tenue, hasta(OSCURO_TENUE));
          if (z.brillante) borrar(v, z.brillante, 1);
        }
        for (const o of campo.ojos) {
          // En penumbra, la visión en la oscuridad ve como con luz; de noche, en gris
          if (o.oscuridad) borrar(c, o.oscuridad, campo.ambiente === 'tenue' ? 1 : hasta(OSCURO_GRIS));
          if (o.sinLuz) borrar(c, o.sinLuz, hasta(OSCURO_TENUE));
        }
      });
      // El color de cada luz, más fuerte en su luz brillante y con el borde suave. De día no se nota
      if (zonas.length && (campo.ojos.length || !d.opaca)) {
        textura('tinte', (fuera) => {
          const c = enVista(fuera);
          for (const z of zonas) {
            const color = colorNum(z.l.color ?? COLOR_LUZ_DEFECTO);
            forma(c, z.tenue, color, 0.5);
            if (z.brillante) forma(c, z.brillante, color, 0.5);
          }
        }, { difuminar: 4, alfa: alfaVista * ALFA_TINTE * (oscuro / OSCURO_AMBIENTE.oscuridad), suma: true });
      }
      // De noche, lo que solo alcanza la visión en la oscuridad (sin luz que llegue) se ve sin color
      const conOscuridad = campo.ojos.filter((o) => o.oscuridad);
      if (campo.ambiente === 'oscuridad' && conOscuridad.length && this.mosaicosGris.children.length) {
        textura('gris', (c) => {
          for (const o of conOscuridad) forma(c, o.oscuridad!, 0xffffff, 1);
          for (const z of zonas) borrar(c, z.tenue, 1);
          for (const o of campo.ojos) if (o.sinLuz) borrar(c, o.sinLuz, 1);
        }, { alfa: 1 });
      }
    }
    if (!soloVelo) {
      this.imagenGris.visible = !!this.texturasVision.gris && this.capas.get('vision')!.visible;
      this.imagenGris.alpha = alfaVista;
    }
    textura('velo', (c) => {
      fondo(c, 1);
      if (d.exploradas?.size) {
        const g = new Graphics();
        for (const clave of d.exploradas) {
          const [x, y] = clave.split(',').map(Number);
          g.rect(ox + x * px, oy + y * px, px, px);
        }
        g.fill({ color: 0xffffff, alpha: 1 - veloExplorado(d.opaca ? oscuro : 0) });
        g.blendMode = 'erase';
        c.addChild(g);
      }
      for (const o of campo.ojos) borrar(c, o.vista, 1);
    });
    this.pintar();
  }

  /** La copia sin color del mapa: los mismos trozos (las mismas texturas), con el filtro de quitar el color. */
  private copiarMapaGris() {
    for (const h of this.mosaicosGris.removeChildren()) h.destroy();
    for (const h of this.imagen.children) {
      if (!(h instanceof Sprite)) continue;
      const s = new Sprite(h.texture);
      s.position.copyFrom(h.position);
      s.width = h.width; s.height = h.height;
      this.mosaicosGris.addChild(s);
    }
    // Con el mapa ya cargado, la máscara del gris puede hacer falta (la visión se pintó antes de que llegara)
    if (this.vision) this.pintarVision();
  }

  // ---- Alinear la cuadrícula con el mapa (M-1c) ----

  /** Empieza a marcar una casilla del mapa: oscurece el tablero y cada arrastre dibuja el rectángulo. */
  empezarAlinear(avisar: (r: Rect | null) => void) {
    this.acabarAlinear();
    const velo = new Graphics({ label: 'alinear' });
    this.capas.get('puntero')!.addChild(velo);
    this.alinear = { rect: null, desde: null, velo, avisar, n: null, marcas: [] };
    this.pintarAlineacion();
  }

  /** Mueve el rectángulo marcado (las flechas) o, con `tamano`, lo agranda o encoge; en píxeles del mapa. */
  moverAlineacion(dx: number, dy: number, tamano = false) {
    const a = this.alinear;
    if (!a?.rect) return;
    // El tamaño cambia igual en los dos lados: sigue cuadrado
    const d = dx || dy;
    a.rect = tamano ? { ...a.rect, ancho: a.rect.ancho + Math.sign(a.rect.ancho || 1) * d, alto: a.rect.alto + Math.sign(a.rect.alto || 1) * d } : { ...a.rect, x: a.rect.x + dx, y: a.rect.y + dy };
    this.pintarAlineacion();
    a.avisar(a.rect);
  }

  /** Las referencias ya añadidas y cuántas casillas abarca el rectángulo de ahora (null: no se sabe), para dibujarlas. */
  ponerMarcasAlinear(marcas: MarcaAlinear[], n: { nx: number; ny: number } | null, quitarActual = false) {
    const a = this.alinear;
    if (!a) return;
    a.marcas = marcas;
    a.n = n;
    if (quitarActual) a.rect = null;
    this.pintarAlineacion();
  }

  /** Clic derecho al alinear: borra la referencia que se está marcando (también a medio arrastrar). */
  private cancelarReferencia() {
    const a = this.alinear;
    if (!a || (!a.rect && !a.desde)) return;
    a.desde = null;
    a.rect = null;
    this.pintarAlineacion();
    a.avisar(null);
  }

  acabarAlinear() {
    this.alinear?.velo.destroy();
    this.alinear = null;
    this.app.canvas.style.cursor = '';
    this.pintar();
  }

  private pintarAlineacion() {
    const a = this.alinear, v = this.vista;
    if (!a || !v) return;
    a.velo.clear().rect(0, 0, v.ancho, v.alto).fill({ color: 0x000000, alpha: 0.35 });
    // Cada rectángulo, con sus casillas dibujadas dentro: si no casan con las del mapa, se ve al momento
    const pintar = (r: Rect, n: { nx: number; ny: number } | null, color: number, relleno: number) => {
      const x = Math.min(r.x, r.x + r.ancho), y = Math.min(r.y, r.y + r.alto), w = Math.abs(r.ancho), h = Math.abs(r.alto);
      a.velo.rect(x, y, w, h).fill({ color, alpha: relleno });
      if (n && n.nx <= 60 && n.ny <= 60) {
        for (let i = 1; i < n.nx; i++) a.velo.moveTo(x + (w * i) / n.nx, y).lineTo(x + (w * i) / n.nx, y + h);
        for (let j = 1; j < n.ny; j++) a.velo.moveTo(x, y + (h * j) / n.ny).lineTo(x + w, y + (h * j) / n.ny);
        a.velo.stroke({ color, width: 1, alpha: 0.8, pixelLine: true });
      }
      a.velo.rect(x, y, w, h).stroke({ color, width: 2, pixelLine: true });
    };
    for (const m of a.marcas) pintar(m, m, 0x8fd18a, 0.08);
    if (a.rect) pintar(a.rect, a.n, 0xe0ba62, 0.12);
    // El velo no se escala como los punteros: va en píxeles del mapa
    a.velo.scale.set(1);
    this.pintar();
  }

  // ---- Pings de los demás (M-1e; los punteros de los demás se quitaron el 2026-12-01) ----

  ponerOyentes(o: OyentesLienzo) {
    this.oyentes = o;
    // Quien llega con el mapa ya encuadrado también sabe a qué zoom está
    if (this.vista) this.ponerCamara(this.camara);
  }

  /** Un ping en este punto del mapa: tres aros que se abren, del color de quien lo hace. */
  ping(x: number, y: number, color: string) {
    const g = new Graphics({ label: 'ping' });
    g.position.set(x, y);
    g.scale.set(1 / this.camara.zoom);
    this.capas.get('puntero')!.addChild(g);
    this.pings.push({ g, desde: performance.now(), color: colorNum(color) });
    this.pintar();
  }

  private animarPings() {
    if (!this.pings.length) return;
    const ahora = performance.now();
    this.pings = this.pings.filter((p) => {
      const f = (ahora - p.desde) / PING_MS;
      if (f >= 1) { p.g.destroy(); return false; }
      p.g.clear();
      for (let i = 0; i < 3; i++) {
        const k = f * 1.6 - i * 0.25;
        if (k <= 0 || k >= 1) continue;
        p.g.circle(0, 0, 8 + k * 46).stroke({ color: p.color, width: 3, alpha: 1 - k });
      }
      p.g.circle(0, 0, 5).fill({ color: p.color, alpha: 1 - f });
      return true;
    });
  }

  // ---- Opciones ----

  private aplicarCapas() {
    for (const c of CAPAS) {
      const capa = this.capas.get(c.id)!;
      const v = visibilidadCapa(c.id, this.opciones.esDm, { cuadricula: this.opciones.cuadricula });
      capa.visible = v.visible;
      capa.alpha = v.alfa;
    }
    this.imagenGris.visible = !!this.texturasVision.gris && this.capas.get('vision')!.visible;
    this.pintar();
  }

  ponerOpciones(o: Partial<OpcionesLienzo>) {
    const res = o.resolucion !== undefined && o.resolucion !== this.opciones.resolucion;
    this.opciones = { ...this.opciones, ...o };
    this.aplicarCapas();
    if (res) this.app.renderer.resize(this.app.screen.width, this.app.screen.height, this.opciones.resolucion);
  }

  /** Para las pruebas en el navegador: la cámara y lo que hay pintado. */
  estado() {
    return {
      camara: { ...this.camara }, vista: this.vista, mosaicos: this.texturas.length,
      resolucion: this.app.renderer.resolution, pantalla: this.tamano(),
      capas: CAPAS.map((c) => ({ id: c.id, visible: this.capas.get(c.id)!.visible, alfa: this.capas.get(c.id)!.alpha })),
      vision: this.vision ? { ojos: this.vision.campo.ojos.length, luces: this.vision.campo.luces.length, ambiente: this.vision.campo.ambiente, opaca: this.vision.opaca, exploradas: this.vision.exploradas?.size ?? 0, texturas: Object.keys(this.texturasVision).length, pintadas: { ...this.pintadasVision } } : null,
      piezas: this.capaPiezas.children.map((s) => ({ x: s.x, y: s.y, ancho: s.width, alto: s.height, giro: s.angle, alfa: s.alpha })),
      niebla: { pintada: !!this.texturaNiebla, opaca: this.niebla.opaca, trazos: this.niebla.niebla?.trazos.length ?? 0, tapada: !!this.niebla.niebla?.tapada },
    };
  }

  destruir() {
    if (this.destruido) return;
    this.destruido = true;
    this.carga++;
    cancelAnimationFrame(this.fotograma);
    this.app.canvas.removeEventListener('wheel', this.alRueda);
    window.removeEventListener('keydown', this.alTecla);
    window.removeEventListener('keyup', this.alTecla);
    window.removeEventListener('blur', this.alPerderFoco);
    this.observadores.clear();
    this.cancelarPulsacion();
    this.acabarFundido();
    for (const t of this.texturas) t.destroy(true);
    for (const s of this.spritesPieza.values()) s.destroy();
    for (const t of this.texturasPieza.values()) t?.destroy(true);
    this.spritesPieza.clear();
    this.texturasPieza.clear();
    this.texturaNiebla?.destroy(true);
    for (const h of Object.values(this.texturasVision)) { h.s.destroy(); h.t.destroy(true); }
    this.texturasVision = {};
    this.app.destroy({ removeView: true }, { children: true });
  }
}
