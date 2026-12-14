// «Tiendas» (C-7): en el cofre. El Máster monta las tiendas (vendedor del registro de la party, artículos de la
// biblioteca o del compendio con su precio y existencias) y las abre o cierra; la party ve las abiertas, junta en su
// cesta lo que compra y lo que vende y propone un trato; el Máster acepta, rechaza o contraoferta. Dominio en
// domain/tiendas.ts y accionesTiendas.ts.
import { useState } from 'react';
import { estiloDe, tirar, type Tirada } from '../domain/dados';
import { hoja } from '../domain/hoja';
import { valorPc } from '../domain/monedas';
import { atrapado } from '../domain/reglas';
import { esperaA, NOMBRE_REPUTACION, pcDePo, pctTienda, precioConPct, precioJusto, precioVentaPc, reputacionEn, textoPc, tiendasDeLista, vendedorDe, VENTA_PCT, type Tienda, type Trato } from '../domain/tiendas';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';
import { CrearTienda } from './tiendas/CrearTienda';
import { Escaparate } from './tiendas/Escaparate';
import { TarjetaTrato } from './TratoEnDirecto';
import '../styles/tiendas.css';

const aPo = (pc: number) => Math.round(pc) / 100;

export function Tiendas() {
  const { estado, rol } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const tiendas = tiendasDeLista(estado.tiendas ?? []);
  const [ver, setVer] = useState<string | null>(null);
  const [editar, setEditar] = useState<string | 'nueva' | null>(null);
  /** El trueque (por ahora, la cesta y el regateo de siempre) se abre desde la pestaña del escaparate. */
  const [trueque, setTrueque] = useState(false);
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
          <h2>{esDm ? 'Ofertas que esperan tu respuesta' : 'Respuestas de los vendedores'}</h2>
          {pendientes.map((t) => <TarjetaTrato key={t.id} t={t} />)}
        </section>
      )}

      {tiendas.length === 0 ? (
        <div className="bib-vacia"><h2>{esDm ? 'Aún no hay tiendas' : 'No hay ninguna tienda abierta'}</h2><p>{esDm ? 'Crea una tienda, ponle vendedor y artículos, y ábrela cuando la party llegue.' : 'Cuando el Máster abra una, aparecerá aquí.'}</p></div>
      ) : (
        <ul className="cr-rejilla" aria-label="Tiendas">
          {tiendas.map((t) => {
            const v = vendedorDe(estado, t);
            return (
              <li key={t.id}>
                <button type="button" className="cr-carta ti-carta" onClick={() => setVer(t.id)}>
                  <span className="cr-arte">{v?.imagenUrl ? <img src={v.imagenUrl} alt="" /> : <Icono d={UI.cofre} />}</span>
                  <span className="cr-nombre">{t.nombre}</span>
                  <span className="cr-sub">{v ? v.nombre : 'Sin vendedor'}{t.ciudad ? ` · ${t.ciudad}` : ''} · {t.articulos.length} artículos</span>
                  {esDm && <span className={`ti-sello ${t.abierta ? 'on' : ''}`}>{t.abierta ? 'Abierta' : 'Cerrada'}</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {abierta && !editar && !trueque && <Escaparate t={abierta} onEditar={() => setEditar(abierta.id)} onCerrar={() => setVer(null)} onTrueque={() => setTrueque(true)} />}
      {abierta && !editar && trueque && <VentanaTienda t={abierta} onEditar={() => setEditar(abierta.id)} onCerrar={() => setTrueque(false)} />}
      {editar && <CrearTienda t={editar === 'nueva' ? undefined : tiendas.find((x) => x.id === editar)} onCerrar={() => setEditar(null)} />}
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
  /** Que el vendedor ponga el precio: por defecto, si vendes algo (null = lo de por defecto). */
  const [dejar, setDejar] = useState<boolean | null>(null);
  const [persuasion, setPersuasion] = useState<number>();
  const lineasCompra = Object.entries(compra).filter(([, n]) => n > 0).map(([articuloId, cantidad]) => ({ articuloId, cantidad }));
  const lineasVende = Object.entries(vende).filter(([, n]) => n > 0).map(([objetoId, cantidad]) => ({ objetoId, cantidad }));
  const pct = pctTienda(estado, t);
  const justo = precioJusto(t, estado.objetos, lineasCompra, lineasVende, pct);
  const soloVende = !lineasCompra.length && lineasVende.length > 0;
  const sinPrecio = dejar ?? lineasVende.length > 0;
  // Al vender, el jugador escribe lo que quiere que le den (positivo) y se guarda como lo que paga la tienda
  const escrito = pcDePo(Number(oferta.replace(',', '.')));
  const ofertaPc = sinPrecio || oferta.trim() === '' ? justo : soloVende ? -Math.abs(escrito) : escrito;
  const mios = estado.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pjId && !atrapado(o) && !(o.contenedor && estado.objetos.some((y) => y.dentroDe === o.id)));
  const tratos = (estado.tratos ?? []).filter((x) => !x.puerta && x.tiendaId === t.id && (esDm || x.personajeId === pjId)).sort((a, b) => b.actualizada - a.actualizada);
  const vendedor = vendedorDe(estado, t);
  const dinero = pagaCon === 'tesoro' ? estado.party.tesoro : pj?.monedas;
  const quien = vendedor?.nombre.split(' ')[0] ?? 'el vendedor';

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
    const motivo = hacerTiendas({ tipo: 'proponer-trato', tratoId: crypto.randomUUID(), tiendaId: t.id, personajeId: pj.id, pagaCon, compra: lineasCompra, vende: lineasVende, ofertaPc, ...(sinPrecio ? { sinPrecio: true } : {}), ...(persuasion != null ? { persuasion } : {}) });
    if (!motivo) { avisar(`Trato propuesto a ${quien}`); setCompra({}); setVende({}); setOferta(''); setDejar(null); setPersuasion(undefined); }
  };

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="ti-t" className="panel dialogo ti-ventana">
        <Esquinas />
        <button type="button" className="ibtn vo-cerrar" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        <header className="ti-cab">
          <span className="ti-cara">{vendedor?.imagenUrl ? <img src={vendedor.imagenUrl} alt="" /> : <Icono d={UI.cofre} />}</span>
          <div className="ti-cab-txt">
            <h2 id="ti-t">{t.nombre}</h2>
            <span className="ti-vendedor">{vendedor ? vendedor.nombre : 'Sin vendedor: el Máster tiene que ponerle uno'}</span>
            <span className="cr-ficha-sub">Compra a {t.ventaPct ?? VENTA_PCT} % de su valor lo que le vendáis, o lo que diga al regatear</span>
            {t.ciudad && <span className="cr-ficha-sub">Reputación en {t.ciudad}: {NOMBRE_REPUTACION[reputacionEn(estado, t.ciudad)]}{pct ? ` (${pct > 0 ? '+' : ''}${pct} % en lo que compráis)` : ''}</span>}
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
                <span className="ti-precio">{textoPc(precioConPct(a.precioPo, pct))}</span>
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
                  <option value="tesoro">La bolsa común</option>
                </select>
              </label>
              {dinero && <p className="ti-dinero">Hay {textoPc(valorPc(dinero))}</p>}
              <label className="ti-linea ti-dejar">
                <span><input type="checkbox" checked={sinPrecio} onChange={(e) => setDejar(e.target.checked)} /> Que {quien} ponga el precio</span>
              </label>
              {!sinPrecio && (
                <label className="ti-linea">{soloVende ? 'Pides (po)' : 'Tu oferta (po)'}
                  <input type="number" step="0.1" min={soloVende ? 0 : undefined} value={oferta} placeholder={String(aPo(soloVende ? -justo : justo))} onChange={(e) => setOferta(e.target.value)} />
                </label>
              )}
              <div className="ti-botones">
                <button type="button" className="btn sec" onClick={() => void tirarPersuasion()}>{persuasion != null ? `Persuasión: ${persuasion}` : 'Tirar Persuasión'}</button>
                <button type="button" className="btn pri" disabled={!lineasCompra.length && !lineasVende.length} onClick={proponer}>{sinPrecio ? `Preguntar a ${quien}` : 'Proponer trato'}</button>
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
