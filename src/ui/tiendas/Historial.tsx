// Historial de operaciones (C-7, tercera vuelta): compras, ventas, tratos, servicios y pedidos. El Máster ve todas (de
// esta tienda o de todas); cada jugador, las suyas (el servidor ya no le manda las de otros).
import { useState } from 'react';
import { NOMBRE_ESTADO_TRATO, NOMBRE_TIPO_TRATO, tipoTrato, type EstadoTrato, type Tienda, type TipoTrato } from '../../domain/tiendas';
import { useCofre } from '../../store/cofre';
import { Cifra, primero } from './comun';
import { resumenTrato } from './Negociar';

const fecha = (n: number) => new Date(n).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function Historial({ t }: { t?: Tienda }) {
  const { estado, rol } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const [tipo, setTipo] = useState<TipoTrato | ''>('');
  const [est, setEst] = useState<EstadoTrato | ''>('');
  const [pj, setPj] = useState('');
  const [todas, setTodas] = useState(!t);
  const lista = (estado.tratos ?? [])
    .filter((x) => (todas || x.tiendaId === t?.id) && (!tipo || tipoTrato(x) === tipo) && (!est || x.estado === est) && (!pj || x.personajeId === pj))
    .sort((a, b) => b.actualizada - a.actualizada);
  return (
    <div className="ti-historial">
      <div className="ti-hist-filtros">
        <select value={tipo} aria-label="Tipo de operación" onChange={(e) => setTipo(e.target.value as TipoTrato | '')}><option value="">Todas las operaciones</option>{Object.entries(NOMBRE_TIPO_TRATO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select value={est} aria-label="Estado" onChange={(e) => setEst(e.target.value as EstadoTrato | '')}><option value="">Cualquier estado</option>{Object.entries(NOMBRE_ESTADO_TRATO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        {esDm && <select value={pj} aria-label="Personaje" onChange={(e) => setPj(e.target.value)}><option value="">Toda la party</option>{estado.personajes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>}
        {t && <label className="ti-check"><input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} /> De todas las tiendas</label>}
      </div>
      {lista.length === 0 ? <p className="ti-vacio">Todavía no hay operaciones.</p> : (
        <table className="ti-tabla">
          <thead><tr><th>Fecha</th><th>Operación</th><th>Comprador</th><th>Vendedor</th><th>Objetos</th><th>Precio</th><th>Estado</th></tr></thead>
          <tbody>
            {lista.map((x) => {
              const tienda = (estado.tiendas ?? []).find((y) => y.id === x.tiendaId);
              const vend = (estado.conocidos ?? []).find((c) => c.id === tienda?.vendedorId)?.nombre ?? tienda?.nombre ?? 'Tienda que ya no está';
              const quien = primero(estado.personajes.find((p) => p.id === x.personajeId)?.nombre);
              const precio = x.precioPc ?? (x.estado === 'contraoferta' ? x.contraofertaPc : x.sinPrecio ? undefined : x.ofertaPc);
              // Quien paga es el comprador: el personaje si el precio es positivo; si no, la tienda
              const [comprador, vendedor] = (precio ?? 0) >= 0 ? [quien, vend] : [vend, quien];
              return (
                <tr key={x.id} className={`est-${x.estado}`}>
                  <td>{fecha(x.actualizada)}</td>
                  <td>{NOMBRE_TIPO_TRATO[tipoTrato(x)]}{todas && tienda ? <small> · {tienda.nombre}</small> : null}</td>
                  <td>{comprador}{x.pagaCon === 'tesoro' && comprador === quien ? <small> · tesoro</small> : null}</td>
                  <td>{vendedor}</td>
                  <td className="ti-tabla-que">{resumenTrato(x, tienda, estado.objetos)}</td>
                  <td>{precio != null ? <Cifra pc={precio} tam={13} /> : '—'}</td>
                  <td><span className={`ti-est est-${x.estado}`}>{NOMBRE_ESTADO_TRATO[x.estado]}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
