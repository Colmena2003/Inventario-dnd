// La ventana de la iniciativa de un participante (Mesa, cinta de iniciativa). En una sola ventana:
//   · de dónde sale su número (los d20, cuál contó y por qué, cada modificador con su origen, los ajustes del Máster,
//     si se repitió y quién la puso);
//   · tirarla con la web o ponerla a mano (los d20 tirados con dados de verdad, o solo el total), con ventaja o
//     desventaja, los rasgos opcionales y lo circunstancial;
//   · repetir el d20 (Afortunado, Superviviente, decisión del Máster…);
//   · el Máster: ajustes con motivo (que se pueden quitar), intercambiar con otro (Alerta 2024) y sacar del combate.
// Lo que puede hacer cada uno lo dice arriba: el jugador, su personaje (según la regla de la mesa); el Máster, todo.
// Las reglas están en domain/iniciativa.ts, iniciativaDetalle.ts e iniciativaRasgos.ts; esto solo pinta y llama al almacén.

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { actorDe, instancia } from '../../domain/actor';
import { combinarModos } from '../../domain/dados';
import { bonoIniciativa, motivoIniciativaJugador, ordenVisible, valorConOpciones, type OpcionesTirada } from '../../domain/iniciativa';
import { d20Elegido } from '../../domain/iniciativaDetalle';
import type { RasgoIniciativa } from '../../domain/iniciativaRasgos';
import { primerNombre } from '../../domain/reglas';
import { reglasMesaDe } from '../../domain/reglasMesa';
import { edicionDe } from '../../domain/ediciones';
import type { PuestoIniciativa } from '../../domain/tipos';
import { textoIniciativa } from '../../store/areas/combate';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { Esquinas } from '../piezas';
import { EntradaNumero } from '../EntradaNumero';

type Pestana = 'tirar' | 'mano' | 'repetir' | 'ajustar' | 'cambiar';

const signo = (n: number) => (n >= 0 ? `+${n}` : `−${-n}`);
const NOMBRE_MODO = { auto: 'Lo de la ficha', normal: 'Normal', ventaja: 'Con ventaja', desventaja: 'Con desventaja' } as const;

/** Lo que puede hacer quien mira con esta iniciativa, y por qué no si no puede. */
function permisos(estado: ReturnType<typeof useCofre>['estado'], id: string, esDm: boolean, propio: string | null) {
  if (esDm) return { cambiar: true, texto: 'Eres el Máster: puedes tirarla, corregirla, repetirla, ajustarla o sacarlo del combate.' };
  const mio = propio === id;
  if (!mio) return { cambiar: false, texto: 'Solo la cambian su jugador y el Máster.' };
  const regla = reglasMesaDe(estado).iniciativaJugadores;
  const motivo = motivoIniciativaJugador(estado, [id]);
  const cuando = regla === 'siempre' ? 'en cualquier momento' : regla === 'antes' ? 'hasta que empiece el combate' : 'solo la primera vez';
  return motivo
    ? { cambiar: false, texto: `${motivo}. Pídeselo al Máster si hay que corregirla.` }
    : { cambiar: true, texto: `Es tu personaje: en esta mesa puedes tirarla y cambiarla ${cuando}; el Máster, siempre.` };
}

