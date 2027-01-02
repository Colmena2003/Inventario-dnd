// La ventana informativa del HUD de la Mesa (referencias de Baldur's Gate 3: «Hamstring Shot» y «Guiding Bolt»): al pasar
// el ratón (o el foco) por un conjuro, un arma, un rasgo, una acción común, un recurso de acción o un efecto, sale una
// ficha oscura con su icono grande asomando por la esquina, su nombre y su categoría, el daño en grande («4~24 Daño»)
// con sus dados y su tipo, lo que hace, sus propiedades con icono (alcance, salvación, tirada de ataque, duración…) y,
// abajo, lo que cuesta (acción, adicional, reacción, espacio de conjuro, usos). Solo enseña lo que el elemento tiene.
//
// Sustituye a los `title` del navegador (la caja blanca) en todo el tablero. Se pinta en el lienzo, en píxeles de
// diseño, y se coloca junto a lo que la abre sin salirse de la pantalla ni tapar más de lo necesario.

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FocusEvent, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { precioDe, textoPrecio } from '../../domain/conjurosPagados';
import { ABREV_CAR } from '../../domain/catalogo';
import { formulaLanzada, nivelDeLanzar } from '../../domain/conjuros';
import { describirMod, nombrePropiedad } from '../../domain/describir';
import { textoEnPies } from '../../domain/distancias';
import { costeObjeto, type EstadoRecurso, type RecursoTurno } from '../../domain/economia';
import { danoConResta, dadosQueRestan } from '../../domain/ataques';
import { formulaConMod, tipoAccion, tiradasDe, type BonosConjuro } from '../../domain/habilidades';
import type { AtaqueArma } from '../../domain/hoja';
import { rangoFormula } from '../../domain/insignias';
import { alcanceDe, textoArea } from '../../domain/alcances';
import type { AccionComun } from '../../domain/accionesComunes';
import type { HabilidadPj, Objeto, Rareza } from '../../domain/tipos';
import { textoDuracion } from '../../domain/uso';
import { lineasConsumible } from '../../domain/consumibles';
import { lineasPocion, pocionDe, textoDeObjeto } from '../../domain/pociones';
import { textoReparado } from '../../domain/textoReparado';
import { detalleConjuroObjeto } from '../../domain/resumenObjeto';
import { ROMANO } from '../EspaciosConjuro';
import { iconoBg3, recursoDeRasgo } from '../iconosBg3';
import { COLOR, Glifo, glifoDe, IconoRasgo, type ConIcono, type IdGlifo } from '../glifos';
import { BloqueDano, fraseDano, TextoDanos } from '../danoBg3';
import { ACCIONES } from '../IconoAccion';
import { imagenCondicion } from '../IconoCondicion';
import { useLienzo } from '../lienzo';
import { Imagen } from '../Imagen';

// ── Lo que enseña ────────────────────────────────────────────────

export type CosteInfo =
  | { tipo: 'accion' | 'adicional' | 'reaccion'; texto?: string }
  | { tipo: 'espacio'; nivel: number; pacto?: boolean }
  | { tipo: 'usos'; texto: string; /** El icono de BG3 del recurso que gasta (ki, hechicería…). */ icono?: string }
  | { tipo: 'texto'; texto: string };

export interface PropInfo { glifo?: IdGlifo; img?: string; texto: string; color?: string }

export interface FichaInfo {
  /** El icono grande de la esquina. */
  icono?: ReactNode;
  nombre: string;
  /** «Conjuro de evocación de nivel 1», «Acción de arma», «Efecto», «Condición»… */
  categoria?: string;
  /** El color de la categoría (morado en un conjuro, como en BG3; ámbar en un arma…). */
  tono?: 'conjuro' | 'arma' | 'rasgo' | 'objeto' | 'bueno' | 'malo' | 'neutro';
  /** El daño o la curación: «4~24 Daño» y, debajo, sus dados con su tipo. */
  dano?: { etiqueta: string; min: number; max: number; partes: { formula: string; tipo?: string }[]; cura?: boolean };
  /** La rareza de un objeto: el nombre va en su color y debajo «Raro», como en BG3. */
  rareza?: Rareza;
  /** Los conjuros que enseña un objeto, con su icono («Cuchillo de hielo · Conjuro de conjuración nv. 1»). */
  conjuros?: { icono: ReactNode; nombre: string; detalle: string }[];
  /** En lugar del daño, una cifra destacada («Sobre Ana y Bran», «2 de 3 libres»). */
  titular?: string;
  descripcion?: string;
  /** Lo que hace, en líneas cortas (los modificadores de un efecto, los extras de un arma). */
  lineas?: string[];
  /** De dónde sale un número: cada parte a la izquierda y lo que pone, a la derecha. */
  cuentas?: [string, string][];
  props?: PropInfo[];
  costes?: CosteInfo[];
  /** Lo que gana a más nivel (el «Upcast» de BG3), debajo de la ficha. */
  pie?: string;
  /** Un aviso en rojo: «Sin espacios», «Sin usos». */
  aviso?: string;
  /** Una nota final pequeña: «Clic: lanzar · Clic derecho: más». */
  ayuda?: string;
  /** Solo un rótulo (un botón del HUD): la ficha se ciñe a su texto. */
  compacta?: boolean;
}

