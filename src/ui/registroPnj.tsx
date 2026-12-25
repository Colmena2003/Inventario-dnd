// Piezas comunes del registro de PNJ (C-5): el formulario de lo que se sabe de una persona (nombre, retrato, cargo,
// región, facción, estado, actitud, relaciones y notas) y su bloque de lectura. Las usan los dos registros: el del
// Máster en la Mesa (Pnj.tsx) y el de la party en el cofre (Conocidos.tsx).
import { useRef, useState, type ReactNode } from 'react';
import {
  ACTITUDES_PNJ, ESTADOS_PNJ, LARGO_CAMPO, LARGO_NOMBRE, LARGO_NOTAS, TIPOS_RELACION, type DatosPnj, type RelacionPnj,
} from '../domain/conocidos';
import { useCofre } from '../store/cofre';
import { Capa } from './Capa';
import { Campo, Seccion } from './camposEditor';
import { useEscape } from './Dialogos';
import { useCerrarSinPerder } from './preguntar';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';
import { Imagen } from './Imagen';

/** Otra persona del mismo registro, para elegirla en una relación. */
export interface PersonaRegistro { id: string; nombre: string }

export interface ValorRegistro {
  nombre: string;
  imagenUrl?: string;
  datos: DatosPnj;
  /** Solo en el registro del Máster. */
  notasDm?: string;
}

/**
 * El formulario. `personas`: las demás del registro (para las relaciones); `regiones`/`facciones`: las ya escritas, como
 * sugerencias. `conNotasDm`: el Máster ve el campo de lo secreto. `onGuardar` devuelve el motivo si no se pudo.
 */
