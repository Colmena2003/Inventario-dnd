// Vender (C-7, tercera vuelta): el inventario del personaje como cartas, con lo que da la tienda por cada cosa. Lo que
// tiene precio establecido (la recompra del artículo o el % general) se vende en el acto (`vender-tienda`); si algo no
// tiene precio o el jugador pide otro, va como oferta y decide el Máster (`proponer-trato`). Nada sale del inventario
// hasta que la operación se hace entera.
import { useMemo, useRef, useState } from 'react';
import { pcDePo, precioVentaPc, type Tienda, type Trato } from '../../domain/tiendas';
import type { Objeto, Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { UI } from '../iconos';
import { Icono } from '../piezas';
import { Cantidad, CartaObjeto, Cifra, FichaObjetoTienda, primero } from './comun';

export function Vender({ t, pj, pagaCon, quien }: { t: Tienda; pj: Personaje; pagaCon: Trato['pagaCon']; quien: string }) {
  const { estado, hacerTiendas } = useCofre();
  const avisar = useAvisar();
  const [elegido, setElegido] = useState<string | null>(null);
  const [venta, setVenta] = useState<Record<string, number>>({});
  const [equipado, setEquipado] = useState(false);
  const [otro, setOtro] = useState(false);
  const [pide, setPide] = useState('');
  const [mensaje, setMensaje] = useState('');
  const operacion = useRef(crypto.randomUUID());

  const mios = useMemo(() => estado.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj.id
    && !(o.contenedor && estado.objetos.some((y) => y.dentroDe === o.id)) && (equipado || !o.equipadoEn))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')), [estado.objetos, pj.id, equipado]);
  const precio = (o: Objeto) => (o.acceso ? 0 : precioVentaPc(t, o));
  const o = estado.objetos.find((x) => x.id === elegido);
  const filas = Object.entries(venta).map(([id, n]) => ({ o: estado.objetos.find((x) => x.id === id), n })).filter((f): f is { o: Objeto; n: number } => !!f.o && f.n > 0);
  const lineas = filas.map((f) => ({ objetoId: f.o.id, cantidad: Math.min(f.n, f.o.cantidad) }));
  const total = filas.reduce((s, f) => s + precio(f.o) * f.n, 0);
  const sinPrecio = filas.some((f) => precio(f.o) <= 0);
  const directa = !otro && !sinPrecio;
  const fondos = t.fondosPc;
  const sinFondos = fondos != null && total > fondos;
  const poner = (id: string, n: number) => setVenta((v) => ({ ...v, [id]: n }));

  const vender = () => {
    if (!filas.length) return;
    const nombres = filas.map((f) => `${f.n > 1 ? `${f.n} × ` : ''}${f.o.nombre}`).join(', ');
    const m = directa
      ? hacerTiendas({ tipo: 'vender-tienda', tratoId: operacion.current, tiendaId: t.id, personajeId: pj.id, pagaCon, lineas, totalPc: -total })
      : hacerTiendas({
        tipo: 'proponer-trato', tratoId: operacion.current, tiendaId: t.id, personajeId: pj.id, pagaCon, compra: [], vende: lineas,
        ofertaPc: pide.trim() ? -Math.abs(pcDePo(Number(pide.replace(',', '.')))) : -total, ...(pide.trim() ? {} : { sinPrecio: true }), ...(mensaje.trim() ? { mensaje } : {}),
      });
    if (!m) {
      avisar(directa ? `Vendido: ${nombres}` : `Oferta enviada a ${quien}: ${nombres}`);
      setVenta({}); setPide(''); setMensaje(''); setOtro(false);
      operacion.current = crypto.randomUUID();
    }
  };

  return (
    <div className="ti-vender">
      <section className="ti-escaparate" aria-label={`Inventario de ${primero(pj.nombre)}`}>
        <header className="ti-esc-cab">
          <p>{t.sinVentas ? `${quien} no compra nada ahora.` : `${quien} paga ${t.ventaPct ?? 50} % del valor${t.articulos.some((a) => a.recompraPo != null) ? ', o su precio por lo que ya vende' : ''}.`}{fondos != null && <> Le quedan <Cifra pc={fondos} tam={14} />.</>}</p>
          <label className="ti-check"><input type="checkbox" checked={equipado} onChange={(e) => setEquipado(e.target.checked)} /> Ver también lo equipado</label>
        </header>
        {mios.length === 0 ? <p className="ti-vacio">No llevas nada que vender.</p> : (
          <ul className="ti-rejilla">
            {mios.map((x) => {
              const p = precio(x);
              return (
                <li key={x.id}>
                  <CartaObjeto datos={x} elegido={elegido === x.id} enCesta={venta[x.id]} cantidad={x.cantidad > 1 ? `×${x.cantidad}` : undefined}
                    sello={x.equipadoEn ? 'Equipado' : x.acceso ? 'Sin identificar' : undefined}
                    precio={p > 0 ? <Cifra pc={p} /> : <span className="ti-sin-precio">Sin precio</span>} onClick={() => setElegido(x.id)} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="ti-lado">
        {o ? (
          <FichaObjetoTienda e={estado} datos={o} cabecera={(
            <div className="ti-ficha-compra">
              <span className="ti-ficha-precio">{precio(o) > 0 ? <><Cifra pc={precio(o)} tam={20} /> <small>te da por cada uno</small></> : <small>Sin precio establecido: tendrás que pedirlo tú</small>}</span>
              {!t.sinVentas && (
                <div className="ti-ficha-acc">
                  <Cantidad n={venta[o.id] ?? 0} max={o.cantidad} onCambio={(n) => poner(o.id, n)} etiqueta={o.nombre} />
                  <button type="button" className="btn pri ti-btn-s" disabled={(venta[o.id] ?? 0) >= o.cantidad} onClick={() => poner(o.id, (venta[o.id] ?? 0) + 1)}>Poner a la venta</button>
                </div>
              )}
            </div>
          )} />
        ) : <p className="ti-lado-vacio">Elige algo de tu inventario para ver cuánto te dan.</p>}

        <section className="ti-cesta" aria-label="Lo que vendes">
          <h3 className="ti-sec">Lo que vendes</h3>
          {filas.length === 0 ? <p className="ti-cesta-vacia">Nada todavía.</p> : filas.map((f) => (
            <div key={f.o.id} className="ti-linea-cesta">
              <span className="ti-lc-nombre">{f.o.nombre}<small>{precio(f.o) > 0 ? <><Cifra pc={precio(f.o)} tam={12} /> c/u</> : 'sin precio'}</small></span>
              <Cantidad n={f.n} max={f.o.cantidad} onCambio={(n) => poner(f.o.id, n)} etiqueta={f.o.nombre} />
              {precio(f.o) > 0 ? <Cifra pc={precio(f.o) * f.n} tam={14} /> : <span className="ti-sin-precio">—</span>}
            </div>
          ))}
          {filas.length > 0 && (
            <>
              <dl className="ti-cuentas"><div className="total"><dt>{sinPrecio ? 'Precio establecido (parcial)' : 'Te pagan'}</dt><dd><Cifra pc={total} tam={18} /></dd></div></dl>
              {!sinPrecio && <label className="ti-check"><input type="checkbox" checked={otro} onChange={(e) => setOtro(e.target.checked)} /> Pedir otro precio (lo decide {quien})</label>}
              {!directa && (
                <>
                  <label className="ti-paga">Pides (po)<input type="number" min={0} step="0.1" value={pide} placeholder={sinPrecio ? `Que lo diga ${quien}` : String(total / 100)} onChange={(e) => setPide(e.target.value)} /></label>
                  <textarea className="ti-msg" rows={2} maxLength={500} value={mensaje} placeholder={`Unas palabras para ${quien} (opcional)`} onChange={(e) => setMensaje(e.target.value)} />
                </>
              )}
              {directa && sinFondos && <p className="ti-dispone no">{quien} no tiene tanto dinero.</p>}
            </>
          )}
          <button type="button" className="btn pri ti-pagar" disabled={!filas.length || !!t.sinVentas || (directa && sinFondos)} onClick={vender}>
            {directa ? <>Vender{filas.length > 0 && <> · <Cifra pc={total} tam={16} /></>}</> : <><Icono d={UI.mano} size={16} /> Proponer la venta a {quien}</>}
          </button>
        </section>
      </div>
    </div>
  );
}
