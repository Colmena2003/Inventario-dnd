// El Atlas (herramienta «atlas», domain/atlas.ts), en el cofre: el mapa del mundo de la campaña. Arriba, el mapa que se
// mira (continente, región, ciudad…); debajo, el visor. El visor es el lienzo del tablero de la Mesa tal cual
// (ui/mesa/TableroLienzo.tsx → tablero/Lienzo.ts: zoom con la rueda, arrastrar, pellizco y mosaicos), sin cuadrícula;
// las marcas van encima en HTML y miden lo mismo en pantalla a cualquier zoom.
//
// Marcar: clic derecho sobre el mapa o mantener pulsado con el dedo (Alt + clic también). Cada uno cambia lo suyo; el
// DM, todo, y sus marcas secretas solo las ve él (semitransparentes) hasta que las enseña.

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent as EventoRaton, type PointerEvent as EventoPuntero } from 'react';
import {
  autorDe, COLOR_DE_ICONO, COLORES_MARCA, ESTADOS_MARCA, hexDeColor, ICONOS_MARCA, mapaInicial, mapasAtlas, marcasAtlas, marcasDeMapa, NOMBRE_MAX,
  nombreEstado, puedeTocarMarca, RESUMEN_MAX, type DatosMarca, type MapaAtlas, type MarcaAtlas,
} from '../../domain/atlas';
import type { CuerpoAccionAtlas } from '../../domain/accionesAtlas';
import { CuotaLlena, estadoCuota, motivoArchivo } from '../../domain/imagenes';
import { loCambiado } from '../../domain/loCambiado';
import { nuevoRecurso } from '../../domain/recursos';
import { primerNombre } from '../../domain/reglas';
import type { OyentesLienzo } from '../../tablero/Lienzo';
import { vistaDeMapa, VISTA_VACIA } from '../../tablero/vista';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { limitarZoom } from '../../tablero/camara';
import { UI } from '../iconos';
import { useMenuContextual, type OpcionMenu } from '../Menu';
import { TableroLienzo, useFalloLienzo, type ControlTablero } from '../mesa/TableroLienzo';
import { Esquinas, Icono } from '../piezas';
import { BRUJULA, ICONO_MARCA } from './iconosAtlas';
import { preguntar, useCerrarSinPerder } from '../preguntar';
import '../../styles/atlas.css';

/** El mapa que se dejó abierto, por campaña y en este navegador. */
const claveMapa = (campana: string) => `atlas:mapa:${campana}`;
const leerRecordado = (campana: string) => { try { return localStorage.getItem(claveMapa(campana)); } catch { return null; } };
const recordar = (campana: string, id: string) => { try { localStorage.setItem(claveMapa(campana), id); } catch { /* sin almacenamiento */ } };

/** El ancho y alto de una imagen antes de convertirla. */
function medir(f: File): Promise<{ ancho: number; alto: number }> {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => { ok({ ancho: img.naturalWidth, alto: img.naturalHeight }); URL.revokeObjectURL(url); };
    img.onerror = () => { mal(new Error('imagen')); URL.revokeObjectURL(url); };
    img.src = url;
  });
}

const ZOOM_PASO = 1.4;

type Dialogo =
  | { tipo: 'nueva'; x: number; y: number }
  | { tipo: 'editar'; marca: MarcaAtlas }
  /** Cambiar el nombre de un mapa o, con `recursoId`, ponérselo al recién subido (entra en el atlas al guardarlo). */
  | { tipo: 'mapa'; mapa?: MapaAtlas; recursoId?: string; nombre: string }
  | null;

