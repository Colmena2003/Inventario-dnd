// Corta una hoja de iconos hecha con ChatGPT y deja cada icono listo, con su nombre, según el tipo de icono.
// Sustituye a los antiguos cortar-hoja.ts (conjuros) y cortar-condiciones.ts. Lo explica el skill integrar-iconos.
//
//   npx tsx scripts/iconos/cortar.ts <imagen> conjuros --hoja 2
//   npx tsx scripts/iconos/cortar.ts <imagen> conjuros --hoja 2 --centro-blanco 7,10
//   npx tsx scripts/iconos/cortar.ts <imagen> condiciones
//   npx tsx scripts/iconos/cortar.ts <imagen> condiciones --nombres ensangrentado,concentracion,sorprendido
//
// Opciones comunes:
//   --nombres a,b,c   nombres en el orden de la hoja (izquierda a derecha, arriba abajo); manda sobre el orden del tipo
//   --rejilla 4x4     corta por casillas iguales en vez de buscar los iconos
//   --auto            busca los iconos aunque el tipo corte por rejilla
//
// Siempre deja una vista previa (fuentes/iconos/vista-<tipo>.png) con cada icono y su nombre debajo: basta mirarla
// para saber si el orden y el corte están bien.

import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { slugIcono } from './slug';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

type Caja = { x0: number; y0: number; x1: number; y1: number };

interface Tipo {
  /** Carpeta donde quedan los iconos, relativa a la raíz. */
  destino: string;
  /** Lado del icono final en píxeles. */
  lado: number;
  /** «rejilla»: casillas iguales (la hoja entera, sin recortar el hueco); «auto»: busca cada icono y lo encuadra. */
  corte: 'rejilla' | 'auto';
  rejilla?: { cols: number; filas: number };
  /**
   * «baldosa»: sobre baldosa oscura redondeada, como BG3; «transparente»: el negro (o el blanco) pasa a alfa;
   * «macizo»: una insignia opaca sobre negro. Solo se quita el negro de fuera: el de dentro es parte del dibujo.
   */
  acabado: 'baldosa' | 'transparente' | 'macizo';
  /**
   * Con corte por rejilla: mira un poco más allá de la casilla, se queda solo con los trazos cuyo centro cae en ella
   * (fuera los restos de los vecinos, dentro lo que se le salga) y encuadra el icono por su contorno real.
   */
  aislar?: boolean;
  /** Los nombres de la hoja si no se dan con --nombres. */
  nombres: (args: Args) => string[];
  /** Cómo se llama el archivo de cada nombre. */
  archivo: (nombre: string) => string;
  /** Qué hacer después, para recordarlo al final. */
  despues: string;
}

type Args = { hoja?: number };

const ORDEN_CONJUROS = () => JSON.parse(readFileSync(join(RAIZ, 'scripts', 'iconos', 'orden.json'), 'utf8')) as string[];

const TIPOS: Record<string, Tipo> = {
  conjuros: {
    destino: 'fuentes/iconos/cortados', lado: 256, corte: 'rejilla', rejilla: { cols: 4, filas: 4 }, acabado: 'transparente', aislar: true,
    nombres: ({ hoja }) => {
      if (!hoja) throw new Error('Los conjuros necesitan --hoja N (la hoja N son los conjuros 16·(N-1)+1 a 16·N de orden.json)');
      return ORDEN_CONJUROS().slice((hoja - 1) * 16, hoja * 16);
    },
    archivo: (n) => `${slugIcono(n)}.webp`,
    despues: 'Sube los iconos y apunta su URL: npx tsx scripts/iconos/subir.ts; luego npm run compendio:5etools para regenerar hechizos.json.',
  },
  condiciones: {
    destino: 'src/assets/condiciones', lado: 96, corte: 'auto', acabado: 'transparente',
    nombres: () => [
      'agarrado', 'apresado', 'asustado', 'aturdido', 'cegado', 'derribado', 'ensordecido', 'envenenado',
      'hechizado', 'incapacitado', 'inconsciente', 'invisible', 'paralizado', 'petrificado', 'agotamiento',
    ],
    archivo: (n) => `${slugIcono(n)}.webp`,
    despues: 'IconoCondicion.tsx carga solo todo lo que haya en src/assets/condiciones: no hay que tocar código si el nombre del archivo es el de la condición sin tildes.',
  },
  subclases: {
    destino: 'src/assets/subclases', lado: 192, corte: 'rejilla', rejilla: { cols: 1, filas: 1 }, acabado: 'macizo',
    nombres: () => { throw new Error('Las subclases necesitan --nombres con el nombre en inglés («Oath of Glory»)'); },
    archivo: (n) => `${slugIcono(n)}.webp`,
    despues: 'iconosSubclase.ts carga solo lo que haya en src/assets/subclases. Si las dos ediciones la llaman distinto, el archivo lleva el nombre de 2014 y el otro va en MISMA.',
  },
};

