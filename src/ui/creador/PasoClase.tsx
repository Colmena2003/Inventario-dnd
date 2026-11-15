// Etapa «Clase»: se elige la clase y el nivel con el que empieza, y debajo aparece su progresión como en un compendio:
// un bloque por nivel, del 1 al elegido, con lo que se gana solo (rasgos, PV, magia) y, en ese mismo nivel, lo que hay
// que decidir (habilidades en el 1, subclase, mejora o dote, estilos, invocaciones…). Nada de decisiones al final.

import { useMemo, useRef } from 'react';
import { NOMBRE_CAR } from '../../domain/catalogo';
import { decisionesDe, elegidoDe, habilidadesDeClase, habilidadesDeOrigen, recorrido, type PasoDeNivel } from '../../domain/creador';
import type { DecisionesNivel } from '../../domain/progresion';
import { useCofre } from '../../store/cofre';
import { Emblema } from '../CompendioClases';
import { Bloque, DecisionesDeNivel, ElegirHabilidades, Rasgo, type PropsPaso } from './piezasCreador';

const NIVEL_MAX = 20;

export function PasoClase({ b, cat, cambiar, ir }: PropsPaso) {
  const { estado } = useCofre();
  const el = elegidoDe(b, cat);
  const clase = el.clase;
  const pasos = useMemo(() => recorrido(estado, b, cat, el), [estado, b, cat, el]);
  const cuerpo = useRef<HTMLDivElement>(null);
  const habs = clase && habilidadesDeClase(clase);

  const poner = (n: number, d: DecisionesNivel) => {
    const l = [...b.niveles];
    while (l.length < n) l.push({});
    l[n - 1] = d;
    cambiar({ niveles: l });
  };
  const irANivel = (n: number) => cuerpo.current?.querySelector(`#cw-nivel-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const hecho = (p: PasoDeNivel) => !p.falta.length && (p.nivel !== 1 || !habs || (decisionesDe(b, 1).habilidades?.length ?? 0) === habs.elige);

  return (
    <div className="cw-clase-paso">
      <section className="cw-clases" aria-label="Clase">
        {cat.clases.map((c) => (
          <button key={c.id} type="button" aria-pressed={c.id === b.claseId} className={`cw-clase ${c.id === b.claseId ? 'on' : ''}`} onClick={() => c.id !== b.claseId && cambiar({ claseId: c.id, niveles: [] })}>
            <Emblema x={c} tam={52} />
            <b>{c.nombre}</b>
            <small>d{c.dadoGolpe} · {NOMBRE_CAR[c.principal]}</small>
          </button>
        ))}
      </section>

      {!clase ? <p className="cw-vacio-grande">Elige una clase para ver todo lo que gana nivel a nivel.</p> : (
        <div className="cw-clase-cuerpo">
          <aside className="cw-clase-lateral">
            <section className="cw-nivel-inicial">
              <h5>Nivel inicial</h5>
              <div className="cw-nivel-ctl">
                <button type="button" className="ibtn" aria-label="Bajar un nivel" disabled={b.nivel <= 1} onClick={() => cambiar({ nivel: b.nivel - 1 })}>−</button>
                <output aria-live="polite">{b.nivel}</output>
                <button type="button" className="ibtn" aria-label="Subir un nivel" disabled={b.nivel >= NIVEL_MAX} onClick={() => cambiar({ nivel: b.nivel + 1 })}>+</button>
              </div>
              <input type="range" min={1} max={NIVEL_MAX} value={b.nivel} aria-label="Nivel inicial" onChange={(e) => cambiar({ nivel: Number(e.target.value) })} />
              <p className="cr-nota">Verás todo lo que da la clase desde el nivel 1 hasta el {b.nivel}.</p>
            </section>
            <section className="cw-resumen-clase">
              <h4>{clase.nombre}</h4>
              <dl>
                <dt>Dado de golpe</dt><dd>d{clase.dadoGolpe}</dd>
                <dt>Salvaciones</dt><dd>{clase.salvaciones.map((c) => NOMBRE_CAR[c]).join(' y ')}</dd>
                {clase.competencias && <><dt>Armaduras</dt><dd>{clase.competencias.armaduras.join(', ') || 'Ninguna'}</dd><dt>Armas</dt><dd>{clase.competencias.armas.join(', ') || 'Ninguna'}</dd></>}
                {!!clase.competencias?.herramientas.length && <><dt>Herramientas</dt><dd>{clase.competencias.herramientas.join(', ')}</dd></>}
              </dl>
            </section>
            <nav className="cw-nivel-nav" aria-label="Niveles">
              {pasos.map((p) => (
                <button key={p.nivel} type="button" className={`${hecho(p) ? 'ok' : 'falta'}`} title={hecho(p) ? `Nivel ${p.nivel}: decidido` : `Nivel ${p.nivel}: faltan decisiones`} onClick={() => irANivel(p.nivel)}>
                  {p.nivel}
                </button>
              ))}
            </nav>
          </aside>

          <div className="cw-linea" ref={cuerpo}>
            {pasos.map((p) => {
              const d = decisionesDe(b, p.nivel);
              const rasgos = [...p.g.rasgos, ...p.g.rasgosSubclase];
              const ok = hecho(p);
              const gc = p.g.conjuros;
              return (
                <article key={p.nivel} id={`cw-nivel-${p.nivel}`} className={`cw-nivel ${ok ? 'ok' : 'falta'}`}>
                  <header>
                    <span className="cw-rombo">{p.nivel}</span>
                    <h3>Nivel {p.nivel}</h3>
                    <span className={`cr-sello ${ok ? 'ok' : ''}`}>{ok ? 'Listo' : 'Por decidir'}</span>
                  </header>
                  <div className="cw-nivel-grid">
                    <div className="cw-gana">
                      <h5>Obtienes</h5>
                      <ul className="cw-gana-lista">
                        <li><b>{p.g.primerNivel ? `${p.g.pvDado} PV` : `d${p.g.pvDado} PV (fijo ${p.g.pvFijo})`}</b> <span>+ Constitución</span></li>
                        {rasgos.map((r) => (
                          <li key={r.nombre + r.nivel}>
                            <details><summary>{r.nombre}{r.deSubclase ? <i> subclase</i> : null}</summary><Rasgo texto={r.descripcion} /></details>
                          </li>
                        ))}
                        {gc && (
                          <li className="cw-magia">
                            <b>Magia: </b>
                            {[gc.trucos ? `${gc.trucos} ${gc.trucos === 1 ? 'truco' : 'trucos'}` : '', gc.modo !== 'lista' && gc.conjuros ? `${gc.conjuros} ${gc.conjuros === 1 ? 'conjuro' : 'conjuros'}` : ''].filter(Boolean).join(' y ') || 'nuevos conjuros'}
                            {gc.nivelMax > 0 && ` (hasta nivel ${gc.nivelMax})`}
                            <button type="button" className="enlace" onClick={() => ir('conjuros')}>Elegir en Conjuros</button>
                          </li>
                        )}
                        {!rasgos.length && !gc && <li className="cw-sin">Solo más puntos de vida.</li>}
                      </ul>
                    </div>
                    <div className="cw-decide">
                      {p.nivel === 1 && habs && (
                        <Bloque titulo="Habilidades de clase" ok={(d.habilidades?.length ?? 0) === habs.elige}>
                          <ElegirHabilidades cuantas={habs.elige} de={habs.de} valor={d.habilidades} yaTiene={habilidadesDeOrigen(b, el)} onCambio={(habilidades) => poner(1, { ...d, habilidades })} />
                        </Bloque>
                      )}
                      <DecisionesDeNivel cat={cat} g={p.g} d={d} onCambio={(x) => poner(p.nivel, x)} />
                      {!p.g.eligeSubclase && !p.g.mejora && !p.g.elecciones.length && !(p.nivel === 1 && habs?.elige) && <p className="cw-sin">Nada que decidir en este nivel.</p>}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
