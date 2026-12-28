// Etapa «Equipo». Primero el equipo inicial de la clase y del trasfondo, una elección cada vez y con cartas: cada opción
// enseña sus objetos (arma, daño, CA, peso, valor), y los «cualquier arma marcial» se resuelven eligiendo el arma. En
// 2014 se puede renunciar al equipo por oro (se tira de verdad); en 2024 el oro viene en los paquetes. Después, el
// presupuesto de oro y la tienda. Todo son objetos del compendio, los mismos que usa el inventario.

import { useMemo, useState } from 'react';
import { elegidoDe, vistaPrevia } from '../../domain/creador';
import { azar, estiloDe, type Tirada } from '../../domain/dados';
import { usa } from '../../domain/herramientas';
import { cargaMaxDe, nuevoId, tramoCarga } from '../../domain/reglas';
import { useCofre } from '../../store/cofre';
import { claseDelEquipo, equipoDe, gastoEnPc, objetosDeCategoria, pesoEnKg, resolverEquipo, saldoEnPc, SIN_ELECCION, textoCategoria, type EleccionEquipo, type ItemEq } from '../../domain/equipoInicial';
import { Dinero, Precio } from '../Dinero';
import { Moneda } from '../piezas';
import { Numero } from '../camposEditor';
import { CartaObjeto, textoPeso, type PropsPaso } from './piezasCreador';
import { Tienda } from './Tienda';
import { Imagen } from '../Imagen';

/** Lo que trae una opción de equipo en una línea («Light Crossbow, 20 × Crossbow Bolt»): se ve sin desplegar nada. */
function resumenOpcion(items: ItemEq[], cat: PropsPaso['cat']): string {
  return items.map((it) => {
    const n = 'n' in it && it.n > 1 ? `${it.n} × ` : '';
    if (it.tipo === 'obj') return n + (cat.objetos.find((x) => x.id === it.id)?.nombre ?? it.nombre);
    if (it.tipo === 'txt') return n + it.texto;
    if (it.tipo === 'oro') return `${Math.round(it.pc) / 100} po`;
    return textoCategoria(it.categoria, it.n);
  }).join(', ');
}