/**
 * La ficha de un botón cualquiera a partir de su `title` de siempre: lo de antes del primer « · » o « (» es su nombre (si
 * es corto) y lo demás, su explicación; las indicaciones de clic van abajo, como en las demás fichas.
 */
export function fichaDeTitulo(texto: string): FichaInfo {
  const partes = texto.split(/\n+|\s·\s/).map((x) => x.trim()).filter(Boolean);
  const indicaciones = partes.filter((x) => /^(clic|doble clic|mayús|alt|arrástr|ctrl)/i.test(x));
  // Un título que solo son indicaciones se queda como está: si no, salía dos veces
  const ayuda = indicaciones.length < partes.length ? indicaciones : [];
  const resto = partes.filter((x) => !ayuda.includes(x));
  let nombre = indicaciones.length < partes.length ? resto[0] : texto;
  let descripcion = nombre === texto ? '' : resto.slice(1).join(' · ');
  const corte = /^(.{3,44}?)(?:\s\(|:\s)(.+)$/.exec(nombre);
  if (nombre.length > 44 && corte) { nombre = corte[1]; descripcion = [corte[2].replace(/\)$/, ''), descripcion].filter(Boolean).join(' · '); }
  return { nombre, compacta: true, tono: 'neutro', ...(descripcion ? { descripcion } : {}), ...(ayuda.length ? { ayuda: ayuda.join(' · ') } : {}) };
}

// ── El proveedor y el gancho ─────────────────────────────────────

type Lado = 'arriba' | 'abajo' | 'derecha' | 'izquierda';
interface Abierta { ficha: FichaInfo; x: number; y: number; w: number; h: number; lado: Lado }

const Ctx = createContext<{ abrir: (f: FichaInfo, el: Element, lado: Lado) => void; cerrar: () => void } | null>(null);

/** Retraso al abrir, para que pasar el ratón por encima de la barra no vaya abriendo fichas sin parar. */
const ESPERA = 260;

export function InfoHudProvider({ children }: { children: ReactNode }) {
  const [abierta, setAbierta] = useState<Abierta | null>(null);
  const { escala } = useLienzo();
  const abrir = useCallback((ficha: FichaInfo, el: Element, lado: Lado) => {
    const lienzo = document.querySelector('.lienzo');
    if (!lienzo) return;
    const b = lienzo.getBoundingClientRect(), r = el.getBoundingClientRect();
    setAbierta({ ficha, x: (r.left - b.left) / escala, y: (r.top - b.top) / escala, w: r.width / escala, h: r.height / escala, lado });
  }, [escala]);
  const cerrar = useCallback(() => setAbierta(null), []);
  const valor = useMemo(() => ({ abrir, cerrar }), [abrir, cerrar]);

  // Todo lo que en el tablero aún lleva un `title` (botones de las herramientas, del combate, de las escenas…) tampoco saca
  // la caja blanca del navegador: el título pasa a la ficha del HUD, en pequeño. Se quita el atributo al pasar por encima
  // (y su texto se queda como nombre accesible si no tenía otro).
  useEffect(() => {
    let t: number | undefined;
    let actual: Element | null = null;
    const sobre = (ev: globalThis.PointerEvent) => {
      if (ev.pointerType === 'touch') return;
      const el = (ev.target as Element | null)?.closest?.('[title], [data-titulo-hud]');
      if (!el || el === actual) return;
      if (el.closest('.ih')) return;
      // Con su menú abierto (el asa de un área, un desplegable), su ayuda taparía el menú
      if (el.getAttribute('aria-expanded') === 'true') return;
      const titulo = el.getAttribute('title');
      if (titulo) {
        el.setAttribute('data-titulo-hud', titulo);
        el.removeAttribute('title');
        if (!el.getAttribute('aria-label') && !el.textContent?.trim()) el.setAttribute('aria-label', titulo);
      }
      const texto = el.getAttribute('data-titulo-hud');
      if (!texto) return;
      actual = el;
      window.clearTimeout(t);
      t = window.setTimeout(() => { if (actual === el && el.isConnected && el.getAttribute('aria-expanded') !== 'true') abrir(fichaDeTitulo(texto), el, 'arriba'); }, ESPERA);
    };
    const fuera = (ev: globalThis.PointerEvent) => {
      if (!actual) return;
      const a = ev.relatedTarget as Node | null;
      if (a && actual.contains(a)) return;
      actual = null;
      window.clearTimeout(t);
      cerrar();
    };
    const pulsar = () => { if (actual) { actual = null; window.clearTimeout(t); cerrar(); } };
    document.addEventListener('pointerover', sobre, true);
    document.addEventListener('pointerout', fuera, true);
    document.addEventListener('pointerdown', pulsar, true);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('pointerover', sobre, true);
      document.removeEventListener('pointerout', fuera, true);
      document.removeEventListener('pointerdown', pulsar, true);
    };
  }, [abrir, cerrar]);

  return (
    <Ctx.Provider value={valor}>
      {children}
      {abierta && <Flotante a={abierta} />}
    </Ctx.Provider>
  );
}