export function VentanaIniciativa({ actorId, esDm, onCerrar }: { actorId: string; esDm: boolean; onCerrar: () => void }) {
  const c = useCofre();
  const { estado, rol } = c;
  const avisar = useAvisar();
  const id = useId();
  const caja = useRef<HTMLDivElement>(null);
  useEscape(onCerrar);
  const actor = actorDe(estado, actorId);
  const enc = estado.encuentro;
  const puesto = enc?.orden.find((p) => p.id === actorId);
  const propio = rol?.tipo === 'jugador' ? rol.personajeId : null;
  const oculta = !!instancia(estado, actorId)?.oculta;
  const per = permisos(estado, actorId, esDm, propio);
  const conDados = !!puesto?.detalle && puesto.detalle.como !== 'total';
  const [pestana, setPestana] = useState<Pestana>(puesto ? (conDados ? 'repetir' : 'mano') : 'tirar');
  const [ocupado, setOcupado] = useState(false);
  const [hecho, setHecho] = useState<string | null>(null);
  // Opciones de la tirada
  const [modo, setModo] = useState<NonNullable<OpcionesTirada['modo']>>('auto');
  const [sin, setSin] = useState<string[]>([]);
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [circ, setCirc] = useState({ valor: '', motivo: '' });
  const [sorprendido, setSorprendido] = useState(false);
  // A mano
  const [mano, setMano] = useState<{ como: 'dados' | 'total'; d1: string; d2: string; otros: string; total: string }>({ como: 'dados', d1: '', d2: '', otros: '', total: puesto ? String(puesto.iniciativa) : '' });
  // Repetir
  const [rep, setRep] = useState({ motivo: '', propio: false, d1: '', d2: '' });
  // Ajustar e intercambiar
  const [aj, setAj] = useState({ valor: '', motivo: '' });
  const [con, setCon] = useState('');
  useEffect(() => { caja.current?.querySelector<HTMLElement>('[data-inicio]')?.focus(); }, []);

  if (!actor) return null;
  const nombre = primerNombre(actor.nombre);
  const b = bonoIniciativa(estado, actorId);
  const rasgos: RasgoIniciativa[] = b?.rasgos ?? [];
  const ajustes = (circ.valor.trim() && Number.isInteger(Number(circ.valor)) && Number(circ.valor) !== 0) ? [{ valor: Number(circ.valor), motivo: circ.motivo }] : [];
  const opciones: OpcionesTirada = { modo, sin, elegidos, ajustes };
  const vista = b ? valorConOpciones(b, opciones, esDm ? 'dm' : 'jugador') : null;
  const ed = edicionDe(estado);
  // Sorprendido (2024): desventaja también en la vista previa
  const desv = [...(vista?.valor.desv ?? []), ...(sorprendido && ed === '2024' ? ['Sorprendido'] : [])];
  const vent = vista?.valor.vent ?? [];
  const modoFinal = modo === 'normal' ? undefined : combinarModos(vent.length ? 'ventaja' : undefined, desv.length ? 'desventaja' : undefined);
  const extras = (vista?.valor.dados ?? []).map((x) => `${x.dado} (${x.origen})`);
  const sumaAj = ajustes.reduce((t, x) => t + x.valor, 0);
  const previa = vista ? `${modoFinal ? '2d20' : '1d20'}${modoFinal ? ` con ${modoFinal}` : ''} ${signo(vista.valor.total)}${extras.length ? ` + ${extras.join(' + ')}` : ''}${sumaAj ? ` ${signo(sumaAj)} circunstancial` : ''}` : '';

  // Lo hecho se confirma con el número ya guardado (abajo, `hecho`) y un aviso; los errores, en rojo
  const hacer = async (f: () => Promise<string | null> | string | null, que: string) => {
    if (ocupado) return;
    setOcupado(true); setHecho(null);
    try {
      const error = await f();
      if (error) avisar(error, true);
      else { setHecho(que); avisar(`${que}: iniciativa de ${actor?.nombre ?? ''}`); }
    } finally { setOcupado(false); }
  };
  const tras = 'Guardada';
  const tirar = () => hacer(() => c.tirarIniciativa([actorId], { opciones: { [actorId]: opciones }, ...(sorprendido ? { sorprendidos: [actorId] } : {}) }), puesto ? 'Vuelta a tirar' : 'Tirada');
  const ponerMano = () => {
    if (mano.como === 'total') {
      const n = Number(mano.total);
      return hacer(() => c.fijarIniciativa(actorId, n), tras);
    }
    const d20 = [mano.d1, ...(modoFinal ? [mano.d2] : [])].map(Number);
    return hacer(() => c.ponerDadosIniciativa(actorId, d20, { opciones, ...(mano.otros ? { otros: Number(mano.otros) } : {}), ...(sorprendido ? { sorprendido: true } : {}) }), tras);
  };
  const repetir = () => {
    const motivo = rep.motivo || (esDm ? 'Decisión del Máster' : 'Repetida');
    const n = puesto?.detalle?.d20?.length ?? 1;
    const d20 = rep.propio ? [rep.d1, ...(n > 1 ? [rep.d2] : [])].map(Number) : undefined;
    return hacer(() => c.repetirIniciativa(actorId, motivo, d20), tras);
  };
  const atrapar = (ev: KeyboardEvent<HTMLDivElement>) => {
    if (ev.key !== 'Tab' || !caja.current) return;
    const focos = [...caja.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled])')];
    if (!focos.length) return;
    if (ev.shiftKey && document.activeElement === focos[0]) { ev.preventDefault(); focos[focos.length - 1].focus(); }
    else if (!ev.shiftKey && document.activeElement === focos[focos.length - 1]) { ev.preventDefault(); focos[0].focus(); }
  };

  const opcionales = rasgos.filter((r) => r.efecto === 'suma' && r.opcional);
  const fijos = rasgos.filter((r) => (r.efecto === 'suma' && !r.opcional) || r.efecto === 'ventaja');
  const aElegir = rasgos.filter((r) => r.efecto === 'eleccion');
  const repetidores = rasgos.filter((r) => r.efecto === 'repetir');
  const recordar = rasgos.filter((r) => r.efecto === 'aviso' || r.efecto === 'sinSorpresa' || r.efecto === 'intercambio');
  const otros = ordenVisible(estado, esDm).filter((p) => p.id !== actorId);
  const pestanas: [Pestana, string][] = per.cambiar ? [
    ['tirar', puesto ? 'Volver a tirar' : 'Tirar'],
    ['mano', 'Poner a mano'],
    ...(conDados ? [['repetir', 'Repetir el d20'] as [Pestana, string]] : []),
    ...(esDm && puesto ? [['ajustar', 'Ajustes'] as [Pestana, string], ['cambiar', 'Intercambiar'] as [Pestana, string]] : []),
  ] : [];
  const activa = pestanas.some(([k]) => k === pestana) ? pestana : pestanas[0]?.[0];
  const turnoDe = enc?.activo && enc.turno ? actorDe(estado, enc.turno) : null;

  const opcionesTirada = (
    <>
      <fieldset className="vi-grupo">
        <legend>Ventaja o desventaja</legend>
        <div className="vi-modos" role="radiogroup" aria-label="Ventaja o desventaja">
          {(['auto', 'normal', 'ventaja', 'desventaja'] as const).map((m) => (
            <label key={m} className={`vi-modo ${modo === m ? 'on' : ''}`}>
              <input type="radio" name={`${id}-modo`} checked={modo === m} onChange={() => setModo(m)} />{NOMBRE_MODO[m]}
            </label>
          ))}
        </div>
        <p className="vi-nota">
          {vent.length ? `Ventaja: ${vent.join(', ')}. ` : ''}{desv.length ? `Desventaja: ${desv.join(', ')}. ` : ''}
          {vent.length && desv.length && modo !== 'normal' ? 'Se anulan: un solo d20. ' : ''}
          {modo === 'normal' && (b?.valor.vent?.length || b?.valor.desv?.length) ? 'Se ignora lo de la ficha: un solo d20. ' : ''}
          {!vent.length && !desv.length && modo !== 'normal' ? 'Nada da ventaja ni desventaja.' : ''}
        </p>
      </fieldset>
      {(fijos.length > 0 || opcionales.length > 0 || aElegir.length > 0) && (
        <fieldset className="vi-grupo">
          <legend>Rasgos</legend>
          <ul className="vi-rasgos">
            {fijos.map((r) => <li key={r.id}><b>{r.origen}</b> <span>{r.texto}</span> <i>siempre</i></li>)}
            {opcionales.map((r) => (
              <li key={r.id}><label><input type="checkbox" checked={!sin.includes(r.id)} onChange={(ev) => setSin((l) => (ev.target.checked ? l.filter((x) => x !== r.id) : [...l, r.id]))} />
                <b>{r.origen}</b> <span>{r.texto}</span></label></li>
            ))}
            {aElegir.map((r) => (
              <li key={r.id}><label><input type="checkbox" checked={elegidos.includes(r.id)} onChange={(ev) => setElegidos((l) => (ev.target.checked ? [...l, r.id] : l.filter((x) => x !== r.id)))} />
                <b>Usar {r.origen}</b> <span>{r.texto} Gástalo en su ficha.</span></label></li>
            ))}
          </ul>
        </fieldset>
      )}
      <fieldset className="vi-grupo vi-fila">
        <legend>Algo más (circunstancial)</legend>
        <EntradaNumero className="vi-num" min={-20} max={20} value={circ.valor} aria-label="Cuánto suma o resta" placeholder="±0" onChange={(ev) => setCirc((x) => ({ ...x, valor: ev.target.value }))} />
        <input type="text" maxLength={60} value={circ.motivo} aria-label="Por qué" placeholder="Por qué (lo verá la mesa)" onChange={(ev) => setCirc((x) => ({ ...x, motivo: ev.target.value }))} />
        {esDm && !puesto && <label className="vi-sorpresa"><input type="checkbox" checked={sorprendido} onChange={(ev) => setSorprendido(ev.target.checked)} /> Sorprendido {ed === '2024' ? '(2024: desventaja)' : '(2014: no actúa en la 1.ª ronda)'}</label>}
      </fieldset>
      <p className="vi-previa">Se suma: <b>{previa}</b></p>
    </>
  );

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <div ref={caja} role="dialog" aria-modal="true" aria-labelledby={`${id}-t`} className="panel dialogo vi-dialogo" onKeyDown={atrapar}>
        <Esquinas />
        <header>
          <h2 id={`${id}-t`}>Iniciativa · {actor.nombre}</h2>
          <p className="vi-quien">{per.texto}</p>
        </header>

        <section className="vi-desglose" aria-label="De dónde sale">
          <div className="vi-numero" aria-label={puesto ? `Iniciativa ${puesto.iniciativa}` : 'Sin iniciativa todavía'}>
            <b>{puesto ? puesto.iniciativa : '?'}</b><span>{puesto ? (puesto.sorprendido ? 'sorprendido' : 'iniciativa') : 'sin tirar'}</span>
          </div>
          {puesto ? <Desglose p={puesto} oculta={oculta} esDm={esDm} onQuitar={(i) => void hacer(() => c.quitarAjusteIniciativa(actorId, i), tras)} ocupado={ocupado} /> : (
            <p className="vi-nota">{b ? `Su modificador: ${signo(b.valor.total)}${b.valor.fuentes.length ? ` (${b.valor.fuentes.map((f) => `${f.origen} ${signo(f.valor)}`).join(', ')})` : ''}.` : ''}</p>
          )}
        </section>

        {enc?.activo && puesto && per.cambiar && (
          <p className="vi-aviso" role="note">
            El combate ya ha empezado{turnoDe ? `: le toca a ${turnoDe.nombre} y seguirá siendo así` : ''}. Si cambia el número, en esta ronda sigue en su sitio;
            el nuevo puesto cuenta desde la ronda siguiente (nadie repite ni pierde turno).
          </p>
        )}

        {pestanas.length > 0 && activa && (
          <div className="vi-cambiar">
            <div className="vi-pestanas" role="tablist" aria-label="Qué hacer">
              {pestanas.map(([k, t], i) => (
                <button key={k} type="button" role="tab" aria-selected={activa === k} className={activa === k ? 'on' : ''} {...(i === 0 ? { 'data-inicio': true } : {})} onClick={() => setPestana(k)}>{t}</button>
              ))}
            </div>
            <div role="tabpanel" className="vi-panel">
              {activa === 'tirar' && (
                <>
                  {opcionesTirada}
                  <div className="acciones">
                    <button type="button" className="btn pri" disabled={ocupado} aria-busy={ocupado || undefined} onClick={() => void tirar()}>
                      {ocupado ? 'Tirando… (mira los dados)' : puesto ? 'Volver a tirar' : 'Tirar con la web'}
                    </button>
                  </div>
                </>
              )}
              {activa === 'mano' && (
                <>
                  <div className="vi-modos" role="radiogroup" aria-label="Qué escribes">
                    <label className={`vi-modo ${mano.como === 'dados' ? 'on' : ''}`}><input type="radio" name={`${id}-mano`} checked={mano.como === 'dados'} onChange={() => setMano((x) => ({ ...x, como: 'dados' }))} />Lo que salió en el d20</label>
                    <label className={`vi-modo ${mano.como === 'total' ? 'on' : ''}`}><input type="radio" name={`${id}-mano`} checked={mano.como === 'total'} onChange={() => setMano((x) => ({ ...x, como: 'total' }))} />Solo el total</label>
                  </div>
                  {mano.como === 'dados' ? (
                    <>
                      {opcionesTirada}
                      <fieldset className="vi-grupo vi-fila">
                        <legend>Los dados que tiraste</legend>
                        <EntradaNumero className="vi-num" min={1} max={20} value={mano.d1} aria-label="Primer d20" placeholder="d20" onChange={(ev) => setMano((x) => ({ ...x, d1: ev.target.value }))} />
                        {modoFinal && <EntradaNumero className="vi-num" min={1} max={20} value={mano.d2} aria-label="Segundo d20" placeholder="d20" onChange={(ev) => setMano((x) => ({ ...x, d2: ev.target.value }))} />}
                        {extras.length > 0 && <EntradaNumero className="vi-num" min={1} max={60} value={mano.otros} aria-label={`Lo que sumaron ${extras.join(', ')}`} placeholder={extras.join(' + ')} onChange={(ev) => setMano((x) => ({ ...x, otros: ev.target.value }))} />}
                      </fieldset>
                    </>
                  ) : (
                    <fieldset className="vi-grupo vi-fila">
                      <legend>Total</legend>
                      <EntradaNumero className="vi-num" min={-20} max={99} value={mano.total} aria-label="Iniciativa total" onChange={(ev) => setMano((x) => ({ ...x, total: ev.target.value }))} />
                      <span className="vi-nota">Sin desglose: saldrá como «puesta a mano».{puesto?.detalle?.ajustes?.length ? ' Los ajustes del Máster se quedan.' : ''}</span>
                    </fieldset>
                  )}
                  <div className="acciones"><button type="button" className="btn pri" disabled={ocupado} onClick={() => void ponerMano()}>{ocupado ? 'Guardando…' : 'Poner'}</button></div>
                </>
              )}
              {activa === 'repetir' && puesto && (
                <>
                  <fieldset className="vi-grupo">
                    <legend>Por qué se repite</legend>
                    <div className="vi-modos" role="radiogroup" aria-label="Por qué se repite">
                      {[...repetidores.map((r) => r.origen), ...(esDm ? ['Decisión del Máster'] : []), 'Otro motivo'].map((m) => (
                        <label key={m} className={`vi-modo ${(rep.motivo || (esDm ? 'Decisión del Máster' : 'Otro motivo')) === m ? 'on' : ''}`}>
                          <input type="radio" name={`${id}-rep`} checked={(rep.motivo || (esDm ? 'Decisión del Máster' : 'Otro motivo')) === m} onChange={() => setRep((x) => ({ ...x, motivo: m }))} />{m}
                        </label>
                      ))}
                    </div>
                    {repetidores.map((r) => <p key={r.id} className="vi-nota"><b>{r.origen}:</b> {r.texto}</p>)}
                    <p className="vi-nota">Se tira otra vez el d20 (dos si había ventaja o desventaja) con el mismo modificador; los de antes quedan en el desglose.</p>
                  </fieldset>
                  <fieldset className="vi-grupo vi-fila">
                    <label><input type="checkbox" checked={rep.propio} onChange={(ev) => setRep((x) => ({ ...x, propio: ev.target.checked }))} /> Lo he tirado yo (o es un presagio):</label>
                    {rep.propio && <EntradaNumero className="vi-num" min={1} max={20} value={rep.d1} aria-label="Nuevo d20" placeholder="d20" onChange={(ev) => setRep((x) => ({ ...x, d1: ev.target.value }))} />}
                    {rep.propio && (puesto.detalle?.d20?.length ?? 1) > 1 && <EntradaNumero className="vi-num" min={1} max={20} value={rep.d2} aria-label="Segundo d20 nuevo" placeholder="d20" onChange={(ev) => setRep((x) => ({ ...x, d2: ev.target.value }))} />}
                  </fieldset>
                  <div className="acciones"><button type="button" className="btn pri" disabled={ocupado} onClick={() => void repetir()}>{ocupado ? 'Tirando…' : 'Repetir el d20'}</button></div>
                </>
              )}
              {activa === 'ajustar' && puesto && (
                <>
                  <p className="vi-nota">Suma o resta algo con su motivo (una regla de la casa, una ayuda, la niebla…). La tirada no se toca y el ajuste se puede quitar arriba.</p>
                  <fieldset className="vi-grupo vi-fila">
                    <legend>Nuevo ajuste</legend>
                    <EntradaNumero className="vi-num" min={-20} max={20} value={aj.valor} aria-label="Cuánto" placeholder="±0" onChange={(ev) => setAj((x) => ({ ...x, valor: ev.target.value }))} />
                    <input type="text" maxLength={60} value={aj.motivo} aria-label="Motivo del ajuste" placeholder="Motivo (lo verá la mesa)" onChange={(ev) => setAj((x) => ({ ...x, motivo: ev.target.value }))} />
                  </fieldset>
                  <div className="acciones"><button type="button" className="btn pri" disabled={ocupado || !aj.valor || Number(aj.valor) === 0}
                    onClick={() => void hacer(() => c.ajustarIniciativa(actorId, Number(aj.valor), aj.motivo || 'Ajuste del Máster'), tras)}>Añadir ajuste</button></div>
                </>
              )}
              {activa === 'cambiar' && puesto && (
                <>
                  <p className="vi-nota">
                    {rasgos.some((r) => r.efecto === 'intercambio') ? 'Alerta (2024): justo después de tirar, puede cambiar su iniciativa con la de un aliado dispuesto que no esté incapacitado. ' : ''}
                    Los dos conservan su tirada; la diferencia sale como ajuste en el desglose de cada uno.
                  </p>
                  <fieldset className="vi-grupo vi-fila">
                    <legend>Con quién</legend>
                    <select value={con} aria-label="Con quién intercambia" onChange={(ev) => setCon(ev.target.value)}>
                      <option value="">— elige —</option>
                      {otros.map((p: PuestoIniciativa) => <option key={p.id} value={p.id}>{actorDe(estado, p.id)?.nombre} ({p.iniciativa})</option>)}
                    </select>
                  </fieldset>
                  <div className="acciones"><button type="button" className="btn pri" disabled={ocupado || !con}
                    onClick={() => void hacer(() => c.intercambiarIniciativa(actorId, con, rasgos.some((r) => r.efecto === 'intercambio') ? 'Intercambio (Alerta)' : 'Intercambio'), tras)}>Intercambiar</button></div>
                </>
              )}
            </div>
          </div>
        )}

        {recordar.length > 0 && (
          <section className="vi-recordar" aria-label="Para recordar">
            <h3>Para recordar al tirar</h3>
            <ul>{recordar.map((r) => <li key={r.id}><b>{r.origen}:</b> {r.texto}</li>)}</ul>
          </section>
        )}

        <p className="vi-hecho" role="status" aria-live="polite">{hecho && puesto ? `${hecho} · ${textoIniciativa(nombre, puesto)}` : ''}</p>

        <div className="acciones">
          {esDm && (puesto || enc?.esperando?.includes(actorId)) && (
            <button type="button" className="btn peligro-sec" disabled={ocupado} onClick={() => {
              const e1 = puesto ? c.quitarDeIniciativa([actorId]) : null;
              const e2 = enc?.esperando?.includes(actorId) ? c.hacerMesa({ tipo: 'fuera-del-combate', actorIds: [actorId] }) : null;
              if (e1 || e2) avisar((e1 || e2)!, true); else { avisar(`${actor.nombre} sale del combate`); onCerrar(); }
            }}>Sacar del combate</button>
          )}
          <button type="button" className="btn sec" onClick={onCerrar}>Cerrar</button>
        </div>
      </div>
    </Capa>
  );
}

