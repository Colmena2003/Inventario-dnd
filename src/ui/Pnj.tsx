// PNJ del Máster (domain/pnj.ts): personajes no jugadores hechos con el creador de personajes o a mano, con la ficha y
// sin entrar en la party. Una herramienta del Máster en la Mesa (ui/mesa/Mesa.tsx). Las cartas y la ficha usan los
// estilos del bestiario, y los números salen de `criaturaDePersonaje`: lo mismo que se lleva al bestiario si el PNJ
// acaba siendo un enemigo.
import { lazy, Suspense, useEffect, useState } from 'react';
import { TIPOS_HABILIDAD } from '../domain/bestiario';
import { CARACTERISTICAS } from '../domain/catalogo';
import { criaturaDePersonaje, lineaClases, pnjAMano, pnjDelCreador } from '../domain/pnj';
import { conSigno, modificador } from '../domain/reglas';
import { useCofre } from '../store/cofre';
import { borrarPnj, guardarPnj, leerPnj, listarPnj, type FilaPnj, type NombrePnj } from '../store/pnj';
import type { CampanaActiva } from '../store/sesion';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import type { DestinoCreador } from './creador/Creador';
import type { DestinoEditorPj } from './EditorPersonaje';
import { useEscape } from './Dialogos';
import { CosteConIcono } from './IconoAccion';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';
import '../styles/pnj.css';

const Creador = lazy(() => import('./creador/Creador').then((m) => ({ default: m.Creador })));
const EditorFicha = lazy(() => import('./EditorPersonaje').then((m) => ({ default: m.Editor })));

export const mensajePnj = (err: unknown) => {
  if (err && typeof err === 'object' && 'code' in err) {
    if (err.code === 'PGRST205' || err.code === '42P01') return 'Falta crear la tabla de PNJ en Supabase (supabase/13-pnj.sql).';
    if (err.code === '42501') return 'El servidor no te deja ver los PNJ: solo el Máster de la campaña.';
  }
  return err && typeof err === 'object' && 'message' in err ? String(err.message) : 'No se pudo conectar con los PNJ.';
};

const normal = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const subtituloDe = (x: Pick<NombrePnj, 'raza' | 'clases'>) => [x.raza, x.clases?.length ? lineaClases({ clases: x.clases } as never) : ''].filter(Boolean).join(' · ');

export function Pnj({ busqueda = '' }: { busqueda?: string }) {
  const { sync } = useCofre();
  const activa = sync.activa;
  if (!activa) return <main className="bestiario"><div className="bib-vacia"><h2>Sin campaña</h2><p>Abre una campaña para ver sus PNJ.</p></div></main>;
  return <ListaPnj key={`${activa.local ? 'local' : 'nube'}:${activa.id}`} campana={activa} busqueda={busqueda} />;
}

