// La escena del escaparate (fase 2; hoja diseno/Tiendas.dc.html, tableros 1-3): el fondo de cada diseño, el hueco del
// vendedor con su imagen (o sus iniciales: no se dibujan personas, decidido por la dueña) y las zonas que se pulsan para
// ver cada categoría. Dibujos provisionales en SVG hasta que haya ilustraciones (las medidas están en la hoja).
import type { CSSProperties, ReactNode } from 'react';
import { type CategoriaTienda, type DisenoTienda, type Vendedor } from '../../domain/tiendas';

export type Zona = CategoriaTienda | 'trastienda';
interface Geo { zona: Zona; nombre: string; x: number; y: number; w: number; h: number }

/** Tamaño del dibujo de cada diseño. */
export const LIENZO: Record<DisenoTienda, { w: number; h: number }> = { taller: { w: 1180, h: 700 }, mercado: { w: 1180, h: 700 }, torre: { w: 1872, h: 560 } };

const ZONAS: Record<DisenoTienda, Geo[]> = {
  taller: [
    { zona: 'marciales', nombre: 'Armero', x: 40, y: 130, w: 230, h: 400 },
    { zona: 'sencillas', nombre: 'Estante de dagas', x: 290, y: 80, w: 200, h: 115 },
    { zona: 'armaduras', nombre: 'Armadura y escudo', x: 780, y: 196, w: 160, h: 360 },
    { zona: 'pociones', nombre: 'Frascos', x: 750, y: 104, w: 220, h: 86 },
    { zona: 'equipo', nombre: 'Cofre', x: 60, y: 560, w: 210, h: 132 },
    { zona: 'trastienda', nombre: 'Puerta · trastienda', x: 990, y: 166, w: 170, h: 400 },
  ],
  mercado: [
    { zona: 'marciales', nombre: 'Lanzas y armas', x: 40, y: 140, w: 160, h: 450 },
    { zona: 'sencillas', nombre: 'Tablero de dagas', x: 222, y: 162, w: 176, h: 166 },
    { zona: 'armaduras', nombre: 'Maniquí y escudo', x: 940, y: 196, w: 196, h: 380 },
    { zona: 'pociones', nombre: 'Frascos', x: 660, y: 404, w: 236, h: 76 },
    { zona: 'equipo', nombre: 'Baúl', x: 930, y: 556, w: 220, h: 140 },
    { zona: 'trastienda', nombre: 'Cortina · trastienda', x: 694, y: 146, w: 196, h: 250 },
  ],
  torre: [
    { zona: 'marciales', nombre: 'Panoplia', x: 60, y: 120, w: 250, h: 330 },
    { zona: 'sencillas', nombre: 'Vitrina de dagas', x: 330, y: 330, w: 200, h: 150 },
    { zona: 'armaduras', nombre: 'Armadura y escudo', x: 1250, y: 150, w: 190, h: 380 },
    { zona: 'pociones', nombre: 'Alambiques', x: 1640, y: 70, w: 210, h: 200 },
    { zona: 'equipo', nombre: 'Arcón', x: 1640, y: 400, w: 210, h: 140 },
    { zona: 'trastienda', nombre: 'Puerta rúnica · trastienda', x: 1460, y: 140, w: 160, h: 400 },
  ],
};

/** El nombre de la zona de cada categoría en un diseño (para el título del panel del género). */
export const nombreZona = (d: DisenoTienda, z: Zona) => ZONAS[d].find((g) => g.zona === z)?.nombre ?? '';

/** El hueco del vendedor de cada diseño: su forma (arco o cuadro) y la caja donde se encaja la imagen. */
const HUECO: Record<DisenoTienda, { d: string; x: number; y: number; w: number; h: number; fondo: string }> = {
  taller: { d: 'M470 470V280a120 120 0 0 1 240 0v190z', x: 470, y: 160, w: 240, h: 310, fondo: '#1a130d' },
  mercado: { d: 'M410 250h220v220H410z', x: 410, y: 250, w: 220, h: 220, fondo: '#1a1316' },
  torre: { d: 'M820 440V330a115 115 0 0 1 230 0v110z', x: 820, y: 215, w: 230, h: 225, fondo: '#10131c' },
};

