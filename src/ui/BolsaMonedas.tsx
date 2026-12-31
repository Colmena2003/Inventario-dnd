// La bolsa de monedas (diseno/Bolsa-monedas.html, 2026-12-11): sustituye a la pestaña Tesoro. Cada personaje lleva la
// suya y la party tiene una bolsa común en el alijo (en los datos sigue siendo `party.tesoro`). Se abre en una ventana
// flotante: las monedas con su total en po, cambio de divisa, «Juntar monedas», pasar (también arrastrando una moneda a
// un retrato, a una columna o al alijo), historial y, en la común, repartir y el resumen de la party.
// El jugador gestiona la suya; el Máster, cualquiera; de la común puede sacar cualquiera (como del tesoro).

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  aplicarMonedas, cambioDivisa, cambiosReparto, CERO, historialDe, juntarMonedas, monedasActivas, monedasDeBolsa,
  NOMBRE_MONEDA, sumar, texto, vacia, type Bolsa, type Cambio, type ClaveMoneda,
} from '../domain/monedas';
import { sitioDeActor } from '../domain/cosasMapa';
import { escenaDe } from '../domain/escenas';
import { fmtKg, monedasPesan, primerNombre, totalEnPo } from '../domain/reglas';
import { motivoCrearDeLaNada, motivoSinPermiso } from '../domain/roles';
import type { Monedas } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { TextoConMonedas } from './Dinero';
import { UI } from './iconos';
import { useLienzo } from './lienzo';
import { Esquinas, fmtNum, Icono, iniciales, Moneda } from './piezas';
import '../styles/bolsaMonedas.css';
import { Imagen } from './Imagen';

/** El dibujo de la bolsa (512 × 512, relleno, como los demás iconos). */
export const ICONO_BOLSA = 'M186 52c30 30 110 30 140 0l-30 84H216zM214 150C116 190 62 284 76 360c14 78 88 122 180 122s166-44 180-122c14-76-40-170-138-210zm42 132c-40 0-62 22-62 46 0 30 30 38 62 44 26 5 32 10 32 18 0 9-12 16-32 16-18 0-34-6-46-14l-14 26c14 9 30 14 46 16v24h28v-24c34-6 52-26 52-50 0-30-28-40-62-46-24-4-30-9-30-16 0-8 10-14 28-14 16 0 30 4 40 10l12-26c-12-6-26-10-40-12v-22h-28v22c-34 6-48 26-48 46z';

const EQUIVALE: Record<ClaveMoneda, string> = { ppt: '1 ppt = 10 po', po: '1 po = 10 pp', pe: '1 pe = 5 pp', pp: '1 pp = 10 pc', pc: 'la más pequeña' };
const fmtPo = (n: number) => fmtNum(n);
const solo = (k: ClaveMoneda, n: number): Monedas => ({ ...CERO, [k]: n });
const iguales = (a: Bolsa, b: Bolsa) => (a === 'tesoro' ? b === 'tesoro' : b !== 'tesoro' && a.personajeId === b.personajeId);

// ── Qué bolsa está abierta (una sola a la vez, en cualquier pantalla del cofre) ──

let abierta: Bolsa | null = null;
const oyentes = new Set<() => void>();
const avisarOyentes = () => oyentes.forEach((f) => f());
/** Abre la bolsa de un personaje o la común (`'tesoro'`). Si ya estaba abierta, la cierra. */
export function abrirBolsaMonedas(b: Bolsa, alternar = false) {
  abierta = alternar && abierta && iguales(abierta, b) ? null : b;
  avisarOyentes();
}
const cerrarBolsa = () => { abierta = null; avisarOyentes(); };
const useAbierta = () => useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, () => abierta);

// ── Botón que abre una bolsa (en la ficha, en la columna, en el alijo) ──

export function BotonBolsaMonedas({ bolsa, className = '', children, titulo, sinCasilla = false }: {
  bolsa: Bolsa; className?: string; children?: ReactNode; titulo?: string;
  /** Sin la casilla con la bolsa (el contador de la barra superior, que se queda como era). */
  sinCasilla?: boolean;
}) {
  const { estado } = useCofre();
  const ab = useAbierta();
  const m = monedasDeBolsa(estado, bolsa);
  const nombre = bolsa === 'tesoro' ? 'Bolsa común' : `Bolsa de ${primerNombre(estado.personajes.find((p) => p.id === bolsa.personajeId)?.nombre ?? '')}`;
  return (
    <button type="button" className={`${sinCasilla ? '' : 'bmo-boton'} ${className} ${ab && iguales(ab, bolsa) ? 'abierta' : ''}`} aria-expanded={!!ab && iguales(ab, bolsa)}
      aria-label={`${nombre}: ${fmtPo(totalEnPo(m))} po. Abrir`} title={titulo ?? `${nombre} · ${fmtPo(totalEnPo(m))} po`}
      onClick={() => abrirBolsaMonedas(bolsa, true)}>
      {!sinCasilla && <span className="slot has bmo-slot" aria-hidden="true"><Icono d={ICONO_BOLSA} /></span>}
      {children}
    </button>
  );
}

