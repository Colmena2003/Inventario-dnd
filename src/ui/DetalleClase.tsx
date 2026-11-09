// La ficha de una clase en el compendio: sus datos, los rasgos de cada nivel (se despliegan para leerlos), la tabla
// por nivel y, en su propio apartado, las subclases de esa clase con sus rasgos. Es lo que leerá el creador de
// personaje para añadir lo que toca a cada nivel.

import { useState } from 'react';
import { ABREV_CAR, NOMBRE_HAB } from '../domain/catalogo';
import type { EntradaClase, RasgoClase, SubclaseCompendio } from '../domain/compendio';

const PROGRESION = { completo: 'Lanzador completo', medio: 'Medio lanzador', tercio: 'Un tercio', pacto: 'Magia de pacto', artifice: 'Medio lanzador (redondea arriba)' };

function Rasgo({ r }: { r: RasgoClase }) {
  return (
    <details className="cl-rasgo">
      <summary><span className="cl-nv">{r.nivel}</span><b>{r.nombre}</b>{r.mejora && <em>mejora</em>}{r.deSubclase && <em>subclase</em>}</summary>
      {r.descripcion.split('\n\n').map((t, i) => <p key={i}>{t}</p>)}
    </details>
  );
}

function Subclase({ s }: { s: SubclaseCompendio }) {
  return (
    <details className="cl-sub">
      <summary><b>{s.nombre}</b><span className="cl-libro">{s.libro}</span></summary>
      {s.conjuros && <p className="cl-sub-conj">{s.conjuros}</p>}
      <div className="cl-rasgos">{s.rasgos.map((r, i) => <Rasgo key={i} r={r} />)}</div>
    </details>
  );
}

/** La tabla por nivel: competencia, rasgos y las columnas de la clase (furias, espacios…). */
export function Tabla({ x }: { x: EntradaClase }) {
  const cols = x.columnas ?? [];
  return (
    <div className="cl-tabla-caja">
      <table className="cl-tabla">
        <thead><tr><th>Nv</th><th>Comp.</th><th className="izq">Rasgos</th>{cols.map((c) => <th key={c}>{c.replace(/^Espacios de nivel /, '')}</th>)}</tr></thead>
        <tbody>
          {(x.tabla ?? []).map((f) => (
            <tr key={f.nivel}>
              <td>{f.nivel}</td><td>+{f.competencia}</td><td className="izq">{f.rasgos.join(', ')}</td>
              {f.valores.map((v, i) => <td key={i}>{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {cols.some((c) => c.startsWith('Espacios de nivel')) && <p className="cl-nota">Las columnas con un número son los espacios de conjuro de ese nivel.</p>}
    </div>
  );
}

export function DetalleClase({ x }: { x: EntradaClase }) {
  const [vista, setVista] = useState<'rasgos' | 'tabla' | 'subclases'>('rasgos');
  const comp = x.competencias;
  const subclases = x.subclases ?? [];
  const pestana = (id: typeof vista, texto: string, extra?: number) => (
    <button type="button" role="tab" aria-selected={vista === id} className={vista === id ? 'on' : ''} onClick={() => setVista(id)}>
      {texto}{extra != null && <span className="cl-cuenta">{extra}</span>}
    </button>
  );
  return (
    <>
      <dl className="comp-datos">
        <div><dt>Dado de golpe</dt><dd>d{x.dadoGolpe}</dd></div>
        <div><dt>Principal</dt><dd>{ABREV_CAR[x.principal]}</dd></div>
        <div><dt>Salvaciones</dt><dd>{x.salvaciones.map((c) => ABREV_CAR[c]).join(', ')}</dd></div>
        {x.nivelSubclase && <div><dt>Subclase</dt><dd>A nivel {x.nivelSubclase}</dd></div>}
        {x.conjuros && <div><dt>Conjuros</dt><dd>{ABREV_CAR[x.conjuros.caracteristica]} · {PROGRESION[x.conjuros.progresion]}</dd></div>}
        {x.multiclase && <div><dt>Multiclase</dt><dd>{x.multiclase}</dd></div>}
        {comp && (comp.armaduras.length > 0 || comp.armas.length > 0) && (
          <div className="ancho"><dt>Competencias</dt><dd>{[comp.armaduras.length ? `Armaduras ${comp.armaduras.join(', ')}` : '', comp.armas.length ? `armas ${comp.armas.join(', ')}` : '', ...comp.herramientas].filter(Boolean).join(' · ')}</dd></div>
        )}
        {comp && comp.habilidades.elige > 0 && (
          <div className="ancho"><dt>Habilidades</dt><dd>Elige {comp.habilidades.elige}{comp.habilidades.de.length ? ` de: ${comp.habilidades.de.map((h) => NOMBRE_HAB[h]).join(', ')}` : ' cualesquiera'}</dd></div>
        )}
        {(x.elecciones ?? []).length > 0 && (
          <div className="ancho"><dt>Se elige por el camino</dt><dd>{x.elecciones!.map((e) => `${e.nombre} (desde nivel ${Object.keys(e.porNivel)[0]})`).join(' · ')}</dd></div>
        )}
      </dl>

      <nav className="cl-pestanas" role="tablist" aria-label="Apartados de la clase">
        {pestana('rasgos', 'Rasgos', x.rasgos?.length)}
        {pestana('tabla', 'Tabla')}
        {pestana('subclases', 'Subclases', subclases.length)}
      </nav>

      {vista === 'rasgos' && <div className="cl-rasgos">{(x.rasgos ?? []).map((r, i) => <Rasgo key={i} r={r} />)}</div>}
      {vista === 'tabla' && <Tabla x={x} />}
      {vista === 'subclases' && (
        <section className="cl-subs" aria-label={x.tituloSubclase}>
          <p className="cl-nota">{x.tituloSubclase}: se elige a nivel {x.nivelSubclase}. Pulsa una para ver sus rasgos.</p>
          {subclases.map((s) => <Subclase key={s.id} s={s} />)}
        </section>
      )}
    </>
  );
}
