// La tienda del creador: un catálogo grande de cartas con categorías, buscador y filtros, el detalle del objeto que se
// mira y, siempre a la vista, la selección con el oro disponible y lo que queda. Se compra al instante (cada cambio va
// al borrador) y no deja gastar más de lo que hay. Los objetos son los del compendio: acaban en el inventario del
// personaje como cualquier otro.

import { useMemo, useState } from 'react';
import { useEscape } from '../Dialogos';
import type { EntradaObjeto } from '../../domain/compendio';
import type { Borrador } from '../../domain/creador';
import { usa } from '../../domain/herramientas';
import { useCofre } from '../../store/cofre';
import { gastoEnPc, pesoEnKg, pesoEntradaKg, precioPc, saldoEnPc } from '../../domain/equipoInicial';
import type { Catalogo } from '../../domain/progresion';
import { Precio } from '../Dinero';
import { UI } from '../iconos';
import { Icono } from '../piezas';
import { CartaObjeto, Rasgo, partirRasgos, textoPeso } from './piezasCreador';
import { sinAcentos as normal } from '../../domain/texto';
import { Imagen } from '../Imagen';

/** Cantidad con − y +: la misma en el catálogo y en la selección, siempre de la misma altura. */
function Cantidad({ nombre, n, masOff, onMenos, onMas }: { nombre: string; n: number; masOff?: boolean; onMenos: () => void; onMas: () => void }) {
  return (
    <span className="cw-cant" role="group" aria-label={`Cantidad de ${nombre}`}>
      <button type="button" aria-label={`Quitar una unidad de ${nombre}`} onClick={onMenos}>−</button>
      <output>{n}</output>
      <button type="button" aria-label={`Añadir una unidad de ${nombre}`} disabled={masOff} title={masOff ? 'No te llega el oro' : undefined} onClick={onMas}>+</button>
    </span>
  );
}


type Orden = 'nombre' | 'precio-asc' | 'precio-desc';