// ---------- argumentos ----------

const [imagen, nombreTipo] = process.argv.slice(2);
const opcion = (k: string) => { const i = process.argv.indexOf(`--${k}`); return i >= 0 ? process.argv[i + 1] : undefined; };
const tipo = TIPOS[nombreTipo ?? ''];
if (!imagen || !tipo) throw new Error(`Uso: cortar.ts <imagen> <${Object.keys(TIPOS).join('|')}> [opciones]`);
if (!existsSync(imagen)) throw new Error(`No existe ${imagen}`);
const hoja = opcion('hoja') ? Number(opcion('hoja')) : undefined;
const nombres = opcion('nombres')?.split(',').map((s) => s.trim()).filter(Boolean) ?? tipo.nombres({ hoja });
const centroBlanco = new Set((opcion('centro-blanco') ?? '').split(',').map(Number).filter(Boolean));
const rejillaArg = opcion('rejilla')?.match(/^(\d+)x(\d+)$/);
const rejilla = rejillaArg ? { cols: Number(rejillaArg[1]), filas: Number(rejillaArg[2]) } : tipo.rejilla;
const corte = process.argv.includes('--auto') ? 'auto' : rejillaArg ? 'rejilla' : tipo.corte;

// ---------- la hoja ----------

const { data: rgb, info } = await sharp(imagen).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const claro = (() => { let s = 0, n = 0; for (let i = 0; i < rgb.length; i += 3 * 97) { s += rgb[i]; n++; } return s / n > 160; })();
/** Hay algo dibujado: sobre fondo oscuro, que brilla; sobre fondo claro, que se aparta del blanco. */
const dibujado = (x: number, y: number) => {
  const i = (y * W + x) * 3;
  return claro ? Math.min(rgb[i], rgb[i + 1], rgb[i + 2]) < 215 : Math.max(rgb[i], rgb[i + 1], rgb[i + 2]) > 40;
};
console.log(`${imagen}: ${W}×${H}, fondo ${claro ? 'claro' : 'oscuro'}, corte ${corte}, ${nombres.length} nombres`);

/** Tramos seguidos donde la cuenta es mayor que 0, sin los más finos que `minimo` (motas sueltas). */
function tramos(cuentas: number[], minimo: number): [number, number][] {
  const r: [number, number][] = [];
  let ini = -1;
  cuentas.forEach((n, i) => {
    if (n > 0 && ini < 0) ini = i;
    if (n === 0 && ini >= 0) { r.push([ini, i - 1]); ini = -1; }
  });
  if (ini >= 0) r.push([ini, cuentas.length - 1]);
  return r.filter(([a, b]) => b - a >= minimo);
}

/** Busca los iconos: bandas de filas con algo dibujado y, dentro de cada una, bandas de columnas. */
function buscar(): Caja[] {
  const cajas: Caja[] = [];
  const fila = (y: number, x0 = 0, x1 = W - 1) => { let n = 0; for (let x = x0; x <= x1; x++) if (dibujado(x, y)) n++; return n; };
  for (const [y0, y1] of tramos(Array.from({ length: H }, (_, y) => fila(y)), 20)) {
    const cols = tramos(Array.from({ length: W }, (_, x) => { let n = 0; for (let y = y0; y <= y1; y++) if (dibujado(x, y)) n++; return n; }), 20);
    for (const [x0, x1] of cols) {
      // Dentro de la columna, el alto justo del icono (la banda es la de toda la fila)
      const alto = tramos(Array.from({ length: y1 - y0 + 1 }, (_, k) => fila(y0 + k, x0, x1)), 0);
      cajas.push({ x0, x1, y0: y0 + alto[0][0], y1: y0 + alto[alto.length - 1][1] });
    }
  }
  return cajas;
}