/**
 * Las propiedades que abren la ficha de un elemento al pasar el ratón o el foco (y la cierran al salir o al pulsar).
 * `ficha` se calcula al abrirla, no en cada pintado. Fuera de la Mesa (sin proveedor) no hacen nada.
 */
export function useInfoHud() {
  const ctx = useContext(Ctx);
  const t = useRef<number | undefined>(undefined);
  return useCallback((ficha: () => FichaInfo | null, lado: Lado = 'arriba') => {
    if (!ctx) return {};
    const quitar = () => { window.clearTimeout(t.current); ctx.cerrar(); };
    const poner = (el: Element, ya = false) => {
      window.clearTimeout(t.current);
      const f = () => { const x = ficha(); if (x && el.isConnected) ctx.abrir(x, el, lado); };
      if (ya) f(); else t.current = window.setTimeout(f, ESPERA);
    };
    return {
      onPointerEnter: (e: PointerEvent<Element>) => { if (e.pointerType !== 'touch') poner(e.currentTarget); },
      onPointerLeave: quitar,
      onPointerDown: quitar,
      onFocus: (e: FocusEvent<Element>) => { if (e.currentTarget.matches(':focus-visible')) poner(e.currentTarget, true); },
      onBlur: quitar,
    };
  }, [ctx]);
}

function Flotante({ a }: { a: Abierta }) {
  const ref = useRef<HTMLDivElement>(null);
  const { ancho, alto } = useLienzo();
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  // Se mide ya pintada (su alto depende del texto) y se coloca junto a lo que la abre, sin salirse del lienzo
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const W = el.offsetWidth, H = el.offsetHeight, M = 10, G = 12;
    let left: number, top: number;
    if (a.lado === 'arriba' || a.lado === 'abajo') {
      left = a.x + a.w / 2 - W / 2;
      top = a.lado === 'arriba' ? a.y - H - G : a.y + a.h + G;
      if (a.lado === 'arriba' && top < M) top = a.y + a.h + G;
      if (a.lado === 'abajo' && top + H > alto - M) top = a.y - H - G;
    } else {
      top = a.y + a.h / 2 - H / 2;
      left = a.lado === 'derecha' ? a.x + a.w + G : a.x - W - G;
      if (a.lado === 'derecha' && left + W > ancho - M) left = a.x - W - G;
      if (a.lado === 'izquierda' && left < M) left = a.x + a.w + G;
    }
    setPos({ left: Math.max(M, Math.min(left, ancho - W - M)), top: Math.max(M, Math.min(top, alto - H - M)) });
  }, [a, ancho, alto]);
  const lienzo = document.querySelector('.lienzo');
  const cuerpo = (
    <div ref={ref} className={`ih ih-${a.ficha.tono ?? 'neutro'} ${a.ficha.compacta ? 'compacta' : ''}`} role="tooltip"
      style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, visibility: pos ? 'visible' : 'hidden' } as CSSProperties}>
      <PanelInfo f={a.ficha} />
    </div>
  );
  return lienzo ? createPortal(cuerpo, lienzo) : cuerpo;
}

// ── La ficha ─────────────────────────────────────────────────────

/** Los colores de las rarezas, los de bg3.wiki (--bg3wiki-itemicon-*). */
const COLOR_RAREZA: Partial<Record<Rareza, string>> = {
  'poco común': 'rgb(1 189 57)', raro: 'rgb(1 191 255)', 'muy raro': 'rgb(209 1 123)', legendario: 'rgb(183 134 29)', artefacto: 'rgb(255 89 1)',
};
const capitalizar = (s: string) => s.charAt(0).toLocaleUpperCase('es') + s.slice(1);