const iniciales = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toLocaleUpperCase('es')).join('');

function Fondo({ diseno }: { diseno: DisenoTienda }): ReactNode {
  switch (diseno) {
    case 'taller': return (
      <>
      <defs>
      <pattern id="stoneA" width="120" height="60" patternUnits="userSpaceOnUse"><rect width="120" height="60" fill="#2a231c"></rect><path d="M0 30h120M60 0v30M0 30v30M120 30v30M30 30v30M90 30v30" stroke="#1a1510" strokeWidth="3"></path><path d="M60 0v30" stroke="#1a1510" strokeWidth="3"></path></pattern>
      <radialGradient id="fireA" cx="50%" cy="60%" r="65%"><stop offset="0" stopColor="#ffb357" stopOpacity=".32"></stop><stop offset="1" stopColor="#000" stopOpacity="0"></stop></radialGradient>
      <linearGradient id="woodA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6b4526"></stop><stop offset="1" stopColor="#3a2414"></stop></linearGradient>
      </defs>
      <rect width="1180" height="700" fill="url(#stoneA)"></rect>
      <rect width="1180" height="700" fill="url(#fireA)"></rect>
      <rect y="0" width="1180" height="40" fill="#24170d"></rect>
      <rect x="0" y="34" width="1180" height="14" fill="#4a2f19"></rect>
      <rect x="0" y="560" width="1180" height="140" fill="#2c1c10"></rect>
      <path d="M0 600h1180M0 645h1180" stroke="#1d120a" strokeWidth="3"></path>
      <rect x="50" y="140" width="210" height="16" fill="url(#woodA)"></rect><rect x="50" y="500" width="210" height="16" fill="url(#woodA)"></rect>
      <rect x="50" y="140" width="14" height="380" fill="#4a2f19"></rect><rect x="246" y="140" width="14" height="380" fill="#4a2f19"></rect>
      <g stroke="#c9c2b2" strokeWidth="6" strokeLinecap="round"><path d="M95 170v300"></path><path d="M140 160v310"></path><path d="M215 170v300"></path></g>
      <g fill="#8a6a3c"><rect x="83" y="440" width="24" height="8"></rect><rect x="128" y="440" width="24" height="8"></rect><rect x="203" y="440" width="24" height="8"></rect></g>
      <path d="M178 175v290M165 190c-20 10-20 50 13 60" stroke="#b8b0a0" strokeWidth="6" fill="none"></path>
      <rect x="300" y="170" width="180" height="12" fill="url(#woodA)"></rect>
      <g stroke="#d4cdbd" strokeWidth="4" strokeLinecap="round"><path d="M330 100v60M370 95v65M410 100v60M450 105v55"></path></g>
      <g stroke="#7a5530" strokeWidth="5"><path d="M322 120h16M362 115h16M402 120h16M442 125h16"></path></g>
      <rect x="760" y="170" width="200" height="12" fill="url(#woodA)"></rect>
      <g><circle cx="790" cy="150" r="17" fill="#b23a3a" opacity=".85"></circle><rect x="784" y="118" width="12" height="18" fill="#cfc8ba"></rect>
      <circle cx="840" cy="152" r="15" fill="#3a8a4a" opacity=".85"></circle><rect x="835" y="124" width="10" height="16" fill="#cfc8ba"></rect>
      <rect x="872" y="126" width="26" height="42" rx="4" fill="#4a6fb8" opacity=".85"></rect>
      <circle cx="930" cy="152" r="15" fill="#9a5ad0" opacity=".85"></circle><rect x="925" y="124" width="10" height="16" fill="#cfc8ba"></rect></g>
      <rect x="852" y="230" width="10" height="320" fill="#4a2f19"></rect>
      <path d="M800 260h114l-10 130H810z" fill="#8f949a" stroke="#50555b" strokeWidth="3"></path>
      <circle cx="857" cy="228" r="26" fill="#7d8288" stroke="#50555b" strokeWidth="3"></circle>
      <path d="M790 420h50v80l-25 22-25-22z" fill="#7a3324" stroke="#c69b48" strokeWidth="3"></path>
      <rect x="820" y="540" width="76" height="14" fill="#3a2414"></rect>
      <path d="M1000 560V250a75 75 0 0 1 150 0v310z" fill="#3b2414" stroke="#1a0f07" strokeWidth="6"></path>
      <path d="M1037 560V240M1075 560V180M1113 560V240" stroke="#2a1a0d" strokeWidth="4"></path>
      <circle cx="1128" cy="400" r="7" fill="#c69b48"></circle>
      <rect x="1052" y="330" width="46" height="34" rx="3" fill="#1a0f07" stroke="#c69b48" strokeWidth="2"></rect>
      <rect x="300" y="470" width="660" height="26" fill="#7a5230"></rect>
      <rect x="310" y="496" width="640" height="150" fill="url(#woodA)"></rect>
      <path d="M310 540h640M310 590h640" stroke="#2a1a0d" strokeWidth="3"></path>
      <path d="M70 600h190v85H70z" fill="#5a3a1f" stroke="#1a0f07" strokeWidth="4"></path>
      <path d="M70 600c0-40 190-40 190 0z" fill="#6b4526" stroke="#1a0f07" strokeWidth="4"></path>
      <path d="M70 620h190" stroke="#c69b48" strokeWidth="5"></path><rect x="155" y="610" width="20" height="24" fill="#c69b48"></rect>
      </>
    );
    case 'mercado': return (
      <>
      <defs>
      <linearGradient id="skyB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b2a46"></stop><stop offset="1" stopColor="#6a4a5a"></stop></linearGradient>
      <linearGradient id="clothB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b2a3e"></stop><stop offset="1" stopColor="#241826"></stop></linearGradient>
      <radialGradient id="lampB" cx="50%" cy="30%" r="60%"><stop offset="0" stopColor="#ffcf7a" stopOpacity=".35"></stop><stop offset="1" stopColor="#000" stopOpacity="0"></stop></radialGradient>
      <pattern id="stripeB" width="80" height="10" patternUnits="userSpaceOnUse"><rect width="40" height="10" fill="#8e2c26"></rect><rect x="40" width="40" height="10" fill="#e8d7b0"></rect></pattern>
      </defs>
      <rect width="1180" height="700" fill="url(#skyB)"></rect>
      <rect x="20" y="120" width="1140" height="460" fill="url(#clothB)"></rect>
      <rect width="1180" height="700" fill="url(#lampB)"></rect>
      <rect x="0" y="0" width="1180" height="120" fill="url(#stripeB)"></rect>
      <path d="M0 120q40 34 80 0q40 34 80 0q40 34 80 0q40 34 80 0q40 34 80 0q40 34 80 0q40 34 80 0q40 34 80 0q40 34 80 0q40 34 80 0q40 34 80 0q40 34 80 0q40 34 80 0q40 34 80 0q40 34 80 0v-4H0z" fill="#8e2c26"></path>
      <rect x="14" y="100" width="18" height="600" fill="#5a3a1f"></rect><rect x="1148" y="100" width="18" height="600" fill="#5a3a1f"></rect>
      <rect x="0" y="600" width="1180" height="100" fill="#3a3330"></rect>
      <path d="M0 640h1180M0 680h1180M120 600v100M320 600v100M560 600v100M820 600v100M1040 600v100" stroke="#24201d" strokeWidth="3"></path>
      <path d="M590 140v30" stroke="#1a0f07" strokeWidth="3"></path><rect x="575" y="170" width="30" height="40" fill="#ffcf7a" stroke="#1a0f07" strokeWidth="3"></rect>
      <rect x="50" y="430" width="140" height="150" rx="16" fill="#6b4526" stroke="#2a1a0d" strokeWidth="4"></rect>
      <path d="M50 470h140M50 540h140" stroke="#2a1a0d" strokeWidth="5"></path>
      <g stroke="#b8a888" strokeWidth="5"><path d="M80 440V170M120 440V150M160 440V190"></path></g>
      <path d="M80 170l-10 30h20zM120 150l-10 30h20z" fill="#cfc8ba"></path><path d="M150 190c-25 0-30 40 10 50" fill="none" stroke="#cfc8ba" strokeWidth="6"></path>
      <rect x="230" y="170" width="160" height="150" fill="#5a3a1f" stroke="#2a1a0d" strokeWidth="4"></rect>
      <g stroke="#d4cdbd" strokeWidth="4" strokeLinecap="round"><path d="M260 190v60M300 190v60M340 190v60M280 270l40 30"></path></g>
      <rect x="700" y="160" width="180" height="230" fill="#5b2a3a"></rect>
      <path d="M700 160v230M730 160v230M760 160v230M790 160v230M820 160v230M850 160v230" stroke="#3a1824" strokeWidth="5"></path>
      <rect x="694" y="150" width="192" height="12" fill="#c69b48"></rect>
      <rect x="1012" y="250" width="10" height="320" fill="#4a2f19"></rect>
      <path d="M955 270h124l-14 150H969z" fill="#6b4a2a" stroke="#2a1a0d" strokeWidth="3"></path>
      <path d="M955 300h124M960 340h116M964 380h108" stroke="#c69b48" strokeWidth="3"></path>
      <circle cx="1017" cy="232" r="28" fill="#4a2f19"></circle>
      <circle cx="1085" cy="470" r="40" fill="#5a3a1f" stroke="#c9c2b2" strokeWidth="5"></circle>
      <rect x="380" y="470" width="540" height="18" fill="#8a6a3c"></rect>
      <rect x="390" y="488" width="520" height="130" fill="#e8d7b0"></rect>
      <path d="M390 488q65 40 130 0q65 40 130 0q65 40 130 0q65 40 130 0v130H390z" fill="#2f5a46"></path>
      <circle cx="690" cy="448" r="18" fill="#3a8a4a" opacity=".9"></circle><rect x="684" y="414" width="12" height="18" fill="#cfc8ba"></rect>
      <circle cx="740" cy="452" r="14" fill="#b23a3a" opacity=".9"></circle><rect x="735" y="424" width="10" height="16" fill="#cfc8ba"></rect>
      <rect x="770" y="420" width="24" height="46" rx="4" fill="#9a5ad0" opacity=".9"></rect>
      <circle cx="830" cy="450" r="16" fill="#4a6fb8" opacity=".9"></circle><rect x="825" y="420" width="10" height="16" fill="#cfc8ba"></rect>
      <circle cx="870" cy="452" r="13" fill="#d8a63a" opacity=".9"></circle>
      <path d="M940 610h200v80H940z" fill="#4a3a6a" stroke="#1a0f07" strokeWidth="4"></path>
      <path d="M940 610l20-50h160l20 50z" fill="#5b4a7d" stroke="#1a0f07" strokeWidth="4"></path>
      <path d="M940 630h200" stroke="#c69b48" strokeWidth="5"></path>
      </>
    );
    case 'torre': return (
      <>
      <defs>
      <pattern id="stoneC" width="96" height="48" patternUnits="userSpaceOnUse"><rect width="96" height="48" fill="#1d2230"></rect><path d="M0 24h96M48 0v24M24 24v24M72 24v24" stroke="#121520" strokeWidth="3"></path></pattern>
      <radialGradient id="moonC" cx="50%" cy="20%" r="70%"><stop offset="0" stopColor="#9fb8ff" stopOpacity=".18"></stop><stop offset="1" stopColor="#000" stopOpacity="0"></stop></radialGradient>
      <radialGradient id="candleC" cx="50%" cy="70%" r="45%"><stop offset="0" stopColor="#ffc870" stopOpacity=".22"></stop><stop offset="1" stopColor="#000" stopOpacity="0"></stop></radialGradient>
      <linearGradient id="woodC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4a3428"></stop><stop offset="1" stopColor="#241812"></stop></linearGradient>
      </defs>
      <rect width="1872" height="560" fill="url(#stoneC)"></rect>
      <rect width="1872" height="560" fill="url(#moonC)"></rect>
      <rect width="1872" height="560" fill="url(#candleC)"></rect>
      <g fill="#2c3a5c" stroke="#0e1018" strokeWidth="6"><path d="M640 300V120a60 60 0 0 1 120 0v180z"></path><path d="M1110 300V120a60 60 0 0 1 120 0v180z"></path></g>
      <g stroke="#0e1018" strokeWidth="4"><path d="M700 60v240M640 190h120M1170 60v240M1110 190h120"></path></g>
      <g><rect x="790" y="40" width="290" height="250" fill="url(#woodC)"></rect>
      <path d="M790 100h290M790 160h290M790 220h290" stroke="#140d09" strokeWidth="6"></path>
      <g fill="#6a2a2a"><rect x="800" y="60" width="14" height="40"></rect><rect x="850" y="120" width="12" height="40"></rect><rect x="930" y="180" width="16" height="40"></rect><rect x="1010" y="64" width="14" height="36"></rect></g>
      <g fill="#2a4a6a"><rect x="816" y="64" width="12" height="36"></rect><rect x="900" y="124" width="14" height="36"></rect><rect x="980" y="184" width="12" height="36"></rect><rect x="1040" y="120" width="14" height="40"></rect></g>
      <g fill="#6a5a2a"><rect x="832" y="58" width="16" height="42"></rect><rect x="880" y="182" width="14" height="38"></rect><rect x="960" y="62" width="14" height="38"></rect><rect x="1056" y="180" width="12" height="40"></rect></g></g>
      <rect x="0" y="470" width="1872" height="90" fill="#151820"></rect>
      <path d="M90 130h190v260l-95 50-95-50z" fill="#3a1e2a" stroke="#c69b48" strokeWidth="3"></path>
      <g stroke="#cfd3da" strokeWidth="6" strokeLinecap="round"><path d="M110 160l150 200M260 160L110 360"></path></g>
      <path d="M185 150v240" stroke="#b8b0a0" strokeWidth="5"></path><path d="M170 150h30l-15-24z" fill="#cfd3da"></path>
      <rect x="345" y="340" width="170" height="130" fill="#1c2a34" stroke="#8fa6b8" strokeWidth="3" opacity=".9"></rect>
      <path d="M345 380h170" stroke="#8fa6b8" strokeWidth="2"></path>
      <g stroke="#d4cdbd" strokeWidth="4" strokeLinecap="round"><path d="M370 360h40M430 362h40M380 420h50M450 425h40"></path></g>
      <rect x="355" y="470" width="150" height="20" fill="url(#woodC)"></rect>
      <rect x="660" y="440" width="560" height="24" fill="#5a6070"></rect>
      <rect x="676" y="464" width="528" height="96" fill="#3a3f4c"></rect>
      <path d="M676 500h528" stroke="#262a33" strokeWidth="3"></path>
      <circle cx="720" cy="430" r="8" fill="#ffd27a"></circle><rect x="714" y="430" width="12" height="12" fill="#e8e0cc"></rect>
      <circle cx="1170" cy="430" r="8" fill="#ffd27a"></circle><rect x="1164" y="430" width="12" height="12" fill="#e8e0cc"></rect>
      <rect x="1340" y="210" width="10" height="300" fill="#2a2018"></rect>
      <path d="M1285 230h120l-12 140h-96z" fill="#7d8494" stroke="#3a3f4c" strokeWidth="3"></path>
      <circle cx="1345" cy="204" r="26" fill="#6d7484" stroke="#3a3f4c" strokeWidth="3"></circle>
      <path d="M1265 400h56v70l-28 24-28-24z" fill="#2a3a6a" stroke="#c69b48" strokeWidth="3"></path>
      <path d="M1470 530V250a70 70 0 0 1 140 0v280z" fill="#20283a" stroke="#0e1018" strokeWidth="6"></path>
      <g fill="none" stroke="#7fa8ff" strokeWidth="2" opacity=".8"><circle cx="1540" cy="300" r="26"></circle><path d="M1540 274v52M1514 300h52M1500 380l80 0M1505 420l70 0"></path></g>
      <rect x="1650" y="250" width="200" height="12" fill="url(#woodC)"></rect><rect x="1650" y="160" width="200" height="12" fill="url(#woodC)"></rect>
      <g><circle cx="1690" cy="232" r="16" fill="#3a8a6a" opacity=".85"></circle><circle cx="1740" cy="236" r="12" fill="#9a5ad0" opacity=".85"></circle><rect x="1772" y="208" width="20" height="40" rx="4" fill="#4a6fb8" opacity=".85"></rect><circle cx="1820" cy="234" r="14" fill="#b23a3a" opacity=".85"></circle>
      <path d="M1680 158v-50h10v30c20 0 30 10 30 20z" fill="#8fa6b8" opacity=".8"></path><circle cx="1790" cy="140" r="18" fill="#d8a63a" opacity=".7"></circle></g>
      <path d="M1660 440h180v90h-180z" fill="#2a2420" stroke="#0e1018" strokeWidth="4"></path>
      <path d="M1660 440c0-36 180-36 180 0z" fill="#3a302a" stroke="#0e1018" strokeWidth="4"></path>
      <path d="M1700 420v110M1800 420v110M1660 470h180" stroke="#7d8494" strokeWidth="6"></path>
      </>
    );
  }
}