export function EditorRegistro({ titulo, inicial, personas, regiones, facciones, conNotasDm, nota, onGuardar, onCerrar }: {
  titulo: string; inicial: ValorRegistro; personas: PersonaRegistro[]; regiones: string[]; facciones: string[];
  conNotasDm?: boolean; nota?: string; onGuardar: (v: ValorRegistro) => Promise<string | null> | string | null; onCerrar: () => void;
}) {
  const { prepararImagen } = useCofre();
  const [v, setV] = useState<ValorRegistro>(inicial);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const fichero = useRef<HTMLInputElement>(null);
  const cerrar = useCerrarSinPerder(v, onCerrar);
  useEscape(cerrar);
  const datos = (d: Partial<DatosPnj>) => setV((x) => ({ ...x, datos: { ...x.datos, ...d } }));
  const relaciones = v.datos.relaciones ?? [];
  const fijarRelacion = (i: number, r: Partial<RelacionPnj>) => datos({ relaciones: relaciones.map((x, j) => (j === i ? { ...x, ...r } : x)) });
  const otras = personas;

  const imagen = async (f: File | undefined) => {
    if (!f) return;
    setOcupado(true);
    try { const url = await prepararImagen(f); setV((x) => ({ ...x, imagenUrl: url })); }
    catch { setError('No se pudo leer la imagen'); }
    finally { setOcupado(false); }
  };
  const guardar = async () => {
    if (!v.nombre.trim()) { setError('Ponle un nombre'); return; }
    setOcupado(true);
    try {
      const motivo = await onGuardar({ ...v, datos: { ...v.datos, relaciones: relaciones.filter((r) => r.con && r.tipo.trim()) } });
      if (motivo) setError(motivo);
    } finally { setOcupado(false); }
  };

  return (
    <Capa>
      <div className="velo" onClick={cerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="rpnj-t" className="panel editor editor-criatura rpnj-editor">
        <Esquinas />
        <header className="ed-cab">
          <h2 id="rpnj-t">{titulo}</h2>
          <span className="ed-paso">{nota ?? 'Solo el nombre es obligatorio'}</span>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={cerrar}><Icono d={UI.cruz} /></button>
        </header>
        <div className="ed-cuerpo">
          <form className="ed-form" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
            <datalist id="rpnj-regiones">{regiones.map((r) => <option key={r} value={r} />)}</datalist>
            <datalist id="rpnj-facciones">{facciones.map((r) => <option key={r} value={r} />)}</datalist>
            <datalist id="rpnj-tipos">{TIPOS_RELACION.map((r) => <option key={r} value={r} />)}</datalist>
            <Seccion titulo="Quién es">
              <div className="rpnj-retrato" style={{ gridColumn: 'span 2' }}>
                <button type="button" className={`rpnj-foto ${v.imagenUrl ? '' : 'vacia'}`} onClick={() => fichero.current?.click()} aria-label={v.imagenUrl ? 'Cambiar retrato' : 'Subir retrato'} disabled={ocupado}>
                  <Imagen src={v.imagenUrl} alt="" siFalla={<><Icono d={UI.camara} /><span>Retrato</span></>} />
                </button>
                {v.imagenUrl && <button type="button" className="pbtn" onClick={() => setV((x) => ({ ...x, imagenUrl: undefined }))}><Icono d={UI.papelera} />Quitar</button>}
                <input ref={fichero} type="file" accept="image/*" hidden onChange={(e) => { void imagen(e.target.files?.[0]); e.target.value = ''; }} />
              </div>
              <div className="rpnj-quien" style={{ gridColumn: 'span 6' }}>
                <Campo label="Nombre" ancho="1 / -1">
                  <input value={v.nombre} maxLength={LARGO_NOMBRE} placeholder="Osric Valdemar" autoFocus onChange={(e) => { setV((x) => ({ ...x, nombre: e.target.value })); setError(''); }} />
                </Campo>
                <Campo label="Cargo u oficio" ancho="1 / -1">
                  <input value={v.datos.cargo ?? ''} maxLength={LARGO_CAMPO} placeholder="Alcalde de Puertoniebla" onChange={(e) => datos({ cargo: e.target.value })} />
                </Campo>
              </div>
              <Campo label="Región" ancho={4}>
                <input list="rpnj-regiones" value={v.datos.region ?? ''} maxLength={LARGO_CAMPO} placeholder="Costa del Norte" onChange={(e) => datos({ region: e.target.value })} />
              </Campo>
              <Campo label="Facción" ancho={4}>
                <input list="rpnj-facciones" value={v.datos.faccion ?? ''} maxLength={LARGO_CAMPO} placeholder="Consejo de Mercaderes" onChange={(e) => datos({ faccion: e.target.value })} />
              </Campo>
              <Chips titulo="Estado" ancho={4} opciones={ESTADOS_PNJ} valor={v.datos.estado} onCambio={(estado) => datos({ estado })} />
              <Chips titulo="Actitud con la party" ancho={4} opciones={ACTITUDES_PNJ} valor={v.datos.actitud} onCambio={(actitud) => datos({ actitud })} />
            </Seccion>
            <Seccion titulo="Relaciones" nota={otras.length ? 'Se lee «Osric es Padre de Liesl». Elige una de las sugerencias o escribe otra.' : 'Cuando haya más personas en el registro, podrás unirlas aquí.'}>
              <div className="rpnj-relaciones" style={{ gridColumn: 'span 8' }}>
                {relaciones.map((r, i) => (
                  <div key={i} className="rpnj-relacion">
                    <span className="rpnj-es">{v.nombre.trim().split(' ')[0] || 'Es'}</span>
                    <input list="rpnj-tipos" aria-label="Relación" placeholder="Padre de" value={r.tipo} maxLength={LARGO_CAMPO} onChange={(e) => fijarRelacion(i, { tipo: e.target.value })} />
                    <select aria-label="Con quién" value={r.con} onChange={(e) => fijarRelacion(i, { con: e.target.value })}>
                      <option value="">Elige a quién…</option>
                      {otras.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                      {r.con && !otras.some((p) => p.id === r.con) && <option value={r.con}>(ya no está en el registro)</option>}
                    </select>
                    <button type="button" className="ibtn" aria-label="Quitar relación" onClick={() => datos({ relaciones: relaciones.filter((_, j) => j !== i) })}><Icono d={UI.papelera} size={16} /></button>
                  </div>
                ))}
                {otras.length > 0 && (
                  <button type="button" className="pbtn" onClick={() => datos({ relaciones: [...relaciones, { tipo: '', con: '' }] })}><Icono d={UI.mas} />Añadir relación</button>
                )}
              </div>
            </Seccion>
            <Seccion titulo="Notas">
              <Campo label={conNotasDm ? 'Notas (pueden pasar a la party)' : 'Notas'} ancho={8}>
                <textarea rows={4} value={v.datos.notas ?? ''} maxLength={LARGO_NOTAS} placeholder="Nos contrató para escoltar el cargamento de sal." onChange={(e) => datos({ notas: e.target.value })} />
              </Campo>
              {conNotasDm && (
                <Campo label="Solo el Máster (no pasa nunca a la party)" ancho={8}>
                  <textarea rows={3} value={v.notasDm ?? ''} maxLength={LARGO_NOTAS} placeholder="Está aliado en secreto con los contrabandistas." onChange={(e) => setV((x) => ({ ...x, notasDm: e.target.value }))} />
                </Campo>
              )}
            </Seccion>
          </form>
        </div>
        <footer className="ed-pie">
          {error && <span className="ed-error" role="alert">{error}</span>}
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={ocupado} onClick={() => void guardar()}>Guardar</button>
        </footer>
      </section>
    </Capa>
  );
}

function Chips<T extends string>({ titulo, ancho, opciones, valor, onCambio }: {
  titulo: string; ancho: number; opciones: { id: T; texto: string }[]; valor: T | undefined; onCambio: (v: T | undefined) => void;
}) {
  return (
    <div className="campo" style={{ gridColumn: `span ${ancho}` }}>
      <span className="k">{titulo}</span>
      <div className="chips" role="radiogroup" aria-label={titulo}>
        {opciones.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={valor === o.id} className={`chip ${valor === o.id ? 'on' : ''}`} onClick={() => onCambio(valor === o.id ? undefined : o.id)}>{o.texto}</button>
        ))}
      </div>
    </div>
  );
}

