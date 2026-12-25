// Creador de personajes guiado. Ocupa casi todo el lienzo: arriba la barra de progreso (qué etapas están decididas de
// verdad, cuál es la actual y cuáles no aplican), a la izquierda el retrato del personaje —siempre visible— con un
// resumen vivo de su hoja, y en el centro la etapa: Origen, Clase, Características, Conjuros, Equipo y Resumen.
// Antes de empezar se elige la edición de las reglas (2014 o 2024), que queda guardada en el personaje. Todo sale del
// compendio de esa edición (domain/creador.ts y progresion.ts). El borrador vive en la sesión del navegador.

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { CARACTERISTICAS } from '../../domain/catalogo';
import { borradorVacio, catalogoDeBorrador, conEdicion, cuantosPendientes, etapas, nivelTotalBorrador, PASOS, progreso, vistaPrevia, type Borrador, type Paso } from '../../domain/creador';
import { EDICIONES, edicionDe, nombreEdicion, type Edicion } from '../../domain/ediciones';
import { hoja } from '../../domain/hoja';
import { conSigno, nivelTotal } from '../../domain/reglas';
import type { Estado } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import type { ClaseCasera, SubclaseCasera } from '../../domain/tiposCasero';
import { ConHomebrew } from '../homebrew/ConHomebrew';
import { useEscape } from '../Dialogos';
import { UI } from '../iconos';
import { CANDADO, Esquinas, Icono } from '../piezas';
import { EdicionDelTexto } from '../TablasRasgo';
import { PasoCaracteristicas } from './PasoCaracteristicas';
import { PasoClase } from './PasoClase';
import { PasoConjuros } from './PasoConjuros';
import { PasoEquipo } from './PasoEquipo';
import { PasoOrigen } from './PasoOrigen';
import { PasoResumen } from './PasoResumen';
import type { PropsPaso } from './piezasCreador';
import { RetratoPj } from './RetratoPj';
import { crearPersonajeGuiado as crearGuiado } from '../../domain/creador';
import { subirNivel as subirNivelMotor } from '../../domain/progresion';
import { bajarNivel, rehacerNivel } from '../../domain/rehacerNivel';
import { registrarMotorCreador } from '../../store/motorCreador';
import { preguntar, useCerrarSinPerder } from '../preguntar';
import { EsperaCompendio, useCompendio } from '../useCompendio';

// El store usa el motor del creador desde aquí, para que no vaya en el paquete principal (store/motorCreador.ts)
registrarMotorCreador({ crearPersonajeGuiado: crearGuiado, subirNivel: subirNivelMotor, bajarNivel, rehacerNivel });

// El borrador a medias, uno por campaña: si no, las tiradas y el oro de una campaña aparecían al crear en otra
const guardado = (campana: string) => `cofre:creador:${campana}`;

function leer(e: Estado, campana: string): Borrador {
  try {
    const b = JSON.parse(sessionStorage.getItem(guardado(campana)) ?? 'null') as Borrador | null;
    if (b && b.base && Array.isArray(b.niveles) && Array.isArray(b.tiradas) && Array.isArray(b.equipo) && typeof b.nivel === 'number') return b;
  } catch { /* sin almacenamiento: se empieza de cero */ }
  return borradorVacio(e);
}

function guardar(campana: string, b: Borrador | null) {
  try { if (b) sessionStorage.setItem(guardado(campana), JSON.stringify(b)); else sessionStorage.removeItem(guardado(campana)); } catch { /* nada */ }
}

const TEXTO_EDICION: Record<Edicion, { titulo: string; libro: string; puntos: string[] }> = {
  '2014': {
    titulo: 'D&D 5e (2014)', libro: 'Manual del Jugador de 2014',
    puntos: ['Razas con subrazas y sus propios bonos de característica', 'El trasfondo da competencias, idiomas y un rasgo', 'La subclase se elige entre los niveles 1 y 3, según la clase'],
  },
  '2024': {
    titulo: 'D&D 5e (2024)', libro: 'Manual del Jugador revisado de 2024',
    puntos: ['Especies y linajes; la mejora de características la da el trasfondo', 'El trasfondo concede además una dote de origen', 'Maestría con armas y subclase siempre a nivel 3'],
  },
};