function casillas(cols: number, filas: number): Caja[] {
  const w = W / cols, h = H / filas;
  return Array.from({ length: cols * filas }, (_, i) => {
    const x0 = Math.round((i % cols) * w), y0 = Math.round(Math.floor(i / cols) * h);
    return { x0, y0, x1: x0 + Math.floor(w) - 1, y1: y0 + Math.floor(h) - 1 };
  });
}

let cajas: Caja[];
if (corte === 'auto') {
  cajas = buscar();
  if (cajas.length !== nombres.length) {
    throw new Error(`Se han encontrado ${cajas.length} iconos y hay ${nombres.length} nombres. Si los iconos se tocan, prueba --rejilla CxF; si sobran o faltan nombres, revisa --nombres.`);
  }
} else {
  if (!rejilla) throw new Error('Falta --rejilla CxF');
  cajas = casillas(rejilla.cols, rejilla.filas).slice(0, nombres.length);
  if (nombres.length > rejilla.cols * rejilla.filas) throw new Error(`Hay ${nombres.length} nombres para ${rejilla.cols * rejilla.filas} casillas`);
}

// ---------- fondos ----------

/**
 * Quita el fondo blanco. Es fondo el blanco que se alcanza desde el borde de la casilla sin cruzar ningún trazo; el
 * blanco de dentro de un trazo (su centro brillante) se queda. Los píxeles de color pegados al fondo pasan a
 * semitransparentes («color a alfa»), para que el borde del brillo se funda con lo que haya debajo.
 */
function quitarBlanco(px: Buffer, w: number, h: number, huecos = true): Buffer {
  const casiBlanco = (i: number) => Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) > 228;
  const fondo = new Uint8Array(w * h);
  const pila: number[] = [];
  for (let x = 0; x < w; x++) pila.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) pila.push(y * w, y * w + w - 1);
  // Los huecos encerrados en un anillo (el centro de un círculo) también son fondo: se distinguen del centro de un
  // trazo porque son anchos. Se siembra el relleno en el blanco que no tiene nada de color a 6 píxeles.
  const R = 6;
  for (let y = R; huecos && y < h - R; y++) {
    for (let x = R; x < w - R; x++) {
      const i = y * w + x;
      if (!casiBlanco(i)) continue;
      let ancho = true;
      for (let dy = -R; dy <= R && ancho; dy += 2) for (let dx = -R; dx <= R; dx += 2) if (!casiBlanco(i + dy * w + dx)) { ancho = false; break; }
      if (ancho) pila.push(i);
    }
  }
  while (pila.length) {
    const i = pila.pop()!;
    if (fondo[i] || !casiBlanco(i)) continue;
    fondo[i] = 1;
    const x = i % w, y = (i - x) / w;
    if (x > 0) pila.push(i - 1);
    if (x < w - 1) pila.push(i + 1);
    if (y > 0) pila.push(i - w);
    if (y < h - 1) pila.push(i + w);
  }
  // Lo que toca el fondo (a 2 píxeles) es borde: ahí el blanco se vuelve transparencia
  const borde = (i: number) => {
    const x = i % w, y = (i - x) / w;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < w && yy < h && fondo[yy * w + xx]) return true;
    }
    return false;
  };
  const out = Buffer.alloc(px.length);
  for (let i = 0; i < w * h; i++) {
    if (fondo[i]) continue;
    const [r, g, b] = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
    let a = 1;
    if (borde(i)) a = Math.max(0, (Math.max(255 - r, 255 - g, 255 - b) / 255 - 0.07) / 0.93);
    if (a <= 0) continue;
    const c = (v: number) => (a >= 1 ? v : Math.max(0, Math.min(255, Math.round(255 - (255 - v) / a))));
    out[i * 4] = c(r); out[i * 4 + 1] = c(g); out[i * 4 + 2] = c(b); out[i * 4 + 3] = Math.round(a * 255);
  }
  return out;
}

