// Traer algo del manual a lo que se está escribiendo: partir de una clase o subclase entera, o coger un rasgo suelto. Es una
// ayuda discreta: un enlace que se despliega solo si se pide.

import { useState } from 'react';
import type { EntradaClase, RasgoClase, SubclaseCompendio } from '../../domain/compendio';
import { claseDesdeManual, rasgoDelManual, rasgosPropios, subclaseDesdeManual } from '../../domain/manualACasera';
import type { Catalogo } from '../../domain/progresion';
import type { ClaseCasera, RasgoCasero, SubclaseCasera } from '../../domain/tiposCasero';
import { IconoRasgo } from '../glifos';
import { nuevoIdCasero } from './EditorRasgo';

const delManual = (cat: Catalogo | null) => (cat?.clases ?? []).filter((x) => !x.casera);
const susSubclases = (x: EntradaClase | undefined) => (x?.subclases ?? []).filter((s) => !s.casera);

/** Cambia la clase en blanco por una copia de la del manual; conserva lo que ya se hubiera puesto. */
export function PartirDeClase({ c, cat, onCopia }: { c: ClaseCasera; cat: Catalogo | null; onCopia: (c: ClaseCasera) => void }) {
  const [abierto, setAbierto] = useState(false);
  if (!abierto) return <button type="button" className="enlace hb-discreto" disabled={!cat} onClick={() => setAbierto(true)}>Partir de una clase del manual</button>;
  return (
    <div className="hb-discreto hb-par"><span>Copiar los rasgos de</span>
      <select aria-label="Clase del manual de la que partir" autoFocus value="" onChange={(e) => { const x = delManual(cat).find((y) => y.id === e.target.value); if (x) { const n = claseDesdeManual(x, nuevoIdCasero); onCopia({ ...n, id: c.id, modo: c.modo, nombre: c.nombre, iconoUrl: c.iconoUrl ?? (c.icono ? undefined : n.iconoUrl), icono: c.icono, color: c.color, lema: c.lema, descripcion: c.descripcion, historia: c.historia }); } }}>
        <option value="">Elige una…</option>{delManual(cat).map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
      </select>
      <button type="button" className="enlace" onClick={() => setAbierto(false)}>Dejarlo</button>
    </div>
  );
}

/** Lo mismo con una subclase: de la clase para la que se escribe o de cualquier otra. */
export function PartirDeSubclase({ s, cat, onCopia }: { s: SubclaseCasera; cat: Catalogo | null; onCopia: (s: SubclaseCasera) => void }) {
  const [abierto, setAbierto] = useState(false);
  if (!abierto) return <button type="button" className="enlace hb-discreto" disabled={!cat} onClick={() => setAbierto(true)}>Partir de una subclase del manual</button>;
  const clases = delManual(cat).sort((a, b) => Number(b.ingles === s.deClase) - Number(a.ingles === s.deClase));
  return (
    <div className="hb-discreto hb-par"><span>Copiar los rasgos de</span>
      <select aria-label="Subclase del manual de la que partir" autoFocus value="" onChange={(e) => {
        for (const x of clases) { const y = susSubclases(x).find((z) => z.id === e.target.value); if (y) { const n = subclaseDesdeManual(y, x, nuevoIdCasero); onCopia({ ...s, rasgos: n.rasgos, ...(n.elecciones ? { elecciones: n.elecciones } : {}), iconoUrl: s.iconoUrl ?? (s.icono ? undefined : n.iconoUrl) }); return; } }
      }}>
        <option value="">Elige una…</option>{clases.map((x) => <optgroup key={x.id} label={x.nombre}>{susSubclases(x).map((y) => <option key={y.id} value={y.id}>{y.nombre}</option>)}</optgroup>)}
      </select>
      <button type="button" className="enlace" onClick={() => setAbierto(false)}>Dejarlo</button>
    </div>
  );
}

/** Un rasgo suelto del manual, a su nivel. `de`: el nombre en español de la clase, para que cuente como ella. */
export function TraerRasgo({ cat, onTraer }: { cat: Catalogo | null; onTraer: (r: RasgoCasero, de: string) => void }) {
  const [id, setId] = useState<string | null>(null);
  if (id === null) return <button type="button" className="enlace hb-discreto" disabled={!cat} onClick={() => setId('')}>Traer un rasgo del manual</button>;
  const clases = delManual(cat), clase = clases.find((x) => x.id === id || susSubclases(x).some((s) => s.id === id)), sub: SubclaseCompendio | undefined = susSubclases(clase).find((s) => s.id === id);
  const rasgos: RasgoClase[] = sub ? sub.rasgos.filter((r) => r.descripcion) : clase ? rasgosPropios(clase) : [];
  return (
    <div className="hb-pieza hb-delmanual">
      <div className="hb-par"><span>Rasgos de</span>
        <select aria-label="De qué clase o subclase" autoFocus value={id} onChange={(e) => setId(e.target.value)}><option value="">Elige una…</option>{clases.map((x) => <optgroup key={x.id} label={x.nombre}><option value={x.id}>{x.nombre}</option>{susSubclases(x).map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}</optgroup>)}</select>
        <button type="button" className="enlace" onClick={() => setId(null)}>Cerrar</button>
      </div>
      {rasgos.length > 0 && <div className="hb-delmanual-lista">{rasgos.map((r, i) => <button key={i} type="button" className="hb-chapa" title={r.descripcion.slice(0, 400)} onClick={() => onTraer(rasgoDelManual(r, sub?.nombre ?? clase!.nombre, nuevoIdCasero), clase!.nombre)}><IconoRasgo h={{ nombre: r.nombre, tipo: sub ? 'subclase' : 'clase' }} tam={34} /><span>{r.nombre}<small>Nivel {r.nivel}</small></span></button>)}</div>}
    </div>
  );
}
