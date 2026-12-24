// La música de la mesa (domain/musica.ts): el reproductor de YouTube que suena en cada navegador, el botón de la tira y su
// panel (el del Máster, con sus listas; el del jugador, con su volumen). El reproductor va montado en App, fuera de la
// Mesa, para que la música siga al pasar al cofre. El volumen y el silencio son de cada uno (localStorage).
// Los navegadores no dejan sonar una página que nadie ha tocado: hasta el primer clic, el botón avisa con «Activar música».

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent as KeyboardEventReact, type ReactNode } from 'react';
import { usa } from '../../domain/herramientas';
import { escenaDe } from '../../domain/escenas';
import { listaDe, loQueSuena, musicaAutomatica, musicaDe, type MomentoMesa, NOMBRE_LISTA_MAX, segundoActual, videoDeEnlace, type CambioMusica, type ListaMusica } from '../../domain/musica';
import { useCofre } from '../../store/cofre';
import { UI } from '../iconos';
import { Icono } from '../piezas';
import '../../styles/musica.css';

// ── Lo que sabe este navegador del reproductor ──────────────────────────────────────────────────────────────────────

interface EstadoReproductor {
  /** Ha habido un clic: ya puede sonar. */
  activado: boolean;
  volumen: number;
  silencio: boolean;
  /** Lo que dura la canción que suena, en segundos (0 si aún no se sabe). */
  duracion: number;
  error: string | null;
}

const CLAVE_VOLUMEN = 'cofre:musica:volumen';

function leerVolumen(): { volumen: number; silencio: boolean } {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE_VOLUMEN) ?? 'null') as { volumen?: number; silencio?: boolean } | null;
    const v = typeof x?.volumen === 'number' && x.volumen >= 0 && x.volumen <= 100 ? Math.round(x.volumen) : 60;
    return { volumen: v, silencio: !!x?.silencio };
  } catch {
    return { volumen: 60, silencio: false };
  }
}

