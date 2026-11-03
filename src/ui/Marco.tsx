// Piezas compartidas por todas las pantallas: barra superior y barra lateral de retratos.

import { useCallback, useRef, useState } from 'react';
import { condicionDe, defCondicion, nivelAgotamiento, type IdCondicion } from '../domain/condiciones';
import { monedasActivas } from '../domain/monedas';
import { edicionDe } from '../domain/ediciones';
import { herramientasDe, type IdHerramienta, type SeleccionHerramientas } from '../domain/herramientas';
import { cuantosFiltros, RASGOS, SIN_FILTROS, type Filtros } from '../domain/filtros';
import type { Personaje } from '../domain/tipos';
import { capital, cargaMaxDe, CATEGORIAS, CLASE_RAREZA, estadoSaciedad, pesoPersonajeKg, RAREZAS, SACIEDAD_MAX } from '../domain/reglas';
import { useCofre } from '../store/cofre';
import { ChipIdentidad } from './Peticiones';
import { AyudaAgotamiento } from './Agotamiento';
import { useAvisar } from './avisos';
import { useArrastre } from './arrastre';
import { BotonConfiguracion } from './Configuracion';
import { useEditorPersonaje } from './EditorPersonaje';
import { useFiltros } from './filtrosCtx';
import { UI } from './iconos';
import { JUEGO } from './iconosJuego';
import { BotonMenu, useCerrarFuera } from './Menu';
import { fmt1, fmtNum, iniciales, Icono, Moneda, MONEDAS } from './piezas';

/** Pestañas de la barra, más «monedas», a la que se llega pulsando el tesoro. */
export type Pestana = 'grupal' | 'individual' | 'estadisticas' | 'biblioteca' | 'bestiario' | 'crafteo' | 'despensa' | 'monedas';

/** `herramienta`: la pestaña solo sale si la campaña la usa (domain/herramientas.ts). */
export const PESTANAS: { id: Pestana; label: string; titulo?: string; d: string; herramienta?: IdHerramienta }[] = [
  { id: 'grupal', label: 'Grupal', titulo: 'Inventario grupal', d: UI.grupal },
  { id: 'individual', label: 'Individual', titulo: 'Inventarios individuales', d: UI.persona },
  { id: 'estadisticas', label: 'Estadísticas', d: UI.estadisticas, herramienta: 'estadisticas' },
  { id: 'biblioteca', label: 'Biblioteca', titulo: 'Biblioteca de objetos', d: UI.biblioteca, herramienta: 'biblioteca' },
  { id: 'bestiario', label: 'Bestiario', d: UI.calavera, herramienta: 'bestiario' },
  // Crafteo vuelve cuando su pantalla esté hecha:
  // { id: 'crafteo', label: 'Crafteo', d: UI.engranaje, herramienta: 'crafteo' },
  { id: 'despensa', label: 'Despensa', d: UI.despensa, herramienta: 'hambre' },
];

/** Si la campaña usa la herramienta de esa pestaña (la de monedas va con el tesoro). */
export function pestanaDisponible(sel: SeleccionHerramientas, p: Pestana) {
  if (p === 'monedas') return sel.tesoro;
  const h = PESTANAS.find((t) => t.id === p)?.herramienta;
  return !h || sel[h];
}

const TEXTO_CONEXION = {
  local: 'Solo en este navegador', conectando: 'Conectando…', sincronizado: 'Sincronizado', guardando: 'Guardando…', 'sin-conexion': 'Sin conexión',
} as const;