/** «Color a alfa» contra el negro: la opacidad es el canal más brillante y el color se recupera dividiendo por ella. */
function quitarNegro(px: Buffer, w: number, h: number): Buffer {
  const out = Buffer.alloc(w * h * 4);
  for (let p = 0; p < w * h; p++) {
    const [r, g, b] = [px[p * 4], px[p * 4 + 1], px[p * 4 + 2]];
    const a = Math.max(r, g, b);
    if (a < 6) continue;
    out[p * 4] = Math.min(255, Math.round((r * 255) / a));
    out[p * 4 + 1] = Math.min(255, Math.round((g * 255) / a));
    out[p * 4 + 2] = Math.min(255, Math.round((b * 255) / a));
    out[p * 4 + 3] = a;
  }
  return out;
}

/** Lo que se cierran las rendijas del contorno de una insignia, en partes del ancho. */
const SELLO = 0.03;

/**
 * Una insignia sobre negro (las de subclase): quita el negro que se alcanza desde el borde, y los huecos de negro puro que
 * quedan entre el dibujo y el aro por fuera de él, y deja opaco todo lo demás, también lo oscuro de dentro. Encuadra el
 * dibujo en un cuadrado con un respiro. El aro ocupa lo mismo en todas salvo en las que tienen mucho por fuera.
 */
