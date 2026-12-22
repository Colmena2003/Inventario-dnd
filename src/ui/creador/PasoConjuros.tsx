// Etapa «Conjuros», como un compendio de tres zonas. A la izquierda los niveles de conjuro (trucos y del 1 al 9) con su
// estado: completo, con elecciones pendientes o aún fuera de alcance. En el centro, tarjetas con los conjuros que la
// clase puede elegir de verdad (su lista y hasta su nivel máximo), con búsqueda y filtros, y la ficha completa al
// abrirlos. A la derecha, arriba, los ESPACIOS de conjuro (cuántos puede lanzar al día) y, debajo, el resumen de lo
// ELEGIDO (conocidos, preparados o libro, que son otra cosa). La edición del catálogo se elige aparte de la de las reglas.
// Cada clase del personaje tiene su propio plan (domain/seleccionConjuros.ts).

import { useMemo, useState } from 'react';
import { NOMBRE_CAR } from '../../domain/catalogo';
import type { EntradaConjuro } from '../../domain/compendio';
import { decisionesDe, decisionesDeExtra, recorridoCompleto, vistaPrevia } from '../../domain/creador';
import { espaciosDe } from '../../domain/conjuros';
import { EDICIONES } from '../../domain/ediciones';
import { hoja } from '../../domain/hoja';
import { conSigno } from '../../domain/reglas';
import { conjurosElegibles, motivoNoAnadir, planDeConjuros, repartirConjuros, type PlanConjuros } from '../../domain/seleccionConjuros';
import { useCofre } from '../../store/cofre';
import { CasillaEspacios } from '../EspaciosConjuro';
import type { PropsPaso } from './piezasCreador';
import { Rasgo, partirRasgos } from './piezasCreador';
import { EleccionConjuros } from './EleccionConjuros';
import { sinAcentos } from '../../domain/texto';

