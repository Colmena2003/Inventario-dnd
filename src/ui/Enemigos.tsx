import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { CARACTERISTICAS, HABILIDADES } from '../domain/catalogo';
import { enemigoDelCreador, fichaRapidaVacia, validarRapida, type EnemigoGuiado, type EnemigoRapido, type FichaEnemigo } from '../domain/enemigos';
import { hoja } from '../domain/hoja';
import { conSigno } from '../domain/reglas';
import { useCofre } from '../store/cofre';
import { guardarEnemigo, leerEnemigo, listarEnemigos, type FilaEnemigo, type NombreEnemigo } from '../store/enemigos';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { Campo, Seccion } from './camposEditor';
import { Esquinas, Icono } from './piezas';
import { UI } from './iconos';
import type { CampanaActiva } from '../store/sesion';
import '../styles/enemigos.css';

// Fichas privadas de enemigos: una herramienta del Máster en la Mesa (ui/mesa/Mesa.tsx). La navegación va por estado
// y no por la dirección, porque la Mesa ya vive en #mesa. «ruta»: '' la lista, 'rapida' o 'creador' una ficha
// nueva, y si no el id de la ficha abierta.
type Ir = (ruta?: string) => void;

const Creador = lazy(() => import('./creador/Creador').then(m => ({ default: m.Creador })));
const mensaje = (err: unknown) => {
  if (err && typeof err === 'object' && 'code' in err) {
    if (err.code === 'PGRST205' || err.code === '42P01') return 'Falta aplicar la migración de Enemigos en Supabase.';
    if (err.code === '42501') return 'El servidor no ha autorizado el acceso a Enemigos.';
  }
  return err && typeof err === 'object' && 'message' in err ? String(err.message) : 'No se pudo conectar con la sección privada.';
};

export function Enemigos({ busqueda = '' }: { busqueda?: string }) {
  const { sync } = useCofre();
  const activa = sync.activa;
  const [ruta, setRuta] = useState('');
  const ir: Ir = (r = '') => setRuta(r);
  const clave = activa ? `${activa.local ? 'local' : 'nube'}:${activa.id}` : '';
  // Al cambiar de campaña se vuelve a la lista
  useEffect(() => { setRuta(''); }, [clave]);
  return <main className="bestiario enemigos"><Cabecera />
    {!activa ? <section className="panel enemigos-panel"><p>Abre una campaña para ver sus enemigos.</p></section>
      : ruta ? <Detalle key={clave + ruta} campana={activa} ruta={ruta} ir={ir} />
      : <Lista key={clave} campana={activa} ir={ir} busqueda={busqueda} />}
  </main>;
}

function Cabecera() {
  return <header className="panel bib-cab"><Esquinas /><div className="bib-titulo"><Icono d={UI.garra} />
    <div><h1>Enemigos</h1><span>Fichas privadas del máster</span></div></div></header>;
}

const normal = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

function Lista({ campana, ir, busqueda }: { campana: CampanaActiva; ir: Ir; busqueda: string }) {
  const [lista, setLista] = useState<NombreEnemigo[]>();
  const [error, setError] = useState('');
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    let activo = true;
    setError('');
    listarEnemigos(campana).then(datos => { if (activo) setLista(datos); })
      .catch(err => { if (activo) setError(mensaje(err)); });
    return () => { activo = false; };
  }, [campana, intento]);
  const q = normal(busqueda);
  const vistos = lista && (q ? lista.filter(x => normal(x.nombre).includes(q)) : lista);
  return <section className="panel enemigos-panel">
    <div className="acciones"><button type="button" className="btn pri" onClick={() => ir('creador')}>Crear con el asistente</button>
      <button type="button" className="btn sec" onClick={() => ir('rapida')}>Crear ficha rápida</button></div>
    {error ? <p role="alert">{error} <button type="button" className="chip" onClick={() => setIntento(x => x + 1)}>Reintentar</button></p>
      : !lista || !vistos ? <p>Cargando fichas…</p> : lista.length === 0 ? <p>Aún no tienes enemigos en esta campaña.</p>
      : vistos.length === 0 ? <p>Ningún enemigo se llama así.</p>
      : <ul className="enemigos-lista">{vistos.map(x => <li key={x.id}><button type="button" className="btn sec" onClick={() => ir(x.id)}>{x.nombre}</button></li>)}</ul>}
  </section>;
}

