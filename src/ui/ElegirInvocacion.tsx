// Qué criatura trae un conjuro (Convocar bestia, Conjurar animales, Encontrar familiar…): cuántas y de qué desafío según el
// espacio, y cuál, en las mismas tarjetas que la Forma salvaje. También el compañero que trae un rasgo de clase. Las reglas,
// en domain/invocaciones.ts y domain/companeros.ts.

import { ataquesDeFicha } from '../domain/multiataque';
import { useEffect, useMemo, useState } from 'react';
import { cargarCompendioCriaturas, type DatosLanzamiento, type EntradaCriatura } from '../domain/compendioCriaturas';
import type { Edicion } from '../domain/ediciones';
import { FICHAS_DE_RASGO, type RasgosDeInvocador, type TraeCompanero } from '../domain/companeros';
import { FICHAS_DE_CONJURO, invocaDe, opcionesInvocacion, type OpcionInvocacion } from '../domain/invocaciones';
import { norm } from '../domain/texto';
import type { InvocaDe } from '../domain/tipos';
import { CartasEleccion } from './CartasEleccion';
import { UI } from './iconos';
import { datosBestia, enGrupos, porDesafio, TokenBestia } from './piezasBestia';
import { Icono } from './piezas';
import '../styles/formaSalvaje.css';

const VISTAS = 120;

/** Las fichas del compendio y las que dice un conjuro o un rasgo; null mientras se cargan. */
function useCriaturas(): { lista: EntradaCriatura[] | null; error: boolean } {
  const [lista, setLista] = useState<EntradaCriatura[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let vivo = true;
    cargarCompendioCriaturas().then((l) => { if (vivo) setLista([...FICHAS_DE_CONJURO, ...FICHAS_DE_RASGO, ...l]); }).catch(() => { if (vivo) setError(true); });
    return () => { vivo = false; };
  }, []);
  return { lista, error };
}

/** La que trae un conjuro, con ese espacio y los números de quien lo lanza. */
export function ElegirInvocacion({ conjuro, edicion, datos, valor, onValor, rasgos }: {
  conjuro: string; edicion: Edicion;
  /** El nivel del espacio y los números de quien lo lanza. */
  datos: DatosLanzamiento;
  valor: InvocaDe | null;
  onValor: (x: InvocaDe | null) => void;
  /** Lo que cambian sus rasgos (Pacto de la cadena, Undead Thralls). */
  rasgos?: RasgosDeInvocador;
}) {
  const { lista, error } = useCriaturas();
  const { nivel, ataque, cd, competencia, mod } = datos;
  const opciones = useMemo(() => {
    const ops = lista ? opcionesInvocacion(conjuro, edicion, nivel, lista) ?? [] : [];
    return rasgos ? rasgos.opciones(ops) : ops;
  }, [lista, conjuro, edicion, nivel]); // eslint-disable-line react-hooks/exhaustive-deps
  const montar = (e: EntradaCriatura, op: OpcionInvocacion) => { const x = invocaDe(e, op, datos, conjuro); return rasgos ? rasgos.ajusta(x) : x; };
  return <Lista titulo="Qué criatura traes" lista={lista} error={error} opciones={opciones} edicion={edicion} valor={valor} onValor={onValor} montar={montar} cambia={[nivel, ataque, cd, competencia, mod].join()} />;
}

/** El compañero que trae un rasgo de clase (companeros.ts) y, si toca, su tipo de daño. */
export function ElegirCompanero({ trae, edicion, valor, onValor }: { trae: TraeCompanero; edicion: Edicion; valor: InvocaDe | null; onValor: (x: InvocaDe | null) => void }) {
  const { lista, error } = useCriaturas();
  const [elegido, setElegido] = useState(trae.elige?.opciones[0]);
  return (
    <>
      {trae.elige && (
        <div className="lz-bloque">
          <CartasEleccion titulo={trae.elige.titulo} valor={elegido} onElegir={setElegido} opciones={trae.elige.opciones.map((o) => ({ valor: o, nombre: o.charAt(0).toUpperCase() + o.slice(1) }))} />
        </div>
      )}
      <Lista titulo="Tu compañero" lista={lista} error={error} opciones={trae.opciones} edicion={edicion} valor={valor} onValor={onValor} montar={(e) => trae.montar(e, elegido)} cambia={elegido ?? ''} />
    </>
  );
}