// ── La ventana ──

type Vista = 'monedas' | 'cambio' | 'juntar' | 'pasar' | 'historial' | 'repartir' | 'resumen';

export function VentanaBolsaMonedas() {
  const b = useAbierta();
  const { estado } = useCofre();
  // Si se borra el personaje con su bolsa abierta, se cierra
  const existe = !b || b === 'tesoro' || estado.personajes.some((p) => p.id === b.personajeId);
  useEffect(() => { if (!existe) cerrarBolsa(); }, [existe]);
  if (!b || !existe) return null;
  return <Ventana key={b === 'tesoro' ? 'tesoro' : b.personajeId} bolsa={b} />;
}

function Ventana({ bolsa }: { bolsa: Bolsa }) {
  const { estado, rol } = useCofre();
  const { escala, ancho } = useLienzo();
  const [vista, setVista] = useState<Vista>('monedas');
  const [pasar, setPasar] = useState<{ k: ClaveMoneda; a: Bolsa | null } | null>(null);
  const [pos, setPos] = useState({ x: Math.round(ancho / 2 - 260), y: 150 });
  const m = monedasDeBolsa(estado, bolsa);
  const comun = bolsa === 'tesoro';
  const pj = comun ? null : estado.personajes.find((p) => p.id === bolsa.personajeId)!;
  // Sacar de ella: la común, cualquiera; la de un personaje, su jugador o el Máster
  const puede = !!rol && rol.tipo !== 'espectador' && (comun || !motivoSinPermiso(estado, rol, { personajeId: bolsa.personajeId }));
  const titulo = comun ? 'Bolsa común' : `Bolsa de ${primerNombre(pj!.nombre)}`;

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') (vista === 'monedas' ? cerrarBolsa() : setVista('monedas')); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [vista]);

  const moverVentana = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as Element).closest('button, input')) return;
    const x0 = e.clientX, y0 = e.clientY, p0 = pos;
    const mov = (ev: PointerEvent) => setPos({ x: Math.round(p0.x + (ev.clientX - x0) / escala), y: Math.max(0, Math.round(p0.y + (ev.clientY - y0) / escala)) });
    const fin = () => { window.removeEventListener('pointermove', mov); window.removeEventListener('pointerup', fin); window.removeEventListener('blur', fin); };
    window.addEventListener('pointermove', mov);
    window.addEventListener('pointerup', fin);
    window.addEventListener('blur', fin);
  };

  const irPasar = (k: ClaveMoneda, a: Bolsa | null) => { setPasar({ k, a }); setVista('pasar'); };
  const volver = () => setVista('monedas');
  const SUB: Record<Exclude<Vista, 'monedas'>, string> = {
    cambio: 'Cambiar monedas', juntar: 'Juntar monedas', pasar: 'Pasar monedas', historial: 'Historial', repartir: 'Repartir', resumen: 'Resumen de la party',
  };

  return (
    <Capa>
      <section className="panel bmo-ventana" role="dialog" aria-label={titulo} style={{ left: pos.x, top: pos.y }}>
        <Esquinas />
        <header className="bmo-cab" onPointerDown={moverVentana}>
          {vista !== 'monedas'
            ? <button type="button" className="ajustes-volver" aria-label="Volver a la bolsa" onClick={volver}>‹</button>
            : <span className="slot has bmo-slot" aria-hidden="true"><Icono d={ICONO_BOLSA} /></span>}
          <div className="bmo-titulo">
            <h2>{titulo}</h2>
            <span>{vista !== 'monedas' ? <b className="bmo-sub">{SUB[vista]}</b> : comun ? 'En el alijo de la party' : 'La lleva encima'}</span>
          </div>
          <div className="bmo-total"><span>Vale en total</span><b>{fmtPo(totalEnPo(m))} <Moneda k="po" tam={24} /></b></div>
          <button type="button" className="ibtn" aria-label={`Cerrar ${titulo}`} title="Cerrar" onClick={cerrarBolsa}><Icono d={UI.cruz} /></button>
        </header>
        {vista === 'monedas' && <VistaMonedas bolsa={bolsa} puede={puede} onVista={setVista} onArrastrar={irPasar} />}
        {vista === 'cambio' && <VistaCambio bolsa={bolsa} onHecho={volver} />}
        {vista === 'juntar' && <VistaJuntar bolsa={bolsa} onHecho={volver} />}
        {vista === 'pasar' && <VistaPasar bolsa={bolsa} inicial={pasar} onHecho={volver} />}
        {vista === 'historial' && <VistaHistorial bolsa={bolsa} />}
        {vista === 'repartir' && <VistaRepartir onHecho={volver} />}
        {vista === 'resumen' && <VistaResumen />}
      </section>
    </Capa>
  );
}

