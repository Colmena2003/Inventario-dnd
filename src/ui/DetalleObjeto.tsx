// «Ver ficha»: la ficha grande de un objeto (clic en su ranura) o de una entrada de la biblioteca (clic en su carta).
// La imagen a un lado y, al otro, la tarjeta común de los objetos (TarjetaObjeto.tsx) en pestañas por secciones
// (combate, efectos, habilidades, conjuros, descripción); las habilidades se añaden y editan aquí mismo, una a una.
// Las acciones (usar, sintonizar, editar o recuperar) quedan fijas abajo aunque el texto sea largo.

import { useRef, useState } from 'react';
import { objetosDeFicha } from '../domain/biblioteca';
import { nombreReservado, puedeVerOculto } from '../domain/contenedores';
import { estaCargada } from '../domain/municion';
import { CLASE_RAREZA, destruido, nombreDe, pesoContenidoCargaKg, personajeDelJugador, primerNombre } from '../domain/reglas';
import { motivoCrearDeLaNada } from '../domain/roles';
import { usable } from '../domain/uso';
import type { FichaObjeto, HabilidadObjeto, Objeto, Propietario } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { avisarUso, useAvisar } from './avisos';
import { useEscape, useSintonia } from './Dialogos';
import { AlDiaObjeto } from './AlDiaObjeto';
import { useBolsas } from './bolsasCtx';
import { Contador } from './Contador';
import { useEditor } from './editorCtx';
import { EditorHabilidadesObjeto } from './EditorHabilidadesObjeto';
import { UI } from './iconos';
import { Esquinas, Icono, ImagenObjeto } from './piezas';
import { CabeceraObjeto, contextoObjeto, CuerpoObjeto, NOMBRE_SECCION, PieObjeto, seccionesCon, type SeccionObjeto } from './TarjetaObjeto';
import { useAbrirImagen } from './archivoImagen';

type Abierto = { objetoId: string } | { fichaId: string };

/** A1.3: el jugador ve «sin identificar»; el DM, qué le llega a la party. */
function textoAcceso(o: Partial<Objeto>): string {
  if (o.acceso === 'ninguno') return 'Oculto: la party no lo ve.';
  if (o.aspecto?.nombre === o.nombre) return 'Sin identificar: aún no sabéis lo que es.';
  return `Sin identificar: la party ve «${o.aspecto?.nombre ?? 'Objeto desconocido'}».`;
}

