// La Mesa: la otra web de la app (web.ts), aparte del cofre. Aquí se juega sobre el tablero virtual y el DM tiene sus
// herramientas en la columna de la izquierda: mapas, recursos, fichas de los personajes, el bestiario del Máster y
// los PNJ.
// El tablero (EsqueletoMesa, A5.1) ocupa toda la pantalla, sin barra de arriba ni columna: la navegación va en una
// pestaña retráctil. Las demás herramientas del Máster salen encima del tablero (que no se desmonta), con la barra y
// la columna de siempre y un botón para volver al mapa tal como estaba.
// Las pantallas de las herramientas son las de siempre (Recursos, Estadisticas, Bestiario): miden lo mismo que en el
// cofre (empiezan a 124 px del borde, tras la columna de 104), así que caben tal cual junto a la columna de la Mesa.

import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { herramientasDe, type IdHerramienta } from '../../domain/herramientas';
import { useCofre } from '../../store/cofre';
import { Bestiario } from '../Bestiario';
import { BotonConfiguracion } from '../Configuracion';
import { Pnj } from '../Pnj';
import { Cofres } from '../Cofres';
import { abrirBuscador } from '../BuscadorRapido';
import { IconoDosPantallas, useDosPantallas } from '../DosPantallas';
import { Estadisticas } from '../Estadisticas';
import { UI } from '../iconos';
import { ICONOS, JUEGO } from '../iconosJuego';
import { BotonSync, textoConexion } from '../Marco';
import { ChipIdentidad } from '../Peticiones';
import { Icono } from '../piezas';
import { Recursos } from '../Recursos';
import { Reloj } from '../Reloj';
import { BotonesDeshacer, useAtajosDeshacer } from '../Deshacer';
import { EsqueletoMesa, ItemIcono, Letrero, type PantallaCajon } from './EsqueletoMesa';
import { BarreraErrores } from '../BarreraErrores';
import { hayDialogoAbierto } from '../Dialogos';
import { BotonMusica } from './MusicaMesa';
import { useCerrarFuera, useMenuMesa } from './menuMesa';
import { useSoltarFocoTrasClic } from './teclasMesa';

// El compendio de criaturas (y sus datos) solo se carga al abrirlo
const CompendioCriaturas = lazy(() => import('./CompendioCriaturas').then((m) => ({ default: m.CompendioCriaturas })));

export type HerramientaMesa = 'tablero' | 'mapas' | 'recursos' | 'fichas' | 'bestiario' | 'compendio' | 'pnj' | 'cofres';

/** La columna de la izquierda. `soloDm`: herramienta del Máster; `herramienta`: solo si la campaña la usa. */
export const HERRAMIENTAS_MESA: { id: HerramientaMesa; label: string; titulo: string; d: string; soloDm?: boolean; herramienta?: IdHerramienta }[] = [
  { id: 'tablero', label: 'Tablero', titulo: 'Tablero virtual', d: UI.tablero },
  { id: 'mapas', label: 'Mapas', titulo: 'Mapas de la campaña', d: UI.mapa, soloDm: true, herramienta: 'recursos' },
  { id: 'recursos', label: 'Recursos', titulo: 'Biblioteca de recursos', d: UI.biblioteca, soloDm: true, herramienta: 'recursos' },
  { id: 'fichas', label: 'Fichas', titulo: 'Fichas de los personajes', d: UI.estadisticas, soloDm: true, herramienta: 'estadisticas' },
  { id: 'bestiario', label: 'Bestiario', titulo: 'Bestiario del Máster', d: UI.calavera, soloDm: true, herramienta: 'bestiario' },
  { id: 'compendio', label: 'Compendio', titulo: 'Compendio de criaturas', d: ICONOS.book, soloDm: true, herramienta: 'bestiario' },
  { id: 'pnj', label: 'PNJ', titulo: 'Personajes no jugadores', d: UI.persona, soloDm: true, herramienta: 'pnj' },
  { id: 'cofres', label: 'Cofres', titulo: 'Cofres de botín', d: JUEGO.cofre, soloDm: true, herramienta: 'cofres' },
];

/** En la tira del tablero, que no lleva el código: solo sale mientras no hay conexión. */
function SinConexion() {
  const { sync } = useCofre();
  if (sync.conexion !== 'sin-conexion') return null;
  const [titulo, ...resto] = textoConexion(sync).split(' · ');
  return (
    <ItemIcono tip={titulo} detalle={resto.join(' · ') || 'Los demás no ven lo que haces. Se guarda aquí y se enviará al volver.'}>
      <span className="mesa-boton sync-corte" role="status" aria-label={textoConexion(sync)} tabIndex={0}><span className="sync-punto" aria-hidden="true" /></span>
    </ItemIcono>
  );
}

