// «Tiendas» (C-7): en el cofre. El Máster monta las tiendas (vendedor del registro de la party, artículos de la
// biblioteca o del compendio con su precio y existencias) y las abre o cierra; la party ve las abiertas, junta en su
// cesta lo que compra y lo que vende y propone un trato; el Máster acepta, rechaza o contraoferta. Dominio en
// domain/tiendas.ts y accionesTiendas.ts.
import { useEffect, useMemo, useState } from 'react';
import { cargarCompendio } from '../data/compendio';
import { datosFicha } from '../domain/biblioteca';
import type { EntradaCompendio, EntradaObjeto } from '../domain/compendio';
import { estiloDe, tirar, type Tirada } from '../domain/dados';
import { hoja } from '../domain/hoja';
import { valorPc } from '../domain/monedas';
import { esperaA, pcDePo, precioJusto, precioVentaPc, textoPc, VENTA_PCT, type Articulo, type Tienda, type Trato } from '../domain/tiendas';
import type { DatosFicha } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';
import '../styles/tiendas.css';

const ESTADO: Record<Trato['estado'], string> = { propuesto: 'Esperando al Máster', contraoferta: 'Contraoferta del Máster', cerrado: 'Cerrado', rechazado: 'Rechazado', cancelado: 'Cancelado' };
const aPo = (pc: number) => Math.round(pc) / 100;

