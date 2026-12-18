// La ventana de Forma salvaje (formaSalvaje.ts): el druida elige la bestia y se transforma, como en BG3. Sale al pulsar
// el rasgo en la barra de la Mesa o «Usar» en su ficha. Transformado, la misma ventana le deja volver a su forma.
// En 2024 tiene además la pestaña de sus formas conocidas (las que puede tomar; cambia una tras cada descanso largo).
// Las bestias se cargan al abrirla (cargarBestias: un archivo aparte) y sus imágenes se enlazan a 5etools.

import { useEffect, useMemo, useState } from 'react';
import { valorDesafio } from '../domain/bestiario';
import { cargarBestias, type EntradaCriatura } from '../domain/compendioCriaturas';
import { edicionPj } from '../domain/ediciones';
import { modoAutomatismo } from '../domain/automatismos';
import { formasConocidasMax, gastoForma, horasForma, nivelDruida, puedeCurarseEnForma, temporalesForma } from '../domain/formaSalvaje';
import { opcionesLanzamiento } from '../domain/conjuros';
import { formaDeEntrada, formasDisponibles, motivoConocidas, motivoNoForma, usosQuedan, usosQueGasta, valeParaDruida, type CanjeForma } from '../domain/formasDruida';
import { hoja } from '../domain/hoja';
import { primerNombre } from '../domain/reglas';
import { norm } from '../domain/texto';
import type { HabilidadPj, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useChat } from './chatCtx';
import { useEscape } from './Dialogos';
import { CosteConIcono, PreguntaGasto } from './IconoAccion';
import { UI } from './iconos';
import { recursoDeRasgo } from './iconosBg3';
import { Esquinas, Icono } from './piezas';
import '../styles/formaSalvaje.css';

type Pestana = 'formas' | 'conocidas';

const conSigno = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);

/** Lo que dice la tarjeta de una bestia en la lista: desafío, CA, PV y velocidades. */
const datosBestia = (en: EntradaCriatura) =>
  [`VD ${en.ficha.desafio ?? '—'}`, en.ficha.ca != null ? `CA ${en.ficha.ca}` : '', en.ficha.pv != null ? `${en.ficha.pv} PV` : '', en.ficha.velocidad ?? ''].filter(Boolean).join(' · ');

