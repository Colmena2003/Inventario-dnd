// Negociar (C-7, tercera vuelta): el intercambio a dos lados, como la ventana de trueque de un RPG. A la izquierda lo
// que da el personaje (objetos de su inventario y monedas); a la derecha lo que da el comerciante (artículos, objetos
// que el Máster añade de la biblioteca o crea, y monedas) y sus condiciones; en medio, la balanza con lo justo y las
// vueltas de la negociación. El Máster acepta, rechaza o contraoferta cambiando cualquier cosa de los dos lados; el
// jugador acepta la contraoferta, la rechaza o responde con otra. Al aceptar el último se hace todo de una vez.
import { useMemo, useRef, useState } from 'react';
import { datosFicha } from '../../domain/biblioteca';
import { NOMBRE_HAB } from '../../domain/catalogo';
import { estiloDe, tirar, type Tirada } from '../../domain/dados';
import { hoja } from '../../domain/hoja';
import {
  esperaA, NOMBRE_ESTADO_TRATO, NOMBRE_TIPO_TRATO, pcDePo, precioEnMesa, precioJusto, tipoTrato,
  type EstadoTrato, type LineaExtra, type Tienda, type Trato,
} from '../../domain/tiendas';
import type { Habilidad, Objeto, Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { useEditor } from '../editorCtx';
import { UI } from '../iconos';
import { Icono, ImagenObjeto } from '../piezas';
import { Cantidad, Cifra, primero } from './comun';

type Filtro = 'pendientes' | EstadoTrato | 'todas';
const FILTROS: { id: Filtro; nombre: string }[] = [
  { id: 'pendientes', nombre: 'Pendientes' }, { id: 'cerrado', nombre: 'Aceptadas' }, { id: 'rechazado', nombre: 'Rechazadas' }, { id: 'cancelado', nombre: 'Canceladas' }, { id: 'todas', nombre: 'Todas' },
];
const enCurso = (x: Trato) => x.estado === 'propuesto' || x.estado === 'contraoferta';
const aPo = (pc: number) => (pc ? String(Math.round(Math.abs(pc)) / 100) : '');
const dePo = (s: string) => (s.trim() ? Math.max(0, pcDePo(Number(s.replace(',', '.')) || 0)) : 0);

/** El apartado: las negociaciones con esta tienda y la mesa de la elegida (o una nueva). */
export function Negociar({ t, pj, pagaCon, quien, abrir }: { t: Tienda; pj?: Personaje; pagaCon: Trato['pagaCon']; quien: string; abrir?: string | null }) {
  const { estado, rol } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const [filtro, setFiltro] = useState<Filtro>('pendientes');
  const [elegido, setElegido] = useState<string | 'nuevo' | 'pedido' | null>(abrir ?? null);
  const tratos = (estado.tratos ?? []).filter((x) => x.tiendaId === t.id && ['trato', 'pedido', 'servicio'].includes(tipoTrato(x)) && (esDm || x.personajeId === pj?.id))
    .sort((a, b) => Number(esperaA(b) === (esDm ? 'dm' : 'jugador')) - Number(esperaA(a) === (esDm ? 'dm' : 'jugador')) || b.actualizada - a.actualizada);
  const visibles = tratos.filter((x) => (filtro === 'todas' ? true : filtro === 'pendientes' ? enCurso(x) : x.estado === filtro));
  const x = tratos.find((y) => y.id === elegido);

  return (
    <div className="ti-negociar">
      <aside className="ti-neg-lista" aria-label="Negociaciones">
        {pj && !esDm && (
          <div className="ti-neg-nuevas">
            <button type="button" className={`btn pri ti-btn-s ${elegido === 'nuevo' ? 'on' : ''}`} onClick={() => setElegido('nuevo')}><Icono d={UI.mano} size={16} /> Nueva oferta</button>
            <button type="button" className="btn sec ti-btn-s" onClick={() => setElegido('pedido')}><Icono d={UI.lupa} size={16} /> Pedido especial</button>
          </div>
        )}
        <div className="chips ti-neg-filtros">
          {FILTROS.map((f) => {
            const n = tratos.filter((y) => (f.id === 'todas' ? true : f.id === 'pendientes' ? enCurso(y) : y.estado === f.id)).length;
            return <button key={f.id} type="button" className={`chip ${filtro === f.id ? 'on' : ''}`} aria-pressed={filtro === f.id} onClick={() => setFiltro(f.id)}>{f.nombre}{n ? ` ${n}` : ''}</button>;
          })}
        </div>
        {visibles.length === 0 ? <p className="ti-vacio">No hay negociaciones aquí.</p> : (
          <ul className="ti-neg-items">
            {visibles.map((y) => {
              const tuyo = esperaA(y) === (esDm ? 'dm' : 'jugador');
              const p = estado.personajes.find((z) => z.id === y.personajeId);
              return (
                <li key={y.id}>
                  <button type="button" className={`ti-neg-item est-${y.estado} ${elegido === y.id ? 'on' : ''}`} onClick={() => setElegido(y.id)}>
                    <span className="ti-neg-tipo">{NOMBRE_TIPO_TRATO[tipoTrato(y)]}{esDm ? ` · ${primero(p?.nombre)}` : ''}</span>
                    <span className="ti-neg-que">{resumenTrato(y, t, estado.objetos)}</span>
                    <span className="ti-neg-est">{tuyo ? <b>Te toca responder</b> : NOMBRE_ESTADO_TRATO[y.estado]}{y.estado !== 'cerrado' && !y.sinPrecio ? <> · <Cifra pc={precioEnMesa(y)} tam={12} /></> : null}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>
      <div className="ti-neg-mesa">
        {elegido === 'pedido' && pj ? <Pedido t={t} pj={pj} pagaCon={pagaCon} quien={quien} onHecho={(id) => setElegido(id)} />
          : elegido === 'nuevo' && pj ? <MesaTrato key="nuevo" t={t} pj={pj} pagaCon={pagaCon} quien={quien} onHecho={(id) => setElegido(id)} />
          : x ? <MesaTrato key={`${x.id}:${x.actualizada}`} t={t} x={x} pj={estado.personajes.find((p) => p.id === x.personajeId)} pagaCon={x.pagaCon} quien={quien} onHecho={() => {}} />
          : <div className="ti-neg-intro"><Icono d={UI.mano} size={48} /><p>{esDm ? 'Elige una negociación para responder.' : `Ofrece objetos y monedas a ${quien} a cambio de lo que quieras, o pídele algo que no tenga a la vista.`}</p></div>}
      </div>
    </div>
  );
}

/** «Compra 2 × Espada y vende Yelmo»: una línea para la lista. */
export function resumenTrato(x: Trato, t: Tienda | undefined, objetos: Objeto[]): string {
  if (x.servicio) return x.servicio.nombre;
  if (x.pedido && !x.compra.length && !x.extra?.length) return `Busca: ${x.pedido}`;
  const art = (id: string) => [...(t?.articulos ?? []), ...(t?.ocultos ?? [])].find((a) => a.id === id)?.datos.nombre ?? 'un artículo';
  const c = x.comprado ?? [...x.compra.map((l) => `${l.cantidad > 1 ? `${l.cantidad} × ` : ''}${art(l.articuloId)}`), ...(x.extra ?? []).map((l) => `${l.cantidad > 1 ? `${l.cantidad} × ` : ''}${l.datos.nombre}`)];
  const v = x.vendido ?? x.vende.map((l) => { const o = objetos.find((y) => y.id === l.objetoId); return `${l.cantidad > 1 ? `${l.cantidad} × ` : ''}${o?.nombre ?? 'un objeto'}`; });
  return [c.length ? `Recibe ${c.join(', ')}` : '', v.length ? `da ${v.join(', ')}` : ''].filter(Boolean).join(' · ') || 'Solo monedas';
}

/** Una línea de objeto en un lado de la mesa. */
function LineaMesa({ datos, n, max, editable, onCambio, onQuitar, nota }: { datos: Partial<Objeto>; n: number; max?: number; editable: boolean; onCambio: (n: number) => void; onQuitar: () => void; nota?: string }) {
  return (
    <li className={`ti-mesa-linea r-${({ 'común': 'c', 'poco común': 'u', raro: 'r', 'muy raro': 'm', legendario: 'l', artefacto: 'a' } as const)[datos.rareza ?? 'común']}`}>
      <span className="ti-mesa-arte"><ImagenObjeto o={datos} /></span>
      <span className="ti-mesa-nombre">{datos.nombre}{nota && <small>{nota}</small>}</span>
      {editable ? <Cantidad n={n} min={1} max={max} onCambio={onCambio} etiqueta={datos.nombre ?? ''} /> : <b className="ti-mesa-n">×{n}</b>}
      {editable && <button type="button" className="ti-cant-b" aria-label={`Quitar ${datos.nombre}`} onClick={onQuitar}><Icono d={UI.cruz} size={12} /></button>}
    </li>
  );
}

/** La mesa del intercambio: nueva (sin `x`) o la de un trato, con los botones de quien tiene que responder. */
function MesaTrato({ t, x, pj, pagaCon, quien, onHecho }: { t: Tienda; x?: Trato; pj?: Personaje; pagaCon: Trato['pagaCon']; quien: string; onHecho: (id: string) => void }) {
  const { estado, rol, hacerTiendas, tirarYAnotar } = useCofre();
  const avisar = useAvisar();
  const editor = useEditor();
  const esDm = rol?.tipo === 'dm';
  const mia = !x || esperaA(x) === (esDm ? 'dm' : 'jugador');
  const editable = mia && (!x || x.estado === 'propuesto' || x.estado === 'contraoferta') && !(x && tipoTrato(x) === 'servicio');
  const id = useRef(x?.id ?? crypto.randomUUID()).current;
  const enMesa = x ? precioEnMesa(x) : 0;
  const [compra, setCompra] = useState<Record<string, number>>(() => Object.fromEntries((x?.compra ?? []).map((l) => [l.articuloId, l.cantidad])));
  const [vende, setVende] = useState<Record<string, number>>(() => Object.fromEntries((x?.vende ?? []).map((l) => [l.objetoId, l.cantidad])));
  const [extra, setExtra] = useState<LineaExtra[]>(x?.extra ?? []);
  const [daJugador, setDaJugador] = useState(() => (x && !x.sinPrecio && enMesa > 0 ? aPo(enMesa) : ''));
  const [daTienda, setDaTienda] = useState(() => (x && !x.sinPrecio && enMesa < 0 ? aPo(enMesa) : ''));
  const [sinPrecio, setSinPrecio] = useState(false);
  const [texto, setTexto] = useState('');
  const [condiciones, setCondiciones] = useState(x?.condiciones ?? '');
  const [tirada, setTirada] = useState<Trato['tirada']>(x?.tirada);
  const [hab, setHab] = useState<Habilidad>(t.regateo?.[0] ?? 'persuasion');
  const [buscar, setBuscar] = useState('');

  const lCompra = Object.entries(compra).filter(([, n]) => n > 0).map(([articuloId, cantidad]) => ({ articuloId, cantidad }));
  const lVende = Object.entries(vende).filter(([, n]) => n > 0).map(([objetoId, cantidad]) => ({ objetoId, cantidad }));
  const precio = dePo(daJugador) - dePo(daTienda);
  const justo = precioJusto(t, estado.objetos, lCompra, lVende, pj?.id, extra);
  const todos = [...t.articulos, ...(esDm ? t.ocultos ?? [] : [])];
  const mios = estado.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj?.id && !o.equipadoEn && !(o.contenedor && estado.objetos.some((y) => y.dentroDe === o.id)));
  const igual = !!x && JSON.stringify([lCompra, lVende, extra, precio]) === JSON.stringify([x.compra, x.vende, x.extra ?? [], x.sinPrecio ? 0 : enMesa]);
  const vacio = !lCompra.length && !lVende.length && !extra.length && !precio;
  const vend = primero(quien);
  const quienPj = primero(pj?.nombre);
  const q = buscar.trim().toLocaleLowerCase('es');
  const encontrados = useMemo(() => (q.length < 2 ? [] : [
    ...todos.filter((a) => !compra[a.id] && a.datos.nombre.toLocaleLowerCase('es').includes(q)).map((a) => ({ k: `a:${a.id}`, nombre: a.datos.nombre, nota: t.ocultos?.includes(a) ? 'Mercancía secreta' : 'De la tienda', add: () => setCompra((c) => ({ ...c, [a.id]: 1 })) })),
    ...(esDm ? (estado.biblioteca ?? []).filter((f) => f.nombre.toLocaleLowerCase('es').includes(q)).slice(0, 15)
      .map((f) => ({ k: `f:${f.id}`, nombre: f.nombre, nota: 'De la biblioteca', add: () => setExtra((l) => [...l, { fichaId: f.id, datos: datosFicha(f), cantidad: 1 }]) })) : []),
  ].slice(0, 20)), [q, todos, compra, esDm, estado.biblioteca, t.ocultos]);

  const tirar_ = async () => {
    if (!pj) return;
    const h = hoja(estado, pj);
    const tr: Tirada = { id: crypto.randomUUID(), fecha: Date.now(), quien: pj.id, nombre: quienPj, estilo: estiloDe(pj), dados: tirar({ d20: 1 }), modificador: h.habilidades[hab].total, motivo: `${NOMBRE_HAB[hab]} · regatear en ${t.nombre}` };
    await tirarYAnotar(tr);
    setTirada({ habilidad: hab, total: tr.dados.reduce((s, d) => s + d.valor, 0) + tr.modificador });
  };
  const proponer = () => {
    if (!pj) return;
    const m = hacerTiendas({
      tipo: 'proponer-trato', tratoId: id, tiendaId: t.id, personajeId: pj.id, pagaCon, compra: lCompra, vende: lVende, extra,
      ofertaPc: sinPrecio ? justo : precio, ...(sinPrecio ? { sinPrecio: true } : {}), ...(texto.trim() ? { mensaje: texto } : {}), ...(tirada ? { tirada } : {}),
    });
    if (!m) { avisar(x ? `Nueva oferta a ${vend}` : `Oferta enviada a ${vend}`); onHecho(id); }
  };
  const responder = (respuesta: 'aceptar' | 'rechazar' | 'contraofertar' | 'cancelar') => {
    if (!x) return;
    const m = hacerTiendas({
      tipo: 'responder-trato', tratoId: x.id, respuesta,
      ...(respuesta === 'contraofertar' ? { precioPc: precio, compra: lCompra, vende: lVende, extra, condiciones } : {}),
      ...(texto.trim() ? { texto } : {}),
    });
    if (!m) avisar(respuesta === 'aceptar' ? 'Trato cerrado' : respuesta === 'contraofertar' ? `Contraoferta enviada a ${quienPj}` : respuesta === 'rechazar' ? 'Trato rechazado' : 'Oferta retirada');
  };
  const crearObjeto = () => editor.ficha({
    titulo: 'Crear objeto para el trato', boton: 'Crear y ofrecer', cantidad: null,
    alGuardar: (o) => {
      const fichaId = `f-${crypto.randomUUID()}`;
      const datos = datosFicha(o);
      const m = hacerTiendas({ tipo: 'crear-ficha-tienda', tiendaId: t.id, fichaId, articuloId: crypto.randomUUID(), datos, oculto: true });
      if (!m) setExtra((l) => [...l, { fichaId, datos, cantidad: 1 }]);
      return m;
    },
  });

  const pjNombre = esDm ? quienPj : 'Tú';
  return (
    <section className="ti-mesa" aria-label="Intercambio">
      {x && (
        <header className="ti-mesa-cab">
          <span className={`ti-est est-${x.estado}`}>{NOMBRE_ESTADO_TRATO[x.estado]}</span>
          <span>{NOMBRE_TIPO_TRATO[tipoTrato(x)]} de {quienPj}{x.pagaCon === 'tesoro' ? ' · con el tesoro común' : ''}</span>
          {x.pedido && <p className="ti-mesa-pedido">Busca: «{x.pedido}»</p>}
          {x.servicio && <p className="ti-mesa-pedido">Servicio: {x.servicio.nombre}{x.servicio.objetoId ? ` · sobre ${estado.objetos.find((o) => o.id === x.servicio!.objetoId)?.nombre ?? 'un objeto'}` : ''}</p>}
        </header>
      )}
      <div className="ti-mesa-lados">
        <div className="ti-lado-mesa jugador">
          <h3 className="ti-mesa-tit">{pjNombre} {esDm ? 'da' : 'das'}</h3>
          <ul className="ti-mesa-lista">
            {lVende.map((l) => { const o = estado.objetos.find((y) => y.id === l.objetoId); return o ? <LineaMesa key={o.id} datos={o} n={l.cantidad} max={o.cantidad} editable={editable} onCambio={(n) => setVende((v) => ({ ...v, [o.id]: n }))} onQuitar={() => setVende((v) => ({ ...v, [o.id]: 0 }))} /> : null; })}
            {!lVende.length && <li className="ti-mesa-nada">Ningún objeto</li>}
          </ul>
          {editable && mios.length > 0 && (
            <select className="ti-anadir" value="" aria-label="Ofrecer un objeto de tu inventario" onChange={(e) => e.target.value && setVende((v) => ({ ...v, [e.target.value]: 1 }))}>
              <option value="">+ Ofrecer un objeto…</option>
              {mios.filter((o) => !vende[o.id]).map((o) => <option key={o.id} value={o.id}>{o.nombre}{o.cantidad > 1 ? ` (×${o.cantidad})` : ''}</option>)}
            </select>
          )}
          <label className="ti-mesa-dinero">Monedas
            {editable ? <input type="number" min={0} step="0.1" value={daJugador} placeholder="0" aria-label={`Monedas que da ${pjNombre} (po)`} onChange={(e) => { setDaJugador(e.target.value); if (e.target.value) setDaTienda(''); }} /> : <Cifra pc={Math.max(0, enMesa)} />}
            <small>po</small>
          </label>
        </div>

        <div className="ti-balanza" aria-label="Balanza">
          <Icono d={UI.peso} size={40} />
          <span className="ti-bal-k">Lo justo</span>
          <span className="ti-bal-v">{justo === 0 ? 'Empate' : <>{justo > 0 ? `${pjNombre} ${esDm ? 'paga' : 'pagas'}` : `${vend} paga`} <Cifra pc={justo} tam={14} /></>}</span>
          {!vacio && (
            <>
              <span className="ti-bal-k">Propuesta</span>
              <span className={`ti-bal-v ${precio > justo ? 'arriba' : precio < justo ? 'abajo' : ''}`}>{precio === 0 ? 'Sin monedas' : <>{precio > 0 ? `${pjNombre} ${esDm ? 'paga' : 'pagas'}` : `${vend} paga`} <Cifra pc={precio} tam={14} /></>}</span>
            </>
          )}
          {(tirada || x?.persuasion != null) && <span className="ti-bal-tirada">{tirada ? `${NOMBRE_HAB[tirada.habilidad]}: ${tirada.total}` : `Persuasión: ${x!.persuasion}`}</span>}
          {editable && !esDm && !!t.regateo?.length && !tirada && (
            <div className="ti-bal-regatear">
              <select value={hab} aria-label="Habilidad para regatear" onChange={(e) => setHab(e.target.value as Habilidad)}>{t.regateo.map((h) => <option key={h} value={h}>{NOMBRE_HAB[h]}</option>)}</select>
              <button type="button" className="btn sec ti-btn-s" onClick={() => void tirar_()}>Tirar</button>
            </div>
          )}
          {x?.rondas && x.rondas.length > 0 && (
            <ol className="ti-rondas" aria-label="Vueltas de la negociación">
              {x.rondas.map((r, i) => <li key={i} className={r.quien}><b>{r.quien === 'dm' ? vend : quienPj}</b>{r.precioPc != null ? <> · <Cifra pc={r.precioPc} tam={11} />{r.precioPc < 0 ? ' a favor' : ''}</> : null}{r.texto ? <q>{r.texto}</q> : null}</li>)}
            </ol>
          )}
          {x?.mensaje && !x.rondas?.length && <q className="ti-bal-msg">{x.mensaje}</q>}
        </div>

        <div className="ti-lado-mesa tienda">
          <h3 className="ti-mesa-tit">{vend} da</h3>
          <ul className="ti-mesa-lista">
            {lCompra.map((l) => { const a = todos.find((y) => y.id === l.articuloId); return a ? <LineaMesa key={a.id} datos={a.datos} n={l.cantidad} max={a.quedan} editable={editable} nota={t.ocultos?.includes(a) ? 'Mercancía secreta' : undefined} onCambio={(n) => setCompra((c) => ({ ...c, [a.id]: n }))} onQuitar={() => setCompra((c) => ({ ...c, [a.id]: 0 }))} /> : null; })}
            {extra.map((l, i) => <LineaMesa key={`x${i}`} datos={l.datos} n={l.cantidad} editable={editable && esDm} nota="Aparte del catálogo" onCambio={(n) => setExtra((xs) => xs.map((y, j) => (j === i ? { ...y, cantidad: n } : y)))} onQuitar={() => setExtra((xs) => xs.filter((_, j) => j !== i))} />)}
            {!lCompra.length && !extra.length && <li className="ti-mesa-nada">Ningún objeto</li>}
          </ul>
          {editable && (
            <div className="ti-anadir-busca">
              <input type="search" value={buscar} placeholder={esDm ? 'Añadir de la tienda o la biblioteca…' : 'Pedir algo de la tienda…'} aria-label="Buscar qué pedir" onChange={(e) => setBuscar(e.target.value)} />
              {encontrados.length > 0 && <ul className="ti-encontrados">{encontrados.map((r) => <li key={r.k}><button type="button" className="pbtn" onClick={() => { r.add(); setBuscar(''); }}><Icono d={UI.mas} />{r.nombre} <small>· {r.nota}</small></button></li>)}</ul>}
              {esDm && <button type="button" className="pbtn" onClick={crearObjeto}><Icono d={UI.lapiz} />Crear un objeto nuevo</button>}
            </div>
          )}
          <label className="ti-mesa-dinero">Monedas
            {editable ? <input type="number" min={0} step="0.1" value={daTienda} placeholder="0" aria-label={`Monedas que da ${vend} (po)`} onChange={(e) => { setDaTienda(e.target.value); if (e.target.value) setDaJugador(''); }} /> : <Cifra pc={Math.max(0, -enMesa)} />}
            <small>po</small>
          </label>
          {esDm && editable ? <textarea className="ti-msg" rows={2} maxLength={500} value={condiciones} placeholder="Condiciones (opcional): «Solo si me lo traes antes de la luna nueva»" onChange={(e) => setCondiciones(e.target.value)} />
            : x?.condiciones ? <p className="ti-mesa-cond"><b>Condiciones:</b> {x.condiciones}</p> : null}
        </div>
      </div>

      {x?.sinPrecio && x.estado === 'propuesto' && <p className="ti-aviso">{esDm ? `${quienPj} no pone precio: di tú cuánto pides o das y contraoferta.` : `Esperando a que ${vend} diga su precio.`}</p>}
      {mia && (!x || enCurso(x)) && (
        <footer className="ti-mesa-pie">
          <input className="ti-msg-linea" value={texto} maxLength={500} placeholder={esDm ? `Lo que dice ${vend} (opcional)` : 'Unas palabras (opcional)'} aria-label="Mensaje" onChange={(e) => setTexto(e.target.value)} />
          {!x && !esDm && <label className="ti-check"><input type="checkbox" checked={sinPrecio} onChange={(e) => setSinPrecio(e.target.checked)} /> Que {vend} ponga el precio</label>}
          {!x && <button type="button" className="btn pri" disabled={vacio && !sinPrecio} onClick={proponer}>Proponer el trato</button>}
          {x && <button type="button" className="btn sec" onClick={() => responder('rechazar')}>{esDm ? 'Rechazar' : 'No hay trato'}</button>}
          {x && editable && (esDm
            ? <button type="button" className="btn sec" disabled={igual || vacio} title={igual ? 'Cambia algo para contraofertar' : undefined} onClick={() => responder('contraofertar')}>Contraofertar</button>
            : <button type="button" className="btn sec" disabled={igual || vacio} title={igual ? 'Cambia algo para responder con otra oferta' : undefined} onClick={proponer}>Responder con esta oferta</button>)}
          {x && !(esDm && (x.sinPrecio || (tipoTrato(x) === 'pedido' && !x.compra.length && !x.extra?.length))) && (
            <button type="button" className="btn pri" disabled={!igual && editable} title={!igual && editable ? 'Has cambiado la oferta: contraoferta o deshaz el cambio' : undefined} onClick={() => responder('aceptar')}>
              Aceptar{enMesa ? <> · <Cifra pc={enMesa} tam={14} />{enMesa < 0 ? ' a favor' : ''}</> : ''}
            </button>
          )}
        </footer>
      )}
      {x && !mia && enCurso(x) && (
        <footer className="ti-mesa-pie">
          <span className="ti-espera">Esperando a {esDm ? quienPj : vend}…</span>
          {!esDm && x.estado === 'propuesto' && <button type="button" className="btn sec" onClick={() => responder('cancelar')}>Retirar la oferta</button>}
        </footer>
      )}
      {x && !enCurso(x) && (
        <footer className="ti-mesa-pie">
          <span className={`ti-espera est-${x.estado}`}>{x.estado === 'cerrado' ? <>Trato cerrado{x.precioPc ? <> por <Cifra pc={x.precioPc} tam={14} />{x.precioPc < 0 ? ` a favor de ${quienPj}` : ''}</> : null}</> : NOMBRE_ESTADO_TRATO[x.estado]}</span>
          <button type="button" className="ibtn" aria-label="Quitar de la lista" onClick={() => hacerTiendas({ tipo: 'borrar-trato', tratoId: x.id })}><Icono d={UI.papelera} size={16} /></button>
        </footer>
      )}
    </section>
  );
}

/** Pedido especial: algo que no está en la tienda. El Máster responde con el objeto y su precio. */
function Pedido({ t, pj, pagaCon, quien, onHecho }: { t: Tienda; pj: Personaje; pagaCon: Trato['pagaCon']; quien: string; onHecho: (id: string) => void }) {
  const { hacerTiendas } = useCofre();
  const avisar = useAvisar();
  const [que, setQue] = useState('');
  const [hasta, setHasta] = useState('');
  const pedir = () => {
    const id = crypto.randomUUID();
    const m = hacerTiendas({ tipo: 'proponer-trato', clase: 'pedido', tratoId: id, tiendaId: t.id, personajeId: pj.id, pagaCon, compra: [], vende: [], ofertaPc: dePo(hasta), ...(hasta.trim() ? {} : { sinPrecio: true }), pedido: que });
    if (!m) { avisar(`Pedido enviado a ${primero(quien)}`); onHecho(id); }
  };
  return (
    <section className="ti-mesa ti-pedido" aria-label="Pedido especial">
      <h3 className="ti-mesa-tit">¿Qué buscas que no esté a la vista?</h3>
      <p className="ti-aviso">{primero(quien)} lo buscará en su trastienda o se lo encargará a alguien. Te dirá si lo tiene y a qué precio.</p>
      <textarea className="ti-msg" rows={4} maxLength={1000} value={que} placeholder="Una cuerda élfica de 15 m, o una poción de respirar bajo el agua…" onChange={(e) => setQue(e.target.value)} />
      <label className="ti-mesa-dinero">Pagarías hasta<input type="number" min={0} step="1" value={hasta} placeholder="Sin decir" onChange={(e) => setHasta(e.target.value)} /><small>po</small></label>
      <footer className="ti-mesa-pie"><button type="button" className="btn pri" disabled={!que.trim()} onClick={pedir}>Hacer el pedido</button></footer>
    </section>
  );
}
