// En qué se convierte cada objetivo de un conjuro que transforma (Polimorfar, Formas animales, Cambio de forma…):
// las criaturas del compendio que valen para él por su desafío, en las mismas tarjetas que la Forma salvaje. Con varios
// objetivos, se elige para uno y vale para todos los que aún no tengan la suya; luego se cambia la de cada uno.

import { useEffect, useMemo, useState } from 'react';
import { actorDe } from '../domain/actor';
import { cargarBestias, cargarCompendioCriaturas, type EntradaCriatura } from '../domain/compendioCriaturas';
import type { Edicion } from '../domain/ediciones';
import { velocidadesForma } from '../domain/formaSalvaje';
import { formaConjuroDe, formasDeConjuro, limitePolimorfar, motivoFicha, motivoNoAfecta, type Transformacion } from '../domain/polimorfar';
import { primerNombre } from '../domain/reglas';
import { norm } from '../domain/texto';
import { reglaDeForma } from '../domain/transformaciones';
import type { Caracteristica, Estado, FormaDeConjuro, Movimiento5e } from '../domain/tipos';
import { SelectorEdicion } from './Edicion';
import { UI } from './iconos';
import { datosBestia, enGrupos, FiltroMovimiento, porDesafio, rasgosDe, TokenBestia } from './piezasBestia';
import { Icono } from './piezas';
import '../styles/formaSalvaje.css';

const CARS: Caracteristica[] = ['fue', 'des', 'con', 'int', 'sab', 'car'];
/** Las tarjetas que se pintan de una vez: Cambio de forma puede tener cientos. */
const VISTAS = 120;

const TEXTO_CR: Record<string, string> = { '0.125': '1/8', '0.25': '1/4', '0.5': '1/2' };

/** Lo que conserva y lo que pierde, según el conjuro y su edición. */
function resumen(t: Transformacion, cambia?: boolean): string[] {
  const r = reglaDeForma(t);
  const pvs = t.edicion === '2024' ? 'Conserva sus PV y los PV temporales que le queden: no gana otros.' : t.id === 'cambio' ? 'Sigue con los PV que tenga, sin pasar de los de la nueva forma.' : 'Pasa a tener los PV de la nueva forma.';
  return [
    cambia ? pvs : t.edicion === '2014'
      ? 'Usa los PV de la nueva forma; al volver recupera los suyos, y si vuelve por llegar a 0, el daño que sobra le llega.'
      : `Conserva sus PV y gana PV temporales iguales a los de la forma${r.acabaSinTemporales ? '; al quedarse sin ellos, vuelve a la suya' : ', que se van al acabar'}.`,
    r.lanza ? 'Conserva INT, SAB y CAR, sus rasgos y sus competencias, y puede lanzar conjuros.'
      : `${r.mente ? 'Cambian todas sus características, también INT, SAB y CAR' : 'Conserva INT, SAB y CAR'}. Sin sus rasgos ni su equipo, y sin lanzar conjuros.`,
  ];
}