/** `abrir`: una marca que se enseña al entrar (desde el tablero de investigación): se abre su mapa y se ilumina. */
export function Atlas({ abrir }: { abrir?: string }) {
  const { estado, rol, sync, hacerAtlas, prepararRecurso, guardarDocumento, usoImagenes } = useCofre();
  const avisar = useAvisar();
  const menu = useMenuContextual();
  const esDm = rol?.tipo === 'dm';
  const campana = sync.activa?.id ?? 'local';
  const firma = rol ? autorDe(rol) : null;

  const mapas = mapasAtlas(estado);
  const [elegido, setElegido] = useState<string | null>(() => (abrir && marcasAtlas(estado).find((x) => x.id === abrir)?.mapaId) || leerRecordado(campana));
  const mapa = mapaInicial(estado, elegido);
  const imagen = mapa ? (estado.documentos ?? []).find((d) => d.id === mapa.recursoId) : undefined;
  const vista = useMemo(() => (imagen ? vistaDeMapa(imagen) : null) ?? VISTA_VACIA, [imagen]);
  const marcas = mapa ? marcasDeMapa(estado, mapa.id, { esDm }) : [];

  const elegir = (id: string) => { setElegido(id); recordar(campana, id); };

  const control = useRef<ControlTablero | null>(null);
  const [zoom, setZoom] = useState(1);
  const { fallo, setFallo, sinBajar } = useFalloLienzo();
  const [sinMapa, setSinMapa] = useState(false);
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const [moviendo, setMoviendo] = useState<MarcaAtlas | null>(null);
  const [encima, setEncima] = useState<string | null>(abrir ?? null);
  const [subiendo, setSubiendo] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);

  // Al cambiar de mapa (o al llegar su imagen), se ve entero
  useEffect(() => {
    const t = setTimeout(() => control.current?.encuadrar(), 80);
    return () => clearTimeout(t);
  }, [mapa?.id, vista]);

  // Escape suelta la marca que se estaba moviendo
  useEffect(() => {
    if (!moviendo) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setMoviendo(null); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [moviendo]);

  const hacer = useCallback((c: CuerpoAccionAtlas) => {
    const motivo = hacerAtlas(c);
    if (motivo) avisar(motivo, true);
    return !motivo;
  }, [hacerAtlas, avisar]);

  const tieneImagen = !!imagen;
  const dentro = useCallback((p: { x: number; y: number }) => tieneImagen && p.x >= 0 && p.y >= 0 && p.x <= vista.ancho && p.y <= vista.alto, [tieneImagen, vista]);

  /** Abre «Marca nueva» en ese punto del mapa (si quien mira puede marcar). */
  const marcarEn = useCallback((p: { x: number; y: number }) => {
    if (!tieneImagen) return;
    if (!firma) { avisar(rol?.tipo === 'espectador' ? 'Modo espectador: solo puedes mirar' : 'Elige tu personaje para marcar el mapa', true); return; }
    if (!dentro(p)) { avisar('Esa marca queda fuera del mapa', true); return; }
    setDialogo({ tipo: 'nueva', x: Math.round(p.x), y: Math.round(p.y) });
  }, [tieneImagen, firma, rol, dentro, avisar]);

  // Mantener el dedo (o Alt + clic): el lienzo lo cuenta como un «ping»; aquí es poner una marca
  const oyentes = useMemo<OyentesLienzo>(() => ({
    ping: (p) => marcarEn(p),
    camara: (c) => setZoom(c.zoom),
  }), [marcarEn]);

  const clicDerecho = (e: EventoRaton) => {
    e.preventDefault();
    if (!control.current || moviendo) return;
    marcarEn(control.current.aMundo(e.clientX, e.clientY));
  };

  // Moviendo una marca: un clic (sin arrastrar el mapa) la deja ahí
  const bajada = useRef<{ x: number; y: number } | null>(null);
  const alBajar = (e: EventoPuntero) => { bajada.current = { x: e.clientX, y: e.clientY }; };
  const alSubir = (e: EventoPuntero) => {
    const b = bajada.current;
    bajada.current = null;
    if (!moviendo || !b || e.button !== 0 || Math.hypot(e.clientX - b.x, e.clientY - b.y) > 5 || !control.current) return;
    const p = control.current.aMundo(e.clientX, e.clientY);
    if (!dentro(p)) { avisar('Esa marca queda fuera del mapa', true); return; }
    if (hacer({ tipo: 'mover-marca', marcaId: moviendo.id, x: Math.round(p.x), y: Math.round(p.y) })) setMoviendo(null);
  };

  const zoomPor = (k: number) => {
    const c = control.current;
    if (!c) return;
    const centro = c.centro();
    const z = limitarZoom(zoom * k);
    c.mirar(centro.x, centro.y, z);
    setZoom(z);
  };

  // ── Subir un mapa (el DM): va a Recursos, en la carpeta Atlas, y entra en el atlas ──
  const subir = async (f: File | undefined) => {
    if (!f) return;
    const motivo = motivoArchivo(f.size, f.type);
    if (motivo) { avisar(`«${f.name}»: ${motivo}`, true); return; }
    setSubiendo(true);
    try {
      const orig = await medir(f);
      const r = await prepararRecurso(f, true);
      const doc = nuevoRecurso(crypto.randomUUID(), f.name, r.url, orig, { ancho: r.ancho, alto: r.alto },
        { carpeta: 'Atlas', ...(r.miniatura ? { miniatura: r.miniatura } : {}), bytes: r.bytes });
      doc.recurso.tipo = 'mapa';
      // Los mapas del atlas los ve toda la party
      doc.compartido = 'todos';
      if (guardarDocumento(doc)) return;
      // Entra en el atlas al ponerle nombre (para entonces la imagen ya está en Recursos)
      setDialogo({ tipo: 'mapa', recursoId: doc.id, nombre: doc.titulo || 'Mapa' });
      // Cuánto sitio queda para imágenes: con los submapas se llena
      const uso = await usoImagenes();
      if (uso !== null) {
        const c = estadoCuota(uso);
        if (c.nivel !== 'bien') avisar(c.texto, c.nivel === 'lleno');
      }
    } catch (e) {
      if (!(e instanceof CuotaLlena)) avisar(`No se pudo leer «${f.name}»`, true);
    } finally {
      setSubiendo(false);
    }
  };

  const autorTexto = (m: MarcaAtlas) => (m.autor === 'dm' ? 'Del DM' : `De ${primerNombre(estado.personajes.find((p) => p.id === m.autor)?.nombre ?? 'otro personaje')}`);

  const opcionesMarca = (m: MarcaAtlas): OpcionMenu[] => {
    // El menú tapa el letrero de la marca: lo que decía va aquí (en pantalla táctil es la única forma de leerlo)
    const o: OpcionMenu[] = [{ titulo: m.nombre }];
    if (m.resumen) o.push({ nodo: <p className="at-menu-resumen">{m.resumen}</p> });
    if (!rol || !puedeTocarMarca(m, rol)) {
      o.push({ texto: `${autorTexto(m)}: solo la cambia quien la puso`, icono: UI.persona, onClick: () => {}, desactivada: true });
      return o;
    }
    o.push({ texto: 'Editar', icono: UI.lapiz, onClick: () => setDialogo({ tipo: 'editar', marca: m }) });
    o.push({ texto: 'Mover', icono: UI.flecha, onClick: () => setMoviendo(m) });
    for (const s of ESTADOS_MARCA) {
      if (s.id !== m.estado) o.push({ texto: `Pasar a ${s.nombre.toLowerCase()}`, icono: UI.check, onClick: () => hacer({ tipo: 'editar-marca', marcaId: m.id, cambios: { estado: s.id } }) });
    }
    if (m.secreta && esDm) o.push({ texto: 'Enseñar a todos', icono: UI.ojo, onClick: () => hacer({ tipo: 'revelar-marca', marcaId: m.id }) });
    o.push('separador', { texto: 'Borrar', icono: UI.papelera, peligro: true, onClick: () => hacer({ tipo: 'borrar-marca', marcaId: m.id }) });
    return o;
  };

  const opcionesMapa: OpcionMenu[] = mapa ? [
    { texto: 'Cambiar el nombre', icono: UI.lapiz, onClick: () => setDialogo({ tipo: 'mapa', mapa, nombre: mapa.nombre }) },
    {
      texto: 'Quitar del atlas', icono: UI.papelera, peligro: true, onClick: async () => {
        if (await preguntar({ titulo: `¿Quitar «${mapa.nombre}» del atlas?`, texto: 'Se quita con todas sus marcas. La imagen sigue en Recursos.', confirmar: 'Quitar el mapa', peligro: true })) hacer({ tipo: 'borrar-mapa-atlas', mapaId: mapa.id });
      },
    },
  ] : [];

  const capa = (
    <>
      {marcas.map((m) => (
        <button
          key={m.id} type="button" data-marca={m.id}
          className={`at-marca ${m.estado}${m.secreta ? ' secreta' : ''}${moviendo?.id === m.id ? ' moviendo' : ''}${encima === m.id ? ' encima' : ''}`}
          style={{ left: m.x, top: m.y, '--c': hexDeColor(m.color) } as CSSProperties}
          aria-label={`${m.nombre} · ${nombreEstado(m.estado)}${m.secreta ? ' · secreta' : ''}`}
          onPointerEnter={() => setEncima(m.id)} onPointerLeave={() => setEncima((x) => (x === m.id ? null : x))}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); setEncima(null); menu(e, opcionesMarca(m)); }}
          onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setEncima(null); menu(e, opcionesMarca(m)); }}
        >
          <span className="at-sello"><svg viewBox="0 0 512 512" aria-hidden="true"><path d={ICONO_MARCA[m.icono]} /></svg></span>
          {encima === m.id && (
            <span className="at-aviso" role="tooltip">
              <b>{m.nombre}</b>
              {m.resumen && <span>{m.resumen}</span>}
              <small>{nombreEstado(m.estado)}{m.secreta ? ' · secreta: solo la ves tú' : ''} · {autorTexto(m).replace(/^D/, 'd')}</small>
            </span>
          )}
        </button>
      ))}
    </>
  );

  return (
    <main className="atlas">
      <header className="panel bib-cab at-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={BRUJULA} />
          <div>
            <h1>Atlas</h1>
            <span>{mapas.length ? `${mapas.length} ${mapas.length === 1 ? 'mapa' : 'mapas'} · ${marcas.length} ${marcas.length === 1 ? 'marca' : 'marcas'} en este` : 'El mapa del mundo de la campaña'}</span>
          </div>
        </div>
        {mapas.length > 0 && (
          <nav className="at-mapas" aria-label="Mapas del atlas">
            {mapas.map((x) => (
              <button key={x.id} type="button" className={`at-pestana${x.id === mapa?.id ? ' on' : ''}`} aria-current={x.id === mapa?.id ? 'page' : undefined} onClick={() => elegir(x.id)}>
                {x.nombre}
              </button>
            ))}
          </nav>
        )}
        {esDm && (
          <div className="at-dm">
            {mapa && (
              <button type="button" className="at-placa" onClick={(e) => menu(e, opcionesMapa)} aria-label="Este mapa" title="Este mapa">
                <Icono d={UI.engranaje} />
              </button>
            )}
            <button type="button" className="at-placa pri" disabled={subiendo} onClick={() => archivo.current?.click()}>
              <Icono d={UI.mas} />{subiendo ? 'Subiendo…' : 'Añadir mapa'}
            </button>
            <input ref={archivo} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void subir(f); }} />
          </div>
        )}
      </header>

      <section className={`panel at-visor${moviendo ? ' moviendo' : ''}`}>
        <Esquinas />
        {mapa && imagen ? !sinBajar && (
          <div className="at-lienzo" onContextMenu={clicDerecho} onPointerDown={alBajar} onPointerUp={alSubir}>
            <TableroLienzo vista={vista} escenaId={mapa.id} esDm={esDm} cuadricula={false} oyentes={oyentes} control={control} onFallo={setFallo} onSinMapa={setSinMapa} capa={capa} />
          </div>
        ) : (
          <div className="at-vacio">
            <Icono d={BRUJULA} size={64} />
            <h2>{mapa ? 'La imagen de este mapa ya no está en Recursos' : 'Aún no hay mapas en el atlas'}</h2>
            <p>{esDm ? 'Sube el mapa del continente, de una región o de una ciudad. Toda la party podrá verlo y marcar lo que descubra.' : 'Cuando el DM suba un mapa, aquí podréis marcar lo que vais descubriendo.'}</p>
            {esDm && <button type="button" className="at-placa pri" disabled={subiendo} onClick={() => archivo.current?.click()}><Icono d={UI.mas} />Añadir mapa</button>}
          </div>
        )}
        {fallo && <p className="at-fallo" role="alert">{sinBajar ? 'Se ha cortado la conexión mientras se cargaba el mapa. Se abrirá al volver.' : `Este navegador no puede dibujar el mapa (${fallo}).`}</p>}
        {sinMapa && !fallo && mapa && imagen && (
          <div className="mesa-tv-sinmapa" role="alert">
            No ha cargado la imagen del mapa.
            <button type="button" className="btn sec peq" onClick={() => control.current?.reintentarMapa()}>Reintentar</button>
          </div>
        )}

        {mapa && imagen && (
          <>
            <div className="at-zoom" role="group" aria-label="Zoom">
              <button type="button" className="at-placa" onClick={() => zoomPor(1 / ZOOM_PASO)} aria-label="Alejar" title="Alejar"><Icono d={UI.menos} /></button>
              <output className="at-cifra">{Math.round(zoom * 100)} %</output>
              <button type="button" className="at-placa" onClick={() => zoomPor(ZOOM_PASO)} aria-label="Acercar" title="Acercar"><Icono d={UI.mas} /></button>
              <button type="button" className="at-placa" onClick={() => control.current?.encuadrar()} title="Ver el mapa entero">Centrar</button>
            </div>
            <p className="at-ayuda">
              {moviendo ? <>Haz clic donde va «{moviendo.nombre}» · <kbd>Esc</kbd> para dejarla donde estaba</>
                : firma ? 'Clic derecho (o mantén pulsado) para marcar · clic en una marca para sus opciones'
                : 'Pasa por encima de una marca para ver qué es'}
            </p>
          </>
        )}
      </section>

      {dialogo?.tipo === 'nueva' && mapa && (
        <DialogoMarca
          titulo="Marca nueva" esDm={esDm}
          onCancelar={() => setDialogo(null)}
          onGuardar={(datos, secreta) => {
            if (hacer({ tipo: 'poner-marca', marcaId: crypto.randomUUID(), mapaId: mapa.id, x: dialogo.x, y: dialogo.y, datos, ...(secreta ? { secreta: true } : {}) })) setDialogo(null);
          }}
        />
      )}
      {dialogo?.tipo === 'editar' && (
        <DialogoMarca
          titulo="Editar marca" esDm={esDm} inicial={dialogo.marca}
          onCancelar={() => setDialogo(null)}
          onGuardar={(datos) => {
            // Solo lo tocado: otra persona puede estar editando la misma a la vez
            const cambios = loCambiado<DatosMarca>({ ...dialogo.marca, resumen: dialogo.marca.resumen ?? '' }, { ...datos, resumen: datos.resumen ?? '' });
            if (!Object.keys(cambios).length || hacer({ tipo: 'editar-marca', marcaId: dialogo.marca.id, cambios })) setDialogo(null);
          }}
        />
      )}
      {dialogo?.tipo === 'mapa' && (
        <DialogoNombreMapa
          inicial={dialogo.nombre} nuevo={!!dialogo.recursoId}
          onCancelar={() => setDialogo(null)}
          onGuardar={(nombre) => {
            if (dialogo.mapa) { if (hacer({ tipo: 'editar-mapa-atlas', mapaId: dialogo.mapa.id, nombre })) setDialogo(null); return; }
            if (!dialogo.recursoId) return;
            const mapaId = crypto.randomUUID();
            if (hacer({ tipo: 'crear-mapa-atlas', mapaId, nombre, recursoId: dialogo.recursoId })) { elegir(mapaId); setDialogo(null); }
          }}
        />
      )}
    </main>
  );
}