async function macizo(px: Buffer, w: number, h: number): Promise<Buffer> {
  const N = w * h;
  const luz = (p: number) => Math.max(px[p * 4], px[p * 4 + 1], px[p * 4 + 2]);
  const inundar = (semillas: number[], pasa: (p: number) => boolean, visto: Uint8Array) => {
    const hechos: number[] = [], pila = [...semillas];
    while (pila.length) {
      const p = pila.pop()!;
      if (visto[p] || !pasa(p)) continue;
      visto[p] = 1; hechos.push(p);
      const x = p % w;
      if (x > 0) pila.push(p - 1);
      if (x < w - 1) pila.push(p + 1);
      if (p >= w) pila.push(p - w);
      if (p < N - w) pila.push(p + w);
    }
    return hechos;
  };
  /** Los píxeles a `r` o menos de los marcados. */
  const engordar = (src: Uint8Array, r: number) => {
    const out = new Uint8Array(N), disco: [number, number][] = [];
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) disco.push([dx, dy]);
    for (let p = 0; p < N; p++) if (src[p]) { const x = p % w, y = (p - x) / w; for (const [dx, dy] of disco) if (x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h) out[p + dy * w + dx] = 1; }
    return out;
  };
  // El trazo se engorda antes de rellenar desde el borde, para que el fondo no se cuele en lo oscuro de dentro por una rendija
  const R = Math.round(w * SELLO), borde: number[] = [];
  const sellado = engordar(Uint8Array.from({ length: N }, (_, p) => (luz(p) > 30 ? 1 : 0)), R);
  for (let x = 0; x < w; x++) borde.push(x, N - 1 - x);
  for (let y = 0; y < h; y++) borde.push(y * w, y * w + w - 1);
  const lejos = new Uint8Array(N);
  inundar(borde, (p) => !sellado[p], lejos);
  const cerca = engordar(lejos, R + 1), fondo = Uint8Array.from(lejos);
  const semilla: number[] = [];
  for (let p = 0; p < N; p++) if (lejos[p]) { fondo[p] = 0; semilla.push(p); }
  inundar(semilla, (p) => !!cerca[p] && luz(p) <= 22, fondo);
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let p = 0; p < N; p++) if (!fondo[p] && luz(p) > 40) { const x = p % w, y = (p - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  // Huecos: negro puro encerrado (entre unas alas y el aro), nunca los de dentro del disco
  const cx = w / 2, cy = h / 2, visto = Uint8Array.from(fondo);
  for (let p = 0; p < N; p++) {
    if (visto[p] || luz(p) > 5) continue;
    const zona = inundar([p], (q) => luz(q) <= 9, visto);
    const mx = zona.reduce((t, q) => t + (q % w), 0) / zona.length, my = zona.reduce((t, q) => t + Math.floor(q / w), 0) / zona.length;
    if (zona.length > N * 0.0008 && Math.hypot(mx - cx, my - cy) > w * 0.3) for (const q of zona) fondo[q] = 1;
  }
  const out = Buffer.alloc(N * 4);
  for (let p = 0; p < N; p++) {
    if (fondo[p]) continue;
    const x = p % w, y = (p - x) / w;
    let toca = false;
    for (let dy = -2; dy <= 2 && !toca; dy++) for (let dx = -2; dx <= 2; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h || fondo[yy * w + xx]) { toca = true; break; }
    }
    // El canto se funde: su color se mezcló con el negro
    const a = toca ? Math.min(1, luz(p) / 90) : 1;
    for (let c = 0; c < 3; c++) out[p * 4 + c] = Math.min(255, Math.round(px[p * 4 + c] / a));
    out[p * 4 + 3] = Math.round(a * 255);
  }
  const lado = Math.round(Math.max((x1 - x0 + 1) * 1.04, (y1 - y0 + 1) * 1.04, w * 0.76));
  const ampliada = await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .extend({ top: lado, bottom: lado, left: lado, right: lado, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return sharp(ampliada)
    .extract({ left: Math.round((x0 + x1 + 1) / 2 - lado / 2) + lado, top: Math.round((y0 + y1 + 1) / 2 - lado / 2) + lado, width: lado, height: lado })
    .resize(tipo.lado, tipo.lado, { kernel: 'lanczos3' }).png().toBuffer();
}

const L = tipo.lado;
/** Baldosa oscura de esquinas redondeadas, con un viñeteado suave. */
const baldosa = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${L}">
  <defs><radialGradient id="g" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#1c1712"/><stop offset="1" stop-color="#060505"/></radialGradient></defs>
  <rect width="${L}" height="${L}" rx="${Math.round(L * 0.117)}" fill="url(#g)"/></svg>`);
const mascara = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${L}"><rect width="${L}" height="${L}" rx="${Math.round(L * 0.117)}" fill="#fff"/></svg>`);

// ---------- aislar un icono de su casilla ----------

/**
 * Recorta la casilla `c` con un margen alrededor, separa los trazos (manchas de dibujo fuerte, sin el brillo, para
 * que dos iconos cuyo halo se toca no se junten) y deja solo los que tienen el centro dentro de la casilla. Lo que se
 * sale por el borde del margen se corta a la casilla. Devuelve el icono en RGBA, transparente y encuadrado en un
 * cuadrado de lado L con un respiro alrededor.
 */
async function aislar(c: Caja, indice: number): Promise<Buffer> {
  const cw = c.x1 - c.x0 + 1, ch = c.y1 - c.y0 + 1;
  const m = Math.round(Math.max(cw, ch) * 0.14);
  const RW = cw + 2 * m, RH = ch + 2 * m, N = RW * RH;
  const fondoV = claro ? 255 : 0;
  // La región, con lo que cae fuera de la hoja pintado del color del fondo
  const reg = Buffer.alloc(N * 4);
  for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
    const sx = c.x0 - m + x, sy = c.y0 - m + y, o = (y * RW + x) * 4;
    if (sx < 0 || sy < 0 || sx >= W || sy >= H) { reg[o] = reg[o + 1] = reg[o + 2] = fondoV; } else {
      const i = (sy * W + sx) * 3; reg[o] = rgb[i]; reg[o + 1] = rgb[i + 1]; reg[o + 2] = rgb[i + 2];
    }
    reg[o + 3] = 255;
  }
  const fuerte = new Uint8Array(N);
  for (let p = 0; p < N; p++) {
    const r = reg[p * 4], g = reg[p * 4 + 1], b = reg[p * 4 + 2];
    fuerte[p] = claro ? (Math.min(r, g, b) < 150 ? 1 : 0) : (Math.max(r, g, b) > 90 ? 1 : 0);
  }
  // Manchas (8 vecinos)
  const etiqueta = new Int32Array(N).fill(-1);
  const manchas: { area: number; sx: number; sy: number; borde: boolean }[] = [];
  const pila: number[] = [];
  for (let p0 = 0; p0 < N; p0++) {
    if (!fuerte[p0] || etiqueta[p0] >= 0) continue;
    const id = manchas.length, mm = { area: 0, sx: 0, sy: 0, borde: false };
    manchas.push(mm); etiqueta[p0] = id; pila.push(p0);
    while (pila.length) {
      const p = pila.pop()!, x = p % RW, y = (p - x) / RW;
      mm.area++; mm.sx += x; mm.sy += y;
      if (x === 0 || y === 0 || x === RW - 1 || y === RH - 1) mm.borde = true;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= RW || yy >= RH) continue;
        const q = yy * RW + xx;
        if (fuerte[q] && etiqueta[q] < 0) { etiqueta[q] = id; pila.push(q); }
      }
    }
  }
  const minimo = cw * ch * 0.0015;
  const dentro = (x: number, y: number) => x >= m && y >= m && x < m + cw && y < m + ch;
  // Una mancha pequeña (menos del 4 % de la mayor) en la franja exterior de la casilla es la punta de un vecino
  const mayor = Math.max(0, ...manchas.map((k) => k.area));
  const franja = Math.max(cw, ch) * 0.1;
  const enFranja = (x: number, y: number) => x < m + franja || y < m + franja || x >= m + cw - franja || y >= m + ch - franja;
  const vale = manchas.map((k) => {
    const cx = k.sx / k.area, cy = k.sy / k.area;
    return k.area >= minimo && dentro(cx, cy) && !(k.area < mayor * 0.04 && enFranja(cx, cy));
  });
  const guardar = new Uint8Array(N);
  let alguno = false;
  for (let p = 0; p < N; p++) {
    const id = etiqueta[p];
    if (id < 0 || !vale[id]) continue;
    const x = p % RW, y = (p - x) / RW;
    // Una mancha que llega al borde del margen está pegada a un vecino: solo cuenta lo que cae en la casilla
    if (manchas[id].borde && !dentro(x, y)) continue;
    guardar[p] = 1; alguno = true;
  }
  if (!alguno) for (let p = 0; p < N; p++) { const x = p % RW, y = (p - x) / RW; if (fuerte[p] && dentro(x, y)) guardar[p] = 1; }
  // El brillo rodea al trazo: se ensancha la máscara y se suaviza su canto
  const radio = Math.max(4, Math.round(Math.max(cw, ch) * 0.045));
  const ensanchar = (src: Uint8Array, horizontal: boolean) => {
    const out = new Uint8Array(N);
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      if (!src[y * RW + x]) continue;
      for (let d = -radio; d <= radio; d++) {
        const xx = horizontal ? x + d : x, yy = horizontal ? y : y + d;
        if (xx >= 0 && yy >= 0 && xx < RW && yy < RH) out[yy * RW + xx] = 1;
      }
    }
    return out;
  };
  const ancha = ensanchar(ensanchar(guardar, true), false);
  const suave = await sharp(Buffer.from(ancha.map((v) => v * 255)), { raw: { width: RW, height: RH, channels: 1 } }).blur(Math.max(1, radio / 3)).extractChannel(0).raw().toBuffer();
  // Fondo a transparencia
  let sinFondo: Buffer;
  if (claro) sinFondo = quitarBlanco(reg, RW, RH, !centroBlanco.has(indice + 1));
  else {
    // Punto negro: el fondo de algunas hojas no es negro puro y dejaría una neblina
    const muestras: number[] = [];
    for (let p = 0; p < N; p += 7) muestras.push(Math.max(reg[p * 4], reg[p * 4 + 1], reg[p * 4 + 2]));
    muestras.sort((a, b) => a - b);
    const bp = Math.min(30, muestras[Math.floor(muestras.length * 0.3)]);
    sinFondo = Buffer.alloc(N * 4);
    for (let p = 0; p < N; p++) {
      const [r, g, b] = [reg[p * 4], reg[p * 4 + 1], reg[p * 4 + 2]];
      const a = Math.max(r, g, b);
      const alfa = Math.round(((a - bp) * 255) / (255 - bp));
      if (alfa < 4) continue;
      sinFondo[p * 4] = Math.min(255, Math.round((r * 255) / a));
      sinFondo[p * 4 + 1] = Math.min(255, Math.round((g * 255) / a));
      sinFondo[p * 4 + 2] = Math.min(255, Math.round((b * 255) / a));
      sinFondo[p * 4 + 3] = alfa;
    }
  }
  for (let p = 0; p < N; p++) sinFondo[p * 4 + 3] = Math.round((sinFondo[p * 4 + 3] * suave[p]) / 255);
  // Islas diminutas sueltas (el halo de un vecino que roza la máscara): fuera
  const isla = new Int32Array(N).fill(-1);
  const islas: number[][] = [];
  let visible = 0;
  for (let p0 = 0; p0 < N; p0++) {
    if (sinFondo[p0 * 4 + 3] <= 10) continue;
    visible++;
    if (isla[p0] >= 0) continue;
    const id = islas.length, pix: number[] = [];
    islas.push(pix); isla[p0] = id; pila.push(p0);
    while (pila.length) {
      const p = pila.pop()!, x = p % RW, y = (p - x) / RW;
      pix.push(p);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= RW || yy >= RH) continue;
        const q = yy * RW + xx;
        if (sinFondo[q * 4 + 3] > 10 && isla[q] < 0) { isla[q] = id; pila.push(q); }
      }
    }
  }
  for (const pix of islas) if (pix.length < visible * 0.0025) for (const p of pix) sinFondo[p * 4 + 3] = 0;
  let x0 = RW, y0 = RH, x1 = -1, y1 = -1;
  for (let p = 0; p < N; p++) {
    if (sinFondo[p * 4 + 3] > 10) { const x = p % RW, y = (p - x) / RW; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) { x0 = m; y0 = m; x1 = m + cw - 1; y1 = m + ch - 1; }
  // Cuadrado centrado en el dibujo, con un respiro del 6 %
  const lado = Math.round(Math.max(x1 - x0 + 1, y1 - y0 + 1) * 1.06);
  const izq = Math.round((x0 + x1 + 1) / 2 - lado / 2), arr = Math.round((y0 + y1 + 1) / 2 - lado / 2);
  const transparente = { r: 0, g: 0, b: 0, alpha: 0 };
  const ampliada = await sharp(sinFondo, { raw: { width: RW, height: RH, channels: 4 } })
    .extend({ top: lado, bottom: lado, left: lado, right: lado, background: transparente }).raw().toBuffer();
  return sharp(ampliada, { raw: { width: RW + 2 * lado, height: RH + 2 * lado, channels: 4 } })
    .extract({ left: izq + lado, top: arr + lado, width: lado, height: lado })
    .resize(L, L, { kernel: 'lanczos3' }).png().toBuffer();
}

