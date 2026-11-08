// Genera el encargo de iconos para ChatGPT (instrucciones, calibración, prompt base y 24 hojas de 16 emblemas) en
// encargo.html, junto a este archivo. Para el PDF: abrirlo con Edge o Chrome en modo headless con --print-to-pdf.
//   node scripts/iconos/encargo/encargo.cjs
const fs = require('fs');
const path = require('path');
const desc = require('./descripciones.cjs');

const POR_HOJA = 16;
const REF = 'https://bdbdfjjblbpxsnweetcu.supabase.co/storage/v1/object/public/imagenes/compendio/conjuros/';
const refs = ['fireball', 'cure-wounds', 'hold-person', 'shield-spell', 'misty-step', 'bless', 'lightning-bolt'];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Excepciones a mano, cuando el color de su daño o escuela no le pega.
const COLOR = {
  Druidcraft: 'nature green', 'Speak with Plants': 'nature green', 'Locate Animals or Plants': 'nature green', Awaken: 'nature green', 'Commune with Nature': 'nature green',
  'Tree Stride': 'nature green', 'Transport via Plants': 'nature green', 'Wither and Bloom': 'nature green', 'Druid Grove': 'nature green', 'Wrath of Nature': 'nature green', 'Summon Plant': 'nature green',
  'Water Breathing': 'icy cyan', 'Water Walk': 'icy cyan', 'Control Water': 'icy cyan', 'Shape Water': 'icy cyan', 'Tidal Wave': 'icy cyan', 'Wall of Water': 'icy cyan', 'Watery Sphere': 'icy cyan', Maelstrom: 'icy cyan', Tsunami: 'icy cyan',
  'Sorcerous Burst': 'chaotic magenta', 'Chaos Bolt': 'chaotic magenta', 'Spare the Dying': 'soft white', 'Raise Dead': 'radiant gold', Resurrection: 'radiant gold', 'True Resurrection': 'radiant gold',
  'Power Word Heal': 'healing emerald', 'Mass Heal': 'healing emerald', Regenerate: 'healing emerald', 'Aura of Vitality': 'healing emerald', 'Healing Spirit': 'healing emerald', 'Arcane Vigor': 'healing emerald',
  Fly: 'sky blue', Gust: 'sky blue', 'Wind Wall': 'sky blue', 'Control Winds': 'sky blue', 'Warding Wind': 'sky blue', Whirlwind: 'sky blue', 'Investiture of Wind': 'sky blue',
  Elementalism: 'four elemental colours, one per swirl',
};

// Un color por conjuro: el de su daño si lo tiene; si no, el de su escuela.
const POR_DANO = {
  fuego: 'fiery orange', frío: 'icy cyan', relámpago: 'electric blue', trueno: 'electric blue', ácido: 'acid green', veneno: 'toxic green',
  necrótico: 'sickly pale green', radiante: 'radiant gold', psíquico: 'psychic violet', fuerza: 'arcane blue',
  contundente: 'earthy amber', perforante: 'steel silver', cortante: 'steel silver',
};
const POR_ESCUELA = {
  Abjuración: 'protective silver blue', Adivinación: 'mystic teal', Conjuración: 'arcane gold', Encantamiento: 'charm pink',
  Evocación: 'fiery orange', Ilusión: 'illusion purple', Nigromancia: 'sickly pale green', Transmutación: 'warm amber',
};
const datos = new Map(fs.readFileSync(path.join(__dirname, 'sin-icono.txt'), 'utf8').trim().split('\n').map((l) => {
  const [, nombre, , escuela, danos] = l.split('|');
  return [nombre, COLOR[nombre] ?? POR_DANO[(danos || '').split('/')[0]] ?? POR_ESCUELA[escuela] ?? 'arcane blue'];
}));

const BASE = `You are drawing spell icons for a Dungeons & Dragons tabletop app. They must look like they belong to the same set as the reference icons I attached.

Generate ONE square image (1536 × 1536 px) with exactly 16 icons in a strict 4 × 4 grid.

Grid rules:
- 4 columns × 4 rows of equal square cells. Icon 1 is top-left, then left to right, row by row; icon 16 is bottom-right.
- Each icon stays fully inside its own cell. Nothing crosses into a neighbouring cell.
- No text, letters, numbers, labels or watermarks anywhere.

Style (identical for every icon):
- Minimalist spell emblem made ONLY of a few thick calligraphic brush strokes with tapered, whip-like ends. Line art, nothing else.
- Each stroke is a glowing line: a bright pale core inside the stroke, the saturated colour at its edges, and a very thin, faint halo that hugs the stroke (a few pixels at most).
- The space between strokes stays pure black. NEVER fill the shape: no coloured blob, no solid silhouette, no shading, no colour wash or cloud of colour behind or around the strokes.
- One colour family per icon (given in the list). No other colours.
- Clean glow. No grain, no chalk, no paper or canvas texture.
- One bold central symbol filling about 70% of the cell. Abstract and emblematic, like a heraldic sign. No realistic hands, faces, bodies or scenery.
- Solid pure black background (#000000) filling the whole image, behind every icon. NEVER white, NEVER transparent, NEVER a checkerboard.
- No frame and no coloured border around the cell.
- Never draw an icon in white or light grey only: every icon must be clearly coloured.

The 16 spells (number — spell — emblem to draw — colour):`;