export function DialogoForma({ p: p0, h: h0, onCerrar }: { p: Personaje; h: HabilidadPj; onCerrar: () => void }) {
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
  const [pestana, setPestana] = useState<Pestana>(() => (ed === '2024' && !(p.formasConocidas ?? []).length ? 'conocidas' : 'formas'));
  const [texto, setTexto] = useState('');
  const [elegida, setElegida] = useState<string | null>(null);
  const [gastaSi, setGastaSi] = useState(true);
  const [marcadas, setMarcadas] = useState<string[]>(() => p.formasConocidas ?? []);

  useEffect(() => {
    let vivo = true;
    cargarBestias().then((l) => { if (vivo) setLista(l); }).catch(() => { if (vivo) setError('No se han podido cargar las bestias'); });
    return () => { vivo = false; };
  }, []);

  const q = norm(texto);
  const busca = (en: EntradaCriatura) => !q || norm(`${en.ficha.nombre} ${en.ficha.tipo ?? ''}`).includes(q);
  const porDesafio = (a: EntradaCriatura, b: EntradaCriatura) => valorDesafio(b.ficha.desafio) - valorDesafio(a.ficha.desafio) || a.ficha.nombre.localeCompare(b.ficha.nombre);
  const disponibles = useMemo(() => (lista ? formasDisponibles(lista, p, ed).sort(porDesafio) : []), [lista, p, ed]);
  // Para las formas conocidas: todas las que valen a su nivel (sin mirar las que ya conoce)
  const validas = useMemo(() => (lista ? lista.filter((en) => valeParaDruida(en, p, ed)).sort(porDesafio) : []), [lista, p, ed]);
  const clavesValidas = useMemo(() => new Set(validas.map((en) => en.clave)), [validas]);

  const quedan = usosQuedan(p, h, ed);
  const maximo = h.usosMax ?? undefined;
  const entrada = disponibles.find((en) => en.clave === elegida) ?? null;
  const forma = entrada ? formaDeEntrada(entrada, ed, h.id) : null;
  const motivo = forma ? motivoNoForma(estado, p, h.id, forma) : null;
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
  const icono = recursoDeRasgo(h.nombre)?.icono;

  const transformarse = () => {
    if (!forma) return;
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

  const maxConocidas = formasConocidasMax(nivel);
  const motivoMarcadas = lista ? motivoConocidas(p, marcadas, clavesValidas) : null;
  const cambiadas = JSON.stringify([...marcadas].sort()) !== JSON.stringify([...(p.formasConocidas ?? [])].sort());
  const alternarMarcada = (clave: string) => setMarcadas((xs) => (xs.includes(clave) ? xs.filter((x) => x !== clave) : [...xs, clave]));
  const guardarConocidas = () => {
    const m = formasConocidas(p.id, marcadas);
    if (m) { avisar(m, true); return; }
    avisar('Formas conocidas guardadas');
    setPestana('formas');
  };

  const tarjeta = (en: EntradaCriatura, on: boolean, onClick: () => void, rol: 'radio' | 'checkbox') => (
    <li key={en.clave}>
      <button type="button" role={rol} aria-checked={on} className={`fs-bestia ${on ? 'on' : ''}`} onClick={onClick}>
        <span className="fs-token">{en.ficha.tokenUrl ? <img src={en.ficha.tokenUrl} alt="" loading="lazy" draggable={false} /> : <Icono d={UI.garra} size={26} />}</span>
        <span className="fs-datos">
          <b>{en.ficha.nombre}</b>
          <small>{datosBestia(en)}</small>
        </span>
        {rol === 'checkbox' && <i className="fs-sello" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></i>}
      </button>
    </li>
  );

  const actual = p.forma;
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="fs-t" className="panel lz fs">
        <Esquinas />
        <header className="lz-cab">
          <span className="lz-ic" aria-hidden="true">{icono ? <img src={icono} alt="" /> : <Icono d={UI.garra} size={30} />}</span>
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

        {ed === '2024' && (
          <div className="chips fs-pestanas" role="tablist" aria-label="Forma salvaje">
            <button type="button" role="tab" aria-selected={pestana === 'formas'} className={`chip ${pestana === 'formas' ? 'on' : ''}`} onClick={() => setPestana('formas')}>Transformarse</button>
            <button type="button" role="tab" aria-selected={pestana === 'conocidas'} className={`chip ${pestana === 'conocidas' ? 'on' : ''}`} onClick={() => setPestana('conocidas')}>
              Formas conocidas ({(p.formasConocidas ?? []).length}/{maxConocidas})
            </button>
          </div>
        )}

        <ul className="lz-hace">
          {pestana === 'formas' ? (
            <>
              <li>{ed === '2014'
                ? 'Elige una bestia que hayas visto. Usas sus PV; al volver recuperas los tuyos, y si vuelves por llegar a 0, el daño que sobra te llega a ti.'
                : `Elige una de tus formas conocidas. Conservas tus PV y ganas ${temporalesForma(p)} PV temporales.`}</li>
              <li>Mientras estés transformado no puedes lanzar conjuros, pero no pierdes la concentración. Conservas INT, SAB y CAR, tus competencias y tus rasgos.</li>
            </>
          ) : (
            <li>
              {`Puedes conocer ${maxConocidas} formas. Llena los huecos cuando quieras; cambiar una que ya tenías solo se puede una vez tras cada descanso largo`}
              {p.formaCambiable ? ' (ahora puedes cambiar una).' : (p.formasConocidas ?? []).length ? ' (ahora no puedes cambiar ninguna).' : '.'}
            </li>
          )}
        </ul>

        <input type="search" className="fs-buscar" placeholder="Buscar por nombre (en inglés, como en el libro)…" aria-label="Buscar bestia" value={texto} onChange={(e) => setTexto(e.target.value)} />

        {error ? <p className="lz-falta" role="alert">{error}</p>
          : !lista ? <p className="fs-cargando" role="status">Cargando las bestias…</p>
          : pestana === 'formas' ? (
            disponibles.length ? (
              <ul className="fs-lista" role="radiogroup" aria-label="Bestias">
                {disponibles.filter(busca).map((en) => tarjeta(en, en.clave === elegida, () => setElegida(en.clave), 'radio'))}
              </ul>
            ) : (
              <p className="fs-vacio">{ed === '2024' ? 'Aún no tienes formas conocidas: apúntalas en «Formas conocidas».' : 'No hay ninguna bestia que puedas tomar a tu nivel.'}</p>
            )
          ) : (
            <ul className="fs-lista" role="group" aria-label="Formas conocidas">
              {validas.filter(busca).map((en) => tarjeta(en, marcadas.includes(en.clave), () => alternarMarcada(en.clave), 'checkbox'))}
            </ul>
          )}

        {pestana === 'formas' && entrada && vista && (
          <div className="fs-vista" aria-live="polite">
            <span className="fs-token grande">{entrada.ficha.tokenUrl ? <img src={entrada.ficha.tokenUrl} alt="" draggable={false} /> : <Icono d={UI.garra} size={34} />}</span>
            <div>
              <b>{entrada.ficha.nombre}</b>
              <small>
                {`CA ${vista.ca.total} · ${ed === '2014' ? `${vista.pvMax.total} PV` : `tus PV + ${temporalesForma(p)} temporales`} · ${Object.entries(vista.velocidad).filter(([, v]) => v.total > 0).map(([k, v]) => `${k === 'caminar' ? '' : `${k} `}${v.total} pies`).join(', ')}`}
                {` · FUE ${vista.car.fue.total} DES ${vista.car.des.total} CON ${vista.car.con.total}`}
              </small>
              {vista.naturales.length > 0 && (
                <ul className="fs-ataques">
                  {vista.naturales.map((a) => (
                    <li key={a.objeto.id}><b>{a.objeto.nombre}</b> {conSigno(a.bono.total)} · {a.dano}{a.tipo ? ` ${a.tipo}` : ''}{a.extras.filter((x) => x.origen === entrada.ficha.nombre).map((x) => ` + ${x.dado}${x.tipo ? ` ${x.tipo}` : ''}`).join('')}{a.efectos?.length ? ` · ${a.efectos.map((x) => x.condicion ?? x.nombre).join(', ')}` : ''}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <footer className="ed-pie">
          {pestana === 'formas' && motivo && <span className="lz-falta" role="status">{motivo}</span>}
          {pestana === 'conocidas' && cambiadas && motivoMarcadas && <span className="lz-falta" role="status">{motivoMarcadas}</span>}
          {pestana === 'conocidas' && <span className="fs-cuenta">{marcadas.length} de {maxConocidas}</span>}
          <span style={{ flex: 1 }} />
          {pestana === 'formas' && preguntar && <PreguntaGasto recurso={recurso} si={gastaSi} onCambiar={setGastaSi} />}
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          {pestana === 'formas' ? (
            <button type="button" className="btn pri" disabled={!forma || !!motivo} onClick={transformarse}>
              <Icono d={UI.garra} size={15} />{forma && usosQueGasta(forma.clave) > 1 ? `Transformarse (${usosQueGasta(forma.clave)} usos)` : 'Transformarse'}
            </button>
          ) : (
            <button type="button" className="btn pri" disabled={!cambiadas || !!motivoMarcadas} onClick={guardarConocidas}><Icono d={UI.check} size={15} />Guardar</button>
          )}
        </footer>
      </section>
    </Capa>
  );
}
