// Lo que hay puesto en el mapa y no es una ficha (domain/cosasMapa.ts): los cofres de botín, los vendedores y lo que está
// en el suelo. Un clic hace lo suyo: el cofre se abre (o enseña cómo abrirlo), el vendedor saca su tienda y el montón
// enseña lo que hay para cogerlo. El Máster además los arrastra a otra casilla y, con clic derecho, los enseña, los
// esconde o los quita. Se ponen desde la pestaña «Botín y tiendas» (CajonBotin.tsx).

import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject, type PointerEvent as PE, type ReactNode } from 'react';
import { textoSalida, tierVisto, type Cofre } from '../../domain/cofres';
import { CLAVES } from '../../domain/monedas';
import { cosasDeEscena, enSuelo, motivoAlcance, type Monton, type SitioMapa } from '../../domain/cosasMapa';
import type { Escena } from '../../domain/escenas';
import { herramientasDe } from '../../domain/herramientas';
import { CLASE_RAREZA, primerNombre } from '../../domain/reglas';
import { vendedorDe, type Tienda } from '../../domain/tiendas';
import type { Objeto, Propietario } from '../../domain/tipos';
import type { Campo } from '../../domain/vision';
import { useCofre } from '../../store/cofre';
import { abrirTiendaMesa } from '../../store/tiendaMesa';
import { useAbrirCofre } from '../abrirCofre';
import { useAvisar } from '../avisos';
import { useDetalle } from '../detalleCtx';
import { DibujoCofre } from '../DibujoCofre';
import { UI } from '../iconos';
import { ICONO_BOLSA } from '../BolsaMonedas';
import { fmtNum, Icono, ImagenObjeto, Moneda } from '../piezas';
import { TarjetaCofre } from '../TarjetaCofre';
import { Token } from '../Token';
import { useAreaViva } from './AreaMesa';
import { useDentroDelMapa } from './dentroDelMapa';
import type { ControlTablero } from './TableroLienzo';
import type { Rejilla } from './Trazos';
import '../../styles/cofres.css';

/** Cuánto hay que mover el ratón, en casillas, para que sea arrastrar y no un clic. */
const UMBRAL = 0.25;

type Abierta = { que: 'cofre' | 'tienda'; id: string } | { que: 'monton'; clave: string } | null;

