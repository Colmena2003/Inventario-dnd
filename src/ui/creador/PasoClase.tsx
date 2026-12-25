// Etapa «Clase»: se elige la clase y el nivel con el que empieza, y debajo aparece su progresión como en un compendio:
// un bloque por nivel, del 1 al elegido, con lo que se gana solo (rasgos, PV, magia) y, en ese mismo nivel, lo que hay
// que decidir (habilidades en el 1, subclase, mejora o dote, estilos, invocaciones…). Nada de decisiones al final.

import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { NOMBRE_CAR, NOMBRE_HAB } from '../../domain/catalogo';
import { decisionesDe, decisionesDeExtra, elegidoDe, habilidadesDeClase, habilidadesPrevias, herramientasDeOtros, nivelTotalBorrador, puntuacionesTotales, recorridoCompleto, type PasoDeNivel, type RecorridoClase } from '../../domain/creador';
import type { EntradaClase } from '../../domain/compendio';
import { competenciasMulticlase, habilidadesMulti, motivosMulticlase, requisitoDe, textoPrincipales } from '../../domain/multiclase';
import { herramientasDeClase, herramientasElegidas } from '../../domain/herramientasOrigen';
import { listaCon } from '../../domain/texto';
import type { Habilidad } from '../../domain/tipos';
import { ElegirHerramientas } from './EleccionDote';
import { nivelMaxConjuro, rasgosDelNivel, type DecisionesNivel } from '../../domain/progresion';
import { useCofre } from '../../store/cofre';
import { Emblema } from '../CompendioClases';
import { Ambiente } from '../homebrew/Ambiente';
import { useHomebrew } from '../homebrew/ctxHomebrew';
import { iconoBg3Archivo } from '../iconosBg3';
import { Bloque, DecisionesDeNivel, ElegirHabilidades, Rasgo, type PropsPaso } from './piezasCreador';

const NIVEL_MAX = 20;

/** Qué tipos de desbloqueo trae un nivel: rasgos de clase (dorado), de subclase (azul), mejoras y dotes (verde). */
function tiposDeNivel(p: PasoDeNivel) {
  const sub = p.g.eligeSubclase || p.g.rasgosSubclase.length > 0 || p.g.elecciones.some((x) => x.deSubclase);
  const mejora = p.g.mejora || p.g.elecciones.some((x) => x.eleccion.tipo.includes('dote:EB'));
  const clase = p.g.rasgos.length > 0 || p.g.elecciones.some((x) => !x.deSubclase && !x.eleccion.tipo.includes('dote:EB')) || !!p.g.experto || !!p.g.conjuros || p.g.conjurosRasgo.length > 0 || (!sub && !mejora);
  return { clase, sub, mejora };
}

const COLORES = { clase: 'var(--clase)', sub: 'var(--subclase)', mejora: 'var(--mejora)' };

/** El fondo de la casilla numérica: un color por tipo, partido a partes iguales si el nivel trae varios. */
function fondoNivel(t: ReturnType<typeof tiposDeNivel>): string {
  const c = (['clase', 'sub', 'mejora'] as const).filter((k) => t[k]).map((k) => COLORES[k]);
  if (c.length === 1) return c[0];
  const paso = 100 / c.length;
  return `linear-gradient(135deg, ${c.map((x, i) => `${x} ${i * paso}% ${(i + 1) * paso}%`).join(', ')})`;
}

/** Lo que gana de magia en ese nivel: «2 trucos y 1 conjuro (hasta nivel 1)». Vacío si no gana nada (el explorador de 2014 a nivel 1). */
function textoMagia(clase: EntradaClase, { nivel, g }: PasoDeNivel): string {
  const c = g.conjuros;
  if (!c) return '';
  const gana = listaCon([c.trucos && `${c.trucos} ${c.trucos === 1 ? 'truco' : 'trucos'}`, c.modo !== 'lista' && c.conjuros && `${c.conjuros} ${c.conjuros === 1 ? 'conjuro' : 'conjuros'}`].filter((x): x is string => !!x));
  // `nivelMax` es el del nivel final del personaje; aquí se dice el de este
  const max = Math.min(c.nivelMax, nivelMaxConjuro(clase, nivel) || c.nivelMax);
  const preparaNuevos = c.modo === 'lista' && nivelMaxConjuro(clase, nivel) > 0;
  return gana || preparaNuevos ? `${gana || 'nuevos conjuros'}${max > 0 ? ` (hasta nivel ${max})` : ''}` : '';
}