export function Detalle({ abierto, onCerrar, onAviso }: { abierto: Abierto; onCerrar: () => void; onAviso: (t: string, error?: boolean) => void }) {
  const { estado, actor, guardarObjeto, cambiarImagenFicha, usar, mover, ocultar, sinPermiso, cargarMunicion } = useCofre();
  const abrirImagen = useAbrirImagen();
  // Lo que cambie del objeto mientras sube la imagen no se pisa
  const ponerViva = useRef<(url: string) => void>(() => {});
  const bolsas = useBolsas();
  const sintonia = useSintonia();
  const editor = useEditor();
  const fichero = useRef<HTMLInputElement>(null);
  useEscape(onCerrar);

  const objeto = 'objetoId' in abierto ? estado.objetos.find((o) => o.id === abierto.objetoId) : undefined;
  const ficha = 'fichaId' in abierto ? (estado.biblioteca ?? []).find((f) => f.id === abierto.fichaId) : undefined;
  const datos: Partial<Objeto> | undefined = objeto ?? ficha;
  if (!datos) return null; // se ha gastado o borrado mientras estaba abierto

  const imagen = async (f: File | undefined) => {
    if (!f) return;
    const url = await abrirImagen(f);
    if (url) ponerViva.current(url);
  };
  const ponerImagen = (url: string | undefined) => {
    const fichaId = ficha?.id ?? objeto?.fichaId;
    if (fichaId) cambiarImagenFicha(fichaId, url);
    else if (objeto) guardarObjeto({ ...objeto, imagenUrl: url }, false);
  };
  ponerViva.current = ponerImagen;

  return (
    <>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="vo-t" className={`panel dialogo vo ${CLASE_RAREZA[datos.rareza ?? 'común']}`}>
        <Esquinas />
        <button type="button" className="ibtn vo-cerrar" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        <div className="vo-arte">
          <div className={`vo-imagen ${datos.imagenUrl ? 'con-imagen' : ''}`}>
            <ImagenObjeto o={datos} alt={datos.nombre} />
            {objeto && objeto.cantidad > 1 && <span className="vo-cantidad">×{objeto.cantidad}</span>}
          </div>
          <div className="vo-imagen-acc">
            <button type="button" className="pbtn" onClick={() => fichero.current?.click()}><Icono d={UI.camara} />{datos.imagenUrl ? 'Cambiar imagen' : 'Subir imagen'}</button>
            {datos.imagenUrl && <button type="button" className="pbtn" onClick={() => ponerImagen(undefined)}><Icono d={UI.papelera} />Quitar</button>}
            <input ref={fichero} type="file" accept="image/*" hidden onChange={(e) => { void imagen(e.target.files?.[0]); e.target.value = ''; }} />
          </div>
        </div>
        <div className={`vo-texto to ${CLASE_RAREZA[datos.rareza ?? 'común']}`}>
          <Datos datos={datos} objeto={objeto} />
          <PieObjeto datos={datos} objeto={objeto} pesoKg={objeto ? objeto.pesoKg * objeto.cantidad + (objeto.contenedor ? pesoContenidoCargaKg(estado, objeto) : 0) : undefined} />
          <Oculto
            para={(ficha ?? (estado.biblioteca ?? []).find((f) => f.id === objeto?.fichaId))?.ocultaPara}
            puede={puedeVerOculto(estado, actor, (ficha ?? (estado.biblioteca ?? []).find((f) => f.id === objeto?.fichaId))?.ocultaPara)}
            enBiblioteca={!!(ficha ?? objeto?.fichaId)}
            onCambiar={(oculto) => {
              const m = ocultar(ficha ? { fichaId: ficha.id } : { objetoId: objeto!.id }, oculto);
              onAviso(m ?? (oculto ? `${datos.nombre}: oculto en la biblioteca para los demás` : `${datos.nombre} vuelve a verse en la biblioteca`), !!m);
            }}
          />
          {ficha && <Recuperar ficha={ficha} onAviso={onAviso} onHecho={onCerrar} />}
          {objeto && (
            <footer className="vo-pie">
              {/* La cantidad va con las acciones, para dejar todo el alto a la ficha */}
              {!objeto.contenedor && !sinPermiso({ objeto }) && <div className="vo-contador"><Contador objetoId={objeto.id} etiqueta={false} /></div>}
              <span style={{ flex: 1 }} />
              {objeto.contenedor && (
                <button type="button" className="btn sec" onClick={() => { onCerrar(); bolsas.abrir(objeto.id); }}>Abrir bolsa</button>
              )}
              {objeto.dentroDe && (
                <button type="button" className="btn sec" onClick={() => {
                  const v = mover(objeto.id, { propietario: objeto.propietario }, undefined, objeto.propietario);
                  onAviso(v.ok ? `${objeto.nombre} fuera de la bolsa` : v.motivo, !v.ok);
                }}>Sacar de la bolsa</button>
              )}
              {usable(objeto) && (
                <button type="button" className="btn sec" onClick={() => {
                  // Lo del alijo lo usa quien maneja la app
                  const yo = personajeDelJugador(estado, actor);
                  avisarUso(onAviso, usar(objeto.id, yo?.id));
                }}>
                  {objeto.categoria === 'Comida' ? 'Comer' : 'Usar'}
                </button>
              )}
              {objeto.tipo === 'municion' && objeto.propietario.tipo === 'personaje' && (
                <button type="button" className="btn sec" onClick={() => { const m = cargarMunicion(objeto.id, !estaCargada(estado, objeto)); if (m) onAviso(m, true); }}>{estaCargada(estado, objeto) ? 'Descargar' : 'Cargar para disparar'}</button>
              )}
              {objeto.requiereSintonizacion && objeto.propietario.tipo === 'personaje' && (
                <button type="button" className="btn sec" onClick={() => sintonia(objeto)}>{objeto.sintonizado ? 'Quitar sintonización' : 'Sintonizar'}</button>
              )}
              <button type="button" className="btn pri" onClick={() => { onCerrar(); editor.editar(objeto); }}><Icono d={UI.lapiz} size={16} /> Editar</button>
            </footer>
          )}
        </div>
      </section>
    </>
  );
}