function Coste({ c }: { c: CosteInfo }) {
  if (c.tipo === 'accion' || c.tipo === 'adicional' || c.tipo === 'reaccion') {
    const a = ACCIONES.find((x) => x.id === c.tipo)!;
    return <span className={`ih-coste ${c.tipo}`}><img src={a.src} alt="" width={16} height={16} />{c.texto ?? a.texto}</span>;
  }
  if (c.tipo === 'espacio') {
    const ic = iconoBg3(c.pacto ? 'recurso:pacto' : 'recurso:espacio');
    return <span className={`ih-coste espacio ${c.pacto ? 'pacto' : ''}`}><Imagen src={ic} alt="" width={16} height={16} siFalla={<i className="ih-cuadro" aria-hidden="true"><b>{ROMANO[c.nivel] ?? c.nivel}</b></i>} />{c.pacto ? `Magia del pacto (nivel ${c.nivel})` : `Espacio de nivel ${c.nivel}`}</span>;
  }
  if (c.tipo === 'usos') return <span className="ih-coste usos"><Imagen src={c.icono} alt="" width={16} height={16} siFalla={<Glifo id="usos" color={COLOR.neutro} tam={16} />} />{c.texto}</span>;
  return <span className="ih-coste">{c.texto}</span>;
}

export function PanelInfo({ f }: { f: FichaInfo }) {
  return (
    <>
      <div className="ih-cuerpo">
        {f.icono && <span className="ih-icono" aria-hidden="true">{f.icono}</span>}
        <header className="ih-cab">
          <h3 style={f.rareza && COLOR_RAREZA[f.rareza] ? { color: COLOR_RAREZA[f.rareza] } : undefined}>{f.nombre}</h3>
          {f.rareza && f.rareza !== 'común' && <span className="ih-rareza">{capitalizar(f.rareza)}</span>}
          {f.categoria && <span className="ih-cat">{f.categoria}</span>}
        </header>
        {f.dano && <BloqueDano d={f.dano} />}
        {f.titular && <div className="ih-titular">{f.titular}</div>}
        {f.descripcion && <p className="ih-desc"><TextoDanos texto={f.descripcion} /></p>}
        {f.conjuros && f.conjuros.length > 0 && (
          <ul className="ih-conjuros">
            {f.conjuros.map((c, i) => (
              <li key={i}><span className="ih-conjuro-ic" aria-hidden="true">{c.icono}</span><span><b>{c.nombre}</b><small>{c.detalle}</small></span></li>
            ))}
          </ul>
        )}
        {f.cuentas && f.cuentas.length > 0 && <dl className="ih-cuentas">{f.cuentas.map(([de, n], i) => <div key={i}><dt>{de}</dt><dd>{n}</dd></div>)}</dl>}
        {f.lineas && f.lineas.length > 0 && <ul className="ih-lineas">{f.lineas.map((l, i) => <li key={i}><TextoDanos texto={l} /></li>)}</ul>}
        {f.props && f.props.length > 0 && (
          <div className="ih-props">
            {f.props.map((p, i) => (
              <span key={i} className="ih-prop">
                <Imagen src={p.img} alt="" width={18} height={18} siFalla={p.glifo ? <Glifo id={p.glifo} color={p.color ?? '#d9c79c'} tam={18} /> : null} />
                {p.texto}
              </span>
            ))}
          </div>
        )}
        {f.aviso && <p className="ih-aviso">{f.aviso}</p>}
      </div>
      {f.costes && f.costes.length > 0 && <footer className="ih-pie">{f.costes.map((c, i) => <Coste key={i} c={c} />)}</footer>}
      {f.pie && <div className="ih-mas"><b>A más nivel:</b> <TextoDanos texto={f.pie} /></div>}
      {f.ayuda && <div className="ih-ayuda">{f.ayuda}</div>}
    </>
  );
}

// ── Las fichas de cada cosa ──────────────────────────────────────

const recortar = (s: string, n: number) => {
  if (s.length <= n) return s;
  const corte = s.lastIndexOf(' ', n - 1);
  return `${s.slice(0, corte > n * 0.6 ? corte : n - 1).trimEnd()}…`;
};

