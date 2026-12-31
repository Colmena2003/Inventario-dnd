// El diario (herramienta «diario», docs/vtt/ANALISIS.md A4.1), en el cofre: las notas de la party y los documentos del
// DM, por carpetas. A la izquierda, la lista; a la derecha, el documento. El DM escribe y decide con quién compartir cada
// uno (toda la party, algunos personajes o nadie). Los jugadores leen lo que es para ellos y apuntan sus notas, para
// ellos o para toda la party (diario.ts). Con tablas, lo que no es para un jugador no le llega.

import { useEffect, useState } from 'react';
import { COMPARTIR_NOTA, compartidoNota, notaNueva, porCarpetas, puedeEditarDocumento, puedeVerDocumento, TEXTO_MAX, TITULO_MAX } from '../domain/diario';
import { ESTILO_DM, estiloDe, QUIEN_DM, total } from '../domain/dados';
import { leerTabla, textoDeTabla, tirarEnTabla } from '../domain/tablasAleatorias';
import { DADOS } from './iconosJuego';
import { primerNombre } from '../domain/reglas';
import type { Documento } from '../domain/tipos';
import { useCofre, useTiradas } from '../store/cofre';
import { useAvisar } from './avisos';
import { ICONOS } from './iconosJuego';
import { UI } from './iconos';
import { Esquinas, Icono, PantallaVacia } from './piezas';
import { preguntar } from './preguntar';
import { CampoLista } from './CampoLista';

const nuevoDoc = (): Documento => ({ id: crypto.randomUUID(), titulo: '', texto: '', compartido: 'nadie', creado: 0, actualizado: 0 });

/** Lo que se está escribiendo sin guardar: si se va a otra pantalla y se vuelve, sigue ahí. `quien`, la campaña y quién escribe.
 *  También se guarda en este navegador: al recargar o cerrar la pestaña sin querer, la nota a medias vuelve (auditoría
 *  2026-12-31; antes se perdía todo lo escrito). */
interface AMedias { quien: string; inicial: Documento; d: Documento; esTabla: boolean; filas: string; dado: string }
const CLAVE_A_MEDIAS = 'cofre:diario-a-medias';
function leerAMedias(): AMedias | null {
  try { const s = localStorage.getItem(CLAVE_A_MEDIAS); const x = s ? JSON.parse(s) as AMedias : null; return x?.quien && x.inicial?.id && x.d ? x : null; } catch { return null; }
}
let aMedias: AMedias | null = leerAMedias();
function ponerAMedias(x: AMedias | null) {
  aMedias = x;
  try { if (x) localStorage.setItem(CLAVE_A_MEDIAS, JSON.stringify(x)); else localStorage.removeItem(CLAVE_A_MEDIAS); } catch { /* sin almacenamiento o lleno: queda en memoria */ }
}

