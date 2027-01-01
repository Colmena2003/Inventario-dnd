// Pantalla de inicio: primero una presentación del Cofre de la Compañía y después las campañas. Cada una se
// ve con su portada; al pasar el ratón (o enfocarla con el teclado) el panel de la derecha enseña su premisa,
// sus personajes y lo importante para entrar. Salen solo las campañas en las que ha entrado este navegador (y
// la del enlace de invitación). Desde aquí cualquiera crea una campaña, se entra con un código, se quita una
// de la lista o se borra (solo su DM).

import { conMotivo } from '../store/errorRed';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  diasParaSesion, edicionDeResumen, haceCuanto, nivelMedio, type DatosCampana, type ResumenCampana,
} from '../domain/campanas';
import { EDICION_DEFECTO, nombreEdicion, type Edicion } from '../domain/ediciones';
import { cuantasActivas, cuantasDisponibles, herramientasDe, HERRAMIENTAS_DEFECTO, type SeleccionHerramientas } from '../domain/herramientas';
import { nivelTotal, totalEnPo } from '../domain/reglas';
import { leerCopia } from '../domain/copia';
import type { Personaje } from '../domain/tipos';
import { esDmEn, listarCampanas } from '../store/campanas';
import { ElegirReglasMesa } from './ReglasMesa';
import type { ReglasMesa } from '../domain/reglasMesa';
import { useCofre } from '../store/cofre';
import { CamposCampana, Portada } from './Campana';
import { useEscape } from './Dialogos';
import { useCerrarSinPerder } from './preguntar';
import { SelectorEdicion } from './Edicion';
import { IconosHerramientas, SelectorHerramientas } from './Herramientas';
import { UI } from './iconos';
import { JUEGO } from './iconosJuego';
import { Esquinas, fmtNum, Icono, iniciales, Moneda } from './piezas';
import { Imagen } from './Imagen';

/** La presentación sale una vez por pestaña: al volver de una campaña se va directo a la lista. */
const CLAVE_INTRO = 'cofre:intro-vista';
const DURACION_INTRO = 3200;

function introVista() {
  try { return sessionStorage.getItem(CLAVE_INTRO) === '1'; } catch { return false; }
}

export function PantallaInicio() {
  const { sync } = useCofre();
  const [intro, setIntro] = useState(() => !introVista());
  const terminar = useCallback(() => {
    setIntro(false);
    try { sessionStorage.setItem(CLAVE_INTRO, '1'); } catch { /* vuelve a salir al recargar */ }
  }, []);
  if (sync.recuperando) {
    return <section className="inicio intro"><div className="inicio-cargando" role="status"><Emblema /> Volviendo a la campaña…</div></section>;
  }
  return intro ? <Presentacion onFin={terminar} /> : <Campanas />;
}

// ── Presentación ───────────────────────────────────────────────────

function Presentacion({ onFin }: { onFin: () => void }) {
  useEffect(() => {
    const t = setTimeout(onFin, DURACION_INTRO);
    // Tab o Mayúsculas no la saltan: solo las teclas de «seguir»
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') onFin(); };
    window.addEventListener('keydown', tecla);
    return () => { clearTimeout(t); window.removeEventListener('keydown', tecla); };
  }, [onFin]);
  return (
    <section className="inicio intro" onClick={onFin} aria-label="Cofre de la Compañía">
      <Ascuas />
      <div className="intro-centro">
        <Emblema grande />
        <h1 className="intro-titulo">
          {'Cofre de la Compañía'.split(' ').map((p, i) => <span key={i} style={{ '--i': i } as CSSProperties}>{p}</span>)}
        </h1>
        <span className="intro-linea" aria-hidden="true" />
        <p className="intro-sub">Inventario, fichas y tesoro de vuestras partidas</p>
      </div>
      <span className="intro-pulsa">Pulsa cualquier tecla para empezar</span>
    </section>
  );
}