/** El desglose de una iniciativa: cada línea con su origen. */
function Desglose({ p, oculta, esDm, onQuitar, ocupado }: { p: PuestoIniciativa; oculta: boolean; esDm: boolean; onQuitar: (i: number) => void; ocupado: boolean }) {
  const d = p.detalle;
  if (!d) {
    return <p className="vi-nota">{oculta ? 'Criatura oculta: su tirada es privada (está en tu registro) y no se guarda el desglose.' : 'Sin desglose (se puso antes de que la web lo guardara).'}</p>;
  }
  const el = d20Elegido(d);
  const fuentes = d.fuentes ?? [];
  const resto = (d.mod ?? 0) - fuentes.reduce((t, f) => t + f.valor, 0);
  return (
    <ul className="vi-lineas">
      {d.como === 'total' ? <li><span>Puesta a mano</span><b>{d.base}</b></li> : (
        <li>
          <span>d20{d.d20 && d.d20.length > 1 ? ` con ${d.modo}` : ''}{d.como === 'mano' ? ' (tirado fuera)' : ''}</span>
          <b>{(d.d20 ?? []).map((x, i) => <span key={i} className={`vi-d20 ${x === el && (d.d20!.indexOf(x) === i) ? 'cuenta' : 'fuera'}`}>{x}</span>)}</b>
        </li>
      )}
      {d.causas?.vent?.length ? <li className="vi-causa"><span>Ventaja por</span><i>{d.causas.vent.join(', ')}</i></li> : null}
      {d.causas?.desv?.length ? <li className="vi-causa"><span>Desventaja por</span><i>{d.causas.desv.join(', ')}</i></li> : null}
      {fuentes.map((f, i) => <li key={`f${i}`}><span>{f.origen}</span><b>{signo(f.valor)}</b></li>)}
      {resto ? <li><span>Otros</span><b>{signo(resto)}</b></li> : null}
      {(d.dados ?? []).map((x, i) => <li key={`d${i}`}><span>{x.origen} ({x.dado})</span><b>{signo(x.valor)}</b></li>)}
      {(d.ajustes ?? []).map((a, i) => (
        <li key={`a${i}`} className="vi-ajuste"><span>{a.motivo}</span><b>{signo(a.valor)}</b>
          {esDm && <button type="button" className="btn peq sec" disabled={ocupado} aria-label={`Quitar el ajuste «${a.motivo}»`} onClick={() => onQuitar(i)}>Quitar</button>}
        </li>
      ))}
      {d.repetida && <li className="vi-causa"><span>Repetida: {d.repetida}</span><i>antes {(d.antes ?? []).join(', ')}</i></li>}
      {(d.usos ?? []).map((u, i) => <li key={`u${i}`} className="vi-causa"><span>Usado</span><i>{u}</i></li>)}
      <li className="vi-pie"><span>{d.como === 'app' ? 'Tirada con la web' : d.como === 'mano' ? 'Dados tirados fuera de la web' : 'Número puesto a mano'} · por {d.por === 'dm' ? 'el Máster' : 'su jugador'}</span></li>
    </ul>
  );
}
