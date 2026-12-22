// Los rasgos y habilidades del personaje dentro del editor «Crear a mano»: se ven agrupados por origen, se leen, se
// añaden, se modifican y se quitan. Es el mismo sistema de la ficha (HabilidadPj, validación y limpieza de
// domain/habilidades.ts), pero trabaja sobre el borrador del editor, así que sirve también para un personaje que aún no
// existe; lo que se hace se guarda con «Guardar ficha». Los conjuros se llevan en su pestaña de la ficha.

import { useState } from 'react';
import { borrarHabilidad, guardarHabilidad, mecanicaDe, tiradasDe } from '../../domain/habilidades';
import { estadoVacio } from '../../domain/objetos';
import type { HabilidadPj, Personaje, TipoHabilidadPj } from '../../domain/tipos';
import { CamposHabilidad } from '../Habilidades';
import { UI } from '../iconos';
import { Icono } from '../piezas';
import { TextoRasgo } from '../TablasRasgo';
import { esIlustracion } from '../glifos';

const TIPOS: { id: TipoHabilidadPj; nombre: string }[] = [
  { id: 'raza', nombre: 'Raza' }, { id: 'origen', nombre: 'Trasfondo' }, { id: 'clase', nombre: 'Clase' }, { id: 'subclase', nombre: 'Subclase' },
  { id: 'dote', nombre: 'Dote' }, { id: 'homebrew', nombre: 'Casero' }, { id: 'otro', nombre: 'Otro' },
];
const nombreTipo = (t?: TipoHabilidadPj) => TIPOS.find((x) => x.id === (t ?? 'otro'))?.nombre ?? 'Otro';

const VACIO: HabilidadPj = { id: '', nombre: '', tipo: 'otro', mecanica: 'texto', descripcion: '' };

export function PanelRasgos({ p, cambiar }: { p: Personaje; cambiar: (c: Partial<Personaje>) => void }) {
  const [editando, setEditando] = useState<HabilidadPj | null>(null);
  const [preparandoImagen, setPreparandoImagen] = useState(false);
  const [borrando, setBorrando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<TipoHabilidadPj | 'todos'>('todos');
  const todos = (p.habilidades ?? []).filter((h) => !h.conjuro);
  const lista = todos.filter((h) => filtro === 'todos' || (h.tipo ?? 'otro') === filtro);
  const conjuros = (p.habilidades ?? []).length - todos.length;

  /** Aplica una operación del dominio sobre el borrador (un estado de mentira con solo este personaje). */
  const aplicar = (f: (e: ReturnType<typeof estadoVacio>, id: string) => ReturnType<typeof estadoVacio>) => {
    const id = p.id || '__nuevo';
    const r = f({ ...estadoVacio(), personajes: [{ ...p, id }] }, id);
    cambiar({ habilidades: r.personajes[0].habilidades });
  };

  const guardar = () => {
    if (!editando) return;
    try {
      aplicar((e, id) => guardarHabilidad(e, id, { ...editando, usos: editando.usosMax ? Math.min(editando.usos ?? editando.usosMax, editando.usosMax) : undefined }));
      setEditando(null); setError(null);
    } catch (err) { setError((err as Error).message); }
  };

  return (
    <div className="cw-rasgos-panel">
      <div className="cw-rasgos-barra">
        <div className="chips">
          <button type="button" className={`chip ${filtro === 'todos' ? 'on' : ''}`} onClick={() => setFiltro('todos')}>Todos · {todos.length}</button>
          {TIPOS.filter((t) => todos.some((h) => (h.tipo ?? 'otro') === t.id)).map((t) => (
            <button key={t.id} type="button" className={`chip ${filtro === t.id ? 'on' : ''}`} onClick={() => setFiltro(t.id)}>{t.nombre}</button>
          ))}
        </div>
        <button type="button" className="btn pri" onClick={() => { setEditando({ ...VACIO }); setError(null); }}><Icono d={UI.mas} /> Añadir rasgo</button>
      </div>

      {editando && (
        <div className="cw-rasgo-form-completo">
          <div className="hab-editor">
            <CamposHabilidad key={editando.id} p={p} b={editando} sinConjuro onPreparandoImagen={setPreparandoImagen} cambiar={(c) => { setError(null); setEditando((x) => (x ? { ...x, ...c } : x)); }} />
          </div>
          {error && <p className="ed-error" role="alert">{error}</p>}
          <div className="cw-rasgo-form-pie">
            <button type="button" className="btn sec" onClick={() => { setEditando(null); setError(null); }}>Cancelar</button>
            <button type="button" className="btn pri" disabled={preparandoImagen} onClick={guardar}>{p.habilidades?.some((h) => h.id === editando.id) ? 'Guardar rasgo' : 'Añadir'}</button>
          </div>
        </div>
      )}

      {!lista.length && !editando && <p className="cr-nota">{todos.length ? 'Ningún rasgo de este origen.' : 'Todavía no tiene rasgos. Añade los de su raza, su clase o sus dotes.'}</p>}
      <ul className="cw-rasgos-lista">
        {lista.map((h) => (
          <li key={h.id}>
            <details>
              <summary><b>{h.nombre}</b><span className="cw-tipo">{nombreTipo(h.tipo)}</span>{h.coste && <small>{h.coste}</small>}{h.usosMax ? <small>{h.usosMax} {h.usosMax === 1 ? 'uso' : 'usos'}</small> : null}</summary>
              <div className="cw-rasgo-cuerpo">
                {esIlustracion(h) && <img className="ilustracion-rasgo" src={h.iconoUrl} alt={h.nombre} />}
                <TextoRasgo texto={h.descripcion ?? ''} edicion={p.edicion} />
                {!h.descripcion && <p className="cr-nota">Sin descripción.</p>}
                <div className="cw-rasgo-acciones">
                  <button type="button" className="pbtn" onClick={() => { setEditando({ ...h, mecanica: mecanicaDe(h), tiradas: tiradasDe(h) }); setError(null); }}><Icono d={UI.lapiz} />Modificar</button>
                  {borrando === h.id
                    ? <><button type="button" className="btn peligro" onClick={() => { aplicar((e, id) => borrarHabilidad(e, id, h.id)); setBorrando(null); }}>Sí, quitar</button><button type="button" className="btn sec" onClick={() => setBorrando(null)}>No</button></>
                    : <button type="button" className="pbtn" onClick={() => setBorrando(h.id)}><Icono d={UI.papelera} />Quitar</button>}
                </div>
              </div>
            </details>
          </li>
        ))}
      </ul>
      {conjuros > 0 && <p className="cr-nota">Además lleva {conjuros} {conjuros === 1 ? 'conjuro' : 'conjuros'}: se gestionan en la pestaña Conjuros de su ficha.</p>}
    </div>
  );
}