/** Separa «At Higher Levels.» (y sus variantes) del resto de la descripción, como el «Upcast» de BG3. */
function partirDescripcion(d?: string): { texto?: string; mas?: string } {
  if (!d) return {};
  const m = /\n+\s*(At Higher Levels\.|Using a Higher-Level Spell Slot\.|Cantrip Upgrade\.|A niveles superiores\.?)\s*/i.exec(d);
  const texto = (m ? d.slice(0, m.index) : d).trim();
  const mas = m ? d.slice(m.index + m[0].length).trim() : undefined;
  return { ...(texto ? { texto: recortar(texto, 460) } : {}), ...(mas ? { mas: recortar(mas, 220) } : {}) };
}

/** El coste de acción de un rasgo o conjuro («1 acción adicional»), como en el pie de BG3. */
function costeDeTexto(coste?: string): CosteInfo[] {
  const t = tipoAccion(coste);
  if (t) return [{ tipo: t }];
  const limpio = coste?.replace(/·.*$/, '').trim();
  return limpio && !/^nivel/i.test(limpio) ? [{ tipo: 'texto', texto: limpio }] : [];
}

/** «1d8+3» → «1d8 + 3», para leerlo de un vistazo. */
const espaciada = (f: string) => f.replace(/\s+/g, '').replace(/([+−-])/g, ' $1 ').replace(/^\s*\+\s*/, '').trim();

/** Daño o curación de un rasgo o conjuro, con el modificador ya sumado. */
/** Lo que tira al lanzarlo: un truco, con los dados del nivel de quien lo lanza; un innato a más nivel, con los de ese nivel. */
function danoDe(h: HabilidadPj, bonos: BonosConjuro, nivelPj: number): FichaInfo['dano'] {
  const ts = tiradasDe(h).map((t) => (h.conjuro ? { ...t, formula: formulaLanzada(h, t, nivelDeLanzar(h), nivelPj) } : t));
  const danos = ts.filter((t) => t.tipo === 'dano');
  const curas = ts.filter((t) => t.tipo === 'curacion');
  const lista = danos.length ? danos : curas;
  if (!lista.length) return undefined;
  let min = 0, max = 0;
  const partes: { formula: string; tipo?: string }[] = [];
  for (const t of lista) {
    const f = formulaConMod(t, bonos);
    const r = rangoFormula(f);
    if (!r) continue;
    min += r.min; max += r.max;
    partes.push({ formula: espaciada(f), ...(t.etiqueta && !/\{elegido\}/.test(t.etiqueta) ? { tipo: t.etiqueta } : {}) });
  }
  if (!partes.length) return undefined;
  const cura = !danos.length;
  return { etiqueta: cura ? 'Curación' : 'Daño', min, max, partes, ...(cura ? { cura: true } : {}) };
}

/** El icono de un rasgo: el suyo, o el del catálogo por su nombre, o el de su categoría (glifos.tsx). Nunca sus iniciales. */
export const iconoHabilidad = (h: ConIcono, tam: number): ReactNode => <IconoRasgo h={h} tam={tam} />;

const NOMBRE_TIPO: Record<string, string> = {
  raza: 'Rasgo racial', clase: 'Rasgo de clase', subclase: 'Rasgo de subclase', dote: 'Dote', origen: 'Rasgo de origen', homebrew: 'Rasgo casero', otro: 'Rasgo',
};