/** Segunda decisión: reglas estándar o la personalización del origen de Tasha. Cambia de qué se reparten los aumentos según la edición. */
function PantallaTasha({ edicion, onElegir, onAtras }: { edicion: Edicion; onElegir: (tasha: boolean) => void; onAtras: () => void }) {
  const es2024 = edicion === '2024';
  const opciones = [
    es2024
      ? { tasha: false, titulo: 'Reglas estándar', texto: 'El trasfondo da +2 y +1, o +1 en tres, entre las tres características que lista.', puntos: ['Soldado: FUE, DES o CON', 'Las eliges al repartir las características'] }
      : { tasha: false, titulo: 'Reglas estándar', texto: 'Cada raza da los bonos de característica que trae el Manual del Jugador, fijos.', puntos: ['Elfo: +2 DES', 'Enano: +2 CON', 'Humano: +1 a todas'] },
    es2024
      ? { tasha: true, titulo: 'Reglas opcionales de Tasha', texto: 'Personalización del origen: los aumentos del trasfondo pueden ir a cualquiera de las seis características.', puntos: ['+2 y +1, o +1 en tres distintas', 'Las seis características a tu elección', 'Se cambia en la etapa de Origen'] }
      : { tasha: true, titulo: 'Reglas opcionales de Tasha', texto: 'Personalización del origen: tú decides dónde van los bonos de tu raza. Un +2 y un +1 en dos características distintas, o un +1 en tres distintas.', puntos: ['Sirve para cualquier raza, también las de Monstruos del Multiverso', 'Las seis características a tu elección', 'Se cambia en la etapa de Origen'] },
  ];
  return (
    <div className="cw-edicion">
      <h3>¿Quieres utilizar las reglas opcionales de personalización de origen de Tasha?</h3>
      <p>Es una decisión distinta de la edición: queda guardada en el personaje. {es2024 ? 'En 2024 los aumentos los da el trasfondo.' : 'En 2014 los aumentos los da la raza.'}</p>
      <div className="cw-edicion-cartas">
        {opciones.map((o) => (
          <button key={o.titulo} type="button" className={`cw-edicion-carta ${o.tasha ? 'tasha' : ''}`} onClick={() => onElegir(o.tasha)}>
            <b>{o.titulo}</b>
            <small>{o.texto}</small>
            <ul>{o.puntos.map((t) => <li key={t}>{t}</li>)}</ul>
          </button>
        ))}
      </div>
      <button type="button" className="enlace" onClick={onAtras}>Volver a elegir la edición</button>
    </div>
  );
}

/** Tres rombos unidos, como los de la barra de pasos del creador: el icono de «Paso a paso». */
const ROMBOS = 'M80 0l64 64-64 64-64-64zM256 0l64 64-64 64-64-64zM432 0l64 64-64 64-64-64zM140 54h56v20h-56zM316 54h56v20h-56z';
/** En su propia proporción (4 × 1): así, con la misma altura que el lápiz, se ve tan grande como él. */
const IconoRombos = () => <svg viewBox="0 0 512 128" width={112} height={28} aria-hidden="true" style={{ fill: 'currentColor' }}><path d={ROMBOS} /></svg>;

