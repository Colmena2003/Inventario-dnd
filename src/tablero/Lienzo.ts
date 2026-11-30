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

import { Application, Container, Graphics, Sprite, Texture, type FederatedPointerEvent } from 'pixi.js';
import { desplazar, encuadrar, zoomEn, zoomRueda, type Camara, type Punto } from './camara';
import { CAPAS, visibilidadCapa, type IdCapa } from './capas';
import { mosaicos } from './mosaicos';
import { lineasCuadricula, type VistaEscena } from './vista';

export interface OpcionesLienzo {
  resolucion: number;
  esDm: boolean;
  cuadricula: boolean;
}

/** El color de la cuadrícula: oscura sobre un mapa, de latón sobre el tablero vacío. */
const REJILLA_MAPA = { color: 0x0b0907, alpha: 0.45 };
const REJILLA_VACIA = { color: 0xc8a85e, alpha: 0.16 };
/** El tablero vacío: un paño oscuro con borde de latón. */
const FONDO_VACIO = 0x1b1611;
const BORDE = 0x8f774e;

export class LienzoTablero {
  private app: Application;
  private mundo = new Container();
  private capas = new Map<IdCapa, Container>();
  /** Dentro de la capa del mapa: la imagen (o el paño del tablero vacío) y, encima, el borde del mundo. */
  private imagen = new Container({ label: 'imagen' });
  private marco = new Graphics({ label: 'marco' });
  private camara: Camara = { x: 0, y: 0, zoom: 1 };
  private vista: VistaEscena | null = null;
  private texturas: Texture[] = [];
  /** Para descartar un mapa que termina de cargar cuando ya se ha pedido otro. */
  private carga = 0;
  private opciones: OpcionesLienzo;
  private punteros = new Map<number, Punto>();
  private arrastre: { ultimo: Punto } | null = null;
  private pinza: { distancia: number; centro: Punto } | null = null;
  private destruido = false;
  private alRueda = (e: WheelEvent) => this.rueda(e);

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
    });
    const l = new LienzoTablero(app, opciones);
    l.montar(host);
    return l;
  }

  private montar(host: HTMLElement) {
    const { app } = this;
    app.canvas.classList.add('mesa-tv-canvas');
    host.appendChild(app.canvas);
    app.stage.addChild(this.mundo);
    for (const c of CAPAS) {
      const capa = new Container({ label: c.id });
      this.capas.set(c.id, capa);
      this.mundo.addChild(capa);
    }
    this.capas.get('mapa')!.addChild(this.imagen, this.marco);
    this.aplicarCapas();

    // El fondo entero recibe el ratón: arrastrar mueve la cámara (lo que se ponga encima, como las fichas, para el evento)
    app.stage.eventMode = 'static';
    app.stage.hitArea = app.screen;
    app.stage.on('pointerdown', (e) => this.bajar(e));
    app.stage.on('globalpointermove', (e) => this.mover(e));
    app.stage.on('pointerup', (e) => this.subir(e));
    app.stage.on('pointerupoutside', (e) => this.subir(e));
    app.canvas.addEventListener('wheel', this.alRueda, { passive: false });
    // El menú del navegador estorba al arrastrar con el botón derecho; el menú propio llega con la selección (M-1d)
    app.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // ---- Cámara ----

  private ponerCamara(c: Camara) {
    this.camara = c;
    this.mundo.position.set(c.x, c.y);
    this.mundo.scale.set(c.zoom);
  }

  private tamano() {
    return { ancho: this.app.screen.width, alto: this.app.screen.height };
  }

  /** Enseña la escena entera, centrada. */
  encuadrar() {
    if (!this.vista) return;
    this.ponerCamara(encuadrar({ x: 0, y: 0, ancho: this.vista.ancho, alto: this.vista.alto }, this.tamano()));
  }

  private bajar(e: FederatedPointerEvent) {
    if (e.button === 2) return;
    this.punteros.set(e.pointerId, { x: e.global.x, y: e.global.y });
    if (this.punteros.size === 2) {
      // Dos dedos: la pinza manda y el arrastre de un dedo se olvida
      const [a, b] = [...this.punteros.values()];
      this.pinza = { distancia: Math.hypot(a.x - b.x, a.y - b.y), centro: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
      this.arrastre = null;
    } else if (this.punteros.size === 1) {
      this.arrastre = { ultimo: { x: e.global.x, y: e.global.y } };
      this.app.canvas.style.cursor = 'grabbing';
    }
  }

  private mover(e: FederatedPointerEvent) {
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

  /** Pinta otra escena: el fondo, el mapa (en mosaicos) y la cuadrícula. Encuadra si es otro mundo. */
  async ponerEscena(v: VistaEscena) {
    const antes = this.vista;
    this.vista = v;
    const mismoMundo = !!antes && antes.ancho === v.ancho && antes.alto === v.alto && antes.mapa?.url === v.mapa?.url;
    this.pintarCuadricula();
    if (!mismoMundo) this.encuadrar();
    if (antes?.mapa?.url === v.mapa?.url && antes?.ancho === v.ancho) return;
    await this.cargarMapa(v);
  }

  private async cargarMapa(v: VistaEscena) {
    const n = ++this.carga;
    const capa = this.imagen;
    const viejas = this.texturas;
    const limpiar = () => {
      for (const h of capa.removeChildren()) h.destroy();
      for (const t of viejas) t.destroy(true);
    };
    if (!v.mapa) {
      limpiar();
      this.texturas = [];
      const fondo = new Graphics().rect(0, 0, v.ancho, v.alto).fill({ color: FONDO_VACIO, alpha: 0.7 });
      capa.addChild(fondo);
      return;
    }
    // Se baja la imagen una vez y se corta en trozos que cualquier tarjeta gráfica acepta
    const resp = await fetch(v.mapa.url);
    if (!resp.ok) throw new Error(`No se pudo bajar el mapa (${resp.status})`);
    const entera = await createImageBitmap(await resp.blob());
    // Las medidas, antes de cerrar la imagen (cerrada mide 0)
    const { width: w, height: h } = entera;
    const trozos = await Promise.all(mosaicos(w, h).map(async (r) => ({
      r, img: await createImageBitmap(entera, r.x, r.y, r.ancho, r.alto),
    })));
    entera.close();
    if (n !== this.carga || this.destruido) { for (const t of trozos) t.img.close(); return; }
    limpiar();
    // Si la imagen guardada no mide lo que dice el recurso, se estira al mundo de la escena
    const fx = v.ancho / w, fy = v.alto / h;
    this.texturas = trozos.map(({ r, img }) => {
      const t = Texture.from(img);
      const s = new Sprite(t);
      s.position.set(r.x * fx, r.y * fy);
      s.width = r.ancho * fx; s.height = r.alto * fy;
      capa.addChild(s);
      return t;
    });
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

  // ---- Opciones ----

  private aplicarCapas() {
    for (const c of CAPAS) {
      const capa = this.capas.get(c.id)!;
      const v = visibilidadCapa(c.id, this.opciones.esDm, { cuadricula: this.opciones.cuadricula });
      capa.visible = v.visible;
      capa.alpha = v.alfa;
    }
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
    };
  }

  destruir() {
    if (this.destruido) return;
    this.destruido = true;
    this.carga++;
    this.app.canvas.removeEventListener('wheel', this.alRueda);
    for (const t of this.texturas) t.destroy(true);
    this.app.destroy({ removeView: true }, { children: true });
  }
}