function Lista({ titulo, lista, error, opciones, edicion, valor, onValor, montar, cambia }: {
  titulo: string; lista: EntradaCriatura[] | null; error: boolean; opciones: OpcionInvocacion[]; edicion: Edicion;
  valor: InvocaDe | null; onValor: (x: InvocaDe | null) => void;
  montar: (e: EntradaCriatura, op: OpcionInvocacion) => InvocaDe;
  /** Cambia cuando la misma criatura sale con otros números. */
  cambia: string;
}) {
  const [grupo, setGrupo] = useState(0);
  const [texto, setTexto] = useState('');
  const op = opciones[Math.min(grupo, opciones.length - 1)];
  // Las de su edición; si el conjuro es de 2014 y no hay de su manual (o al revés), las que haya
  const valen = useMemo(() => {
    const l = op && lista ? lista.filter(op.vale) : [];
    const suyas = l.filter((e) => e.edicion === edicion);
    return (suyas.length ? suyas : l).sort(porDesafio);
  }, [op, lista, edicion]);
  const q = norm(texto);
  const vistas = valen.filter((e) => !q || norm(`${e.ficha.nombre} ${e.ficha.tipo ?? ''}`).includes(q));
  const entrada = valen.find((e) => e.clave === valor?.clave);
  // En la lista, los números con los que va a salir, no los de la ficha sin ajustar
  const conNumeros = useMemo(() => new Map(op ? valen.slice(0, VISTAS).map((e) => [e.clave, { ...e, ficha: montar(e, op).ficha }]) : []), [op, valen, cambia]); // eslint-disable-line react-hooks/exhaustive-deps
  // Otro espacio u otro grupo: la misma criatura con sus números nuevos, o ninguna si ya no vale
  useEffect(() => {
    if (!op || !lista) return;
    const elegida = entrada ?? (valen.length === 1 ? valen[0] : undefined);
    onValor(elegida ? montar(elegida, op) : null);
  }, [op, entrada, valen, cambia]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <p className="lz-falta" role="alert">No se han podido cargar las criaturas</p>;
  if (!lista) return <p className="fs-cargando" role="status">Cargando las criaturas…</p>;
  const f = valor?.ficha;
  return (
    <div className="lz-bloque ef">
      <h3>{titulo}</h3>
      {opciones.length > 1 && (
        <div className="chips ef-quien" role="radiogroup" aria-label="Cuántas y cómo son">
          {opciones.map((o, i) => (
            <button key={o.nombre} type="button" role="radio" aria-checked={o === op} className={`chip ${o === op ? 'on' : ''}`} onClick={() => setGrupo(i)}>{o.nombre}</button>
          ))}
        </div>
      )}
      {op?.hostil && <p className="lz-aviso">{op.enemiga ? 'Atacan a todos, también a ti: las lleva el Máster.' : 'Si pierdes el conjuro no desaparece: se vuelve contra vosotros.'}</p>}
      {valen.length > 12 && (
        <div className="fs-barra">
          <input type="search" className="fs-buscar" placeholder="Buscar criatura (en inglés)…" aria-label="Buscar criatura" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </div>
      )}
      <div className="fs-cuerpo">
        {vistas.length ? (
          <ul className="fs-lista" role="radiogroup" aria-label="Criaturas">
            {enGrupos(vistas.slice(0, VISTAS), (en) => (
              <li key={en.clave}>
                <button type="button" role="radio" aria-checked={en.clave === valor?.clave} className={`fs-bestia ${en.clave === valor?.clave ? 'on' : ''}`} onClick={() => op && onValor(montar(en, op))}>
                  <TokenBestia ficha={en.ficha} />
                  <span className="fs-datos"><b>{en.ficha.nombre}</b><small>{datosBestia(conNumeros.get(en.clave) ?? en)}</small></span>
                </button>
              </li>
            ))}
            {vistas.length > VISTAS && <li className="fs-grupo" role="presentation">Hay {vistas.length - VISTAS} más: búscalas por su nombre</li>}
          </ul>
        ) : <div className="fs-vacio"><p>Ninguna criatura encaja con la búsqueda.</p></div>}
        <aside className="fs-vista" aria-live="polite">
          {f ? (
            <>
              <div className="fs-vista-cab">
                <TokenBestia ficha={f} grande />
                <div><b>{valor!.cuantas > 1 ? `${valor!.cuantas} × ` : ''}{f.nombre}</b><small>{[f.tipo, f.tamano, f.desafio ? `VD ${f.desafio}` : ''].filter(Boolean).join(' · ')}</small></div>
              </div>
              <dl className="fs-cifras">
                <div><dt>CA</dt><dd>{f.ca ?? '—'}</dd></div>
                <div><dt>PV</dt><dd>{f.pv ?? '—'}</dd></div>
                {ataquesDeFicha(f) > 1 && <div><dt>Ataques</dt><dd>{ataquesDeFicha(f)}</dd></div>}
              </dl>
              <p>{[f.velocidad, f.sentidos].filter(Boolean).join(' · ')}</p>
              {valor!.botones?.filter((x) => !f.habilidades.some((y) => y.nombre === x.nombre)).map((x) => <p key={x.nombre} className="fs-rasgo"><b>{x.nombre}.</b> {x.descripcion}</p>)}
              {f.habilidades.filter((x) => x.nombre).map((x) => <p key={x.id} className="fs-rasgo"><b>{x.nombre}.</b> {x.detalle ?? x.descripcion}</p>)}
            </>
          ) : <p className="fs-nada"><Icono d={UI.garra} size={40} />Elige una criatura para ver su ficha.</p>}
        </aside>
      </div>
    </div>
  );
}
