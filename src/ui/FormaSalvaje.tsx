// La ventana de Forma salvaje (formaSalvaje.ts): el druida elige la bestia y se transforma, como en BG3. Sale al pulsar
// el rasgo en la barra de la Mesa o «Usar» en su ficha. Transformado, la misma ventana le deja volver a su forma.
// De entrada salen solo las que puede tomar por su edición, su nivel y su círculo, con un filtro para ver las del manual
// de la otra edición. El lápiz edita su lista: en 2014 quita las que no quiera; en 2024 son sus formas conocidas (cambia
// una tras cada descanso largo). «Sin límites» deja añadir cualquier otra, si el Máster lo permite.
// Las bestias se cargan al abrirla (cargarBestias: un archivo aparte) y sus imágenes se enlazan a 5etools.

import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { valorDesafio } from '../domain/bestiario';
import { cargarBestias, type EntradaCriatura } from '../domain/compendioCriaturas';
import { edicionPj, type Edicion } from '../domain/ediciones';
import { modoAutomatismo } from '../domain/automatismos';
import { esLuna, formasConocidasMax, gastoForma, horasForma, nivelDruida, puedeCurarseEnForma, temporalesForma, velocidadesForma } from '../domain/formaSalvaje';
import { opcionesLanzamiento } from '../domain/conjuros';
import {
  FORMAS_RECOMENDADAS, formaDeEntrada, formasConocidasDe, formasDisponibles, limiteDruida, motivoConocidas, motivoNoForma, siguienteLimite, usosQuedan, usosQueGasta, valeParaDruida,
  textoLimite, type CanjeForma,
} from '../domain/formasDruida';
import { hoja } from '../domain/hoja';
import { primerNombre } from '../domain/reglas';
import { norm } from '../domain/texto';
import type { HabilidadPj, Movimiento5e, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useChat } from './chatCtx';
import { useEscape } from './Dialogos';
import { CosteConIcono, PreguntaGasto } from './IconoAccion';
import { UI } from './iconos';
import { IconoRasgo } from './glifos';
import { SelectorEdicion } from './Edicion';
import { Esquinas, Icono } from './piezas';
import '../styles/formaSalvaje.css';

const porDesafio = (a: EntradaCriatura, b: EntradaCriatura) => valorDesafio(b.ficha.desafio) - valorDesafio(a.ficha.desafio) || a.ficha.nombre.localeCompare(b.ficha.nombre);

const MOVIMIENTOS: { id: Movimiento5e; texto: string }[] = [
  { id: 'volar', texto: 'Vuela' }, { id: 'nadar', texto: 'Nada' }, { id: 'trepar', texto: 'Trepa' }, { id: 'excavar', texto: 'Excava' },
];

/** La edición de las bestias que miró la última vez ese personaje (en este navegador); de entrada, la suya. */
const claveManual = (id: string) => `cofre:forma-manual:${id}`;
function manualGuardado(id: string, ed: Edicion): Edicion {
  try { const x = localStorage.getItem(claveManual(id)); return x === '2014' || x === '2024' ? x : ed; } catch { return ed; }
}

const conSigno = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

/** Lo que dice la tarjeta de una bestia en la lista: CA, PV y velocidades (el desafío va en el título del grupo). */
const datosBestia = (en: EntradaCriatura) =>
  [en.ficha.ca != null ? `CA ${en.ficha.ca}` : '', en.ficha.pv != null ? `${en.ficha.pv} PV` : '', en.ficha.velocidad ?? ''].filter(Boolean).join(' · ');

/** Los rasgos de la bestia (Olfato agudo, Tácticas de manada…), para leerlos antes de elegirla. */
const rasgosDe = (en: EntradaCriatura) => (en.ficha.habilidades ?? []).filter((x) => x.tipo === 'rasgo' && x.nombre && (x.descripcion || x.detalle));

