// La Mesa: la otra web de la app (web.ts), aparte del cofre. Aquí se juega sobre el tablero virtual y el DM tiene sus
// herramientas en la columna de la izquierda: mapas, recursos, fichas de los personajes, el bestiario del Máster y
// las fichas privadas de enemigos.
// El tablero todavía es un boceto (TableroBoceto): el hueco y la lista de lo que llevará, para rellenarlo después.
// Las pantallas de las herramientas son las de siempre (Recursos, Estadisticas, Bestiario): miden lo mismo que en el
// cofre (empiezan a 124 px del borde, tras la columna de 104), así que caben tal cual junto a la columna de la Mesa.

import { useState } from 'react';
import { herramientasDe, type IdHerramienta } from '../../domain/herramientas';
import { useCofre } from '../../store/cofre';
import { Bestiario } from '../Bestiario';
import { BotonConfiguracion } from '../Configuracion';
import { Enemigos } from '../Enemigos';
import { Estadisticas } from '../Estadisticas';
import { UI } from '../iconos';
import { JUEGO } from '../iconosJuego';
import { BotonSync } from '../Marco';
import { ChipIdentidad } from '../Peticiones';
import { Icono } from '../piezas';
import { Recursos } from '../Recursos';
import { Reloj } from '../Reloj';
import { BotonesDeshacer } from '../Deshacer';

export type HerramientaMesa = 'tablero' | 'mapas' | 'recursos' | 'fichas' | 'bestiario' | 'enemigos';

/** La columna de la izquierda. `soloDm`: herramienta del Máster; `herramienta`: solo si la campaña la usa. */
export const HERRAMIENTAS_MESA: { id: HerramientaMesa; label: string; titulo: string; d: string; soloDm?: boolean; herramienta?: IdHerramienta }[] = [
  { id: 'tablero', label: 'Tablero', titulo: 'Tablero virtual', d: UI.tablero },
  { id: 'mapas', label: 'Mapas', titulo: 'Mapas de la campaña', d: UI.mapa, soloDm: true, herramienta: 'recursos' },
  { id: 'recursos', label: 'Recursos', titulo: 'Biblioteca de recursos', d: UI.camara, soloDm: true, herramienta: 'recursos' },
  { id: 'fichas', label: 'Fichas', titulo: 'Fichas de los personajes', d: UI.estadisticas, soloDm: true, herramienta: 'estadisticas' },
  { id: 'bestiario', label: 'Bestiario', titulo: 'Bestiario del Máster', d: UI.calavera, soloDm: true, herramienta: 'bestiario' },
  { id: 'enemigos', label: 'Enemigos', titulo: 'Fichas de enemigos', d: UI.garra, soloDm: true, herramienta: 'enemigos' },
];

export function Mesa({ onCofre, onParty, onQuien }: { onCofre: () => void; onParty: () => void; onQuien: () => void }) {
  const { estado, rol } = useCofre();
  const sel = herramientasDe(estado);
  const esDm = rol?.tipo === 'dm';
  const [herr, setHerr] = useState<HerramientaMesa>('tablero');
  const [busqueda, setBusqueda] = useState('');
  const visibles = HERRAMIENTAS_MESA.filter((h) => (!h.soloDm || esDm) && (!h.herramienta || sel[h.herramienta]));
  const actual = visibles.find((h) => h.id === herr) ?? visibles[0];
  const elegir = (h: HerramientaMesa) => { setHerr(h); setBusqueda(''); };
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
          <BotonesDeshacer />
          <ChipIdentidad onCambiar={onQuien} />
          <BotonSync onParty={onParty} />
          {actual.id !== 'tablero' && actual.id !== 'fichas' && (
            <label className="buscar">
              <span className="sr-only">Buscar</span>
              <Icono d={UI.lupa} />
              <input type="search" placeholder="Buscar…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            </label>
          )}
          <BotonConfiguracion />
        </div>
      </header>

      <nav className="mesa-herr" aria-label="Herramientas de la mesa">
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

      {actual.id === 'tablero' ? <TableroBoceto esDm={esDm} />
        : actual.id === 'mapas' ? <Recursos key="mapas" busqueda={busqueda} tipoInicial="mapa" />
        : actual.id === 'recursos' ? <Recursos key="recursos" busqueda={busqueda} />
        : actual.id === 'fichas' ? <Estadisticas />
        : actual.id === 'enemigos' ? <Enemigos busqueda={busqueda} />
        : <Bestiario busqueda={busqueda} libro="dm" />}
    </>
  );
}

/** Lo que llevará el tablero cuando se construya. */
const PLAN_TABLERO = [
  'El mapa de fondo, elegido de «Mapas», con su cuadrícula en pies',
  'Fichas de personajes y criaturas que se mueven casilla a casilla',
  'Niebla de guerra: cada uno ve lo que ve su personaje',
  'Iniciativa y turnos sobre el propio tablero',
  'Medir distancias y plantillas de área de los conjuros',
];

/** Boceto del tablero: el hueco con su cuadrícula y lo que falta, para rellenarlo después. */
function TableroBoceto({ esDm }: { esDm: boolean }) {
  return (
    <section className="mesa-tablero" aria-label="Tablero virtual" data-boceto="true">
      <div className="mesa-tablero-aviso panel">
        <span className="mesa-eyebrow">En construcción</span>
        <h2>Tablero virtual</h2>
        <p>Aquí irá la mesa de juego. Por ahora es el hueco reservado; esto es lo que llevará:</p>
        <ul>{PLAN_TABLERO.map((t) => <li key={t}>{t}</li>)}</ul>
        <p className="mesa-pista">
          {esDm ? 'Tus herramientas de Máster ya están a la izquierda: mapas, recursos, fichas y el bestiario.' : 'Cuando el DM monte el tablero, la partida se verá aquí.'}
        </p>
      </div>
    </section>
  );
}