export function Tienda({ b, cat, cambiar, oroEquipoPc, onCerrar }: { b: Borrador; cat: Catalogo; cambiar: (c: Partial<Borrador>) => void; oroEquipoPc: number; onCerrar: () => void }) {
  const conPeso = usa(useCofre().estado, 'peso');
  const [grupo, setGrupo] = useState('Todo');
  const [texto, setTexto] = useState('');
  const [orden, setOrden] = useState<Orden>('nombre');
  const [asequibles, setAsequibles] = useState(false);
  const [visto, setVisto] = useState<string | null>(null);
  // Escape cierra la tienda, no el creador que hay debajo
  useEscape(onCerrar);

  const comprables = useMemo(() => cat.objetos.filter((o) => precioPc(o) > 0), [cat]);
  const grupos = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of comprables) m.set(o.grupo, (m.get(o.grupo) ?? 0) + 1);
    return [...m.entries()].sort((a, c) => a[0].localeCompare(c[0], 'es'));
  }, [comprables]);

  const gasto = gastoEnPc(cat, b.equipo);
  const saldo = saldoEnPc(oroEquipoPc, b.po, gasto);
  const disponible = saldo + gasto;
  const cantidadDe = (id: string) => b.equipo.find((x) => x.compendioId === id)?.cantidad ?? 0;
  const q = normal(texto.trim());

  const lista = useMemo(() => comprables
    .filter((o) => (grupo === 'Todo' || o.grupo === grupo) && (!q || normal(`${o.nombre} ${o.grupo} ${o.descripcion}`).includes(q)) && (!asequibles || precioPc(o) <= saldo))
    .sort((a, c) => (orden === 'nombre' ? a.nombre.localeCompare(c.nombre, 'en') : orden === 'precio-asc' ? precioPc(a) - precioPc(c) : precioPc(c) - precioPc(a))), [comprables, grupo, q, asequibles, saldo, orden]);

  const poner = (o: EntradaObjeto, n: number) => {
    const actual = cantidadDe(o.id);
    if (n > actual && precioPc(o) * (n - actual) > saldo) return;
    const resto = b.equipo.filter((x) => x.compendioId !== o.id);
    cambiar({ equipo: n > 0 ? [...resto, { compendioId: o.id, cantidad: Math.min(99, n) }] : resto, equipoListo: false });
  };

  const objeto = cat.objetos.find((o) => o.id === visto);
  const carrito = b.equipo.map((x) => ({ x, o: cat.objetos.find((o) => o.id === x.compendioId) })).filter((l): l is { x: Borrador['equipo'][number]; o: EntradaObjeto } => !!l.o);

  return (
    <div className="cw-tienda" role="dialog" aria-modal="true" aria-label="Tienda">
      <header className="cw-tienda-cab">
        <h3>La tienda</h3>
        <span className="cw-oro-vivo">Oro disponible <b><Precio pc={disponible} /></b></span>
        <span className={`cw-oro-vivo ${saldo < 0 ? 'mal' : ''}`}>Te queda <b><Precio pc={saldo} /></b></span>
        <button type="button" className="btn pri" onClick={onCerrar}>Listo</button>
      </header>
      <div className="cw-tienda-cuerpo">
        <nav className="cw-tienda-cats" aria-label="Categorías">
          {[['Todo', comprables.length] as [string, number], ...grupos].map(([g, n]) => (
            <button key={g} type="button" aria-pressed={grupo === g} className={grupo === g ? 'on' : ''} onClick={() => setGrupo(g)}>{g}<small>{n}</small></button>
          ))}
        </nav>

        <section className="cw-tienda-catalogo">
          <div className="cw-tienda-filtros">
            <input type="search" value={texto} placeholder="Buscar en la tienda…" aria-label="Buscar en la tienda" onChange={(e) => setTexto(e.target.value)} />
            <select value={orden} aria-label="Ordenar" onChange={(e) => setOrden(e.target.value as Orden)}>
              <option value="nombre">Por nombre</option><option value="precio-asc">Más baratos primero</option><option value="precio-desc">Más caros primero</option>
            </select>
            <label className="check"><input type="checkbox" checked={asequibles} onChange={(e) => setAsequibles(e.target.checked)} />Solo lo que puedo pagar</label>
          </div>
          <div className="cw-tienda-rejilla">
            {!lista.length && <p className="cr-vacio">Nada coincide con lo que buscas.</p>}
            {lista.map((o) => {
              const n = cantidadDe(o.id);
              const puede = precioPc(o) <= saldo;
              return (
                <article key={o.id} className={`cw-producto ${visto === o.id ? 'visto' : ''} ${n ? 'comprado' : ''} ${!puede && !n ? 'caro' : ''}`}>
                  <button type="button" className="cw-producto-cuerpo" onClick={() => setVisto(o.id)}><CartaObjeto o={o} sinValor /></button>
                  <footer>
                    <span className="cw-precio"><Precio pc={precioPc(o)} /></span>
                    {n > 0
                      ? <Cantidad nombre={o.nombre} n={n} masOff={!puede} onMenos={() => poner(o, n - 1)} onMas={() => poner(o, n + 1)} />
                      : <button type="button" className="cw-comprar" disabled={!puede} title={puede ? undefined : 'No te llega el oro'} onClick={() => poner(o, 1)}>Comprar</button>}
                  </footer>
                </article>
              );
            })}
          </div>
          {objeto && (
            <aside className="cw-tienda-detalle" aria-live="polite">
              <header>{objeto.iconoUrl && <img src={objeto.iconoUrl} alt="" />}<div><h4>{objeto.nombre}</h4><p className="cw-ficha-sub">{objeto.grupo} · <Precio pc={precioPc(objeto)} />{conPeso && pesoEntradaKg(objeto) ? ` · ${textoPeso(pesoEntradaKg(objeto))}` : ''}</p></div></header>
              {objeto.descripcion ? partirRasgos(objeto.descripcion).map((r, i) => <Rasgo key={i} titulo={r.titulo} texto={r.texto} />) : <p className="cr-texto-sub">Sin descripción en el compendio.</p>}
              {!!objeto.contenido?.length && <p className="cr-texto-sub">Incluye: {objeto.contenido.map((c) => `${c.cantidad > 1 ? `${c.cantidad} × ` : ''}${c.objeto.nombre}`).join(', ')}.</p>}
            </aside>
          )}
        </section>

        <aside className="cw-tienda-carrito" aria-label="Tu selección">
          <h4>Tu selección</h4>
          {!carrito.length ? <p className="cr-nota">Todavía no has comprado nada.</p> : (
            <ul>
              {carrito.map(({ x, o }) => (
                <li key={o.id}>
                  <Imagen className="cw-linea-ic" src={o.iconoUrl} alt="" siFalla={<span className="cw-linea-ic letra" aria-hidden>{o.nombre.charAt(0)}</span>} />
                  <span className="cw-linea-nombre" title={o.nombre}>{o.nombre}</span>
                  <button type="button" className="cw-linea-quitar" aria-label={`Quitar ${o.nombre} de la selección`} title="Quitar de la selección" onClick={() => poner(o, 0)}><Icono d={UI.papelera} size={15} /></button>
                  <Cantidad nombre={o.nombre} n={x.cantidad} masOff={precioPc(o) > saldo} onMenos={() => poner(o, x.cantidad - 1)} onMas={() => poner(o, x.cantidad + 1)} />
                  <span className="cw-precio"><Precio pc={precioPc(o) * x.cantidad} /></span>
                </li>
              ))}
            </ul>
          )}
          <dl className="cw-carrito-total">
            <div><dt>Total</dt><dd><Precio pc={gasto} /></dd></div>
            {conPeso && <div><dt>Peso comprado</dt><dd>{textoPeso(pesoEnKg(cat, b.equipo.map((x) => ({ id: x.compendioId, cantidad: x.cantidad }))))}</dd></div>}
            <div className={saldo < 0 ? 'mal' : ''}><dt>Te queda</dt><dd><Precio pc={saldo} /></dd></div>
          </dl>
          {!!carrito.length && <button type="button" className="cw-vaciar" onClick={() => cambiar({ equipo: [], equipoListo: false })}>Vaciar la selección</button>}
        </aside>
      </div>
    </div>
  );
}