/** La primera decisión al crear un personaje de la party: el creador paso a paso o rellenar la ficha a mano. */
function PantallaModo({ onPasos, onAMano }: { onPasos: () => void; onAMano: () => void }) {
  const opciones = [
    { id: 'pasos', icono: <IconoRombos />, titulo: 'Paso a paso', texto: 'El creador te guía y calcula la hoja por ti.', puntos: ['Origen, clase, características, conjuros y equipo', 'Rasgos, PV y competencias se ponen solos', 'Con las reglas de la edición que elijas'], onClick: onPasos },
    { id: 'mano', icono: <Icono d={UI.lapiz} size={56} />, titulo: 'A mano', texto: 'Rellenas tú la ficha entera, campo a campo.', puntos: ['Para un personaje que ya tienes hecho', 'Puedes cambiar cualquier dato', 'La hoja se calcula con lo que pongas'], onClick: onAMano },
  ];
  return (
    <div className="cw-edicion">
      <h3>¿Cómo quieres crear a tu personaje?</h3>
      <p>Puedes cambiar de modo más adelante con los botones de abajo.</p>
      <div className="cw-edicion-cartas">
        {opciones.map((o) => (
          <button key={o.id} type="button" className="cw-edicion-carta" onClick={o.onClick}>
            <span className="cw-edicion-anio" style={{ height: 64, display: 'flex', alignItems: 'center' }}>{o.icono}</span>
            <b>{o.titulo}</b>
            <small>{o.texto}</small>
            <ul>{o.puntos.map((t) => <li key={t}>{t}</li>)}</ul>
          </button>
        ))}
      </div>
    </div>
  );
}

