// «Elegir conjuros» desde la pestaña Conjuros de la ficha: el mismo compendio de tres zonas del creador (niveles,
// tarjetas, espacios y selección), con el filtro calculado con el personaje tal y como está ahora (clases, multiclase,
// subclase y nivel: domain/conjurosFicha.ts). Lo que ya tiene sale marcado; se marcan varios para añadir o quitar y se
// aplican todos de una vez (una sola acción para deshacer). «Mostrar todos» quita el filtro para los conjuros de una
// dote, un objeto o de la casa. Va en el paquete del creador: se carga al abrirla.

import { useEffect, useMemo, useState } from 'react';
import { cargarCompendio } from '../../data/compendio';
import { NOMBRE_CAR } from '../../domain/catalogo';
import type { EntradaCompendio, EntradaConjuro } from '../../domain/compendio';
import { espaciosDe, preparadosMax } from '../../domain/conjuros';
import { espaciosDeObjetos, listaDeObjetos } from '../../domain/conjurosObjeto';
import { CasillaEspacios } from '../EspaciosConjuro';
import { conjurosEnFicha, entradaDeConjuro, planesDeFicha, rasgosDeConjurosNuevos, salenPreparados } from '../../domain/conjurosFicha';
import { catalogoDeBorrador } from '../../domain/creador';
import { edicionPj } from '../../domain/ediciones';
import type { Hoja } from '../../domain/hoja';
import { conSigno } from '../../domain/reglas';
import { conjurosElegibles, motivoNoAnadir, type PlanConjuros } from '../../domain/seleccionConjuros';
import type { HabilidadPj, Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useEscape } from '../Dialogos';
import { UI } from '../iconos';
import { Esquinas, Icono } from '../piezas';
import { MODOS, Tarjeta, componentes, nivelTexto, normal, tiempo } from './PasoConjuros';
import { Rasgo, partirRasgos } from './piezasCreador';
import { EleccionConjuros } from './EleccionConjuros';
import { elegirOpcionConjuros } from '../../domain/conjurosSubclase';
import { opcionElegida, reglaDeConjuros } from '../../domain/eleccionConjuros';
import { eleccionesTexto } from '../../domain/decisiones';
import { nuevoId } from '../../domain/reglas';

type Ambito = 'todos' | 'libres' | 'tiene' | 'marcados';

/** El plan con lo marcado aplicado: lo que se quita no cuenta, lo que se añade desde esta clase sí. */
function conMarcas(cat: { conjuros: EntradaConjuro[] }, plan: PlanConjuros, anadir: string[], quitar: ReadonlySet<string>): PlanConjuros {
  const ids = [...plan.ids.filter((id) => !quitar.has(id)), ...anadir.filter((id) => !plan.ids.includes(id))];
  const fichas = ids.map((id) => cat.conjuros.find((x) => x.id === id)).filter((x): x is EntradaConjuro => !!x);
  const t = fichas.filter((x) => x.conjuro.nivel === 0).length;
  return { ...plan, ids, trucos: { ...plan.trucos, hay: t }, conjuros: { ...plan.conjuros, hay: fichas.length - t } };
}

/** Si la clase tiene ya todo lo que le corresponde (trucos y conjuros con cupo). */
const alDia = (pl: PlanConjuros) => pl.trucos.hay >= pl.trucos.cap && (pl.conjuros.cap === null || pl.conjuros.hay >= pl.conjuros.cap);