function Emblema({ grande }: { grande?: boolean }) {
  return (
    <svg className={`emblema ${grande ? 'grande' : ''}`} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M20 2l16 9v18l-16 9-16-9V11z" fill="#120f0b" stroke="#a88a4c" strokeWidth="1" />
      <path d="M20 7l11 6.3v13.4L20 33 9 26.7V13.3z" fill="none" stroke="#5e4c2b" strokeWidth=".8" />
      <svg x="10.5" y="11" width="19" height="19" viewBox="0 0 512 512" fill="#e2c27a"><path d={JUEGO.cofre} /></svg>
    </svg>
  );
}

/** Chispas que suben despacio por el fondo. Fijas (sin azar) para que no cambien en cada render. */
function Ascuas() {
  const chispas = useMemo(() => Array.from({ length: 34 }, (_, i) => ({
    x: ((i * 397) % 1000) / 1000, d: 7 + ((i * 53) % 9), r: (i * 211) % 7000, t: 2 + ((i * 7) % 3),
  })), []);
  return (
    <div className="ascuas" aria-hidden="true">
      {chispas.map((c, i) => (
        <span key={i} style={{ left: `${c.x * 100}%`, width: c.t, height: c.t, animationDuration: `${c.d}s`, animationDelay: `-${c.r}ms` }} />
      ))}
    </div>
  );
}

// ── Lista de campañas ──────────────────────────────────────────────