/** Con `editar`, se abre ya en la lista de sus bestias (el botón del rasgo en la ficha). */
export function DialogoForma({ p: p0, h: h0, onCerrar, editar }: { p: Personaje; h: HabilidadPj; onCerrar: () => void; editar?: boolean }) {
  const { estado, formaSalvaje, formaCurar, formaCanje, formasConocidas } = useCofre();
  // El personaje y el rasgo de ahora (la ventana sigue abierta tras un canje, que cambia sus usos)
  const p = estado.personajes.find((x) => x.id === p0.id) ?? p0;
  const h = (p.habilidades ?? []).find((x) => x.id === h0.id) ?? h0;
  const avisar = useAvisar();
  const chat = useChat();
  useEscape(onCerrar);
  const ed = edicionPj(estado, p);
  const nivel = nivelDruida(p);
  const [lista, setLista] = useState<EntradaCriatura[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState<Edicion>(() => manualGuardado(p.id, ed));
  const [mueve, setMueve] = useState<Movimiento5e | null>(null);
  const [editando, setEditando] = useState(false);
  const [sinLimites, setSinLimites] = useState(false);
  const [texto, setTexto] = useState('');
  const [elegida, setElegida] = useState<string | null>(null);
  const [gastaSi, setGastaSi] = useState(true);
  const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let vivo = true;
    cargarBestias().then((l) => { if (vivo) setLista(l); }).catch(() => { if (vivo) setError('No se han podido cargar las bestias'); });
    return () => { vivo = false; };
  }, []);

  const elegirManual = (x: Edicion) => { setManual(x); try { localStorage.setItem(claveManual(p.id), x); } catch { /* sin almacenamiento: solo dura esta vez */ } };
  const q = norm(texto);
  const busca = (en: EntradaCriatura) => (!q || norm(`${en.ficha.nombre} ${en.ficha.tipo ?? ''}`).includes(q)) && (!mueve || !!velocidadesForma(en.ficha.velocidad)[mueve]);
  // Su lista entera (de los dos manuales) y la del que se está mirando
  const suLista = useMemo(() => (lista ? formasDisponibles(lista, p, ed).sort(porDesafio) : []), [lista, p, ed]);
  const disponibles = useMemo(() => suLista.filter((en) => en.edicion === manual), [suLista, manual]);
  const clavesValidas = useMemo(() => new Set((lista ?? []).filter((en) => valeParaDruida(en, p, ed)).map((en) => en.clave)), [lista, p, ed]);
  const extra = useMemo(() => new Set(p.formasExtra ?? []), [p.formasExtra]);
  // Al editar: las de su nivel o, sin límites, todas. Las que ya se añadió a mano salen siempre, para poder quitarlas
  const editables = useMemo(
    () => (editando && lista ? lista.filter((en) => en.edicion === manual && (sinLimites || clavesValidas.has(en.clave) || extra.has(en.clave))).sort(porDesafio) : []),
    [editando, lista, manual, sinLimites, clavesValidas, extra],
  );
  const limite = limiteDruida(p, ed);
  const siguiente = siguienteLimite(p, ed);

  const quedan = usosQuedan(p, h, ed);
  const maximo = h.usosMax ?? undefined;
  const entrada = (editando ? editables : disponibles).find((en) => en.clave === elegida) ?? null;
  const forma = entrada ? formaDeEntrada(entrada, ed, h.id) : null;
  const motivo = forma && !editando ? motivoNoForma(estado, p, h.id, forma) : null;
  // Cómo quedaría: su hoja ya transformado (CA, PV, velocidad y sus ataques con sus números)
  const vista = useMemo(() => {
    if (!forma) return null;
    const pv = Math.max(1, forma.ficha.pv ?? 1);
    const transformado: Personaje = { ...p, forma: { ...forma, ...(ed === '2014' ? { pvPropio: p.pvActual, pvMax: pv } : {}) }, ...(ed === '2014' ? { pvActual: pv } : {}) };
    return hoja(estado, transformado);
    // La entrada elegida basta para saber la forma
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entrada, estado, p, ed]);

  const recurso = gastoForma(p, ed);
  const enCombate = !!estado.encuentro?.activo && estado.encuentro.orden.some((x) => x.id === p.id);
  const preguntar = enCombate && modoAutomatismo(estado, 'gastoAccion') === 'confirmar';

  const transformarse = () => {
    if (!forma || motivo) return;
    const m = formaSalvaje(p.id, h.id, forma, preguntar && !gastaSi ? { sinGasto: true } : {});
    if (m) { avisar(m, true); return; }
    if (!chat.abierto) chat.abrir('registro');
    avisar(`${primerNombre(p.nombre)} se transforma en ${forma.ficha.nombre}`);
    onCerrar();
  };
  const volver = () => {
    const m = formaSalvaje(p.id, h.id, null, preguntar && !gastaSi ? { sinGasto: true } : {});
    if (m) { avisar(m, true); return; }
    avisar(`${primerNombre(p.nombre)} vuelve a su forma`);
    onCerrar();
  };

  // [2014] Círculo de la Luna: transformado, se cura con un espacio (1d8 por nivel), con su acción adicional
  const espaciosCura = puedeCurarseEnForma(p) ? opcionesLanzamiento(p, 1, [], ed) : [];
  const curarse = (nivelEsp: number, pacto: boolean) => {
    const m = formaCurar(p.id, nivelEsp, pacto, preguntar && !gastaSi ? { sinGasto: true } : {});
    if (m) { avisar(m, true); return; }
    if (!chat.abierto) chat.abrir('registro');
    onCerrar();
  };

  // [2024] Resurgimiento salvaje (nivel 5) y Mago de la naturaleza (Archidruida, 20): usos por espacios y al revés
  const usosAhora = usosQuedan(p, h, ed);
  const canjesHechos = p.formaCanjes ?? [];
  const resurge = ed === '2024' && nivel >= 5;
  const espaciosResurgir = resurge && usosAhora === 0 ? opcionesLanzamiento(p, 1, [], ed).filter((o) => !o.gratis && !o.innato && !o.ritual) : [];
  const puedeEspacio = resurge && usosAhora > 0 && !canjesHechos.includes('resurgimiento');
  const usosMago = ed === '2024' && nivel >= 20 && !canjesHechos.includes('mago') ? Array.from({ length: Math.min(4, usosAhora) }, (_, i) => i + 1) : [];
  const canjear = (c: CanjeForma) => {
    const m = formaCanje(p.id, c);
    if (m) { avisar(m, true); return; }
    if (!chat.abierto) chat.abrir('registro');
    avisar(c.tipo === 'uso' ? 'Recuperas un uso de Forma salvaje' : `Ganas un espacio de nivel ${c.tipo === 'mago' ? 2 * c.usos : 1}`);
  };

  // ── Editar su lista ──
  const maxConocidas = formasConocidasMax(nivel);
  const abrirEditor = () => {
    setMarcadas(new Set(suLista.map((en) => en.clave)));
    setSinLimites(extra.size > 0 || formasConocidasDe(p).length > maxConocidas);
    setEditando(true);
  };
  // Pedido desde el rasgo de la ficha: en cuanto están las bestias
  const [pedido, setPedido] = useState(!!editar);
  useEffect(() => { if (pedido && lista) { setPedido(false); abrirEditor(); } }, [pedido, lista]); // eslint-disable-line react-hooks/exhaustive-deps
  const alternarMarcada = (clave: string) => setMarcadas((xs) => { const y = new Set(xs); if (!y.delete(clave)) y.add(clave); return y; });
  const deSuNivel = [...marcadas].filter((k) => clavesValidas.has(k));
  const deMas = [...marcadas].filter((k) => !clavesValidas.has(k));
  const cambiadas = marcadas.size !== suLista.length || suLista.some((en) => !marcadas.has(en.clave));
  const motivoLista = !cambiadas ? null : ed === '2024' && !sinLimites ? motivoConocidas(p, deSuNivel, clavesValidas) : null;
  const restablecer = () => setMarcadas(new Set(ed === '2014' ? clavesValidas : FORMAS_RECOMENDADAS.filter((k) => clavesValidas.has(k))));
  const guardarLista = () => {
    const m = formasConocidas(p.id, {
      claves: ed === '2024' ? deSuNivel : p.formasConocidas ?? [], extra: deMas,
      ...(ed === '2014' ? { ocultas: [...clavesValidas].filter((k) => !marcadas.has(k)) } : {}),
    }, { libre: sinLimites, nuevas: deMas.filter((k) => !extra.has(k)).map((k) => lista?.find((en) => en.clave === k)?.ficha.nombre ?? k) });
    if (m) { avisar(m, true); return; }
    avisar('Lista de bestias guardada');
    setEditando(false);
  };

  const tarjeta = (en: EntradaCriatura) => {
    const on = editando ? marcadas.has(en.clave) : en.clave === elegida;
    const fuera = !clavesValidas.has(en.clave);
    return (
      <li key={en.clave}>
        <button type="button" role={editando ? 'checkbox' : 'radio'} aria-checked={on} className={`fs-bestia ${on ? 'on' : ''}`} onDoubleClick={editando ? undefined : transformarse}
          onClick={() => { setElegida(en.clave); if (editando) alternarMarcada(en.clave); }}>
          <span className="fs-token">{en.ficha.tokenUrl ? <img src={en.ficha.tokenUrl} alt="" loading="lazy" draggable={false} /> : <Icono d={UI.garra} size={26} />}</span>
          <span className="fs-datos">
            <b>{en.ficha.nombre}</b>
            <small>{datosBestia(en)}</small>
            {fuera && <small className="fs-fuera">Fuera de tu nivel</small>}
          </span>
          {editando && <i className="fs-sello" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></i>}
        </button>
      </li>
    );
  };
  /** Las tarjetas, con un título cada vez que cambia el desafío. */
  const enGrupos = (xs: EntradaCriatura[]): ReactNode => xs.map((en, i) => (
    <Fragment key={en.clave}>
      {(i === 0 || xs[i - 1].ficha.desafio !== en.ficha.desafio) && <li className="fs-grupo" role="presentation">{en.ficha.desafio ? `Desafío ${en.ficha.desafio}` : 'Sin desafío'}</li>}
      {tarjeta(en)}
    </Fragment>
  ));
  const vistas = (editando ? editables : disponibles).filter(busca);
  const otroManual: Edicion = manual === '2014' ? '2024' : '2014';

  const actual = p.forma;
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="fs-t" className="panel lz fs">
        <Esquinas />
        <header className="lz-cab">
          <span className="lz-ic" aria-hidden="true"><IconoRasgo h={h} tam={h.iconoUrl ? undefined : 30} /></span>
          <div>
            <h2 id="fs-t">Forma salvaje</h2>
            <small>
              <CosteConIcono coste={recurso === 'adicional' ? '1 acción adicional' : '1 acción'} />
              {` · quedan ${quedan}${maximo ? ` de ${maximo}` : ''} · dura ${horasForma(nivel)} ${horasForma(nivel) === 1 ? 'hora' : 'horas'}`}
            </small>
          </div>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>

        {actual && (
          <div className="fs-actual">
            <span className="fs-token grande">{actual.ficha.tokenUrl ? <img src={actual.ficha.tokenUrl} alt="" draggable={false} /> : <Icono d={UI.garra} size={34} />}</span>
            <div>
              <b>Eres {actual.ficha.nombre}</b>
              <small>{actual.edicion === '2014' ? `Con sus PV (${p.pvActual} de ${actual.pvMax}); al volver recuperas los tuyos (${actual.pvPropio})` : 'Con tus PV y tus PV temporales'}</small>
            </div>
            <button type="button" className="btn pri" onClick={volver}><Icono d={UI.garra} size={15} />Volver a tu forma</button>
          </div>
        )}

        {actual && puedeCurarseEnForma(p) && (
          <div className="lz-bloque fs-cura">
            <h3>Curarte con un espacio <small>(acción adicional · 1d8 por nivel)</small></h3>
            {espaciosCura.length ? (
              <div className="lz-espacios" role="group" aria-label="Espacio que gastas para curarte">
                {espaciosCura.map((o) => (
                  <button key={`${o.nivel}${o.pacto ? 'p' : ''}`} type="button" className="lz-sin" onClick={() => curarse(o.nivel, o.pacto)} aria-label={`Gastar un espacio de nivel ${o.nivel}${o.pacto ? ' de pacto' : ''}: recupera ${o.nivel}d8 PV`}>
                    <b>{o.nivel}d8</b>
                    <small>{o.pacto ? 'Pacto · ' : ''}nivel {o.nivel} · {o.libres} {o.libres === 1 ? 'libre' : 'libres'}</small>
                  </button>
                ))}
              </div>
            ) : <p>No te quedan espacios de conjuro.</p>}
          </div>
        )}

        {(espaciosResurgir.length > 0 || puedeEspacio || usosMago.length > 0 || (resurge && usosAhora === 0)) && (
          <div className="lz-bloque fs-canje">
            <h3>Usos y espacios <small>(sin gastar acción)</small></h3>
            {resurge && usosAhora === 0 && (espaciosResurgir.length ? (
              <>
                <p>Resurgimiento salvaje: no te quedan usos. Gasta un espacio de conjuro para recuperar uno (una vez por turno).</p>
                <div className="lz-espacios" role="group" aria-label="Espacio que gastas para recuperar un uso de Forma salvaje">
                  {espaciosResurgir.map((o) => (
                    <button key={`${o.nivel}${o.pacto ? 'p' : ''}`} type="button" className="lz-sin" onClick={() => canjear({ tipo: 'uso', nivel: o.nivel, ...(o.pacto ? { pacto: true } : {}) })} aria-label={`Gastar un espacio de nivel ${o.nivel}${o.pacto ? ' de pacto' : ''} para recuperar un uso de Forma salvaje`}>
                      <b>+1 uso</b>
                      <small>{o.pacto ? 'Pacto · ' : ''}nivel {o.nivel} · {o.libres} {o.libres === 1 ? 'libre' : 'libres'}</small>
                    </button>
                  ))}
                </div>
              </>
            ) : <p>Resurgimiento salvaje: no te quedan usos ni espacios de conjuro para recuperarlos.</p>)}
            {puedeEspacio && (
              <div className="lz-espacios" role="group" aria-label="Resurgimiento salvaje">
                <button type="button" className="lz-sin" onClick={() => canjear({ tipo: 'espacio' })} aria-label="Gastar un uso de Forma salvaje para ganar un espacio de nivel 1">
                  <b>Espacio de nivel 1</b>
                  <small>Resurgimiento salvaje · gasta 1 uso · una vez por descanso largo</small>
                </button>
              </div>
            )}
            {usosMago.length > 0 && (
              <div className="lz-espacios" role="group" aria-label="Mago de la naturaleza">
                {usosMago.map((n) => (
                  <button key={n} type="button" className="lz-sin" onClick={() => canjear({ tipo: 'mago', usos: n })} aria-label={`Gastar ${n} usos de Forma salvaje para ganar un espacio de nivel ${2 * n}`}>
                    <b>Espacio de nivel {2 * n}</b>
                    <small>Mago de la naturaleza · gasta {n} {n === 1 ? 'uso' : 'usos'}</small>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <ul className="lz-hace">
          {editando ? (
            <li>
              {ed === '2014'
                ? 'Marca las bestias que quieres ver al transformarte. Quita las que no hayas visto nunca o no te interesen.'
                : `Marca tus formas conocidas: puedes tener ${maxConocidas}. Llena los huecos cuando quieras; cambiar una por otra, una vez tras cada descanso largo`}
              {ed === '2024' && (p.formaCambiable || !p.formasConocidas?.length ? ' (ahora puedes).' : ' (ahora no puedes).')}
            </li>
          ) : (
            <>
              <li>{ed === '2014'
                ? 'Usas los PV de la bestia; al volver recuperas los tuyos, y si vuelves por llegar a 0, el daño que sobra te llega a ti.'
                : `Conservas tus PV y ganas ${temporalesForma(p)} PV temporales.`}</li>
              <li>Conservas INT, SAB y CAR, tus competencias y tus rasgos. {nivel >= 18 ? 'Puedes lanzar conjuros transformado.' : 'No puedes lanzar conjuros, pero no pierdes la concentración.'}</li>
            </>
          )}
        </ul>

        {limite && (
          <p className="fs-limite">
            <b>Druida {nivel}{esLuna(p) ? ' · Círculo de la Luna' : ''}</b>
            <span>{textoLimite(limite)}</span>
            {siguiente && <small>A nivel {siguiente.nivel}: {textoLimite(siguiente.limite)}</small>}
          </p>
        )}

        <div className="fs-barra">
          <input type="search" className="fs-buscar" placeholder="Buscar bestia (en inglés)…" aria-label="Buscar bestia" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <div className="chips" role="group" aria-label="Cómo se mueve">
            {MOVIMIENTOS.map((m) => <button key={m.id} type="button" aria-pressed={mueve === m.id} className={`chip ${mueve === m.id ? 'on' : ''}`} onClick={() => setMueve(mueve === m.id ? null : m.id)}>{m.texto}</button>)}
          </div>
          <SelectorEdicion valor={manual} onCambio={elegirManual} etiqueta="Manual" />
          {!editando && (
            <button type="button" className="chip fs-editar" onClick={abrirEditor} disabled={!lista || !limite} title="Quitar o añadir bestias a tu lista">
              <Icono d={UI.lapiz} size={13} />Editar{ed === '2024' ? ` (${formasConocidasDe(p).length}/${maxConocidas})` : ''}
            </button>
          )}
        </div>
        {editando && (
          <div className="fs-barra fs-edicion">
            <label title="Enseña también las que se pasan de tu nivel y quita el cupo. Pregunta antes a tu Máster.">
              <input type="checkbox" checked={sinLimites} onChange={(e) => setSinLimites(e.target.checked)} />
              Sin límites (si el Máster lo permite)
            </label>
            <span style={{ flex: 1 }} />
            <button type="button" className="chip" onClick={restablecer}>{ed === '2014' ? 'Todas las de mi nivel' : 'Las recomendadas'}</button>
            <button type="button" className="chip" onClick={() => setMarcadas(new Set())}>Ninguna</button>
          </div>
        )}

        {error ? <p className="lz-falta" role="alert">{error}</p>
          : !lista ? <p className="fs-cargando" role="status">Cargando las bestias…</p>
          : (
            <div className="fs-cuerpo">
              {vistas.length ? (
                <ul className="fs-lista" role={editando ? 'group' : 'radiogroup'} aria-label={editando ? 'Bestias de tu lista' : 'Bestias'}>{enGrupos(vistas)}</ul>
              ) : (
                <div className="fs-vacio">
                  <p>{!limite ? 'Forma salvaje pide nivel 2 de druida.' : q || mueve ? 'Ninguna bestia encaja con la búsqueda.' : `No tienes ninguna bestia del manual de ${manual} en tu lista.`}</p>
                  {limite && !editando && !q && !mueve && (
                    <div className="chips">
                      <button type="button" className="chip" onClick={abrirEditor}>Añadir bestias de {manual}</button>
                      <button type="button" className="chip" onClick={() => elegirManual(otroManual)}>Ver las de {otroManual}</button>
                    </div>
                  )}
                </div>
              )}
              <aside className="fs-vista" aria-live="polite">
                {entrada && vista ? (
                  <>
                    <div className="fs-vista-cab">
                      <span className="fs-token grande">{entrada.ficha.tokenUrl ? <img src={entrada.ficha.tokenUrl} alt="" draggable={false} /> : <Icono d={UI.garra} size={34} />}</span>
                      <div>
                        <b>{entrada.ficha.nombre}</b>
                        <small>{[entrada.ficha.tamano, `VD ${entrada.ficha.desafio ?? '—'}`, entrada.fuente].filter(Boolean).join(' · ')}</small>
                      </div>
                    </div>
                    <dl className="fs-cifras">
                      <div><dt>CA</dt><dd>{vista.ca.total}</dd></div>
                      <div><dt>{ed === '2014' ? 'PV' : 'PV temp.'}</dt><dd>{ed === '2014' ? vista.pvMax.total : `+${temporalesForma(p)}`}</dd></div>
                      {(['fue', 'des', 'con'] as const).map((k) => <div key={k}><dt>{k.toUpperCase()}</dt><dd>{vista.car[k].total}</dd></div>)}
                    </dl>
                    <p>{Object.entries(vista.velocidad).filter(([, v]) => v.total > 0).map(([k, v]) => `${k} ${v.total} pies`).join(' · ')}</p>
                    {vista.sentidos.length > 0 && <p>{vista.sentidos.map((x) => `${x.nombre} ${x.pies} pies`).join(' · ')}</p>}
                    {vista.naturales.length > 0 && (
                      <ul className="fs-ataques">
                        {vista.naturales.map((a) => (
                          <li key={a.objeto.id}><b>{a.objeto.nombre}</b> {conSigno(a.bono.total)} · {a.dano}{a.tipo ? ` ${a.tipo}` : ''}{a.extras.filter((x) => x.origen === entrada.ficha.nombre).map((x) => ` + ${x.dado}${x.tipo ? ` ${x.tipo}` : ''}`).join('')}{a.efectos?.length ? ` · ${a.efectos.map((x) => x.condicion ?? x.nombre).join(', ')}` : ''}</li>
                        ))}
                      </ul>
                    )}
                    {rasgosDe(entrada).map((x) => <p key={x.id} className="fs-rasgo"><b>{x.nombre}.</b> {x.descripcion ?? x.detalle}</p>)}
                  </>
                ) : <p className="fs-nada"><Icono d={UI.garra} size={40} />Elige una bestia para ver cómo quedarías.</p>}
              </aside>
            </div>
          )}

        <footer className="ed-pie">
          {editando ? (
            <>
              <span className="fs-cuenta">{ed === '2024' ? `${deSuNivel.length} de ${maxConocidas} formas conocidas` : `${deSuNivel.length} de ${clavesValidas.size} de tu nivel`}{deMas.length ? ` · ${deMas.length} fuera de tu nivel` : ''}</span>
              {motivoLista && <span className="lz-falta" role="status">{motivoLista}</span>}
              <span style={{ flex: 1 }} />
              <button type="button" className="btn sec" onClick={() => setEditando(false)}>Volver</button>
              <button type="button" className="btn pri" disabled={!cambiadas || !!motivoLista} onClick={guardarLista}><Icono d={UI.check} size={15} />Guardar</button>
            </>
          ) : (
            <>
              {motivo && <span className="lz-falta" role="status">{motivo}</span>}
              <span style={{ flex: 1 }} />
              {preguntar && <PreguntaGasto recurso={recurso} si={gastaSi} onCambiar={setGastaSi} />}
              <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
              <button type="button" className="btn pri" disabled={!forma || !!motivo} onClick={transformarse}>
                <Icono d={UI.garra} size={15} />{forma && usosQueGasta(forma.clave) > 1 ? `Transformarse (${usosQueGasta(forma.clave)} usos)` : 'Transformarse'}
              </button>
            </>
          )}
        </footer>
      </section>
    </Capa>
  );
}