export function PasoClase({ b, cat, cambiar, ir }: PropsPaso) {
  const { estado } = useCofre();
  const homebrew = useHomebrew();
  const el = elegidoDe(b, cat);
  const todo = useMemo(() => recorridoCompleto(estado, b, cat, el), [estado, b, cat, el]);
  const puntos = useMemo(() => (el.clase ? puntuacionesTotales(estado, b, cat) : null), [estado, b, cat, el.clase]);
  const [activa, setActiva] = useState(0);
  const [anadiendo, setAnadiendo] = useState(false);
  const cuerpo = useRef<HTMLDivElement>(null);
  const extras = b.extras ?? [];
  const idx = Math.min(activa, extras.length);
  const total = nivelTotalBorrador(b);
  const actual = todo[idx];
  const clase = idx === 0 ? el.clase : actual?.clase;
  const pasos = actual?.pasos ?? [];
  const nivelClase = idx === 0 ? b.nivel : extras[idx - 1]?.nivel ?? 1;
  const maxClase = Math.max(1, NIVEL_MAX - (total - nivelClase));
  const habs = clase && idx === 0 ? habilidadesDeClase(clase) : undefined;
  const multi = clase && idx > 0 ? competenciasMulticlase(clase, clase.version) : undefined;
  const todas = Object.keys(NOMBRE_HAB) as Habilidad[];
  const decide = (n: number) => (idx === 0 ? decisionesDe(b, n) : decisionesDeExtra(extras[idx - 1], n));
  const deOrigen = habilidadesPrevias(b, el, idx);
  // Las habilidades de clase no pueden repetir las que ya tiene (origen y clases anteriores): con alguna repetida el nivel 1 sigue por decidir
  const repetidas = (hs: Habilidad[] = []) => hs.filter((h) => deOrigen.includes(h));
  const habsOk = (hs: Habilidad[] | undefined, n: number, ya = deOrigen) => (hs?.length ?? 0) === n && !(hs ?? []).some((h) => ya.includes(h));
  const notaRepetidas = (hs?: Habilidad[]) => (repetidas(hs).length ? `Ya tiene ${listaCon(repetidas(hs).map((h) => NOMBRE_HAB[h]))}${idx === 0 ? ' por su origen' : ''}: cámbiala por otra.` : undefined);

  const poner = (n: number, d: DecisionesNivel) => {
    const l = [...(idx === 0 ? b.niveles : extras[idx - 1].niveles)];
    while (l.length < n) l.push({});
    l[n - 1] = d;
    if (idx === 0) cambiar({ niveles: l });
    else cambiar({ extras: extras.map((x, i) => (i === idx - 1 ? { ...x, niveles: l } : x)) });
  };
  const ponerNivel = (nv: number) => {
    const n = Math.max(1, Math.min(maxClase, nv));
    if (idx === 0) cambiar({ nivel: n });
    else cambiar({ extras: extras.map((x, i) => (i === idx - 1 ? { ...x, nivel: n } : x)) });
  };
  const elegirInicial = (id: string) => {
    if (id === b.claseId) return;
    // Cambiar la clase inicial vacía sus decisiones y retira la adicional que fuera la misma
    cambiar({ claseId: id, niveles: [], extras: extras.filter((x) => x.claseId !== id) });
  };
  const anadir = (id: string) => {
    cambiar({ extras: [...extras, { claseId: id, nivel: 1, niveles: [] }] });
    setActiva(extras.length + 1);
    setAnadiendo(false);
  };
  const quitar = () => {
    cambiar({ extras: extras.filter((_, i) => i !== idx - 1) });
    setActiva(idx - 1);
  };
  const irANivel = (n: number) => cuerpo.current?.querySelector(`#cw-nivel-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const habsListas = (p: PasoDeNivel) => {
    if (p.nivel !== 1) return true;
    if (habs) return habsOk(decisionesDe(b, 1).habilidades, habs.elige);
    if (multi?.elige) return habsOk(decide(1).habilidades, multi.elige);
    return true;
  };
  const hecho = (p: PasoDeNivel) => !p.falta.length && habsListas(p);
  const clasePendiente = (c: RecorridoClase) => {
    if (c.pasos.some((p) => p.falta.length)) return true;
    if (c.indice === 0) return !!el.clase && !habsOk(decisionesDe(b, 1).habilidades, habilidadesDeClase(el.clase).elige, habilidadesPrevias(b, el, 0));
    const m = c.clase && competenciasMulticlase(c.clase, c.clase.version);
    return !!m?.elige && !habsOk(decisionesDeExtra(extras[c.indice - 1], 1).habilidades, m.elige, habilidadesPrevias(b, el, c.indice));
  };
  const herr = clase ? herramientasDeClase(clase, idx > 0) : null;
  const existentes = [el.clase, ...todo.slice(1).map((c) => c.clase)].filter((c): c is NonNullable<typeof c> => !!c);

  return (
    <div className="cw-clase-paso">
      {el.clase && (
        <nav className="cw-clases-tabs" aria-label="Clases del personaje">
          {todo.map((c) => (
            <button key={c.indice} type="button" className={`${c.indice === idx ? 'on' : ''} ${clasePendiente(c) ? 'falta' : 'ok'}`} aria-pressed={c.indice === idx} onClick={() => { setActiva(c.indice); setAnadiendo(false); }}>
              {c.clase && <Emblema x={c.clase} tam={28} />}
              <b>{c.clase?.nombre ?? 'Elige clase'}</b>
              <span className="cw-clase-nv">Nivel {c.nivel}</span>
              <i className="cw-estado" aria-label={clasePendiente(c) ? 'Faltan decisiones' : 'Decidida'}>{clasePendiente(c) ? '!' : '✓'}</i>
            </button>
          ))}
          <button type="button" className="cw-anadir-clase" disabled={total >= NIVEL_MAX} title={total >= NIVEL_MAX ? 'Ya es nivel 20' : 'Multiclase: añadir otra clase'} onClick={() => setAnadiendo((v) => !v)}>
            + Añadir clase
          </button>
          <output className={`cw-nivel-total ${total > NIVEL_MAX ? 'mal' : ''}`} aria-live="polite">Nivel total <b>{total}</b> / {NIVEL_MAX}</output>
        </nav>
      )}

      {anadiendo && puntos && (
        <section className="cw-multi" aria-label="Añadir una clase">
          <header>
            <h4>Multiclase</h4>
            <label className="cw-tasha-interruptor" title="Regla de la casa: ignora los requisitos de característica">
              <input type="checkbox" checked={!!b.sinRequisitos} onChange={(e) => cambiar({ sinRequisitos: e.target.checked })} />
              <span>Ignorar requisitos (regla de la casa)</span>
            </label>
          </header>
          <div className="cw-multi-rejilla">
            {cat.clases.filter((c) => !existentes.some((x) => x.id === c.id)).map((c) => {
              const motivos = motivosMulticlase(c, existentes, puntos);
              const req = requisitoDe(c, puntos);
              const bloqueada = motivos.length > 0 && !b.sinRequisitos;
              return (
                <button key={c.id} type="button" className={`cw-clase ${bloqueada ? 'bloqueada' : ''}`} disabled={bloqueada} title={motivos.join('. ') || 'Cumples los requisitos'} onClick={() => anadir(c.id)}>
                  <Emblema x={c} tam={44} />
                  <b>{c.nombre}</b>
                  <small className={req.cumple ? 'ok' : 'mal'}>{req.cumple ? '✓' : '✗'} {req.texto}</small>
                  {bloqueada && motivos.length > 1 && <small className="mal">{motivos.filter((m) => !m.startsWith(c.nombre)).join('; ')}</small>}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {idx === 0 && (
        <section className="cw-clases" aria-label="Clase inicial">
          {cat.clases.map((c) => (
            <button key={c.id} type="button" aria-pressed={c.id === b.claseId} className={`cw-clase ${c.id === b.claseId ? 'on' : ''}`} onClick={() => elegirInicial(c.id)}>
              <Emblema x={c} tam={52} />
              <b>{c.nombre}</b>
              <small>{c.casera ? 'Homebrew' : `d${c.dadoGolpe}`} · {textoPrincipales(c)}</small>
            </button>
          ))}
          {homebrew && <button type="button" className="cw-clase hb-nueva" onClick={() => homebrew.clase()}><img src={iconoBg3Archivo('generic-feature') ?? ''} alt="" /><b>Crear la tuya</b><small>Clase homebrew</small></button>}
          {homebrew && <button type="button" className="cw-clase hb-nueva" onClick={() => homebrew.traer()}><img src={iconoBg3Archivo('book-tome-c-item') ?? ''} alt="" /><b>Traer una</b><small>De la campaña o pegada</small></button>}
        </section>
      )}

      {!clase ? <p className="cw-vacio-grande">Elige una clase para ver todo lo que gana nivel a nivel.</p> : (
        <div className="cw-clase-cuerpo">
          <aside className="cw-clase-lateral">
            <section className="cw-nivel-inicial">
              <h5>{idx === 0 ? (extras.length ? 'Nivel de la clase inicial' : 'Nivel inicial') : `Nivel de ${clase.nombre}`}</h5>
              <div className="cw-nivel-ctl">
                <button type="button" className="ibtn" aria-label="Bajar un nivel" disabled={nivelClase <= 1} onClick={() => ponerNivel(nivelClase - 1)}>−</button>
                <output aria-live="polite">{nivelClase}</output>
                <button type="button" className="ibtn" aria-label="Subir un nivel" disabled={nivelClase >= maxClase} onClick={() => ponerNivel(nivelClase + 1)}>+</button>
              </div>
              <input type="range" min={1} max={maxClase} value={nivelClase} aria-label={`Nivel de ${clase.nombre}`} onChange={(e) => ponerNivel(Number(e.target.value))} />
              <p className="cr-nota">
                {extras.length ? `Nivel total ${total}: ${todo.map((c) => `${c.clase?.nombre ?? '—'} ${c.nivel}`).join(' / ')}.` : `Verás todo lo que da la clase desde el nivel 1 hasta el ${nivelClase}.`}
                {' '}Los rasgos dependen del nivel de esta clase, no del total.
              </p>
              {idx > 0 && <button type="button" className="btn sec cw-quitar-clase" onClick={quitar}>Quitar {clase.nombre}</button>}
            </section>
            <section className="cw-resumen-clase">
              <h4>{clase.nombre}</h4>
              {clase.casera && homebrew && <button type="button" className="btn sec" onClick={() => homebrew.clase(clase.id)}>Cambiar la clase</button>}
              {clase.casera && <Ambiente a={clase.casera} breve />}
              <dl>
                <dt>Dado de golpe</dt><dd>d{clase.dadoGolpe}</dd>
                {idx === 0 ? (
                  <>
                    <dt>Salvaciones</dt><dd>{listaCon(clase.salvaciones.map((c) => NOMBRE_CAR[c]))}</dd>
                    {clase.competencias && <><dt>Armaduras</dt><dd>{clase.competencias.armaduras.join(', ') || 'Ninguna'}</dd><dt>Armas</dt><dd>{clase.competencias.armas.join(', ') || 'Ninguna'}</dd></>}
                    {!!clase.competencias?.herramientas.length && <><dt>Herramientas</dt><dd>{clase.competencias.herramientas.join(', ')}</dd></>}
                  </>
                ) : (
                  <>
                    <dt>Al entrar</dt><dd>{multi?.texto}</dd>
                    <dt>Salvaciones</dt><dd>No gana competencia en salvaciones</dd>
                  </>
                )}
              </dl>
            </section>
            <ul className="cw-leyenda" aria-label="Colores de los niveles"><li className="c">Clase</li><li className="s">Subclase</li><li className="m">Mejora o dote</li></ul>
            <nav className="cw-nivel-nav" aria-label="Niveles">
              {pasos.map((p) => (
                <button key={p.nivel} type="button" className={`${hecho(p) ? 'ok' : 'falta'}`} style={{ '--tipo': fondoNivel(tiposDeNivel(p)) } as CSSProperties} title={`Nivel ${p.nivel}: ${hecho(p) ? 'decidido' : 'faltan decisiones'}${tiposDeNivel(p).sub ? ' · subclase' : ''}${tiposDeNivel(p).mejora ? ' · mejora o dote' : ''}`} onClick={() => irANivel(p.nivel)}>
                  {p.nivel}
                </button>
              ))}
            </nav>
          </aside>

          <div className="cw-linea" ref={cuerpo}>
            {pasos.map((p) => {
              const d = decide(p.nivel);
              const rasgos = rasgosDelNivel(p.g, d);
              const ok = hecho(p);
              const magia = textoMagia(clase, p);
              return (
                <article key={p.nivel} id={`cw-nivel-${p.nivel}`} className={`cw-nivel ${ok ? 'ok' : 'falta'}`}>
                  <header>
                    <span className="cw-rombo" style={{ '--tipo': fondoNivel(tiposDeNivel(p)) } as CSSProperties}>{p.nivel}</span>
                    <h3>{extras.length ? `${clase.nombre} · nivel ${p.nivel}` : `Nivel ${p.nivel}`}</h3>
                    <span className={`cr-sello ${ok ? 'ok' : ''}`}>{ok ? 'Listo' : 'Por decidir'}</span>
                  </header>
                  <div className="cw-nivel-grid">
                    <div className="cw-gana">
                      <h5>Obtienes</h5>
                      <ul className="cw-gana-lista">
                        {rasgos.map((r) => (
                          <li key={r.nombre + r.nivel}>
                            <details><summary>{r.nombre}{r.deSubclase || p.g.rasgosSubclase.includes(r) ? <i> subclase</i> : null}{r.mecanicas?.length ? <b className="cw-auto" title="La app lo aplica sola en la ficha">automático</b> : null}</summary><Rasgo texto={r.descripcion} conjuros={cat.conjuros} mecanicas={r.mecanicas} /></details>
                          </li>
                        ))}
                        {magia && (
                          <li className="cw-magia">
                            <b>Magia: </b>{magia}{' '}
                            <button type="button" className="enlace" onClick={() => ir('conjuros')}>Elegir en Conjuros</button>
                          </li>
                        )}
                        {!rasgos.length && !magia && <li className="cw-sin">Solo más puntos de golpe.</li>}
                      </ul>
                      {clase.casera && homebrew && <button type="button" className="enlace" onClick={() => homebrew.clase(clase.id, p.nivel)}>Escribir lo que gana en este nivel</button>}
                    </div>
                    <div className="cw-decide">
                      {p.nivel === 1 && habs && (
                        <Bloque titulo="Habilidades de clase" ok={habsOk(d.habilidades, habs.elige)} nota={notaRepetidas(d.habilidades)}>
                          <ElegirHabilidades cuantas={habs.elige} de={habs.de} valor={d.habilidades} yaTiene={deOrigen} onCambio={(habilidades) => poner(1, { ...d, habilidades })} />
                        </Bloque>
                      )}
                      {p.nivel === 1 && multi?.elige ? (
                        <Bloque titulo="Habilidad de multiclase" ok={habsOk(d.habilidades, multi.elige)} nota={notaRepetidas(d.habilidades) ?? `Al entrar como ${clase.nombre} ganas ${multi.elige} habilidad${multi.elige === 1 ? '' : 'es'} y no las competencias iniciales de la clase.`}>
                          <ElegirHabilidades cuantas={multi.elige} de={habilidadesMulti(clase, todas)} valor={d.habilidades} yaTiene={deOrigen} onCambio={(habilidades) => poner(1, { ...d, habilidades })} />
                        </Bloque>
                      ) : null}
                      {p.nivel === 1 && herr && (
                        <Bloque titulo={herr.de.every((h) => h.startsWith('instrumento')) ? 'Instrumentos musicales' : 'Herramientas'} ok={herramientasElegidas(herr, b.herramientas?.[clase.id]).length === herr.cuantas || undefined}>
                          <ElegirHerramientas x={herr} valor={b.herramientas?.[clase.id]} tiene={herramientasDeOtros(b, cat, clase.id)} onCambio={(v) => cambiar({ herramientas: { ...b.herramientas, [clase.id]: v } })} />
                        </Bloque>
                      )}
                      <DecisionesDeNivel cat={cat} g={p.g} d={d} antes={p.antes} onCambio={(x) => poner(p.nivel, x)} irAConjuros={() => ir('conjuros')} />
                      {!p.g.eligeSubclase && !p.g.mejora && !p.g.experto && !p.g.elecciones.length && !p.g.conjurosRasgo.length && !(p.nivel === 1 && (habs?.elige || multi?.elige || herr)) && <p className="cw-sin">Nada que decidir en este nivel.</p>}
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
