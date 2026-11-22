// Piezas compartidas por todas las pantallas: barra superior y barra lateral de retratos.

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { condicionDe, defCondicion, nivelAgotamiento, type IdCondicion } from '../domain/condiciones';
import { monedasActivas } from '../domain/monedas';
import { edicionDe } from '../domain/ediciones';
import { herramientasDe, type IdHerramienta, type SeleccionHerramientas } from '../domain/herramientas';
import { cuantosFiltros, RASGOS, SIN_FILTROS, type Filtros } from '../domain/filtros';
import type { Personaje } from '../domain/tipos';
import { hoja } from '../domain/hoja';
import { capital, CATEGORIAS, CLASE_RAREZA, estadoSaciedad, RAREZAS, SACIEDAD_MAX } from '../domain/reglas';
import { useCofre } from '../store/cofre';
import { ChipIdentidad } from './Peticiones';
import { AyudaAgotamiento } from './Agotamiento';
import { IconoCondicion } from './IconoCondicion';
import { useAvisar } from './avisos';
import { useArrastre } from './arrastre';
import { BotonConfiguracion } from './Configuracion';
import { useEditorPersonaje } from './EditorPersonaje';
import { Reloj } from './Reloj';
import { useFiltros } from './filtrosCtx';
import { ICONOS, UI } from './iconos';
import { JUEGO } from './iconosJuego';
import { BotonMenu, useCerrarFuera } from './Menu';
import { HOGUERA, useDescanso } from './Descanso';
import { fmtNum, iniciales, Icono, Moneda, MONEDAS } from './piezas';

/** Pestañas de la barra, más «monedas», a la que se llega pulsando el tesoro. */
export type Pestana = 'grupal' | 'individual' | 'estadisticas' | 'compendio' | 'biblioteca' | 'bestiario' | 'diario' | 'recursos' | 'combate' | 'crafteo' | 'despensa' | 'monedas';