export function ElegirForma({ estado, t, objetivos, formas, onFormas, voluntarios, onVoluntario, cambia }: {
  estado: Estado; t: Transformacion;
  /** A quién se transforma, por orden. */
  objetivos: string[];
  formas: Record<string, FormaDeConjuro>;
  onFormas: (f: Record<string, FormaDeConjuro>) => void;
  /** Ya lo mantiene y solo cambia de forma. */
  cambia?: boolean;
  /** Quienes se dejan (no tiran la salvación); sin la función, el conjuro no la pide. */
  voluntarios?: ReadonlySet<string>;
  onVoluntario?: (id: string, si: boolean) => void;
}) {
  const [lista, setLista] = useState<EntradaCriatura[] | null>(null);
  const [error, setError] = useState(false);
  const [manual, setManual] = useState<Edicion>(t.edicion);
  const [mueve, setMueve] = useState<Movimiento5e | null>(null);
  const [texto, setTexto] = useState('');
  const [activo, setActivo] = useState<string | null>(null);
  const soloBestias = reglaDeForma(t).bestias;
  useEffect(() => {
    let vivo = true;
    (soloBestias ? cargarBestias() : cargarCompendioCriaturas()).then((l) => { if (vivo) setLista(l); }).catch(() => { if (vivo) setError(true); });
    return () => { vivo = false; };
  }, [soloBestias]);

  const ids = objetivos.filter((id) => actorDe(estado, id));
  const id = activo && ids.includes(activo) ? activo : ids[0];
  const limite = id ? limitePolimorfar(estado, t, id) : null;
  const q = norm(texto);
  const valen = useMemo(
    () => (lista && id ? formasDeConjuro(lista, t, limite).sort(porDesafio) : []),
    [lista, id, t.id, t.edicion, limite], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const vistas = valen.filter((en) => en.edicion === manual && (!q || norm(`${en.ficha.nombre} ${en.ficha.tipo ?? ''}`).includes(q)) && (!mueve || !!velocidadesForma(en.ficha.velocidad)[mueve]));
  const elegida = id ? formas[id] : undefined;
  const entrada = elegida ? lista?.find((en) => en.clave === elegida.clave) : undefined;
  const nombre = (x: string) => { const a = actorDe(estado, x); return a?.tipo === 'personaje' ? primerNombre(a.nombre) : a?.nombre ?? '?'; };

  const elegir = (en: EntradaCriatura) => {
    const f = formaConjuroDe(en, t);
    const r = { ...formas, [id]: f };
    // Los que aún no tienen la suya, la misma (si les vale)
    for (const x of ids) if (!r[x] && !motivoFicha(t, limitePolimorfar(estado, t, x), f.ficha)) r[x] = f;
    onFormas(r);
  };

  if (!id) return <p className="lz-sinforma">Marca a quién transformas para ver en qué puede convertirse.</p>;
  const no = motivoNoAfecta(estado, t, id);
  return (
    <div className="lz-bloque ef">
      <h3>{ids.length > 1 ? 'En qué se convierte cada uno' : `En qué se convierte ${nombre(id)}`}</h3>
      {ids.length > 1 && (
        <div className="chips ef-quien" role="tablist" aria-label="A quién le eliges la forma">
          {ids.map((x) => (
            <button key={x} type="button" role="tab" aria-selected={x === id} className={`chip ${x === id ? 'on' : ''} ${formas[x] ? '' : 'falta'}`} onClick={() => setActivo(x)}>
              {nombre(x)}{formas[x] ? `: ${formas[x].ficha.nombre}` : ': sin elegir'}
            </button>
          ))}
        </div>
      )}
      <ul className="lz-hace">{resumen(t, cambia).map((x) => <li key={x}>{x}</li>)}</ul>
      <p className="fs-limite">
        <b>{limite == null ? 'Desafío sin saber' : `Hasta desafío ${TEXTO_CR[String(limite)] ?? limite}`}</b>
        <span>{limite == null ? 'La ficha de esa criatura la tiene el Máster: no puede pasar de su desafío.' : typeof reglaDeForma(t).desafio === 'number' ? 'Grande o más pequeña' : estado.personajes.some((x) => x.id === id) ? `por el nivel de ${nombre(id)}` : `el de ${nombre(id)}`}</span>
        {onVoluntario && (
          <label className="ef-deja">
            <input type="checkbox" checked={!!voluntarios?.has(id)} onChange={(e) => onVoluntario(id, e.target.checked)} />
            Se deja: no tira la salvación
          </label>
        )}
      </p>
      <div className="fs-barra">
        <input type="search" className="fs-buscar" placeholder="Buscar criatura (en inglés)…" aria-label="Buscar criatura" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <FiltroMovimiento valor={mueve} onCambio={setMueve} />
        <SelectorEdicion valor={manual} onCambio={setManual} etiqueta="Manual" />
      </div>
      {no ? <p className="lz-aviso">A {nombre(id)} no le afecta: {no}.</p>
        : error ? <p className="lz-falta" role="alert">No se han podido cargar las criaturas</p>
        : !lista ? <p className="fs-cargando" role="status">Cargando las criaturas…</p>
        : (
          <div className="fs-cuerpo">
            {vistas.length ? (
              <ul className="fs-lista" role="radiogroup" aria-label="Criaturas">
                {enGrupos(vistas.slice(0, VISTAS), (en) => (
                  <li key={en.clave}>
                    <button type="button" role="radio" aria-checked={en.clave === elegida?.clave} className={`fs-bestia ${en.clave === elegida?.clave ? 'on' : ''}`} onClick={() => elegir(en)}>
                      <TokenBestia ficha={en.ficha} />
                      <span className="fs-datos"><b>{en.ficha.nombre}</b><small>{datosBestia(en)}</small></span>
                    </button>
                  </li>
                ))}
                {vistas.length > VISTAS && <li className="fs-grupo" role="presentation">Hay {vistas.length - VISTAS} más: búscalas por su nombre</li>}
              </ul>
            ) : <div className="fs-vacio"><p>{q || mueve ? 'Ninguna criatura encaja con la búsqueda.' : `Ninguna del manual de ${manual} vale para su desafío.`}</p></div>}
            <aside className="fs-vista" aria-live="polite">
              {entrada ? (
                <>
                  <div className="fs-vista-cab">
                    <TokenBestia ficha={entrada.ficha} grande />
                    <div>
                      <b>{entrada.ficha.nombre}</b>
                      <small>{[entrada.ficha.tipo, entrada.ficha.tamano, `VD ${entrada.ficha.desafio}`, entrada.fuente].filter(Boolean).join(' · ')}</small>
                    </div>
                  </div>
                  <dl className="fs-cifras">
                    <div><dt>CA</dt><dd>{entrada.ficha.ca ?? '—'}</dd></div>
                    <div><dt>{t.edicion === '2014' ? 'PV' : 'PV temp.'}</dt><dd>{entrada.ficha.pv ?? '—'}</dd></div>
                    {CARS.filter((k) => reglaDeForma(t).mente || !['int', 'sab', 'car'].includes(k)).map((k) => <div key={k}><dt>{k.toUpperCase()}</dt><dd>{entrada.ficha.caracteristicas?.[k] ?? '—'}</dd></div>)}
                  </dl>
                  <p>{[entrada.ficha.velocidad, entrada.ficha.sentidos].filter(Boolean).join(' · ')}</p>
                  {(entrada.ficha.habilidades ?? []).filter((x) => x.tipo === 'accion' && x.nombre).map((x) => <p key={x.id} className="fs-rasgo"><b>{x.nombre}.</b> {x.detalle ?? x.descripcion}</p>)}
                  {rasgosDe(entrada).map((x) => <p key={x.id} className="fs-rasgo"><b>{x.nombre}.</b> {x.descripcion ?? x.detalle}</p>)}
                </>
              ) : <p className="fs-nada"><Icono d={UI.garra} size={40} />Elige una criatura para ver su ficha.</p>}
            </aside>
          </div>
        )}
    </div>
  );
}