export function Topbar({ activa, onPestana, busqueda, onBusqueda, onParty, onQuien }: {
  activa: Pestana;
  onPestana: (p: Pestana) => void;
  busqueda: string;
  onBusqueda: (s: string) => void;
  onParty: () => void;
  onQuien: () => void;
}) {
  const { estado, sync } = useCofre();
  const sel = herramientasDe(estado);
  return (
    <header className="topbar">
      <div className="marca">
        <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true" style={{ flex: 'none' }}>
          <path d="M20 2l16 9v18l-16 9-16-9V11z" fill="#120f0b" stroke="#a88a4c" strokeWidth="1.2" />
          <path d="M20 7l11 6.3v13.4L20 33 9 26.7V13.3z" fill="none" stroke="#5e4c2b" strokeWidth="1" />
          <svg x="10.5" y="11" width="19" height="19" viewBox="0 0 512 512" fill="#e2c27a"><path d={JUEGO.cofre} /></svg>
        </svg>
        <div className="marca-t">
          <b>Cofre de la Compañía</b>
          <span title={estado.party.nombre}>{estado.party.nombre}</span>
        </div>
      </div>
      <nav className="tabs" aria-label="Secciones">
        {PESTANAS.filter((t) => pestanaDisponible(sel, t.id)).map((t) => (
          <button key={t.id} type="button" className="tab" title={t.titulo} aria-current={t.id === activa ? 'page' : undefined} onClick={() => onPestana(t.id)}>
            <span className="dot"><Icono d={t.d} /></span>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
      <div className="top-dcha">
        {sel.tesoro && (
          <button type="button" className="tesoro" aria-label="Tesoro común de la party" aria-current={activa === 'monedas' ? 'page' : undefined} onClick={() => onPestana('monedas')}>
            <span>Tesoro</span>
            {MONEDAS.filter((m) => monedasActivas(estado).includes(m.k)).map((m) => (
              <span key={m.k} className="moneda-v"><Moneda {...m} />{fmtNum(estado.party.tesoro[m.k])}</span>
            ))}
          </button>
        )}
        <ChipIdentidad onCambiar={onQuien} />
        <button type="button" className={`sync ${sync.conexion}`} onClick={onParty} title={TEXTO_CONEXION[sync.conexion]} aria-label={`Party compartida: ${TEXTO_CONEXION[sync.conexion]}${sync.codigo ? `, código ${sync.codigo}` : ''}`}>
          <span className="sync-punto" aria-hidden="true" />
          {sync.codigo ?? 'Local'}
        </button>
        <label className="buscar">
          <span className="sr-only">Buscar objetos</span>
          <Icono d={UI.lupa} />
          <input type="search" placeholder="Buscar objetos…" value={busqueda} onChange={(e) => onBusqueda(e.target.value)} />
        </label>
        <BotonFiltros />
        <BotonConfiguracion />
      </div>
      <svg className="topbar-orla" viewBox="0 0 600 14" width="600" height="14" aria-hidden="true">
        <path d="M0 7h270M330 7h270" stroke="#6b5631" strokeWidth="1" />
        <path d="M300 1l7 6-7 6-7-6z" fill="#0a0807" stroke="#b89a55" strokeWidth="1" />
        <path d="M276 7l6-4M276 7l6 4M324 7l-6-4M324 7l-6 4" stroke="#b89a55" strokeWidth="1" fill="none" />
      </svg>
    </header>
  );
}


/** Embudo de la barra: filtra por rareza, categoría y rasgos. Lo que no cumple se atenúa en todas las pantallas. */
function BotonFiltros() {
  const { filtros, setFiltros } = useFiltros();
  const [abierto, setAbierto] = useState(false);
  const ancla = useRef<HTMLSpanElement>(null);
  const n = cuantosFiltros(filtros);
  const cerrar = useCallback(() => setAbierto(false), []);
  useCerrarFuera(ancla, abierto, cerrar);
  const alternar = <K extends keyof Filtros>(k: K, v: Filtros[K][number]) => {
    const lista = filtros[k] as Filtros[K][number][];
    setFiltros({ ...filtros, [k]: lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v] });
  };
  return (
    <span ref={ancla} className="filtros-ancla">
      <button
        type="button" className={`rbtn ${n ? 'activo' : ''}`} aria-label={`Filtros de búsqueda${n ? `: ${n} activos` : ''}`} title="Filtros de búsqueda"
        aria-haspopup="dialog" aria-expanded={abierto} onClick={() => setAbierto((x) => !x)}
      >
        <Icono d={UI.filtro} />
        {n > 0 && <span className="filtros-n">{n}</span>}
      </button>
      {abierto && (
        <div className="panel filtros-panel" role="dialog" aria-label="Filtros de búsqueda">
          <span className="k">Rareza</span>
          <div className="chips">
            {RAREZAS.map((r) => (
              <button key={r} type="button" className={`chip rz ${CLASE_RAREZA[r]} ${filtros.rarezas.includes(r) ? 'on' : ''}`} aria-pressed={filtros.rarezas.includes(r)} onClick={() => alternar('rarezas', r)}>
                {capital(r)}
              </button>
            ))}
          </div>
          <span className="k">Categoría</span>
          <div className="chips">
            {CATEGORIAS.map((c) => (
              <button key={c} type="button" className={`chip ${filtros.categorias.includes(c) ? 'on' : ''}`} aria-pressed={filtros.categorias.includes(c)} onClick={() => alternar('categorias', c)}>{c}</button>
            ))}
          </div>
          <span className="k">Solo los que</span>
          <div className="chips">
            {RASGOS.map((r) => (
              <button key={r.id} type="button" className={`chip ${filtros.rasgos.includes(r.id) ? 'on' : ''}`} aria-pressed={filtros.rasgos.includes(r.id)} onClick={() => alternar('rasgos', r.id)}>{r.texto}</button>
            ))}
          </div>
          <footer>
            <span>Lo que no cumple se atenúa en todas las pantallas.</span>
            <button type="button" className="chip" disabled={!n} onClick={() => setFiltros(SIN_FILTROS)}>Quitar filtros</button>
          </footer>
        </div>
      )}
    </span>
  );
}

/** Esquina del retrato: nivel de agotamiento («A2») y cuántas condiciones de D&D tiene, con sus nombres al pasar el ratón. */
function MarcaCondiciones({ p }: { p: Personaje }) {
  const { estado } = useCofre();
  const nivel = nivelAgotamiento(p);
  const conds = [...new Set(p.condiciones.map(condicionDe).filter((x): x is IdCondicion => !!x))].map((id) => defCondicion(id).nombre);
  if (!nivel && !conds.length) return null;
  const texto = [...(nivel ? [`Agotamiento ${nivel}`] : []), ...conds].join(', ');
  return (
    <span className="retrato-cond" title={texto} aria-label={texto}>
      {nivel > 0 && <AyudaAgotamiento nivel={nivel} edicion={edicionDe(estado)} sinFoco><b>A{nivel}</b></AyudaAgotamiento>}
      {conds.length > 0 && <i>{conds.length}</i>}
    </span>
  );
}

export function Retratos({ activo, onActivo }: { activo: string | null; onActivo: (id: string) => void }) {
  const { estado, validar } = useCofre();
  const { arrastre } = useArrastre();
  const editorPj = useEditorPersonaje();
  const peso = estado.personajes.reduce((s, p) => s + pesoPersonajeKg(estado, p), 0);
  // Soltar un objeto sobre un retrato se lo da a ese personaje
  const marca = (id: string) => {
    if (arrastre?.objetivo?.clave !== `pj:${id}` || !arrastre.celda?.closest('.retratos')) return '';
    return validar(arrastre.objeto.id, { propietario: { tipo: 'personaje', id } }).ok ? 'drop-ok' : 'drop-no';
  };
  const max = estado.personajes.reduce((s, p) => s + cargaMaxDe(estado, p), 0);
  const hambre = herramientasDe(estado).hambre;
  return (
    <nav className="retratos" aria-label="Personajes">
      {estado.personajes.map((p, i) => {
        const sac = estadoSaciedad(p.saciedad);
        return (
          <div key={p.id} className="retrato">
            <button
              type="button" className={`retrato-btn ${marca(p.id)}`} aria-pressed={p.id === activo} data-drop={`pj:${p.id}`}
              aria-label={`${p.nombre}, ${p.pvActual} de ${p.pvMax} PV${hambre ? `, ${sac.texto}` : ''}`} onClick={() => onActivo(p.id)}
              onContextMenu={(e) => { e.preventDefault(); editorPj.editar(p); }} title="Clic: ver su inventario · clic derecho: editar ficha"
            >
              <svg viewBox="0 0 80 92" width="76" height="88" aria-hidden="true" style={{ display: 'block' }}>
                <defs>
                  <linearGradient id={`pt${i}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={p.color} stopOpacity=".55" />
                    <stop offset="1" stopColor="#0b0907" />
                  </linearGradient>
                </defs>
                <rect width="80" height="92" fill="#0d0b09" />
                <rect width="80" height="92" fill={`url(#pt${i})`} />
                <path d="M40 18a15 15 0 1 1 0 30 15 15 0 0 1 0-30zM10 92c0-22 13-36 30-36s30 14 30 36z" fill="#0a0806" opacity=".85" />
                <path d="M40 18a15 15 0 1 1 0 30 15 15 0 0 1 0-30zM10 92c0-22 13-36 30-36s30 14 30 36z" fill="none" stroke={p.color} strokeOpacity=".7" strokeWidth="1" />
                <text x="40" y="40" textAnchor="middle" fontFamily="Cinzel, serif" fontSize="14" fontWeight="700" fill="#e9d6a8">{iniciales(p.nombre)}</text>
              </svg>
              {p.imagenUrl && <img src={p.imagenUrl} alt="" />}
              <span className="retrato-pv">{p.pvActual}/{p.pvMax}</span>
              <MarcaCondiciones p={p} />
            </button>
            <div className="barra-pv" aria-hidden="true">
              <div style={{ height: 4, width: `${Math.round((p.pvActual / p.pvMax) * 100)}%`, background: 'linear-gradient(90deg,#8e2420,#c8403a)' }} />
            </div>
            {hambre && (
              <div className="mini-sac" title={`Saciedad ${p.saciedad}/${SACIEDAD_MAX}: ${sac.texto}`}>
                <Icono d={UI.cuenco} size={13} style={{ flex: 'none', color: sac.color }} />
                <div><div style={{ height: 4, width: `${(p.saciedad / SACIEDAD_MAX) * 100}%`, background: sac.color }} /></div>
              </div>
            )}
          </div>
        );
      })}
      <button type="button" className="anadir" aria-label="Añadir personaje" title="Añadir personaje" onClick={() => editorPj.nuevo()}>
        <Icono d={UI.mas} />
      </button>
      {/* Sin despensa, los descansos y el paso del tiempo viven aquí */}
      {!hambre && estado.personajes.length > 0 && <BotonDescansos />}
      <div className="carga-lat">
        <span>Carga</span>
        <span>{fmt1(peso)}</span>
        <span>/ {max} kg</span>
      </div>
    </nav>
  );
}

/** Luna creciente: descansar. */
const LUNA = 'M330 36c-30 0-58 7-84 19 74 32 126 106 126 192s-52 160-126 192c26 12 54 19 84 19 120 0 214-94 214-211S450 36 330 36z';
const HORA = 3600;

/** Descansos de toda la party cuando la campaña no usa la despensa (allí están con su coste de saciedad). */
function BotonDescansos() {
  const { estado, descansar, pasarTiempo } = useCofre();
  const avisar = useAvisar();
  const todos = estado.personajes.map((p) => p.id);
  const descanso = (tipo: 'corto' | 'largo') => {
    const r = descansar(todos, tipo);
    const extra = [r.recargas.length ? `recuperan ${r.recargas.join(', ')}` : '', r.terminados.length ? `se acaba ${r.terminados.join(', ')}` : ''].filter(Boolean).join(' · ');
    avisar(`Descanso ${tipo}${extra ? `: ${extra}` : ''}`);
  };
  return (
    <BotonMenu
      className="anadir descanso-lat" etiqueta="Descansos y paso del tiempo"
      opciones={[
        { titulo: 'Toda la party' },
        { texto: 'Descanso corto', icono: LUNA, onClick: () => descanso('corto') },
        { texto: 'Descanso largo', icono: LUNA, onClick: () => descanso('largo') },
        'separador',
        { texto: 'Pasa 1 hora', icono: UI.radar, onClick: () => { const fin = pasarTiempo(HORA); avisar(`Pasa 1 hora${fin.length ? `: se acaba ${fin.join(', ')}` : ''}`); } },
      ]}
    >
      <Icono d={LUNA} />
    </BotonMenu>
  );
}
