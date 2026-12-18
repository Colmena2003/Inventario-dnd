// La Mesa: la otra web de la app (web.ts), aparte del cofre. Aquí se juega sobre el tablero virtual y el DM tiene sus
// herramientas en la columna de la izquierda: mapas, recursos, fichas de los personajes, el bestiario del Máster y
// los PNJ.
// El tablero (EsqueletoMesa, A5.1) ocupa toda la pantalla, sin barra de arriba ni columna: la navegación va en una
// pestaña retráctil. Las demás herramientas del Máster conservan la barra y la columna de siempre.
// Las pantallas de las herramientas son las de siempre (Recursos, Estadisticas, Bestiario): miden lo mismo que en el
// cofre (empiezan a 124 px del borde, tras la columna de 104), así que caben tal cual junto a la columna de la Mesa.

import { lazy, Suspense, useState } from 'react';
import { herramientasDe, type IdHerramienta } from '../../domain/herramientas';
import { useCofre } from '../../store/cofre';
import { Bestiario } from '../Bestiario';
import { BotonConfiguracion } from '../Configuracion';
import { Pnj } from '../Pnj';
import { Cofres } from '../Cofres';
import { abrirBuscador } from '../BuscadorRapido';
import { Estadisticas } from '../Estadisticas';
import { UI } from '../iconos';
import { ICONOS, JUEGO } from '../iconosJuego';
import { BotonSync } from '../Marco';
import { ChipIdentidad } from '../Peticiones';
import { Icono } from '../piezas';
import { Recursos } from '../Recursos';
import { Reloj } from '../Reloj';
import { BotonesDeshacer, useAtajosDeshacer } from '../Deshacer';
import { textoReloj } from '../../domain/calendario';
import { segundosDe } from '../../domain/reloj';
import { BotonDiario, EsqueletoMesa, ItemIcono } from './EsqueletoMesa';
import { BarreraErrores } from '../BarreraErrores';

// El compendio de criaturas (y sus datos) solo se carga al abrirlo
const CompendioCriaturas = lazy(() => import('./CompendioCriaturas').then((m) => ({ default: m.CompendioCriaturas })));

export type HerramientaMesa = 'tablero' | 'mapas' | 'recursos' | 'fichas' | 'bestiario' | 'compendio' | 'pnj' | 'cofres';

/** La columna de la izquierda. `soloDm`: herramienta del Máster; `herramienta`: solo si la campaña la usa. */
export const HERRAMIENTAS_MESA: { id: HerramientaMesa; label: string; titulo: string; d: string; soloDm?: boolean; herramienta?: IdHerramienta }[] = [
  { id: 'tablero', label: 'Tablero', titulo: 'Tablero virtual', d: UI.tablero },
  { id: 'mapas', label: 'Mapas', titulo: 'Mapas de la campaña', d: UI.mapa, soloDm: true, herramienta: 'recursos' },
  { id: 'recursos', label: 'Recursos', titulo: 'Biblioteca de recursos', d: UI.camara, soloDm: true, herramienta: 'recursos' },
  { id: 'fichas', label: 'Fichas', titulo: 'Fichas de los personajes', d: UI.estadisticas, soloDm: true, herramienta: 'estadisticas' },
  { id: 'bestiario', label: 'Bestiario', titulo: 'Bestiario del Máster', d: UI.calavera, soloDm: true, herramienta: 'bestiario' },
  { id: 'compendio', label: 'Compendio', titulo: 'Compendio de criaturas', d: ICONOS.book, soloDm: true, herramienta: 'bestiario' },
  { id: 'pnj', label: 'PNJ', titulo: 'Personajes no jugadores', d: UI.persona, soloDm: true, herramienta: 'pnj' },
  { id: 'cofres', label: 'Cofres', titulo: 'Cofres de botín', d: JUEGO.cofre, soloDm: true, herramienta: 'cofres' },
];