function Campanas() {
  const { sync } = useCofre();
  const [lista, setLista] = useState<ResumenCampana[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vista, setVista] = useState<string | null>(null);
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [borrando, setBorrando] = useState<ResumenCampana | null>(null);
  const [codigo, setCodigo] = useState('');
  const fichero = useRef<HTMLInputElement>(null);
  // Abre una copia (copia.ts) como campaña nueva: nunca pisa una que ya exista
  const importar = async (f: File | undefined) => {
    if (!f) return;
    const r = leerCopia(await f.text());
    if (!r.ok) { setError(r.motivo); return; }
    setAbriendo('importando');
    const m = await sync.importarCampana(r.estado);
    setAbriendo(null);
    if (m) setError(m);
  };

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const l = await listarCampanas(sync.sugerida);
      setLista(l);
      setVista((v) => v ?? l.find((c) => c.id === sync.sugerida)?.id ?? l[0]?.id ?? null);
    } catch (err) {
      setError(conMotivo('No se pudieron cargar las campañas', err));
      setLista((l) => l ?? []);
    }
  }, [sync.sugerida]);
  useEffect(() => { void cargar(); }, [cargar]);

  const entrar = async (c: ResumenCampana) => {
    setAbriendo(c.id);
    const m = await sync.abrir({ id: c.id, local: c.local });
    setAbriendo(null);
    if (m) setError(m);
  };

  const unirse = async () => {
    setAbriendo(codigo);
    await sync.unirse(codigo);
    setAbriendo(null);
  };

  const olvidar = (c: ResumenCampana) => {
    sync.olvidar(c.id);
    setLista((l) => l?.filter((x) => x.id !== c.id) ?? l);
    setVista(null);
  };

  const actual = lista?.find((c) => c.id === vista) ?? null;
  const fondo = actual?.party.imagenUrl;

  return (
    <section className="inicio campanas" aria-labelledby="ini-t">
      <div className="inicio-fondo" aria-hidden="true">
        {lista?.filter((c) => c.party.imagenUrl).map((c) => (
          <img key={c.id} src={c.party.imagenUrl} alt="" className={c.party.imagenUrl === fondo ? 'on' : ''} />
        ))}
      </div>
      <Ascuas />

      <header className="inicio-cab">
        <Emblema />
        <div>
          <span className="inicio-marca">Cofre de la Compañía</span>
          <h1 id="ini-t">Elige tu campaña</h1>
        </div>
      </header>

      <div className="inicio-cuerpo">
        <div className="inicio-izq">
          {lista === null ? (
            <div className="inicio-cargando" role="status"><Emblema /> Abriendo el cofre…</div>
          ) : (
            <ul className="camp-rejilla" aria-label="Campañas">
              {lista.map((c) => (
                <li key={c.id}>
                  <button
                    type="button" className={`camp-carta ${c.id === vista ? 'on' : ''} ${c.id === sync.sugerida ? 'sugerida' : ''}`}
                    onMouseEnter={() => setVista(c.id)} onFocus={() => setVista(c.id)} onClick={() => void entrar(c)}
                    disabled={!!abriendo} aria-describedby="camp-previa"
                  >
                    <Portada party={c.party} semilla={c.id} />
                    <span className="camp-carta-velo" />
                    {c.id === sync.sugerida && <span className="camp-sello">Te han invitado</span>}
                    {c.local && <span className="camp-sello local">Solo en este navegador</span>}
                    <span className="camp-carta-pie">
                      <b>{c.party.nombre}</b>
                      <small>
                        {c.personajes.length ? `${c.personajes.length} ${c.personajes.length === 1 ? 'personaje' : 'personajes'} · nivel ${nivelMedio(c)}` : 'Sin personajes aún'}
                      </small>
                      <span className="camp-retratos">
                        {c.personajes.slice(0, 6).map((p) => <Mini key={p.id} p={p} />)}
                      </span>
                    </span>
                    {abriendo === c.id && <span className="camp-abriendo">Entrando…</span>}
                  </button>
                </li>
              ))}
              <li>
                <button type="button" className="camp-carta nueva" onClick={() => setCreando(true)} disabled={!!abriendo}>
                  <span className="camp-nueva-mas"><Icono d={UI.mas} size={34} /></span>
                  <b>Nueva campaña</b>
                  <small>Entrarás como DM{sync.disponible ? ' y tendrás un código para invitar' : ''}</small>
                </button>
                <button type="button" className="camp-importar" onClick={() => fichero.current?.click()} disabled={!!abriendo}>
                  {abriendo === 'importando' ? 'Importando…' : 'o abrir una copia (.json)'}
                </button>
                <input ref={fichero} type="file" accept="application/json,.json" hidden onChange={(e) => { void importar(e.target.files?.[0]); e.target.value = ''; }} />
              </li>
            </ul>
          )}
          {lista && !lista.length && (
            <p className="inicio-vacio">Aún no estás en ninguna campaña. Crea la tuya o escribe abajo el código que te haya pasado tu DM.</p>
          )}

          <div className="inicio-pie">
            <form className="inicio-codigo" onSubmit={(e) => { e.preventDefault(); void unirse(); }}>
              <span className="k">¿Tienes un código?</span>
              <input value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} placeholder="ABC123" maxLength={12} aria-label="Código de la campaña" />
              <button type="submit" className="btn sec" disabled={!codigo.trim() || !!abriendo}>Entrar</button>
            </form>
            {(error || sync.error) && (
              <div className="ed-error inicio-error" role="alert">
                {error ?? sync.error}
                {error && <button type="button" className="btn sec" onClick={() => void cargar()}>Reintentar</button>}
              </div>
            )}
            {!sync.disponible && <span className="inicio-nota">Sin Supabase configurado: las campañas se guardan solo en este navegador.</span>}
          </div>
        </div>

        <aside id="camp-previa" className="camp-previa" aria-live="polite">
          {actual ? (
            <Previa key={actual.id} c={actual} abriendo={abriendo === actual.id} onEntrar={() => void entrar(actual)} onBorrar={() => setBorrando(actual)} onOlvidar={() => olvidar(actual)} />
          ) : (
            <div className="camp-previa-vacia"><Emblema grande /><p>Pasa el ratón por una campaña para ver de qué va.</p></div>
          )}
        </aside>
      </div>

      {creando && <DialogoNuevaCampana onCerrar={() => setCreando(false)} />}
      {borrando && (
        <DialogoBorrar
          c={borrando}
          onCerrar={() => setBorrando(null)}
          onBorrada={() => { setBorrando(null); setVista(null); void cargar(); }}
        />
      )}
    </section>
  );
}

type Mini = ResumenCampana['personajes'][number];