function PantallaEdicion({ defecto, onElegir }: { defecto: Edicion; onElegir: (e: Edicion, tasha: boolean) => void }) {
  const [tashaPendiente, setTashaPendiente] = useState<Edicion | null>(null);
  if (tashaPendiente) return <PantallaTasha edicion={tashaPendiente} onElegir={(t) => onElegir(tashaPendiente, t)} onAtras={() => setTashaPendiente(null)} />;
  return (
    <div className="cw-edicion">
      <h3>¿Con qué reglas vas a crear a tu personaje?</h3>
      <p>La edición decide las clases, las razas, los trasfondos y la progresión. Queda guardada en el personaje. Los conjuros podrás elegirlos de otra edición más adelante.</p>
      <div className="cw-edicion-cartas">
        {EDICIONES.map((x) => (
          <button key={x.id} type="button" className="cw-edicion-carta" onClick={() => setTashaPendiente(x.id)}>
            <span className="cw-edicion-anio">{x.id}</span>
            <b>{TEXTO_EDICION[x.id].titulo}</b>
            <small>{TEXTO_EDICION[x.id].libro}</small>
            <ul>{TEXTO_EDICION[x.id].puntos.map((t) => <li key={t}>{t}</li>)}</ul>
            {x.id === defecto && <i className="cw-edicion-campana">La de tu campaña</i>}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Crear para otro sitio (un PNJ, una criatura del bestiario) en vez de para la party: no toca el borrador guardado. */
export interface DestinoCreador {
  titulo: string;
  /** El texto del botón final: «Guardar PNJ». */
  accion: string;
  inicial?: Borrador;
  guardar: (b: Borrador, cat: NonNullable<PropsPaso['cat']>) => Promise<void>;
}

/** `elegirModo`: empieza preguntando si paso a paso o a mano (al añadir un personaje; no al volver desde «Crear a mano»). */
export function Creador({ propio, destino, elegirModo, onCerrar, onAMano, onAviso }: { propio?: boolean; destino?: DestinoCreador; elegirModo?: boolean; onCerrar: (creado?: unknown) => void; onAMano?: () => void; onAviso: (t: string, error?: boolean) => void }) {
  const { estado, crearPersonajeGuiado, publicarImagen, sync } = useCofre();
  const campana = sync.activa?.id ?? '';
  const { lista } = useCompendio();
  const [b, setB] = useState<Borrador>(() => destino ? destino.inicial ?? borradorVacio(estado) : leer(estado, campana));
  const [paso, setPaso] = useState<Paso>('origen');
  const [eligiendo, setEligiendo] = useState(!!(elegirModo && onAMano && !destino));
  // Cada «Empezar de cero» vuelve a montar la elección de reglas: si estaba en la pregunta de Tasha, vuelve a la edición
  const [reinicios, setReinicios] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  // Con `destino` (un PNJ) no hay borrador guardado: cerrar lo perdería
  const cerrar = useCerrarSinPerder(destino ? b : null, onCerrar);
  useEscape(cerrar);
  useEffect(() => { if (!destino) guardar(campana, b); }, [b, destino, campana]);
  const cambiar = (c: Partial<Borrador>) => { setError(null); setB((x) => ({ ...x, ...c })); };

  const cat = useMemo(() => (lista && b.edicion ? catalogoDeBorrador(lista, b) : null), [lista, b]);
  const et = useMemo(() => (cat ? etapas(estado, b, cat) : null), [estado, b, cat]);
  const falta = useMemo(() => (et ? (Object.fromEntries(et.map((x) => [x.id, x.falta])) as Record<Paso, string[]>) : null), [et]);
  const i = PASOS.findIndex((p) => p.id === paso);
  const siguiente = et && et.slice(i + 1).find((x) => x.estado !== 'noAplica');
  const anterior = et && [...et.slice(0, i)].reverse().find((x) => x.estado !== 'noAplica');
  const pct = et ? Math.round(progreso(et) * 100) : 0;
  const faltan = falta ? cuantosPendientes(falta) : 0;
  // Adónde lleva «N decisiones pendientes»: a la siguiente etapa con algo sin decidir, y tras la última, a la primera
  const pendiente = falta && [...PASOS.slice(i + 1), ...PASOS.slice(0, i + 1)].find((p) => falta[p.id].length)?.id;

  const crear = async () => {
    if (!cat || creando) return;
    setCreando(true);
    try {
      if (destino) {
        await destino.guardar(b, cat);
        onCerrar(true);
        return;
      }
      // La imagen se sube una sola vez, ahora: si se hubiera cancelado antes, no habría quedado nada en el almacenamiento
      const imagenUrl = b.imagenUrl ? await publicarImagen(b.imagenUrl) : undefined;
      const tokenUrl = b.tokenUrl ? await publicarImagen(b.tokenUrl) : undefined;
      const r = crearPersonajeGuiado({ ...b, imagenUrl, tokenUrl }, cat, { propio });
      if (!r.ok) { setError(r.motivo); return; }
      guardar(campana, null);
      onAviso(`${b.nombre.trim()} se une a la party`);
      onCerrar(true);
    } catch (err) { setError(err && typeof err === 'object' && 'message' in err ? String(err.message) : 'No se pudo guardar la ficha.'); } finally { setCreando(false); }
  };

  const props: PropsPaso | null = cat && falta && lista ? { b, cat, cambiar, ir: setPaso, falta, lista } : null;

  // Su homebrew va en el borrador hasta que se cree. Una clase nueva pasa a ser la inicial; una que ya estaba, conserva lo decidido
  const guardarHomebrew = (c: ClaseCasera | SubclaseCasera, nueva: boolean) => {
    const meter = <T extends { id: string }>(l: T[] | undefined, x: T) => (l?.some((y) => y.id === x.id) ? l.map((y) => (y.id === x.id ? x : y)) : [...(l ?? []), x]);
    if ('dadoGolpe' in c) cambiar({ clasesCaseras: meter(b.clasesCaseras, c), ...(nueva ? { claseId: c.id, niveles: [] } : {}) });
    else cambiar({ subclasesCaseras: meter(b.subclasesCaseras, c) });
  };

  return (
    <ConHomebrew suyas={b} cat={cat} onGuardar={guardarHomebrew}>
      <div className="velo" onClick={cerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="cw-t" className="panel cw" style={{ '--rc': b.color } as CSSProperties}>
        <Esquinas />
        <header className="cw-cab">
          <h2 id="cw-t">{destino ? destino.titulo : 'Nuevo personaje'}</h2>
          {b.edicion && !eligiendo && (
            <button type="button" className="cw-edicion-chip" title="Cambiar la edición de las reglas" onClick={async () => { if (await preguntar({ titulo: '¿Cambiar la edición?', texto: 'Se vacían la clase, el origen, los conjuros y el equipo elegidos.', confirmar: 'Cambiar la edición' })) cambiar({ edicion: undefined }); }}>
              Reglas {nombreEdicion(b.edicion)}{b.tasha ? ' · Tasha' : ''}{b.edicionConjuros && b.edicionConjuros !== b.edicion ? ` · conjuros ${b.edicionConjuros}` : ''}
            </button>
          )}
          {et && !eligiendo && (
            <div className="cw-progreso-caja">
              <ol className="cw-progreso" aria-label="Progreso de la creación">
                {et.map((x, n) => (
                  <li key={x.id} className={`${x.estado} ${x.id === paso ? 'actual' : ''}`}>
                    <button type="button" aria-current={x.id === paso ? 'step' : undefined} title={x.estado === 'noAplica' ? 'No aplica a este personaje' : x.estado === 'bloqueada' ? 'Bloqueada: depende de elegir antes la clase o el trasfondo' : x.estado === 'completa' ? 'Completa' : x.falta[0] ?? 'Faltan decisiones en otras etapas'} onClick={() => setPaso(x.id)}>
                      <span className="cw-rombo">{x.estado === 'completa' ? '✓' : x.estado === 'noAplica' ? '–' : x.estado === 'bloqueada' ? <Icono d={CANDADO} size={13} /> : x.estado === 'atencion' ? '!' : n + 1}</span>
                      <span className="cw-prog-nombre">{x.nombre}</span>
                      {(x.estado === 'pendiente' || x.estado === 'atencion') && x.falta.length > 0 && <span className="cw-faltan">{x.falta.length}</span>}
                    </button>
                  </li>
                ))}
              </ol>
              <div className="cw-barra" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progreso"><span style={{ width: `${pct}%` }} /></div>
            </div>
          )}
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={cerrar}><Icono d={UI.cruz} /></button>
        </header>

        {eligiendo && onAMano ? (
          <div className="cw-cuerpo solo"><PantallaModo onPasos={() => setEligiendo(false)} onAMano={onAMano} /></div>
        ) : !b.edicion ? (
          <div className="cw-cuerpo solo"><PantallaEdicion key={reinicios} defecto={edicionDe(estado)} onElegir={(ed, tasha) => cambiar({ ...conEdicion(b, ed), tasha, bonosTasha: undefined })} /></div>
        ) : !props || !cat ? <EsperaCompendio /> : (
          <EdicionDelTexto.Provider value={b.edicion}><div className="cw-cuerpo">
            <Lateral b={b} cat={cat} cambiar={cambiar} onAviso={onAviso} />
            <main className="cw-paso" key={paso}>
              {paso === 'origen' && <PasoOrigen {...props} />}
              {paso === 'clase' && <PasoClase {...props} />}
              {paso === 'caracteristicas' && <PasoCaracteristicas {...props} mostrarDados={!destino} />}
              {paso === 'conjuros' && <PasoConjuros {...props} />}
              {paso === 'equipo' && <PasoEquipo {...props} mostrarDados={!destino} />}
              {paso === 'resumen' && <PasoResumen {...props} accion={destino?.accion} onCrear={crear} creando={creando} />}
            </main>
          </div></EdicionDelTexto.Provider>
        )}

        {!eligiendo && <footer className="cw-pie">
          {onAMano && <button type="button" className="btn sec" onClick={onAMano}>Crear a mano</button>}
          <button type="button" className="btn sec" onClick={async () => { if (await preguntar({ titulo: '¿Empezar de cero?', texto: 'Se borra todo lo que has elegido.', confirmar: 'Empezar de cero', cancelar: 'Seguir aquí' })) { setB(borradorVacio(estado)); setPaso('origen'); setReinicios((n) => n + 1); } }}>Empezar de cero</button>
          {error && <span className="ed-error" role="alert">{error}</span>}
          <span style={{ flex: 1 }} />
          {b.edicion && cat && (pendiente
            ? <button type="button" className="cw-pie-cuenta" title={falta?.[pendiente][0]} onClick={() => setPaso(pendiente)}>{faltan} {faltan === 1 ? 'decisión pendiente' : 'decisiones pendientes'}</button>
            : <span className="cw-pie-cuenta">Todo decidido</span>)}
          <button type="button" className="btn sec" disabled={!b.edicion || !anterior} onClick={() => anterior && setPaso(anterior.id)}>Anterior</button>
          {paso !== 'resumen'
            ? <button type="button" className="btn pri" disabled={!b.edicion || !siguiente} onClick={() => siguiente && setPaso(siguiente.id)}>Siguiente</button>
            : <button type="button" className="btn pri" disabled={!b.edicion || faltan > 0 || creando} title={(faltan && falta ? PASOS.map((p) => falta[p.id][0]).find(Boolean) : undefined) || undefined} onClick={() => void crear()}>{destino ? destino.accion : 'Crear personaje'}</button>}
        </footer>}
      </section>
    </ConHomebrew>
  );
}

/** El panel de la izquierda: el retrato siempre a la vista y un resumen vivo de la hoja. */
function Lateral({ b, cat, cambiar, onAviso }: { b: Borrador; cat: NonNullable<PropsPaso['cat']>; cambiar: (c: Partial<Borrador>) => void; onAviso: (t: string, e?: boolean) => void }) {
  const { estado } = useCofre();
  const p = useMemo(() => vistaPrevia(estado, b, cat), [estado, b, cat]);
  const h = useMemo(() => hoja({ ...estado, personajes: [...estado.personajes, p] }, p), [estado, p]);
  // Las clases, con el nivel que se ha pedido; los números de abajo solo llegan hasta el último nivel ya decidido
  const nombreClase = (id?: string) => cat.clases.find((c) => c.id === id)?.nombre;
  const clase = [{ claseId: b.claseId, nivel: b.nivel }, ...(b.extras ?? [])].flatMap((c) => nombreClase(c.claseId) ? [`${nombreClase(c.claseId)} ${c.nivel}`] : []).join(' / ');
  const hasta = nivelTotal(p), aMedias = !!clase && hasta < nivelTotalBorrador(b);
  return (
    <aside className="cw-lateral" aria-label="Tu personaje">
      <RetratoPj imagenUrl={b.imagenUrl} nombre={b.nombre} color={b.color} onCambiar={(imagenUrl) => cambiar({ imagenUrl })} onQuitar={() => cambiar({ imagenUrl: undefined })} onError={(t) => onAviso(t, true)} />
      <RetratoPj tipo="token" imagenUrl={b.tokenUrl} nombre={b.nombre} color={b.color} onCambiar={(tokenUrl) => cambiar({ tokenUrl })} onQuitar={() => cambiar({ tokenUrl: undefined })} onError={(t) => onAviso(t, true)} />
      <div className="cw-lateral-nombre">
        <b>{b.nombre || 'Sin nombre'}</b>
        <span>{[p.raza, clase, p.trasfondo].filter(Boolean).join(' · ') || 'Elige origen y clase…'}</span>
        {aMedias && <small>Números del nivel {hasta}: faltan decisiones de clase</small>}
      </div>
      <div className="cw-hoja-cars">
        {CARACTERISTICAS.map(([k, a]) => <span key={k}><small>{a}</small><b>{h.car[k].total}</b><i>{conSigno(h.mod[k])}</i></span>)}
      </div>
      <ul className="cw-hoja-datos">
        {([['CA', h.ca.total], ['PV', h.pvMax.total], ['Iniciativa', conSigno(h.iniciativa.total)], ['Velocidad', `${h.velocidad.caminar.total} pies`]] as [string, string | number][]).map(([k, v]) => <li key={k}><span>{k}</span><b>{v}</b></li>)}
      </ul>
    </aside>
  );
}
