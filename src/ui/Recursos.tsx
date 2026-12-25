// La biblioteca de recursos (herramienta «recursos», docs/vtt/ANALISIS.md A4.2): las imágenes de la campaña en una
// cuadrícula, por carpetas, con filtros por tipo y por etiqueta. El DM importa varias a la vez (con el botón o
// soltándolas encima): el nombre sale del archivo y el tipo, del tamaño. Al pulsar una se ve en grande y el DM la
// edita: nombre, tipo, carpeta, etiquetas, con quién se comparte y, si es un mapa, su cuadrícula (lo que mide en pies).
// Los jugadores ven las que se han compartido con ellos. Cada recurso es un documento del diario (domain/recursos.ts).

import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { CuotaLlena, estadoCuota, motivoArchivo } from '../domain/imagenes';
import { esMapa, porCarpetas, puedeVerDocumento } from '../domain/diario';
import {
  esRecurso, etiquetasDe, filtrarRecursos, leerEtiquetas, nuevoRecurso, PIES_CASILLA, pxCasillaDe,
  textoMedidas, tipoSugerido, TIPOS_RECURSO, type DocRecurso,
} from '../domain/recursos';
import { primerNombre } from '../domain/reglas';
import type { TipoRecurso } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';
import { CampoLista } from './CampoLista';
import { useCerrarSinPerder } from './preguntar';

/** El tamaño de la imagen tal como viene en el archivo. */
function medir(f: File): Promise<{ ancho: number; alto: number }> {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => { ok({ ancho: img.naturalWidth, alto: img.naturalHeight }); URL.revokeObjectURL(img.src); };
    img.onerror = () => { URL.revokeObjectURL(img.src); mal(new Error('No es una imagen')); };
    img.src = URL.createObjectURL(f);
  });
}