export function CosasMesa({ escena, g, esDm, campo, quieto, control, enCriatura }: {
  escena: Escena | undefined; g: Rejilla; esDm: boolean; campo: Campo | null;
  /** Hay una herramienta del mapa en la mano: se ven, pero no se tocan. */
  quieto: boolean; control: MutableRefObject<ControlTablero | null>;
  /** La criatura que hay en una casilla: al soltar en ella un vendedor, la lleva ella. */
  enCriatura: (x: number, y: number) => string | undefined;
}) {
  const { estado, rol, hacerMesa, mover } = useCofre();
  const avisar = useAvisar();
  const { pjId, abrir } = useAbrirCofre();
  const [abierta, setAbierta] = useState<Abierta>(null);
  // Mientras se apunta un área, un clic en el cofre es un clic en el mapa
  const area = useAreaViva();
  const cerrar = () => setAbierta(null);
  const { cofres, tiendas, montones } = cosasDeEscena(estado, escena?.id, { esDm }, campo);
  const h = herramientasDe(estado);
  if (!escena) return null;

  const llega = (s: SitioMapa) => {
    const m = !esDm && pjId ? motivoAlcance(estado, pjId, s) : null;
    if (m) avisar(m, true);
    return !m;
  };
  const colocar = (cosa: 'cofre' | 'tienda', cosaId: string) => (x: number, y: number) => {
    const c = cosa === 'tienda' ? enCriatura(x, y) : undefined;
    const m = hacerMesa({ tipo: 'poner-cosa', cosa, cosaId, sitio: c ? null : { escenaId: escena.id, x, y }, ...(c ? { instanciaId: c } : {}) });
    if (m) avisar(m, true);
  };
  const comun = { g, quieto: quieto || !!area, control };
  const tocarCofre = (c: Cofre) => {
    if (abierta?.que === 'cofre' && abierta.id === c.id) { cerrar(); return; }
    // Sin llave, un jugador lo abre con el mismo clic; en lo demás hay algo que elegir
    if (!c.abierto && !c.cerrado && !c.pide && !esDm && rol?.tipo === 'jugador') { if (llega(c.mapa!)) abrir(c); return; }
    if (esDm || c.abierto || llega(c.mapa!)) setAbierta({ que: 'cofre', id: c.id });
  };

  const cofreAb = abierta?.que === 'cofre' ? cofres.find((c) => c.id === abierta.id) : undefined;
  const tiendaAb = abierta?.que === 'tienda' ? tiendas.find((t) => t.id === abierta.id) : undefined;
  const montonAb = abierta?.que === 'monton' ? montones.find((m) => m.clave === abierta.clave) : undefined;
  return (
    <>
      {h.cofres && cofres.map((c) => (
        <Cosa key={c.id} {...comun} callada={cofreAb?.id === c.id} sitio={c.mapa!} clase={`cofre ${c.abierto ? 'vacio' : ''} ${c.visible || c.abierto ? '' : 'escondida'}`}
          titulo={`${c.nombre}${c.abierto ? ' (abierto)' : c.cerrado ? ' (cerrado con llave)' : ''}${esDm && !c.visible && !c.abierto ? ' · la party no lo ve' : ''}`}
          onClic={() => tocarCofre(c)} onMenu={esDm ? () => setAbierta({ que: 'cofre', id: c.id }) : undefined} onColocar={esDm ? colocar('cofre', c.id) : undefined}>
          <DibujoCofre tier={tierVisto(c)} color={c.color} abierto={!!c.abierto} size={g.px * 0.94} className={c.pide && !c.abierto ? 'tiembla' : ''} />
          {c.cerrado && !c.abierto && <i className="cm-llave" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 10V8a5 5 0 0 1 10 0v2h1.5v10h-13V10zm2.2 0h5.6V8a2.8 2.8 0 0 0-5.6 0z" /></svg></i>}
        </Cosa>
      ))}
      {h.tiendas && tiendas.map((t) => {
        const v = vendedorDe(estado, t);
        return (
          <Cosa key={t.id} {...comun} callada={tiendaAb?.id === t.id} sitio={t.mapa!} clase={`tienda ${t.abierta ? '' : 'escondida'}`}
            titulo={`${t.nombre}${v ? ` · ${v.nombre}` : ''}${esDm && !t.abierta ? ' · cerrada: la party no la ve' : ': entrar'}`}
            onClic={() => { cerrar(); abrirTiendaMesa(t.id); }} onMenu={esDm ? () => setAbierta({ que: 'tienda', id: t.id }) : undefined} onColocar={esDm ? colocar('tienda', t.id) : undefined}>
            <Token nombre={v?.nombre ?? t.nombre} token={v?.imagenUrl} tam={g.px * 0.9} pv={1} max={1} modoVida="oculta" bando="aliado" />
            <span className="cm-rotulo">{t.nombre}</span>
          </Cosa>
        );
      })}
      {montones.map((m) => (
        <Cosa key={m.clave} {...comun} callada={montonAb?.clave === m.clave} sitio={m.sitio} clase={`monton ${m.escondido ? 'escondida' : ''}`}
          titulo={`En el suelo: ${m.objetos.map((o) => o.nombre).join(', ')}${m.escondido ? ' · la party no lo ve' : ''}`}
          onClic={() => { if (abierta?.que === 'monton' && abierta.clave === m.clave) cerrar(); else if (llega(m.sitio)) setAbierta({ que: 'monton', clave: m.clave }); }}
          onMenu={esDm ? () => setAbierta({ que: 'monton', clave: m.clave }) : undefined}
          onColocar={esDm ? (x, y) => { for (const o of m.objetos) mover(o.id, { propietario: enSuelo({ escenaId: escena.id, x, y }) }, undefined, o.propietario); } : undefined}>
          <span className={`cm-saco ${m.objetos.length === 1 ? CLASE_RAREZA[m.objetos[0].rareza] : ''}`}>
            {m.objetos.every((o) => o.monedas) ? <Icono d={ICONO_BOLSA} size={Math.round(g.px * 0.34)} /> : m.objetos.length === 1 ? <ImagenObjeto o={m.objetos[0]} /> : <Icono d={UI.cofre} size={Math.round(g.px * 0.34)} />}
          </span>
          {(m.objetos.length > 1 || m.objetos[0].cantidad > 1) && <b className="cm-n">{m.objetos.length > 1 ? m.objetos.length : `×${m.objetos[0].cantidad}`}</b>}
        </Cosa>
      ))}
      {cofreAb && <PanelCofre c={cofreAb} g={g} esDm={esDm} onCerrar={cerrar} />}
      {tiendaAb && <PanelTienda t={tiendaAb} g={g} onCerrar={cerrar} />}
      {montonAb && <PanelMonton m={montonAb} g={g} esDm={esDm} pjId={pjId} onCerrar={cerrar} />}
    </>
  );
}

/** Una cosa en su casilla: el clic, el clic derecho y, para el Máster, arrastrarla a otra. */
function Cosa({ sitio, g, clase, titulo, callada, quieto, control, onClic, onMenu, onColocar, children }: {
  sitio: SitioMapa; g: Rejilla; clase: string; titulo: string; /** Su cuadro está abierto: el letrero lo taparía. */ callada: boolean; quieto: boolean; control: MutableRefObject<ControlTablero | null>;
  onClic: () => void; onMenu?: () => void; onColocar?: (x: number, y: number) => void; children: ReactNode;
}) {
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const arrastrada = useRef(false);
  const [d, setD] = useState<{ x: number; y: number } | null>(null);
  const casilla = (e: PE) => { const m = control.current?.aMundo(e.clientX, e.clientY); return m ? { x: (m.x - g.ox) / g.px, y: (m.y - g.oy) / g.px } : null; };
  const soltar = () => { inicio.current = null; setD(null); };
  const estilo: CSSProperties = { left: g.ox + (sitio.x + (d?.x ?? 0)) * g.px, top: g.oy + (sitio.y + (d?.y ?? 0)) * g.px, width: g.px, height: g.px };
  return (
    <button type="button" className={`cm ${clase} ${quieto ? 'quieta' : ''} ${d ? 'arrastrando' : ''}`} style={estilo} title={d || callada ? undefined : titulo} aria-label={titulo} aria-expanded={callada}
      onPointerDown={(e) => {
        // El botón central y la mano mueven el mapa, como sobre las fichas
        if (e.button !== 0) return;
        e.stopPropagation();
        arrastrada.current = false;
        if (!onColocar) return;
        inicio.current = casilla(e);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const a = inicio.current, b = a && casilla(e);
        if (!a || !b) return;
        const dx = b.x - a.x, dy = b.y - a.y;
        if (!arrastrada.current && Math.hypot(dx, dy) < UMBRAL) return;
        arrastrada.current = true;
        setD({ x: dx, y: dy });
      }}
      onPointerUp={() => {
        if (d && arrastrada.current) {
          const x = Math.round(sitio.x + d.x), y = Math.round(sitio.y + d.y);
          if (x !== sitio.x || y !== sitio.y) onColocar?.(x, y);
        }
        soltar();
      }}
      onPointerCancel={soltar}
      onClick={(e) => { e.stopPropagation(); if (arrastrada.current) { arrastrada.current = false; return; } onClic(); }}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onMenu?.(); }}>
      {children}
    </button>
  );
}