function VistaMonedas({ bolsa, puede, onVista, onArrastrar }: {
  bolsa: Bolsa; puede: boolean; onVista: (v: Vista) => void; onArrastrar: (k: ClaveMoneda, a: Bolsa | null) => void;
}) {
  const { estado, monedas, rol } = useCofre();
  const avisar = useAvisar();
  const m = monedasDeBolsa(estado, bolsa);
  const activas = monedasActivas(estado);
  const comun = bolsa === 'tesoro';
  const esDm = rol?.tipo === 'dm';
  const nombre = comun ? 'la bolsa común' : `la bolsa de ${primerNombre(estado.personajes.find((p) => p.id === (bolsa as { personajeId: string }).personajeId)?.nombre ?? '')}`;
  // Quitar a mano (gastar): quien puede sacar de ella (el Máster en cualquiera; el jugador en la suya; la común, todos).
  // Añadir monedas que no salen de ningún sitio, solo el Máster (D1, roles.ts)
  const ajusta = puede;
  const anade = puede && !motivoCrearDeLaNada(rol);
  const ajustar = (k: ClaveMoneda, n: number) => {
    const r = monedas([{ bolsa, delta: solo(k, n) }], `${n > 0 ? 'Añadió' : 'Quitó'} ${Math.abs(n)} ${k.toUpperCase()} ${n > 0 ? 'a' : 'de'} ${nombre}`);
    if (!r.ok) avisar(r.motivo, true);
  };
  return (
    <>
      <div className="bmo-filas">
        {activas.map((k) => (
          <div key={k} className={`bmo-fila ${m[k] ? '' : 'cero'}`}>
            <MonedaArrastrable k={k} bolsa={bolsa} activa={puede && m[k] > 0} onSoltar={(a) => onArrastrar(k, a)} />
            <span className="bmo-n"><b>{NOMBRE_MONEDA[k]}</b><small>{EQUIVALE[k]}</small></span>
            <span className="bmo-c">{fmtNum(m[k])}</span>
            {ajusta && <>
              <button type="button" className="mini" aria-label={`Quitar ${NOMBRE_MONEDA[k].toLowerCase()} (Mayús: 10)`} title="Quitar (Mayús: 10)" disabled={!m[k]} onClick={(e) => ajustar(k, -Math.min(m[k], e.shiftKey ? 10 : 1))}><Icono d={UI.menos} /></button>
              {anade && <button type="button" className="mini" aria-label={`Añadir ${NOMBRE_MONEDA[k].toLowerCase()} (Mayús: 10)`} title="Añadir (Mayús: 10)" onClick={(e) => ajustar(k, e.shiftKey ? 10 : 1)}><Icono d={UI.mas} /></button>}
            </>}
          </div>
        ))}
      </div>
      {puede && <p className="bmo-ayuda">Arrastra una moneda a un retrato o al alijo para pasarla.</p>}
      {monedasPesan(estado) && !comun && <p className="bmo-ayuda">Pesan {fmtKg((valorMonedas(m) / 50) * 0.45)} kg (50 monedas = 1 libra).</p>}
      <div className="bmo-acciones">
        {puede && <>
          <button type="button" className="btn pri" disabled={vacia(m)} onClick={() => onVista('cambio')}>Cambiar</button>
          <button type="button" className="btn sec" disabled={vacia(m)} onClick={() => onVista('juntar')}>Juntar monedas</button>
          <button type="button" className="btn sec" disabled={vacia(m)} onClick={() => onArrastrar(activas.find((k) => m[k] > 0) ?? activas[0], null)}>Pasar…</button>
        </>}
        {/* Repartir a partes iguales lo hace el Máster (diseño aprobado, punto 6) */}
        {comun && esDm && <button type="button" className="btn sec" disabled={vacia(m) || !estado.personajes.length} onClick={() => onVista('repartir')}>Repartir</button>}
        <button type="button" className="btn sec" onClick={() => onVista('historial')}>Historial</button>
        {comun && <button type="button" className="btn sec" onClick={() => onVista('resumen')}>Resumen de la party</button>}
      </div>
    </>
  );
}

