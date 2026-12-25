// PNJ del Máster (domain/pnj.ts): personajes no jugadores hechos con el creador de personajes o a mano, con la ficha y
// sin entrar en la party. Una herramienta del Máster en la Mesa (ui/mesa/Mesa.tsx). Las cartas y la ficha usan los
// estilos del bestiario, y los números salen de `criaturaDePersonaje`: lo mismo que se lleva al bestiario si el PNJ
// acaba siendo un enemigo.
import { lazy, Suspense, useEffect, useState } from 'react';
import { TIPOS_HABILIDAD } from '../domain/bestiario';
import { CARACTERISTICAS } from '../domain/catalogo';
import { copiaDe, conocidoDesdePnj, PARTES_POR_DEFECTO, PARTES_PNJ, sugerencias, type PartePnj } from '../domain/conocidos';
import { borradorVacio } from '../domain/creador';
import { conRegistro, criaturaDePersonaje, juegoDe, lineaClases, pnjAMano, pnjDelCreador, pnjParaPasar, pnjSimple, retratoDe, type FichaPnj } from '../domain/pnj';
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
import { Esquinas, Icono, PantallaVacia } from './piezas';
import { BloqueRegistro, EditorRegistro, type PersonaRegistro } from './registroPnj';
import { preguntar } from './preguntar';
import '../styles/pnj.css';
import { Imagen } from './Imagen';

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
const subtituloDe = (x: Pick<NombrePnj, 'raza' | 'clases' | 'cargo'>) => x.cargo || [x.raza, x.clases?.length ? lineaClases({ clases: x.clases } as never) : ''].filter(Boolean).join(' · ');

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
  const [simple, setSimple] = useState(false);
  const [region, setRegion] = useState('');
  const [faccion, setFaccion] = useState('');
  const recargar = () => setIntento((n) => n + 1);
  useEffect(() => {
    let vivo = true;
    setError('');
    listarPnj(campana).then((d) => { if (vivo) setLista(d); }).catch((err) => { if (vivo) setError(mensajePnj(err)); });
    return () => { vivo = false; };
  }, [campana, intento]);

  const q = normal(busqueda);
  const regiones = sugerencias((lista ?? []).map((x) => x.region));
  const facciones = sugerencias((lista ?? []).map((x) => x.faccion));
  const vistos = (lista ?? []).filter((x) => (!q || normal(x.nombre).includes(q) || normal(subtituloDe(x)).includes(q))
    && (!region || normal(x.region ?? '') === normal(region)) && (!faccion || normal(x.faccion ?? '') === normal(faccion)));
  const personas: PersonaRegistro[] = (lista ?? []).map((x) => ({ id: x.id, nombre: x.nombre }));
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

  const guardarSimple = async (v: { nombre: string; imagenUrl?: string; datos: FichaPnj['datos']; notasDm?: string }) => {
    const r = pnjSimple(v.nombre, { imagenUrl: v.imagenUrl, datos: v.datos, notasDm: v.notasDm });
    if ('motivo' in r) return r.motivo;
    const id = crypto.randomUUID();
    try { await guardarPnj(campana, id, r.ficha); } catch (err) { return mensajePnj(err); }
    avisar(`${r.ficha.nombre} está entre tus PNJ`);
    setSimple(false); recargar(); setVer(id);
    return null;
  };

  return (
    <main className="bestiario pnj">
      <header className="panel bib-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={UI.persona} />
          <div>
            <h1>Personajes no jugadores</h1>
            <span>{lista ? `${lista.length} PNJ · ` : ''}lo que sabes de cada uno · solo los ves tú</span>
          </div>
        </div>
        <div className="bib-filtros">
          <button type="button" className="btn sec cr-nueva" title="Raza, clase, conjuros y equipo paso a paso, como un personaje de la party" onClick={() => setCreando(true)}>
            <Icono d={UI.persona} />Con el asistente
          </button>
          <button type="button" className="btn sec cr-nueva" title="La ficha a mano, sin compendio: para el PNJ que no sigue las reglas de clase" onClick={() => setAMano(true)}>
            <Icono d={UI.lapiz} />Con ficha a mano
          </button>
          <button type="button" className="btn pri cr-nueva" title="Quién es, de dónde, para quién trabaja y con quién se relaciona, sin ficha de juego (se la puedes dar después)" onClick={() => setSimple(true)}>
            <Icono d={UI.mas} />Nuevo PNJ
          </button>
        </div>
        {(regiones.length > 0 || facciones.length > 0) && (
          <div className="bib-filtros rpnj-filtros">
            {regiones.length > 0 && (
              <label className="orden">Región
                <select value={region} onChange={(e) => setRegion(e.target.value)}><option value="">Todas</option>{regiones.map((x) => <option key={x}>{x}</option>)}</select>
              </label>
            )}
            {facciones.length > 0 && (
              <label className="orden">Facción
                <select value={faccion} onChange={(e) => setFaccion(e.target.value)}><option value="">Todas</option>{facciones.map((x) => <option key={x}>{x}</option>)}</select>
              </label>
            )}
          </div>
        )}
      </header>

      {error ? (
        <div className="bib-vacia"><h2>No se han podido cargar</h2><p role="alert">{error}</p><button type="button" className="btn sec" onClick={recargar}>Reintentar</button></div>
      ) : !lista ? (
        <div className="bib-vacia"><p>Cargando PNJ…</p></div>
      ) : lista.length === 0 ? (
        <PantallaVacia icono={UI.persona} titulo="Aún no hay PNJ" accion={{ texto: 'Apuntar al primero', hacer: () => setSimple(true) }}>
          La tabernera, el capitán de la guardia, el mago rival: apunta quién es, de dónde, para quién trabaja y con quién se relaciona. Si va a pelear, dale ficha con el asistente, como un personaje, o a mano.
        </PantallaVacia>
      ) : vistos.length === 0 ? (
        <div className="bib-vacia">
          <h2>Ninguno coincide</h2>
          <p>Busca otro nombre, cargo, raza o clase, o quita los filtros.</p>
        </div>
      ) : (
        <ul className="cr-rejilla" aria-label="PNJ">
          {vistos.map((x) => (
            <li key={x.id}>
              <button type="button" className="cr-carta pnj-carta" onClick={() => setVer(x.id)}>
                <span className="cr-arte"><Imagen src={x.imagenUrl} alt="" siFalla={<Icono d={UI.persona} />} /></span>
                <span className="cr-nombre">{x.nombre}</span>
                <span className="cr-sub">{subtituloDe(x) || 'Sin ficha de juego'}</span>
                {(x.region || x.faccion) && <span className="cr-sub rpnj-donde">{[x.region, x.faccion].filter(Boolean).join(' · ')}</span>}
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
      {simple && (
        <EditorRegistro titulo="Nuevo PNJ" inicial={{ nombre: '', datos: {} }} personas={personas} regiones={regiones} facciones={facciones} conNotasDm
          nota="Solo el nombre es obligatorio · la ficha de juego, si la necesita, se le da después"
          onGuardar={guardarSimple} onCerrar={() => setSimple(false)} />
      )}
      {ver && !creando && !aMano && !simple && (
        <FichaPnjVentana key={ver} campana={campana} id={ver} personas={personas} regiones={regiones} facciones={facciones}
          onAbrir={setVer} onCerrar={() => setVer(null)} onCambio={recargar} />
      )}
    </main>
  );
}

function FichaPnjVentana({ campana, id, personas, regiones, facciones, onAbrir, onCerrar, onCambio }: {
  campana: CampanaActiva; id: string; personas: PersonaRegistro[]; regiones: string[]; facciones: string[];
  onAbrir: (id: string) => void; onCerrar: () => void; onCambio: () => void;
}) {
  const { estado, guardarCriatura, publicarImagen } = useCofre();
  const avisar = useAvisar();
  const [fila, setFila] = useState<FilaPnj>();
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [editando, setEditando] = useState<false | true | 'mano' | 'creador' | 'registro'>(false);
  const [ocupado, setOcupado] = useState(false);
  const [pasando, setPasando] = useState(false);
  useEscape(() => { if (!editando && !pasando) onCerrar(); });
  const hecho = (nombre: string) => { avisar(`${nombre}: cambios guardados`); setEditando(false); setRevision((n) => n + 1); onCambio(); };
  useEffect(() => {
    let vivo = true;
    setError('');
    leerPnj(campana, id).then((d) => { if (vivo) setFila(d); }).catch((err) => { if (vivo) setError(mensajePnj(err)); });
    return () => { vivo = false; };
  }, [campana, id, revision]);

  const f = fila?.ficha;
  if (fila && f && (editando === 'mano' || (editando === true && f.via === 'mano'))) {
    const destino: DestinoEditorPj = {
      titulo: f.via === 'simple' ? `Ficha de ${f.nombre}` : `Editar ${f.nombre}`, accion: 'Guardar cambios',
      guardar: async (pj) => {
        const r = pnjAMano(estado, f.via === 'simple' && !pj.imagenUrl && f.imagenUrl ? { ...pj, imagenUrl: f.imagenUrl } : pj, id);
        if ('motivo' in r) return r.motivo;
        await guardarPnj(campana, id, conRegistro(r.ficha, f), fila.version);
        hecho(r.ficha.nombre);
        return null;
      },
    };
    const inicial = f.via === 'mano' ? f.personaje : undefined;
    // Al darle ficha a uno que no la tenía, el editor empieza con su nombre y su retrato
    const semilla = f.via === 'simple' ? { nombre: f.nombre, ...(f.imagenUrl ? { imagenUrl: f.imagenUrl } : {}) } : undefined;
    return <Capa><Suspense fallback={null}><EditorFicha inicial={inicial} semilla={semilla} destino={destino} onCerrar={() => setEditando(false)} onAviso={avisar} /></Suspense></Capa>;
  }
  if (fila && f && (editando === 'creador' || (editando === true && f.via === 'creador'))) {
    const destino: DestinoCreador = {
      titulo: f.via === 'simple' ? `Ficha de ${f.nombre}` : `Editar ${f.nombre}`, accion: 'Guardar cambios',
      // Al darle ficha a uno que no la tenía, el asistente empieza con su nombre y su retrato
      inicial: f.via === 'creador' ? { ...f.borrador, imagenUrl: f.personaje.imagenUrl } : { ...borradorVacio(estado), nombre: f.nombre, ...(f.via === 'simple' && f.imagenUrl ? { imagenUrl: f.imagenUrl } : {}) },
      guardar: async (b, cat) => {
        const nueva = pnjDelCreador(estado, b, cat, id);
        const retrato = f.via === 'simple' && !nueva.personaje.imagenUrl && f.imagenUrl ? { ...nueva, personaje: { ...nueva.personaje, imagenUrl: f.imagenUrl } } : nueva;
        await guardarPnj(campana, id, conRegistro(retrato, f), fila.version);
        hecho(b.nombre.trim());
      },
    };
    return <Capa><Suspense fallback={null}><Creador destino={destino} onCerrar={() => setEditando(false)} onAviso={avisar} /></Suspense></Capa>;
  }
  if (fila && f && editando === 'registro') {
    return (
      <EditorRegistro titulo={`Lo que sabes de ${f.nombre}`} conNotasDm regiones={regiones} facciones={facciones}
        personas={personas.filter((x) => x.id !== id)}
        nota={f.via === 'simple' ? 'Solo el nombre es obligatorio' : 'La raza, la clase y lo demás de su ficha se cambian en «Editar ficha»'}
        inicial={{ nombre: f.nombre, imagenUrl: retratoDe(f), datos: f.datos ?? {}, notasDm: f.notasDm }}
        onGuardar={async (v) => {
          const nueva: FichaPnj = f.via === 'simple'
            ? { ...f, nombre: v.nombre.trim(), imagenUrl: v.imagenUrl, datos: v.datos, notasDm: v.notasDm }
            : { ...f, nombre: v.nombre.trim(), personaje: { ...f.personaje, nombre: v.nombre.trim(), imagenUrl: v.imagenUrl }, datos: v.datos, notasDm: v.notasDm };
          if (nueva.via === 'simple' && !nueva.imagenUrl) delete nueva.imagenUrl;
          try { await guardarPnj(campana, id, conRegistro(nueva, nueva), fila.version); } catch (err) { return mensajePnj(err); }
          hecho(v.nombre.trim());
          return null;
        }}
        onCerrar={() => setEditando(false)} />
    );
  }

  const juego = f ? juegoDe(f) : undefined;
  const p = juego?.personaje;
  const c = juego && p ? criaturaDePersonaje(estado, p, juego.equipo) : undefined;
  const retrato = f ? retratoDe(f) : undefined;
  const nombreDe = (pid: string) => personas.find((x) => x.id === pid)?.nombre;
  const relaciones = (f?.datos?.relaciones ?? []).flatMap((r) => (nombreDe(r.con) ? [{ tipo: r.tipo, quien: { id: r.con, nombre: nombreDe(r.con)! } }] : []));
  const enParty = copiaDe(estado.conocidos, id);

  const alBestiario = async () => {
    if (!c || ocupado) return;
    setOcupado(true);
    try {
      // En el bestiario el retrato va al almacenamiento de la campaña, como las demás imágenes de criaturas
      const imagenUrl = c.imagenUrl ? await publicarImagen(c.imagenUrl) : undefined;
      const tokenUrl = c.tokenUrl ? await publicarImagen(c.tokenUrl) : undefined;
      const r = guardarCriatura({ ...c, imagenUrl, tokenUrl });
      if (!r.ok) avisar(r.motivo, true);
      else avisar(`${c.nombre} está ahora en el bestiario del Máster`);
    } finally { setOcupado(false); }
  };
  const borrar = async () => {
    if (!fila || ocupado || !(await preguntar({ titulo: `¿Borrar a ${fila.ficha.nombre}?`, texto: 'Desaparece de tus PNJ. No se puede deshacer.', confirmar: 'Borrar', peligro: true }))) return;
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
        ) : !fila || !f ? (
          <div className="bib-vacia"><p id="pnj-t">Abriendo la ficha…</p></div>
        ) : (
          <>
            <div className="cr-izq">
              <div className={`cr-imagen ${retrato ? '' : 'vacia'}`}>
                {retrato ? <><img className="cr-imagen-fondo" src={retrato} alt="" aria-hidden="true" /><img src={retrato} alt={f.nombre} /></>
                  : <span className="cr-imagen-subir"><Icono d={UI.persona} /><span>Sin retrato: ponlo al editar</span></span>}
              </div>
              {(p?.descripcion ?? (f.via === 'simple' ? f.descripcion : undefined)) && <p className="pnj-descripcion">{p?.descripcion ?? (f.via === 'simple' ? f.descripcion : undefined)}</p>}
              <div className="pnj-acciones">
                <button type="button" className="btn pri" disabled={ocupado} onClick={() => setEditando('registro')}><Icono d={UI.lapiz} size={16} /> Lo que sabes</button>
                <button type="button" className="btn sec" disabled={ocupado} onClick={() => setPasando(true)} title="Lo apunta en «Personajes conocidos» de la party con lo que elijas">
                  <Icono d={UI.grupal} size={16} /> {enParty ? 'Actualizar en la party' : 'Pasar a la party'}
                </button>
                {f.via === 'simple' ? (
                  <>
                    <button type="button" className="btn sec" disabled={ocupado} onClick={() => setEditando('creador')} title="Raza, clase, conjuros y equipo paso a paso, como un personaje: para cuando va a pelear"><Icono d={UI.persona} size={16} /> Darle ficha con el asistente</button>
                    <button type="button" className="btn sec" disabled={ocupado} onClick={() => setEditando('mano')}><Icono d={UI.lapiz} size={16} /> Darle ficha a mano</button>
                  </>
                ) : (
                  <>
                    <button type="button" className="btn sec" disabled={ocupado} onClick={() => setEditando(true)}><Icono d={UI.lapiz} size={16} /> {f.via === 'creador' ? 'Editar con el asistente' : 'Editar ficha'}</button>
                    <button type="button" className="btn sec" disabled={ocupado} onClick={() => void alBestiario()} title="Hace una copia como criatura del bestiario del Máster, para cuando el PNJ acaba siendo un enemigo">
                      <Icono d={UI.calavera} size={16} /> Llevar al bestiario
                    </button>
                  </>
                )}
                <button type="button" className="btn sec" disabled={ocupado} onClick={() => void borrar()}><Icono d={UI.papelera} size={16} /> Borrar</button>
              </div>
            </div>
            <div className="cr-dcha">
              <header className="cr-ficha-cab">
                <h2 id="pnj-t">{f.nombre}</h2>
                <span className="cr-ficha-sub">{[f.datos?.cargo, p?.raza, p ? lineaClases(p) : undefined, p?.trasfondo].filter(Boolean).join(' · ') || 'Sin ficha de juego'}</span>
                {enParty && <span className="cr-ficha-sub rpnj-en-party">En el registro de la party{enParty.loVen?.length ? ' (solo algunos personajes)' : ''}</span>}
              </header>
              <div className="cr-cuerpo">
                <BloqueRegistro nombre={f.nombre} datos={f.datos ?? {}} relaciones={relaciones} onAbrir={onAbrir}
                  extra={f.notasDm && (
                    <section className="cr-secciones rpnj-secreto">
                      <h3 className="est-sec"><Icono d={UI.ojo} size={14} /> Solo tú</h3>
                      <p className="pnj-texto">{f.notasDm}</p>
                    </section>
                  )} />
                {c && p && juego && (
                  <>
                    <div className="cr-combate">
                      <Dato titulo="Clase de armadura" icono={UI.escudoCa} valor={c.ca} extra={c.caNota} />
                      <Dato titulo="Puntos de golpe" icono={UI.corazon} valor={c.pv} />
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
                    {juego.equipo.length > 0 && (
                      <section className="cr-secciones">
                        <h3 className="est-sec">Equipo</h3>
                        <p>{juego.equipo.map((o) => (o.cantidad > 1 ? `${o.nombre} ×${o.cantidad}` : o.nombre)).join(', ')}</p>
                      </section>
                    )}
                  </>
                )}
              </div>
            </div>
          </>
        )}
      </section>
      {pasando && f && <PasarPnj id={id} ficha={f} onCerrar={() => setPasando(false)} />}
    </Capa>
  );
}


/** El Máster pasa un PNJ suyo al registro de la party («Personajes conocidos») con las partes que ya conocen. */
function PasarPnj({ id, ficha, onCerrar }: { id: string; ficha: FichaPnj; onCerrar: () => void }) {
  const { estado, hacerConocidos, publicarImagen } = useCofre();
  const avisar = useAvisar();
  const antes = copiaDe(estado.conocidos, id);
  const [partes, setPartes] = useState<PartePnj[]>(antes ? [] : PARTES_POR_DEFECTO);
  const [algunos, setAlgunos] = useState(!!antes?.loVen?.length);
  const [loVen, setLoVen] = useState<string[]>(antes?.loVen ?? []);
  const [ocupado, setOcupado] = useState(false);
  useEscape(onCerrar);
  const alternar = <T,>(l: T[], x: T) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
  const pasar = async () => {
    if (algunos && !loVen.length) { avisar('Elige al menos un personaje, o enséñalo a toda la party', true); return; }
    setOcupado(true);
    try {
      // El retrato va al almacenamiento de la campaña, como las demás imágenes que ve la party
      const retrato = retratoDe(ficha);
      const imagenUrl = retrato ? await publicarImagen(retrato) : undefined;
      const datos = { ...conocidoDesdePnj(pnjParaPasar(id, ficha, imagenUrl), partes, antes), loVen: algunos ? loVen : [] };
      const motivo = antes
        ? hacerConocidos({ tipo: 'editar-conocido', conocidoId: antes.id, datos })
        : hacerConocidos({ tipo: 'crear-conocido', conocidoId: crypto.randomUUID(), datos });
      if (motivo) return;
      avisar(antes ? `${ficha.nombre}: actualizado en el registro de la party` : `${ficha.nombre} ya está en «Personajes conocidos»`);
      onCerrar();
    } finally { setOcupado(false); }
  };
  return (
    <Capa>
      <div className="velo cr-exportar-velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="pnjx-t" className="panel dialogo cr-exportar">
        <Esquinas />
        <header>
          <h2 id="pnjx-t">¿Qué sabe la party de {ficha.nombre}?</h2>
          <p>
            {antes
              ? 'Ya está en su registro: se ponen al día las partes que marques. Lo que haya apuntado la party (sus notas, lo que haya cambiado) se queda.'
              : 'Aparecerá en «Personajes conocidos» con su nombre, retrato y cargo. Marca lo que además ya sepan.'}
          </p>
        </header>
        <ul className="cr-partes">
          {PARTES_PNJ.filter((x) => x.id !== 'juego' || ficha.via !== 'simple').map((x) => (
            <li key={x.id}>
              <label>
                <input type="checkbox" checked={partes.includes(x.id)} onChange={() => setPartes((l) => alternar(l, x.id))} />
                <span><b>{x.texto}</b><small>{x.detalle}</small></span>
              </label>
            </li>
          ))}
        </ul>
        <fieldset className="rpnj-quien-ve">
          <legend>Quién lo ve</legend>
          <label><input type="radio" checked={!algunos} onChange={() => setAlgunos(false)} /> Toda la party</label>
          <label><input type="radio" checked={algunos} onChange={() => setAlgunos(true)} /> Solo algunos personajes</label>
          {algunos && (
            <div className="rpnj-pjs">
              {estado.personajes.map((pj) => (
                <label key={pj.id}><input type="checkbox" checked={loVen.includes(pj.id)} onChange={() => setLoVen((l) => alternar(l, pj.id))} /> {pj.nombre}</label>
              ))}
            </div>
          )}
        </fieldset>
        <footer className="cr-exportar-pie">
          <span>Lo de «Solo tú» no pasa nunca.</span>
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={ocupado} onClick={() => void pasar()}>{antes ? 'Actualizar' : 'Pasar a la party'}</button>
        </footer>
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
