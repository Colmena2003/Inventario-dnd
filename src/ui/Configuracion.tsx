// Ajustes de cada jugador: se guardan en su navegador y no viajan a la party, así que lo que cambia
// aquí solo lo ve él. El engranaje abre un menú: color del tema (src/styles/tema.css) y registro de
// actualizaciones (./novedades), con un aviso mientras haya alguna que no ha abierto.

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { edicionDe, nombreEdicion } from '../domain/ediciones';
import { cuantasActivas, cuantasDisponibles, herramientasDe, usa } from '../domain/herramientas';
import { monedasActivas, NOMBRE_MONEDA, type ClaveMoneda } from '../domain/monedas';
import { ElegirReglasMesa } from './ReglasMesa';
import { useCofre } from '../store/cofre';
import type { Miembro } from '../store/sincro';
import { personajesDe } from '../domain/propiedad';
import { DialogoDatosCampana, type PestanaDatos } from './Campana';
import { SelectorEdicion } from './Edicion';
import { UI } from './iconos';
import { useCerrarFuera } from './Menu';
import type { Novedad, TipoCambio } from './novedades';
// Ids de las novedades sueltas, de la más nueva a la más vieja (vite.config.ts): el punto de novedades sale sin bajar el registro
import IDS_NOVEDADES from 'virtual:ids-novedades';
import { Icono, Moneda, MONEDAS } from './piezas';
import { VentanaAtajos } from './Atajos';
import { cambiarAnimaciones, useAnimaciones } from './preferencias';
import { AUTOMATISMOS, modoAutomatismo, type ModoAutomatismo } from '../domain/automatismos';
import { preguntar } from './preguntar';

const CLAVE = 'cofre:tema';
const CLAVE_VISTO = 'cofre:novedades-vistas';
/** Tono y saturación del oro original (#b89a55), del que se giran los demás. */
const TONO_ORO = 41.8;
const SAT_ORO = 41;
/** Tono del verde azulado de las pestañas (#1f5560). */
const TONO_PESTANA = 190;

type Tema = { id: string; tono: number; sat: number };

const TEMAS: (Tema & { nombre: string })[] = [
  { id: 'oro', nombre: 'Oro', tono: 0, sat: 1 },
  { id: 'esmeralda', nombre: 'Esmeralda', tono: 100, sat: 1 },
  { id: 'zafiro', nombre: 'Zafiro', tono: 172, sat: 1 },
  { id: 'amatista', nombre: 'Amatista', tono: 232, sat: 1 },
  { id: 'carmesi', nombre: 'Carmesí', tono: -40, sat: 1.15 },
  { id: 'plata', nombre: 'Plata', tono: 175, sat: 0.22 },
];

const muestra = (t: Pick<Tema, 'tono' | 'sat'>) => `hsl(${(TONO_ORO + t.tono + 360) % 360} ${Math.min(100, SAT_ORO * t.sat)}% 53%)`;

/** Del color elegido a mano: cuánto girar el tono y cuánto saturar respecto al oro. */
function desdeColor(hex: string): Tema {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return { id: 'propio', tono: Math.round(h - TONO_ORO), sat: Math.min(1.8, Math.round(((s * 100) / SAT_ORO) * 100) / 100) };
}

function aHex(t: Tema) {
  const h = (TONO_ORO + t.tono + 360) % 360, s = Math.min(1, (SAT_ORO * t.sat) / 100), l = 0.53;
  const f = (n: number) => { const k = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return `#${[0, 8, 4].map((n) => Math.round(f(n) * 255).toString(16).padStart(2, '0')).join('')}`;
}

function leer(): Tema {
  try {
    const t = JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
    if (t && typeof t.tono === 'number' && typeof t.sat === 'number') return t;
  } catch { /* sin almacenamiento: el oro de siempre */ }
  return TEMAS[0];
}

function aplicar(t: Tema) {
  const raiz = document.documentElement.style;
  raiz.setProperty('--tono', String(t.tono));
  raiz.setProperty('--sat', String(t.sat));
  // El verde azulado de las pestañas acompaña al oro; con otro tema pasan al tono de ese color
  raiz.setProperty('--tono-p', String(t.id === 'oro' ? 0 : Math.round(TONO_ORO + t.tono - TONO_PESTANA)));
}

/** Se llama antes de pintar la app para que no se vea un instante el oro. */
export const aplicarTemaGuardado = () => {
  aplicar(leer());
  // Con el cofre y el tablero en dos ventanas, el tema que se elige en una vale en la otra
  window.addEventListener('storage', (e) => { if (e.key === CLAVE) aplicar(leer()); });
};

/** Id de la última novedad que este jugador ha abierto en el registro (vacío: ninguna). */
function leerVisto() {
  try { return localStorage.getItem(CLAVE_VISTO) ?? ''; } catch { return ''; }
}

let FECHA: Intl.DateTimeFormat | undefined;
const fecha = (id: string) =>
  (FECHA ??= new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })).format(new Date(`${id.slice(0, 10)}T12:00:00`));