function Mini({ p, grande }: { p: Mini; grande?: boolean }) {
  return (
    <span className={`camp-mini ${grande ? 'grande' : ''}`} style={{ '--c': p.color } as CSSProperties} title={p.nombre}>
      <Imagen src={p.imagenUrl} alt="" siFalla={iniciales(p.nombre)} />
    </span>
  );
}

/** El código de una campaña compartida, con un botón para copiarlo y pasárselo a la mesa. */
function CodigoCampana({ codigo }: { codigo: string }) {
  const [copiado, setCopiado] = useState<boolean | null>(null);
  useEffect(() => {
    if (copiado === null) return;
    const t = setTimeout(() => setCopiado(null), 1800);
    return () => clearTimeout(t);
  }, [copiado]);
  const copiar = () => { void navigator.clipboard?.writeText(codigo).then(() => setCopiado(true)).catch(() => setCopiado(false)); };
  return (
    <span className="camp-codigo">
      Código <b>{codigo}</b>
      <button type="button" className="enlace" onClick={copiar} aria-live="polite">{copiado === true ? 'Copiado' : copiado === false ? 'No se pudo copiar' : 'Copiar'}</button>
    </span>
  );
}

function Previa({ c, abriendo, onEntrar, onBorrar, onOlvidar }: { c: ResumenCampana; abriendo: boolean; onEntrar: () => void; onBorrar: () => void; onOlvidar: () => void }) {
  const p = c.party;
  const dias = diasParaSesion(p.proximaSesion);
  // Lo que vale toda la bolsa común, no solo sus piezas de oro (10 de platino y 1 de oro decían «1»)
  const oro = p.tesoro ? totalEnPo({ ppt: 0, po: 0, pe: 0, pp: 0, pc: 0, ...p.tesoro }) : 0;
  const edicion = edicionDeResumen(c);
  const herr = herramientasDe(c);
  return (
    <div className="camp-previa-in">
      <Esquinas />
      <div className="camp-previa-portada">
        <Portada party={p} semilla={c.id} />
        <div className="camp-previa-titulo">
          {p.ambientacion && <span className="camp-ambiente">{p.ambientacion}</span>}
          <h2>{p.nombre}</h2>
        </div>
      </div>
      <div className="camp-chips">
        <span className="camp-chip" title={nombreEdicion(edicion)}><Icono d={UI.biblioteca} size={14} />D&amp;D {edicion}</span>
        {p.dirige && <span className="camp-chip"><Icono d={UI.corona} size={14} />Dirige {p.dirige}</span>}
        {c.personajes.length > 0 && <span className="camp-chip"><Icono d={UI.estrella} size={14} />Nivel {nivelMedio(c)}</span>}
        {oro > 0 && <span className="camp-chip"><Moneda k="po" tam={16} />{fmtNum(oro)} en la bolsa común</span>}
      </div>
      <div className="camp-herr">
        <span className="k">Herramientas <b>{cuantasActivas(herr)}/{cuantasDisponibles}</b></span>
        <IconosHerramientas sel={herr} />
      </div>
      <p className={`camp-premisa ${p.premisa ? '' : 'vacia'}`}>{p.premisa || 'Esta campaña aún no tiene premisa. El DM puede escribirla en Ajustes › Datos de la campaña.'}</p>

      <div className="camp-pjs">
        <span className="k">La compañía</span>
        {c.personajes.length ? (
          <ul>
            {c.personajes.map((pj) => (
              <li key={pj.id}>
                <Mini p={pj} grande />
                <span className="camp-pj-txt">
                  <b title={pj.nombre}>{pj.nombre}</b>
                  <small>{pj.raza} · {pj.clases.map((x) => `${x.clase} ${x.nivel}`).join(' / ')}</small>
                </span>
                <span className="camp-pj-nivel" title="Nivel">{nivelTotal(pj as Personaje)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="camp-pjs-vacio">Todavía no hay personajes: se crean dentro de la campaña.</p>}
      </div>

      <div className="camp-previa-pie">
        <span className="camp-fechas">
          {dias !== null && <span className={`camp-sesion ${dias <= 1 ? 'pronto' : ''}`}>{dias === 0 ? 'Sesión hoy' : dias === 1 ? 'Sesión mañana' : `Próxima sesión en ${dias} días`}</span>}
          <span>Última vez {haceCuanto(c.actualizado)}{c.local ? ' · solo en este navegador' : ''}</span>
          {!c.local && <CodigoCampana codigo={c.id} />}
        </span>
        {esDmEn(c.id) ? (
          <button type="button" className="ibtn camp-borrar" aria-label={`Borrar ${p.nombre}`} title="Borrar campaña" onClick={onBorrar}><Icono d={UI.papelera} /></button>
        ) : !c.local && (
          <button type="button" className="btn sec camp-olvidar" title="Deja de salir en este navegador; puedes volver con el código" onClick={onOlvidar}>Quitar de mi lista</button>
        )}
        <button type="button" className="btn pri camp-entrar" onClick={onEntrar} disabled={abriendo}>{abriendo ? 'Entrando…' : 'Entrar'}</button>
      </div>
    </div>
  );
}

// ── Crear y borrar ─────────────────────────────────────────────────

/** Tres pasos: de qué va la campaña y con qué reglas; qué herramientas usa; y las reglas de la mesa (M-1f). */
function DialogoNuevaCampana({ onCerrar }: { onCerrar: () => void }) {
  const { sync } = useCofre();
  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [reglasMesa, setReglasMesa] = useState<ReglasMesa>({});
  const [datos, setDatos] = useState<DatosCampana>({ nombre: '' });
  const [edicion, setEdicion] = useState<Edicion>(EDICION_DEFECTO);
  const [herramientas, setHerramientas] = useState<SeleccionHerramientas>(HERRAMIENTAS_DEFECTO);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const cerrar = useCerrarSinPerder([datos, edicion, herramientas, reglasMesa], onCerrar);
  useEscape(ocupado ? () => {} : cerrar);
  const conNombre = !!datos.nombre.trim();
  const crear = async () => {
    setOcupado(true);
    const m = await sync.crearCampana({ ...datos, imagenUrl: undefined }, edicion, datos.imagenUrl, herramientas, reglasMesa);
    setOcupado(false);
    if (m) setError(m);
  };
  return (
    <>
      <div className="velo" onClick={ocupado ? undefined : cerrar} />
      <form
        role="dialog" aria-modal="true" aria-labelledby="nc-t" className={`panel dialogo camp-dialogo ${paso === 2 ? 'herr-dialogo' : ''} ${paso === 3 ? 'herr-dialogo rm-dialogo' : ''}`}
        onSubmit={(e) => { e.preventDefault(); if (paso === 1) setPaso(2); else if (paso === 2) setPaso(3); else void crear(); }}
      >
        <Esquinas />
        <header>
          <h2 id="nc-t">{paso === 1 ? 'Nueva campaña' : paso === 2 ? `Herramientas de ${datos.nombre.trim()}` : 'Reglas de la mesa'}</h2>
          <PasosCampana paso={paso} onPaso={setPaso} puedeSeguir={conNombre} />
        </header>
        {paso === 1 ? <>
          <CamposCampana datos={datos} onCambio={(d) => { setDatos(d); setError(null); }} />
          <SelectorEdicion valor={edicion} onCambio={setEdicion} etiqueta="Reglas" />
          <p className="camp-ayuda">{sync.disponible
            ? 'Entrarás como DM y la campaña tendrá un código. Pásaselo a tu mesa (o el enlace): solo quien lo tenga podrá entrar.'
            : 'Entrarás como DM. Sin Supabase, la campaña se queda en este navegador.'}</p>
        </> : paso === 2 ? (
          <SelectorHerramientas valor={herramientas} onCambio={setHerramientas} />
        ) : <>
          <p className="camp-ayuda">Lo que depende del gusto del Máster. Si no tocas nada, se juega con lo de por defecto; se cambia cuando quieras en Ajustes › Reglas de la partida.</p>
          <ElegirReglasMesa valor={reglasMesa} onCambio={setReglasMesa} conTablero={herramientas.tablero !== false} conPeso={herramientas.peso !== false} />
        </>}
        {error && <span className="ed-error" role="alert">{error}</span>}
        <div className="acciones">
          {paso === 2 && <button type="button" className="btn sec acciones-izq" onClick={() => setPaso(1)} disabled={ocupado}>‹ Volver a los datos</button>}
          {paso === 3 && <button type="button" className="btn sec acciones-izq" onClick={() => setPaso(2)} disabled={ocupado}>‹ Volver a las herramientas</button>}
          <button type="button" className="btn sec" onClick={onCerrar} disabled={ocupado}>Cancelar</button>
          {paso === 1
            ? <button type="submit" className="btn pri" disabled={!conNombre}>Elegir herramientas ›</button>
            : paso === 2
              ? <button type="submit" className="btn pri" disabled={!conNombre}>Reglas de la mesa ›</button>
              : <button type="submit" className="btn pri" disabled={ocupado || !conNombre}>{ocupado ? 'Creando…' : 'Crear campaña'}</button>}
        </div>
      </form>
    </>
  );
}

function PasosCampana({ paso, onPaso, puedeSeguir }: { paso: 1 | 2 | 3; onPaso: (p: 1 | 2 | 3) => void; puedeSeguir: boolean }) {
  return (
    <nav className="camp-pasos" aria-label="Pasos">
      <button type="button" className={`camp-paso ${paso === 1 ? 'on' : ''}`} aria-current={paso === 1 ? 'step' : undefined} onClick={() => onPaso(1)}><i>1</i>La campaña</button>
      <span className="camp-paso-sep" aria-hidden="true" />
      <button type="button" className={`camp-paso ${paso === 2 ? 'on' : ''}`} aria-current={paso === 2 ? 'step' : undefined} disabled={!puedeSeguir} onClick={() => onPaso(2)}><i>2</i>Herramientas</button>
      <span className="camp-paso-sep" aria-hidden="true" />
      <button type="button" className={`camp-paso ${paso === 3 ? 'on' : ''}`} aria-current={paso === 3 ? 'step' : undefined} disabled={!puedeSeguir} onClick={() => onPaso(3)}><i>3</i>Reglas de la mesa</button>
    </nav>
  );
}

function DialogoBorrar({ c, onCerrar, onBorrada }: { c: ResumenCampana; onCerrar: () => void; onBorrada: () => void }) {
  const { sync } = useCofre();
  const [texto, setTexto] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEscape(ocupado ? () => {} : onCerrar);
  const coincide = texto.trim().toLowerCase() === c.party.nombre.trim().toLowerCase();
  const borrar = async () => {
    setOcupado(true);
    const m = await sync.borrar({ id: c.id, local: c.local });
    setOcupado(false);
    if (m) setError(m);
    else onBorrada();
  };
  return (
    <>
      <div className="velo" onClick={ocupado ? undefined : onCerrar} />
      <form role="alertdialog" aria-modal="true" aria-labelledby="bc-t" className="panel dialogo camp-borrar-dialogo" onSubmit={(e) => { e.preventDefault(); if (coincide) void borrar(); }}>
        <Esquinas />
        <header><h2 id="bc-t">Borrar «{c.party.nombre}»</h2></header>
        <p>
          Se borrarán para siempre {c.personajes.length === 1 ? 'su personaje' : `sus ${c.personajes.length} personajes`}, todos los objetos, las monedas, el registro y las imágenes.
          {c.local ? '' : ' Desaparecerá también para el resto de la mesa.'} No se puede deshacer.
        </p>
        <label className="camp-campo">
          <span className="k">Escribe el nombre de la campaña para confirmarlo</span>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={c.party.nombre} autoFocus />
        </label>
        {error && <span className="ed-error" role="alert">{error}</span>}
        <div className="acciones">
          <button type="button" className="btn sec" onClick={onCerrar} disabled={ocupado}>Cancelar</button>
          <button type="submit" className="btn peligro" disabled={!coincide || ocupado}>{ocupado ? 'Borrando…' : 'Borrar para siempre'}</button>
        </div>
      </form>
    </>
  );
}