export function Mesa({ onCofre, onParty, onQuien, onVerFicha }: { onCofre: () => void; onParty: () => void; onQuien: () => void; onVerFicha: (id: string) => void }) {
  const { estado, rol, actor, sync } = useCofre();
  // Ctrl+Z y Ctrl+Y en toda la Mesa, aunque la pestaña de navegación (con sus botones) esté plegada
  useAtajosDeshacer();
  const sel = herramientasDe(estado);
  const esDm = rol?.tipo === 'dm';
  const [herr, setHerr] = useState<HerramientaMesa>('tablero');
  const [busqueda, setBusqueda] = useState('');
  const visibles = HERRAMIENTAS_MESA.filter((h) => (!h.soloDm || esDm) && (!h.herramienta || sel[h.herramienta]));
  const actual = visibles.find((h) => h.id === herr) ?? visibles[0];
  const elegir = (h: HerramientaMesa) => { setHerr(h); setBusqueda(''); };

  // En el tablero no hay barra de arriba ni columna: el mapa ocupa la pantalla y todo eso va en la pestaña retráctil
  // de navegación (EsqueletoMesa). Las demás herramientas del Máster son pantallas de gestión y siguen con su marco.
  if (actual.id === 'tablero') {
    // Solo iconos, a lo BG3: el nombre de cada uno sale en un letrero al pasar el ratón
    const tipo = rol?.tipo === 'dm' ? 'Máster' : rol?.tipo === 'espectador' ? 'Espectador' : rol ? 'Jugador' : '';
    const navegacion = (
      <nav className="mesa-nav" aria-label="Navegación de la Mesa">
        {visibles.map((h, i) => (
          <ItemIcono key={h.id} tip={h.titulo} className={h.soloDm && !visibles[i - 1]?.soloDm ? 'tras-raya' : ''}>
            <button type="button" className={`mesa-nav-ic ${h.id === actual.id ? 'on' : ''}`} aria-current={h.id === actual.id ? 'page' : undefined} aria-label={h.titulo} onClick={() => elegir(h.id)}>
              <Icono d={h.d} size={22} />
            </button>
          </ItemIcono>
        ))}
        <BotonDiario esDm={esDm} />
        <ItemIcono tip="Buscar o tirar (Ctrl + K)">
          <button type="button" className="mesa-nav-ic" aria-label="Buscar o tirar" onClick={abrirBuscador}><Icono d={UI.lupa} size={22} /></button>
        </ItemIcono>
        <ItemIcono tip="Ir al cofre" className="tras-raya">
          <button type="button" className="mesa-nav-ic cofre" aria-label="Ir al cofre" onClick={onCofre}>
            <Icono d={JUEGO.cofre} size={22} />
          </button>
        </ItemIcono>
        <ItemIcono tip="Deshacer · rehacer"><BotonesDeshacer atajos={false} /></ItemIcono>
        <ItemIcono tip={`${textoReloj(estado.party.calendario, segundosDe(estado))}${esDm ? ' · cambiar' : ''}`}><Reloj /></ItemIcono>
        <ItemIcono tip={rol ? `${actor} · ${tipo}` : '¿Quién eres?'} className="tras-raya"><ChipIdentidad onCambiar={onQuien} /></ItemIcono>
        <ItemIcono tip={`${estado.party.nombre} · ${sync.codigo ?? 'Local'}`}><BotonSync onParty={onParty} /></ItemIcono>
        <ItemIcono tip="Ajustes" className="ajustes"><BotonConfiguracion /></ItemIcono>
      </nav>
    );
    const conMapas = visibles.some((h) => h.id === 'mapas');
    return (
      <BarreraErrores donde="la Mesa">
        <EsqueletoMesa esDm={esDm} navegacion={navegacion} onCofre={onCofre} onVerFicha={onVerFicha} onMapas={conMapas ? () => elegir('mapas') : undefined} />
      </BarreraErrores>
    );
  }

  return (
    <>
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
    </>
  );
}