function Detalle({ campana, ruta, ir }: { campana: CampanaActiva; ruta: string; ir: Ir }) {
  const { estado } = useCofre();
  const avisar = useAvisar();
  const nuevo = ruta === 'rapida' || ruta === 'creador';
  const [id] = useState(() => nuevo ? crypto.randomUUID() : ruta);
  const [fila, setFila] = useState<FilaEnemigo>();
  const [editando, setEditando] = useState(nuevo);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  const activo = useRef(true);
  useEffect(() => {
    activo.current = true;
    return () => { activo.current = false; };
  }, []);
  useEffect(() => {
    if (nuevo) return;
    let vigente = true;
    setError(''); setFila(undefined);
    leerEnemigo(campana, id).then(datos => { if (vigente) setFila(datos); })
      .catch(err => { if (vigente) setError(mensaje(err)); });
    return () => { vigente = false; };
  }, [campana, id, nuevo, revision]);
  const guardar = async (f: FichaEnemigo) => {
    await guardarEnemigo(campana, id, f, fila?.version);
    if (!activo.current) return;
    if (nuevo) ir(id);
    else { setEditando(false); setRevision(n => n + 1); }
  };
  const cancelar = () => nuevo ? ir() : setEditando(false);
  const ficha = fila?.ficha;
  const guiada = ficha?.via === 'creador' ? ficha : undefined;
  return <section className="panel enemigos-panel">
    <div className="acciones"><button type="button" className="btn sec" onClick={() => ir()}>Volver a Enemigos</button>
      {fila && !editando && <button className="btn pri" onClick={() => setEditando(true)}>Editar ficha</button>}</div>
    {error ? <p role="alert">{error} <button className="chip" onClick={() => setRevision(n => n + 1)}>Reintentar</button></p>
      : !nuevo && !fila ? <p>Cargando ficha…</p>
      : (guiada || ruta === 'creador') ? editando
        ? <Capa><Suspense fallback={<p>Abriendo el creador…</p>}><Creador enemigo={{
          inicial: guiada && { ...guiada.borrador, imagenUrl: guiada.personaje.imagenUrl },
          guardar: async (b, cat) => { await guardar(enemigoDelCreador(estado, b, cat, id)); },
        }} onCerrar={creado => { if (creado !== true) cancelar(); }} onAMano={nuevo ? () => ir('rapida') : undefined} onAviso={avisar} /></Suspense></Capa>
        : guiada && <ResumenGuiado ficha={guiada} />
      : <FichaRapida key={String(editando)} inicial={ficha?.via === 'rapida' ? ficha : undefined}
        editando={editando} guardar={guardar} cancelar={cancelar} />}
  </section>;
}

function ResumenGuiado({ ficha: { personaje: p, equipo } }: { ficha: EnemigoGuiado }) {
  const { estado } = useCofre();
  const h = hoja({ ...estado, personajes: [p], objetos: equipo }, p);
  return <article><h2>{p.nombre}</h2>
    {p.imagenUrl && <img className="enemigo-retrato" alt={p.nombre} src={p.imagenUrl} />}
    <p>{[p.raza, p.trasfondo, ...p.clases.map(c => [c.clase, c.nivel, c.subclase].filter(Boolean).join(' '))].filter(Boolean).join(' · ')}</p>
    <p>{p.descripcion}</p><p>PG {h.pvActual}/{h.pvMax.total} · CA {h.ca.total} · Velocidad {h.velocidad.caminar.total} pies</p>
    <h3>Características y salvaciones</h3><ul>{CARACTERISTICAS.map(([k,, nombre]) => <li key={k}>{nombre} {h.car[k].total} · Salvación {conSigno(h.salvaciones[k].total)}</li>)}</ul>
    <h3>Habilidades</h3><p>{HABILIDADES.map(([k,n]) => n + ' ' + conSigno(h.habilidades[k].total)).join(' · ')}</p>
    <h3>Ataques</h3><ul>{[...h.ataques, h.desarmado].map(a => <li key={a.objeto.id}>{a.objeto.nombre} · {conSigno(a.bono.total)} · {a.dano} {a.tipo}</li>)}</ul>
    <h3>Rasgos y conjuros</h3>{(p.habilidades ?? []).map(r => <details key={r.id}><summary>{r.nombre}</summary><p>{r.descripcion}</p></details>)}
    <h3>Equipo</h3><ul>{equipo.map(o => <li key={o.id}>{o.nombre} × {o.cantidad}</li>)}</ul>
  </article>;
}