export function Mesa({ onCofre, onParty, onQuien, onVerFicha, encima }: {
  onCofre: () => void; onParty: () => void; onQuien: () => void; onVerFicha: (id: string) => void;
  /** Lo que flota sobre el tablero, con sus fichas informativas: las hojas de los personajes. */
  encima?: ReactNode;
}) {
  const { estado, rol } = useCofre();
  // Ctrl+Z y Ctrl+Y en toda la Mesa, que en el tablero no tiene botones
  useAtajosDeshacer();
  // Un botón pulsado con el ratón no se queda con el foco: Intro pasa el turno y Espacio mueve el mapa, no lo repiten
  useSoltarFocoTrasClic();
  const sel = herramientasDe(estado);
  const esDm = rol?.tipo === 'dm';
  const [herr, setHerr] = useState<HerramientaMesa>('tablero');
  const [busqueda, setBusqueda] = useState('');
  const dos = useDosPantallas('mesa');
  const visibles = HERRAMIENTAS_MESA.filter((h) => (!h.soloDm || esDm) && (!h.herramienta || sel[h.herramienta]));
  const actual = visibles.find((h) => h.id === herr) ?? visibles[0];
  const elegir = (h: HerramientaMesa) => { setHerr(h); setBusqueda(''); };

  // En el tablero no hay barra de arriba ni columna: el mapa ocupa la pantalla y todo eso va en la pestaña retráctil
  // de navegación (EsqueletoMesa). Las demás herramientas del Máster son pantallas de gestión: salen encima, con su marco.
  // La tira de la izquierda (EsqueletoMesa) solo lleva lo que se usa jugando: el diario, los atajos (Ajustes o ?),
  // deshacer (Ctrl+Z), el reloj y el código de la campaña no van en ella (decidido por la dueña el 2026-12-25); siguen en el cofre.
  // Las pantallas de preparación del Máster
  // (mapas, recursos, fichas, bestiario…) van en un único botón, «Más del Máster» (mapas, bestiario y cofres, al final de su cajón), y el viaje al cofre
  // ya lo hace la moneda de abajo a la izquierda.
  const consulta = (
    <>
      <BotonMusica esDm={esDm} />
      <ItemIcono tip="Buscar o tirar dados" detalle="«sigilo», «2d6+3», una ficha, un conjuro…" tecla="Ctrl + K">
        <button type="button" className="mesa-boton" aria-label="Buscar o tirar dados" onClick={abrirBuscador}><Icono d={UI.lupa} size={22} /></button>
      </ItemIcono>
    </>
  );
  const sistema = (
    <>
      <SinConexion />
      {dos.cabe && (
        <ItemIcono tip={dos.texto} detalle={dos.detalle}>
          <button type="button" className={`mesa-boton ${dos.partida ? 'on' : ''}`} aria-label={dos.texto} onClick={dos.alternar}><IconoDosPantallas /></button>
        </ItemIcono>
      )}
      <ItemIcono tip="Ajustes y novedades" className="ajustes"><BotonConfiguracion sinTitulo /></ItemIcono>
    </>
  );
  // Mapas, bestiario, compendio y cofres se abren desde el final de su cajón (escenas, criaturas, botín): no se repiten aquí
  const enCajon = (id: HerramientaMesa): id is PantallaCajon => id === 'mapas' || id === 'bestiario' || id === 'compendio' || id === 'cofres';
  const preparar = esDm ? <MenuMasDelMaster opciones={visibles.filter((h) => h.id !== 'tablero' && !enCajon(h.id))} onElegir={elegir} /> : undefined;
  const pantallas: Partial<Record<PantallaCajon, () => void>> = {};
  for (const h of visibles) if (enCajon(h.id)) { const id = h.id; pantallas[id] = () => elegir(id); }
  // El tablero se queda siempre montado debajo: las pantallas del Máster salen encima, en una ventana que se cierra
  // con «Volver al tablero» o Escape, y el mapa sigue donde estaba (la dueña, 2026-12-25).
  const tablero = (
    <BarreraErrores donde="la Mesa">
      <EsqueletoMesa esDm={esDm} preparar={preparar} consulta={consulta} sistema={sistema} onCofre={onCofre} onVerFicha={onVerFicha} encima={encima} pantallas={esDm ? pantallas : undefined} />
    </BarreraErrores>
  );
  const volver = () => elegir('tablero');

  return (
    <>
      {tablero}
      {actual.id !== 'tablero' && (
      <PantallaEncima titulo={actual.titulo} onCerrar={volver}>
      <header className="topbar mesa-top">
        <div className="marca">
          <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true" style={{ flex: 'none' }}>
            <path d="M20 2l16 9v18l-16 9-16-9V11z" fill="#120f0b" stroke="#a88a4c" strokeWidth="1.2" />
            <path d="M20 7l11 6.3v13.4L20 33 9 26.7V13.3z" fill="none" stroke="#5e4c2b" strokeWidth="1" />
            <svg x="11" y="11" width="18" height="18" viewBox="0 0 512 512" fill="#e2c27a"><path d={UI.tablero} /></svg>
          </svg>
          <div className="marca-t">
            <b>Mesa de juego</b>
            <span title={estado.party.nombre}>{estado.party.nombre}</span>
            <Reloj />
          </div>
        </div>
        <h1 className="top-seccion">
          <span className="dot"><Icono d={actual.d} /></span>
          <span>{actual.titulo}</span>
        </h1>
        <div className="top-dcha">
          <button type="button" className="btn sec mesa-pantalla-cerrar" onClick={volver} aria-label="Volver al tablero" title="Cerrar y seguir en el tablero como estaba (Esc)">
            <b>Volver al tablero</b> <span aria-hidden="true">✕</span>
          </button>
          <button type="button" className="mesa-al-cofre" onClick={onCofre} title="Volver al inventario, las fichas y el compendio">
            <Icono d={JUEGO.cofre} size={18} />Ir al cofre
          </button>
          <BotonesDeshacer atajos={false} />
          <ChipIdentidad onCambiar={onQuien} />
          <BotonSync onParty={onParty} />
          {actual.id !== 'fichas' && (
            <label className="buscar">
              <span className="sr-only">Buscar</span>
              <Icono d={UI.lupa} />
              <input type="search" placeholder="Buscar…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </label>
          )}
          <BotonConfiguracion />
        </div>
      </header>

      {/* Con una sola herramienta (un jugador: el tablero), en tableta la columna sobra y se esconde (mesa.css) */}
      <nav className={`mesa-herr ${visibles.length <= 1 ? 'solo-uno' : ''}`} aria-label="Herramientas de la mesa">
        {visibles.map((h, i) => (
          <span key={h.id} className="mesa-herr-hueco">
            {/* Lo del Máster va aparte del tablero, con su título */}
            {h.soloDm && !visibles[i - 1]?.soloDm && <span className="mesa-herr-titulo">Máster</span>}
            <button type="button" className="mesa-herr-btn" aria-current={h.id === actual.id ? 'page' : undefined} title={h.titulo} onClick={() => elegir(h.id)}>
              <Icono d={h.d} size={26} />
              <span>{h.label}</span>
            </button>
          </span>
        ))}
      </nav>

      {actual.id === 'mapas' ? <Recursos key="mapas" busqueda={busqueda} tipoInicial="mapa" />
        : actual.id === 'recursos' ? <Recursos key="recursos" busqueda={busqueda} />
        : actual.id === 'fichas' ? <Estadisticas />
        : actual.id === 'pnj' ? <Pnj busqueda={busqueda} />
        : actual.id === 'cofres' ? <Cofres busqueda={busqueda} />
        : actual.id === 'compendio' ? <Suspense fallback={null}><CompendioCriaturas busqueda={busqueda} /></Suspense>
        : <Bestiario busqueda={busqueda} libro="dm" />}
      </PantallaEncima>
      )}
    </>
  );
}

