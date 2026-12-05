// Comprar (C-7, tercera vuelta): el escaparate de la tienda. Cartas con la ilustración por delante, buscador, filtros
// (categoría, rareza, tipo y precio) y orden; al elegir una, su ficha al lado con la comparación con lo equipado; la
// cesta junta varias cosas y se paga de una vez (`comprar-tienda`: dinero, existencias e inventario a la vez).
import { useMemo, useRef, useState } from 'react';
import { valorPc } from '../../domain/monedas';
import { capital, CATEGORIAS, RAREZAS } from '../../domain/reglas';
import { ordenRareza, precioArticulo, type Articulo, type Tienda, type Trato } from '../../domain/tiendas';
import type { Categoria, Personaje, Rareza } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { claseDe, UI } from '../iconos';
import { Icono } from '../piezas';
import { Cantidad, CartaObjeto, Cifra, FichaObjetoTienda, primero } from './comun';

type Orden = 'nombre' | 'precio' | 'precio-' | 'rareza';
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('es');

export function Comprar({ t, pj, pagaCon, setPagaCon }: { t: Tienda; pj?: Personaje; pagaCon: Trato['pagaCon']; setPagaCon: (p: Trato['pagaCon']) => void }) {
  const { estado, hacerTiendas } = useCofre();
  const avisar = useAvisar();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Categoria | null>(null);
  const [rarezas, setRarezas] = useState<Rareza[]>([]);
  const [tipo, setTipo] = useState('');
  const [hasta, setHasta] = useState<number | null>(null);
  const [orden, setOrden] = useState<Orden>('nombre');
  const [elegido, setElegido] = useState<string | null>(null);
  const [cesta, setCesta] = useState<Record<string, number>>({});
  const operacion = useRef(crypto.randomUUID());
  const precio = (a: Articulo) => precioArticulo(t, a, pj?.id);

  const cats = CATEGORIAS.filter((c) => t.articulos.some((a) => a.datos.categoria === c));
  const tipos = [...new Set(t.articulos.map((a) => claseDe(a.datos)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  const tope = Math.max(1, ...t.articulos.map((a) => Math.ceil(precio(a).finalPc / 100)));
  const lista = useMemo(() => {
    const n = norm(q.trim());
    const l = t.articulos.filter((a) => (!n || norm(a.datos.nombre).includes(n) || norm(a.datos.descripcion ?? '').includes(n))
      && (!cat || a.datos.categoria === cat) && (!rarezas.length || rarezas.includes(a.datos.rareza ?? 'común'))
      && (!tipo || claseDe(a.datos) === tipo) && (hasta == null || precio(a).finalPc <= hasta * 100));
    const cmp: Record<Orden, (a: Articulo, b: Articulo) => number> = {
      nombre: (a, b) => a.datos.nombre.localeCompare(b.datos.nombre, 'es'),
      precio: (a, b) => precio(a).finalPc - precio(b).finalPc,
      'precio-': (a, b) => precio(b).finalPc - precio(a).finalPc,
      rareza: (a, b) => ordenRareza(b.datos.rareza) - ordenRareza(a.datos.rareza) || a.datos.nombre.localeCompare(b.datos.nombre, 'es'),
    };
    // Lo agotado o en pausa, al final
    return [...l].sort((a, b) => Number(!disponible(a)) - Number(!disponible(b)) || cmp[orden](a, b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, q, cat, rarezas, tipo, hasta, orden, pj?.id]);
  const art = t.articulos.find((a) => a.id === elegido);

  const lineas = Object.entries(cesta).filter(([id, n]) => n > 0 && t.articulos.some((a) => a.id === id)).map(([articuloId, cantidad]) => ({ articuloId, cantidad }));
  const filas = lineas.map((l) => ({ ...l, a: t.articulos.find((a) => a.id === l.articuloId)!, p: precio(t.articulos.find((a) => a.id === l.articuloId)!) }));
  const subtotal = filas.reduce((s, f) => s + f.p.basePc * f.cantidad, 0);
  const total = filas.reduce((s, f) => s + f.p.finalPc * f.cantidad, 0);
  const monedas = pagaCon === 'tesoro' ? estado.party.tesoro : pj?.monedas;
  const hay = monedas ? valorPc(monedas) : 0;
  const falta = total > hay;
  const sinStock = filas.find((f) => f.a.quedan != null && f.a.quedan < f.cantidad);
  const poner = (id: string, n: number) => setCesta((c) => ({ ...c, [id]: n }));

  const pagar = () => {
    if (!pj || !lineas.length) return;
    const m = hacerTiendas({ tipo: 'comprar-tienda', tratoId: operacion.current, tiendaId: t.id, personajeId: pj.id, pagaCon, lineas, totalPc: total });
    if (!m) {
      avisar(`Comprado: ${filas.map((f) => `${f.cantidad > 1 ? `${f.cantidad} × ` : ''}${f.a.datos.nombre}`).join(', ')}`);
      setCesta({});
      operacion.current = crypto.randomUUID();
    }
  };

  return (
    <div className="ti-comprar">
      <aside className="ti-filtros" aria-label="Filtros">
        <label className="ti-buscar"><Icono d={UI.lupa} size={16} /><input type="search" value={q} placeholder="Buscar en la tienda…" aria-label="Buscar en la tienda" onChange={(e) => setQ(e.target.value)} /></label>
        <h3 className="ti-sec">Categoría</h3>
        <div className="ti-cats">
          <button type="button" className={`ti-cat ${!cat ? 'on' : ''}`} aria-pressed={!cat} onClick={() => setCat(null)}>Todo <small>{t.articulos.length}</small></button>
          {cats.map((c) => <button key={c} type="button" className={`ti-cat ${cat === c ? 'on' : ''}`} aria-pressed={cat === c} onClick={() => setCat(cat === c ? null : c)}>{c} <small>{t.articulos.filter((a) => a.datos.categoria === c).length}</small></button>)}
        </div>
        <h3 className="ti-sec">Rareza</h3>
        <div className="chips ti-rarezas">
          {RAREZAS.filter((r) => t.articulos.some((a) => (a.datos.rareza ?? 'común') === r)).map((r) => (
            <button key={r} type="button" className={`chip rz ${rarezas.includes(r) ? 'on' : ''} r-${{ 'común': 'c', 'poco común': 'u', raro: 'r', 'muy raro': 'm', legendario: 'l', artefacto: 'a' }[r]}`} aria-pressed={rarezas.includes(r)}
              onClick={() => setRarezas((l) => (l.includes(r) ? l.filter((x) => x !== r) : [...l, r]))}>{capital(r)}</button>
          ))}
        </div>
        {tipos.length > 1 && (
          <label className="ti-campo"><span className="ti-sec">Tipo</span>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">Todos</option>{tipos.map((x) => <option key={x}>{x}</option>)}</select>
          </label>
        )}
        <label className="ti-campo"><span className="ti-sec">Precio máximo{hasta != null ? `: ${hasta} po` : ''}</span>
          <input type="range" min={0} max={tope} value={hasta ?? tope} onChange={(e) => setHasta(Number(e.target.value) >= tope ? null : Number(e.target.value))} />
        </label>
        <label className="ti-campo"><span className="ti-sec">Ordenar</span>
          <select value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
            <option value="nombre">Por nombre</option><option value="precio">Más baratos primero</option><option value="precio-">Más caros primero</option><option value="rareza">Más raros primero</option>
          </select>
        </label>
      </aside>

      <section className="ti-escaparate" aria-label="Artículos">
        {t.sinCompras && <p className="ti-aviso">Ahora mismo {t.nombre} no vende a la party: solo podéis mirar.</p>}
        {lista.length === 0
          ? <p className="ti-vacio">{t.articulos.length ? 'Nada coincide con los filtros.' : 'Esta tienda no tiene nada expuesto.'}</p>
          : (
            <ul className="ti-rejilla">
              {lista.map((a) => {
                const p = precio(a);
                const agotado = a.quedan === 0;
                return (
                  <li key={a.id}>
                    <CartaObjeto
                      datos={a.datos} elegido={elegido === a.id} apagado={!disponible(a)} enCesta={cesta[a.id]}
                      sello={agotado ? 'Agotado' : a.pausado ? 'No disponible' : undefined}
                      cantidad={a.quedan == null ? '∞' : `×${a.quedan}`}
                      precio={<Cifra pc={p.finalPc} antes={p.basePc} />}
                      onClick={() => setElegido(a.id)}
                    />
                  </li>
                );
              })}
            </ul>
          )}
      </section>

      <div className="ti-lado">
        {art ? (
          <FichaObjetoTienda e={estado} datos={art.datos} pj={pj} cabecera={(
            <div className="ti-ficha-compra">
              <span className="ti-ficha-precio"><Cifra pc={precio(art).finalPc} antes={precio(art).basePc} tam={20} /> <small>por unidad</small></span>
              <span className="ti-ficha-stock">{art.quedan == null ? 'Sin límite' : art.quedan ? `Quedan ${art.quedan}` : 'Agotado'}{art.negociable === false ? ' · Precio fijo' : ''}</span>
              {pj && !t.sinCompras && disponible(art) && (
                <div className="ti-ficha-acc">
                  <Cantidad n={cesta[art.id] ?? 0} max={art.quedan} onCambio={(n) => poner(art.id, n)} etiqueta={art.datos.nombre} />
                  <button type="button" className="btn pri ti-btn-s" disabled={art.quedan != null && (cesta[art.id] ?? 0) >= art.quedan} onClick={() => poner(art.id, (cesta[art.id] ?? 0) + 1)}>Añadir a la cesta</button>
                </div>
              )}
            </div>
          )} />
        ) : <p className="ti-lado-vacio">Elige un objeto para ver su ficha{pj ? ' y compararlo con lo que llevas' : ''}.</p>}

        {pj && (
          <section className="ti-cesta" aria-label="Cesta">
            <h3 className="ti-sec">Cesta</h3>
            {filas.length === 0 ? <p className="ti-cesta-vacia">Vacía. Añade lo que quieras llevarte.</p> : filas.map((f) => (
              <div key={f.articuloId} className="ti-linea-cesta">
                <span className="ti-lc-nombre">{f.a.datos.nombre}<small><Cifra pc={f.p.finalPc} tam={12} /> c/u</small></span>
                <Cantidad n={f.cantidad} max={f.a.quedan} onCambio={(n) => poner(f.articuloId, n)} etiqueta={f.a.datos.nombre} />
                <Cifra pc={f.p.finalPc * f.cantidad} tam={14} />
              </div>
            ))}
            {filas.length > 0 && (
              <dl className="ti-cuentas">
                <div><dt>Subtotal</dt><dd><Cifra pc={subtotal} tam={14} /></dd></div>
                {subtotal > total && <div className="rebaja"><dt>Descuentos</dt><dd>−<Cifra pc={subtotal - total} tam={14} /></dd></div>}
                <div className="total"><dt>Total</dt><dd><Cifra pc={total} tam={18} /></dd></div>
              </dl>
            )}
            <label className="ti-paga">Pagas con
              <select value={pagaCon} onChange={(e) => setPagaCon(e.target.value as Trato['pagaCon'])}>
                <option value="personaje">La bolsa de {primero(pj.nombre)}</option>
                <option value="tesoro">El tesoro común</option>
              </select>
            </label>
            <p className={`ti-dispone ${falta ? 'no' : ''}`}>Tienes <Cifra pc={hay} tam={14} />{falta && filas.length > 0 && <> · te faltan <Cifra pc={total - hay} tam={14} /></>}</p>
            <button type="button" className="btn pri ti-pagar" disabled={!filas.length || falta || !!sinStock || !!t.sinCompras} onClick={pagar}
              title={sinStock ? `No quedan tantos: ${sinStock.a.datos.nombre}` : falta ? 'No te llega el dinero' : undefined}>
              Comprar{filas.length ? ' · ' : ''}{filas.length > 0 && <Cifra pc={total} tam={16} />}
            </button>
          </section>
        )}
      </div>
    </div>
  );
}

const disponible = (a: Articulo) => a.quedan !== 0 && !a.pausado;