function FichaRapida({ inicial, editando, guardar, cancelar }: { inicial?: EnemigoRapido; editando: boolean; guardar: (f: EnemigoRapido) => Promise<void>; cancelar: () => void }) {
  const [f, setF] = useState(() => inicial ?? fichaRapidaVacia());
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const cambiar = (c: Partial<EnemigoRapido>) => setF(v => ({ ...v, ...c }));
  const enviar = async () => {
    if (ocupado) return;
    const motivo = validarRapida(f);
    if (motivo) { setError(motivo); return; }
    setError(''); setOcupado(true);
    try { await guardar({ ...f, nombre: f.nombre.trim() }); }
    catch (err) { setError(mensaje(err)); } finally { setOcupado(false); }
  };
  return <form className="enemigo-ficha" onSubmit={e => { e.preventDefault(); void enviar(); }}>
    <h2>{editando ? (inicial ? 'Editar ficha rápida' : 'Nueva ficha rápida') : f.nombre}</h2>
    <fieldset className="enemigo-campos" disabled={!editando || ocupado}>
      <Seccion titulo="Ficha">
        <Campo label="Nombre" ancho={4}><input required value={f.nombre} onChange={e => cambiar({ nombre: e.target.value })} /></Campo>
        <Campo label="Tipo de criatura" ancho={4}><input required value={f.tipo} onChange={e => cambiar({ tipo: e.target.value })} /></Campo>
        <Campo label="Puntos de golpe" ancho={2}><input required type="number" min={0} value={f.pg} onChange={e => cambiar({ pg: Number(e.target.value) })} /></Campo>
        <Campo label="Clase de armadura" ancho={2}><input required type="number" min={0} value={f.ca} onChange={e => cambiar({ ca: Number(e.target.value) })} /></Campo>
        <Campo label="Velocidad" ancho={4}><input required value={f.velocidad} onChange={e => cambiar({ velocidad: e.target.value })} /></Campo>
      </Seccion>
      <Seccion titulo="Características">{CARACTERISTICAS.map(([k,,n]) => <Campo key={k} label={n} ancho={2}>
        <input type="number" required min={1} max={30} value={f.atributos[k]} onChange={e => cambiar({ atributos: { ...f.atributos, [k]: Number(e.target.value) } })} /></Campo>)}</Seccion>
      <Seccion titulo="Bonificadores de salvación">{CARACTERISTICAS.map(([k,ab]) => <Campo key={k} label={'Salvación ' + ab} ancho={2}>
        <input type="number" value={f.salvaciones[k] ?? ''} placeholder="—" onChange={e => cambiar({ salvaciones: { ...f.salvaciones, [k]: e.target.value === '' ? undefined : Number(e.target.value) } })} /></Campo>)}</Seccion>
      <Seccion titulo="Habilidades">{HABILIDADES.map(([k,n]) => <Campo key={k} label={n} ancho={2}>
        <input type="number" value={f.habilidades[k] ?? ''} placeholder="—" onChange={e => cambiar({ habilidades: { ...f.habilidades, [k]: e.target.value === '' ? undefined : Number(e.target.value) } })} /></Campo>)}</Seccion>
      <Seccion titulo="Rasgos"><Campo label="Rasgos especiales" ancho={8}><textarea rows={3} value={f.rasgos} onChange={e => cambiar({ rasgos: e.target.value })}/></Campo></Seccion>
      <Seccion titulo="Ataques">{f.ataques.map((a, i) => {
        const editar = (c: Partial<typeof a>) => cambiar({ ataques: f.ataques.map(x => x.id === a.id ? { ...x, ...c } : x) });
        return <fieldset key={a.id} className="enemigo-ataque"><legend>Ataque {i + 1}</legend>
          <Campo label="Nombre del ataque"><input required value={a.nombre} onChange={e => editar({ nombre: e.target.value })}/></Campo>
          <Campo label="Alcance"><input required value={a.alcance} onChange={e => editar({ alcance: e.target.value })}/></Campo>
          <Campo label="Bonificador de ataque"><input required type="number" value={a.bono} onChange={e => editar({ bono: Number(e.target.value) })}/></Campo>
          <Campo label="Fórmula de daño"><input required value={a.dano} onChange={e => editar({ dano: e.target.value })}/></Campo>
          {editando && <button type="button" className="chip" onClick={() => cambiar({ ataques: f.ataques.filter(x => x.id !== a.id) })}>Quitar ataque</button>}
        </fieldset>;
      })}
      {editando && <button type="button" className="btn sec" onClick={() => cambiar({ ataques: [...f.ataques, { id: crypto.randomUUID(), nombre: '', alcance: '', bono: 0, dano: '1d6' }] })}>Añadir ataque</button>}</Seccion>
    </fieldset>
    {error && <p role="alert" className="ed-error">{error}</p>}
    {editando && <div className="acciones"><button type="submit" className="btn pri" disabled={ocupado}>Guardar enemigo</button>
      <button type="button" className="btn sec" onClick={cancelar}>Cancelar</button></div>}
  </form>;
}