/** El cuadro que sale junto a una cosa: se cierra con Esc o pulsando fuera. */
function Cuadro({ sitio, g, nombre, onCerrar, children }: { sitio: SitioMapa; g: Rejilla; nombre: string; onCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const cerrar = useRef(onCerrar);
  cerrar.current = onCerrar;
  useEffect(() => {
    const fuera = (e: PointerEvent) => { const t = e.target as HTMLElement; if (!ref.current?.contains(t) && !t.closest?.('.cm')) cerrar.current(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); cerrar.current(); } };
    window.addEventListener('pointerdown', fuera);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', esc); };
  }, []);
  useDentroDelMapa(ref);
  return (
    <div ref={ref} className="mf-flotante cm-cuadro" style={{ left: g.ox + (sitio.x + 1.08) * g.px, top: g.oy + sitio.y * g.px }} role="dialog" aria-label={nombre}
      onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }} onWheel={(e) => e.stopPropagation()}>
      {children}
    </div>
  );
}

function PanelCofre({ c, g, esDm, onCerrar }: { c: Cofre; g: Rejilla; esDm: boolean; onCerrar: () => void }) {
  const { hacerCofres, hacerMesa } = useCofre();
  return (
    <Cuadro sitio={c.mapa!} g={g} nombre={c.nombre} onCerrar={onCerrar}>
      {c.abierto ? (
        <div className="cm-abierto"><b>{c.nombre}</b><span>Lo abrió {c.abierto.actor}. Había {textoSalida(c.abierto.salio)}.</span></div>
      ) : <TarjetaCofre c={c} onHecho={onCerrar} />}
      {esDm && (
        <div className="cm-pie">
          {!c.abierto && <button type="button" className="btn sec peq" onClick={() => hacerCofres({ tipo: 'guardar-cofre', cofreId: c.id, datos: { ...c, visible: !c.visible } })}>{c.visible ? 'Esconder a la party' : 'Enseñar a la party'}</button>}
          <button type="button" className="btn sec peq" onClick={() => { hacerMesa({ tipo: 'poner-cosa', cosa: 'cofre', cosaId: c.id, sitio: null }); onCerrar(); }}>Quitar del mapa</button>
        </div>
      )}
    </Cuadro>
  );
}