// ---------- corte ----------

const fondoHoja = claro ? '#ffffff' : '#000000';
const destino = join(RAIZ, tipo.destino);
mkdirSync(destino, { recursive: true });
const hechos: { buffer: Buffer; nombre: string }[] = [];

for (const [i, c] of cajas.entries()) {
  if (tipo.acabado === 'macizo') {
    const { data, info: d } = await sharp(imagen).removeAlpha().extract({ left: c.x0, top: c.y0, width: c.x1 - c.x0 + 1, height: c.y1 - c.y0 + 1 })
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const final = await sharp(await macizo(data, d.width, d.height)).webp({ quality: 88, alphaQuality: 95 }).toBuffer();
    await sharp(final).toFile(join(destino, tipo.archivo(nombres[i])));
    hechos.push({ buffer: final, nombre: nombres[i] });
    console.log(`  ${String(i + 1).padStart(2)} ${nombres[i]} → ${tipo.destino}/${tipo.archivo(nombres[i])}`);
    continue;
  }
  if (tipo.aislar && corte === 'rejilla') {
    const png = await aislar(c, i);
    const final = tipo.acabado === 'baldosa'
      ? await sharp(await sharp(baldosa).composite([{ input: png }]).png().toBuffer()).composite([{ input: mascara, blend: 'dest-in' }]).webp({ quality: 88 }).toBuffer()
      : await sharp(png).webp({ quality: 90, alphaQuality: 90 }).toBuffer();
    const archivo = tipo.archivo(nombres[i]);
    await sharp(final).toFile(join(destino, archivo));
    hechos.push({ buffer: final, nombre: nombres[i] });
    console.log(`  ${String(i + 1).padStart(2)} ${nombres[i]} → ${tipo.destino}/${archivo}`);
    continue;
  }
  let pieza: sharp.Sharp;
  if (corte === 'auto') {
    // Cuadrado centrado en el icono, con margen para que el brillo no toque el borde. Se amplía la hoja antes (en
    // otra pasada: sharp recorta antes de ampliar) por si el cuadrado se sale de ella.
    const lado = Math.round(Math.max(c.x1 - c.x0, c.y1 - c.y0) * 1.08);
    const left = Math.round((c.x0 + c.x1) / 2 - lado / 2), top = Math.round((c.y0 + c.y1) / 2 - lado / 2);
    const ampliada = await sharp(imagen).removeAlpha().extend({ top: lado, bottom: lado, left: lado, right: lado, background: fondoHoja }).png().toBuffer();
    pieza = sharp(ampliada).extract({ left: left + lado, top: top + lado, width: lado, height: lado });
  } else {
    pieza = sharp(imagen).removeAlpha().extract({ left: c.x0, top: c.y0, width: c.x1 - c.x0 + 1, height: c.y1 - c.y0 + 1 });
  }
  // Con baldosa se deja un margen de 12/256 alrededor, como los conjuros que ya hay
  const interior = tipo.acabado === 'baldosa' ? L - Math.round(L * 24 / 256) : L;
  const { data, info: d } = await sharp(await pieza.resize(interior, interior, { fit: 'contain', background: fondoHoja }).png().toBuffer())
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const sinFondo = claro ? quitarBlanco(data, d.width, d.height, !centroBlanco.has(i + 1)) : quitarNegro(data, d.width, d.height);
  const png = await sharp(sinFondo, { raw: { width: d.width, height: d.height, channels: 4 } }).png().toBuffer();

  let final: Buffer;
  if (tipo.acabado === 'baldosa') {
    const m = Math.round((L - interior) / 2);
    const sobre = await sharp(baldosa).composite([{ input: png, left: m, top: m }]).png().toBuffer();
    final = await sharp(sobre).composite([{ input: mascara, blend: 'dest-in' }]).webp({ quality: 88 }).toBuffer();
  } else {
    final = await sharp(png).webp({ quality: 90, alphaQuality: 90 }).toBuffer();
  }
  const archivo = tipo.archivo(nombres[i]);
  await sharp(final).toFile(join(destino, archivo));
  hechos.push({ buffer: final, nombre: nombres[i] });
  console.log(`  ${String(i + 1).padStart(2)} ${nombres[i]} → ${tipo.destino}/${archivo}`);
}

