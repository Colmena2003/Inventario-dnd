// Las hojas de personaje abiertas sobre el tablero (diseno/HojaPersonaje.dc.html): ventanas que se piden, se arrastran, se
// estiran desde cualquier borde y se reducen con doble clic a un bloque pequeño con el nombre, por el que se ve el mapa. Se puede tener más de una.
// En tableta y móvil salen casi a pantalla completa. Lo de dentro, en HojaPersonaje.tsx.

import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent as RPE } from 'react';
import { actorDe } from '../../domain/actor';
import { esperandoDe } from '../../domain/combateMesa';
import { pendientesDe } from '../../domain/pedidas';
import { motivoAbrirHoja } from '../../domain/tiradasHoja';
import type { Estado, Personaje } from '../../domain/tipos';
import {
  alFrente, BORDES, cambiarHoja, cerrarHoja, encajar, estirar, filtrarHojas, PESTANAS_HOJA, type Borde, type VentanaHoja,
} from '../../domain/ventanasHoja';
import { useCofre } from '../../store/cofre';
import { cambiarHojas, useHojas } from '../../store/hojasMesa';
import { arrastrarCon } from '../arrastrarVentana';
import { BarreraErrores } from '../BarreraErrores';
import { VentanasBolsas } from '../Bolsas';
import { hayDialogoAbierto } from '../Dialogos';
import { UI } from '../iconos';
import { useLienzo } from '../lienzo';
import { Esquinas, Icono } from '../piezas';
import { Token } from '../Token';
import { CuerpoHoja } from './HojaPersonaje';
import '../../styles/hojaMesa.css';

const clases = (p: Personaje) => p.clases.map((c) => `${c.clase} ${c.nivel}`).join(' · ');

/** Lo que le queda por tirar: lo que ha pedido el Máster y la iniciativa, si el combate la espera. */
const porTirarDe = (e: Estado, id: string) => pendientesDe(e, id).length + (esperandoDe(e, false).includes(id) ? 1 : 0);

/** Con el teclado, el foco sigue a la hoja al reducirla y al volver a abrirla. */
const enfocar = (selector: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true }));

export function HojasMesa({ onFichaCompleta, tapadas }: { onFichaCompleta: (id: string) => void; /** Con la ficha completa encima, se esconden (y siguen donde estaban). */ tapadas: boolean }) {
  const { estado, rol } = useCofre();
  const s = useHojas();
  const vale = (id: string) => !motivoAbrirHoja(estado, rol, id);
  // Si el personaje se borra o este navegador pasa a llevar otro, su hoja se cierra
  const sobran = s.orden.some((id) => !vale(id));
  useEffect(() => { if (sobran) cambiarHojas((x) => filtrarHojas(x, vale)); }); // eslint-disable-line react-hooks/exhaustive-deps
  const lista = s.orden.filter(vale).map((id) => ({ p: estado.personajes.find((x) => x.id === id)!, v: s.ventanas[id] }));
  if (tapadas || !lista.length) return null;
  const bloques = lista.filter((x) => x.v.minimizada);
  // En la fila, cada uno en su sitio aunque se traiga otra ventana delante: por orden de la party
  const enFila = bloques.filter((x) => !x.v.bloque).sort((a, b) => estado.personajes.indexOf(a.p) - estado.personajes.indexOf(b.p));
  return (
    <>
      <div className="hm-capa">
        {/* Siempre en el mismo orden en el documento (al traerla delante no pierde el foco ni por dónde iba); delante, con z-index */}
        {[...lista].sort((a, b) => a.p.id.localeCompare(b.p.id)).map(({ p, v }) => (
          <Ventana key={p.id} p={p} v={v} z={s.orden.indexOf(p.id) + 1} onFichaCompleta={onFichaCompleta} />
        ))}
        {bloques.filter((x) => x.v.bloque).map(({ p, v }) => <Bloque key={p.id} p={p} en={v.bloque} />)}
      </div>
      {/* Fuera de la capa: el panel del Grupo y el Registro, abiertos, van por encima de la fila */}
      {enFila.length > 0 && <div className="hm-fila">{enFila.map(({ p }) => <Bloque key={p.id} p={p} />)}</div>}
      {/* Las bolsas que se abren desde el inventario, encima de las hojas */}
      {lista.some((x) => !x.v.minimizada && x.v.pestana === 'inventario') && <div className="hm-bolsas"><VentanasBolsas busqueda="" /></div>}
    </>
  );
}