/** Un conjuro o un rasgo de la barra de mano. */
export function fichaHabilidad(h: HabilidadPj, bonos: BonosConjuro, o: { agotado?: boolean; ayuda?: string; lema?: string; /** Nivel de quien lo lanza (los trucos). */ nivelPj?: number } = {}): FichaInfo {
  const c = h.conjuro;
  const { texto: propio, mas } = partirDescripcion(textoReparado(h));
  // Sin descripción, lo que hace con los números de este personaje (el lema de su receta: rasgosAuto.ts)
  const texto = propio ?? o.lema;
  const props: PropInfo[] = [];
  const costes: CosteInfo[] = costeDeTexto(h.coste);
  let categoria: string;
  if (c) {
    const escuela = c.escuela ? c.escuela.toLowerCase() : '';
    categoria = c.nivel ? `Conjuro${escuela ? ` de ${escuela}` : ''} de nivel ${c.nivel}${nivelDeLanzar(h) > c.nivel ? `, a nivel ${nivelDeLanzar(h)}` : ''}` : `Truco${escuela ? ` de ${escuela}` : ''}`;
    if (c.ritual) categoria += ' · ritual';
    // La acción de una criatura que ha traído (companeros.ts, invocaciones.ts) no es un conjuro suyo
    if (c.repite?.desde) categoria = 'Acción de tu criatura';
    const dur = c.efecto?.duracion ?? c.duracion;
    if (dur) props.push({ glifo: 'duracion', texto: textoDuracion(dur) });
    if (c.alcance) props.push({ glifo: 'alcance', texto: textoEnPies(c.alcance) });
    const area = c.alcance?.includes('(') ? undefined : alcanceDe(c, h.descripcion).area;
    if (area) props.push({ glifo: 'area', texto: textoArea(area) });
    if (c.concentracion) props.push({ img: imagenCondicion('Concentración') ?? undefined, texto: 'Concentración' });
    if (c.nivel > 0 && !c.innato) costes.push({ tipo: 'espacio', nivel: c.nivel });
    const precio = precioDe(h);
    if (precio) costes.push({ tipo: 'usos', texto: textoPrecio(precio.reserva, precio.cuesta, precio.foco) });
  } else {
    categoria = NOMBRE_TIPO[h.tipo ?? 'otro'] ?? 'Rasgo';
  }
  if (tiradasDe(h).some((t) => t.tipo === 'ataque')) props.push({ glifo: 'tiradaAtaque', texto: bonos.ataque != null ? `Tirada de ataque (${bonos.ataque >= 0 ? '+' : ''}${bonos.ataque})` : 'Tirada de ataque' });
  if (h.salvacion) props.push({ glifo: 'salvacion', texto: `Salvación de ${ABREV_CAR[h.salvacion.car]}${bonos.cd != null ? ` (CD ${bonos.cd})` : ''}` });
  if (h.usosMax != null) {
    const rec = recursoDeRasgo(h.nombre);
    costes.push({ tipo: 'usos', texto: `${h.usos ?? h.usosMax} de ${h.usosMax} ${rec ? rec.nombre.toLowerCase() : 'usos'}`, ...(rec ? { icono: rec.icono } : {}) });
    if (h.recarga) props.push({ glifo: /corto/i.test(h.recarga) ? 'descansoCorto' : 'descansoLargo', texto: h.recarga });
  }
  const mods = !c ? (h.modificadores ?? []).map(describirMod).filter(Boolean) : [];
  const pie = mas ?? (c?.porNivel && c.nivel ? `${c.porNivel} más por cada nivel de espacio por encima del ${c.nivel}.` : undefined);
  return {
    icono: iconoHabilidad(h, 88), nombre: h.nombre, categoria, tono: c ? 'conjuro' : 'rasgo', dano: danoDe(h, bonos, o.nivelPj ?? 1),
    ...(texto ? { descripcion: texto } : {}), ...(mods.length ? { lineas: mods } : {}), props, costes, ...(pie ? { pie } : {}),
    ...(o.agotado ? { aviso: c ? (c.innato ? 'Sin usos' : 'No te quedan espacios para lanzarlo') : 'Sin usos' } : {}),
    ...(o.ayuda ? { ayuda: o.ayuda } : {}),
  };
}

/** Un arma equipada (o el golpe desarmado, o un arma natural de un rasgo). */
export function fichaArma(a: AtaqueArma, o?: Objeto, icono?: ReactNode): FichaInfo {
  const r = rangoFormula(a.dano);
  const partes: { formula: string; tipo?: string }[] = [{ formula: espaciada(danoConResta(a)), ...(a.tipo ? { tipo: a.tipo } : {}) }];
  let min = r?.min ?? 0, max = r?.max ?? 0;
  for (const x of a.extras) {
    if (x.condicion) continue;
    const rx = rangoFormula(x.dado);
    if (!rx) continue;
    min += rx.min; max += rx.max;
    partes.push({ formula: x.dado, ...(x.tipo ? { tipo: x.tipo } : {}) });
  }
  for (const x of dadosQueRestan(a.danoMod.dados)) {
    const rx = rangoFormula(x.dado.replace(/^\s*[-−]/, ''));
    if (rx) { min = Math.max(0, min - rx.max); max = Math.max(0, max - rx.min); }
  }
  const props: PropInfo[] = [
    { glifo: 'tiradaAtaque', texto: `Tirada de ataque (${a.bono.total >= 0 ? '+' : ''}${a.bono.total})` },
    ...(a.alcance ? [{ glifo: 'alcance' as const, texto: a.alcance }] : []),
    ...(a.critico < 20 ? [{ glifo: 'especial' as const, texto: `Crítico con ${a.critico}–20`, color: COLOR.arma }] : []),
  ];
  const propiedades = o ? [...(o.propiedades ?? []).map((p) => nombrePropiedad(o, p)), ...(o.otrasPropiedades ?? [])] : [];
  const lineas = [
    ...a.extras.filter((x) => x.condicion).map((x) => `+${x.dado} de ${fraseDano(x.tipo)} ${x.condicion}`),
    ...(a.bono.desv?.length ? [`Desventaja al atacar: ${a.bono.desv.join(', ')}`] : []),
    ...(a.bono.vent?.length ? [`Ventaja al atacar: ${a.bono.vent.join(', ')}`] : []),
    ...a.notas,
    // Lo que impide atacar con ella (`bloqueo`) sale como aviso: apuntarMesa.tsx, fichaContra
    ...(!a.valido && !a.bloqueo ? ['Mano secundaria: solo con dos armas ligeras'] : []),
    ...(o?.habilidades?.length ? [`Habilidades: ${o.habilidades.map((h) => h.nombre).join(', ')}`] : []),
  ];
  return {
    icono, nombre: a.objeto.nombre, tono: 'arma',
    categoria: `Acción de arma · ${a.ranura === 'distancia' ? 'a distancia' : 'cuerpo a cuerpo'}${propiedades.length ? ` · ${propiedades.join(', ')}` : ''}`,
    dano: { etiqueta: 'Daño', min, max, partes }, ...(lineas.length ? { lineas } : {}), props,
    costes: [{ tipo: 'accion', texto: 'Acción (Atacar)' }],
    ...(o?.efectos || o?.descripcion ? { descripcion: recortar(o.efectos || o.descripcion || '', 260) } : {}),
    ...(o ? delObjeto(o) : {}),
    ayuda: o ? 'Clic: atacar · Clic derecho: verla entera' : 'Clic: atacar',
  };
}