// ---------- vista previa ----------

const CELDA = 128, TEXTO = 22, COLS = Math.min(5, hechos.length);
const filas = Math.ceil(hechos.length / COLS);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const piezas = await Promise.all(hechos.map(async (h, i) => {
  const x = (i % COLS) * (CELDA + 12) + 12, y = Math.floor(i / COLS) * (CELDA + TEXTO + 12) + 12;
  const icono = await sharp(h.buffer).resize(CELDA, CELDA).png().toBuffer();
  const rotulo = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CELDA}" height="${TEXTO}"><text x="${CELDA / 2}" y="16" font-family="sans-serif" font-size="13" fill="#e9d6a8" text-anchor="middle">${i + 1}. ${esc(h.nombre.slice(0, 18))}</text></svg>`);
  return [{ input: icono, left: x, top: y }, { input: rotulo, left: x, top: y + CELDA }];
}));
const vista = join(RAIZ, 'fuentes', 'iconos', `vista-${nombreTipo}${hoja ? `-${String(hoja).padStart(2, '0')}` : ''}.png`);
mkdirSync(dirname(vista), { recursive: true });
await sharp({ create: { width: COLS * (CELDA + 12) + 12, height: filas * (CELDA + TEXTO + 12) + 12, channels: 4, background: '#3a2a18' } })
  .composite(piezas.flat()).png().toFile(vista);
console.log(`Vista previa: ${vista}`);
console.log(`Después: ${tipo.despues}`);
