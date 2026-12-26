// «Personajes conocidos» (C-5): el registro de PNJ de la party, en el cofre. Lo que los jugadores saben de cada
// persona: lo que les ha pasado el Máster desde su registro (Pnj.tsx) y lo que apuntan ellos mismos, con notas
// firmadas. El Máster lo ve todo y decide quién ve a cada uno. Dominio en domain/conocidos.ts y accionesConocidos.ts.
import { useState } from 'react';
import { autorDe, destinoRelacion, puedeBorrarConocido, relacionesHacia, relacionesVisibles, sugerencias, type Conocido, type RelacionPnj } from '../domain/conocidos';
import { camposConocidoCambiados } from '../domain/accionesConocidos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { UI } from './iconos';
import { Esquinas, Icono, PantallaVacia } from './piezas';
import { BloqueRegistro, EditorRegistro, type PersonaRegistro } from './registroPnj';
import { preguntar } from './preguntar';
import '../styles/pnj.css';
import { Imagen } from './Imagen';

const normal = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** `abrir`: la persona que se abre al entrar (desde el tablero de investigación). */
export function Conocidos({ busqueda = '', abrir }: { busqueda?: string; abrir?: string }) {
  const { estado, rol, hacerConocidos } = useCofre();
  const lista = estado.conocidos ?? [];
  const [ver, setVer] = useState<string | null>(abrir ?? null);
  const [nuevo, setNuevo] = useState(false);
  const [region, setRegion] = useState('');
  const [faccion, setFaccion] = useState('');
  const regiones = sugerencias(lista.map((x) => x.region));
  const facciones = sugerencias(lista.map((x) => x.faccion));
  const q = normal(busqueda);
  const vistos = lista
    .filter((x) => (!q || normal([x.nombre, x.cargo, x.region, x.faccion].filter(Boolean).join(' ')).includes(q))
      && (!region || normal(x.region ?? '') === normal(region)) && (!faccion || normal(x.faccion ?? '') === normal(faccion)))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const puedeApuntar = !!autorDe(rol) && rol?.tipo !== 'espectador';
  const abierta = ver ? lista.find((x) => x.id === ver) : undefined;

  return (
    <main className="bestiario pnj conocidos">
      <header className="panel bib-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={UI.persona} />
          <div>
            <h1>Personajes conocidos</h1>
            <span>{lista.length ? `${lista.length} ${lista.length === 1 ? 'persona' : 'personas'} · ` : ''}la gente que la party ha conocido</span>
          </div>
        </div>
        <div className="bib-filtros">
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
          {puedeApuntar && (
            <button type="button" className="btn pri cr-nueva" onClick={() => setNuevo(true)}><Icono d={UI.mas} />Apuntar a alguien</button>
          )}
        </div>
      </header>

      {lista.length === 0 ? (
        <PantallaVacia icono={UI.persona} titulo="Aún no conocéis a nadie" accion={puedeApuntar && { texto: 'Apuntar al primero', hacer: () => setNuevo(true) }}>
          Apuntad a la gente que conocéis: quién es, de dónde, para quién trabaja y qué sabéis de ella. El Máster también os pasará personas desde su registro.
        </PantallaVacia>
      ) : vistos.length === 0 ? (
        <div className="bib-vacia">
          <h2>Nadie coincide</h2>
          <p>Busca otro nombre, cargo, región o facción, o quita los filtros.</p>
        </div>
      ) : (
        <ul className="cr-rejilla" aria-label="Personajes conocidos">
          {vistos.map((x) => (
            <li key={x.id}>
              <button type="button" className="cr-carta pnj-carta" onClick={() => setVer(x.id)}>
                <span className="cr-arte"><Imagen src={x.imagenUrl} alt="" siFalla={<Icono d={UI.persona} />} /></span>
                <span className="cr-nombre" title={x.nombre}>{x.nombre}</span>
                <span className="cr-sub">{x.cargo || x.juego || 'Sin cargo conocido'}</span>
                {(x.region || x.faccion) && <span className="cr-sub rpnj-donde">{[x.region, x.faccion].filter(Boolean).join(' · ')}</span>}
                {rol?.tipo === 'dm' && x.loVen?.length ? <span className="rpnj-marca" title="Solo lo ven algunos personajes"><Icono d={UI.ojo} size={14} /></span> : null}
              </button>
            </li>
          ))}
        </ul>
      )}

      {nuevo && (
        <EditorRegistro titulo="Apuntar a alguien" inicial={{ nombre: '', datos: {} }} regiones={regiones} facciones={facciones}
          personas={personasDe(lista)}
          onGuardar={(v) => {
            const id = crypto.randomUUID();
            const motivo = hacerConocidos({ tipo: 'crear-conocido', conocidoId: id, datos: { nombre: v.nombre, imagenUrl: v.imagenUrl, ...v.datos } });
            if (!motivo) { setNuevo(false); setVer(id); }
            return motivo;
          }}
          onCerrar={() => setNuevo(false)} />
      )}
      {abierta && !nuevo && <FichaConocido key={abierta.id} c={abierta} lista={lista} onAbrir={setVer} onCerrar={() => setVer(null)} />}
    </main>
  );

}