/** Lo que la ficha de un objeto enseña por ser ese objeto: su rareza y los conjuros que da. */
function delObjeto(o: Objeto): Pick<FichaInfo, 'rareza' | 'conjuros'> {
  const conjuros = (o.conjuros ?? []).map((c) => ({ icono: iconoHabilidad(c.hechizo, 34), nombre: c.hechizo.nombre, detalle: detalleConjuroObjeto(c) }));
  return { ...(o.rareza ? { rareza: o.rareza } : {}), ...(conjuros.length ? { conjuros } : {}) };
}

/** Un objeto que se usa desde la barra (poción, pergamino, varita…). */
export function fichaObjeto(o: Objeto, icono?: ReactNode): FichaInfo {
  const t = o.tiradaUso;
  const r = t ? rangoFormula(t.formula) : null;
  const props: PropInfo[] = [];
  if (o.cargasMax != null) props.push({ glifo: 'usos', texto: `${o.cargas ?? o.cargasMax} de ${o.cargasMax} cargas${o.recarga ? ` · ${o.recarga.toLowerCase()}` : ''}` });
  if (o.cantidad > 1) props.push({ glifo: 'deObjeto', texto: `${o.cantidad} en la bolsa`, color: COLOR.objeto });
  const pocion = pocionDe(o), deja = o.alUsar ?? pocion?.efecto;
  // Lo que lleva puesto y lo que hace al usarla
  const mods = [
    ...(o.modificadores ?? []).map(describirMod), ...(deja ? [`${deja.nombre} · ${pocion?.horas ? `${pocion.horas} horas` : textoDuracion(deja.duracion)}`, ...deja.modificadores.map(describirMod)] : []), ...lineasConsumible(o), ...(pocion ? lineasPocion(pocion) : []),
  ].filter(Boolean);
  const cura = t?.efecto === 'curacion';
  return {
    icono, nombre: o.nombre, categoria: `Objeto · ${o.categoria}`, tono: 'objeto',
    ...(t && r && (cura || t.efecto === 'dano') ? { dano: { etiqueta: cura ? 'Curación' : 'Daño', min: r.min, max: r.max, partes: [{ formula: espaciada(t.formula) }], ...(cura ? { cura: true } : {}) } } : {}),
    ...(o.efectos || o.descripcion ? { descripcion: recortar(o.efectos || textoDeObjeto(o), 320) } : {}),
    ...(mods.length || o.habilidades?.length ? { lineas: [...mods, ...(o.habilidades?.length ? [`Habilidades: ${o.habilidades.map((h) => h.nombre).join(', ')}`] : [])] } : {}), props,
    // Lo que cuesta usarlo: una acción, o la adicional si lo dice su texto (pociones de 2024)
    costes: [costeObjeto(o) === 'adicional' ? { tipo: 'adicional', texto: 'Acción adicional (usar un objeto)' } : { tipo: 'accion', texto: 'Acción (usar un objeto)' }],
    ...(o.cargasMax != null && (o.cargas ?? o.cargasMax) <= 0 ? { aviso: 'Sin cargas' } : {}),
    ...delObjeto(o),
    ayuda: 'Doble clic: usar · Clic derecho: verlo entero',
  };
}