/** Un paquete de equipo con su contenido plegable, como una carpeta: cada objeto con su icono y su cantidad. */
function ContenidoPaquete({ items, cat, abierto, onAlternar }: { items: ItemEq[]; cat: PropsPaso['cat']; abierto: boolean; onAlternar: () => void }) {
  const lineas = items.map((it) => {
    if (it.tipo === 'obj') { const o = cat.objetos.find((x) => x.id === it.id); return { icono: o?.iconoUrl, nombre: o?.nombre ?? it.nombre, n: it.n }; }
    if (it.tipo === 'txt') return { nombre: it.texto, n: it.n };
    if (it.tipo === 'oro') return { nombre: <Precio pc={it.pc} />, n: 1, oro: true };
    return { nombre: textoCategoria(it.categoria, it.n), n: 1, eleccion: true };
  });
  return (
    <div className={`cw-paquete ${abierto ? 'abierto' : ''}`}>
      <button type="button" className="cw-paquete-cab" aria-expanded={abierto} onClick={onAlternar}>
        <span className="cw-chevron" aria-hidden>▸</span> {abierto ? 'Ocultar contenido' : 'Ver contenido'} <small>({lineas.length} {lineas.length === 1 ? 'línea' : 'líneas'})</small>
      </button>
      {abierto && (
        <ul className="cw-paquete-lista">
          {lineas.map((l, i) => (
            <li key={i} className={l.oro ? 'oro' : l.eleccion ? 'eleccion' : ''}>
              <Imagen src={l.icono} alt="" siFalla={<span className="cw-carta-ic" aria-hidden>{l.oro ? '¤' : typeof l.nombre === 'string' ? l.nombre.charAt(0) : '·'}</span>} />
              <span>{l.nombre}</span>
              {l.n > 1 && <b>× {l.n}</b>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ItemOpcion({ it, cat, claveCat, sel, onElegir, activo }: { it: ItemEq; cat: PropsPaso['cat']; claveCat: string; sel: EleccionEquipo; onElegir: (ids: string[]) => void; activo: boolean }) {
  if (it.tipo === 'obj') { const o = cat.objetos.find((x) => x.id === it.id); return o ? <CartaObjeto o={o} n={it.n} /> : <span className="cw-texto-item">{it.nombre}</span>; }
  if (it.tipo === 'txt') return <span className="cw-texto-item">{it.n > 1 ? `${it.n} × ` : ''}{it.texto}</span>;
  if (it.tipo === 'oro') return <span className="cw-texto-item oro"><Precio pc={it.pc} /></span>;
  const elegidos = sel.categorias[claveCat] ?? [];
  const pool = objetosDeCategoria(cat, it.categoria);
  return (
    <div className="cw-categoria">
      <span className="cw-texto-item">{textoCategoria(it.categoria, it.n)} <em>({elegidos.length} / {it.n})</em></span>
      {activo && (
        <div className="cw-categoria-lista">
          {pool.map((o) => {
            const veces = elegidos.filter((x) => x === o.id).length;
            return (
              <CartaObjeto key={o.id} o={o} n={Math.max(1, veces)} on={veces > 0} onPulsar={() => {
                if (it.n === 1) onElegir([o.id]);
                else if (veces && elegidos.length === it.n) onElegir(elegidos.filter((x, i) => !(x === o.id && i === elegidos.lastIndexOf(o.id))));
                // Con todas puestas, la nueva sustituye a la primera
                else onElegir([...elegidos, o.id].slice(-it.n));
              }} />
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PasoEquipo({ b, cat, cambiar, ir, mostrarDados = true }: PropsPaso & { mostrarDados?: boolean }) {
  const el = elegidoDe(b, cat);
  const sel = b.inicial ?? SIN_ELECCION;
  const [tienda, setTienda] = useState(false);
  const [dados, setDados] = useState<number[] | null>(null);
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({});
  const { estado, lanzarDados } = useCofre();
  const res = resolverEquipo(cat, b.claseId, b.trasfondoId, sel);
  const gasto = gastoEnPc(cat, b.equipo);
  const saldo = saldoEnPc(res.oroPc, b.po, gasto);
  const peso = pesoEnKg(cat, [...res.objetos, ...b.equipo.map((x) => ({ id: x.compendioId, cantidad: x.cantidad }))]);
  // Lo que podrá cargar y, con la carga variante, si irá más lento
  const max = useMemo(() => cargaMaxDe(estado, vistaPrevia(estado, b, cat)), [estado, b, cat]);
  const conPeso = usa(estado, 'peso');
  const tramo = usa(estado, 'carga') ? tramoCarga(peso, max) : null;
  const alt = equipoDe(claseDelEquipo(cat, b.claseId))?.oroAlternativo;
  // El monje de 2014 tira 5d4, sin multiplicar
  const formula = alt && (alt.multiplicador > 1 ? `${alt.dados} × ${alt.multiplicador}` : alt.dados);
  const poner = (s: EleccionEquipo) => cambiar({ inicial: s, equipoListo: false });

  if (!el.clase || !el.trasfondo) {
    return (
      <div className="cw-vacio-grande">
        El equipo inicial depende de tu clase y de tu trasfondo.{' '}
        {!el.clase && <button type="button" className="enlace" onClick={() => ir('clase')}>Elige una clase</button>}
        {!el.clase && !el.trasfondo && ' y '}
        {!el.trasfondo && <button type="button" className="enlace" onClick={() => ir('origen')}>{el.clase ? 'Elige' : 'elige'} un trasfondo</button>}.
      </div>
    );
  }

  const tirarOro = () => {
    if (sel.oroAlternativo !== undefined) return;
    const [n, caras] = alt!.dados.split('d').map(Number);
    const d = Array.from({ length: n }, () => azar(caras));
    setDados(d);
    poner({ ...sel, modoOro: true, oroAlternativo: d.reduce((s, x) => s + x, 0) });
    // La misma tirada, en la bandeja de dados de la app (privada)
    const tr: Tirada = { id: nuevoId('t'), fecha: Date.now(), quien: 'dm', nombre: b.nombre.trim() || 'Nuevo personaje', estilo: estiloDe({ color: b.color }), dados: d.map((valor) => ({ tipo: `d${caras}` as const, valor })), modificador: 0, privada: true, motivo: `Oro inicial: ${formula} PO` };
    try { if (mostrarDados) lanzarDados(tr); } catch { /* la bandeja es un extra */ }
  };
  const modoOro = !!alt && !!sel.modoOro;
  const conOro = modoOro && sel.oroAlternativo !== undefined;

  const fuentes = [
    { origen: 'Clase', id: claseDelEquipo(cat, b.claseId) ?? b.claseId!, nombre: el.clase.nombre },
    { origen: 'Trasfondo', id: b.trasfondoId!, nombre: el.trasfondo.nombre },
  ];

  return (
    <div className="cw-equipo">
      <div className="cw-equipo-col">
        {alt && (
          <section className="cw-bloque-eq">
            <header><h3>¿Equipo o dinero?</h3></header>
            <div className="cw-oro-alt">
              <button type="button" aria-pressed={!conOro} className={!conOro ? 'on' : ''} onClick={() => { const { oroAlternativo: _, modoOro: __, ...resto } = sel; setDados(null); poner(resto as EleccionEquipo); }}>
                <b>Equipo de {el.clase.nombre} y de {el.trasfondo.nombre}</b><small>Eliges entre sus opciones, más abajo.</small>
              </button>
              <button type="button" aria-pressed={modoOro} className={modoOro ? 'on' : ''} onClick={() => { if (!modoOro) { setDados(null); poner({ ...sel, modoOro: true, oroAlternativo: undefined }); } }}>
                <b>Oro en lugar del equipo</b><small>{formula} <Moneda k="po" tam={16} />, para comprar en la tienda. No recibes el equipo de la clase ni del trasfondo.</small>
              </button>
            </div>
          {modoOro && (
              <div className="cw-oro-tirada">
                <p>Fórmula: <b>{formula} <Moneda k="po" tam={18} /></b></p>
                {!conOro ? <button type="button" className="cw-suerte" onClick={tirarOro}>Tirar {alt.dados}</button> : (
                  <p className="cw-oro-dados">{(dados ?? []).map((d, i) => <i key={i}>{d}</i>)}<em>= {alt.multiplicador > 1 && `${sel.oroAlternativo} × ${alt.multiplicador} = `}<strong><Dinero k="po" cantidad={sel.oroAlternativo! * alt.multiplicador} /></strong></em></p>
                )}
                {!conOro && <small>Solo se tira cuando pulsas el botón.</small>}
              </div>
            )}
          </section>
        )}

        {!modoOro && fuentes.map(({ origen, id, nombre }) => {
          const d = equipoDe(id);
          return (
            <section key={id} className="cw-bloque-eq">
              <header><h3>Equipo {origen === 'Clase' ? 'de la clase' : 'del trasfondo'}: {nombre}</h3></header>
              {!d ? <p className="cr-nota">{id === 'trasfondo:custom-background' ? 'Un trasfondo a medida lleva el equipo de cualquier otro: acuérdalo con el DM y cógelo en la tienda.' : `${nombre} no trae equipo inicial. Puedes comprar lo que necesites en la tienda.`}</p> : (
                <>
                  {d.fijo.length > 0 && (
                    <div className="cw-fijo">
                      <h5>Recibes siempre</h5>
                      <div className="cw-fijo-lista">
                        {d.fijo.map((it, idx) => <ItemOpcion key={idx} it={it} cat={cat} claveCat={`${id}:fijo:${idx}`} sel={sel} activo onElegir={(ids) => poner({ ...sel, categorias: { ...sel.categorias, [`${id}:fijo:${idx}`]: ids } })} />)}
                      </div>
                    </div>
                  )}
                  {d.grupos.map((g, i) => {
                    const clave = sel.opciones[`${id}:${i}`];
                    return (
                      <div key={i} className="cw-eleccion-eq">
                        <h5>Elección {i + 1} de {d.grupos.length}{clave ? '' : ' · por decidir'}</h5>
                        <div className="cw-opciones">
                          {g.opciones.map((op) => (
                            <div key={op.clave} className={`cw-opcion ${clave === op.clave ? 'on' : ''}`}>
                              <button type="button" className="cw-opcion-cab" aria-pressed={clave === op.clave} onClick={() => poner({ ...sel, opciones: { ...sel.opciones, [`${id}:${i}`]: op.clave } })}>
                                <span className="cw-letra">{op.clave}</span>
                                <span className="cw-opcion-txt">{clave === op.clave ? 'Elegida' : 'Elegir esta'}<small>{resumenOpcion(op.items, cat)}</small></span>
                              </button>
                              <ContenidoPaquete items={op.items} cat={cat} abierto={abiertos[`${id}:${i}:${op.clave}`] ?? false} onAlternar={() => setAbiertos((a) => ({ ...a, [`${id}:${i}:${op.clave}`]: !a[`${id}:${i}:${op.clave}`] }))} />
                              <div className={`cw-opcion-items ${clave === op.clave ? '' : 'oculto'}`}>
                                {op.items.map((it, idx) => {
                                  const k = `${id}:${i}:${op.clave}:${idx}`;
                                  return <ItemOpcion key={idx} it={it} cat={cat} claveCat={k} sel={sel} activo={clave === op.clave} onElegir={(ids) => poner({ ...sel, categorias: { ...sel.categorias, [k]: ids } })} />;
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </>
              )}
            </section>
          );
        })}
      </div>

      <aside className="cw-presupuesto" aria-label="Presupuesto">
        <h3>Tu bolsa</h3>
        <dl>
          <div><dt>Oro del equipo</dt><dd><Precio pc={res.oroPc} /></dd></div>
          <div className="extra"><dt>Oro extra</dt><dd><Numero valor={b.po} min={0} paso={0.01} vacio="0" onCambio={(po) => cambiar({ po, equipoListo: false })} /><Moneda k="po" tam={20} /></dd></div>
          <div><dt>Gastado en la tienda</dt><dd><Precio pc={gasto} /></dd></div>
          <div className={`total ${saldo < 0 ? 'mal' : ''}`}><dt>Te queda</dt><dd><Precio pc={saldo} /></dd></div>
        </dl>
        <button type="button" className="btn pri" onClick={() => setTienda(true)}>Abrir la tienda</button>
        <div className="cw-lo-que-lleva">
          <h5>{conPeso ? <>Llevas {textoPeso(peso)} de {textoPeso(max)}</> : 'Lo que llevas'}</h5>
          {conPeso && peso > max ? <p className="cw-aviso">Es más de lo que puede cargar: lo que no quepa se quedará en el alijo de la party.</p>
            : tramo && tramo.id !== 'normal' && <p className="cw-aviso">{tramo.texto}. Puedes dejar cosas en el alijo cuando esté creado.</p>}
          <ul>
            {res.objetos.map((x) => { const o = cat.objetos.find((y) => y.id === x.id); return o && <li key={x.id}>{x.cantidad > 1 ? `${x.cantidad} × ` : ''}{o.nombre}</li>; })}
            {b.equipo.map((x) => { const o = cat.objetos.find((y) => y.id === x.compendioId); return o && <li key={x.compendioId} className="comprado">{x.cantidad > 1 ? `${x.cantidad} × ` : ''}{o.nombre}</li>; })}
            {res.textos.map((t) => <li key={t} className="texto">{t}</li>)}
            {!res.objetos.length && !b.equipo.length && !res.textos.length && <li className="vacio">Todavía nada</li>}
          </ul>
        </div>
        {res.falta.length > 0 && <p className="cw-aviso">Falta: {res.falta[0]}{res.falta.length > 1 ? ` (y ${res.falta.length - 1} más)` : ''}</p>}
        <button type="button" className="btn sec" disabled={res.falta.length > 0 || saldo < 0 || !!b.equipoListo} onClick={() => cambiar({ equipoListo: true })}>
          {b.equipoListo ? 'Equipo confirmado ✓' : b.equipo.length || res.objetos.length ? 'Confirmar el equipo' : 'Empezar sin objetos'}
        </button>
      </aside>

      {tienda && <Tienda b={b} cat={cat} cambiar={cambiar} oroEquipoPc={res.oroPc} onCerrar={() => setTienda(false)} />}
    </div>
  );
}