/**
 * Las personas para elegir en una relación: las que vienen del Máster, por el id de su PNJ (así, al volver a pasarlo,
 * sus relaciones no se repiten); las que apuntó la party, por el suyo.
 */
const personasDe = (lista: Conocido[]): PersonaRegistro[] => lista.map((x) => ({ id: x.origen ?? x.id, nombre: x.nombre }));

/** Las relaciones al guardar: las del formulario y las que llevan a alguien que este navegador no ve (no se pierden). */
const conOcultas = (nuevas: RelacionPnj[] | undefined, antes: Conocido, lista: Conocido[]) =>
  [...(nuevas ?? []), ...(antes.relaciones ?? []).filter((r) => !destinoRelacion(r, lista))];

function FichaConocido({ c, lista, onAbrir, onCerrar }: { c: Conocido; lista: Conocido[]; onAbrir: (id: string) => void; onCerrar: () => void }) {
  const { estado, rol, hacerConocidos: hacer } = useCofre();
  const avisar = useAvisar();
  const [editando, setEditando] = useState(false);
  // Lo que había al abrir el editor: al guardar se manda solo lo que difiere
  const ahora = () => ({ nombre: c.nombre, imagenUrl: c.imagenUrl, datos: { cargo: c.cargo, region: c.region, faccion: c.faccion, estado: c.estado, actitud: c.actitud, relaciones: c.relaciones?.filter((r) => destinoRelacion(r, lista)), notas: c.notas } });
  const [inicial, setInicial] = useState<ReturnType<typeof ahora> | null>(null);
  const [quienVe, setQuienVe] = useState(false);
  const [nota, setNota] = useState('');
  useEscape(() => { if (!editando && !quienVe) onCerrar(); });
  const autor = autorDe(rol);
  const esDm = rol?.tipo === 'dm';
  const puedeEscribir = !!autor && rol?.tipo !== 'espectador';
  const nombreDe = (id: string) => (id === 'dm' ? 'Máster' : estado.personajes.find((p) => p.id === id)?.nombre.split(' ')[0] ?? 'Alguien');
  const colorDe = (id: string) => estado.personajes.find((p) => p.id === id)?.color;
  const sinMi = lista.filter((x) => x.id !== c.id);

  if (editando && inicial) {
    return (
      <EditorRegistro titulo={`Lo que sabéis de ${c.nombre}`} regiones={sugerencias(lista.map((x) => x.region))} facciones={sugerencias(lista.map((x) => x.faccion))}
        personas={personasDe(sinMi)}
        inicial={inicial}
        onGuardar={(v) => {
          // Solo lo tocado: si otro cambia otro campo mientras está abierto, no se pierde
          const datos = { nombre: v.nombre, imagenUrl: v.imagenUrl, ...v.datos, relaciones: conOcultas(v.datos.relaciones, c, lista) };
          const campos = camposConocidoCambiados({ nombre: inicial.nombre, imagenUrl: inicial.imagenUrl, ...inicial.datos, relaciones: conOcultas(inicial.datos.relaciones, c, lista) }, datos);
          const motivo = campos.length ? hacer({ tipo: 'editar-conocido', conocidoId: c.id, datos, campos }) : null;
          if (!motivo) { avisar(`${v.nombre.trim()}: cambios guardados`); setEditando(false); }
          return motivo;
        }}
        onCerrar={() => setEditando(false)} />
    );
  }

  const borrar = async () => {
    if (!(await preguntar({ titulo: `¿Quitar a ${c.nombre}?`, texto: 'Sale del registro de toda la party, con sus notas.', confirmar: 'Quitar', peligro: true }))) return;
    if (!hacer({ tipo: 'borrar-conocido', conocidoId: c.id })) { avisar(`${c.nombre} ya no está en el registro`); onCerrar(); }
  };
  const escribir = () => {
    if (!nota.trim()) return;
    if (!hacer({ tipo: 'nota-conocido', conocidoId: c.id, notaId: crypto.randomUUID(), texto: nota })) setNota('');
  };

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="kc-t" className="panel dialogo cr no-agresiva pnj-ficha">
        <Esquinas />
        <button type="button" className="ibtn vo-cerrar" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        <div className="cr-izq">
          <div className={`cr-imagen ${c.imagenUrl ? '' : 'vacia'}`}>
            {c.imagenUrl ? <><img className="cr-imagen-fondo" src={c.imagenUrl} alt="" aria-hidden="true" /><img src={c.imagenUrl} alt={c.nombre} /></>
              : <span className="cr-imagen-subir"><Icono d={UI.persona} /><span>Sin retrato</span></span>}
          </div>
          <div className="pnj-acciones">
            {puedeEscribir && <button type="button" className="btn pri" onClick={() => { setInicial(ahora()); setEditando(true); }}><Icono d={UI.lapiz} size={16} /> Cambiar lo que sabéis</button>}
            {esDm && <button type="button" className="btn sec" onClick={() => setQuienVe(true)}><Icono d={UI.ojo} size={16} /> Quién lo ve</button>}
            {puedeBorrarConocido(c, autor) && <button type="button" className="btn sec" onClick={borrar}><Icono d={UI.papelera} size={16} /> Quitar del registro</button>}
          </div>
        </div>
        <div className="cr-dcha">
          <header className="cr-ficha-cab">
            <h2 id="kc-t">{c.nombre}</h2>
            <span className="cr-ficha-sub">{c.cargo || 'Sin cargo conocido'}</span>
            <span className="cr-ficha-sub rpnj-en-party">
              {c.origen ? 'Os lo pasó el Máster' : `Lo apuntó ${(c.creadoPor ?? 'dm') === 'dm' ? 'el Máster' : nombreDe(c.creadoPor!)}`}
              {esDm && c.loVen?.length ? ` · solo lo ven ${c.loVen.map(nombreDe).join(', ')}` : ''}
            </span>
          </header>
          <div className="cr-cuerpo">
            <BloqueRegistro nombre={c.nombre} datos={c} juego={c.juego} relaciones={relacionesVisibles(c, lista)} hacia={relacionesHacia(c, lista)} onAbrir={onAbrir}
              extra={(
                <section className="cr-secciones rpnj-notas">
                  <h3 className="est-sec">Notas de la party</h3>
                  {(c.notasParty ?? []).length === 0 && <p className="rpnj-vacio">Nadie ha escrito nada todavía.</p>}
                  <ul>
                    {(c.notasParty ?? []).map((n) => (
                      <li key={n.id}>
                        <b style={colorDe(n.autor) ? { color: colorDe(n.autor) } : undefined}>{nombreDe(n.autor)}:</b> <span className="pnj-texto">{n.texto}</span>
                        {(n.autor === autor || esDm) && (
                          <button type="button" className="ibtn" aria-label="Borrar la nota" onClick={() => hacer({ tipo: 'borrar-nota-conocido', conocidoId: c.id, notaId: n.id })}><Icono d={UI.papelera} size={14} /></button>
                        )}
                      </li>
                    ))}
                  </ul>
                  {puedeEscribir && (
                    <form className="rpnj-nueva-nota" onSubmit={(e) => { e.preventDefault(); escribir(); }}>
                      <input value={nota} maxLength={4000} placeholder="Escribe lo que sabes o sospechas…" aria-label="Nota nueva" onChange={(e) => setNota(e.target.value)} />
                      <button type="submit" className="btn sec" disabled={!nota.trim()}>Apuntar</button>
                    </form>
                  )}
                </section>
              )} />
          </div>
        </div>
      </section>
      {quienVe && <QuienVe c={c} onCerrar={() => setQuienVe(false)} />}
    </Capa>
  );
}