const valorMonedas = (m: Monedas) => m.ppt + m.po + m.pe + m.pp + m.pc;

// ── Arrastrar una moneda: a un retrato, a la columna de un personaje o al alijo ──

/** La bolsa a la que apunta un elemento con `data-drop` («pj:<id>…», «alijo…»), o null. */
function bolsaDeDestino(el: Element | null): Bolsa | null {
  const clave = el?.closest('[data-drop]')?.getAttribute('data-drop') ?? '';
  if (clave.startsWith('alijo') || clave === 'bm:tesoro') return 'tesoro';
  const pj = /^(?:pj|bm):([^:#]+)/.exec(clave);
  return pj ? { personajeId: pj[1] } : null;
}

function MonedaArrastrable({ k, bolsa, activa, onSoltar }: { k: ClaveMoneda; bolsa: Bolsa; activa: boolean; onSoltar: (a: Bolsa) => void }) {
  const { estado } = useCofre();
  const [fantasma, setFantasma] = useState<{ x: number; y: number; a: Bolsa | null } | null>(null);
  const marcado = useRef<Element | null>(null);
  const empezar = (e: React.PointerEvent) => {
    if (!activa || e.button !== 0) return;
    e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY;
    let movido = false;
    const marcar = (el: Element | null) => {
      if (marcado.current === el) return;
      marcado.current?.classList.remove('bmo-sobre');
      el?.classList.add('bmo-sobre');
      marcado.current = el;
    };
    const mov = (ev: PointerEvent) => {
      if (!movido && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      movido = true;
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      const a = bolsaDeDestino(el);
      const valida = a && !iguales(a, bolsa) ? a : null;
      marcar(valida ? el!.closest('[data-drop]') : null);
      setFantasma({ x: ev.clientX, y: ev.clientY, a: valida });
    };
    const fin = (ev: PointerEvent) => {
      limpiar();
      if (!movido) return;
      const a = bolsaDeDestino(document.elementFromPoint(ev.clientX, ev.clientY));
      if (a && !iguales(a, bolsa)) onSoltar(a);
    };
    const tecla = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.stopPropagation(); limpiar(); } };
    const limpiar = () => {
      window.removeEventListener('pointermove', mov);
      window.removeEventListener('pointerup', fin);
      window.removeEventListener('pointercancel', limpiar);
      window.removeEventListener('keydown', tecla, true);
      marcar(null);
      setFantasma(null);
    };
    window.addEventListener('pointermove', mov);
    window.addEventListener('pointerup', fin);
    window.addEventListener('pointercancel', limpiar);
    window.addEventListener('keydown', tecla, true);
  };
  const destino = fantasma?.a ? (fantasma.a === 'tesoro' ? 'la bolsa común' : primerNombre(estado.personajes.find((p) => p.id === (fantasma.a as { personajeId: string }).personajeId)?.nombre ?? '')) : null;
  return (
    <>
      <span className={`bmo-moneda ${activa ? 'arrastrable' : ''}`} onPointerDown={empezar} title={activa ? 'Arrástrala a un retrato o al alijo' : undefined}>
        <Moneda k={k} tam={40} />
      </span>
      {fantasma && createPortal(
        <div className="bmo-fantasma" style={{ left: fantasma.x, top: fantasma.y }}>
          <Moneda k={k} tam={36} titulo={false} />
          {destino && <span>Dar a {destino}</span>}
        </div>, document.body)}
    </>
  );
}

// ── Cambio de divisa ──

function SelectorMoneda({ valor, onCambio, etiqueta, deshabilitada }: { valor: ClaveMoneda; onCambio: (k: ClaveMoneda) => void; etiqueta: string; deshabilitada?: (k: ClaveMoneda) => boolean }) {
  const activas = monedasActivas(useCofre().estado);
  return (
    <div className="bmo-elige" role="radiogroup" aria-label={etiqueta}>
      {activas.map((k) => (
        <button key={k} type="button" role="radio" aria-checked={k === valor} className={k === valor ? 'on' : ''} disabled={deshabilitada?.(k)} onClick={() => onCambio(k)} title={NOMBRE_MONEDA[k]}>
          <Moneda k={k} tam={28} titulo={false} /><span>{k}</span>
        </button>
      ))}
    </div>
  );
}

function Cantidad({ valor, onCambio, max, etiqueta }: { valor: number; onCambio: (n: number) => void; max?: number; etiqueta: string }) {
  return (
    <input className="inp bmo-cant" inputMode="numeric" aria-label={etiqueta} value={valor || ''} placeholder="0"
      onChange={(e) => { const n = parseInt(e.target.value.replace(/\D/g, ''), 10) || 0; onCambio(max != null ? Math.min(max, n) : n); }}
      onFocus={(e) => e.target.select()} />
  );
}

function VistaCambio({ bolsa, onHecho }: { bolsa: Bolsa; onHecho: () => void }) {
  const { estado, monedas } = useCofre();
  const avisar = useAvisar();
  const m = monedasDeBolsa(estado, bolsa);
  const activas = monedasActivas(estado);
  const [de, setDe] = useState<ClaveMoneda>(() => [...activas].reverse().find((k) => m[k] > 0) ?? activas[activas.length - 1]);
  // Por defecto, la moneda inmediatamente mayor (de cobre a plata, de plata a electro…); si es la mayor, la siguiente
  const [a, setA] = useState<ClaveMoneda>(() => activas.slice(0, activas.indexOf(de)).pop() ?? activas.find((k) => k !== de) ?? de);
  const [n, setN] = useState(() => m[de]);
  const c = cambioDivisa(Math.min(n, m[de]), de, a);
  const motivo = de === a ? 'Elige dos monedas distintas'
    : n > m[de] ? `Solo tienes ${fmtNum(m[de])} ${de.toUpperCase()}`
    : !c ? `${n || 0} ${de.toUpperCase()} no llegan a 1 ${a.toUpperCase()}`
    : '';
  const aceptar = () => {
    if (!c) return;
    const r = monedas([{ bolsa, delta: sumar(solo(de, -c.entrega), solo(a, c.recibe)) }], `Cambió ${c.entrega} ${de.toUpperCase()} por ${c.recibe} ${a.toUpperCase()}`);
    if (!r.ok) return avisar(r.motivo, true);
    avisar(`Cambio hecho: ${c.entrega} ${de.toUpperCase()} → ${c.recibe} ${a.toUpperCase()}`);
    onHecho();
  };
  return (
    <div className="bmo-cuerpo">
      <div className="bmo-cambio">
        <div className="bmo-lado">
          <span className="k">Entregas</span>
          <SelectorMoneda valor={de} onCambio={(k) => { setDe(k); setN(m[k]); }} etiqueta="Moneda que entregas" deshabilitada={(k) => !m[k]} />
          <Cantidad valor={n} onCambio={setN} etiqueta="Cantidad que entregas" />
          <span className="bmo-tiene">Tiene {fmtNum(m[de])} {de}</span>
        </div>
        <Icono d={UI.flecha} size={26} className="bmo-flecha" />
        <div className="bmo-lado">
          <span className="k">Recibes</span>
          <SelectorMoneda valor={a} onCambio={setA} etiqueta="Moneda que recibes" deshabilitada={(k) => k === de} />
        </div>
      </div>
      <div className="bmo-resumen">
        <div className="ent"><span className="k">Se entrega</span><b>{fmtNum(c?.entrega ?? 0)} <Moneda k={de} tam={24} /></b></div>
        <div className="rec"><span className="k">Se recibe</span><b>{fmtNum(c?.recibe ?? 0)} <Moneda k={a} tam={24} /></b></div>
        <div className="que"><span className="k">Se queda como estaba</span><b>{fmtNum(Math.max(0, Math.min(n, m[de]) - (c?.entrega ?? 0)))} <Moneda k={de} tam={24} /></b></div>
      </div>
      <p className="bmo-ayuda">1 pp = 10 pc · 1 pe = 5 pp · 1 po = 10 pp · 1 ppt = 10 po. Nunca se crea ni se pierde valor.</p>
      {motivo && <span className="mon-error" role="alert"><TextoConMonedas texto={motivo} /></span>}
      <div className="bmo-acciones">
        <button type="button" className="btn sec" onClick={onHecho}>Cancelar</button>
        <button type="button" className="btn pri" disabled={!!motivo} onClick={aceptar}>Cambiar</button>
      </div>
    </div>
  );
}

// ── Juntar ──

function MiniBolsa({ m, titulo }: { m: Monedas; titulo: string }) {
  const activas = monedasActivas(useCofre().estado);
  return (
    <div className="bmo-mini">
      <span className="k">{titulo}</span>
      {activas.map((k) => <span key={k} className={m[k] ? '' : 'cero'}><Moneda k={k} tam={22} />{fmtNum(m[k])}</span>)}
    </div>
  );
}

function VistaJuntar({ bolsa, onHecho }: { bolsa: Bolsa; onHecho: () => void }) {
  const { estado, monedas } = useCofre();
  const avisar = useAvisar();
  const m = monedasDeBolsa(estado, bolsa);
  const despues = juntarMonedas(m, monedasActivas(estado));
  const igual = (Object.keys(m) as ClaveMoneda[]).every((k) => m[k] === despues[k]);
  const aceptar = () => {
    const r = monedas([{ bolsa, delta: sumar(despues, { ppt: -m.ppt, po: -m.po, pe: -m.pe, pp: -m.pp, pc: -m.pc }) }], 'Juntó sus monedas en las más grandes');
    if (!r.ok) return avisar(r.motivo, true);
    avisar('Monedas juntadas');
    onHecho();
  };
  return (
    <div className="bmo-cuerpo">
      <p className="bmo-ayuda">Todo a las monedas más grandes posibles, sin electro. El valor no cambia.</p>
      <div className="bmo-antes-despues">
        <MiniBolsa m={m} titulo="Antes" />
        <Icono d={UI.flecha} size={24} className="bmo-flecha" />
        <MiniBolsa m={despues} titulo="Después" />
      </div>
      <p className="bmo-ayuda">Mismo valor: {fmtPo(totalEnPo(m))} po · {fmtNum(valorMonedas(m))} monedas → {fmtNum(valorMonedas(despues))} monedas.</p>
      {igual && <span className="mon-error" role="status">Ya están juntas: no hay nada que cambiar.</span>}
      <div className="bmo-acciones">
        <button type="button" className="btn sec" onClick={onHecho}>Cancelar</button>
        <button type="button" className="btn pri" disabled={igual} onClick={aceptar}>Juntar</button>
      </div>
    </div>
  );
}

// ── Pasar ──

function VistaPasar({ bolsa, inicial, onHecho }: { bolsa: Bolsa; inicial: { k: ClaveMoneda; a: Bolsa | null } | null; onHecho: () => void }) {
  const { estado, rol, monedas, soltarMonedas } = useCofre();
  const avisar = useAvisar();
  const m = monedasDeBolsa(estado, bolsa);
  // Al suelo del mapa, a los pies de quien las lleva (las de la bolsa común, a los del personaje del jugador)
  const aPies = bolsa !== 'tesoro' ? bolsa.personajeId : rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const sitio = aPies ? sitioDeActor(estado, escenaDe(estado, aPies)?.id, aPies) : null;
  const [suelo, setSuelo] = useState(false);
  const alSuelo = suelo && !!sitio;
  const [k, setK] = useState<ClaveMoneda>(inicial?.k ?? 'po');
  const [a, setA] = useState<Bolsa | null>(inicial?.a ?? null);
  const [n, setN] = useState(() => Math.min(m[inicial?.k ?? 'po'], 1));
  const destinos: Bolsa[] = [...estado.personajes.map((p) => ({ personajeId: p.id })), 'tesoro' as const].filter((x) => !iguales(x, bolsa));
  const nombre = (x: Bolsa) => (x === 'tesoro' ? 'Bolsa común' : primerNombre(estado.personajes.find((p) => p.id === x.personajeId)?.nombre ?? ''));
  const cambios: Cambio[] = a ? [{ bolsa, delta: solo(k, -n) }, { bolsa: a, delta: solo(k, n) }] : [];
  const prueba = a && n > 0 ? aplicarMonedas(estado, cambios, '', '') : null;
  const aceptar = () => {
    if (alSuelo) {
      const r = soltarMonedas(bolsa, solo(k, n), sitio);
      if (!r.ok) return avisar(r.motivo, true);
      avisar(`${n} ${k.toUpperCase()} en el suelo`);
      onHecho();
      return;
    }
    if (!a) return;
    const desc = `Pasó ${n} ${k.toUpperCase()} de ${bolsa === 'tesoro' ? 'la bolsa común' : nombre(bolsa)} a ${a === 'tesoro' ? 'la bolsa común' : nombre(a)}`;
    const r = monedas(cambios, desc);
    if (!r.ok) return avisar(r.motivo, true);
    avisar(desc);
    onHecho();
  };
  return (
    <div className="bmo-cuerpo">
      <span className="k">Qué moneda</span>
      <SelectorMoneda valor={k} onCambio={(x) => { setK(x); setN(Math.min(n || 1, m[x])); }} etiqueta="Moneda que pasas" deshabilitada={(x) => !m[x]} />
      <span className="k">A quién</span>
      <div className="bmo-destinos">
        {destinos.map((x) => {
          const p = x === 'tesoro' ? null : estado.personajes.find((y) => y.id === x.personajeId);
          return (
            <button key={x === 'tesoro' ? 'tesoro' : x.personajeId} type="button" className={`bmo-dest ${!alSuelo && a && iguales(a, x) ? 'on' : ''}`}
              data-drop={x === 'tesoro' ? 'bm:tesoro' : `bm:${x.personajeId}`} onClick={() => { setA(x); setSuelo(false); }}>
              <span className="bmo-ret" style={p ? { borderColor: p.color } : undefined}>
                {p ? (<Imagen src={p.imagenUrl} alt="" siFalla={iniciales(p.nombre)} />) : <Icono d={ICONO_BOLSA} size={22} />}
              </span>
              {nombre(x)}
            </button>
          );
        })}
        {sitio && (
          <button type="button" className={`bmo-dest ${alSuelo ? 'on' : ''}`} title="En el mapa, a los pies de quien las lleva" onClick={() => setSuelo(true)}>
            <span className="bmo-ret"><Icono d={UI.flecha} size={22} /></span>
            Al suelo
          </button>
        )}
      </div>
      <span className="k">Cuántas</span>
      <div className="bmo-coger">
        <Moneda k={k} tam={30} />
        <input type="range" min={0} max={m[k]} value={n} aria-label="Cuántas pasar" onChange={(e) => setN(Number(e.target.value))} />
        <Cantidad valor={n} onCambio={setN} max={m[k]} etiqueta="Cuántas pasar" />
        <span className="bmo-tiene">de {fmtNum(m[k])}</span>
      </div>
      {!alSuelo && prueba && !prueba.ok && <span className="mon-error" role="alert">{prueba.motivo}</span>}
      <div className="bmo-acciones">
        <button type="button" className="btn sec" onClick={onHecho}>Cancelar</button>
        <button type="button" className="btn pri" disabled={!n || (!alSuelo && (!a || (prueba !== null && !prueba.ok)))} onClick={aceptar}>{alSuelo ? 'Dejar en el suelo' : a ? `Dar a ${nombre(a)}` : 'Elige a quién'}</button>
      </div>
    </div>
  );
}

// ── Historial ──

function Delta({ d }: { d: Monedas }) {
  const ks = (['ppt', 'po', 'pe', 'pp', 'pc'] as ClaveMoneda[]).filter((k) => d[k]);
  return (
    <span className="bmo-delta">
      {ks.map((k) => <span key={k} className={d[k] > 0 ? 'mas' : 'menos'}>{d[k] > 0 ? '+' : '−'}{fmtNum(Math.abs(d[k]))}<Moneda k={k} tam={18} /></span>)}
    </span>
  );
}

function VistaHistorial({ bolsa }: { bolsa: Bolsa }) {
  const { estado } = useCofre();
  const lista = historialDe(estado, bolsa);
  const hora = (t: number) => new Date(t).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const nuevos = lista.filter((x) => !x.anterior), viejos = lista.filter((x) => x.anterior);
  const fila = ({ r, d }: (typeof lista)[number]) => (
    <li key={r.id}>
      <span className="bmo-h-txt"><TextoConMonedas texto={r.texto} /></span>
      {d && <Delta d={d} />}
      <small>{hora(r.fecha)} · {r.actor}</small>
    </li>
  );
  return (
    <div className="bmo-cuerpo">
      {!lista.length && <p className="bmo-ayuda">Todavía no ha entrado ni salido ninguna moneda.</p>}
      {nuevos.length > 0 && <ul className="bmo-historial">{nuevos.map(fila)}</ul>}
      {viejos.length > 0 && <>
        <span className="k">Historial anterior (del tesoro)</span>
        <ul className="bmo-historial">{viejos.map(fila)}</ul>
      </>}
    </div>
  );
}

// ── Repartir la bolsa común ──

function VistaRepartir({ onHecho }: { onHecho: () => void }) {
  const { estado, monedas } = useCofre();
  const avisar = useAvisar();
  const comun = estado.party.tesoro;
  const activas = monedasActivas(estado);
  const [botin, setBotin] = useState<Monedas>(() => ({ ...comun }));
  const [sel, setSel] = useState<string[]>(() => estado.personajes.map((p) => p.id));
  const [convertir, setConvertir] = useState(false);
  const ids = estado.personajes.filter((p) => sel.includes(p.id)).map((p) => p.id);
  const { cambios, cada, resto } = cambiosReparto(botin, ids, convertir, activas);
  const prueba = !vacia(botin) && ids.length ? aplicarMonedas(estado, cambios, '', '') : null;
  const sobraEnBolsa = sumar(resto, sumar(comun, { ppt: -botin.ppt, po: -botin.po, pe: -botin.pe, pp: -botin.pp, pc: -botin.pc }));
  const alternar = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const aceptar = () => {
    const nombres = estado.personajes.filter((p) => ids.includes(p.id)).map((p) => primerNombre(p.nombre)).join(', ');
    const r = monedas(cambios, `Repartió ${texto(botin)} de la bolsa común entre ${nombres}: ${texto(cada)} cada uno`);
    if (!r.ok) return avisar(r.motivo, true);
    avisar(`Reparto hecho: ${texto(cada)} para cada uno`);
    onHecho();
  };
  return (
    <div className="bmo-cuerpo">
      <span className="k">Qué se reparte</span>
      <div className="bmo-campos">
        {activas.map((k) => (
          <label key={k}>
            <Moneda k={k} tam={28} />
            <Cantidad valor={botin[k]} onCambio={(n) => setBotin({ ...botin, [k]: n })} max={comun[k]} etiqueta={`${NOMBRE_MONEDA[k]} a repartir`} />
          </label>
        ))}
      </div>
      <span className="k">Entre</span>
      <div className="mon-quien">
        {estado.personajes.map((p) => {
          const on = sel.includes(p.id);
          return (
            <button key={p.id} type="button" role="checkbox" aria-checked={on} className={`pick ${on ? 'on' : ''}`} onClick={() => alternar(p.id)}>
              <span className="caja">{on && <Icono d={UI.check} size={14} />}</span>
              <span className="punto" style={{ background: p.color }} />{primerNombre(p.nombre)}
            </button>
          );
        })}
      </div>
      <span className="k">Cada uno recibe</span>
      <div className="bmo-recibe">
        {!ids.length ? <span className="bmo-ayuda">Elige al menos a uno.</span>
          : vacia(cada) ? <span className="bmo-ayuda">No llega para nadie.</span>
          : activas.filter((k) => cada[k]).map((k) => <span key={k}>{fmtNum(cada[k])} <Moneda k={k} tam={24} /></span>)}
      </div>
      <span className="bmo-ayuda">Se queda en la bolsa común: <b><TextoConMonedas texto={texto(sobraEnBolsa)} /></b></span>
      <label className="mon-convertir">
        <input type="checkbox" checked={convertir} onChange={(e) => setConvertir(e.target.checked)} />
        <span>Pasarlo a la moneda más alta posible</span>
      </label>
      {prueba && !prueba.ok && <span className="mon-error" role="alert">{prueba.motivo}</span>}
      <div className="bmo-acciones">
        <button type="button" className="btn sec" onClick={onHecho}>Cancelar</button>
        <button type="button" className="btn pri" disabled={vacia(botin) || !ids.length || vacia(cada) || (prueba !== null && !prueba.ok)} onClick={aceptar}>Repartir entre {ids.length}</button>
      </div>
    </div>
  );
}

// ── Resumen de la party (lo que antes era «Monedas por personaje») ──

function VistaResumen() {
  const { estado } = useCofre();
  const activas = monedasActivas(estado);
  const total = estado.personajes.reduce((s, p) => sumar(s, p.monedas), estado.party.tesoro);
  return (
    <div className="bmo-cuerpo">
      <table className="bmo-tabla">
        <thead>
          <tr>
            <th>Bolsa</th>
            {activas.map((k) => <th key={k} title={NOMBRE_MONEDA[k]}><Moneda k={k} tam={20} titulo={false} /><span className="sr-only">{NOMBRE_MONEDA[k]}</span></th>)}
            <th>Total <Moneda k="po" tam={18} titulo={false} /></th>
          </tr>
        </thead>
        <tbody>
          {estado.personajes.map((p) => (
            <tr key={p.id} onClick={() => abrirBolsaMonedas({ personajeId: p.id })} title={`Abrir la bolsa de ${p.nombre}`}>
              <td><span className="punto" style={{ background: p.color }} />{primerNombre(p.nombre)}</td>
              {activas.map((k) => <td key={k}>{fmtNum(p.monedas[k])}</td>)}
              <td><b>{fmtPo(totalEnPo(p.monedas))}</b></td>
            </tr>
          ))}
          <tr>
            <td>Bolsa común</td>
            {activas.map((k) => <td key={k}>{fmtNum(estado.party.tesoro[k])}</td>)}
            <td><b>{fmtPo(totalEnPo(estado.party.tesoro))}</b></td>
          </tr>
          <tr className="total">
            <td>Toda la party</td>
            {activas.map((k) => <td key={k}>{fmtNum(total[k])}</td>)}
            <td><b>{fmtPo(totalEnPo(total))}</b></td>
          </tr>
        </tbody>
      </table>
      <p className="bmo-ayuda">Clic en un personaje para abrir su bolsa.</p>
    </div>
  );
}