/** `abrir`: la página que se abre al entrar (desde el tablero de investigación). */
export function Diario({ busqueda, abrir }: { busqueda: string; abrir?: string }) {
  const { estado, rol, sync } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const mios = rol?.tipo === 'jugador' ? [rol.personajeId] : [];
  const [ver, setVer] = useState<string | null>(abrir ?? null);
  const quien = `${sync.activa?.id ?? ''}:${esDm ? 'dm' : mios[0] ?? ''}`;
  const [editando, setEditando] = useState<Documento | null>(() => (!abrir && aMedias?.quien === quien ? aMedias.inicial : null));
  /** Abrir otra página con una a medio escribir: se pregunta antes de perderla. */
  const dejar = async (seguir: () => void) => {
    if (editando && aMedias && !(await preguntar({ titulo: '¿Dejarlo sin guardar?', texto: `Lo que has cambiado en «${aMedias.d.titulo.trim() || 'Sin título'}» se pierde.`, confirmar: 'Dejarlo sin guardar', cancelar: 'Seguir escribiendo' }))) return;
    ponerAMedias(null);
    seguir();
  };
  const q = busqueda.trim().toLocaleLowerCase('es');
  // Los recursos (mapas, fichas, retratos) van en su biblioteca (Recursos.tsx)
  const docs = (estado.documentos ?? [])
    .filter((d) => !d.recurso && puedeVerDocumento(d, esDm, mios))
    .filter((d) => !q || d.titulo.toLocaleLowerCase('es').includes(q) || d.texto.toLocaleLowerCase('es').includes(q));
  const actual = docs.find((d) => d.id === ver) ?? (editando ? null : docs[0]);
  const pj = rol?.tipo === 'jugador' ? rol.personajeId : null;
  const escribe = esDm || !!pj;
  const nuevo = () => void dejar(() => setEditando(pj ? notaNueva(pj, crypto.randomUUID()) : nuevoDoc()));
  const autor = (d: Documento) => (d.autor ? primerNombre(estado.personajes.find((p) => p.id === d.autor)?.nombre ?? '?') : null);

  return (
    <main className="diario">
      <header className="panel bib-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={ICONOS.scroll} />
          <div>
            <h1>Diario de la party</h1>
            <span>{docs.length} {docs.length === 1 ? 'página' : 'páginas'} · {esDm ? 'tus documentos y las notas de los jugadores' : 'tus notas, las de la party y lo que el DM comparte contigo'}</span>
          </div>
        </div>
        {escribe && (
          <div className="bib-filtros">
            <button type="button" className="btn pri en-btn" onClick={nuevo}><Icono d={UI.mas} />{esDm ? 'Nuevo documento' : 'Nueva nota'}</button>
          </div>
        )}
      </header>

      {!docs.length && !q && !editando ? (
        <PantallaVacia icono={ICONOS.scroll} titulo="El diario está en blanco" accion={escribe && { texto: esDm ? 'Escribir el primero' : 'Escribir la primera nota', hacer: nuevo }}>
          {esDm ? 'Escribe el primer documento (un lugar, un PNJ, una carta…) y elige quién lo ve.' : 'Aquí van tus notas, las de la party y lo que el DM comparta contigo: una pista, un nombre, lo que os ha contado alguien…'}
        </PantallaVacia>
      ) : <div className="di-cuerpo">
        <nav className="panel di-lista" aria-label="Documentos">
          <Esquinas />
          {docs.length ? porCarpetas(docs).map((g) => (
            <section key={g.carpeta ?? '—'} className="di-carpeta">
              <h2>{g.carpeta ?? 'Sin carpeta'}</h2>
              <ul>
                {g.docs.map((d) => (
                  <li key={d.id}>
                    <button type="button" className={`di-item ${actual?.id === d.id && !editando ? 'on' : ''}`} onClick={() => void dejar(() => { setVer(d.id); setEditando(null); })}>
                      <span title={d.titulo}>{d.titulo}</span>
                      {d.autor && <small className="di-autor">{autor(d)}</small>}
                      {(esDm || (pj && d.autor === pj)) && <small className={`di-comp ${Array.isArray(d.compartido) ? 'algunos' : d.compartido}`}>{textoCompartido(d, estado.personajes, false, !!d.autor)}</small>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )) : (
            <p className="en-vacio">{q ? 'Nada coincide con la búsqueda.' : 'Aún no hay nada guardado.'}</p>
          )}
        </nav>

        <article className="panel di-doc">
          <Esquinas />
          {editando ? (
            <Editor key={editando.id} inicial={editando} quien={quien} pj={pj} onCerrar={(id) => { ponerAMedias(null); setEditando(null); if (id) setVer(id); }} />
          ) : actual ? (
            <>
              <header className="di-doc-cab">
                <div>
                  {actual.carpeta && <small>{actual.carpeta}</small>}
                  <h2>{actual.titulo}</h2>
                  {actual.autor && <small className="di-firma">Nota de {autor(actual)}</small>}
                </div>
                {puedeEditarDocumento(actual, rol) && <button type="button" className="pbtn" onClick={() => { ponerAMedias(null); setEditando(actual); }}><Icono d={UI.lapiz} />Editar</button>}
              </header>
              {(esDm || (pj && actual.autor === pj)) && <p className="di-para">Lo ven: {textoCompartido(actual, estado.personajes, true, !!actual.autor)}</p>}
              {actual.imagenUrl && <img className="di-imagen" src={actual.imagenUrl} alt="" />}
              {actual.tabla && <VerTabla d={actual} />}
              {(actual.texto || !actual.tabla) && <div className="di-texto">{actual.texto || <em>Sin texto.</em>}</div>}
            </>
          ) : (
            <p className="en-vacio">Elige un documento de la lista.</p>
          )}
        </article>
      </div>}
    </main>
  );
}

/** La tabla aleatoria de un documento: sus filas y el botón para tirar (al registro; en privado si no es para todos). */
function VerTabla({ d }: { d: Documento }) {
  const { estado, rol, tirarYAnotar } = useCofre();
  const { registroLocal } = useTiradas();
  const t = d.tabla!;
  // Lo último que ha salido en esta tabla, del registro (el de todos o, si fue en privado, el de este navegador)
  const motivo = `${d.titulo} · tabla`.slice(0, 120);
  const ultimaEntrada = [...(estado.registro ?? []), ...registroLocal]
    .filter((x) => x.tipo === 'tirada' && x.tirada.motivo === motivo).sort((a, b) => b.fecha - a.fecha)[0];
  const ultima = ultimaEntrada?.tipo === 'tirada' ? total(ultimaEntrada.tirada) : null;
  const pj = rol?.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId) : undefined;
  const puede = rol?.tipo === 'dm' || !!pj;
  const tirar = async () => {
    const quien = pj ? { quien: pj.id, nombre: primerNombre(pj.nombre), estilo: estiloDe(pj) } : { quien: QUIEN_DM, nombre: 'DM', estilo: ESTILO_DM };
    const r = tirarEnTabla(t, d.titulo, { ...quien, ...(d.compartido !== 'todos' ? { privada: true } : {}) });
    if (!r) return;
    await tirarYAnotar(r.tirada, { nota: r.texto });
  };
  return (
    <div className="di-tabla">
      <table>
        <thead><tr><th>{t.dado}</th><th>Resultado</th></tr></thead>
        <tbody>
          {t.filas.map((f) => (
            <tr key={f.desde} className={ultima !== null && ultima >= f.desde && ultima <= f.hasta ? 'salio' : ''}>
              <td>{f.desde === f.hasta ? f.desde : `${f.desde}–${f.hasta}`}</td><td>{f.texto}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {ultima !== null && <p className="di-ultima">Lo último que ha salido: <b>{ultima}</b>{ultimaEntrada?.tipo === 'tirada' && ultimaEntrada.nota ? `, ${ultimaEntrada.nota}` : ''}</p>}
      {puede && (
        <button type="button" className="btn pri en-btn" onClick={() => void tirar()}>
          <Icono d={DADOS.d20} />Tirar {t.dado}{d.compartido !== 'todos' ? ' (en privado)' : ''}
        </button>
      )}
    </div>
  );
}

function textoCompartido(d: Documento, pjs: { id: string; nombre: string }[], largo = false, nota = false): string {
  if (d.compartido === 'todos') return largo ? 'toda la party' : 'Todos';
  // Una nota de un jugador solo para él
  if (nota && Array.isArray(d.compartido) && d.compartido.length === 1 && d.compartido[0] === d.autor) return largo ? 'solo quien la escribió (y el DM)' : 'Privada';
  if (d.compartido === 'nadie') return largo ? 'solo tú (el DM)' : 'Solo DM';
  const nombres = d.compartido.map((id) => primerNombre(pjs.find((p) => p.id === id)?.nombre ?? '?'));
  return largo ? nombres.join(', ') : nombres.length > 2 ? `${nombres.length} personajes` : nombres.join(', ');
}

/** El formulario del DM (documentos) y de los jugadores (sus notas: `pj`). */
function Editor({ inicial, quien, pj, onCerrar }: { inicial: Documento; quien: string; pj: string | null; onCerrar: (id?: string) => void }) {
  const { estado, guardarDocumento, borrarDocumento, prepararImagen } = useCofre();
  const avisar = useAvisar();
  const [antes] = useState(() => (aMedias?.quien === quien && aMedias.inicial.id === inicial.id ? aMedias : null));
  const [d, setD] = useState<Documento>(antes?.d ?? inicial);
  const [subiendo, setSubiendo] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const [esTabla, setEsTabla] = useState(antes?.esTabla ?? !!inicial.tabla);
  const deInicio = inicial.tabla ? textoDeTabla(inicial.tabla) : '';
  const [filas, setFilas] = useState(antes?.filas ?? deInicio);
  const [dado, setDado] = useState(antes?.dado ?? inicial.tabla?.dado ?? '');
  useEffect(() => {
    const igual = JSON.stringify([d, esTabla, filas, dado]) === JSON.stringify([inicial, !!inicial.tabla, deInicio, inicial.tabla?.dado ?? '']);
    ponerAMedias(igual ? null : { quien, inicial, d, esTabla, filas, dado });
  }, [quien, inicial, deInicio, d, esTabla, filas, dado]);
  const [errTabla, setErrTabla] = useState<string | null>(null);
  const existe = (estado.documentos ?? []).some((x) => x.id === inicial.id);
  const carpetas = [...new Set((estado.documentos ?? []).filter((x) => !x.recurso).map((x) => x.carpeta).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b, 'es'));
  const lista = Array.isArray(d.compartido) ? d.compartido.filter((id) => estado.personajes.some((p) => p.id === id)) : [];
  const poner = (c: Partial<Documento>) => setD((x) => ({ ...x, ...c }));
  const conmutar = (id: string) => {
    const s = new Set(lista);
    if (s.has(id)) s.delete(id); else s.add(id);
    poner({ compartido: s.size ? [...s] : 'nadie' });
  };
  const imagen = async (f: File | undefined) => {
    if (!f) return;
    setSubiendo(true);
    try { poner({ imagenUrl: await prepararImagen(f, 1600) }); } finally { setSubiendo(false); }
  };
  const guardar = () => {
    let tabla: Documento['tabla'];
    if (esTabla) {
      const t = leerTabla(filas, dado);
      if (!t.ok) { setErrTabla(t.motivo); return; }
      tabla = t.tabla;
    }
    const { tabla: _vieja, ...sinTabla } = d;
    // La nota de un jugador va tal cual (para él o para todos); la lista del DM, sin personajes que ya no están
    const compartido = pj ? d.compartido : Array.isArray(d.compartido) ? (lista.length ? lista : 'nadie') : d.compartido;
    const m = guardarDocumento({ ...sinTabla, ...(tabla ? { tabla } : {}), compartido });
    if (m) return;
    avisar(`«${d.titulo.trim()}» guardado`);
    onCerrar(d.id);
  };
  return (
    <div className="di-editor">
      <label className="di-campo">
        <span>Título</span>
        <input type="text" maxLength={TITULO_MAX} value={d.titulo} autoFocus placeholder={pj ? 'Pistas del templo, Lo que dijo el posadero…' : 'Phandalin, Carta de Gundren, Sesión 12…'} onChange={(e) => poner({ titulo: e.target.value })} />
      </label>
      <label className="di-campo">
        <span>Carpeta</span>
        <CampoLista type="text" opciones={carpetas} maxLength={60} value={d.carpeta ?? ''} placeholder="Lugares, PNJ, Cartas… (opcional)" onChange={(e) => poner({ carpeta: e.target.value })} />
      </label>
      {pj ? (
        <div className="di-campo">
          <span>Quién la ve <small>(el DM ve todo el diario)</small></span>
          <div className="chips" role="radiogroup" aria-label="Quién la ve">
            {COMPARTIR_NOTA.map((o) => {
              const on = o.id === 'todos' ? d.compartido === 'todos' : d.compartido !== 'todos';
              return <button key={o.id} type="button" role="radio" aria-checked={on} className={`chip ${on ? 'on' : ''}`} onClick={() => poner({ compartido: compartidoNota(pj, o.id) })}>{o.texto}</button>;
            })}
          </div>
        </div>
      ) : (
      <div className="di-campo">
        <span>Quién lo ve, además de ti</span>
        <div className="chips" role="radiogroup" aria-label="Quién lo ve">
          <button type="button" role="radio" aria-checked={d.compartido === 'todos'} className={`chip ${d.compartido === 'todos' ? 'on' : ''}`} onClick={() => poner({ compartido: 'todos' })}>Toda la party</button>
          <button type="button" role="radio" aria-checked={Array.isArray(d.compartido)} className={`chip ${Array.isArray(d.compartido) ? 'on' : ''}`} onClick={() => poner({ compartido: lista.length ? lista : [] })}>Algunos</button>
          <button type="button" role="radio" aria-checked={d.compartido === 'nadie'} className={`chip ${d.compartido === 'nadie' ? 'on' : ''}`} onClick={() => poner({ compartido: 'nadie' })}>Nadie</button>
        </div>
        {Array.isArray(d.compartido) && (
          <div className="di-pjs">
            {estado.personajes.map((p) => (
              <label key={p.id} className="en-check"><input type="checkbox" checked={lista.includes(p.id)} onChange={() => conmutar(p.id)} />{p.nombre}</label>
            ))}
          </div>
        )}
      </div>
      )}
      <div className="di-campo">
        <span>Imagen</span>
        <div className="di-img-acc">
          {d.imagenUrl && <img src={d.imagenUrl} alt="" />}
          <label className="pbtn"><Icono d={UI.camara} />{subiendo ? 'Subiendo…' : d.imagenUrl ? 'Cambiar' : 'Subir una imagen'}
            <input type="file" accept="image/*" hidden onChange={(e) => { void imagen(e.target.files?.[0]); e.target.value = ''; }} />
          </label>
          {d.imagenUrl && <button type="button" className="pbtn" onClick={() => poner({ imagenUrl: undefined })}><Icono d={UI.papelera} />Quitar</button>}
        </div>
      </div>
      <label className="en-check di-es-tabla">
        <input type="checkbox" checked={esTabla} onChange={(e) => { setEsTabla(e.target.checked); setErrTabla(null); }} />
        Es una tabla aleatoria (botín, encuentros, nombres…)
      </label>
      {esTabla && (
        <div className="di-campo">
          <span>Filas: una por línea, con su número o su rango («1-2 Goblins») o sin números (se numeran solas)</span>
          <div className="di-tabla-ed">
            <textarea value={filas} placeholder={'1-2 Una patrulla de goblins\n3 Un oso lechuza\n4-6 Nada'} onChange={(e) => { setFilas(e.target.value); setErrTabla(null); }} />
            <label className="di-dado"><span>Dado</span><input type="text" value={dado} placeholder="solo" onChange={(e) => { setDado(e.target.value); setErrTabla(null); }} /></label>
          </div>
          {errTabla && <span className="ed-error" role="alert">{errTabla}</span>}
        </div>
      )}
      <label className="di-campo di-campo-texto">
        <span>{esTabla ? 'Notas' : 'Texto'} <small>{d.texto.length}/{TEXTO_MAX}</small></span>
        <textarea maxLength={TEXTO_MAX} value={d.texto} onChange={(e) => poner({ texto: e.target.value })} />
      </label>
      <div className="acciones">
        {existe && (borrar ? (
          <>
            <span className="di-borrar-q">¿Borrarlo para siempre?</span>
            <button type="button" className="btn sec" onClick={() => setBorrar(false)}>No</button>
            <button type="button" className="btn peligro-sec" onClick={() => { if (!borrarDocumento(d.id)) onCerrar(); }}>Sí, borrar</button>
          </>
        ) : <button type="button" className="btn peligro-sec" onClick={() => setBorrar(true)}><Icono d={UI.papelera} size={14} />Borrar</button>)}
        <span className="di-hueco" />
        <button type="button" className="btn sec" onClick={() => onCerrar()}>Cancelar</button>
        <button type="button" className="btn pri" disabled={!d.titulo.trim() || subiendo} onClick={guardar}>Guardar</button>
      </div>
    </div>
  );
}