// ── Diálogos ────────────────────────────────────────────────────

function DialogoMarca({ titulo, inicial, esDm, onGuardar, onCancelar }: {
  titulo: string;
  inicial?: MarcaAtlas;
  esDm: boolean;
  onGuardar: (d: DatosMarca, secreta: boolean) => void;
  onCancelar: () => void;
}) {
  const [d, setD] = useState<DatosMarca>(() => (inicial
    ? { nombre: inicial.nombre, ...(inicial.resumen ? { resumen: inicial.resumen } : {}), icono: inicial.icono, color: inicial.color, estado: inicial.estado }
    : { nombre: '', icono: 'misterio', color: COLOR_DE_ICONO.misterio, estado: 'rumor' }));
  const [secreta, setSecreta] = useState(false);
  // Al elegir icono se propone su color, mientras no se haya elegido uno a mano
  const [colorAMano, setColorAMano] = useState(!!inicial);
  const vale = !!d.nombre.trim();
  const guardar = () => { if (vale) onGuardar(d, secreta); };
  const cerrar = useCerrarSinPerder([d, secreta], onCancelar);
  useEscape(cerrar);

  return (
    <Capa>
      <div className="velo" onClick={cerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="atm-t" className="panel dialogo at-ventana">
        <Esquinas />
        <header><h2 id="atm-t">{titulo}</h2></header>

        <label className="at-campo">
          <span className="k">Nombre</span>
          <input autoFocus value={d.nombre} maxLength={NOMBRE_MAX} placeholder="Cueva de los lobos, posada del Ciervo Blanco…"
            onChange={(e) => setD({ ...d, nombre: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') guardar(); }} />
        </label>

        <div className="at-campo">
          <span className="k">Icono</span>
          <div className="at-iconos" role="radiogroup" aria-label="Icono">
            {ICONOS_MARCA.map((i) => (
              <button key={i.id} type="button" role="radio" aria-checked={d.icono === i.id} title={`${i.nombre} · ${i.grupo}`}
                className={`at-icono${d.icono === i.id ? ' on' : ''}`} style={{ '--c': hexDeColor(d.color) } as CSSProperties}
                onClick={() => setD({ ...d, icono: i.id, ...(colorAMano ? {} : { color: COLOR_DE_ICONO[i.id] }) })}>
                <svg viewBox="0 0 512 512" aria-hidden="true"><path d={ICONO_MARCA[i.id]} /></svg>
                <small>{i.nombre}</small>
              </button>
            ))}
          </div>
        </div>

        <div className="at-campo">
          <span className="k">Color</span>
          <div className="at-colores" role="radiogroup" aria-label="Color">
            {COLORES_MARCA.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={d.color === c.id} className={`at-color${d.color === c.id ? ' on' : ''}`}
                style={{ '--c': c.hex } as CSSProperties} onClick={() => { setColorAMano(true); setD({ ...d, color: c.id }); }}>
                <i aria-hidden="true" /><span>{c.significado}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="at-campo">
          <span className="k">Estado</span>
          <div className="at-estados" role="radiogroup" aria-label="Estado">
            {ESTADOS_MARCA.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={d.estado === s.id} className={`at-estado ${s.id}${d.estado === s.id ? ' on' : ''}`}
                onClick={() => setD({ ...d, estado: s.id })}>
                <b>{s.nombre}</b><small>{s.texto}</small>
              </button>
            ))}
          </div>
        </div>

        <label className="at-campo">
          <span className="k">Resumen <small>· sale al pasar por encima</small></span>
          <textarea rows={2} maxLength={RESUMEN_MAX} value={d.resumen ?? ''} placeholder="Lo que sabéis de este sitio, en una o dos frases"
            onChange={(e) => setD({ ...d, resumen: e.target.value })} />
        </label>

        {esDm && !inicial && (
          <label className="at-secreta">
            <input type="checkbox" checked={secreta} onChange={(e) => setSecreta(e.target.checked)} />
            <span><b>Secreta</b> · solo la ves tú hasta que la enseñes</span>
          </label>
        )}

        <div className="acciones">
          <button type="button" className="at-placa" onClick={onCancelar}>Cancelar</button>
          <button type="button" className="at-placa pri" disabled={!vale} onClick={guardar}>Guardar</button>
        </div>
      </section>
    </Capa>
  );
}

function DialogoNombreMapa({ inicial, nuevo, onGuardar, onCancelar }: { inicial: string; nuevo: boolean; onGuardar: (n: string) => void; onCancelar: () => void }) {
  const [nombre, setNombre] = useState(inicial);
  const vale = !!nombre.trim();
  useEscape(onCancelar);
  return (
    <Capa>
      <div className="velo" onClick={onCancelar} />
      <section role="dialog" aria-modal="true" aria-labelledby="atn-t" className="panel dialogo at-ventana estrecho">
        <Esquinas />
        <header><h2 id="atn-t">{nuevo ? 'Mapa nuevo' : 'Nombre del mapa'}</h2></header>
        <label className="at-campo">
          <span className="k">Continente, región, ciudad…</span>
          <input autoFocus value={nombre} maxLength={NOMBRE_MAX} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && vale) onGuardar(nombre); }} />
        </label>
        {nuevo && <p className="at-nota">La imagen ya está en Recursos, en la carpeta Atlas.</p>}
        <div className="acciones">
          <button type="button" className="at-placa" onClick={onCancelar}>Cancelar</button>
          <button type="button" className="at-placa pri" disabled={!vale} onClick={() => onGuardar(nombre)}>{nuevo ? 'Añadir al atlas' : 'Guardar'}</button>
        </div>
      </section>
    </Capa>
  );
}