export function ElegirConjurosFicha({ p, h, onCerrar, onAviso }: { p: Personaje; h: Hoja; onCerrar: () => void; onAviso: (t: string, error?: boolean) => void }) {
  const { estado, aprenderConjuros, ponerFichaCalculada } = useCofre();
  const [lista, setLista] = useState<EntradaCompendio[] | null>(null);
  const [fallo, setFallo] = useState(false);
  useEffect(() => {
    let vivo = true;
    cargarCompendio().then((l) => { if (vivo) setLista(l); }).catch(() => { if (vivo) setFallo(true); });
    return () => { vivo = false; };
  }, []);
  const edicion = edicionPj(estado, p);
  const cat = useMemo(() => (lista ? catalogoDeBorrador(lista, { edicion, edicionConjuros: p.edicionConjuros }) : null), [lista, edicion, p.edicionConjuros]);

  // Lo marcado: para añadir (id del compendio → índice de la clase en cuya pestaña se marcó) y para quitar (ids del compendio)
  const [anadir, setAnadir] = useState<Map<string, number>>(new Map());
  const [quitar, setQuitar] = useState<Set<string>>(new Set());
  const cambios = anadir.size + quitar.size;
  const cerrar = () => { if (!cambios || confirm('Hay conjuros marcados sin aplicar. ¿Cerrar sin guardarlos?')) onCerrar(); };
  useEscape(cerrar);

  const planes = useMemo(() => (cat ? planesDeFicha(cat, p) : []), [cat, p]);
  // Los conjuros que sus objetos suman a su lista (conjurosObjeto.ts), con el objeto que los da
  const deObjetos = useMemo(() => {
    const m = new Map<string, { x: EntradaConjuro; objeto: string }>();
    if (!cat) return m;
    for (const { hechizo, objeto } of listaDeObjetos(estado, p)) {
      const x = entradaDeConjuro(cat, hechizo);
      if (x && !m.has(x.id)) m.set(x.id, { x, objeto });
    }
    return m;
  }, [cat, estado, p]);
  const enFicha = useMemo(() => (cat ? conjurosEnFicha(cat, p) : new Set<string>()), [cat, p]);
  // Los rasgos de la ficha de cada conjuro del compendio (para quitarlos y para saber si los dio la raza o una dote)
  const rasgosDe = useMemo(() => {
    const m = new Map<string, HabilidadPj[]>();
    if (!cat) return m;
    for (const x of p.habilidades ?? []) {
      if (!x.conjuro && x.tipo !== 'conjuro') continue;
      const e = entradaDeConjuro(cat, x);
      if (e) m.set(e.id, [...(m.get(e.id) ?? []), x]);
    }
    return m;
  }, [cat, p.habilidades]);

  const [claseSel, setClaseSel] = useState(0);
  const [nivelSel, setNivelSel] = useState(0);
  const [texto, setTexto] = useState('');
  const [escuela, setEscuela] = useState('');
  const [soloConc, setSoloConc] = useState(false);
  const [soloRit, setSoloRit] = useState(false);
  const [ambito, setAmbito] = useState<Ambito>('todos');
  const [todos, setTodos] = useState(false);
  const [mirando, setMirando] = useState<string | null>(null);

  const cabecera = (
    <header className="cw-cab">
      <h2 id="ecf-t">Elegir conjuros</h2>
      <span className="ecf-quien">{p.nombre} · {p.clases.map((c) => `${c.clase} ${c.nivel}`).join(' / ') || 'sin clase'}</span>
      <button type="button" className="ibtn" aria-label="Cerrar" onClick={cerrar}><Icono d={UI.cruz} /></button>
    </header>
  );
  if (!cat) {
    return (
      <>
        <div className="velo" onClick={cerrar} />
        <section role="dialog" aria-modal="true" aria-labelledby="ecf-t" className="panel cw ecf">
          <Esquinas />{cabecera}<p className="cr-cargando">{fallo ? 'No se pudo abrir el compendio. Comprueba la conexión y vuelve a intentarlo.' : 'Abriendo el compendio…'}</p>
        </section>
      </>
    );
  }

  const sp = espaciosDe(p, espaciosDeObjetos(estado, p), edicion);
  const car = h.conjuros?.car;
  const limitePrep = preparadosMax(p, h.edicion, car ? h.mod[car] : 0);
  const base: PlanConjuros | undefined = planes[Math.min(claseSel, planes.length - 1)];
  const marcadasEn = (pl: PlanConjuros) => [...anadir].filter(([, i]) => i === pl.indice).map(([id]) => id);
  const plan = base && conMarcas(cat, base, marcadasEn(base), quitar);
  const sinFiltro = todos || !plan;

  // Qué se ve: la lista de la clase hasta su nivel (y la ampliada de la subclase) o, sin filtro, todo el compendio
  const deClaseElegibles = sinFiltro ? cat.conjuros : conjurosElegibles(cat, plan);
  // Lo que suman sus objetos entra en la lista de la clase hasta el nivel de conjuro que alcanza
  const idsObjeto = new Set([...deObjetos.values()].filter(({ x }) => !deClaseElegibles.includes(x) && (sinFiltro || x.conjuro.nivel <= plan.nivelMax)).map(({ x }) => x.id));
  const elegibles = [...deClaseElegibles, ...[...idsObjeto].map((id) => deObjetos.get(id)!.x)];
  const q = normal(texto.trim());
  const marcado = (id: string) => anadir.has(id) || quitar.has(id);
  const tieneAhora = (id: string) => (enFicha.has(id) && !quitar.has(id)) || anadir.has(id);
  const escuelas = [...new Set(elegibles.map((x) => x.conjuro.escuela).filter((e): e is string => !!e))].sort((a, c) => a.localeCompare(c, 'es'));
  const visibles = elegibles
    .filter((x) => x.conjuro.nivel === nivelSel && (!escuela || x.conjuro.escuela === escuela) && (!soloConc || x.conjuro.concentracion) && (!soloRit || x.conjuro.ritual))
    .filter((x) => (ambito === 'todos' || (ambito === 'tiene' ? enFicha.has(x.id) : ambito === 'marcados' ? marcado(x.id) : !enFicha.has(x.id))) && (!q || normal(`${x.nombre} ${x.conjuro.escuela ?? ''}`).includes(q)))
    .sort((a, c) => a.nombre.localeCompare(c.nombre, 'es'));
  const idsAmpliada = new Set(plan && !sinFiltro ? plan.ampliada.filter((x) => !x.clases.includes(plan.clase.nombre)).map((x) => x.id) : []);
  const listaAmpliada = visibles.filter((x) => idsAmpliada.has(x.id));
  const listaObjetos = visibles.filter((x) => idsObjeto.has(x.id));
  const listaClase = visibles.filter((x) => !idsAmpliada.has(x.id) && !idsObjeto.has(x.id));
  const siempre = new Set(plan?.siempre.map((x) => x.id) ?? []);

  /** Por qué no se puede tocar ese conjuro desde aquí, o null. */
  const bloqueoDe = (x: EntradaConjuro): string | null => {
    if (enFicha.has(x.id)) {
      if (siempre.has(x.id)) return `Siempre preparado por ${plan?.subclase?.nombre ?? 'tu subclase'}`;
      const dado = (rasgosDe.get(x.id) ?? []).find((r) => r.origen);
      if (dado && (rasgosDe.get(x.id) ?? []).every((r) => r.origen)) return dado.fuente ? `Te lo da ${dado.fuente.nombre}: no se quita desde aquí` : 'Te lo da la raza, una dote u otro rasgo: se quita con ese rasgo';
      return null;
    }
    if (anadir.has(x.id) || sinFiltro) return null;
    const m = motivoNoAnadir(plan, x);
    // El mago puede copiar en su libro más conjuros de los que aprende al subir: ahí el cupo es orientativo
    return m && plan.modo === 'libro' && x.conjuro.nivel > 0 && x.conjuro.nivel <= plan.nivelMax ? null : m;
  };
  const alternar = (x: EntradaConjuro) => {
    if (bloqueoDe(x)) return;
    if (enFicha.has(x.id)) {
      setQuitar((s) => { const n = new Set(s); if (n.has(x.id)) n.delete(x.id); else n.add(x.id); return n; });
      return;
    }
    setAnadir((m) => { const n = new Map(m); if (n.has(x.id)) n.delete(x.id); else n.set(x.id, sinFiltro ? -1 : base?.indice ?? -1); return n; });
  };
  const accionDe = (x: EntradaConjuro) => {
    if (enFicha.has(x.id)) return quitar.has(x.id) ? '✕ Se quitará · Deshacer' : bloqueoDe(x) ? '✓ En tu ficha' : '✓ En tu ficha · Quitar';
    return anadir.has(x.id) ? '✓ Se añadirá · Desmarcar' : '+ Añadir';
  };
  const claseTarjeta = (x: EntradaConjuro) => (quitar.has(x.id) ? 'ecf-quitar' : anadir.has(x.id) ? 'ecf-nuevo' : enFicha.has(x.id) ? 'ecf-tiene' : '');
  const tarjeta = (x: EntradaConjuro) => (
    <Tarjeta key={x.id} x={x} on={tieneAhora(x.id)} bloqueo={bloqueoDe(x)} abierta={mirando === x.id} accion={accionDe(x)} clase={claseTarjeta(x)} onAbrir={() => setMirando(x.id)} onAlternar={() => alternar(x)} />
  );

  // Los que se añaden desde una clase que prepara salen ya preparados; los de sin filtro, como los de la clase que se mira
  const planDe = (i: number | undefined) => planes.find((pl) => pl.indice === i) ?? base;
  const salePreparado = (x: EntradaConjuro) => { const pl = planDe(anadir.get(x.id)); return !!pl && salenPreparados(pl); };
  const aplicar = () => {
    if (!cambios) return;
    // Los que vienen de la lista de un objeto llevan su marca, para pintarlos aparte en la ficha
    const nuevos = rasgosDeConjurosNuevos(cat, p, [...anadir.keys()], salePreparado, () => '')
      .map((r) => (r.compendioId && idsObjeto.has(r.compendioId) ? { ...r, fuente: { tipo: 'objeto' as const, nombre: deObjetos.get(r.compendioId)!.objeto } } : r));
    const fuera = [...quitar].flatMap((id) => (rasgosDe.get(id) ?? []).filter((r) => !r.origen).map((r) => r.id));
    const m = aprenderConjuros(p.id, nuevos, fuera);
    if (m) { onAviso(m, true); return; }
    const partes = [nuevos.length && `${nuevos.length} añadido${nuevos.length === 1 ? '' : 's'}`, fuera.length && `${fuera.length} quitado${fuera.length === 1 ? '' : 's'}`].filter(Boolean);
    onAviso(`Conjuros de ${p.nombre}: ${partes.join(' y ')}`);
    onCerrar();
  };

  // Lo que decide los conjuros de la subclase (la afinidad divina, el genio, la tierra del druida…): se elige aquí si se
  // creó sin ello, y se cambia si su regla lo deja tras un descanso largo
  const sub = plan?.subclase;
  const regla = reglaDeConjuros(sub);
  const eleccion = sub && regla && eleccionesTexto(sub, regla.nivel).find((x) => x.nombre === regla.titulo);
  const elegirOpcion = (nombre: string) => {
    if (!plan || nombre === (sub && opcionElegida(p, sub))) return;
    const m = ponerFichaCalculada(p.id, elegirOpcionConjuros(cat, p, plan.indice, nombre, () => nuevoId('h')));
    onAviso(m ?? `${eleccion?.nombre}: ${nombre}`, !!m);
  };

  const visto = cat.conjuros.find((x) => x.id === mirando);
  const fichasDe = (ids: Iterable<string>) => [...ids].map((id) => cat.conjuros.find((x) => x.id === id)).filter((x): x is EntradaConjuro => !!x).sort((a, c) => a.conjuro.nivel - c.conjuro.nivel || a.nombre.localeCompare(c.nombre, 'es'));
  const nivelDe = (id: string) => cat.conjuros.find((x) => x.id === id)?.conjuro.nivel;
  const enPlan = plan ? Array.from({ length: 10 }, (_, n) => fichasDe(plan.ids).filter((x) => x.conjuro.nivel === n)) : [];
  const extra = fichasDe(anadir.keys()).filter((x) => !plan?.ids.includes(x.id));
  // Los niveles del menú: los de la clase (con su estado) o, sin filtro, todos del 0 al 9
  const niveles = sinFiltro
    ? Array.from({ length: 10 }, (_, n) => ({ nivel: n, disponible: true, hay: [...enFicha].filter((id) => tieneAhora(id) && nivelDe(id) === n).length, estado: 'completo' as const }))
    : plan.niveles.map((n) => ({ ...n, hay: plan.ids.filter((id) => nivelDe(id) === n.nivel).length }));
  const prepHoy = (p.habilidades ?? []).filter((x) => x.preparado).length
    + fichasDe(anadir.keys()).filter((x) => x.conjuro.nivel > 0 && salePreparado(x)).length
    - [...quitar].flatMap((id) => rasgosDe.get(id) ?? []).filter((r) => r.preparado && !r.origen).length;

  return (
    <>
      <div className="velo" onClick={cerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="ecf-t" className="panel cw ecf">
        <Esquinas />
        {cabecera}
        <div className="cw-conj2">
          <section className="cw-conj2-cab">
            {planes.length > 1 && (
              <div className="cw-conj2-clases" role="tablist" aria-label="Clase lanzadora">
                {planes.map((pl, i) => {
                  const ok = alDia(conMarcas(cat, pl, marcadasEn(pl), quitar));
                  return (
                    <button key={pl.indice} type="button" role="tab" aria-selected={pl === base} className={`${pl === base ? 'on' : ''} ${ok ? 'ok' : 'falta'}`} onClick={() => { setClaseSel(i); setMirando(null); }}>
                      {pl.clase.nombre} {p.clases[pl.indice]?.nivel} <i>{ok ? '✓' : '!'}</i>
                    </button>
                  );
                })}
              </div>
            )}
            <label className={`ecf-todos ${todos ? 'on' : ''}`} title="Quita el filtro de clase y nivel: para conjuros de una dote, un objeto mágico o de la casa">
              <input type="checkbox" checked={todos} onChange={(e) => { setTodos(e.target.checked); setMirando(null); }} />
              Mostrar todos los conjuros
            </label>
            <dl className="cw-conj-datos">
              <div><dt>Característica</dt><dd>{car ? NOMBRE_CAR[car] : '—'}</dd></div>
              <div><dt>CD de salvación</dt><dd>{h.conjuros?.cd.total ?? '—'}</dd></div>
              <div><dt>Ataque de conjuro</dt><dd>{h.conjuros ? conSigno(h.conjuros.ataque.total) : '—'}</dd></div>
            </dl>
          </section>

          <div className="cw-conj2-cuerpo">
            <nav className="cw-conj2-niveles" aria-label="Niveles de conjuro">
              {niveles.map((n) => (
                <button
                  key={n.nivel} type="button" disabled={!n.disponible} aria-pressed={nivelSel === n.nivel} className={`${sinFiltro ? '' : n.estado} ${nivelSel === n.nivel ? 'on' : ''}`}
                  title={!n.disponible ? (n.nivel === 0 ? 'Su clase no aprende trucos' : `Aún no alcanza el nivel ${n.nivel}`) : sinFiltro ? undefined : n.estado === 'completo' ? 'Al día' : 'Le quedan por elegir'}
                  onClick={() => { setNivelSel(n.nivel); setMirando(null); }}
                >
                  <b>{n.nivel === 0 ? 'Trucos' : `Nivel ${n.nivel}`}</b>
                  {!sinFiltro && <span className="cw-nv-estado">{!n.disponible ? '🔒' : n.estado === 'completo' ? '✓' : '!'}</span>}
                  {n.disponible && <small>{n.hay} en la ficha</small>}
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
                    <div><dt>Clases</dt><dd>{visto.clases.join(', ') || '—'}</dd></div>
                  </dl>
                  <div className="cw-rasgos">{partirRasgos(visto.descripcion).map((r, i) => <Rasgo key={i} titulo={r.titulo} texto={r.texto} conjuros={cat.conjuros} />)}</div>
                  <button type="button" className={`btn ${tieneAhora(visto.id) ? 'sec' : 'pri'}`} disabled={!!bloqueoDe(visto)} title={bloqueoDe(visto) ?? undefined} onClick={() => alternar(visto)}>{accionDe(visto)}</button>
                </article>
              ) : (
                <>
                  {!sinFiltro && sub && eleccion && (
                    <EleccionConjuros
                      key={sub.id} cat={cat} sub={sub} titulo={eleccion.nombre} opciones={eleccion.opciones ?? []} plegable elegida={opcionElegida(p, sub)} onElegir={elegirOpcion}
                      nota={regla?.cambia ? 'Se cambia al acabar un descanso largo. Se guarda al pulsar la carta.' : 'Es una elección para siempre: cámbiala solo si te equivocaste. Se guarda al pulsar la carta.'}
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
                      {([['todos', 'Todos'], ['libres', 'Nuevos'], ['tiene', 'En la ficha'], ['marcados', `Marcados${cambios ? ` (${cambios})` : ''}`]] as const).map(([id, n]) => <button key={id} type="button" className={`chip ${ambito === id ? 'on' : ''}`} aria-pressed={ambito === id} onClick={() => setAmbito(id)}>{n}</button>)}
                    </div>
                  </div>
                  <p className="cw-conj2-modo">
                    {sinFiltro
                      ? (plan ? 'Sin filtro: todo el compendio de conjuros, para los que den una dote, un objeto o la casa.' : 'Ninguna de sus clases del compendio lanza conjuros: aquí está todo el compendio, para los que le den una dote, un objeto o la casa.')
                      : `${MODOS[plan.modo]} ${plan.clase.nombre} ${p.clases[plan.indice]?.nivel}: hasta conjuros de nivel ${plan.nivelMax}.`}
                  </p>
                  {listaAmpliada.length > 0 && plan && (
                    <section className="cw-conj2-ampliada" aria-label="Lista ampliada de la subclase">
                      <header>
                        <h5>{plan.tituloAmpliada ?? `Lista ampliada · ${[plan.subclase?.nombre, ...plan.deOrigen.map((o) => o.nombre)].filter(Boolean).join(', ')}`}</h5>
                        <small>Su subclase o su origen suman estos conjuros a la lista de {plan.clase.nombre}: se eligen como los demás y ocupan el mismo cupo.</small>
                      </header>
                      <div className="cw-conj2-rejilla">{listaAmpliada.map(tarjeta)}</div>
                    </section>
                  )}
                  {listaObjetos.length > 0 && (
                    <section className="cw-conj2-ampliada ecf-objetos" aria-label="Conjuros que suman tus objetos">
                      <header>
                        <h5>De tus objetos · {[...new Set(listaObjetos.map((x) => deObjetos.get(x.id)!.objeto))].join(', ')}</h5>
                        <small>Mientras los lleves, estos objetos suman estos conjuros a tu lista: se eligen como los demás y ocupan el mismo cupo.</small>
                      </header>
                      <div className="cw-conj2-rejilla">{listaObjetos.map(tarjeta)}</div>
                    </section>
                  )}
                  {!visibles.length ? <p className="cr-vacio">Ningún conjuro coincide con estos filtros.</p> : listaClase.length > 0 && <div className="cw-conj2-rejilla">{listaClase.map(tarjeta)}</div>}
                </>
              )}
            </section>

            <aside className="cw-conj2-lado">
              <section className="cw-conj2-espacios" aria-label="Espacios de conjuro">
                <h4>Espacios de conjuro</h4>
                <p className="cr-nota">Los que le quedan hoy. Elegir conjuros no los cambia.</p>
                {!sp.niveles.length && !sp.pacto ? <p className="cr-vacio">Aún no tiene espacios de conjuro.</p> : (
                  <div className="esc-fila">
                    {sp.niveles.map((n) => <CasillaEspacios key={n.nivel} nivel={n.nivel} max={n.max} usados={n.usados} extra={n.extra} creados={n.creados} nombre={`Nivel ${n.nivel}`} />)}
                    {sp.pacto && <CasillaEspacios nivel={sp.pacto.nivel} max={sp.pacto.max} usados={sp.pacto.usados} tono="pacto" nombre={`Magia del pacto, nivel ${sp.pacto.nivel}`} />}
                  </div>
                )}
              </section>

              <section className="cw-conj2-resumen" aria-label="Conjuros de la clase">
                <h4>{plan ? `${plan.clase.nombre}${plan.subclase ? ` · ${plan.subclase.nombre}` : ''}` : 'Sus conjuros'}</h4>
                {plan && (
                  <div className="cw-conj2-cupos">
                    <span className={plan.trucos.hay === plan.trucos.cap ? 'ok' : 'falta'} title="Trucos de esta clase / los que le corresponden a su nivel">Trucos <b>{plan.trucos.hay}</b>{` / ${plan.trucos.cap}`}</span>
                    <span className={plan.conjuros.cap === null || plan.conjuros.hay === plan.conjuros.cap ? 'ok' : 'falta'} title={plan.modo === 'libro' ? 'Conjuros en su libro / los que aprende al subir (puede copiar más)' : 'Conjuros de esta clase / los que le corresponden a su nivel'}>
                      {plan.modo === 'libro' ? 'Libro' : 'Conjuros'} <b>{plan.conjuros.hay}</b>{plan.conjuros.cap !== null ? ` / ${plan.conjuros.cap}` : ''}
                    </span>
                  </div>
                )}
                {limitePrep != null && <p className={`cr-nota ${prepHoy > limitePrep ? 'ecf-pasado' : ''}`}>Preparados hoy: <b>{prepHoy}</b> de {limitePrep}{prepHoy > limitePrep ? '. Quita alguno de preparados en la ficha' : ''}.</p>}
                {plan && plan.ids.length === 0 && <p className="cr-vacio">Aún no tiene conjuros de {plan.clase.nombre}.</p>}
                {enPlan.map((cs, n) => cs.length > 0 && (
                  <div key={n} className="cw-conj2-grupo">
                    <h5>{nivelTexto(n)}</h5>
                    <ul>{cs.map((x) => <li key={x.id} className={anadir.has(x.id) ? 'ecf-nuevo' : ''}><button type="button" className="cw-sel-nombre" onClick={() => setMirando(x.id)}>{x.nombre}</button>{anadir.has(x.id) && <small>nuevo</small>}</li>)}</ul>
                  </div>
                ))}
                {plan && plan.siempre.length > 0 && (
                  <div className="cw-conj2-grupo siempre">
                    <h5>Siempre preparados · {plan.subclase?.nombre}</h5>
                    <ul>{plan.siempre.map((x) => <li key={x.id}><button type="button" className="cw-sel-nombre" onClick={() => setMirando(x.id)}>{x.nombre}<small>{nivelTexto(x.conjuro.nivel)}</small></button></li>)}</ul>
                  </div>
                )}
                {quitar.size > 0 && (
                  <div className="cw-conj2-grupo ecf-fuera">
                    <h5>Se quitarán</h5>
                    <ul>{fichasDe(quitar).map((x) => <li key={x.id}><span>{x.nombre}</span><button type="button" className="ibtn" aria-label={`No quitar ${x.nombre}`} title="No quitarlo" onClick={() => alternar(x)}>↺</button></li>)}</ul>
                  </div>
                )}
                {extra.length > 0 && (
                  <div className="cw-conj2-grupo ecf-extra">
                    <h5>Se añadirán fuera de esta clase</h5>
                    <ul>{extra.map((x) => <li key={x.id}><span>{x.nombre}</span><button type="button" className="ibtn" aria-label={`Desmarcar ${x.nombre}`} title="Desmarcar" onClick={() => alternar(x)}>×</button></li>)}</ul>
                  </div>
                )}
              </section>
            </aside>
          </div>
        </div>
        <footer className="ecf-pie">
          <span>{cambios ? `${anadir.size} para añadir · ${quitar.size} para quitar` : 'Marca los conjuros que quieras añadir o quitar: se aplican todos juntos.'}</span>
          <button type="button" className="btn sec" onClick={cerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!cambios} onClick={aplicar}>{cambios ? `Aplicar ${cambios} cambio${cambios === 1 ? '' : 's'}` : 'Aplicar'}</button>
        </footer>
      </section>
    </>
  );
}