const GLIFO_COMUN: Record<string, IdGlifo> = {
  correr: 'correr', retirarse: 'retirarse', esquivar: 'esquivar', esconderse: 'esconderse', ayudar: 'ayudar', empujar: 'empujar', derribar: 'derribar', agarrar: 'agarrar', soltarse: 'agarrar', soltar: 'agarrar', 'dejarse-ver': 'esconderse', 'hacer-preparada': 'preparar',
  buscar: 'buscar', preparar: 'preparar', objeto: 'objeto', estudiar: 'vision', influir: 'inspiracion',
};
const TIRADA_COMUN = { sigilo: 'Sigilo', atletismo: 'Atletismo', percepcion: 'Percepción' } as const;
/** El icono y el color de una acción común (correr, retirarse…). */
export const glifoComun = (id: string): { glifo: IdGlifo; color: string } => ({
  glifo: GLIFO_COMUN[id] ?? 'especial', color: glifoDe(id === 'retirarse' ? 'Disengage' : id)?.color ?? COLOR.movimiento,
});

/** Una acción común (correr, retirarse, esquivar…). `adicional`: si un rasgo suyo deja hacerla como adicional. */
export function fichaComun(c: AccionComun, o: { adicional?: boolean; edicion?: '2014' | '2024' } = {}): FichaInfo {
  const g = glifoComun(c.id);
  const salva = c.ataque && o.edicion === '2024';
  const prueba = salva ? 'El otro salva Fuerza o Destreza' : c.tirada ? `Prueba de ${TIRADA_COMUN[c.tirada]}` : null;
  return {
    icono: <Glifo id={g.glifo} color={g.color} tam={88} />, nombre: c.nombre, categoria: 'Acción común', tono: 'rasgo',
    descripcion: c.texto,
    props: prueba ? [{ glifo: salva ? 'salvacion' : 'tiradaAtaque', texto: prueba }] : [],
    costes: c.suelta === 'gratis' ? [] : c.ataque
      ? [{ tipo: 'accion' }, { tipo: 'texto' as const, texto: 'un ataque de la acción de Atacar' }]
      : [{ tipo: 'accion' }, ...(o.adicional ? [{ tipo: 'texto' as const, texto: 'o la adicional (por tu rasgo)' }] : [])],
    ...(c.ataque || c.id === 'ayudar' ? { lineas: ['Va contra quien tengas marcado con T o el único enemigo a 5 pies; si hay varios, lo eliges en el mapa'] } : {}),
    ayuda: o.adicional ? 'Clic: con la acción · Clic derecho: con la adicional' : 'Clic: hacerla',
  };
}

const NOMBRE_RECURSO: Record<RecursoTurno, [string, string]> = { accion: ['Acción', 'acciones'], adicional: ['Acción adicional', 'acciones adicionales'], reaccion: ['Reacción', 'reacciones'] };
const TEXTO_RECURSO: Record<RecursoTurno, string> = {
  accion: 'Atacar, lanzar un conjuro, correr, retirarse, esquivar, ayudar, esconderse o usar un objeto. Se recupera al empezar tu turno.',
  adicional: 'Solo para lo que dice que se hace como acción adicional (un conjuro, un rasgo…). Se recupera al empezar tu turno.',
  reaccion: 'Fuera de tu turno, cuando pasa algo: un ataque de oportunidad, Escudo, Contrahechizo… Se recupera al empezar tu turno.',
};

/** Un recurso de acción de la cresta: cuántas tiene, cuántas le quedan y de dónde le salen las de más. */
export function fichaRecurso(r: RecursoTurno, x: EstadoRecurso, origenes: string[], enCombate: boolean): FichaInfo {
  const a = ACCIONES.find((y) => y.id === r)!;
  const n = NOMBRE_RECURSO[r];
  return {
    icono: <img src={a.src} alt="" width={64} height={64} />, nombre: x.max === 1 ? n[0] : `${x.max} ${n[1]}`, categoria: 'Recurso de acción', tono: 'neutro',
    titular: enCombate ? `${x.quedan} de ${x.max} ${x.quedan === 1 ? 'libre' : 'libres'}` : `${x.max} por turno`,
    descripcion: TEXTO_RECURSO[r],
    ...(origenes.length ? { lineas: origenes.map((o) => `De más por: ${o}`) } : {}),
    ...(enCombate && x.quedan === 0 ? { aviso: x.max === 1 ? 'Gastada en este turno' : 'Todas gastadas en este turno' } : {}),
  };
}
