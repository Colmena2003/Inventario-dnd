// Las tiradas de habilidad de una tienda, del lado del Máster (domain/tiradasTienda.ts): una sección para su editor de
// la tienda. Guarda ella sola cada cambio (los campos de texto y número al salir de ellos o con Intro; lo demás al pulsar),
// con su propia acción, que se deshace con «Deshacer». Por tirada: nombre, habilidad, CD o porcentaje, ventaja,
// intentos, para quién, si está habilitada y qué pasa al superarla y al fallarla. Debajo, quién ha tirado ya en esta
// ronda, reiniciar los intentos y los descuentos o recargos en vigor.
import { useEffect, useState, type KeyboardEvent } from 'react';
import { HABILIDADES } from '../../domain/catalogo';
import { primerNombre } from '../../domain/reglas';
import type { Tienda } from '../../domain/tiendas';
import {
  configDe, DESCUENTO_MAX, INTENTOS_MAX, RECARGO_MAX, rondaDe, TIRADAS_MAX, textoDescuento, tiradaNueva, type ConfigTirada, type DesenlaceTirada,
} from '../../domain/tiradasTienda';
import { useCofre } from '../../store/cofre';
import { preguntar } from '../preguntar';
import '../../styles/tiradasTienda.css';

/** Un campo que guarda al salir de él o con Intro (no a cada tecla: cada guardado es una acción). */
function Campo({ valor, onGuardar, tipo = 'text', min, max, ancho, etiqueta, marca }: {
  valor: string | number; onGuardar: (v: string) => void; tipo?: 'text' | 'number'; min?: number; max?: number; ancho?: boolean; etiqueta: string; marca?: string;
}) {
  const [v, setV] = useState(String(valor));
  useEffect(() => setV(String(valor)), [valor]);
  const guardar = () => { if (v !== String(valor)) onGuardar(v); };
  const tecla = (e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') { e.preventDefault(); guardar(); } };
  return (
    <label className={`tdh-campo ${ancho ? 'ancho' : ''}`}>
      <span>{etiqueta}</span>
      <input type={tipo} value={v} min={min} max={max} placeholder={marca} onChange={(e) => setV(e.target.value)} onBlur={guardar} onKeyDown={tecla} />
    </label>
  );
}

type Clase = 'descuento' | 'recargo' | 'nada';
const claseDe = (d: number): Clase => (d > 0 ? 'descuento' : d < 0 ? 'recargo' : 'nada');

/** Lo que pasa al superarla o al fallarla: descuento, recargo o nada, cuánto y el texto para el jugador. */
function Desenlace({ titulo, d, onCambio }: { titulo: 'Éxito' | 'Fallo'; d: DesenlaceTirada; onCambio: (d: DesenlaceTirada) => void }) {
  const clase = claseDe(d.descuento);
  const pct = Math.abs(d.descuento);
  const conSigno = (c: Clase, n: number) => (c === 'nada' ? 0 : c === 'descuento' ? Math.min(DESCUENTO_MAX, n || 10) : -Math.min(RECARGO_MAX, n || 10));
  return (
    <div className="tdh-desenlace">
      <b className={titulo === 'Éxito' ? 'exito' : 'fallo'}>{titulo}</b>
      <select aria-label={`${titulo}: qué cambia`} value={clase} onChange={(e) => onCambio({ ...d, descuento: conSigno(e.target.value as Clase, pct) })}>
        <option value="descuento">Descuento</option>
        <option value="recargo">Recargo</option>
        <option value="nada">Nada</option>
      </select>
      {clase === 'nada' ? <span /> : (
        <Campo etiqueta="%" tipo="number" min={1} max={clase === 'descuento' ? DESCUENTO_MAX : RECARGO_MAX} valor={pct} onGuardar={(v) => onCambio({ ...d, descuento: conSigno(clase, Math.abs(Number(v)) || 0) })} />
      )}
      <Campo etiqueta="Lo que ve el jugador" ancho valor={d.texto ?? ''} marca={titulo === 'Éxito' ? 'El tendero sonríe y te rebaja el precio.' : 'El tendero no se deja convencer.'} onGuardar={(v) => onCambio({ ...d, texto: v })} />
    </div>
  );
}

/** La sección de tiradas de una tienda ya guardada, para el editor del Máster. Sin rol de Máster no pinta nada. */
export function ConfigTiradas({ t }: { t: Tienda }) {
  const { estado, rol, hacerTiendas } = useCofre();
  if (rol?.tipo !== 'dm') return null;
  const lista = configDe(estado, t);
  const guardar = (l: ConfigTirada[]) => hacerTiendas({ tipo: 'configurar-tiradas-tienda', tiendaId: t.id, tiradas: l });
  const cambiar = (id: string, cambio: Partial<ConfigTirada>) => guardar(lista.map((x) => (x.id === id ? { ...x, ...cambio } : x)));
  const quitar = async (x: ConfigTirada) => {
    const pendientes = (estado.tratos ?? []).some((y) => y.tiradaTienda?.tiradaId === x.id && y.tiendaId === t.id && y.estado === 'propuesto');
    const ok = await preguntar({ titulo: `¿Quitar «${x.nombre}»?`, texto: pendientes ? 'Hay tiradas esperando: no contarán. Los descuentos o recargos ya ganados se quedan.' : 'Los descuentos o recargos ya ganados se quedan.', confirmar: 'Quitar', peligro: true });
    if (ok) guardar(lista.filter((y) => y.id !== x.id));
  };
  const reiniciar = (tiradaId?: string, personajeId?: string) => hacerTiendas({ tipo: 'reiniciar-tiradas-tienda', tiendaId: t.id, intentos: true, ...(tiradaId ? { tiradaId } : {}), ...(personajeId ? { personajeId } : {}) });
  const nombre = (id: string) => primerNombre(estado.personajes.find((p) => p.id === id)?.nombre ?? 'Alguien');
  const efectos = t.efectos ?? [];

  return (
    <section className="tdh-config" aria-label="Tiradas de la tienda">
      <header>
        <h3>Tiradas</h3>
        <button type="button" className="btn sec" disabled={lista.length >= TIRADAS_MAX} onClick={() => guardar([...lista, tiradaNueva(crypto.randomUUID(), lista.length ? 'Nueva tirada' : 'Regatear')])}>Añadir tirada</button>
      </header>
      {!lista.length && <p>Regatear, intimidar al tendero, engañarle… Los jugadores solo ven las que habilites, y la CD o el porcentaje no les llegan.</p>}
      {lista.map((x) => {
        const conTiradas = (estado.tratos ?? []).filter((y) => y.tiradaTienda?.tiradaId === x.id && y.tiendaId === t.id && y.estado !== 'rechazado' && y.tiradaTienda.ronda === rondaDe(x, y.personajeId));
        const quien = [...new Set(conTiradas.map((y) => y.personajeId))];
        return (
          <div key={x.id} className={`tdh-fila ${x.habilitada ? '' : 'off'}`}>
            <div className="tdh-linea">
              <Campo etiqueta="Nombre" ancho valor={x.nombre} onGuardar={(v) => cambiar(x.id, { nombre: v })} />
              <label className="tdh-campo"><span>Habilidad</span>
                <select value={x.habilidad} onChange={(e) => cambiar(x.id, { habilidad: e.target.value as ConfigTirada['habilidad'] })}>
                  {HABILIDADES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                </select>
              </label>
              <div className="tdh-campo"><span>Criterio</span>
                <div className="tdh-chips">
                  <button type="button" className={`chip ${x.criterio === 'cd' ? 'on' : ''}`} aria-pressed={x.criterio === 'cd'} onClick={() => cambiar(x.id, { criterio: 'cd' })}>d20 contra CD</button>
                  <button type="button" className={`chip ${x.criterio === 'pct' ? 'on' : ''}`} aria-pressed={x.criterio === 'pct'} onClick={() => cambiar(x.id, { criterio: 'pct' })}>Porcentaje</button>
                </div>
              </div>
              {x.criterio === 'cd'
                ? <Campo etiqueta="CD" tipo="number" min={1} max={40} valor={x.cd ?? 15} onGuardar={(v) => cambiar(x.id, { cd: Number(v) })} />
                : <Campo etiqueta="Supera con ≤ %" tipo="number" min={1} max={100} valor={x.porcentaje ?? 50} onGuardar={(v) => cambiar(x.id, { porcentaje: Number(v) })} />}
              {x.criterio === 'cd' && (
                <label className="tdh-campo"><span>Tirada</span>
                  <select value={x.modo ?? ''} onChange={(e) => cambiar(x.id, { modo: (e.target.value || undefined) as ConfigTirada['modo'] })}>
                    <option value="">Normal</option>
                    <option value="ventaja">Con ventaja</option>
                    <option value="desventaja">Con desventaja</option>
                  </select>
                </label>
              )}
              <Campo etiqueta="Intentos" tipo="number" min={1} max={INTENTOS_MAX} valor={x.intentos} onGuardar={(v) => cambiar(x.id, { intentos: Number(v) })} />
            </div>
            <div className="tdh-linea">
              <div className="tdh-campo"><span>Para</span>
                <div className="tdh-chips">
                  <button type="button" className={`chip ${!x.para?.length ? 'on' : ''}`} aria-pressed={!x.para?.length} onClick={() => cambiar(x.id, { para: [] })}>Toda la party</button>
                  {estado.personajes.map((p) => {
                    const on = !!x.para?.includes(p.id);
                    return <button key={p.id} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => cambiar(x.id, { para: on ? x.para!.filter((y) => y !== p.id) : [...(x.para ?? []), p.id] })}>{primerNombre(p.nombre)}</button>;
                  })}
                </div>
              </div>
              <div className="tdh-campo"><span>Jugadores</span>
                <button type="button" className={`chip ${x.habilitada ? 'on' : ''}`} aria-pressed={!!x.habilitada} onClick={() => cambiar(x.id, { habilitada: !x.habilitada })}>{x.habilitada ? 'Habilitada: pueden tirar' : 'Sin habilitar: no la ven'}</button>
              </div>
            </div>
            <Desenlace titulo="Éxito" d={x.exito} onCambio={(d) => cambiar(x.id, { exito: d })} />
            <Desenlace titulo="Fallo" d={x.fallo} onCambio={(d) => cambiar(x.id, { fallo: d })} />
            <div className="tdh-quien">
              {quien.length ? quien.map((id) => {
                const suyas = conTiradas.filter((y) => y.personajeId === id);
                const r = suyas[suyas.length - 1].tiradaTienda!.resultado;
                return <span key={id}>{nombre(id)}: {suyas.length}/{x.intentos} {r ? (r.exito ? '· éxito' : '· fallo') : '· esperando'} <button type="button" className="chip" onClick={() => reiniciar(x.id, id)}>Reiniciar</button></span>;
              }) : <span>Nadie ha tirado aún en esta ronda.</span>}
            </div>
            <div className="tdh-pie">
              <button type="button" className="btn sec" disabled={!quien.length} onClick={() => reiniciar(x.id)}>Reiniciar intentos de todos</button>
              <button type="button" className="btn sec" onClick={() => void quitar(x)}>Quitar tirada</button>
            </div>
          </div>
        );
      })}
      {efectos.length > 0 && (
        <div className="tdh-efectos">
          <h3>En vigor</h3>
          <ul>
            {[...new Set(efectos.map((y) => `${y.tiradaId}|${y.personajeId}`))].map((k) => {
              const [tiradaId, pj] = k.split('|');
              const suma = efectos.filter((y) => y.tiradaId === tiradaId && y.personajeId === pj).reduce((s, y) => s + y.descuento, 0);
              const tn = lista.find((y) => y.id === tiradaId)?.nombre ?? 'una tirada que ya no está';
              return (
                <li key={k}>
                  <span>{nombre(pj)} · {tn}: {textoDescuento(suma) || 'sin cambio'}</span>
                  <button type="button" className="chip" onClick={() => hacerTiendas({ tipo: 'reiniciar-tiradas-tienda', tiendaId: t.id, tiradaId, personajeId: pj, efectos: true })}>Quitar</button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
