// Botones para elegir edición de D&D (ediciones.ts): las reglas de la partida en Ajustes y el filtro de cada
// buscador de contenido (biblioteca, bestiario y lo que venga: conjuros, dotes, razas…).

import { EDICIONES, type Edicion, type FiltroEdicion } from '../domain/ediciones';

/** Con `todas`, añade «Las dos» (para filtrar). */
export function SelectorEdicion<T extends FiltroEdicion>({ valor, onCambio, todas, deshabilitado, etiqueta = 'Edición' }: {
  valor: T;
  onCambio: (v: T) => void;
  todas?: boolean;
  deshabilitado?: boolean;
  etiqueta?: string;
}) {
  const opciones: { id: FiltroEdicion; texto: string; titulo: string }[] = [
    ...(todas ? [{ id: 'todas' as const, texto: 'Las dos', titulo: 'Contenido de 2014 y de 2024' }] : []),
    ...EDICIONES.map((e) => ({ id: e.id, texto: e.id, titulo: e.nombre })),
  ];
  return (
    <div className="selector-edicion" role="radiogroup" aria-label={etiqueta}>
      <span className="k">{etiqueta}</span>
      {opciones.map((o) => (
        <button
          key={o.id} type="button" role="radio" aria-checked={valor === o.id} title={o.titulo} disabled={deshabilitado}
          className={`chip ${valor === o.id ? 'on' : ''}`} onClick={() => onCambio(o.id as T)}
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

/** Campo de un editor: a qué edición pertenece un contenido (vacío: a las dos). */
export function CampoEdicion({ valor, onCambio, ancho = 2 }: { valor?: Edicion; onCambio: (v: Edicion | undefined) => void; ancho?: number }) {
  return (
    <label className="campo" style={{ gridColumn: `span ${ancho}` }}>
      <span className="k">Edición</span>
      <select value={valor ?? ''} onChange={(e) => onCambio((e.target.value || undefined) as Edicion | undefined)}>
        <option value="">Las dos</option>
        {EDICIONES.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
      </select>
    </label>
  );
}

/** Marca pequeña con la edición de un contenido («2024»); nada si vale para las dos. */
export function EtiquetaEdicion({ edicion }: { edicion?: Edicion }) {
  if (!edicion) return null;
  return <span className="etq-edicion" title={EDICIONES.find((e) => e.id === edicion)?.nombre}>{edicion}</span>;
}
