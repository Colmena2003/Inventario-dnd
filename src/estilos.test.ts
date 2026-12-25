// Los fallos de estilo que la dueña ha visto más de una vez, para que no vuelvan. Las clases son globales y cada pantalla
// carga su CSS al abrirse, así que un choque de nombres solo se ve según por dónde se haya pasado antes.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const CSS = readdirSync('src/styles').filter((f) => f.endsWith('.css'));
const limpio = (f: string) => readFileSync(`src/styles/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Reglas de un CSS: sus selectores, uno a uno, y su cuerpo (lo de @media cuenta igual). */
function reglas(f: string): { sel: string; cuerpo: string }[] {
  return [...limpio(f).replace(/@(media|container|supports)[^{]*\{/g, ' ').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .flatMap(([, s, cuerpo]) => s.replace(/\([^)]*\)/g, '()').split(',').map((x) => ({ sel: x.trim(), cuerpo })));
}

/** Archivos de la misma pantalla, que se reparten a propósito las mismas clases. */
const ZONAS = [['ficha.css', 'fichaPestanas.css', 'rasgos.css', 'individual.css'], ['mesa.css', 'hud.css', 'barraMano.css', 'hudInfo.css', 'app.css']];
const zona = (f: string) => { const i = ZONAS.findIndex((z) => z.includes(f)); return i < 0 ? f : `zona ${i}`; };

const tsx = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? tsx(`${dir}/${d.name}`) : /\.tsx?$/.test(d.name) && !/\.test\./.test(d.name) ? [`${dir}/${d.name}`] : []));

describe('Los estilos no se pisan', () => {
  it('ninguna clase suelta se define en dos zonas distintas', () => {
    const donde = new Map<string, Set<string>>();
    for (const f of CSS) for (const { sel } of reglas(f)) if (/^\.[A-Za-z][\w-]*$/.test(sel)) donde.set(sel, (donde.get(sel) ?? new Set()).add(f));
    const chocan = [...donde].filter(([, fs]) => new Set([...fs].map(zona)).size > 1).map(([c, fs]) => `${c}: ${[...fs].join(', ')}`);
    expect(chocan).toEqual([]);
  });

  it('las esquinas de los marcos (.cn.tl, .tr, .bl, .br) no comparten nombre con otra pieza', () => {
    // «.br» era también el grupo de botones del Compendio: a todas las esquinas de abajo les salía una caja opaca
    const sueltas = CSS.flatMap((f) => reglas(f).filter(({ sel }) => /^\.(tl|tr|bl|br)$/.test(sel)).map(({ sel }) => `${f}: ${sel}`));
    expect(sueltas).toEqual([]);
  });

  it('los iconos pegados al token no dependen del zoom', () => {
    // Van en .mf-encima (CapaFichas.tsx), en px de un token de 120 que se escalan con él. Ver .claude/rules/mesa.md
    const PEGADOS = /^\.(mf-encima|mf-ins|mf-luzbtn|mf-candado|mf-alto|mf-sello|token-ca)\b/;
    const malas = CSS.flatMap((f) => reglas(f).filter(({ sel, cuerpo }) => PEGADOS.test(sel) && /var\(--iz?\b|var\(--z\b/.test(cuerpo)).map(({ sel }) => `${f}: ${sel}`));
    expect(malas).toEqual([]);
    expect(limpio('mesa.css')).toMatch(/\.mf-encima \{ --iz: 1;/);
  });

  it('nada mide su alto en vh: el lienzo va escalado, se usa --alto', () => {
    const malas = CSS.filter((f) => f !== 'critico.css').flatMap((f) => reglas(f).filter(({ cuerpo }) => /\d(vh|dvh)\b/.test(cuerpo)).map(({ sel }) => `${f}: ${sel}`));
    expect(malas).toEqual([]);
  });

  it('ninguna animación se define dos veces: la última pisa a las demás en toda la web', () => {
    // «latido» era a la vez el punto de «Conectando…» y el de las novedades: el primero dejó de parpadear
    const vistas = CSS.flatMap((f) => [...limpio(f).matchAll(/@keyframes\s+([\w-]+)/g)].map(([, n]) => n));
    expect(vistas.filter((n, i) => vistas.indexOf(n) !== i)).toEqual([]);
  });

  it('nada difumina lo que tiene detrás: con el lienzo escalado, el fondo salía repetido en espejo', () => {
    expect(CSS.flatMap((f) => reglas(f).filter(({ cuerpo }) => /backdrop-filter/.test(cuerpo)).map(({ sel }) => `${f}: ${sel}`))).toEqual([]);
  });

  it('los botones con texto llevan las esquinas cortadas: ni píldoras ni una medida propia', () => {
    // Había píldoras de una docena de medidas. La forma es --corte / --corte-s con corner-shape: bevel (sistema.css)
    const SUELTOS = ['.ec-icono']; // el recuadro de un icono, no un botón con texto
    const malas = CSS.flatMap((f) => reglas(f).filter(({ sel, cuerpo }) => {
      const radio = Number(cuerpo.match(/border-radius:\s*(\d+)px/)?.[1] ?? 0);
      const boton = /cursor:\s*pointer/.test(cuerpo) || /\.(btn|chip|pbtn)(\.[\w-]+)*$/.test(sel);
      const sinCortar = /border-radius:\s*var\(--corte/.test(cuerpo) && !/corner-shape:\s*bevel/.test(cuerpo);
      return !SUELTOS.includes(sel) && ((boton && radio >= 9) || sinCortar);
    }).map(({ sel }) => `${f}: ${sel}`));
    expect(malas).toEqual([]);
  });

  it('cada botón .btn dice de qué tipo es: sin tipo, el navegador lo pinta blanco', () => {
    const TIPOS = /(^|\s)(pri|sec|peligro|peligro-sec|comer|pv-dano|pv-cura|vida-poner-temp)(\s|$)/;
    const malos = tsx('src/ui').flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/className=(?:"|\{`)(btn(?![-\w])[^"`]*)/g)].map((m) => m[1]).filter((c) => !c.includes('${') && !TIPOS.test(c)).map((c) => `${f}: ${c}`));
    expect(malos).toEqual([]);
  });

  it('nadie abre las ventanitas del navegador (confirm, alert, prompt): se pregunta con preguntar()', () => {
    const malos = tsx('src').filter((f) => /(^|[^\w.:])(window\.)?(confirm|alert|prompt)\(/m.test(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')));
    expect(malos).toEqual([]);
  });
});