export const normal = sinAcentos;
export const nivelTexto = (n: number) => (n === 0 ? 'Truco' : `Nivel ${n}`);
export const tiempo = (x: EntradaConjuro) => x.coste.split(' · ')[0] || '—';
const resumen = (t: string, n = 150) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n).replace(/\s\S*$/, '')}…` : s; };
export const MODOS: Record<string, string> = {
  preparados: 'Conjuros preparados: salen ya preparados en la ficha y se pueden cambiar tras un descanso.',
  conocidos: 'Conjuros conocidos: siempre los tiene listos; solo se cambian al subir de nivel.',
  libro: 'Libro de conjuros: los que escribe; cada día prepara algunos de ellos.',
  lista: 'Prepara cada día de toda la lista de su clase: añade los que quieras tener a mano.',
};

export function componentes(x: EntradaConjuro) {
  const c = x.conjuro.componentes;
  return c ? [c.v && 'V', c.s && 'S', c.m && 'M'].filter(Boolean).join(', ') || '—' : '—';
}

/** La tarjeta de un conjuro del compendio; `accion` y `clase` cambian su botón y su aspecto (la ficha marca lo que ya tiene). */
export function Tarjeta({ x, on, bloqueo, abierta, onAbrir, onAlternar, accion, clase }: { x: EntradaConjuro; on: boolean; bloqueo: string | null; abierta: boolean; onAbrir: () => void; onAlternar: () => void; accion?: string; clase?: string }) {
  const tirada = x.tiradas?.[0];
  return (
    <article className={`cw-c2 ${on ? 'on' : ''} ${abierta ? 'abierta' : ''} ${bloqueo && !on ? 'cerrada' : ''} ${clase ?? ''}`}>
      <button type="button" className="cw-c2-abrir" onClick={onAbrir} aria-label={`Ver ${x.nombre}`}>
        <header>
          {x.iconoUrl ? <img src={x.iconoUrl} alt="" /> : <span className="cw-carta-ic" aria-hidden>{x.nombre.charAt(0)}</span>}
          <div><b>{x.nombre}</b><small>{nivelTexto(x.conjuro.nivel)} · {x.conjuro.escuela ?? '—'}</small></div>
        </header>
        <dl>
          <div><dt>Lanzamiento</dt><dd>{tiempo(x)}</dd></div>
          <div><dt>Alcance</dt><dd>{x.alcance ?? '—'}</dd></div>
          <div><dt>Componentes</dt><dd>{componentes(x)}</dd></div>
          <div><dt>Duración</dt><dd>{x.duracionTexto ?? '—'}</dd></div>
        </dl>
        <p>{resumen(x.descripcion)}</p>
        <footer>
          {x.conjuro.concentracion && <i className="conc">Concentración</i>}
          {x.conjuro.ritual && <i className="rit">Ritual</i>}
          {tirada && <i>{tirada.formula}{tirada.etiqueta ? ` ${tirada.etiqueta}` : ''}</i>}
          {x.salvacion && <i>Salv. {x.salvacion.car.toUpperCase()}</i>}
        </footer>
      </button>
      <button type="button" className={`cw-c2-accion ${on ? 'quitar' : ''}`} disabled={!on && !!bloqueo} title={bloqueo && !on ? bloqueo : undefined} onClick={onAlternar}>
        {accion ?? (on ? '✓ Elegido · Quitar' : '+ Elegir')}
      </button>
    </article>
  );
}

export function PasoConjuros({ b, cat, cambiar }: PropsPaso) {
  const { estado } = useCofre();
  const extras = b.extras ?? [];
  const todo = useMemo(() => recorridoCompleto(estado, b, cat), [estado, b, cat]);
  const planes = useMemo(
    () => todo.map((r) => planDeConjuros(cat, r, (n) => (r.indice === 0 ? decisionesDe(b, n) : decisionesDeExtra(extras[r.indice - 1], n)))).filter((p): p is PlanConjuros => !!p),
    [todo, cat, b, extras],
  );
  const [claseSel, setClaseSel] = useState(0);
  const [nivelSel, setNivelSel] = useState(0);
  const [texto, setTexto] = useState('');
  const [escuela, setEscuela] = useState('');
  const [soloConc, setSoloConc] = useState(false);
  const [soloRit, setSoloRit] = useState(false);
  const [ambito, setAmbito] = useState<'todos' | 'elegidos' | 'libres'>('todos');
  const [mirando, setMirando] = useState<string | null>(null);
  const edicionConjuros = b.edicionConjuros ?? b.edicion!;
  const p = useMemo(() => vistaPrevia(estado, b, cat), [estado, b, cat]);
  const h = useMemo(() => hoja({ ...estado, personajes: [...estado.personajes, p] }, p), [estado, p]);
  // Los espacios dependen de los niveles que declara cada clase, estén o no resueltas ya todas sus decisiones
  const sp = useMemo(() => espaciosDe({
    ...p,
    clases: todo.filter((r) => r.clase).map((r) => {
      const ya = p.clases.find((c) => c.clase === r.clase!.nombre);
      return { clase: r.clase!.nombre, nivel: r.nivel, ...(ya?.subclase ? { subclase: ya.subclase } : {}), ...(ya?.subclaseId ? { subclaseId: ya.subclaseId } : {}) };
    }),
  }, [], b.edicion), [p, todo, b.edicion]);

  if (!todo.length) return <p className="cw-vacio-grande">Elige primero una clase.</p>;
  if (!planes.length) return <p className="cw-vacio-grande">Ninguna de tus clases lanza conjuros todavía. Esta etapa no aplica a tu personaje.</p>;

  const plan = planes[Math.min(claseSel, planes.length - 1)];
  const otros = new Set(planes.filter((x) => x !== plan).flatMap((x) => x.ids));
  const q = normal(texto.trim());
  const visto = cat.conjuros.find((x) => x.id === mirando);
  const elegibles = conjurosElegibles(cat, plan);
  const escuelas = [...new Set(elegibles.map((x) => x.conjuro.escuela).filter((e): e is string => !!e))].sort((a, c) => a.localeCompare(c, 'es'));
  const lista = elegibles
    .filter((x) => x.conjuro.nivel === nivelSel && (!escuela || x.conjuro.escuela === escuela) && (!soloConc || x.conjuro.concentracion) && (!soloRit || x.conjuro.ritual))
    .filter((x) => (ambito === 'todos' || (ambito === 'elegidos' ? plan.ids.includes(x.id) : !plan.ids.includes(x.id))) && (!q || normal(`${x.nombre} ${x.conjuro.escuela ?? ''}`).includes(q)))
    .sort((a, c) => a.nombre.localeCompare(c.nombre, 'es'));
  // Los de la lista ampliada de la subclase (que no son ya de la clase) van aparte, en su banda destacada
  const idsOrigen = new Set(plan.deOrigen.flatMap((o) => o.conjuros.map((x) => x.id)));
  const idsAmpliada = new Set(plan.ampliada.filter((x) => !x.clases.includes(plan.clase.nombre)).map((x) => x.id));
  const listaAmpliada = lista.filter((x) => idsAmpliada.has(x.id) && !idsOrigen.has(x.id));
  const listaOrigen = lista.filter((x) => idsAmpliada.has(x.id) && idsOrigen.has(x.id));
  const listaClase = lista.filter((x) => !idsAmpliada.has(x.id));

  // Lo que decide los conjuros de la subclase (la afinidad divina, el genio, la tierra…), en el nivel en que se elige
  const pasoElec = todo.find((r) => r.indice === plan.indice)?.pasos.find((x) => x.g.elecciones.some((y) => y.eleccion.enConjuros));
  const elec = pasoElec?.g.elecciones.find((y) => y.eleccion.enConjuros)?.eleccion;
  const decididasEn = (n: number) => (plan.indice === 0 ? decisionesDe(b, n) : decisionesDeExtra(extras[plan.indice - 1], n));

  const escribir = (ids: string[], opcion?: string) => {
    const rep = repartirConjuros(cat, plan.huecos, ids, plan.modo);
    const conMod = (niveles: typeof b.niveles) => {
      const l = [...niveles];
      for (const [nv, cs] of Object.entries(rep)) {
        const n = Number(nv);
        while (l.length < n) l.push({});
        l[n - 1] = { ...l[n - 1], conjuros: cs };
      }
      if (opcion && elec && pasoElec) {
        while (l.length < pasoElec.nivel) l.push({});
        l[pasoElec.nivel - 1] = { ...l[pasoElec.nivel - 1], elecciones: { ...l[pasoElec.nivel - 1].elecciones, [elec.nombre]: [{ nombre: opcion }] } };
      }
      return l;
    };
    if (plan.indice === 0) cambiar({ niveles: conMod(b.niveles) });
    else cambiar({ extras: extras.map((x, i) => (i === plan.indice - 1 ? { ...x, niveles: conMod(x.niveles) } : x)) });
  };
  /** Elige la opción y suelta los conjuros que había elegido y ahora le da ella (o que solo salían en la lista de la de antes). */
  const elegirOpcion = (nombre: string) => {
    if (!elec || !pasoElec) return;
    const nuevo = planDeConjuros(cat, todo.find((r) => r.indice === plan.indice)!, (n) => (n === pasoElec.nivel ? { ...decididasEn(n), elecciones: { ...decididasEn(n).elecciones, [elec.nombre]: [{ nombre }] } } : decididasEn(n)));
    const puede = new Set(nuevo && conjurosElegibles(cat, nuevo).map((x) => x.id));
    const antes = new Set(elegibles.map((x) => x.id));
    const dados = new Set(nuevo?.siempre.map((x) => x.id));
    escribir(plan.ids.filter((id) => !dados.has(id) && (puede.has(id) || !antes.has(id))), nombre);
  };
  const alternar = (x: EntradaConjuro) => {
    if (plan.ids.includes(x.id)) escribir(plan.ids.filter((id) => id !== x.id));
    else if (!bloqueoDe(x)) escribir([...plan.ids, x.id]);
  };
  const cambiarEdicion = (ed: typeof edicionConjuros) => {
    if (ed === edicionConjuros) return;
    // Los conjuros de una edición no existen en la otra: se vacían los elegidos, y solo ellos
    cambiar({ edicionConjuros: ed, niveles: b.niveles.map((d) => ({ ...d, conjuros: undefined })), extras: extras.map((x) => ({ ...x, niveles: x.niveles.map((d) => ({ ...d, conjuros: undefined })) })) });
    setMirando(null);
  };

  const elegidosPorNivel = Array.from({ length: 10 }, (_, n) => plan.ids.map((id) => cat.conjuros.find((x) => x.id === id)).filter((x): x is EntradaConjuro => !!x && x.conjuro.nivel === n));
  const siempre = plan.siempre;
  const automaticos = (p.habilidades ?? []).filter((x) => x.conjuro && !planes.some((pl) => pl.ids.includes(x.compendioId ?? '')) && !siempre.some((c) => c.id === x.compendioId || c.nombre === x.nombre));
  const bloqueoDe = (x: EntradaConjuro) => (otros.has(x.id) ? 'Ya la tienes por otra de tus clases' : plan.siempre.some((c) => c.id === x.id) ? 'Ya lo tienes siempre preparado por tu subclase' : motivoNoAnadir(plan, x));

  return (
    <div className="cw-conj2">
      <section className="cw-conj2-cab">
        <div className="cw-conj-ed" role="radiogroup" aria-label="Edición de los conjuros">
          <span>Conjuros de</span>
          {EDICIONES.map((x) => <button key={x.id} type="button" role="radio" aria-checked={edicionConjuros === x.id} className={edicionConjuros === x.id ? 'on' : ''} onClick={() => cambiarEdicion(x.id)}>{x.id}</button>)}
          <small>{edicionConjuros === b.edicion ? `Los mismos que las reglas del personaje (${b.edicion}).` : `Reglas de ${b.edicion}, conjuros de ${edicionConjuros}.`}</small>
        </div>
        {planes.length > 1 && (
          <div className="cw-conj2-clases" role="tablist" aria-label="Clase lanzadora">
            {planes.map((pl, i) => (
              <button key={pl.indice} type="button" role="tab" aria-selected={pl === plan} className={`${pl === plan ? 'on' : ''} ${pl.completo ? 'ok' : 'falta'}`} onClick={() => { setClaseSel(i); setNivelSel(0); setMirando(null); }}>
                {pl.clase.nombre} <i>{pl.completo ? '✓' : '!'}</i>
              </button>
            ))}
          </div>
        )}
        <dl className="cw-conj-datos">
          <div><dt>Característica</dt><dd>{NOMBRE_CAR[plan.clase.conjuros?.caracteristica ?? h.conjuros?.car ?? 'int']}</dd></div>
          <div><dt>CD de salvación</dt><dd>{h.conjuros?.cd.total ?? '—'}</dd></div>
          <div><dt>Ataque de conjuro</dt><dd>{h.conjuros ? conSigno(h.conjuros.ataque.total) : '—'}</dd></div>
        </dl>
      </section>

      <div className="cw-conj2-cuerpo">
        <nav className="cw-conj2-niveles" aria-label="Niveles de conjuro">
          {plan.niveles.map((n) => (
            <button
              key={n.nivel} type="button" disabled={!n.disponible} aria-pressed={nivelSel === n.nivel} className={`${n.estado} ${nivelSel === n.nivel ? 'on' : ''}`}
              title={!n.disponible ? (n.nivel === 0 ? 'Tu clase no aprende trucos' : `Aún no alcanzas el nivel ${n.nivel}`) : n.estado === 'completo' ? 'Elecciones completas' : 'Quedan elecciones por hacer'}
              onClick={() => { setNivelSel(n.nivel); setMirando(null); }}
            >
              <b>{n.nivel === 0 ? 'Trucos' : `Nivel ${n.nivel}`}</b>
              {n.disponible && plan.ampliada.some((x) => idsAmpliada.has(x.id) && x.conjuro.nivel === n.nivel) && <i className="cw-nv-amp" title="Con conjuros de tu lista ampliada" aria-label="Con lista ampliada" />}
              <span className="cw-nv-estado">{!n.disponible ? '🔒' : n.estado === 'completo' ? '✓' : '!'}</span>
              {n.disponible && <small>{n.hay} elegido{n.hay === 1 ? '' : 's'}</small>}
            </button>
          ))}
        </nav>

        <section className="cw-conj2-centro" aria-label="Compendio de conjuros">
          {visto ? (
            <article className="cw-conj2-ficha">
              <button type="button" className="enlace" onClick={() => setMirando(null)}>← Volver al compendio</button>
              <header>{visto.iconoUrl && <img src={visto.iconoUrl} alt="" />}<div><h3>{visto.nombre}</h3><p className="cw-ficha-sub">{nivelTexto(visto.conjuro.nivel)} · {visto.conjuro.escuela} · {visto.libro ?? visto.fuente}</p></div></header>
              <dl className="cw-conj2-datos">
                <div><dt>Lanzamiento</dt><dd>{tiempo(visto)}</dd></div>
                <div><dt>Alcance</dt><dd>{visto.alcance ?? '—'}</dd></div>
                <div><dt>Componentes</dt><dd>{componentes(visto)}{visto.conjuro.componentes?.material ? ` (${visto.conjuro.componentes.material})` : ''}</dd></div>
                <div><dt>Duración</dt><dd>{visto.conjuro.concentracion ? 'Concentración, ' : ''}{visto.duracionTexto ?? '—'}</dd></div>
                {visto.conjuro.ritual && <div><dt>Ritual</dt><dd>Sí</dd></div>}
              </dl>
              <div className="cw-rasgos">{partirRasgos(visto.descripcion).map((r, i) => <Rasgo key={i} titulo={r.titulo} texto={r.texto} />)}</div>
              <button type="button" className={`btn ${plan.ids.includes(visto.id) ? 'sec' : 'pri'}`} disabled={!plan.ids.includes(visto.id) && !!bloqueoDe(visto)} title={bloqueoDe(visto) ?? undefined} onClick={() => alternar(visto)}>
                {plan.ids.includes(visto.id) ? 'Quitar de mi selección' : 'Añadir a mi selección'}
              </button>
            </article>
          ) : (
            <>
              {elec && plan.subclase && (
                <EleccionConjuros
                  key={plan.clase.id} cat={cat} sub={plan.subclase} titulo={elec.nombre} opciones={elec.opciones ?? []} plegable
                  elegida={decididasEn(pasoElec!.nivel).elecciones?.[elec.nombre]?.[0]?.nombre} onElegir={elegirOpcion} nota={`Lo que elijas decide qué conjuros te da ${plan.subclase.nombre}.`}
                />
              )}
              <div className="cw-conj2-filtros">
                <input type="search" value={texto} placeholder={`Buscar entre los ${nivelTexto(nivelSel).toLowerCase()}s…`} aria-label="Buscar un conjuro" onChange={(e) => setTexto(e.target.value)} />
                <select value={escuela} aria-label="Escuela de magia" onChange={(e) => setEscuela(e.target.value)}>
                  <option value="">Todas las escuelas</option>
                  {escuelas.map((e) => <option key={e} value={e}>{e}</option>)}
                </select>
                <button type="button" className={`chip ${soloConc ? 'on' : ''}`} aria-pressed={soloConc} onClick={() => setSoloConc((v) => !v)}>Concentración</button>
                <button type="button" className={`chip ${soloRit ? 'on' : ''}`} aria-pressed={soloRit} onClick={() => setSoloRit((v) => !v)}>Ritual</button>
                <div className="chips" role="group" aria-label="Qué mostrar">
                  {([['todos', 'Todos'], ['libres', 'Disponibles'], ['elegidos', 'Elegidos']] as const).map(([id, n]) => <button key={id} type="button" className={`chip ${ambito === id ? 'on' : ''}`} aria-pressed={ambito === id} onClick={() => setAmbito(id)}>{n}</button>)}
                </div>
              </div>
              <p className="cw-conj2-modo">{MODOS[plan.modo]} Puedes elegir hasta el nivel {plan.nivelMax}.</p>
              {listaAmpliada.length > 0 && (
                <section className="cw-conj2-ampliada" aria-label="Lista ampliada de la subclase">
                  <header>
                    <h5>{plan.tituloAmpliada ?? `Lista ampliada · ${plan.subclase?.nombre ?? ''}`}</h5>
                    <small>Tu subclase suma estos conjuros a la lista de {plan.clase.nombre}: se eligen como los demás y ocupan el mismo cupo.</small>
                  </header>
                  <div className="cw-conj2-rejilla">
                    {listaAmpliada.map((x) => <Tarjeta key={x.id} x={x} on={plan.ids.includes(x.id)} bloqueo={bloqueoDe(x)} abierta={mirando === x.id} onAbrir={() => setMirando(x.id)} onAlternar={() => alternar(x)} />)}
                  </div>
                </section>
              )}
              {listaOrigen.length > 0 && (
                <section className="cw-conj2-ampliada" aria-label="Lista ampliada de tu origen">
                  <header>
                    <h5>Lista ampliada · {plan.deOrigen.map((o) => o.nombre).join(', ')}</h5>
                    <small>Tu origen suma estos conjuros a la lista de {plan.clase.nombre}: se eligen como los demás y ocupan el mismo cupo.</small>
                  </header>
                  <div className="cw-conj2-rejilla">
                    {listaOrigen.map((x) => <Tarjeta key={x.id} x={x} on={plan.ids.includes(x.id)} bloqueo={bloqueoDe(x)} abierta={mirando === x.id} onAbrir={() => setMirando(x.id)} onAlternar={() => alternar(x)} />)}
                  </div>
                </section>
              )}
              {!lista.length ? <p className="cr-vacio">Ningún conjuro de {plan.clase.nombre} coincide con estos filtros.</p> : listaClase.length > 0 && (
                <div className="cw-conj2-rejilla">
                  {listaClase.map((x) => <Tarjeta key={x.id} x={x} on={plan.ids.includes(x.id)} bloqueo={bloqueoDe(x)} abierta={mirando === x.id} onAbrir={() => setMirando(x.id)} onAlternar={() => alternar(x)} />)}
                </div>
              )}
            </>
          )}
        </section>

        <aside className="cw-conj2-lado">
          <section className="cw-conj2-espacios" aria-label="Espacios de conjuro">
            <h4>Espacios de conjuro</h4>
            <p className="cr-nota">Cuántos conjuros puede lanzar al día. No son los conjuros que conoce o prepara.</p>
            {!sp.niveles.length && !sp.pacto ? <p className="cr-vacio">Aún no tiene espacios de conjuro.</p> : (
              <div className="esc-fila">
                {sp.niveles.map((n) => <CasillaEspacios key={n.nivel} nivel={n.nivel} max={n.max} usados={0} nombre={`Nivel ${n.nivel}`} />)}
                {sp.pacto && <CasillaEspacios nivel={sp.pacto.nivel} max={sp.pacto.max} usados={0} tono="pacto" nombre={`Magia del pacto, nivel ${sp.pacto.nivel}`} />}
              </div>
            )}
            {sp.pacto && sp.niveles.length > 0 && <small className="cr-nota">La magia del pacto va aparte y vuelve con un descanso corto.</small>}
          </section>

          <section className="cw-conj2-resumen" aria-label="Conjuros elegidos">
            <h4>Tu selección{planes.length > 1 ? ` · ${plan.clase.nombre}` : ''}</h4>
            <div className="cw-conj2-cupos">
              <span className={plan.trucos.hay === plan.trucos.cap ? 'ok' : 'falta'}>Trucos <b>{plan.trucos.hay}</b>{plan.trucos.cap ? ` / ${plan.trucos.cap}` : ''}</span>
              <span className={plan.conjuros.cap === null || plan.conjuros.hay === plan.conjuros.cap ? 'ok' : 'falta'}>Conjuros <b>{plan.conjuros.hay}</b>{plan.conjuros.cap !== null ? ` / ${plan.conjuros.cap}` : ''}</span>
            </div>
            {plan.ids.length === 0 && <p className="cr-vacio">Todavía no has elegido ninguno.</p>}
            {elegidosPorNivel.map((cs, n) => cs.length > 0 && (
              <div key={n} className="cw-conj2-grupo">
                <h5>{nivelTexto(n)}</h5>
                <ul>
                  {cs.map((x) => (
                    <li key={x.id}>
                      <button type="button" className="cw-sel-nombre" onClick={() => setMirando(x.id)}>{x.nombre}</button>
                      <button type="button" className="ibtn" aria-label={`Quitar ${x.nombre}`} title="Quitar (para sustituirlo, elige otro después)" onClick={() => alternar(x)}>×</button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {siempre.length > 0 && (
              <div className="cw-conj2-grupo siempre">
                <h5>Siempre preparados · {plan.subclase?.nombre}</h5>
                <ul>
                  {siempre.map((x) => (
                    <li key={x.id}>
                      <button type="button" className="cw-sel-nombre" onClick={() => setMirando(x.id)}>
                        {x.iconoUrl ? <img src={x.iconoUrl} alt="" /> : null}{x.nombre}<small>{nivelTexto(x.conjuro.nivel)}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {automaticos.length > 0 && (
              <div className="cw-conj2-grupo auto">
                <h5>Automáticos (raza, subclase)</h5>
                <ul>{automaticos.map((x) => <li key={x.id}><span>{x.nombre}</span></li>)}</ul>
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