const TIPO_CAMBIO: Record<TipoCambio, string> = { nuevo: 'Nuevo', cambio: 'Cambio', arreglo: 'Arreglo', quitado: 'Quitado' };

type Vista = 'menu' | 'reglas' | 'tema' | 'novedades' | 'miembros';
const TITULO_VISTA: Record<Vista, string> = {
  menu: 'Ajustes', reglas: 'Configuración de la partida', tema: 'Cambiar tema', novedades: 'Registro de actualizaciones', miembros: 'Quién hay en la campaña',
};

/**
 * Los navegadores que han entrado en la campaña y qué son. Un DM puede dar el permiso de DM a otro o quitárselo;
 * quien no es DM solo mira. Solo existe con cuentas (supabase/06-miembros.sql).
 */
function MiembrosCampana() {
  const { estado, sync } = useCofre();
  const [lista, setLista] = useState<Miembro[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const esDm = !!sync.cuentas?.esDm;
  const { miembros, nombrarDm, asignarPersonaje, propiedad } = sync;
  const cargar = useCallback(() => {
    miembros().then(setLista, (e: Error) => setError(e.message));
  }, [miembros]);
  // También cuando cambian los dueños (otro acepta una solicitud, el DM asigna…)
  useEffect(cargar, [cargar, propiedad]);

  const hacer = async (accion: () => Promise<string | null>) => {
    setOcupado(true);
    const motivo = await accion();
    setOcupado(false);
    setError(motivo);
    if (!motivo) cargar();
  };
  const nombrePj = (id: string) => estado.personajes.find((p) => p.id === id)?.nombre ?? 'Un personaje que ya no está';
  const quien = (m: Miembro) => {
    const r = m.rol;
    const nombre = m.nombre?.trim();
    if (r.tipo === 'jugador') return `${nombrePj(r.personajeId)}${nombre ? ` (${nombre})` : ''}`;
    if (r.tipo === 'dm') return `Haciendo de DM${nombre ? ` (${nombre})` : ''}`;
    return nombre ? `${nombre} (espectador)` : 'Espectador';
  };
  const hace = (iso: string) => {
    const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
    return min < 2 ? 'ahora' : min < 60 ? `hace ${min} min` : min < 60 * 24 ? `hace ${Math.round(min / 60)} h` : `hace ${Math.round(min / 1440)} d`;
  };

  return (
    <div className="miembros-campana">
      <p>
        Cada navegador que entra queda apuntado con lo que eligió en «¿Quién eres?», y los personajes que son suyos. {esDm
          ? 'Como DM, puedes dar el permiso de DM a otro (por ejemplo, a quien dirija otra sesión) o quitárselo, y dar o quitar personajes.'
          : 'Solo un DM puede dar o quitar el permiso de DM y los personajes; tú puedes dejar los tuyos.'}
      </p>
      {lista === null && !error && <p className="ayuda">Cargando…</p>}
      {lista && (
        <ul>
          {lista.map((m) => {
            // Los personajes borrados de la campaña no cuentan (su dueño queda apuntado en el servidor, sin efecto)
            const suyos = personajesDe(propiedad, m.usuario).filter((id) => estado.personajes.some((p) => p.id === id));
            const libres = estado.personajes.filter((p) => !suyos.includes(p.id));
            return (
              <li key={m.usuario} className={m.esDm ? 'es-dm' : ''}>
                {m.esDm ? <Icono d={UI.corona} size={16} /> : <span className="mc-hueco" aria-hidden="true" />}
                <span className="mc-quien">
                  <b>{quien(m)}{m.soyYo ? ' · tú' : ''}</b>
                  <small>{m.esDm ? 'Permiso de DM · ' : ''}{sync.presentes.some((p) => p.usuario === m.usuario) ? <b className="mc-presente">en la mesa ahora</b> : hace(m.actualizado)}</small>
                  {(suyos.length > 0 || esDm) && (
                    <span className="mc-pjs">
                      {suyos.map((id) => (
                        <span key={id} className="chip on mc-pj">
                          {nombrePj(id)}
                          {(esDm || m.soyYo) && (
                            <button
                              type="button" aria-label={m.soyYo ? `Dejar ${nombrePj(id)}` : `Quitarle ${nombrePj(id)}`} title={m.soyYo ? 'Dejar de llevarlo' : 'Quitárselo'}
                              disabled={ocupado} onClick={() => void hacer(() => asignarPersonaje(id, m.usuario, false))}
                            >×</button>
                          )}
                        </span>
                      ))}
                      {esDm && libres.length > 0 && (
                        <select
                          aria-label="Darle un personaje" value="" disabled={ocupado}
                          onChange={(e) => { const id = e.target.value; if (id) void hacer(() => asignarPersonaje(id, m.usuario, true)); }}
                        >
                          <option value="">Darle un personaje…</option>
                          {libres.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                        </select>
                      )}
                    </span>
                  )}
                </span>
                {esDm && (
                  <button type="button" className="btn sec" disabled={ocupado} onClick={() => void hacer(() => nombrarDm(m.usuario, !m.esDm))}>
                    {m.esDm ? 'Quitar DM' : 'Nombrar DM'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {error && <p className="aviso-error" role="alert">{error}</p>}
    </div>
  );
}

/** La edición de D&D con la que juega la party: la ve toda la mesa y solo la cambia el DM. */
function ReglasPartida() {
  const { estado, rol, cambiarEdicion } = useCofre();
  const ed = edicionDe(estado);
  const esDm = rol?.tipo === 'dm';
  return (
    <div className="reglas-partida">
      <span className="k cfg-apartado">Edición</span>
      <SelectorEdicion valor={ed} onCambio={(v) => cambiarEdicion(v)} deshabilitado={!esDm} etiqueta="Edición de las reglas" />
      <p>
        Jugáis con <b>{nombreEdicion(ed)}</b>. Cambia cómo funcionan el agotamiento y las condiciones en las fichas,
        y es la edición que proponen los buscadores (biblioteca, bestiario y compendio).
      </p>
      <ul>
        <li><b>Agotamiento:</b> {ed === '2014' ? 'seis niveles con efectos que se acumulan (desventajas, velocidad a la mitad, PV a la mitad…).' : '−2 por nivel a todas las pruebas d20 y −5 pies de velocidad por nivel.'}</li>
        <li><b>Condiciones:</b> {ed === '2014' ? 'las del Manual del jugador de 2014.' : 'las revisadas de 2024 (el incapacitado tira peor la iniciativa, el aturdido puede moverse…).'}</li>
      </ul>
      <MonedasCampana esDm={esDm} />
      <ReglasDeMesa esDm={esDm} />
      <Automatismos esDm={esDm} />
      <footer><span>{esDm ? 'Lo ve así toda la party.' : 'Solo el DM puede cambiar la configuración de la partida.'}</span></footer>
    </div>
  );
}

/** Las reglas de la mesa (reglasMesa.ts, M-1f): las mismas del asistente de campaña, con su ejemplo animado. */
function ReglasDeMesa({ esDm }: { esDm: boolean }) {
  const { estado, hacerMesa } = useCofre();
  const valor = estado.party.reglas?.mesa ?? {};
  return (
    <div className={`reglas-mesa ${esDm ? '' : 'solo-ver'}`}>
      <span className="k cfg-apartado">Reglas de la partida</span>
      <ElegirReglasMesa valor={valor} conTablero={usa(estado, 'tablero')} conPeso={usa(estado, 'peso')}
        onCambio={(r) => {
          if (!esDm) return;
          const cambio = Object.fromEntries(Object.entries(r).filter(([k, v]) => valor[k as keyof typeof valor] !== v));
          if (Object.keys(cambio).length) hacerMesa({ tipo: 'reglas-mesa', reglas: cambio });
        }} />
    </div>
  );
}

/** Lo que la app hace sola (automatismos.ts): cada cosa, automática, pidiendo confirmación (si se puede) o apagada. */
function Automatismos({ esDm }: { esDm: boolean }) {
  const { estado, cambiarAutomatismo } = useCofre();
  if (!usa(estado, 'automatizacion')) return null;
  return (
    <div className="automatismos">
      <span className="k cfg-apartado">Lo que hace la app sola</span>
      {AUTOMATISMOS.map((a) => {
        const modo = modoAutomatismo(estado, a.id);
        const modos: { id: ModoAutomatismo; texto: string }[] = [
          { id: 'auto', texto: 'Sola' }, ...(a.confirmar ? [{ id: 'confirmar' as const, texto: 'Preguntando' }] : []), { id: 'apagado', texto: 'Nada' },
        ];
        return (
          <div key={a.id} className={`automatismo ${modo}`}>
            <span><b>{a.nombre}</b><small>{modo === 'confirmar' ? a.confirmar : a.texto}</small></span>
            <span className="chips" role="radiogroup" aria-label={a.nombre}>
              {modos.map((m) => (
                <button key={m.id} type="button" role="radio" aria-checked={modo === m.id} disabled={!esDm} className={`chip ${modo === m.id ? 'on' : ''}`} onClick={() => { if (modo !== m.id) cambiarAutomatismo(a.id, m.id); }}>{m.texto}</button>
              ))}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Qué monedas existen en la campaña. Al quitar una, lo que haya de ella se cambia por las que quedan. */
function MonedasCampana({ esDm }: { esDm: boolean }) {
  const { estado, cambiarMonedasCampana } = useCofre();
  const activas = monedasActivas(estado);
  const alternar = async (k: ClaveMoneda) => {
    const siguiente = activas.includes(k) ? activas.filter((x) => x !== k) : [...activas, k];
    if (!siguiente.length) return;
    const hay = estado.party.tesoro[k] + estado.personajes.reduce((s, p) => s + p.monedas[k], 0);
    if (activas.includes(k) && hay && !(await preguntar({
      titulo: `¿Quitar ${NOMBRE_MONEDA[k].toLowerCase()}?`, confirmar: 'Quitar la moneda',
      texto: `La party tiene ${hay}. Se cambiarán por las demás monedas con el mismo valor; lo que no llegue a la más pequeña que queda, se pierde.`,
    }))) return;
    cambiarMonedasCampana(siguiente);
  };
  return (
    <div className="monedas-campana">
      <span className="k cfg-apartado">Monedas de la campaña</span>
      <div className="chips" role="group" aria-label="Monedas de la campaña">
        {MONEDAS.map((m) => {
          const on = activas.includes(m.k);
          return (
            <button
              key={m.k} type="button" role="checkbox" aria-checked={on} className={`chip ${on ? 'on' : ''}`} disabled={!esDm || (on && activas.length === 1)}
              title={on && activas.length === 1 ? 'Tiene que quedar al menos una' : NOMBRE_MONEDA[m.k]} onClick={() => void alternar(m.k)}
            >
              <Moneda {...m} tam={16} />{NOMBRE_MONEDA[m.k]}
            </button>
          );
        })}
      </div>
      <span className="ayuda">Las que quites desaparecen de las bolsas de monedas. Lo que hubiera de ellas se cambia por las que quedan, sin perder valor.</span>
    </div>
  );
}

/** `sinTitulo`: sin el letrero del navegador (en la tira de la Mesa ya lleva el suyo). */
export function BotonConfiguracion({ sinTitulo = false }: { sinTitulo?: boolean } = {}) {
  const { estado, sync } = useCofre();
  const [abierto, setAbierto] = useState(false);
  const [datos, setDatos] = useState<PestanaDatos | null>(null);
  const [atajos, setAtajos] = useState(false);
  const [vista, setVista] = useState<Vista>('menu');
  const [tema, setTema] = useState(leer);
  const animaciones = useAnimaciones();
  const [visto, setVisto] = useState(leerVisto);
  // Lo que ya se había visto al entrar al registro, para seguir resaltando lo nuevo mientras está abierto
  const [vistoAntes, setVistoAntes] = useState(visto);
  const ancla = useRef<HTMLSpanElement>(null);
  const cerrar = useCallback(() => setAbierto(false), []);
  useCerrarFuera(ancla, abierto, cerrar);
  // Que la ventana no se salga de la pantalla: su alto máximo es el hueco que le queda (hacia abajo en el cofre, hacia
  // arriba en la Mesa, donde se abre desde abajo) y lo demás se ve desplazándola
  const panel = useRef<HTMLDivElement>(null);
  const [altoMax, setAltoMax] = useState<number | undefined>();
  useLayoutEffect(() => {
    const el = panel.current, lienzo = el?.closest('.lienzo');
    if (!el || !lienzo) return;
    const r = el.getBoundingClientRect(), l = lienzo.getBoundingClientRect();
    const escala = l.height / (lienzo as HTMLElement).offsetHeight || 1;
    // Se abre hacia arriba si empieza por encima del botón que la abre (en la Mesa)
    const haciaArriba = !!ancla.current && r.top < ancla.current.getBoundingClientRect().top;
    const hueco = (haciaArriba ? r.bottom - l.top : l.bottom - r.top) / escala - 16;
    setAltoMax(Math.max(240, Math.floor(hueco)));
  }, [abierto, vista]);

  // El registro de novedades es largo (más de 200 kB): se trae solo al abrir Ajustes, no al entrar en la campaña
  // (A5.2, peso de la web). Para el punto de novedades basta el nombre de los archivos (IDS_NOVEDADES).
  const [NOVEDADES, setNovedades] = useState<Novedad[]>([]);
  const pedidas = useRef(false);
  useEffect(() => {
    if (!abierto || pedidas.current) return;
    pedidas.current = true;
    import('./novedades').then((m) => setNovedades(m.NOVEDADES)).catch(() => { pedidas.current = false; });
  }, [abierto]);
  const ultima = NOVEDADES[0]?.id ?? IDS_NOVEDADES[0] ?? '';
  const hayNovedad = !!ultima && ultima > visto;

  const elegir = (t: Tema) => {
    setTema(t);
    aplicar(t);
    try { localStorage.setItem(CLAVE, JSON.stringify({ id: t.id, tono: t.tono, sat: t.sat })); } catch { /* se pierde al recargar */ }
  };

  const abrirNovedades = () => {
    // Quien nunca lo había abierto ve resaltada solo la última, no el historial entero
    setVistoAntes(visto || (NOVEDADES[1]?.id ?? IDS_NOVEDADES[1] ?? ''));
    setVista('novedades');
    if (!ultima) return;
    setVisto(ultima);
    try { localStorage.setItem(CLAVE_VISTO, ultima); } catch { /* vuelve a avisar al recargar */ }
  };

  return (
    <span ref={ancla} className="filtros-ancla">
      <button
        type="button" className="rbtn" aria-label={`Ajustes${hayNovedad ? ': hay novedades sin ver' : ''}`} title={sinTitulo ? undefined : 'Ajustes'}
        aria-haspopup="dialog" aria-expanded={abierto} onClick={() => { setVista('menu'); setAbierto((x) => !x); }}
      >
        <Icono d={UI.engranaje} />
        {hayNovedad && <span className="aviso-nuevo" aria-hidden="true" />}
      </button>
      {datos && <DialogoDatosCampana inicial={datos} onCerrar={() => setDatos(null)} />}
      {atajos && <VentanaAtajos onCerrar={() => setAtajos(false)} />}
      {abierto && (
        <div ref={panel} className={`panel filtros-panel config-panel vista-${vista}`} role="dialog" aria-label={TITULO_VISTA[vista]} style={altoMax ? { maxHeight: altoMax } : undefined}>
          <header className="ajustes-cab">
            {vista !== 'menu' && (
              <button type="button" className="ajustes-volver" aria-label="Volver a Ajustes" onClick={() => setVista('menu')}>‹</button>
            )}
            <span className="k">{TITULO_VISTA[vista]}</span>
          </header>

          {vista === 'menu' && (
            <div className="ajustes-ops">
              <button type="button" className="ajustes-op" onClick={() => { setAbierto(false); setDatos('datos'); }}>
                <Icono d={UI.lapiz} />
                <span className="ajustes-op-t">Datos de la campaña</span>
                <span className="ajustes-flecha" aria-hidden="true">›</span>
              </button>
              <button type="button" className="ajustes-op" onClick={() => { setAbierto(false); setDatos('herramientas'); }}>
                <Icono d={UI.engranaje} />
                <span className="ajustes-op-t">Herramientas de la campaña</span>
                <span className="etq-edicion">{cuantasActivas(herramientasDe(estado))}/{cuantasDisponibles}</span>
                <span className="ajustes-flecha" aria-hidden="true">›</span>
              </button>
              <button type="button" className="ajustes-op" onClick={() => { setAbierto(false); sync.salir(); }}>
                <Icono d={UI.cofre} />
                <span className="ajustes-op-t">Cambiar de campaña</span>
                <span className="ajustes-flecha" aria-hidden="true">›</span>
              </button>
              {sync.cuentas && (
                <button type="button" className="ajustes-op" onClick={() => setVista('miembros')}>
                  <Icono d={UI.corona} />
                  <span className="ajustes-op-t">Quién hay en la campaña</span>
                  <span className="ajustes-flecha" aria-hidden="true">›</span>
                </button>
              )}
              <button type="button" className="ajustes-op" onClick={() => setVista('reglas')}>
                <Icono d={UI.biblioteca} />
                <span className="ajustes-op-t">Configuración de la partida</span>
                <span className="etq-edicion">{edicionDe(estado)}</span>
                <span className="ajustes-flecha" aria-hidden="true">›</span>
              </button>
              <button type="button" className="ajustes-op" onClick={() => setVista('tema')}>
                <span className="tema-m" style={{ '--m': muestra(tema) } as CSSProperties} aria-hidden="true" />
                <span className="ajustes-op-t">Cambiar tema</span>
                <span className="ajustes-flecha" aria-hidden="true">›</span>
              </button>
              <button type="button" className="ajustes-op" role="switch" aria-checked={animaciones} onClick={() => cambiarAnimaciones(!animaciones)}>
                <Icono d={UI.estrella} />
                <span className="ajustes-op-t">Animaciones (críticos, golpes y conjuros)</span>
                <span className={`ajustes-interruptor ${animaciones ? 'on' : ''}`} aria-hidden="true"><i /></span>
              </button>
              <button type="button" className="ajustes-op" onClick={() => { setAbierto(false); setAtajos(true); }}>
                <Icono d={UI.menu} />
                <span className="ajustes-op-t">Atajos de teclado</span>
                <span className="etq-edicion">?</span>
                <span className="ajustes-flecha" aria-hidden="true">›</span>
              </button>
              <button type="button" className="ajustes-op" onClick={abrirNovedades}>
                <Icono d={UI.estrella} />
                <span className="ajustes-op-t">Registro de actualizaciones</span>
                {hayNovedad && <span className="etq-nuevo">Nuevo</span>}
                <span className="ajustes-flecha" aria-hidden="true">›</span>
              </button>
            </div>
          )}

          {vista === 'reglas' && <ReglasPartida />}
          {vista === 'miembros' && <MiembrosCampana />}

          {vista === 'novedades' && (
            <div className="novedades">
              {NOVEDADES.map((n) => (
                <section key={n.id} className={`novedad ${n.id > vistoAntes ? 'sin-ver' : ''}`}>
                  <h3>
                    <span>{n.titulo}</span>
                    {n.id > vistoAntes && <span className="etq-nuevo">Nuevo</span>}
                    <time dateTime={n.id.slice(0, 10)}>{fecha(n.id)}</time>
                  </h3>
                  <ul>
                    {n.cambios.map((c, i) => (
                      <li key={i}><span className={`tipo-cambio ${c.tipo}`}>{TIPO_CAMBIO[c.tipo]}</span>{c.texto}</li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}

          {vista === 'tema' && <>
          <div className="temas" role="radiogroup" aria-label="Color del tema">
            {TEMAS.map((t) => (
              <button
                key={t.id} type="button" role="radio" aria-checked={tema.id === t.id} className={`tema ${tema.id === t.id ? 'on' : ''}`}
                style={{ '--m': muestra(t) } as CSSProperties} onClick={() => elegir(t)}
              >
                <span className="tema-m" aria-hidden="true" />
                {t.nombre}
              </button>
            ))}
            <label className={`tema ${tema.id === 'propio' ? 'on' : ''}`} style={{ '--m': muestra(tema) } as CSSProperties}>
              <input type="color" value={aHex(tema)} onChange={(e) => elegir(desdeColor(e.target.value))} aria-label="Elegir un color propio" />
              <span className="tema-m" aria-hidden="true" />
              Otro color…
            </label>
          </div>
          <footer>
            <span>Solo cambia en este navegador: el resto de la party sigue viendo el suyo.</span>
          </footer>
          </>}

          {vista === 'menu' && <span className="creditos">
            Iconos de <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a>, de Lorc, Delapouite, Faithtoken, Skoll, Sbed y Badges
            · <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>
          </span>}
        </div>
      )}
    </span>
  );
}