function Hueco({ diseno, vendedor }: { diseno: DisenoTienda; vendedor?: Vendedor }) {
  const h = HUECO[diseno];
  const id = `esc-hueco-${diseno}`;
  return (
    <g>
      <clipPath id={id}><path d={h.d} /></clipPath>
      <path d={h.d} fill={h.fondo} />
      {vendedor?.imagenUrl
        ? <image href={vendedor.imagenUrl} x={h.x} y={h.y} width={h.w} height={h.h} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} />
        : <text x={h.x + h.w / 2} y={h.y + h.h * 0.62} textAnchor="middle" fill="#5e4c2c" fontFamily="Cinzel, serif" fontSize={h.w / 3.4} fontWeight={600}>{iniciales(vendedor?.nombre ?? '')}</text>}
      <path d={h.d} fill="none" stroke="#c69b48" strokeWidth="4" />
    </g>
  );
}

export function Escena({ diseno, vendedor, cuantos, activa, trastienda, onZona, children }: {
  diseno: DisenoTienda; vendedor?: Vendedor;
  /** Cuántos objetos hay de cada categoría: una zona sin ninguno no se puede pulsar. */
  cuantos: Record<CategoriaTienda, number>;
  activa: Zona | null;
  /** Si la tienda tiene trastienda: su puerta se puede pulsar y dice el requisito. */
  trastienda?: { texto: string };
  onZona: (z: Zona) => void;
  children?: ReactNode;
}) {
  const L = LIENZO[diseno];
  const pc = (v: number, t: number) => `${(v / t) * 100}%`;
  return (
    <div className={`esc-escena d-${diseno}`} style={{ aspectRatio: `${L.w} / ${L.h}`, '--esc-ratio': `${L.w / L.h}` } as CSSProperties}>
      <svg viewBox={`0 0 ${L.w} ${L.h}`} aria-hidden="true">
        <Fondo diseno={diseno} />
        <Hueco diseno={diseno} vendedor={vendedor} />
      </svg>
      {ZONAS[diseno].map((g) => {
        const puerta = g.zona === 'trastienda';
        const hay = puerta ? !!trastienda : cuantos[g.zona as CategoriaTienda] > 0;
        const texto = puerta ? (trastienda ? `${g.nombre} · ${trastienda.texto}` : `${g.nombre} · no hay`) : hay ? `${g.nombre}: ${cuantos[g.zona as CategoriaTienda]}` : `${g.nombre}: nada a la venta`;
        return (
          <button key={g.zona} type="button" className={`esc-zona ${hay ? '' : 'off'} ${activa === g.zona ? 'on' : ''}`} aria-label={texto} aria-pressed={activa === g.zona}
            title={texto} disabled={!hay} style={{ left: pc(g.x, L.w), top: pc(g.y, L.h), width: pc(g.w, L.w), height: pc(g.h, L.h) }} onClick={() => onZona(g.zona)}>
            <span className="esc-brillo" /><span className="esc-placa">{g.nombre}</span>
          </button>
        );
      })}
      {children}
    </div>
  );
}

/** La escena en miniatura, sin zonas: la portada de cada tienda en la lista (Tiendas.tsx). */
export function MiniEscena({ diseno, vendedor }: { diseno: DisenoTienda; vendedor?: Vendedor }) {
  const L = LIENZO[diseno];
  return (
    <svg className="esc-mini" viewBox={`0 0 ${L.w} ${L.h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <Fondo diseno={diseno} />
      <Hueco diseno={diseno} vendedor={vendedor} />
    </svg>
  );
}