export function Recursos({ busqueda, tipoInicial = null }: { busqueda: string; /** La Mesa abre «Mapas» ya filtrado. */ tipoInicial?: TipoRecurso | null }) {
  const { estado, rol, guardarDocumento, prepararRecurso, usoImagenes } = useCofre();
  const avisar = useAvisar();
  const esDm = rol?.tipo === 'dm';
  const mios = rol?.tipo === 'jugador' ? [rol.personajeId] : [];
  const [tipo, setTipo] = useState<TipoRecurso | null>(tipoInicial);
  const [etiqueta, setEtiqueta] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [importando, setImportando] = useState<{ hecho: number; total: number } | null>(null);
  const [encima, setEncima] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);

  const todos = (estado.documentos ?? []).filter(esRecurso).filter((d) => puedeVerDocumento(d, esDm, mios));
  const lista = filtrarRecursos(todos, { tipo, etiqueta, texto: busqueda });
  const etiquetas = etiquetasDe(todos);
  const actual = todos.find((d) => d.id === abierto) ?? null;
  const local = todos.some((d) => d.imagenUrl.startsWith('data:'));

  // Lo que ocupan las imágenes de la campaña (A1.10): se mira al abrir y tras importar
  const [uso, setUso] = useState<number | null>(null);
  const mirarUso = useCallback(() => { if (esDm) void usoImagenes().then(setUso); }, [esDm, usoImagenes]);
  useEffect(mirarUso, [mirarUso]);
  const cuota = uso === null ? null : estadoCuota(uso);

  const importar = async (files: File[]) => {
    const imgs = files.filter((f) => f.type.startsWith('image/'));
    if (!imgs.length) { avisar('Eso no son imágenes'); return; }
    setImportando({ hecho: 0, total: imgs.length });
    let bien = 0;
    for (const [k, f] of imgs.entries()) {
      const motivo = motivoArchivo(f.size, f.type);
      if (motivo) { avisar(`«${f.name}»: ${motivo}`); setImportando({ hecho: k + 1, total: imgs.length }); continue; }
      try {
        const orig = await medir(f);
        const esPlano = tipoSugerido(orig.ancho, orig.alto) === 'mapa';
        // A WebP en el navegador, con su miniatura; sin servidor, más pequeño y dentro de la campaña
        const r = await prepararRecurso(f, esPlano);
        const doc = nuevoRecurso(crypto.randomUUID(), f.name, r.url, orig, { ancho: r.ancho, alto: r.alto },
          { ...(etiqueta ? { etiquetas: [etiqueta] } : {}), ...(r.miniatura ? { miniatura: r.miniatura } : {}), bytes: r.bytes });
        if (tipo) doc.recurso.tipo = tipo;
        if (!guardarDocumento(doc)) bien++;
      } catch (e) {
        // Sin sitio, las siguientes tampoco caben: se para aquí (el aviso ya ha salido)
        if (e instanceof CuotaLlena) break;
        avisar(`No se pudo leer «${f.name}»`);
      }
      setImportando({ hecho: k + 1, total: imgs.length });
    }
    setImportando(null);
    mirarUso();
    if (bien) avisar(bien === 1 ? 'Imagen importada' : `${bien} imágenes importadas`);
  };

  const soltar = (e: DragEvent) => {
    e.preventDefault();
    setEncima(false);
    if (esDm && !importando) void importar([...e.dataTransfer.files]);
  };

  return (
    <main
      className={`recursos ${encima ? 'encima' : ''}`}
      onDragOver={esDm ? (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setEncima(true); } } : undefined}
      onDragLeave={esDm ? (e) => { if (e.currentTarget === e.target) setEncima(false); } : undefined}
      onDrop={esDm ? soltar : undefined}
    >
      <header className="panel bib-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={UI.mapa} />
          <div>
            <h1>Recursos</h1>
            <span>{todos.length} {todos.length === 1 ? 'imagen' : 'imágenes'}{esDm ? '' : todos.length === 1 ? ' compartida contigo' : ' compartidas contigo'}</span>
          </div>
        </div>
        <div className="bib-filtros">
          <div className="chips" role="radiogroup" aria-label="Tipo">
            <button type="button" role="radio" aria-checked={!tipo} className={`chip ${!tipo ? 'on' : ''}`} onClick={() => setTipo(null)}>Todos</button>
            {TIPOS_RECURSO.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={tipo === t.id} className={`chip ${tipo === t.id ? 'on' : ''}`} onClick={() => setTipo(tipo === t.id ? null : t.id)}>{t.plural}</button>
            ))}
          </div>
          {esDm && (
            <button type="button" className="btn pri en-btn" disabled={!!importando} onClick={() => archivo.current?.click()}>
              <Icono d={UI.mas} />{importando ? `Importando ${importando.hecho} de ${importando.total}…` : 'Importar imágenes'}
            </button>
          )}
          <input ref={archivo} type="file" accept="image/*" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void importar(f); }} />
        </div>
      </header>

      {etiquetas.length > 0 && (
        <div className="rc-etiquetas chips" role="radiogroup" aria-label="Etiqueta">
          {etiquetas.slice(0, 16).map((x) => (
            <button key={x.etiqueta} type="button" role="radio" aria-checked={etiqueta === x.etiqueta} className={`chip ${etiqueta === x.etiqueta ? 'on' : ''}`} onClick={() => setEtiqueta(etiqueta === x.etiqueta ? null : x.etiqueta)}>
              {x.etiqueta} <small>{x.n}</small>
            </button>
          ))}
        </div>
      )}

      <div className={`rc-cuerpo ${actual ? 'con-detalle' : ''}`}>
        <section className="panel rc-lista" aria-label="Imágenes">
          <Esquinas />
          {cuota && <p className={`rc-cuota ${cuota.nivel}`} title={`${cuota.pct} %`}><span style={{ width: `${Math.min(100, cuota.pct)}%` }} />{cuota.texto}</p>}
          {esDm && local && <p className="rc-aviso">Sin servidor, las imágenes se guardan dentro de la campaña, en este navegador: caben pocas. Los mapas se guardan más pequeños.</p>}
          {lista.length ? porCarpetas(lista).map((g) => (
            <section key={g.carpeta ?? '—'} className="rc-carpeta">
              <h2>{g.carpeta ?? 'Sin carpeta'}</h2>
              <ul className="rc-rejilla">
                {(g.docs as DocRecurso[]).map((d) => (
                  <li key={d.id}>
                    <button type="button" className={`rc-carta ${abierto === d.id ? 'on' : ''}`} onClick={() => setAbierto(abierto === d.id ? null : d.id)}>
                      <img src={d.recurso.miniatura ?? d.imagenUrl} alt="" loading="lazy" />
                      <span className="rc-nombre">{d.titulo}</span>
                      <small>{TIPOS_RECURSO.find((t) => t.id === d.recurso.tipo)?.texto}{esDm ? ` · ${textoCompartido(d, estado.personajes)}` : ''}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )) : (
            <div className="rc-vacio">
              <Icono d={UI.mapa} size={48} />
              <p>{todos.length ? 'Nada coincide con los filtros.' : esDm ? 'Aún no hay imágenes. Importa mapas, fichas y retratos con el botón o suéltalos aquí.' : 'El DM aún no ha compartido ninguna imagen contigo.'}</p>
            </div>
          )}
        </section>

        {actual && <Detalle key={actual.id} d={actual} onCerrar={() => setAbierto(null)} />}
      </div>
      {encima && <div className="rc-soltar" aria-hidden="true"><Icono d={UI.mapa} size={64} /><span>Suelta las imágenes para importarlas</span></div>}
    </main>
  );
}

function textoCompartido(d: DocRecurso, pjs: { id: string; nombre: string }[]): string {
  if (d.compartido === 'todos' || esMapa(d)) return 'todos';
  if (d.compartido === 'nadie') return 'solo DM';
  const n = d.compartido.map((id) => primerNombre(pjs.find((p) => p.id === id)?.nombre ?? '?'));
  return n.length > 2 ? `${n.length} personajes` : n.join(', ');
}

/** La imagen en grande y, para el DM, sus datos. */
function Detalle({ d, onCerrar }: { d: DocRecurso; onCerrar: () => void }) {
  const { estado, rol, guardarDocumento, borrarDocumento } = useCofre();
  const avisar = useAvisar();
  const esDm = rol?.tipo === 'dm';
  const [titulo, setTitulo] = useState(d.titulo);
  const [tipo, setTipo] = useState(d.recurso.tipo);
  const [carpeta, setCarpeta] = useState(d.carpeta ?? '');
  const [etiquetas, setEtiquetas] = useState((d.recurso.etiquetas ?? []).join(', '));
  const [compartido, setCompartido] = useState(d.compartido);
  const [modo, setModo] = useState<'dpi' | 'casillas'>('casillas');
  const [rejilla, setRejilla] = useState(d.recurso.pxCasilla ? String(Math.round((d.recurso.ancho / d.recurso.pxCasilla) * 100) / 100) : '');
  const [borrar, setBorrar] = useState(false);
  // Cerrar con cambios sin guardar pregunta antes; lo guardado pasa a ser el punto de partida
  const formulario = { titulo, tipo, carpeta, etiquetas, compartido, modo, rejilla };
  const [guardado, setGuardado] = useState(formulario);
  const cerrar = useCerrarSinPerder(formulario, onCerrar, guardado);
  const carpetas = [...new Set((estado.documentos ?? []).filter(esRecurso).map((x) => x.carpeta).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b, 'es'));
  const lista = Array.isArray(compartido) ? compartido : [];
  const n = Number(rejilla.replace(',', '.'));
  const pxCasilla = rejilla.trim() ? pxCasillaDe(d.recurso, modo === 'dpi' ? { dpi: n } : { casillasAncho: n }) : null;
  const medidas = pxCasilla ? textoMedidas({ ...d.recurso, pxCasilla }) : null;

  const guardar = () => {
    const { pxCasilla: _p, etiquetas: _e, ...resto } = d.recurso;
    const et = leerEtiquetas(etiquetas);
    const m = guardarDocumento({
      ...d, titulo, carpeta, compartido: Array.isArray(compartido) && !compartido.length ? 'nadie' : compartido,
      recurso: { ...resto, tipo, ...(tipo === 'mapa' && pxCasilla ? { pxCasilla } : {}), ...(et.length ? { etiquetas: et } : {}) },
    });
    if (!m) { avisar(`«${titulo.trim()}» guardado`); setGuardado(formulario); }
  };

  return (
    <aside className="panel rc-detalle" aria-label={d.titulo}>
      <Esquinas />
      <header className="rc-det-cab">
        <h2>{d.titulo}</h2>
        <button type="button" className="ibtn" aria-label="Cerrar" onClick={cerrar}><Icono d={UI.cruz} /></button>
      </header>
      <a className="rc-grande" href={d.imagenUrl} target="_blank" rel="noreferrer" title="Abrir en grande"><img src={d.imagenUrl} alt={d.titulo} /></a>
      <p className="rc-datos">
        <span>{d.recurso.ancho} × {d.recurso.alto} px{d.recurso.anchoOriginal ? ` (el original medía ${d.recurso.anchoOriginal} de ancho)` : ''}</span>
        {d.recurso.tipo === 'mapa' && textoMedidas(d.recurso) && <b>{textoMedidas(d.recurso)}</b>}
      </p>
      {esDm && (
        <div className="rc-editor">
          <label className="di-campo"><span>Nombre</span><input type="text" maxLength={120} value={titulo} onChange={(e) => setTitulo(e.target.value)} /></label>
          <div className="di-campo">
            <span>Tipo</span>
            <div className="chips" role="radiogroup" aria-label="Tipo de recurso">
              {TIPOS_RECURSO.map((t) => <button key={t.id} type="button" role="radio" aria-checked={tipo === t.id} className={`chip ${tipo === t.id ? 'on' : ''}`} onClick={() => setTipo(t.id)}>{t.texto}</button>)}
            </div>
          </div>
          {tipo === 'mapa' && (
            <div className="di-campo">
              <span>Cuadrícula (casillas de {PIES_CASILLA} pies)</span>
              <div className="rc-rejilla-ed">
                <div className="chips" role="radiogroup" aria-label="Cómo medirla">
                  <button type="button" role="radio" aria-checked={modo === 'casillas'} className={`chip ${modo === 'casillas' ? 'on' : ''}`} onClick={() => { setModo('casillas'); setRejilla(''); }}>Casillas de ancho</button>
                  <button type="button" role="radio" aria-checked={modo === 'dpi'} className={`chip ${modo === 'dpi' ? 'on' : ''}`} onClick={() => { setModo('dpi'); setRejilla(''); }}>Píxeles por casilla</button>
                </div>
                <input type="text" inputMode="decimal" className="rc-num" value={rejilla} placeholder={modo === 'dpi' ? '70' : '30'} onChange={(e) => setRejilla(e.target.value)} aria-label={modo === 'dpi' ? 'Píxeles por casilla en el archivo original' : 'Casillas de ancho'} />
              </div>
              <small className="rc-ayuda">{medidas ?? (modo === 'dpi' ? 'Los del archivo original (su «DPI» en otras mesas virtuales).' : 'Cuenta las casillas de lado a lado del mapa.')}</small>
            </div>
          )}
          <label className="di-campo">
            <span>Carpeta</span>
            <CampoLista type="text" opciones={carpetas} maxLength={60} value={carpeta} placeholder="Mazmorras, PNJ, Pueblo… (opcional)" onChange={(e) => setCarpeta(e.target.value)} />
          </label>
          <label className="di-campo"><span>Etiquetas, separadas por comas</span><input type="text" value={etiquetas} placeholder="bosque, noche, interior…" onChange={(e) => setEtiquetas(e.target.value)} /></label>
          {tipo === 'mapa' ? (
            <p className="di-campo rc-nota">Los mapas los ve siempre toda la party: son el fondo de las escenas del tablero.</p>
          ) : (
          <div className="di-campo">
            <span>Quién la ve, además de ti</span>
            <div className="chips" role="radiogroup" aria-label="Quién la ve">
              <button type="button" role="radio" aria-checked={compartido === 'todos'} className={`chip ${compartido === 'todos' ? 'on' : ''}`} onClick={() => setCompartido('todos')}>Toda la party</button>
              <button type="button" role="radio" aria-checked={Array.isArray(compartido)} className={`chip ${Array.isArray(compartido) ? 'on' : ''}`} onClick={() => setCompartido(lista)}>Algunos</button>
              <button type="button" role="radio" aria-checked={compartido === 'nadie'} className={`chip ${compartido === 'nadie' ? 'on' : ''}`} onClick={() => setCompartido('nadie')}>Nadie</button>
            </div>
            {Array.isArray(compartido) && (
              <div className="di-pjs">
                {estado.personajes.map((p) => (
                  <label key={p.id} className="en-check">
                    <input type="checkbox" checked={lista.includes(p.id)} onChange={() => setCompartido(lista.includes(p.id) ? lista.filter((x) => x !== p.id) : [...lista, p.id])} />{p.nombre}
                  </label>
                ))}
              </div>
            )}
          </div>
          )}
          <div className="acciones">
            {borrar ? (
              <>
                <span className="di-borrar-q">¿Borrarla para siempre?</span>
                <button type="button" className="btn sec" onClick={() => setBorrar(false)}>No</button>
                <button type="button" className="btn peligro-sec" onClick={() => { if (!borrarDocumento(d.id)) onCerrar(); }}>Sí, borrar</button>
              </>
            ) : <button type="button" className="btn peligro-sec" onClick={() => setBorrar(true)}><Icono d={UI.papelera} size={14} />Borrar</button>}
            <span className="di-hueco" />
            <button type="button" className="btn pri" disabled={!titulo.trim() || (tipo === 'mapa' && !!rejilla.trim() && !pxCasilla)} onClick={guardar}>Guardar</button>
          </div>
        </div>
      )}
    </aside>
  );
}