const CALIBRAR = `Before we start: look carefully at the reference icons I attached.
1. Describe their visual style in detail: stroke shape and thickness, how the glow works, colours, background, how much of the tile the symbol fills, and level of detail.
2. Then redraw 4 of them (Fireball, Cure Wounds, Bless, Lightning Bolt) as one image with a 2 × 2 grid, following that description as closely as you can: only glowing brush strokes on a pure black background, with no filled coloured shape or colour wash behind the strokes. No text in the image.`;

const hojas = [];
for (let i = 0; i < desc.length; i += POR_HOJA) hojas.push(desc.slice(i, i + POR_HOJA).map((d, j) => ({ n: i + j + 1, nombre: d[0], que: d[1], color: datos.get(d[0]) })));

const hojaHtml = (h, k) => {
  const num = String(k + 1).padStart(2, '0');
  const lista = h.map((x, j) => `${j + 1}. ${x.nombre} — ${x.que} — ${x.color}`).join('\n');
  const vacias = POR_HOJA - h.length;
  const extra = vacias ? `\n\nThis sheet has only ${h.length} spells: leave the remaining ${vacias} cells (after icon ${h.length}) completely empty and black.` : '';
  return `<section class="hoja">
  <h2>Hoja ${num} <small>iconos ${h[0].n}–${h[h.length - 1].n} · guárdala como <b>hoja-${num}.png</b></small></h2>
  <pre>${esc(`Sheet ${num}.\n${lista}${extra}`)}</pre>
</section>`;
};

const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Encargo de iconos de conjuros</title>
<style>
@page { size: A4; margin: 16mm 15mm; }
body { font: 11pt/1.45 Georgia, serif; color: #2a2118; }
h1 { font: 700 24pt Georgia, serif; color: #5a3b12; margin: 0 0 4pt; }
h2 { font: 700 15pt Georgia, serif; color: #5a3b12; border-bottom: 1.5pt solid #b08a4a; padding-bottom: 3pt; margin: 0 0 8pt; }
h2 small { font: 400 9.5pt Georgia, serif; color: #6d5a40; margin-left: 6pt; }
.sub { color: #6d5a40; margin: 0 0 14pt; }
ol li { margin: 0 0 5pt; }
pre { white-space: pre-wrap; font: 9.4pt/1.42 Consolas, 'Courier New', monospace; background: #f6efe1; border: 1pt solid #d9c7a3; border-radius: 4pt; padding: 9pt 11pt; margin: 0; }
.hoja { page-break-inside: avoid; margin: 0 0 16pt; }
.refs { display: flex; gap: 8pt; margin: 6pt 0 0; }
.refs img { width: 52pt; height: 52pt; border-radius: 6pt; background: #111; }
.salto { page-break-before: always; }
.nota { font-size: 10pt; background: #fbf6ea; border-left: 3pt solid #b08a4a; padding: 6pt 10pt; margin: 10pt 0; }
</style></head><body>
<h1>Encargo de iconos de conjuros</h1>
<p class="sub">${desc.length} conjuros sin icono · ${hojas.length} hojas de 16 · primero los 187 de los manuales básicos (de truco a nivel 9) y después los de los demás libros</p>

<h2>Cómo usarlo</h2>
<ol>
<li><b>Todo en el mismo chat de ChatGPT</b>, de principio a fin: así recuerda el estilo.</li>
<li>Adjunta los 7 iconos de referencia de la carpeta <b>fuentes/iconos/referencias</b> (son los de abajo) y pega el texto de <b>Paso 1 · Calibrar</b>.</li>
<li>Mira los 4 iconos que redibuje. Si no se parecen a los de BG3, dile qué falla (por ejemplo: «trazos más gruesos, sin textura, más brillo blanco en el centro») y que lo repita. No sigas hasta que se parezcan.</li>
<li>Luego, en cada mensaje: el <b>prompt base</b> y, justo debajo, el bloque de <b>una sola hoja</b>.</li>
<li>Comprueba que salen 16 iconos en una rejilla de 4 × 4, sin texto y en el orden de la lista. Guarda la imagen con el nombre que pone la hoja (<b>hoja-01.png</b>…) en <b>fuentes/iconos/</b>.</li>
<li>Cuando una hoja te guste, adjúntala también en los mensajes siguientes como referencia de estilo.</li>
</ol>
<p class="nota">Si algún icono sale mal, apunta su número: lo pediremos suelto. Mientras tanto, ese conjuro usará el emblema de su escuela.</p>
<p><b>Iconos de referencia</b> (estilo actual de la app):</p>
<div class="refs">${refs.map((r) => `<img src="${REF}${r}.webp">`).join('')}</div>

<div class="salto"></div>
<h2>Paso 1 · Calibrar <small>solo una vez, al principio, con las referencias adjuntas</small></h2>
<pre>${esc(CALIBRAR)}</pre>

<h2 style="margin-top:18pt">Prompt base <small>cópialo entero en cada mensaje, antes de la hoja</small></h2>
<pre>${esc(BASE)}</pre>

<div class="salto"></div>
${hojas.map(hojaHtml).join('\n')}
</body></html>`;

fs.writeFileSync(path.join(__dirname, 'encargo.html'), html);
console.log(hojas.length, 'hojas,', [...datos.values()].length, 'colores');