type Pestana = 'todo' | SeccionObjeto;

/** Cabecera, pestañas y secciones; las habilidades, editables si es tuyo. */
function Datos({ datos, objeto }: { datos: Partial<Objeto>; objeto?: Objeto }) {
  const { estado, guardarObjeto, sinPermiso } = useCofre();
  const avisar = useAvisar();
  const ctx = contextoObjeto(estado, datos, objeto);
  const [pestana, setPestana] = useState<Pestana>('todo');
  const cuerpo = useRef<HTMLDivElement>(null);
  const editable = !!objeto && !sinPermiso({ objeto });
  const secciones = seccionesCon(ctx.r, datos, estado);
  if (editable && !secciones.includes('habilidades')) secciones.splice(secciones.filter((x) => x === 'combate' || x === 'efectos').length, 0, 'habilidades');
  const pestanas: Pestana[] = secciones.length > 1 ? ['todo', ...secciones] : [];
  const activa = pestanas.includes(pestana) ? pestana : 'todo';
  const elegir = (p: Pestana) => { setPestana(p); cuerpo.current?.scrollTo({ top: 0 }); };

  const guardarHabs = (l: HabilidadObjeto[], sinTextoLibre?: boolean) => {
    if (!objeto) return 'Solo se editan los objetos que tiene alguien';
    const nuevo: Objeto = { ...objeto, habilidades: l.length ? l : undefined };
    if (sinTextoLibre) delete nuevo.efectos;
    return guardarObjeto(nuevo, false, objeto);
  };

  return (
    <>
      <CabeceraObjeto datos={datos} objeto={objeto} dueno={ctx.dueno} sinIcono idTitulo="vo-t" />
      {datos.acceso && <p className="vo-acceso">{textoAcceso(datos)}</p>}
      {datos.corrosion && (
        <p className="vo-acceso vo-corroido">
          <span>{destruido(datos as Objeto) ? 'Destruida por la corrosión: ya no se puede equipar.' : 'En 2024 la corrosión se quita con Mending; en 2014 es permanente.'}</span>
          {editable && objeto && (
            <button type="button" className="hab-mini" title="La deja como nueva"
              onClick={() => { const { corrosion: _c, ...sana } = objeto; const m = guardarObjeto(sana, false, objeto); avisar(m ?? `${objeto.nombre}: sin corrosión`, !!m); }}>
              Quitar la corrosión
            </button>
          )}
        </p>
      )}
      {pestanas.length > 0 && (
        <nav className="vo-pestanas" role="tablist" aria-label="Secciones del objeto">
          {pestanas.map((p) => (
            <button key={p} type="button" role="tab" aria-selected={activa === p} className={activa === p ? 'on' : ''} onClick={() => elegir(p)}>
              {p === 'todo' ? 'Todo' : NOMBRE_SECCION[p]}
              {p === 'habilidades' && !!datos.habilidades?.length && <small>{datos.habilidades.length}</small>}
            </button>
          ))}
        </nav>
      )}
      <div ref={cuerpo} className="to-cuerpo vo-cuerpo" role={pestanas.length ? 'tabpanel' : undefined}>
        <CuerpoObjeto
          datos={datos} objeto={objeto} ctx={ctx} solo={activa === 'todo' ? undefined : [activa]}
          habilidades={editable || datos.habilidades?.length || datos.efectos?.trim() ? (<>
            {/* Solo los que llevan un dibujo del compendio: los caseros no tienen con qué compararse */}
            {editable && objeto?.imagenUrl?.includes('/compendio/') && <AlDiaObjeto objeto={objeto} />}
            <EditorHabilidadesObjeto o={objeto ?? datos} lista={datos.habilidades ?? []} onLista={guardarHabs} p={ctx.dueno} soloVer={!editable} textoLibre={datos.efectos} />
          </>) : undefined}
        />
      </div>
    </>
  );
}