/** «Padre de» se lee «es padre de»; «Trabaja para», «trabaja para» (sin «es»). */
const PARENTESCO = /^(padre|madre|hij[oa]|herman[oa]|pareja|pariente|amig[oa]|aliad[oa]|rival|enemig[oa]|jef[ea]|mentor|mentora|prometid[oa]|espos[oa]|ti[oa]|prim[oa]|abuel[oa]|niet[oa]|sobrin[oa])\b/i;
export const fraseHacia = (tipo: string) => {
  const t = tipo.trim().charAt(0).toLocaleLowerCase('es') + tipo.trim().slice(1);
  return PARENTESCO.test(t) ? `es ${t}` : t;
};

/** Una relación ya resuelta, para enseñarla. */
export interface RelacionVista { tipo: string; quien: { id: string; nombre: string } }

/** Lo que se sabe de una persona, para leer: estado y actitud, región y facción, relaciones y notas. */
export function BloqueRegistro({ nombre, datos, juego, relaciones, hacia, onAbrir, extra }: {
  nombre: string; datos: DatosPnj; juego?: string; relaciones: RelacionVista[]; hacia?: RelacionVista[]; onAbrir?: (id: string) => void; extra?: ReactNode;
}) {
  const estado = ESTADOS_PNJ.find((x) => x.id === datos.estado);
  const actitud = ACTITUDES_PNJ.find((x) => x.id === datos.actitud);
  const persona = (r: RelacionVista) => (onAbrir
    ? <button type="button" className="rpnj-enlace" onClick={() => onAbrir(r.quien.id)}>{r.quien.nombre}</button>
    : <b>{r.quien.nombre}</b>);
  return (
    <div className="rpnj-bloque">
      {(estado || actitud) && (
        <div className="rpnj-sellos">
          {estado && <span className={`rpnj-sello estado-${estado.id}`}>{estado.texto}</span>}
          {actitud && <span className={`rpnj-sello actitud-${actitud.id}`}>{actitud.texto}</span>}
        </div>
      )}
      <dl className="cr-detalles">
        {juego && <div><dt>Raza y clase</dt><dd>{juego}</dd></div>}
        {datos.region && <div><dt>Región</dt><dd>{datos.region}</dd></div>}
        {datos.faccion && <div><dt>Facción</dt><dd>{datos.faccion}</dd></div>}
      </dl>
      {(relaciones.length > 0 || (hacia?.length ?? 0) > 0) && (
        <section className="cr-secciones">
          <h3 className="est-sec">Relaciones</h3>
          <ul className="rpnj-lista-rel">
            {relaciones.map((r, i) => <li key={`a${i}`}><span className="rpnj-tipo">{r.tipo}</span> {persona(r)}</li>)}
            {/* Las que llevan a esta persona desde otra: «Osric es padre de Liesl» */}
            {hacia?.map((r, i) => <li key={`b${i}`}>{persona(r)} <span className="rpnj-tipo">{fraseHacia(r.tipo)}</span> {nombre.split(' ')[0]}</li>)}
          </ul>
        </section>
      )}
      {datos.notas && (
        <section className="cr-secciones">
          <h3 className="est-sec">Notas</h3>
          <p className="pnj-texto">{datos.notas}</p>
        </section>
      )}
      {extra}
    </div>
  );
}