function ListaPnj({ campana, busqueda }: { campana: CampanaActiva; busqueda: string }) {
  const { estado } = useCofre();
  const avisar = useAvisar();
  const [lista, setLista] = useState<NombrePnj[]>();
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);
  const [ver, setVer] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [aMano, setAMano] = useState(false);
  const recargar = () => setIntento((n) => n + 1);
  useEffect(() => {
    let vivo = true;
    setError('');
    listarPnj(campana).then((d) => { if (vivo) setLista(d); }).catch((err) => { if (vivo) setError(mensajePnj(err)); });
    return () => { vivo = false; };
  }, [campana, intento]);

  const q = normal(busqueda);
  const vistos = (lista ?? []).filter((x) => !q || normal(x.nombre).includes(q) || normal(subtituloDe(x)).includes(q));
  const nuevo: DestinoCreador = {
    titulo: 'Nuevo PNJ', accion: 'Guardar PNJ',
    guardar: async (b, cat) => {
      const id = crypto.randomUUID();
      const f = pnjDelCreador(estado, b, cat, id);
      await guardarPnj(campana, id, f);
      avisar(`${f.nombre} está entre tus PNJ`);
      recargar();
      setVer(id);
    },
  };
  const nuevoAMano: DestinoEditorPj = {
    titulo: 'Nuevo PNJ', accion: 'Guardar PNJ',
    guardar: async (p) => {
      const id = crypto.randomUUID();
      const r = pnjAMano(estado, p, id);
      if ('motivo' in r) return r.motivo;
      await guardarPnj(campana, id, r.ficha);
      avisar(`${r.ficha.nombre} está entre tus PNJ`);
      recargar();
      setVer(id);
      return null;
    },
  };

  return (
    <main className="bestiario pnj">
      <header className="panel bib-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={UI.persona} />
          <div>
            <h1>Personajes no jugadores</h1>
            <span>{lista ? `${lista.length} PNJ · ` : ''}con su ficha completa · solo los ves tú</span>
          </div>
        </div>
        <div className="bib-filtros">
          <button type="button" className="btn sec cr-nueva" title="Raza, clase, conjuros y equipo paso a paso, como un personaje de la party" onClick={() => setCreando(true)}>
            <Icono d={UI.persona} />Con el asistente
          </button>
          <button type="button" className="btn pri cr-nueva" title="La ficha a mano, sin compendio: para el PNJ que no sigue las reglas de clase" onClick={() => setAMano(true)}>
            <Icono d={UI.mas} />Nuevo PNJ
          </button>
        </div>
      </header>

      {error ? (
        <div className="bib-vacia"><h2>No se han podido cargar</h2><p role="alert">{error}</p><button type="button" className="btn sec" onClick={recargar}>Reintentar</button></div>
      ) : !lista ? (
        <div className="bib-vacia"><p>Cargando PNJ…</p></div>
      ) : vistos.length === 0 ? (
        <div className="bib-vacia">
          <h2>{lista.length ? 'Ninguno coincide' : 'Aún no hay PNJ'}</h2>
          <p>{lista.length ? 'Busca otro nombre, raza o clase.' : 'La tabernera, el capitán de la guardia, el mago rival: créalos con el asistente, como un personaje, o rellena su ficha a mano. Tendrás su ficha calculada sin que entren en la party.'}</p>
        </div>
      ) : (
        <ul className="cr-rejilla" aria-label="PNJ">
          {vistos.map((x) => (
            <li key={x.id}>
              <button type="button" className="cr-carta pnj-carta" onClick={() => setVer(x.id)}>
                <span className="cr-arte">{x.imagenUrl ? <img src={x.imagenUrl} alt="" /> : <Icono d={UI.persona} />}</span>
                <span className="cr-nombre">{x.nombre}</span>
                <span className="cr-sub">{subtituloDe(x) || 'Sin clase'}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {creando && (
        <Capa><Suspense fallback={null}>
          <Creador destino={nuevo} onCerrar={() => setCreando(false)} onAviso={avisar} />
        </Suspense></Capa>
      )}
      {aMano && (
        <Capa><Suspense fallback={null}>
          <EditorFicha destino={nuevoAMano} onCerrar={() => setAMano(false)} onAviso={avisar} />
        </Suspense></Capa>
      )}
      {ver && !creando && !aMano &&<FichaPnjVentana key={ver} campana={campana} id={ver} onCerrar={() => setVer(null)} onCambio={recargar} />}
    </main>
  );
}

function FichaPnjVentana({ campana, id, onCerrar, onCambio }: { campana: CampanaActiva; id: string; onCerrar: () => void; onCambio: () => void }) {
  const { estado, guardarCriatura, publicarImagen } = useCofre();
  const avisar = useAvisar();
  const [fila, setFila] = useState<FilaPnj>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [editando, setEditando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  useEscape(() => { if (!editando) onCerrar(); });
  useEffect(() => {
    let vivo = true;
    setError('');
    leerPnj(campana, id).then((d) => { if (vivo) setFila(d); }).catch((err) => { if (vivo) setError(mensajePnj(err)); });
    return () => { vivo = false; };
  }, [campana, id, revision]);

  if (editando && fila?.ficha.via === 'mano') {
    const destino: DestinoEditorPj = {
      titulo: `Editar ${fila.ficha.nombre}`, accion: 'Guardar cambios',
      guardar: async (pj) => {
        const r = pnjAMano(estado, pj, id);
        if ('motivo' in r) return r.motivo;
        await guardarPnj(campana, id, r.ficha, fila.version);
        avisar(`${r.ficha.nombre}: cambios guardados`);
        setEditando(false); setRevision((n) => n + 1); onCambio();
        return null;
      },
    };
    return <Capa><Suspense fallback={null}><EditorFicha inicial={fila.ficha.personaje} destino={destino} onCerrar={() => setEditando(false)} onAviso={avisar} /></Suspense></Capa>;
  }
  if (editando && fila?.ficha.via === 'creador') {
    const destino: DestinoCreador = {
      titulo: `Editar ${fila.ficha.nombre}`, accion: 'Guardar cambios',
      inicial: { ...fila.ficha.borrador, imagenUrl: fila.ficha.personaje.imagenUrl },
      guardar: async (b, cat) => {
        await guardarPnj(campana, id, pnjDelCreador(estado, b, cat, id), fila.version);
        avisar(`${b.nombre.trim()}: cambios guardados`);
        setEditando(false); setRevision((n) => n + 1); onCambio();
      },
    };
    return <Capa><Suspense fallback={null}><Creador destino={destino} onCerrar={() => setEditando(false)} onAviso={avisar} /></Suspense></Capa>;
  }

  const p = fila?.ficha.personaje;
  const c = fila && p ? criaturaDePersonaje(estado, p, fila.ficha.equipo) : undefined;

  const alBestiario = async () => {
    if (!c || ocupado) return;
    setOcupado(true);
    try {
      // En el bestiario el retrato va al almacenamiento de la campaña, como las demás imágenes de criaturas
      const imagenUrl = c.imagenUrl ? await publicarImagen(c.imagenUrl) : undefined;
      const r = guardarCriatura({ ...c, imagenUrl });
      if (!r.ok) avisar(r.motivo, true);
      else avisar(`${c.nombre} está ahora en el bestiario del Máster`);
    } finally { setOcupado(false); }
  };
  const borrar = async () => {
    if (!fila || ocupado || !confirm(`¿Borrar a ${fila.ficha.nombre}? No se puede deshacer.`)) return;
    setOcupado(true);
    try { await borrarPnj(campana, id); avisar(`${fila.ficha.nombre} ya no está entre tus PNJ`); onCambio(); onCerrar(); }
    catch (err) { avisar(mensajePnj(err), true); setOcupado(false); }
  };

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="pnj-t" className="panel dialogo cr no-agresiva pnj-ficha">
        <Esquinas />
        <button type="button" className="ibtn vo-cerrar" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        {error ? (
          <div className="bib-vacia"><h2 id="pnj-t">No se ha podido abrir</h2><p role="alert">{error}</p><button type="button" className="btn sec" onClick={() => setRevision((n) => n + 1)}>Reintentar</button></div>
        ) : !fila || !p || !c ? (
          <div className="bib-vacia"><p id="pnj-t">Abriendo la ficha…</p></div>
        ) : (
          <>
            <div className="cr-izq">
              <div className={`cr-imagen ${p.imagenUrl ? '' : 'vacia'}`}>
                {p.imagenUrl ? <><img className="cr-imagen-fondo" src={p.imagenUrl} alt="" aria-hidden="true" /><img src={p.imagenUrl} alt={p.nombre} /></>
                  : <span className="cr-imagen-subir"><Icono d={UI.persona} /><span>Sin retrato: ponlo al editar</span></span>}
              </div>
              {p.descripcion && <p className="pnj-descripcion">{p.descripcion}</p>}
              <div className="pnj-acciones">
                <button type="button" className="btn pri" disabled={ocupado} onClick={() => setEditando(true)}><Icono d={UI.lapiz} size={16} /> {fila.ficha.via === 'creador' ? 'Editar con el asistente' : 'Editar ficha'}</button>
                <button type="button" className="btn sec" disabled={ocupado} onClick={() => void alBestiario()} title="Hace una copia como criatura del bestiario del Máster, para cuando el PNJ acaba siendo un enemigo">
                  <Icono d={UI.calavera} size={16} /> Llevar al bestiario
                </button>
                <button type="button" className="btn sec" disabled={ocupado} onClick={() => void borrar()}><Icono d={UI.papelera} size={16} /> Borrar</button>
              </div>
            </div>
            <div className="cr-dcha">
              <header className="cr-ficha-cab">
                <h2 id="pnj-t">{p.nombre}</h2>
                <span className="cr-ficha-sub">{[p.raza, lineaClases(p), p.trasfondo].filter(Boolean).join(' · ')}</span>
              </header>
              <div className="cr-cuerpo">
                <div className="cr-combate">
                  <Dato titulo="Clase de armadura" icono={UI.escudoCa} valor={c.ca} extra={c.caNota} />
                  <Dato titulo="Puntos de vida" icono={UI.corazon} valor={c.pv} />
                  <Dato titulo="Velocidad" valor={c.velocidad} texto />
                  <Dato titulo="Tamaño" valor={c.tamano} texto />
                </div>
                <div className="cr-cars">
                  {CARACTERISTICAS.map(([k, a]) => {
                    const v = c.caracteristicas?.[k] ?? 10;
                    return <div key={k}><span>{a}</span><b>{v}</b><span>{conSigno(modificador(v))}</span></div>;
                  })}
                </div>
                <dl className="cr-detalles">
                  {([['Tiradas de salvación', c.salvaciones], ['Habilidades', c.pericias], ['Resistencias', c.resistencias], ['Inmunidades', c.inmunidades], ['Vulnerabilidades', c.vulnerabilidades], ['Sentidos', c.sentidos]] as const)
                    .filter(([, v]) => v).map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}
                </dl>
                {TIPOS_HABILIDAD.map((t) => {
                  const habs = c.habilidades.filter((h) => h.tipo === t.id);
                  if (!habs.length) return null;
                  return (
                    <section key={t.id} className="cr-secciones">
                      <h3 className="est-sec"><CosteConIcono coste={t.uno} texto={t.texto} /></h3>
                      {habs.map((h) => (
                        <div key={h.id} className="cr-hab"><div>
                          <b>{h.nombre}.</b>{h.detalle && <span className="cr-hab-det"> <CosteConIcono coste={h.detalle} /></span>}
                          {h.descripcion && <p className="pnj-texto">{h.descripcion}</p>}
                        </div></div>
                      ))}
                    </section>
                  );
                })}
                {fila.ficha.equipo.length > 0 && (
                  <section className="cr-secciones">
                    <h3 className="est-sec">Equipo</h3>
                    <p>{fila.ficha.equipo.map((o) => (o.cantidad > 1 ? `${o.nombre} ×${o.cantidad}` : o.nombre)).join(', ')}</p>
                  </section>
                )}
              </div>
            </div>
          </>
        )}
      </section>
    </Capa>
  );
}

function Dato({ titulo, icono, valor, extra, texto }: { titulo: string; icono?: string; valor?: string | number; extra?: string; texto?: boolean }) {
  return (
    <div className={`cr-dato ${texto ? 'texto' : ''}`}>
      <span>{icono && <Icono d={icono} size={13} />}{titulo}</span>
      <b>{valor ?? '—'}</b>
      {extra && <small>{extra}</small>}
    </div>
  );
}