function Ventana({ p, v, z, onFichaCompleta }: { p: Personaje; v: VentanaHoja; z: number; onFichaCompleta: (id: string) => void }) {
  const { estado } = useCofre();
  const lienzo = useLienzo();
  const { compacto, escala } = lienzo;
  const a = actorDe(estado, p.id);
  const porTirar = porTirarDe(estado, p.id);
  const m = encajar(v.marco, lienzo);
  const cambiar = (c: Partial<VentanaHoja>) => cambiarHojas((s) => cambiarHoja(s, p.id, c));
  const cerrar = () => cambiarHojas((s) => cerrarHoja(s, p.id));

  const mover = (e: RPE) => {
    if (compacto || (e.target as Element).closest('button')) return;
    arrastrarCon(e, escala, (dx, dy) => cambiar({ marco: encajar({ ...m, x: m.x + dx, y: m.y + dy }, lienzo) }));
  };
  const tirarDe = (borde: Borde) => (e: RPE) => {
    e.stopPropagation();
    e.preventDefault();
    cambiarHojas((s) => alFrente(s, p.id));
    arrastrarCon(e, escala, (dx, dy) => cambiar({ marco: estirar(m, borde, dx, dy, lienzo) }));
  };
  // Escape cierra la hoja en la que se está, no lo que haya en el mapa; antes, la bolsa de monedas o la ventana abiertas encima
  const tecla = (e: KeyboardEvent) => {
    if (hayDialogoAbierto() || document.querySelector('.bmo-ventana')) return;
    if (e.key !== 'Escape' || e.defaultPrevented || (e.target as Element).matches('input, select, textarea')) return;
    e.preventDefault();
    e.stopPropagation();
    cerrar();
  };
  // Un botón pulsado con el ratón le pasa el foco a la hoja: Escape la cierra, e Intro no repite la tirada ni pasa el turno
  const soltarBoton = (e: MouseEvent<HTMLElement>) => {
    const b = (e.target as Element).closest('button');
    if (e.detail > 0 && b && b === document.activeElement && e.currentTarget.contains(b)) e.currentTarget.focus({ preventScroll: true });
  };
  const flechas = (e: KeyboardEvent<HTMLElement>) => {
    const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!paso) return;
    e.preventDefault();
    e.stopPropagation();
    const i = PESTANAS_HOJA.findIndex((t) => t.id === v.pestana), n = PESTANAS_HOJA.length;
    const sig = PESTANAS_HOJA[(i + paso + n) % n];
    cambiar({ pestana: sig.id });
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-pestana="${sig.id}"]`)?.focus();
  };

  return (
    <section className={`hm-ventana ${compacto ? 'compacta' : ''} ${v.minimizada ? 'plegada' : ''}`} role="dialog" aria-label={`Hoja de ${p.nombre}`} aria-hidden={v.minimizada || undefined} data-personaje={p.id}
      style={{ zIndex: z, ...(compacto ? {} : { left: m.x, top: m.y, width: m.w, height: m.h }) } as CSSProperties}
      onPointerDownCapture={() => cambiarHojas((s) => alFrente(s, p.id))} onKeyDown={tecla} onClick={soltarBoton} tabIndex={-1}>
      <Esquinas />
      <header className="hm-cab" onPointerDown={mover} onDoubleClick={(e) => { if (!(e.target as Element).closest('button')) cambiar({ minimizada: true }); }}>
        {a && <Token nombre={p.nombre} token={a.tokenUrl} color={p.color} tam={58} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales} modoVida="oculta" bando="party" />}
        <div className="hm-nombre">
          <h2 title={p.nombre}>{p.nombre}</h2>
          <span>{[clases(p), p.raza].filter(Boolean).join(' · ')}</span>
        </div>
        <button type="button" className="ibtn" aria-label={`Minimizar la hoja de ${p.nombre}`} title="Minimizar · Doble clic en la barra" onClick={(e) => { cambiar({ minimizada: true }); if (e.detail === 0) enfocar(`.hm-bloque[data-personaje="${p.id}"]`); }}><Icono d={UI.menos} size={15} /></button>
        <button type="button" className="ibtn" aria-label={`Cerrar la hoja de ${p.nombre}`} title="Cerrar" onClick={cerrar}><span aria-hidden="true">✕</span></button>
      </header>
      <div className="hm-pestanas" role="tablist" aria-label="Apartados de la hoja" onKeyDown={flechas}>
        {PESTANAS_HOJA.map((t) => (
          <button key={t.id} id={`hm-${p.id}-${t.id}`} data-pestana={t.id} type="button" role="tab" aria-selected={v.pestana === t.id} aria-controls={`hm-${p.id}-panel`}
            tabIndex={v.pestana === t.id ? 0 : -1} className={v.pestana === t.id ? 'on' : ''} onClick={() => cambiar({ pestana: t.id })}>
            {t.texto}
            {t.id === 'tiradas' && porTirar > 0 && <i className="hm-aviso" aria-label={`${porTirar} por tirar`}>{porTirar}</i>}
          </button>
        ))}
      </div>
      <div className="hm-cuerpo" id={`hm-${p.id}-panel`} role="tabpanel" aria-labelledby={`hm-${p.id}-${v.pestana}`}>
        <BarreraErrores donde="la hoja del personaje" compacta>
          <CuerpoHoja personajeId={p.id} pestana={v.pestana} onFichaCompleta={onFichaCompleta} />
        </BarreraErrores>
      </div>
      {!compacto && BORDES.map((b) => <i key={b} className={`hm-borde ${b}`} aria-hidden="true" onPointerDown={tirarDe(b)} />)}
    </section>
  );
}

/** La hoja reducida: su token pequeño y su nombre. Se arrastra; con doble clic (o un toque, o Intro) vuelve como estaba. */
function Bloque({ p, en }: { p: Personaje; en?: { x: number; y: number } }) {
  const { estado } = useCofre();
  const { escala, ancho, alto } = useLienzo();
  const ref = useRef<HTMLButtonElement>(null);
  const tactil = useRef(false);
  const a = actorDe(estado, p.id);
  const porTirar = porTirarDe(estado, p.id);
  const abrir = () => {
    cambiarHojas((s) => alFrente(cambiarHoja(s, p.id, { minimizada: false }), p.id));
    enfocar(`.hm-ventana[data-personaje="${p.id}"]`);
  };
  const mover = (e: RPE) => {
    tactil.current = e.pointerType === 'touch';
    const r = ref.current?.getBoundingClientRect(), b = document.querySelector('.lienzo')?.getBoundingClientRect();
    if (!r || !b) return;
    const x0 = (r.left - b.left) / escala, y0 = (r.top - b.top) / escala, w = r.width / escala, h = r.height / escala;
    arrastrarCon(e, escala, (dx, dy) => {
      tactil.current = false;
      cambiarHojas((s) => cambiarHoja(s, p.id, { bloque: { x: Math.round(Math.max(0, Math.min(ancho - w, x0 + dx))), y: Math.round(Math.max(0, Math.min(alto - h, y0 + dy))) } }));
    });
  };
  return (
    <button ref={ref} type="button" className={`hm-bloque ${en ? 'suelto' : ''}`} style={en ? { left: Math.min(en.x, ancho - 80), top: Math.min(en.y, alto - 40) } : undefined}
      data-personaje={p.id} aria-label={`Abrir la hoja de ${p.nombre}${porTirar ? ` · ${porTirar} por tirar` : ''}`} title={`${p.nombre} · Doble clic: abrir su hoja`}
      onPointerDown={mover} onDoubleClick={abrir} onClick={(e) => { if (e.detail === 0 || tactil.current) abrir(); }}>
      <Token nombre={p.nombre} token={a?.tokenUrl} color={p.color} tam={26} pv={a?.pvActual ?? 1} max={a?.pvMax ?? 1} modoVida="oculta" bando="party" />
      <span className="hm-bloque-nombre">{p.nombre}</span>
      {porTirar > 0 && <i className="hm-aviso">{porTirar}</i>}
    </button>
  );
}