/** El Máster decide quién ve a una persona del registro: toda la party o solo algunos personajes. */
function QuienVe({ c, onCerrar }: { c: Conocido; onCerrar: () => void }) {
  const { estado, hacerConocidos } = useCofre();
  const [algunos, setAlgunos] = useState(!!c.loVen?.length);
  const [loVen, setLoVen] = useState<string[]>(c.loVen ?? []);
  const avisar = useAvisar();
  useEscape(onCerrar);
  const guardar = () => {
    if (algunos && !loVen.length) { avisar('Elige al menos un personaje, o enséñalo a toda la party', true); return; }
    if (!hacerConocidos({ tipo: 'quien-ve-conocido', conocidoId: c.id, loVen: algunos ? loVen : [] })) onCerrar();
  };
  return (
    <Capa>
      <div className="velo cr-exportar-velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="kcv-t" className="panel dialogo cr-exportar">
        <Esquinas />
        <header><h2 id="kcv-t">¿Quién ve a {c.nombre}?</h2></header>
        <fieldset className="rpnj-quien-ve">
          <legend>Quién lo ve</legend>
          <label><input type="radio" checked={!algunos} onChange={() => setAlgunos(false)} /> Toda la party</label>
          <label><input type="radio" checked={algunos} onChange={() => setAlgunos(true)} /> Solo algunos personajes</label>
          {algunos && (
            <div className="rpnj-pjs">
              {estado.personajes.map((pj) => (
                <label key={pj.id}><input type="checkbox" checked={loVen.includes(pj.id)} onChange={() => setLoVen((l) => (l.includes(pj.id) ? l.filter((x) => x !== pj.id) : [...l, pj.id]))} /> {pj.nombre}</label>
              ))}
            </div>
          )}
        </fieldset>
        <footer className="cr-exportar-pie">
          <span />
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" onClick={guardar}>Guardar</button>
        </footer>
      </section>
    </Capa>
  );
}