function Recuperar({ ficha, onAviso, onHecho }: { ficha: FichaObjeto; onAviso: (t: string, e?: boolean) => void; onHecho: () => void }) {
  const { estado, rol, recuperarFicha, olvidarFicha } = useCofre();
  // D1: sacar de la biblioteca otra copia gratis solo lo ofrece al Máster; la jugadora ve quién lo tiene y puede quitarla
  const crea = !motivoCrearDeLaNada(rol);
  const [para, setPara] = useState<Propietario>({ tipo: 'alijo' });
  const [n, setN] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const tienen = objetosDeFicha(estado, ficha.id);
  const opciones: { p: Propietario; texto: string; color?: string }[] = [
    ...estado.personajes.map((p) => ({ p: { tipo: 'personaje' as const, id: p.id }, texto: primerNombre(p.nombre), color: p.color })),
    { p: { tipo: 'alijo' }, texto: 'Alijo' },
  ];
  const es = (p: Propietario) => JSON.stringify(p) === JSON.stringify(para);
  const recuperar = () => {
    const r = recuperarFicha(ficha.id, para, n);
    if (!r.ok) { setError(r.motivo); return; }
    onAviso(`${ficha.nombre}${n > 1 ? ` ×${n}` : ''} recuperado para ${nombreDe(estado, para)}`);
    onHecho();
  };
  const olvidar = () => {
    const r = olvidarFicha(ficha.id);
    if (!r.ok) { setError(r.motivo); return; }
    onAviso(`${ficha.nombre} quitado de la biblioteca`);
    onHecho();
  };
  return (
    <footer className="vo-recuperar">
      <p className="vo-tienen">
        {tienen.length
          ? <>Ahora lo tiene: {tienen.map((o, i) => <span key={o.id}>{i > 0 && ', '}<b>{nombreDe(estado, o.propietario)}</b>{o.cantidad > 1 ? ` ×${o.cantidad}` : ''}</span>)}</>
          : <>Nadie lo tiene ahora{ficha.ultimoDueno ? <> · lo tuvo por última vez <b>{ficha.ultimoDueno}</b></> : null}</>}
      </p>
      {crea && <div className="vo-rec-fila">
        <span className="k">Recuperar para</span>
        <div className="chips">
          {opciones.map((o) => (
            <button key={o.texto} type="button" className={`chip ${es(o.p) ? 'on' : ''}`} aria-pressed={es(o.p)} onClick={() => { setPara(o.p); setError(null); }}>
              {o.color ? <span className="punto" style={{ background: o.color }} /> : <Icono d={UI.cofre} size={14} />}{o.texto}
            </button>
          ))}
        </div>
      </div>}
      <div className="vo-rec-fila">
        {crea && <><span className="k">Cantidad</span>
        <div className="vo-cant">
          <button type="button" className="mini" aria-label="Uno menos" disabled={n <= 1} onClick={() => setN((x) => x - 1)}><Icono d={UI.menos} /></button>
          <output aria-live="polite">{n}</output>
          <button type="button" className="mini" aria-label="Uno más" disabled={n >= 99} onClick={() => setN((x) => x + 1)}><Icono d={UI.mas} /></button>
        </div></>}
        {error && <span className="ed-error" role="alert">{error}</span>}
        <span style={{ flex: 1 }} />
        {!tienen.length && <button type="button" className="btn peligro-sec" onClick={olvidar}>Quitar de la biblioteca</button>}
        {crea && <button type="button" className="btn pri" onClick={recuperar}>Recuperar</button>}
      </div>
    </footer>
  );
}

/** Oculto o visible en la biblioteca; solo su jugador puede volver a mostrarlo. */
function Oculto({ para, puede, enBiblioteca, onCambiar }: { para?: string; puede: boolean; enBiblioteca: boolean; onCambiar: (oculto: boolean) => void }) {
  const { estado } = useCofre();
  if (!enBiblioteca) return null;
  return (
    <div className="vo-oculto">
      <Icono d={UI.ojo} size={16} />
      <span>{para ? <>Oculto en la biblioteca: solo lo ve <b>{nombreReservado(estado, para)}</b></> : 'Visible en la biblioteca para toda la party'}</span>
      <button type="button" className="pbtn" disabled={!!para && !puede} title={para && !puede ? 'Solo su jugador puede volver a mostrarlo' : undefined} onClick={() => onCambiar(!para)}>
        {para ? 'Mostrar a todos' : 'Ocultar'}
      </button>
    </div>
  );
}