/** `herramienta`: la pestaña solo sale si la campaña la usa (domain/herramientas.ts). */
export const PESTANAS: { id: Pestana; label: string; titulo?: string; d: string; herramienta?: IdHerramienta }[] = [
  { id: 'grupal', label: 'Grupal', titulo: 'Inventario grupal', d: UI.grupal },
  { id: 'individual', label: 'Individual', titulo: 'Inventarios individuales', d: UI.persona },
  { id: 'estadisticas', label: 'Estadísticas', d: UI.estadisticas, herramienta: 'estadisticas' },
  { id: 'compendio', label: 'Compendio', d: ICONOS.book, herramienta: 'compendio' },
  { id: 'biblioteca', label: 'Biblioteca', titulo: 'Biblioteca de objetos', d: UI.biblioteca, herramienta: 'biblioteca' },
  { id: 'bestiario', label: 'Bestiario', d: UI.calavera, herramienta: 'bestiario' },
  { id: 'diario', label: 'Diario', d: ICONOS.scroll, herramienta: 'diario' },
  { id: 'combate', label: 'Combate', d: ICONOS.sword, herramienta: 'combate' },
  // Crafteo vuelve cuando su pantalla esté hecha:
  // { id: 'crafteo', label: 'Crafteo', d: UI.engranaje, herramienta: 'crafteo' },
  { id: 'despensa', label: 'Despensa', d: UI.despensa, herramienta: 'hambre' },
  // Al final, para no mover los atajos 1–9 de las que ya estaban
  { id: 'recursos', label: 'Recursos', titulo: 'Biblioteca de recursos', d: UI.mapa, herramienta: 'recursos' },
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

/** El estado de la conexión y, si hay cambios sin enviar, que están a salvo en este navegador. */
function textoConexion(sync: { conexion: keyof typeof TEXTO_CONEXION; porEnviar: number }) {
  const n = sync.porEnviar;
  if (!n || sync.conexion === 'local') return TEXTO_CONEXION[sync.conexion];
  const cambios = n === 1 ? '1 cambio guardado' : `${n} cambios guardados`;
  return `${TEXTO_CONEXION[sync.conexion]} · ${cambios} en este navegador; se enviarán aunque recargues la página`;
}

/**
 * Si las pestañas no caben en la barra (muchas herramientas encendidas, un tesoro con cifras largas), se pasan a solo
 * icono. Se mide de verdad: con nombres, cuánto ocupan; en compacto, si ya volverían a caber. `clave` cambia cuando
 * cambian las pestañas o la abierta, y entonces se vuelve a medir con nombres.
 */
function useCabenPestanas(clave: string) {
  const ref = useRef<HTMLElement>(null);
  const [si, setSi] = useState(false);
  const completo = useRef(0);
  const vista = useRef(clave);
  useLayoutEffect(() => {
    const nav = ref.current;
    if (!nav) return;
    if (vista.current !== clave) { vista.current = clave; if (si) { setSi(false); return; } }
    if (!si) {
      if (nav.scrollWidth > nav.clientWidth + 1) { completo.current = nav.scrollWidth; setSi(true); }
    } else if (nav.clientWidth >= completo.current) {
      setSi(false);
    }
  });
  return { ref, si };
}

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
  const visibles = PESTANAS.filter((t) => pestanaDisponible(sel, t.id));
  const compacta = useCabenPestanas(`${visibles.map((t) => t.id).join()}|${activa}`);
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
          <Reloj />
        </div>
      </div>
      <nav ref={compacta.ref} className={`tabs ${compacta.si ? 'compacta' : ''}`} aria-label="Secciones">
        {visibles.map((t) => (
          <button
            key={t.id} type="button" className="tab" title={t.titulo ?? t.label} aria-label={t.label}
            aria-current={t.id === activa ? 'page' : undefined} onClick={() => onPestana(t.id)}
          >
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
        <button type="button" className={`sync ${sync.conexion}`} onClick={onParty} title={textoConexion(sync)} aria-label={`Party compartida: ${textoConexion(sync)}${sync.codigo ? `, código ${sync.codigo}` : ''}`}>
          <span className="sync-punto" aria-hidden="true" />
          {sync.codigo ?? 'Local'}
        </button>
        {/* El compendio lleva su propio buscador por nombre */}
        {activa !== 'compendio' && (
          <label className="buscar">
            <span className="sr-only">Buscar objetos</span>
            <Icono d={UI.lupa} />
            <input type="search" placeholder="Buscar objetos…" value={busqueda} onChange={(e) => onBusqueda(e.target.value)} />
          </label>
        )}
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

/** Iconos que caben en la esquina del retrato; si hay más, el último hueco dice cuántas faltan («+2»). */
const HUECOS_RETRATO = 3;

/** Esquina del retrato: los iconos del agotamiento (con su nivel) y de las condiciones de D&D, con sus nombres al pasar el ratón. */
function MarcaCondiciones({ p }: { p: Personaje }) {
  const { estado } = useCofre();
  const nivel = nivelAgotamiento(p);
  const ids = [...new Set(p.condiciones.map(condicionDe).filter((x): x is IdCondicion => !!x))];
  if (!nivel && !ids.length) return null;
  const texto = [...(nivel ? [`Agotamiento ${nivel}`] : []), ...ids.map((id) => defCondicion(id).nombre)].join(', ');
  const libres = HUECOS_RETRATO - (nivel ? 1 : 0);
  const vistas = ids.length > libres ? ids.slice(0, libres - 1) : ids;
  const resto = ids.length - vistas.length;
  return (
    <span className="retrato-cond" title={texto} aria-label={texto}>
      {nivel > 0 && (
        <AyudaAgotamiento nivel={nivel} edicion={edicionDe(estado)} sinFoco>
          <span className="rc-ic"><IconoCondicion id="agotamiento" tam={18} /><b>{nivel}</b></span>
        </AyudaAgotamiento>
      )}
      {vistas.map((id) => <span key={id} className="rc-ic"><IconoCondicion id={id} tam={18} /></span>)}
      {resto > 0 && <i className="rc-ic">+{resto}</i>}
    </span>
  );
}

export function Retratos({ activo, onActivo }: { activo: string | null; onActivo: (id: string) => void }) {
  const { estado, validar } = useCofre();
  const { arrastre } = useArrastre();
  const editorPj = useEditorPersonaje();
  // Soltar un objeto sobre un retrato se lo da a ese personaje
  const marca = (id: string) => {
    if (arrastre?.objetivo?.clave !== `pj:${id}` || !arrastre.celda?.closest('.retratos')) return '';
    return validar(arrastre.objeto.id, { propietario: { tipo: 'personaje', id } }).ok ? 'drop-ok' : 'drop-no';
  };
  const hambre = herramientasDe(estado).hambre;
  return (
    <nav className="retratos" aria-label="Personajes">
      {estado.personajes.map((p, i) => {
        const sac = estadoSaciedad(p.saciedad);
        // Con sus objetos y efectos: Aid sube el máximo y la barra no se sale
        const h = hoja(estado, p);
        const pvMax = h.pvMax.total;
        return (
          <div key={p.id} className="retrato">
            <button
              type="button" className={`retrato-btn ${marca(p.id)}`} aria-pressed={p.id === activo} data-drop={`pj:${p.id}`}
              aria-label={`${p.nombre}, ${h.pvActual} de ${pvMax} PV${hambre ? `, ${sac.texto}` : ''}`} onClick={() => onActivo(p.id)}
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
              <span className="retrato-pv">{h.pvActual}/{pvMax}</span>
              <MarcaCondiciones p={p} />
            </button>
            <div className="barra-pv" aria-hidden="true">
              <div style={{ height: 4, width: `${Math.min(100, Math.round((h.pvActual / pvMax) * 100))}%`, background: 'linear-gradient(90deg,#8e2420,#c8403a)' }} />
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
      {estado.personajes.length > 0 && <BotonDescansos hambre={hambre} />}
    </nav>
  );
}

const HORA = 3600;

/** Descansos de toda la party (abren el diálogo de descanso) y, sin despensa, el paso del tiempo. */
function BotonDescansos({ hambre }: { hambre: boolean }) {
  const { pasarTiempo } = useCofre();
  const avisar = useAvisar();
  const descanso = useDescanso();
  const pasaHora = () => { const fin = pasarTiempo(HORA); avisar(`Pasa 1 hora${fin.length ? `: se acaba ${fin.join(', ')}` : ''}`); };
  return (
    <BotonMenu
      className="anadir descanso-lat" etiqueta="Descansos y paso del tiempo"
      opciones={[
        { titulo: 'Toda la party' },
        { texto: 'Descanso corto…', icono: HOGUERA, onClick: () => descanso({ tipo: 'corto' }) },
        { texto: 'Descanso largo…', icono: HOGUERA, onClick: () => descanso({ tipo: 'largo' }) },
        // Con despensa, el paso del tiempo está allí: también baja la saciedad
        ...(hambre ? [] : ['separador' as const, { texto: 'Pasa 1 hora', icono: UI.radar, onClick: pasaHora }]),
      ]}
    >
      <Icono d={HOGUERA} />
    </BotonMenu>
  );
}
