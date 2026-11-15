// Recorta los iconos de moneda de la hoja (hoja.png: 1024×512, seis monedas sobre papel claro) a PNG con fondo transparente.
// Uso: node scripts/iconos/monedas/recortar.cjs   (escribe en src/assets/monedas/)
// El fondo se quita solo donde el papel toca el borde del recorte, así lo claro de dentro del dibujo (el Sol de platino) se queda.
const sharp = require('sharp');
const path = require('path');

const SALIDA = path.join(__dirname, '..', '..', '..', 'src', 'assets', 'monedas');
// Zona de cada moneda en la hoja [izquierda, arriba, ancho, alto], sin su rótulo. Electro = la Luna del puerto.
const MONEDAS = {
  po: [128, 38, 186, 184], pp: [428, 42, 170, 174], pe: [712, 38, 202, 176],
  pc: [152, 258, 176, 196], ppt: [730, 296, 174, 166],
};

const esPapel = (r, g, b) => Math.min(r, g, b) >= 214 && Math.max(r, g, b) - Math.min(r, g, b) <= 26;

async function main() {
  const hoja = path.join(__dirname, 'hoja.png');
  for (const [k, [left, top, width, height]] of Object.entries(MONEDAS)) {
    const { data, info } = await sharp(hoja).extract({ left, top, width, height }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width: w, height: h } = info;
    const fondo = new Uint8Array(w * h);
    const cola = [];
    const mira = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h || fondo[y * w + x]) return;
      const i = (y * w + x) * 4;
      if (!esPapel(data[i], data[i + 1], data[i + 2])) return;
      fondo[y * w + x] = 1; cola.push(x, y);
    };
    for (let x = 0; x < w; x++) { mira(x, 0); mira(x, h - 1); }
    for (let y = 0; y < h; y++) { mira(0, y); mira(w - 1, y); }
    while (cola.length) { const y = cola.pop(), x = cola.pop(); mira(x + 1, y); mira(x - 1, y); mira(x, y + 1); mira(x, y - 1); }
    // Se queda solo con las piezas grandes: así no sobreviven restos del rótulo de debajo
    const comp = new Int32Array(w * h), tam = [0];
    for (let y0 = 0; y0 < h; y0++) for (let x0 = 0; x0 < w; x0++) {
      if (fondo[y0 * w + x0] || comp[y0 * w + x0]) continue;
      const id = tam.length; let n = 0; const pila = [x0, y0]; comp[y0 * w + x0] = id;
      while (pila.length) {
        const y = pila.pop(), x = pila.pop(); n++;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && !fondo[yy * w + xx] && !comp[yy * w + xx]) { comp[yy * w + xx] = id; pila.push(xx, yy); } }
      }
      tam.push(n);
    }
    const mayor = Math.max(...tam);
    for (let i = 0; i < w * h; i++) if (!fondo[i] && tam[comp[i]] < mayor * 0.2) fondo[i] = 1;
    // Un píxel más de margen para no dejar el halo claro del borde
    const alfa = Buffer.alloc(w * h, 255);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let borra = fondo[y * w + x];
      if (!borra) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && fondo[yy * w + xx]) { borra = 1; break; } }
      if (borra) alfa[y * w + x] = 0;
    }
    const { data: suave, info: is } = await sharp(alfa, { raw: { width: w, height: h, channels: 1 } }).blur(0.7).raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < w * h; i++) data[i * 4 + 3] = suave[i * is.channels];
    // Recorte al dibujo, cuadrado con un poco de margen, y 192 px de lado
    const rgba = sharp(data, { raw: { width: w, height: h, channels: 4 } });
    const { data: d2, info: i2 } = await rgba.png().toBuffer({ resolveWithObject: true }).then(async (r) => ({ data: r.data, info: r.info }));
    const bb = await sharp(d2).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 }).toBuffer({ resolveWithObject: true });
    const lado = Math.max(bb.info.width, bb.info.height) + 8;
    await sharp(bb.data).resize(192, 192, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9 }).toFile(path.join(SALIDA, `${k}.png`));
    console.log(k, `${bb.info.width}×${bb.info.height}`, lado);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