/** El clic derecho del Máster en un vendedor. */
function PanelTienda({ t, g, onCerrar }: { t: Tienda; g: Rejilla; onCerrar: () => void }) {
  const { hacerTiendas, hacerMesa } = useCofre();
  return (
    <Cuadro sitio={t.mapa!} g={g} nombre={t.nombre} onCerrar={onCerrar}>
      <div className="cm-abierto"><b>{t.nombre}</b><span>{t.abierta ? 'Abierta: la party ve al vendedor' : 'Cerrada: solo la ves tú'}</span></div>
      <div className="cm-pie">
        <button type="button" className="btn pri peq" onClick={() => { onCerrar(); abrirTiendaMesa(t.id); }}>Entrar</button>
        <button type="button" className="btn sec peq" onClick={() => hacerTiendas({ tipo: 'guardar-tienda', tiendaId: t.id, datos: { ...t, abierta: !t.abierta } })}>{t.abierta ? 'Cerrar la tienda' : 'Abrir la tienda'}</button>
        <button type="button" className="btn sec peq" onClick={() => { hacerMesa({ tipo: 'poner-cosa', cosa: 'tienda', cosaId: t.id, sitio: null }); onCerrar(); }}>Quitar del mapa</button>
      </div>
    </Cuadro>
  );
}

/** Solo hay monedas: sin personaje van a la bolsa común, no al alijo. */
const soloMonedas = (l: Objeto[]) => l.every((o) => o.monedas);

/** Lo que hay en una casilla: cada cosa se coge con un clic. El Máster elige a quién se lo da. */
function PanelMonton({ m, g, esDm, pjId, onCerrar }: { m: Monton; g: Rejilla; esDm: boolean; pjId?: string; onCerrar: () => void }) {
  const { estado, mover, cogerMonedas, visibilidad } = useCofre();
  const avisar = useAvisar();
  const detalle = useDetalle();
  const [para, setPara] = useState(pjId ?? '');
  const destino: Propietario = para ? { tipo: 'personaje', id: para } : { tipo: 'alijo' };
  const quien = para ? primerNombre(estado.personajes.find((p) => p.id === para)?.nombre ?? '') : soloMonedas(m.objetos) ? 'la bolsa común' : 'el alijo';
  const coger = (lista: Objeto[]) => {
    const cogidos: string[] = [];
    for (const o of lista) {
      const v = o.monedas ? cogerMonedas(o.id, para ? { personajeId: para } : 'tesoro') : mover(o.id, { propietario: destino }, undefined, o.propietario);
      if (!v.ok) { avisar(v.motivo, true); break; }
      cogidos.push(o.nombre);
    }
    if (cogidos.length) avisar(`${cogidos.join(', ')} → ${quien}`);
  };
  const puede = esDm || !!pjId;
  return (
    <Cuadro sitio={m.sitio} g={g} nombre="En el suelo" onCerrar={onCerrar}>
      <div className="cm-cab"><b>En el suelo</b>
        {puede && (
          <select value={para} onChange={(e) => setPara(e.target.value)} aria-label="Para quién">
            {(esDm ? estado.personajes : estado.personajes.filter((p) => p.id === pjId)).map((p) => <option key={p.id} value={p.id}>Para {primerNombre(p.nombre)}</option>)}
            <option value="">{soloMonedas(m.objetos) ? 'Para la bolsa común' : 'Para el alijo'}</option>
          </select>
        )}
      </div>
      <ul className="cm-lista">
        {m.objetos.map((o) => (
          <li key={o.id} className={CLASE_RAREZA[o.rareza]}>
            {o.monedas ? (
              <span className="cm-monedas">
                {CLAVES.filter((k) => o.monedas![k]).map((k) => <span key={k}><b>{fmtNum(o.monedas![k])}</b><Moneda k={k} tam={24} /></span>)}
                {o.acceso === 'ninguno' && <small>escondidas</small>}
              </span>
            ) : <button type="button" className="cm-obj" title="Ver su ficha" onClick={() => detalle.verObjeto(o)}>
              <span className="cm-img"><ImagenObjeto o={o} /></span>
              <span><b>{o.nombre}</b>{(o.cantidad > 1 || o.acceso === 'ninguno') && <small>{[o.cantidad > 1 ? `×${o.cantidad}` : '', o.acceso === 'ninguno' ? 'escondido' : ''].filter(Boolean).join(' · ')}</small>}</span>
            </button>}
            {puede && <button type="button" className="btn sec peq" onClick={() => coger([o])}>Coger</button>}
          </li>
        ))}
      </ul>
      {puede && (m.objetos.length > 1 || esDm) && (
        <div className="cm-pie">
          {m.objetos.length > 1 && <button type="button" className="btn pri peq" onClick={() => coger(m.objetos)}>Coger todo</button>}
          {esDm && <button type="button" className="btn sec peq" onClick={() => { for (const o of m.objetos) visibilidad(o.id, { acceso: m.escondido ? null : 'ninguno', loVen: o.loVen ?? null }); }}>{m.escondido ? 'Enseñar a la party' : 'Esconder a la party'}</button>}
        </div>
      )}
    </Cuadro>
  );
}