/**
 * Una pantalla del Máster (mapas, bestiario, fichas…) abierta encima del tablero, que sigue montado debajo. Se cierra
 * con su botón o con Escape (salvo que haya una ventana o un menú suyos abiertos, que se cierran antes).
 */
function PantallaEncima({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: ReactNode }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || hayDialogoAbierto()) return;
      if (document.querySelector('.mesa-pantalla [aria-modal="true"], .mesa-pantalla .menu, .mesa-pantalla .panel.ec, .mesa-pantalla .panel.lz')) return;
      onCerrar();
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [onCerrar]);
  return (
    <div className="mesa-pantalla" role="region" aria-label={titulo}>
      {children}
    </div>
  );
}

/**
 * «Más del Máster»: las pantallas de gestión que no tienen cajón en la tira (recursos, fichas y PNJ)
 * en un solo botón de la tira, con su nombre escrito. Jugando casi no se usan; así no ocupan sitio junto al mapa.
 */
function MenuMasDelMaster({ opciones, onElegir }: { opciones: typeof HERRAMIENTAS_MESA; onElegir: (h: HerramientaMesa) => void }) {
  const { abierto, alternar, cerrar } = useMenuMesa('preparar');
  const ancla = useRef<HTMLSpanElement>(null);
  useCerrarFuera(abierto, ancla, cerrar);
  if (!opciones.length) return null;
  return (
    <span ref={ancla} className="mesa-ic-item con-menu">
      <button type="button" className={`mesa-boton ${abierto ? 'on' : ''}`} aria-label="Más del Máster" aria-haspopup="menu" aria-expanded={abierto}
        onClick={alternar}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
          <path d="M3 6.5h6.5l2 2H21V19H3z" /><path d="M3 10.5h18" />
        </svg>
      </button>
      <Letrero tip="Más del Máster" detalle={opciones.map((h) => h.label).join(', ')} />
      {abierto && (
        <div className="mesa-riel-menu" role="menu" aria-label="Más del Máster">
          <span className="mesa-eyebrow">Más del Máster</span>
          {opciones.map((h) => (
            <button key={h.id} type="button" role="menuitem" onClick={() => { cerrar(); onElegir(h.id); }}>
              <Icono d={h.d} size={18} /><span><b>{h.label}</b><small>{h.titulo}</small></span>
            </button>
          ))}
        </div>
      )}
    </span>
  );
}