export function Tiendas() {
  const { estado, rol } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const tiendas = estado.tiendas ?? [];
  const [ver, setVer] = useState<string | null>(null);
  const [editar, setEditar] = useState<string | 'nueva' | null>(null);
  const abierta = tiendas.find((t) => t.id === ver);
  const pendientes = (estado.tratos ?? []).filter((t) => esperaA(t) === (esDm ? 'dm' : 'jugador'));

  return (
    <main className="bestiario tiendas">
      <header className="panel bib-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={UI.cofre} />
          <div>
            <h1>Tiendas</h1>
            <span>{esDm ? 'Monta las tiendas y ábrelas cuando la party llegue' : 'Las tiendas que el Máster ha abierto'}</span>
          </div>
        </div>
        {esDm && <div className="bib-filtros"><button type="button" className="btn pri cr-nueva" onClick={() => setEditar('nueva')}><Icono d={UI.mas} />Nueva tienda</button></div>}
      </header>

      {pendientes.length > 0 && (
        <section className="panel ti-pendientes" aria-label="Tratos que esperan tu respuesta">
          <h2>{esDm ? 'Ofertas que esperan tu respuesta' : 'Contraofertas del Máster'}</h2>
          {pendientes.map((t) => <TarjetaTrato key={t.id} t={t} />)}
        </section>
      )}

      {tiendas.length === 0 ? (
        <div className="bib-vacia"><h2>{esDm ? 'Aún no hay tiendas' : 'No hay ninguna tienda abierta'}</h2><p>{esDm ? 'Crea una tienda, ponle vendedor y artículos, y ábrela cuando la party llegue.' : 'Cuando el Máster abra una, aparecerá aquí.'}</p></div>
      ) : (
        <ul className="cr-rejilla" aria-label="Tiendas">
          {tiendas.map((t) => {
            const v = (estado.conocidos ?? []).find((c) => c.id === t.vendedorId);
            return (
              <li key={t.id}>
                <button type="button" className="cr-carta ti-carta" onClick={() => setVer(t.id)}>
                  <span className="cr-arte">{v?.imagenUrl ? <img src={v.imagenUrl} alt="" /> : <Icono d={UI.cofre} />}</span>
                  <span className="cr-nombre">{t.nombre}</span>
                  <span className="cr-sub">{v ? v.nombre : 'Sin vendedor'} · {t.articulos.length} artículos</span>
                  {esDm && <span className={`ti-sello ${t.abierta ? 'on' : ''}`}>{t.abierta ? 'Abierta' : 'Cerrada'}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {abierta && !editar && <VentanaTienda t={abierta} onEditar={() => setEditar(abierta.id)} onCerrar={() => setVer(null)} />}
      {editar && <EditorTienda t={editar === 'nueva' ? undefined : tiendas.find((x) => x.id === editar)} onCerrar={() => setEditar(null)} />}
    </main>
  );
}

/** La tienda: sus artículos, la cesta de quien juega y los tratos suyos con ella. */
function VentanaTienda({ t, onEditar, onCerrar }: { t: Tienda; onEditar: () => void; onCerrar: () => void }) {
  const { estado, rol, hacerTiendas, tirarYAnotar } = useCofre();
  const avisar = useAvisar();
  useEscape(onCerrar);
  const esDm = rol?.tipo === 'dm';
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const pj = estado.personajes.find((p) => p.id === pjId);
  const [compra, setCompra] = useState<Record<string, number>>({});
  const [vende, setVende] = useState<Record<string, number>>({});
  const [pagaCon, setPagaCon] = useState<Trato['pagaCon']>('personaje');
  const [oferta, setOferta] = useState<string>('');
  const [persuasion, setPersuasion] = useState<number>();
  const lineasCompra = Object.entries(compra).filter(([, n]) => n > 0).map(([articuloId, cantidad]) => ({ articuloId, cantidad }));
  const lineasVende = Object.entries(vende).filter(([, n]) => n > 0).map(([objetoId, cantidad]) => ({ objetoId, cantidad }));
  const justo = precioJusto(t, estado.objetos, lineasCompra, lineasVende);
  const ofertaPc = oferta.trim() === '' ? justo : pcDePo(Number(oferta.replace(',', '.')));
  const mios = estado.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pjId && !(o.contenedor && estado.objetos.some((y) => y.dentroDe === o.id)));
  const tratos = (estado.tratos ?? []).filter((x) => x.tiendaId === t.id && (esDm || x.personajeId === pjId)).sort((a, b) => b.actualizada - a.actualizada);
  const vendedor = (estado.conocidos ?? []).find((c) => c.id === t.vendedorId);
  const dinero = pagaCon === 'tesoro' ? estado.party.tesoro : pj?.monedas;

  const tirarPersuasion = async () => {
    if (!pj) return;
    const h = hoja(estado, pj);
    const tr: Tirada = { id: crypto.randomUUID(), fecha: Date.now(), quien: pj.id, nombre: pj.nombre.split(' ')[0], estilo: estiloDe(pj), dados: tirar({ d20: 1 }), modificador: h.habilidades.persuasion.total, motivo: `Persuasión · regatear en ${t.nombre}` };
    await tirarYAnotar(tr);
    setPersuasion(tr.dados.reduce((s, d) => s + d.valor, 0) + tr.modificador);
  };
  const proponer = () => {
    if (!pj) return;
    if (!Number.isFinite(ofertaPc)) { avisar('Ese precio no vale', true); return; }
    const motivo = hacerTiendas({ tipo: 'proponer-trato', tratoId: crypto.randomUUID(), tiendaId: t.id, personajeId: pj.id, pagaCon, compra: lineasCompra, vende: lineasVende, ofertaPc, ...(persuasion != null ? { persuasion } : {}) });
    if (!motivo) { avisar('Trato propuesto: el Máster lo verá en Tiendas'); setCompra({}); setVende({}); setOferta(''); setPersuasion(undefined); }
  };

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="ti-t" className="panel dialogo ti-ventana">
        <Esquinas />
        <button type="button" className="ibtn vo-cerrar" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        <header className="ti-cab">
          <div>
            <h2 id="ti-t">{t.nombre}</h2>
            <span className="cr-ficha-sub">{vendedor ? vendedor.nombre : 'Sin vendedor'} · compra a {t.ventaPct ?? VENTA_PCT} % de su valor lo que le vendáis</span>
          </div>
          {esDm && (
            <div className="ti-acc">
              <button type="button" className="btn sec" onClick={() => hacerTiendas({ tipo: 'guardar-tienda', tiendaId: t.id, datos: { ...t, abierta: !t.abierta } })}>{t.abierta ? 'Cerrar la tienda' : 'Abrir la tienda'}</button>
              <button type="button" className="btn sec" onClick={onEditar}><Icono d={UI.lapiz} size={16} /> Editar</button>
            </div>
          )}
        </header>
        <div className="ti-cuerpo">
          <section className="ti-articulos" aria-label="Artículos">
            {t.articulos.length === 0 && <p className="rpnj-vacio">No tiene nada a la venta.</p>}
            {t.articulos.map((a) => (
              <div key={a.id} className="ti-art">
                <span className="ti-art-nombre">{a.datos.nombre}{a.quedan != null && <small> · {a.quedan ? `quedan ${a.quedan}` : 'agotado'}</small>}</span>
                <span className="ti-precio">{textoPc(pcDePo(a.precioPo))}</span>
                {pj && (
                  <span className="ti-cant">
                    <button type="button" className="ibtn" aria-label={`Quitar ${a.datos.nombre} de la cesta`} disabled={!compra[a.id]} onClick={() => setCompra((c) => ({ ...c, [a.id]: Math.max(0, (c[a.id] ?? 0) - 1) }))}><Icono d={UI.menos} size={14} /></button>
                    <b>{compra[a.id] ?? 0}</b>
                    <button type="button" className="ibtn" aria-label={`Añadir ${a.datos.nombre} a la cesta`} disabled={a.quedan != null && (compra[a.id] ?? 0) >= a.quedan} onClick={() => setCompra((c) => ({ ...c, [a.id]: (c[a.id] ?? 0) + 1 }))}><Icono d={UI.mas} size={14} /></button>
                  </span>
                )}
              </div>
            ))}
          </section>

          {pj && (
            <section className="ti-cesta" aria-label="Tu cesta">
              <h3 className="est-sec">Tu cesta</h3>
              <label className="ti-vender">Vender
                <select value="" onChange={(e) => e.target.value && setVende((v) => ({ ...v, [e.target.value]: 1 }))}>
                  <option value="">Elige algo de tu inventario…</option>
                  {mios.filter((o) => !vende[o.id]).map((o) => <option key={o.id} value={o.id}>{o.nombre}{o.cantidad > 1 ? ` (×${o.cantidad})` : ''} · te dan {textoPc(precioVentaPc(t, o))}</option>)}
                </select>
              </label>
              {lineasVende.map((l) => {
                const o = estado.objetos.find((y) => y.id === l.objetoId);
                if (!o) return null;
                return (
                  <div key={l.objetoId} className="ti-art">
                    <span className="ti-art-nombre">Vendes {o.nombre}</span>
                    {o.cantidad > 1 && <input type="number" min={1} max={o.cantidad} value={l.cantidad} aria-label={`Cuántos ${o.nombre}`} onChange={(e) => setVende((v) => ({ ...v, [o.id]: Math.max(1, Math.min(o.cantidad, Number(e.target.value) || 1)) }))} />}
                    <span className="ti-precio">-{textoPc(precioVentaPc(t, o) * l.cantidad)}</span>
                    <button type="button" className="ibtn" aria-label={`No vender ${o.nombre}`} onClick={() => setVende((v) => { const { [o.id]: _f, ...r } = v; return r; })}><Icono d={UI.cruz} size={14} /></button>
                  </div>
                );
              })}
              <div className="ti-total"><span>{justo < 0 ? 'Te pagan' : 'Precio justo'}</span><b>{textoPc(Math.abs(justo))}</b></div>
              <label className="ti-linea">Pagas con
                <select value={pagaCon} onChange={(e) => setPagaCon(e.target.value as Trato['pagaCon'])}>
                  <option value="personaje">Las monedas de {pj.nombre.split(' ')[0]}</option>
                  <option value="tesoro">El tesoro común</option>
                </select>
              </label>
              {dinero && <p className="ti-dinero">Hay {textoPc(valorPc(dinero))}</p>}
              <label className="ti-linea">Tu oferta (po)
                <input type="number" step="0.1" value={oferta} placeholder={String(aPo(justo))} onChange={(e) => setOferta(e.target.value)} />
              </label>
              <div className="ti-botones">
                <button type="button" className="btn sec" onClick={() => void tirarPersuasion()}>{persuasion != null ? `Persuasión: ${persuasion}` : 'Tirar Persuasión'}</button>
                <button type="button" className="btn pri" disabled={!lineasCompra.length && !lineasVende.length} onClick={proponer}>Proponer trato</button>
              </div>
            </section>
          )}

          {tratos.length > 0 && (
            <section className="ti-tratos" aria-label="Tratos">
              <h3 className="est-sec">Tratos</h3>
              {tratos.map((x) => <TarjetaTrato key={x.id} t={x} />)}
            </section>
          )}
        </div>
      </section>
    </Capa>
  );
}

/** Un trato, con los botones de quien tiene que responder. */
function TarjetaTrato({ t }: { t: Trato }) {
  const { estado, rol, hacerTiendas } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const [precio, setPrecio] = useState('');
  const tienda = (estado.tiendas ?? []).find((x) => x.id === t.tiendaId);
  const pj = estado.personajes.find((p) => p.id === t.personajeId);
  const espera = esperaA(t);
  const mio = espera === (esDm ? 'dm' : 'jugador');
  const nombre = (id: string) => tienda?.articulos.find((a) => a.id === id)?.datos.nombre ?? '¿?';
  const compra = t.compra.map((c) => `${c.cantidad > 1 ? `${c.cantidad} × ` : ''}${nombre(c.articuloId)}`).join(', ');
  const vende = t.vende.map((v) => { const o = estado.objetos.find((y) => y.id === v.objetoId); return `${v.cantidad > 1 ? `${v.cantidad} × ` : ''}${o?.nombre ?? 'un objeto que ya no está'}`; }).join(', ');
  const responder = (respuesta: 'aceptar' | 'rechazar' | 'contraofertar' | 'cancelar', precioPc?: number) => hacerTiendas({ tipo: 'responder-trato', tratoId: t.id, respuesta, ...(precioPc != null ? { precioPc } : {}) });
  const ofrecerOtro = () => hacerTiendas({ tipo: 'proponer-trato', tratoId: t.id, tiendaId: t.tiendaId, personajeId: t.personajeId, pagaCon: t.pagaCon, compra: t.compra, vende: t.vende, ofertaPc: pcDePo(Number(precio.replace(',', '.'))) });
  return (
    <article className={`ti-trato estado-${t.estado}`}>
      <p className="ti-trato-cab"><b>{pj?.nombre.split(' ')[0] ?? 'Alguien'}</b> en {tienda?.nombre ?? 'una tienda que ya no está'} · <span>{ESTADO[t.estado]}</span></p>
      <p className="ti-trato-que">{[compra && `Compra ${compra}`, vende && `vende ${vende}`].filter(Boolean).join(' y ')}</p>
      <p className="ti-trato-que">Precio justo {textoPc(t.justoPc)} · ofrece {textoPc(t.ofertaPc)}{t.persuasion != null ? ` (Persuasión ${t.persuasion})` : ''}{t.contraofertaPc != null && t.estado !== 'propuesto' ? ` · el Máster pide ${textoPc(t.contraofertaPc)}` : ''}{t.precioPc != null ? ` · cerrado por ${textoPc(t.precioPc)}` : ''} · {t.pagaCon === 'tesoro' ? 'paga el tesoro común' : 'paga el personaje'}</p>
      {mio && (
        <div className="ti-botones">
          <input type="number" step="0.1" value={precio} placeholder="po" aria-label={esDm ? 'Contraoferta en po' : 'Otra oferta en po'} onChange={(e) => setPrecio(e.target.value)} />
          {esDm
            ? <button type="button" className="btn sec" disabled={!precio.trim()} onClick={() => responder('contraofertar', pcDePo(Number(precio.replace(',', '.'))))}>Contraofertar</button>
            : <button type="button" className="btn sec" disabled={!precio.trim()} onClick={ofrecerOtro}>Ofrecer otro precio</button>}
          <button type="button" className="btn sec" onClick={() => responder('rechazar')}>Rechazar</button>
          <button type="button" className="btn pri" onClick={() => responder('aceptar')}>Aceptar {textoPc(esDm ? t.ofertaPc : t.contraofertaPc ?? t.ofertaPc)}</button>
        </div>
      )}
      {!esDm && t.estado === 'propuesto' && <div className="ti-botones"><button type="button" className="btn sec" onClick={() => responder('cancelar')}>Retirar la oferta</button></div>}
      {(t.estado === 'cerrado' || t.estado === 'rechazado' || t.estado === 'cancelado') && (esDm || t.personajeId === (rol?.tipo === 'jugador' ? rol.personajeId : '')) && (
        <div className="ti-botones"><button type="button" className="ibtn" aria-label="Quitar de la lista" onClick={() => hacerTiendas({ tipo: 'borrar-trato', tratoId: t.id })}><Icono d={UI.papelera} size={14} /></button></div>
      )}
    </article>
  );
}

/** El Máster monta la tienda: nombre, vendedor, porcentaje de compra y artículos de la biblioteca o del compendio. */
function EditorTienda({ t, onCerrar }: { t?: Tienda; onCerrar: () => void }) {
  const { estado, hacerTiendas } = useCofre();
  const avisar = useAvisar();
  useEscape(onCerrar);
  const [nombre, setNombre] = useState(t?.nombre ?? '');
  const [vendedorId, setVendedorId] = useState(t?.vendedorId ?? '');
  const [ventaPct, setVentaPct] = useState(t?.ventaPct ?? VENTA_PCT);
  const [articulos, setArticulos] = useState<Articulo[]>(t?.articulos ?? []);
  const [compendio, setCompendio] = useState<EntradaObjeto[]>();
  const [buscar, setBuscar] = useState('');
  useEffect(() => {
    let vivo = true;
    cargarCompendio().then((l: EntradaCompendio[]) => { if (vivo) setCompendio(l.filter((x): x is EntradaObjeto => x.categoria === 'objeto')); }).catch(() => { if (vivo) setCompendio([]); });
    return () => { vivo = false; };
  }, []);
  const q = buscar.trim().toLocaleLowerCase('es');
  const encontrados = useMemo(() => (q.length < 2 ? [] : [
    ...(estado.biblioteca ?? []).filter((f) => f.nombre.toLocaleLowerCase('es').includes(q)).map((f) => ({ clave: `b:${f.id}`, nombre: f.nombre, de: 'Biblioteca', datos: datosFicha(f) as DatosFicha })),
    ...(compendio ?? []).filter((x) => x.nombre.toLocaleLowerCase('es').includes(q)).slice(0, 30).map((x) => ({ clave: `c:${x.id}`, nombre: x.nombre, de: `Compendio ${x.version}`, datos: datosFicha(x.objeto) as DatosFicha })),
  ].slice(0, 40)), [q, estado.biblioteca, compendio]);
  const anadir = (datos: DatosFicha) => setArticulos((l) => [...l, { id: crypto.randomUUID(), datos, precioPo: datos.valorPo ?? 0 }]);
  const cambiar = (id: string, c: Partial<Articulo>) => setArticulos((l) => l.map((a) => (a.id === id ? { ...a, ...c } : a)));
  const guardar = () => {
    const datos = { nombre, articulos, ventaPct, ...(vendedorId ? { vendedorId } : {}), ...(t?.abierta ? { abierta: true } : {}), ...(t?.notas ? { notas: t.notas } : {}) };
    if (!hacerTiendas({ tipo: 'guardar-tienda', tiendaId: t?.id ?? crypto.randomUUID(), datos })) { avisar(`${nombre.trim()}: guardada`); onCerrar(); }
  };
  const borrar = () => {
    if (!t || !confirm(`¿Quitar la tienda ${t.nombre}? Sus tratos abiertos se cancelan.`)) return;
    if (!hacerTiendas({ tipo: 'borrar-tienda', tiendaId: t.id })) onCerrar();
  };
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="tie-t" className="panel editor editor-criatura ti-editor">
        <Esquinas />
        <header className="ed-cab">
          <h2 id="tie-t">{t ? `Editar ${t.nombre}` : 'Nueva tienda'}</h2>
          <span className="ed-paso">Se abre a la party desde la propia tienda</span>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>
        <div className="ed-cuerpo">
          <div className="ed-form">
            <label className="campo" style={{ gridColumn: 'span 4' }}><span className="k">Nombre</span><input value={nombre} maxLength={80} placeholder="La Jarra Mellada" onChange={(e) => setNombre(e.target.value)} /></label>
            <label className="campo" style={{ gridColumn: 'span 2' }}><span className="k">Vendedor</span>
              <select value={vendedorId} onChange={(e) => setVendedorId(e.target.value)}>
                <option value="">Sin vendedor</option>
                {(estado.conocidos ?? []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </label>
            <label className="campo" style={{ gridColumn: 'span 2' }}><span className="k">Compra a (% del valor)</span><input type="number" min={0} max={200} value={ventaPct} onChange={(e) => setVentaPct(Number(e.target.value) || 0)} /></label>
            <div className="campo ti-campo-art" style={{ gridColumn: 'span 8' }}>
              <span className="k">Artículos</span>
              {articulos.map((a) => (
                <div key={a.id} className="ti-art ti-art-ed">
                  <span className="ti-art-nombre">{a.datos.nombre}</span>
                  <label>Precio (po) <input type="number" min={0} step="0.1" value={a.precioPo} onChange={(e) => cambiar(a.id, { precioPo: Number(e.target.value) || 0 })} /></label>
                  <label>Quedan <input type="number" min={0} placeholder="sin límite" value={a.quedan ?? ''} onChange={(e) => cambiar(a.id, { quedan: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value) || 0) })} /></label>
                  <button type="button" className="ibtn" aria-label={`Quitar ${a.datos.nombre}`} onClick={() => setArticulos((l) => l.filter((x) => x.id !== a.id))}><Icono d={UI.papelera} size={14} /></button>
                </div>
              ))}
              <input type="search" value={buscar} placeholder="Busca en la biblioteca o el compendio para añadir…" aria-label="Buscar objeto para añadir" onChange={(e) => setBuscar(e.target.value)} />
              {encontrados.length > 0 && (
                <ul className="ti-encontrados">
                  {encontrados.map((x) => <li key={x.clave}><button type="button" className="pbtn" onClick={() => { anadir(x.datos); setBuscar(''); }}><Icono d={UI.mas} />{x.nombre} <small>· {x.de} · {x.datos.valorPo ?? 0} po</small></button></li>)}
                </ul>
              )}
            </div>
          </div>
        </div>
        <footer className="ed-pie">
          {t && <button type="button" className="btn sec" onClick={borrar}><Icono d={UI.papelera} size={16} /> Quitar la tienda</button>}
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!nombre.trim()} onClick={guardar}>Guardar</button>
        </footer>
      </section>
    </Capa>
  );
}