const yaTocada = () => typeof navigator !== 'undefined' && !!(navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive;

let rep: EstadoReproductor = { activado: false, duracion: 0, error: null, ...leerVolumen() };
const oyentes = new Set<() => void>();
function fijar(cambio: Partial<EstadoReproductor>) {
  rep = { ...rep, ...cambio };
  if ('volumen' in cambio || 'silencio' in cambio) {
    try { localStorage.setItem(CLAVE_VOLUMEN, JSON.stringify({ volumen: rep.volumen, silencio: rep.silencio })); } catch { /* se pierde al recargar */ }
  }
  oyentes.forEach((f) => f());
}
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
const useReproductor = () => useSyncExternalStore(suscribir, () => rep);

/** Llamar desde un clic: a partir de aquí el navegador deja sonar la música. */
const activar = () => { if (!rep.activado) fijar({ activado: true }); };

// ── La API de YouTube (se carga la primera vez que hace falta) ────────────────────────────────────────────────────

interface ReproductorYT {
  loadVideoById(o: { videoId: string; startSeconds?: number }): void;
  cueVideoById(o: { videoId: string; startSeconds?: number }): void;
  playVideo(): void;
  pauseVideo(): void;
  stopVideo(): void;
  seekTo(s: number, permitir: boolean): void;
  setVolume(v: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  destroy(): void;
}
interface ApiYT {
  Player: new (el: HTMLElement, o: {
    host?: string; width?: number; height?: number; playerVars?: Record<string, string | number>;
    events?: { onReady?: () => void; onStateChange?: (e: { data: number }) => void; onError?: (e: { data: number }) => void };
  }) => ReproductorYT;
}
declare global {
  interface Window { YT?: ApiYT; onYouTubeIframeAPIReady?: () => void }
}

let cargaApi: Promise<ApiYT> | null = null;
function cargarApi(): Promise<ApiYT> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  cargaApi ??= new Promise<ApiYT>((ok, mal) => {
    const previo = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { previo?.(); if (window.YT) ok(window.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.async = true;
    s.onerror = () => { cargaApi = null; s.remove(); mal(new Error('No se ha podido cargar YouTube')); };
    document.head.appendChild(s);
  });
  return cargaApi;
}

const ACABADO = 0, SONANDO = 1, CARGANDO = 3;
const ERRORES: Record<number, string> = {
  100: 'Ese vídeo ya no existe o es privado',
  101: 'Ese vídeo no deja ponerse fuera de YouTube: busca otra versión',
  150: 'Ese vídeo no deja ponerse fuera de YouTube: busca otra versión',
};

/**
 * El reproductor de este navegador. Escondido: lo que se ve es el botón de la tira. Pone la canción que dice la campaña
 * por el segundo que toca y se corrige solo si se desvía; cuando una acaba, el navegador del Máster pide la siguiente.
 */
export function ReproductorMusica() {
  const { estado, rol, hacerMesa } = useCofre();
  const r = useReproductor();
  const ahora = usa(estado, 'musica') ? loQueSuena(estado.party.musica) : null;
  const caja = useRef<HTMLDivElement>(null);
  const yt = useRef<ReproductorYT | null>(null);
  const listo = useRef(false);
  const puesta = useRef<string | null>(null);
  const ultimo = useRef({ ahora, esDm: rol?.tipo === 'dm', hacerMesa });
  ultimo.current = { ahora, esDm: rol?.tipo === 'dm', hacerMesa };

  // Música automática (combate y escena): la cambia el navegador del Máster cuando cambia la mesa
  const momento: MomentoMesa = { combate: !!estado.encuentro?.activo, escenaId: escenaDe(estado)?.id };
  const antesMesa = useRef<MomentoMesa | null>(null);
  useEffect(() => {
    const previo = antesMesa.current;
    antesMesa.current = momento;
    if (!previo || rol?.tipo !== 'dm' || !usa(estado, 'musica')) return;
    const c = musicaAutomatica(estado.party.musica, previo, momento);
    if (c) hacerMesa({ tipo: 'musica', cambio: c });
  }, [momento.combate, momento.escenaId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Si ya se ha tocado la página, puede sonar sin pedir otro clic
  useEffect(() => { if (ahora && !rep.activado && yaTocada()) activar(); }, [ahora]);

  const sincronizar = useRef(() => {});
  sincronizar.current = () => {
    const p = yt.current;
    if (!p || !listo.current) return;
    p.setVolume(rep.silencio ? 0 : rep.volumen);
    const a = ultimo.current.ahora;
    if (!a) {
      if (puesta.current) { p.stopVideo(); puesta.current = null; fijar({ duracion: 0, error: null }); }
      return;
    }
    const seg = segundoActual(a.sonando, Date.now());
    const pausa = a.sonando.pausa != null;
    const clave = `${a.cancion.id}:${a.cancion.video}`;
    if (puesta.current !== clave) {
      puesta.current = clave;
      fijar({ duracion: 0, error: null });
      if (pausa) p.cueVideoById({ videoId: a.cancion.video, startSeconds: seg });
      else p.loadVideoById({ videoId: a.cancion.video, startSeconds: seg });
      return;
    }
    const dur = p.getDuration() || 0;
    if (dur && dur !== rep.duracion) fijar({ duracion: dur });
    const estadoYt = p.getPlayerState();
    const va = p.getCurrentTime() || 0;
    if (pausa) {
      if (estadoYt === SONANDO || estadoYt === CARGANDO) p.pauseVideo();
      if (Math.abs(va - seg) > 1.5) p.seekTo(seg, true);
      return;
    }
    if (dur && seg >= dur) return; // ya ha acabado: espera a la siguiente
    if (Math.abs(va - seg) > 3) p.seekTo(seg, true);
    if (estadoYt !== SONANDO && estadoYt !== CARGANDO) p.playVideo();
  };

  // El reproductor se crea la primera vez que hay que sonar
  useEffect(() => {
    if (!r.activado || !ahora || yt.current) return;
    let vivo = true;
    cargarApi().then((api) => {
      if (!vivo || !caja.current || yt.current) return;
      const el = document.createElement('div');
      caja.current.appendChild(el);
      yt.current = new api.Player(el, {
        host: 'https://www.youtube-nocookie.com', width: 200, height: 113,
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, playsinline: 1, rel: 0, origin: location.origin },
        events: {
          onReady: () => { listo.current = true; sincronizar.current(); },
          onStateChange: (e) => {
            if (e.data === SONANDO) { if (rep.error) fijar({ error: null }); sincronizar.current(); }
            if (e.data === ACABADO) {
              const { ahora: a, esDm, hacerMesa: hacer } = ultimo.current;
              if (esDm && a && a.sonando.pausa == null) hacer({ tipo: 'musica', cambio: { op: 'siguiente', trasDe: a.cancion.id } });
            }
          },
          onError: (e) => fijar({ error: ERRORES[e.data] ?? 'YouTube no puede poner ese vídeo' }),
        },
      });
    }).catch((err: Error) => fijar({ error: err.message }));
    return () => { vivo = false; };
  }, [r.activado, !!ahora]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cada cambio de la campaña o del volumen, al momento; y cada pocos segundos, por si se ha desviado
  const s = ahora?.sonando;
  useEffect(() => { sincronizar.current(); }, [ahora?.cancion.id, ahora?.cancion.video, s?.inicio, s?.pausa, r.volumen, r.silencio, r.activado]);
  useEffect(() => {
    if (!r.activado) return;
    const t = window.setInterval(() => sincronizar.current(), 4000);
    return () => window.clearInterval(t);
  }, [r.activado]);
  useEffect(() => () => { yt.current?.destroy(); yt.current = null; listo.current = false; }, []);

  return <div ref={caja} className="mus-yt" aria-hidden="true" />;
}

// ── El botón de la tira y sus paneles ───────────────────────────────────────────────────────────────────────────────

const mmss = (s: number) => { const t = Math.max(0, Math.floor(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

/** Por qué segundo va lo que suena, al segundo (para la barra del Máster). */
function useSegundo(activo: boolean): number {
  const [, tic] = useState(0);
  useEffect(() => {
    if (!activo) return;
    const t = window.setInterval(() => tic((x) => x + 1), 1000);
    return () => window.clearInterval(t);
  }, [activo]);
  return Date.now();
}

/** El botón de la música en la tira de la Mesa: el Máster abre sus listas; el jugador, su volumen. */
export function BotonMusica({ esDm }: { esDm: boolean }) {
  const { estado } = useCofre();
  const r = useReproductor();
  const [abierto, setAbierto] = useState(false);
  const ancla = useRef<HTMLSpanElement>(null);
  const ahora = loQueSuena(estado.party.musica);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => { if (!ancla.current?.contains(e.target as Node)) setAbierto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); setAbierto(false); } };
    window.addEventListener('pointerdown', fuera);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', esc); };
  }, [abierto]);
  if (!usa(estado, 'musica')) return null;
  // Un jugador sin nada sonando no necesita el botón
  if (!esDm && !ahora) return null;
  const pideClic = !!ahora && !ahora.sonando.pausa && !r.activado;
  const suena = !!ahora && ahora.sonando.pausa == null && r.activado;
  const tip = pideClic ? 'El Máster ha puesto música: pulsa para oírla' : ahora ? `Música: ${ahora.cancion.titulo}` : 'Música de la mesa';
  return (
    <span ref={ancla} className="mesa-ic-item con-menu mus-item" data-tip={abierto ? undefined : tip}>
      <button type="button" className={`mesa-boton ${abierto || suena ? 'on' : ''} ${pideClic ? 'mus-pide' : ''}`} aria-label="Música de la mesa" aria-haspopup="dialog" aria-expanded={abierto}
        onClick={() => { activar(); setAbierto((v) => !v); }}>
        <Icono d={UI.musica} size={21} />
      </button>
      {pideClic && !abierto && (
        <button type="button" className="mus-burbuja" onClick={() => activar()}>Activar música</button>
      )}
      {abierto && <Desplegable>{esDm ? <PanelMaster /> : <ControlJugador />}</Desplegable>}
    </span>
  );
}

/** El panel, a la derecha del botón; si no cabe por abajo, sube lo justo (el lienzo va escalado: se mide en pantalla y se pasa a sus px). */
function Desplegable({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [subir, setSubir] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => {
      const r = el.getBoundingClientRect();
      const escala = el.offsetHeight ? r.height / el.offsetHeight : 1;
      const sobra = r.bottom + subirPx(el) * escala - (window.innerHeight - 8);
      setSubir(Math.max(0, Math.ceil(sobra / escala)));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <div ref={ref} className="mus-pop" role="dialog" aria-label="Música de la mesa" style={subir ? { transform: `translateY(-${subir}px)` } : undefined}>{children}</div>;
}
/** Lo que ya está subido (para medir desde su sitio de siempre). */
const subirPx = (el: HTMLElement) => -(new DOMMatrixReadOnly(getComputedStyle(el).transform === 'none' ? undefined : getComputedStyle(el).transform).m42 || 0);

/** El volumen de cada uno. */
function MiVolumen() {
  const r = useReproductor();
  return (
    <div className="mus-vol">
      <button type="button" className="mus-ic" aria-label={r.silencio ? 'Quitar el silencio' : 'Silenciar'} aria-pressed={r.silencio} onClick={() => fijar({ silencio: !r.silencio })}>
        {r.silencio ? <IcoSilencio /> : <IcoAltavoz />}
      </button>
      <span className="mus-eti">Mi volumen</span>
      <input type="range" min={0} max={100} step={1} value={r.silencio ? 0 : r.volumen} aria-label="Mi volumen"
        onChange={(e) => fijar({ volumen: Number(e.target.value), silencio: false })} />
      <span className="mus-num">{r.silencio ? 0 : r.volumen}</span>
    </div>
  );
}

function ControlJugador() {
  const { estado } = useCofre();
  const r = useReproductor();
  const ahora = loQueSuena(estado.party.musica);
  return (
    <>
      <span className="mesa-eyebrow">Música de la mesa</span>
      <div className="mus-ahora">
        <span className="mus-eti">{ahora ? (ahora.sonando.pausa != null ? 'En pausa' : 'Sonando ahora') : 'No suena nada'}</span>
        {ahora && <b>{ahora.cancion.titulo}</b>}
        {r.error && <span className="mus-error">{r.error}</span>}
      </div>
      <MiVolumen />
    </>
  );
}

function PanelMaster() {
  const { estado, hacerMesa } = useCofre();
  const r = useReproductor();
  const musica = musicaDe(estado.party.musica);
  const ahora = loQueSuena(musica);
  const [listaId, setListaId] = useState<string | undefined>(() => ahora?.lista.id ?? musica.listas[0]?.id);
  const lista = listaDe(musica, listaId) ?? musica.listas[0];
  const [aviso, setAviso] = useState<string | null>(null);
  const cambiar = (cambio: CambioMusica): boolean => {
    const m = hacerMesa({ tipo: 'musica', cambio });
    setAviso(m);
    return !m;
  };
  const ahoraMs = useSegundo(!!ahora && ahora.sonando.pausa == null);
  const seg = ahora ? segundoActual(ahora.sonando, ahoraMs) : 0;
  const dur = r.duracion;
  const enPausa = ahora?.sonando.pausa != null;

  return (
    <>
      <span className="mesa-eyebrow">Música de la mesa</span>
      <div className="mus-ahora">
        {ahora ? (
          // Pulsar lo que suena lleva a su lista, por si se está mirando otra
          <button type="button" className="mus-ir" title={`Ver la lista ${ahora.lista.nombre}`} onClick={() => setListaId(ahora.lista.id)}>
            <span className="mus-eti">{`${enPausa ? 'En pausa' : 'Sonando ahora'} · ${ahora.lista.nombre}`}</span>
            <b>{ahora.cancion.titulo}</b>
          </button>
        ) : (
          <><span className="mus-eti">No suena nada</span><b>Elige una canción de una lista</b></>
        )}
        <div className="mus-mandos">
          <button type="button" className="mus-ic" aria-label="Anterior" disabled={!ahora} onClick={() => cambiar({ op: 'anterior' })}><IcoPaso atras /></button>
          <button type="button" className="mus-ic grande" aria-label={!ahora || enPausa ? 'Reproducir' : 'Pausar'} disabled={!ahora && !lista?.canciones.length}
            onClick={() => {
              if (!ahora) { if (lista?.canciones[0]) cambiar({ op: 'poner', listaId: lista.id, cancionId: lista.canciones[0].id }); }
              else if (enPausa) cambiar({ op: 'seguir' });
              else cambiar({ op: 'pausar', segundo: Math.round(seg * 10) / 10 });
            }}>
            {!ahora || enPausa ? <IcoPlay /> : <IcoPausa />}
          </button>
          <button type="button" className="mus-ic" aria-label="Siguiente" disabled={!ahora} onClick={() => cambiar({ op: 'siguiente' })}><IcoPaso /></button>
          <button type="button" className="mus-ic" aria-label="Parar la música" disabled={!ahora} onClick={() => cambiar({ op: 'parar' })}><IcoParar /></button>
          <span className="mus-barra" aria-hidden="true"><span style={{ width: dur ? `${Math.min(100, (seg / dur) * 100)}%` : '0%' }} /></span>
          <span className="mus-num">{ahora ? `${mmss(seg)}${dur ? ` / ${mmss(dur)}` : ''}` : ''}</span>
        </div>
        {r.error && <span className="mus-error">{r.error}</span>}
      </div>

      <span className="mus-titulo">Listas</span>
      <div className="mus-listas">
        {musica.listas.map((l) => (
          <button key={l.id} type="button" className={`mus-lista ${l.id === lista?.id ? 'sel' : ''}`} aria-pressed={l.id === lista?.id} onClick={() => setListaId(l.id)}>
            <b>{l.nombre}</b>
            <small>{l.canciones.length === 1 ? '1 canción' : `${l.canciones.length} canciones`}{ahora?.lista.id === l.id ? ' · suena' : ''}</small>
          </button>
        ))}
        <NuevaLista onCrear={(nombre) => { const id = crypto.randomUUID(); if (cambiar({ op: 'crear-lista', listaId: id, nombre })) setListaId(id); }} />
      </div>

      {lista && <CancionesDe lista={lista} sonandoId={ahora?.lista.id === lista.id ? ahora.cancion.id : undefined} enPausa={enPausa} cambiar={cambiar} onBorrada={() => setListaId(undefined)} />}
      <Automatica cambiar={cambiar} />
      {aviso && <span className="mus-error" role="alert">{aviso}</span>}
      <MiVolumen />
    </>
  );
}

/** Qué lista suena sola al empezar un combate y en la escena del grupo. */
function Automatica({ cambiar }: { cambiar: (c: CambioMusica) => boolean }) {
  const { estado } = useCofre();
  const musica = musicaDe(estado.party.musica);
  if (!musica.listas.length) return null;
  const escena = escenaDe(estado);
  const opciones = musica.listas.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>);
  return (
    <div className="mus-auto">
      <span className="mus-titulo">Música automática</span>
      <label>
        <span>Al empezar un combate</span>
        <select value={musica.combate ?? ''} onChange={(e) => cambiar({ op: 'lista-combate', listaId: e.target.value || null })}>
          <option value="">No cambiar</option>{opciones}
        </select>
      </label>
      {escena && (
        <label>
          <span title={escena.nombre}>En la escena «{escena.nombre}»</span>
          <select value={musica.escenas?.[escena.id] ?? ''} onChange={(e) => cambiar({ op: 'lista-escena', escenaId: escena.id, listaId: e.target.value || null })}>
            <option value="">No cambiar</option>{opciones}
          </select>
        </label>
      )}
    </div>
  );
}

function NuevaLista({ onCrear }: { onCrear: (nombre: string) => void }) {
  const [nombre, setNombre] = useState<string | null>(null);
  if (nombre === null) {
    return <button type="button" className="mus-lista nueva" onClick={() => setNombre('')}><b>+ Nueva lista</b><small>Taberna, combate…</small></button>;
  }
  const crear = () => { if (nombre.trim()) onCrear(nombre); setNombre(null); };
  return (
    <span className="mus-lista nueva editando">
      <input autoFocus value={nombre} maxLength={NOMBRE_LISTA_MAX} placeholder="Nombre de la lista" aria-label="Nombre de la lista nueva"
        onChange={(e) => setNombre(e.target.value)} onBlur={crear}
        onKeyDown={(e: KeyboardEventReact) => { if (e.key === 'Enter') crear(); if (e.key === 'Escape') { e.stopPropagation(); setNombre(null); } }} />
    </span>
  );
}

/** El nombre de un vídeo, preguntado a YouTube; null si no contesta. */
async function tituloDeYouTube(video: string): Promise<string | null> {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${video}`)}`, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const d = (await r.json()) as { title?: unknown };
    return typeof d.title === 'string' ? d.title : null;
  } catch {
    return null;
  }
}

function CancionesDe({ lista, sonandoId, enPausa, cambiar, onBorrada }: { lista: ListaMusica; sonandoId?: string; enPausa: boolean; cambiar: (c: CambioMusica) => boolean; onBorrada: () => void }) {
  const [enlace, setEnlace] = useState('');
  const [fallo, setFallo] = useState<string | null>(null);
  const [anadiendo, setAnadiendo] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const [arrastrada, setArrastrada] = useState<string | null>(null);
  useEffect(() => { setBorrar(false); setFallo(null); }, [lista.id]);

  const anadir = async () => {
    const video = videoDeEnlace(enlace);
    if (!video) { setFallo('Pega un enlace de un vídeo de YouTube'); return; }
    setFallo(null);
    setAnadiendo(true);
    const titulo = (await tituloDeYouTube(video)) ?? '';
    setAnadiendo(false);
    const cancionId = crypto.randomUUID();
    if (cambiar({ op: 'anadir', listaId: lista.id, cancionId, video, titulo })) setEnlace('');
  };

  return (
    <div className="mus-canciones">
      <div className="mus-cab">
        <span className="mus-titulo">Canciones de {lista.nombre}</span>
        {borrar ? (
          <span className="mus-borrar">¿Borrar la lista?
            <button type="button" onClick={() => { if (cambiar({ op: 'borrar-lista', listaId: lista.id })) onBorrada(); }}>Sí, borrar</button>
            <button type="button" onClick={() => setBorrar(false)}>No</button>
          </span>
        ) : (
          <button type="button" className="mus-ic" aria-label={`Borrar la lista ${lista.nombre}`} onClick={() => setBorrar(true)}><IcoPapelera /></button>
        )}
      </div>
      {!lista.canciones.length && <p className="mus-vacio">Aún no tiene canciones: pega abajo un enlace de YouTube.</p>}
      <ol className="mus-filas">
        {lista.canciones.map((c, i) => (
          <li key={c.id} className={`mus-fila ${c.id === sonandoId ? 'sonando' : ''} ${c.id === arrastrada ? 'arrastrada' : ''}`} draggable
            onDragStart={(e) => { setArrastrada(c.id); e.dataTransfer.effectAllowed = 'move'; }}
            onDragOver={(e) => { if (arrastrada) e.preventDefault(); }}
            onDrop={(e) => { e.preventDefault(); if (arrastrada && arrastrada !== c.id) cambiar({ op: 'mover', listaId: lista.id, cancionId: arrastrada, a: i }); setArrastrada(null); }}
            onDragEnd={() => setArrastrada(null)}>
            <span className="mus-asa" aria-hidden="true">⋮⋮</span>
            <span className="mus-nombre" title={c.titulo}>{c.titulo}</span>
            {c.id === sonandoId && !enPausa ? (
              <button type="button" className="mus-ic" aria-label={`Parar ${c.titulo}`} onClick={() => cambiar({ op: 'parar' })}><IcoParar /></button>
            ) : c.id === sonandoId ? (
              <button type="button" className="mus-ic" aria-label={`Seguir con ${c.titulo}`} onClick={() => cambiar({ op: 'seguir' })}><IcoPlay /></button>
            ) : (
              <button type="button" className="mus-ic" aria-label={`Poner ${c.titulo} para todos`} onClick={() => cambiar({ op: 'poner', listaId: lista.id, cancionId: c.id })}><IcoPlay /></button>
            )}
            <button type="button" className="mus-ic" aria-label={`Quitar ${c.titulo}`} onClick={() => cambiar({ op: 'quitar', listaId: lista.id, cancionId: c.id })}><IcoCruz /></button>
          </li>
        ))}
      </ol>
      <div className="mus-anadir">
        <input value={enlace} placeholder="Pega aquí un enlace de YouTube" aria-label="Enlace de YouTube"
          onChange={(e) => { setEnlace(e.target.value); setFallo(null); }}
          onKeyDown={(e) => { if (e.key === 'Enter') void anadir(); }} />
        <button type="button" disabled={anadiendo} onClick={() => void anadir()}>{anadiendo ? 'Añadiendo…' : '+ Añadir'}</button>
      </div>
      {fallo && <span className="mus-error">{fallo}</span>}
    </div>
  );
}

// ── Iconos pequeños de los mandos (trazo, como los de la tira) ─────────────────────────────────────────────────────

const Svg = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
);
const IcoPlay = () => <Svg><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></Svg>;
const IcoPausa = () => <Svg><path d="M9 5.5v13M15 5.5v13" strokeWidth="2.6" /></Svg>;
const IcoParar = () => <Svg><rect x="6.5" y="6.5" width="11" height="11" fill="currentColor" /></Svg>;
const IcoPaso = ({ atras }: { atras?: boolean }) => <Svg><g transform={atras ? 'matrix(-1 0 0 1 24 0)' : undefined}><path d="M6 6v12l8.5-6z" fill="currentColor" /><path d="M18 6v12" strokeWidth="2.2" /></g></Svg>;
const IcoCruz = () => <Svg><path d="M7 7l10 10M17 7L7 17" /></Svg>;
const IcoPapelera = () => <Svg><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></Svg>;
const IcoAltavoz = () => <Svg><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></Svg>;
const IcoSilencio = () => <Svg><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" /><path d="M16 9.5l5 5M21 9.5l-5 5" /></Svg>;
