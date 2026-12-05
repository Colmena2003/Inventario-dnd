// Servicios de la tienda (C-7, tercera vuelta): curación, identificar, alojamiento… Se contratan al precio de la tienda
// y el Máster los acepta o rechaza; al aceptar se paga y, si se hace solo (curación, identificar), se hace.
import { useState } from 'react';
import { NOMBRE_ESTADO_TRATO, pcDePo, SERVICIO_CON_OBJETO, TIPOS_SERVICIO, type Servicio, type Tienda, type Trato } from '../../domain/tiendas';
import type { Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { UI } from '../iconos';
import { Icono } from '../piezas';
import { Cifra, primero } from './comun';

export function Servicios({ t, pj, pagaCon, quien }: { t: Tienda; pj?: Personaje; pagaCon: Trato['pagaCon']; quien: string }) {
  const { estado, hacerTiendas } = useCofre();
  const avisar = useAvisar();
  const [objeto, setObjeto] = useState<Record<string, string>>({});
  const servicios = t.servicios ?? [];
  const mios = (estado.tratos ?? []).filter((x) => x.tiendaId === t.id && x.tipo === 'servicio' && (!pj || x.personajeId === pj.id)).sort((a, b) => b.actualizada - a.actualizada).slice(0, 8);
  const objetos = estado.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj?.id);
  const contratar = (s: Servicio) => {
    if (!pj) return;
    const con = SERVICIO_CON_OBJETO.includes(s.tipo);
    const m = hacerTiendas({ tipo: 'proponer-trato', clase: 'servicio', tratoId: crypto.randomUUID(), tiendaId: t.id, personajeId: pj.id, pagaCon, compra: [], vende: [], ofertaPc: pcDePo(s.precioPo), servicio: { servicioId: s.id, ...(con ? { objetoId: objeto[s.id] } : {}) } });
    if (!m) avisar(`Pedido a ${primero(quien)}: ${s.nombre}`);
  };
  return (
    <div className="ti-servicios">
      {servicios.length === 0 ? <p className="ti-vacio">{t.nombre} no ofrece servicios.</p> : (
        <ul className="ti-serv-rejilla">
          {servicios.map((s) => {
            const tipo = TIPOS_SERVICIO.find((x) => x.id === s.tipo);
            const con = SERVICIO_CON_OBJETO.includes(s.tipo);
            const lista = s.tipo === 'identificar' ? objetos.filter((o) => o.acceso === 'limitado') : objetos;
            return (
              <li key={s.id} className={`ti-serv ${s.pausado ? 'apagado' : ''}`}>
                <span className={`ti-serv-arte ${s.imagenUrl ? 'con-imagen' : ''}`}>{s.imagenUrl ? <img src={s.imagenUrl} alt="" /> : <Icono d={s.tipo === 'curacion' ? UI.corazon : s.tipo === 'identificar' ? UI.lupa : s.tipo === 'alojamiento' ? UI.despensa : UI.estrella} size={56} />}</span>
                <div className="ti-serv-txt">
                  <h3>{s.nombre}</h3>
                  <span className="ti-serv-tipo">{tipo?.nombre}{tipo?.auto ? ` · ${tipo.auto}` : ' · lo resuelve el Máster'}</span>
                  {s.descripcion && <p>{s.descripcion}</p>}
                  {s.condiciones && <p className="ti-serv-cond">{s.condiciones}</p>}
                </div>
                <div className="ti-serv-pie">
                  <Cifra pc={pcDePo(s.precioPo)} tam={18} />
                  {pj && !s.pausado && con && (
                    <select value={objeto[s.id] ?? ''} aria-label={`Objeto para ${s.nombre}`} onChange={(e) => setObjeto((o) => ({ ...o, [s.id]: e.target.value }))}>
                      <option value="">{lista.length ? 'Elige el objeto…' : s.tipo === 'identificar' ? 'Nada sin identificar' : 'No llevas nada'}</option>
                      {lista.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
                    </select>
                  )}
                  {pj && <button type="button" className="btn pri ti-btn-s" disabled={s.pausado || (con && !objeto[s.id])} onClick={() => contratar(s)}>{s.pausado ? 'No disponible' : 'Contratar'}</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {mios.length > 0 && (
        <section className="ti-serv-mios">
          <h3 className="ti-sec">Encargos</h3>
          <ul>{mios.map((x) => <li key={x.id} className={`est-${x.estado}`}><b>{x.servicio?.nombre}</b> · {primero(estado.personajes.find((p) => p.id === x.personajeId)?.nombre)} · <span className="ti-est-txt">{NOMBRE_ESTADO_TRATO[x.estado]}</span></li>)}</ul>
          <p className="ti-aviso">El Máster acepta o rechaza los encargos desde «Negociar».</p>
        </section>
      )}
    </div>
  );
}
