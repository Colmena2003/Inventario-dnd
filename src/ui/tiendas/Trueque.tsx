// El trueque (fase 4; hoja diseno/Tiendas.dc.html, tablero 5). Cuatro rejillas anchas de izquierda a derecha:
// existencias de la tienda, oferta del Máster, oferta del jugador e inventario del jugador. Los dos ofrecen objetos y
// monedas; encima de cada oferta se suma lo que vale. Clic en las existencias pide un objeto (va a la oferta del Máster)
// y clic en el inventario lo ofrece; clic en una oferta lo quita. El trato se cierra cuando aceptan los dos y, si cambia
// una oferta, se anulan las aceptaciones (accionesTiendas.ts: abrir-trueque, cambiar-trueque, responder-trato).
import { ESPECTADOR } from '../../domain/acciones';
import { leerReloj, segundosDe } from '../../domain/reloj';
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { tiradaDeValor } from '../../domain/ataques';
import { crearTirada, estiloDe } from '../../domain/dados';
import { hoja } from '../../domain/hoja';
import { valorPc } from '../../domain/monedas';
import { atrapado } from '../../domain/reglas';
import { sincronizarTrueques, truequesPorCerrar } from '../../domain/accionesTiendas';
import {
  categoriaTienda, CATEGORIAS_TIENDA, idAyuda, pagosAyuda, type Ayudado, type LineaAyuda, type ModoAyuda, NOMBRE_REPUTACION, pctPara, pctTienda, precioConPct, tocaReponer, precioVentaPc, reputacionEn, sueltoDeOferta, valorTrueque, vendedorDe,
  textoPc, type Articulo, type CategoriaTienda, type Tienda, type Trato,
  truequeSinUsar, truequeVacio,
} from '../../domain/tiendas';
import type { Estado, Objeto, Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useVentanaPrincipal } from '../../store/ventanas';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { UI } from '../iconos';
import { Esquinas, Icono, Ranura } from '../piezas';
import { useTooltip } from '../Tooltip';
import { PestanasTienda, Precio } from './Escaparate';
import { TiradasTienda } from './TiradasTienda';
import { preguntar } from '../preguntar';
import { Imagen } from '../Imagen';
import { resumenTrato } from '../../domain/resumenTrato';
import { mostrarResumen, VigiaResumenes } from './ResumenTrueque';
import { CasillaRareza, rarezaVisible } from './RarezaTienda';

const comoObjeto = (a: Articulo, cantidad = 1): Objeto => ({ ...(a.datos as Objeto), id: `art:${a.id}`, cantidad, propietario: { tipo: 'alijo' }, equipadoEn: null });
const primero = (n?: string) => n?.split(' ')[0] ?? 'Alguien';

/** El dueño de un objeto que pasa un compañero: su retrato (o su inicial) con su color. */
function Dueno({ p }: { p?: Personaje }) {
  if (!p) return null;
  return (
    <span className="tq-dueno" style={{ '--dueno': p.color } as CSSProperties} aria-hidden="true">
      <Imagen src={p.imagenUrl} alt="" siFalla={p.nombre.charAt(0)} />
    </span>
  );
}

/** Un objeto que pasa un compañero, como casilla: con el color y el retrato de su dueño y, si lo vende, la marca. */
function CasillaAyuda({ y, estado, onClick, onEnter, onLeave }: { y: Ayudado | (LineaAyuda & { personajeId: string; nombre?: string }); estado: Estado; onClick?: () => void; onEnter: (o: Objeto, el: Element) => void; onLeave: () => void }) {
  const { ocultar } = useTooltip();
  const p = estado.personajes.find((z) => z.id === y.personajeId);
  const o0 = estado.objetos.find((z) => z.id === y.objetoId);
  const o: Objeto = o0 ? { ...o0, cantidad: y.cantidad } : { id: y.objetoId, nombre: y.nombre ?? 'Objeto', cantidad: y.cantidad, rareza: 'común', propietario: { tipo: 'alijo' }, equipadoEn: null } as unknown as Objeto;
  return (
    <Ranura objeto={o} extra={`tq-ayuda ${y.modo === 'vende' ? 'vende' : ''}`} style={{ '--dueno': p?.color ?? '#c9a65a' } as CSSProperties}
      etiqueta={`${o.nombre} ×${y.cantidad}, de ${primero(p?.nombre)}${y.modo === 'vende' ? ', para vender por él' : ', para el trato'}`}
      onClick={onClick && (() => { ocultar(); onClick(); })} onPointerEnter={(ev: MouseEvent) => onEnter(o, ev.currentTarget)} onPointerLeave={onLeave}>
      <Dueno p={p} />
      {y.modo === 'vende' && <span className="tq-vende" aria-hidden="true">vende</span>}
    </Ranura>
  );
}

/** Filtros de las existencias y del inventario: todo o una categoría. */
function Filtros({ valor, onCambiar }: { valor: CategoriaTienda | null; onCambiar: (c: CategoriaTienda | null) => void }) {
  return (
    <div className="tq-filtros" role="radiogroup" aria-label="Filtrar">
      <button type="button" role="radio" aria-checked={!valor} className={`tn-chip ${!valor ? 'on' : ''}`} onClick={() => onCambiar(null)}>Todo</button>
      {CATEGORIAS_TIENDA.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={valor === c} className={`tn-chip ${valor === c ? 'on' : ''}`} onClick={() => onCambiar(c)}>
          {{ marciales: 'Marciales', sencillas: 'Sencillas', armaduras: 'Armaduras', pociones: 'Pociones', equipo: 'Equipo' }[c]}
        </button>
      ))}
    </div>
  );
}

/** Monedas que se ofrecen: oro, plata y cobre; se guarda al salir del campo o con Intro (cada cambio anula aceptaciones). */
function Monedas({ pc, editable, onCambiar, etiqueta }: { pc: number; editable: boolean; onCambiar: (pc: number) => void; etiqueta: string }) {
  const partes = (n: number) => ({ po: Math.floor(n / 100), pp: Math.floor((n % 100) / 10), pc: n % 10 });
  const [v, setV] = useState(partes(pc));
  useEffect(() => { setV(partes(pc)); }, [pc]);
  if (!editable) return <div className="tq-monedas"><span>Monedas</span>{pc ? <Precio pc={pc} /> : <i>ninguna</i>}</div>;
  const guardar = () => { const n = v.po * 100 + v.pp * 10 + v.pc; if (n !== pc) onCambiar(n); };
  return (
    <div className="tq-monedas" role="group" aria-label={etiqueta}>
      <span>Monedas</span>
      {(['po', 'pp', 'pc'] as const).map((k) => (
        <label key={k}><input type="number" min={0} value={v[k]} aria-label={`${etiqueta}: ${k}`} onChange={(e) => setV({ ...v, [k]: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} onBlur={guardar} onKeyDown={(e) => { if (e.key === 'Enter') guardar(); }} /> {k}</label>
      ))}
    </div>
  );
}

export function Trueque({ t, onVolver, onCerrar }: { t: Tienda; onVolver: () => void; onCerrar: () => void }) {
  const { estado, rol, hacerTiendas, tirarYAnotar } = useCofre();
  const avisar = useAvisar();
  const tooltip = useTooltip();
  const ocultarTip = tooltip.ocultar;
  useEffect(() => () => ocultarTip(), [ocultarTip]);
  const esDm = rol?.tipo === 'dm';
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const pct = pctTienda(estado, t);
  const nivel = reputacionEn(estado, t.ciudad);
  const vendedor = vendedorDe(estado, t);
  const abiertos = (estado.tratos ?? []).filter((x) => x.trueque && x.tiendaId === t.id && x.estado === 'propuesto' && (esDm || x.personajeId === pjId));
  const [elegido, setElegido] = useState<string | null>(null);
  const [ultimo, setUltimo] = useState<string | null>(null);
  const x: Trato | undefined = abiertos.find((y) => y.id === elegido) ?? abiertos[0];
  useEffect(() => { if (x) setUltimo(x.id); }, [x]);
  const terminado = !x && ultimo ? (estado.tratos ?? []).find((y) => y.id === ultimo) : undefined;
  const pj = estado.personajes.find((p) => p.id === (x?.personajeId ?? pjId));
  const [filtroT, setFiltroT] = useState<CategoriaTienda | null>(null);
  const [filtroI, setFiltroI] = useState<CategoriaTienda | null>(null);
  // Fase 5: los trueques de los compañeros en esta tienda (los apunta la app del Máster) y el que se está ayudando
  const otros = esDm || !pjId ? [] : (t.truecan ?? []).filter((y) => y.personajeId !== pjId);
  // El que se ayuda se recuerda aunque termine (para contar cómo acabó)
  const [ayudado, setAyudado] = useState<{ truequeId: string; personajeId: string } | null>(null);

  // El jugador empieza su trueque al entrar (uno por tienda); el Máster entra en los que haya. Si un compañero ya
  // está truecando aquí y no tiene el suyo, entra a ayudarle (el suyo, con «Tu trueque»)
  const empezado = useRef(false);
  const empezar = () => { if (pjId) hacerTiendas({ tipo: 'abrir-trueque', tratoId: crypto.randomUUID(), tiendaId: t.id, personajeId: pjId }); };
  useEffect(() => {
    // Solo al entrar: si ya había uno, se sigue con ese; al cerrarse, no se abre otro solo («Otro trueque»)
    if (empezado.current || esDm || !pjId) return;
    empezado.current = true;
    if (abiertos.length) return;
    if (otros.length) setAyudado(otros[0]);
    else empezar();
  });
  // Al salir de la tienda (se cierra la ventana o la cierra el Máster) sin haber puesto nada, el trueque vacío se
  // cancela: no se queda abierto en «Trueques en marcha» del Máster ni lleva a las compañeras a «Ayudar a…» a alguien
  // que ya se ha ido (auditoría 2026-12-31).
  const alSalir = useRef<Trato | undefined>(undefined);
  alSalir.current = !esDm && x && x.personajeId === pjId && x.estado === 'propuesto' && truequeVacio(x) ? x : undefined;
  const montado = useRef(false);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      const v = alSalir.current;
      // Con un respiro: el doble montaje de React en desarrollo no es salir
      if (v) window.setTimeout(() => { if (!montado.current) hacerTiendas({ tipo: 'responder-trato', tratoId: v.id, respuesta: 'cancelar' }); }, 0);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const irAMiTrueque = () => { setAyudado(null); if (!abiertos.length) { setUltimo(null); empezar(); } };

  const cambiar = (c: Omit<Extract<Parameters<typeof hacerTiendas>[0], { tipo: 'cambiar-trueque' }>, 'tipo' | 'tratoId'>) => { if (x) hacerTiendas({ tipo: 'cambiar-trueque', tratoId: x.id, ...c }); };
  const enOferta = (id: string) => x?.compra.filter((c) => c.articuloId === id).reduce((s, c) => s + c.cantidad, 0) ?? 0;
  const ofrecido = (id: string) => x?.vende.filter((v) => v.objetoId === id).reduce((s, v) => s + v.cantidad, 0) ?? 0;
  const sumar = <T extends { cantidad: number }>(l: T[], igual: (y: T) => boolean, nuevo: T, d: number) => {
    const hay = l.find(igual);
    if (!hay) return d > 0 ? [...l, nuevo] : l;
    return l.map((y) => (igual(y) ? { ...y, cantidad: y.cantidad + d } : y)).filter((y) => y.cantidad > 0);
  };
  const pedir = (a: Articulo, d: number) => {
    if (!x) return;
    if (d > 0 && a.quedan != null && enOferta(a.id) >= a.quedan) { avisar('No quedan más'); return; }
    cambiar({ compra: sumar(x.compra, (c) => c.articuloId === a.id, { articuloId: a.id, cantidad: 1 }, d) });
  };
  const ofrecer = (o: Objeto, d: number) => {
    if (!x || esDm) return;
    if (d > 0 && ofrecido(o.id) >= o.cantidad) return;
    // Lo que ya no lleva sale entero de la oferta (si quedara una parte, el trato seguiría sin poder cerrarse)
    if (d < 0 && sueltoDeOferta(o, x.personajeId)) { cambiar({ vende: x.vende.filter((v) => v.objetoId !== o.id) }); return; }
    cambiar({ vende: sumar(x.vende, (v) => v.objetoId === o.id, { objetoId: o.id, cantidad: 1 }, d) });
  };

  const mios = pj ? estado.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj.id && !o.dentroDe && !atrapado(o) && !(o.contenedor && estado.objetos.some((y) => y.dentroDe === o.id))) : [];
  const valor = x ? valorTrueque(t, estado.objetos, x, pctPara(estado, t, pj?.id)) : { dm: 0, jugador: 0 };
  const yoAcepto = x ? (esDm ? x.trueque?.aceptaDm : x.trueque?.aceptaJug) : false;
  const dinero = x?.pagaCon === 'tesoro' ? estado.party.tesoro : pj?.monedas;
  const tip = (o: Objeto, el: Element, ayuda: string, precio?: number) => tooltip.mostrar(o, el, { ayuda, ...(o.id.startsWith('art:') ? { enVenta: true } : {}), ...(precio != null ? { extra: <div className="esc-tip-precio"><span>{ayuda.startsWith('Clic: ofrecer') || ayuda.startsWith('Clic: quitar de tu') ? 'La tienda paga' : 'Precio'}</span><Precio pc={precio} /></div> } : {}) });
  /** Aceptar; si al cerrarse no se puede (sin existencias, un objeto que ya no está…), la animación lo cuenta. */
  const aceptar = () => {
    if (!x) return;
    const motivo = hacerTiendas({ tipo: 'responder-trato', tratoId: x.id, respuesta: 'aceptar' });
    if (motivo) mostrarResumen(resumenTrato(estado, x, motivo));
  };
  const tirarPersuasion = async () => {
    if (!pj) return;
    await tirarYAnotar(crearTirada({ quien: pj.id, nombre: primero(pj.nombre), estilo: estiloDe(pj), ...tiradaDeValor(hoja(estado, pj).habilidades.persuasion, `Persuasión · regatear en ${t.nombre}`), sinCritico: true }));
  };

  const existencias = t.articulos.filter((a) => !filtroT || categoriaTienda(a.datos) === filtroT);
  const inventario = mios.filter((o) => !filtroI || categoriaTienda(o) === filtroI);
  const dif = valor.jugador - valor.dm;
  const vacio = !!x && truequeVacio(x);
  const conSueltos = !!x && x.vende.some((v) => sueltoDeOferta(estado.objetos.find((o) => o.id === v.objetoId), x.personajeId));
  const pagos = x ? pagosAyuda(t, estado.objetos, x.trueque?.ayudas) : new Map<string, number>();

  return (
    <>
        <header className="esc-cab">
          <h2 id="tq-t">Trueque con {vendedor?.nombre ?? t.nombre}</h2>
          <span className="esc-ciudad">{t.nombre}{t.ciudad ? ` · ${t.ciudad}` : ''}</span>
          {t.ciudad && <span className={`esc-rep r-${nivel}`}>{NOMBRE_REPUTACION[nivel]} <b>{pct > 0 ? '+' : ''}{pct} %</b></span>}
          <PestanasTienda en="trueque" onEscaparate={onVolver} onTrueque={() => undefined} />
          <span style={{ flex: 1 }} />
          {esDm && abiertos.length > 1 && (
            <span className="tq-quien" role="radiogroup" aria-label="Con quién">
              {abiertos.map((y) => <button key={y.id} type="button" role="radio" aria-checked={y.id === x?.id} className={`tn-chip ${y.id === x?.id ? 'on' : ''}`} onClick={() => setElegido(y.id)}>{primero(estado.personajes.find((p) => p.id === y.personajeId)?.nombre)}</button>)}
            </span>
          )}
          {(otros.length > 0 || ayudado) && (
            <span className="tq-quien" role="radiogroup" aria-label="Qué trueque">
              <button type="button" role="radio" aria-checked={!ayudado} className={`tn-chip ${!ayudado ? 'on' : ''}`} onClick={irAMiTrueque}>Tu trueque</button>
              {otros.map((y) => <button key={y.truequeId} type="button" role="radio" aria-checked={ayudado?.truequeId === y.truequeId} className={`tn-chip ${ayudado?.truequeId === y.truequeId ? 'on' : ''}`} onClick={() => setAyudado(y)}>Ayudar a {primero(estado.personajes.find((p) => p.id === y.personajeId)?.nombre)}</button>)}
            </span>
          )}
          <button type="button" className="ibtn" aria-label="Salir de la tienda" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>

        {ayudado && pjId ? (
          <Ayuda t={t} truequeId={ayudado.truequeId} de={ayudado.personajeId} pjId={pjId} onMiTrueque={irAMiTrueque} />
        ) : !x ? (
          <div className="tq-vacio">
            {terminado ? <p>{terminado.estado === 'cerrado' ? '¡Trato cerrado! Todo ha cambiado de manos.' : 'El trueque se ha cancelado.'}</p>
              : <p>{esDm ? 'Nadie está haciendo un trueque en esta tienda.' : pjId ? 'Preparando el trueque…' : `${ESPECTADOR}: el trueque es de quien lleva un personaje.`}</p>}
            {!esDm && pjId && (terminado || otros.length > 0) && <button type="button" className="btn pri" onClick={() => { setUltimo(null); empezar(); }}>Otro trueque</button>}
          </div>
        ) : (
          <div className="tq-zonas">
            <section className="tq-col" aria-label="Existencias de la tienda">
              <header><h3>Existencias</h3><small>de la tienda · clic: pedir</small></header>
              <Filtros valor={filtroT} onCambiar={setFiltroT} />
              <div className="tq-rejilla">
                {existencias.map((a) => {
                  const quedan = a.quedan == null ? null : a.quedan - enOferta(a.id);
                  return (
                    <CasillaRareza key={a.id} rareza={rarezaVisible(comoObjeto(a), true)}>
                      <Ranura objeto={comoObjeto(a, quedan ?? 1)} extra={quedan === 0 ? 'tq-agotado' : ''} etiqueta={a.datos.nombre}
                        onClick={() => pedir(a, 1)} onPointerEnter={(ev: MouseEvent) => tip(comoObjeto(a), ev.currentTarget, 'Clic: pedirlo (va a la oferta del Máster)', precioConPct(a.precioPo, pctPara(estado, t, pj?.id)(a)))} onPointerLeave={tooltip.salir} />
                    </CasillaRareza>
                  );
                })}
              </div>
            </section>

            <section className={`tq-col tq-oferta ${x.trueque?.aceptaDm ? 'acepta' : ''}`} aria-label="Oferta del Máster">
              <header><h3>Oferta del Máster</h3><small>{primero(vendedor?.nombre)} da</small></header>
              <div className="sum"><span>Vale</span><Precio pc={valor.dm} /></div>
              <div className="tq-rejilla">
                {x.compra.map((c) => {
                  const a = t.articulos.find((y) => y.id === c.articuloId);
                  return a ? (
                    <CasillaRareza key={c.articuloId} rareza={rarezaVisible(comoObjeto(a), true)}>
                      <Ranura objeto={comoObjeto(a, c.cantidad)} etiqueta={`${a.datos.nombre} ×${c.cantidad}`} onClick={() => { tooltip.ocultar(); pedir(a, -1); }}
                        onPointerEnter={(ev: MouseEvent) => tip(comoObjeto(a), ev.currentTarget, 'Clic: quitar uno de la oferta', precioConPct(a.precioPo, pctPara(estado, t, pj?.id)(a)))} onPointerLeave={tooltip.salir} />
                    </CasillaRareza>
                  ) : null;
                })}
              </div>
              <Monedas pc={x.trueque?.pcDm ?? 0} editable={esDm} etiqueta="Monedas que da la tienda" onCambiar={(n) => cambiar({ pcDm: n })} />
              <p className="tq-estado">{x.trueque?.aceptaDm ? '✓ El Máster acepta' : '… El Máster aún no acepta'}</p>
            </section>

            <section className={`tq-col tq-oferta ${x.trueque?.aceptaJug ? 'acepta' : ''}`} aria-label="Oferta del jugador">
              <header><h3>Oferta del jugador</h3><small>{primero(pj?.nombre)} da</small></header>
              <div className="sum"><span>Vale</span><Precio pc={valor.jugador} /></div>
              <div className="tq-rejilla">
                {x.vende.map((v) => {
                  const o = estado.objetos.find((y) => y.id === v.objetoId);
                  // Si ya no lo lleva (lo dio a otro después de ofrecerlo), sale tachado: no vale nada hasta quitarlo
                  const suelto = sueltoDeOferta(o, x.personajeId);
                  return o ? (
                    <CasillaRareza key={v.objetoId} rareza={rarezaVisible(o, esDm)}>
                      <Ranura objeto={{ ...o, cantidad: v.cantidad }} extra={suelto ? 'tq-agotado' : ''} etiqueta={`${o.nombre} ×${v.cantidad}${suelto ? ' (ya no lo lleva: quítalo)' : ''}`} onClick={() => { tooltip.ocultar(); ofrecer(o, -1); }}
                        onPointerEnter={(ev: MouseEvent) => tip(o, ev.currentTarget, esDm ? 'Lo ofrece el jugador' : 'Clic: quitar de tu oferta', precioVentaPc(t, o))} onPointerLeave={tooltip.salir} />
                    </CasillaRareza>
                  ) : null;
                })}
                {(x.trueque?.ayudas ?? []).map((y) => {
                  const o = estado.objetos.find((z) => z.id === y.objetoId);
                  return (
                    <CasillaRareza key={`${y.personajeId}:${y.objetoId}:${y.modo}`} rareza={o ? rarezaVisible(o, esDm) : undefined}>
                      <CasillaAyuda y={y} estado={estado} onLeave={tooltip.salir}
                        onEnter={(o, el) => tip(o, el, y.modo === 'vende' ? `${primero(estado.personajes.find((p) => p.id === y.personajeId)?.nombre)} lo vende: la tienda le paga a él` : `Lo pone ${primero(estado.personajes.find((p) => p.id === y.personajeId)?.nombre)} para el trato`, precioVentaPc(t, o))} />
                    </CasillaRareza>
                  );
                })}
              </div>
              {pagos.size > 0 && (
                <div className="tq-pagos">
                  {[...pagos].map(([id, n]) => <span key={id}><Dueno p={estado.personajes.find((p) => p.id === id)} /> {primero(estado.personajes.find((p) => p.id === id)?.nombre)} cobra <Precio pc={n} /></span>)}
                </div>
              )}
              <Monedas pc={x.trueque?.pcJug ?? 0} editable={!esDm} etiqueta="Monedas que da el jugador" onCambiar={(n) => cambiar({ pcJug: n })} />
              {!esDm && (
                <label className="tq-paga">Paga con
                  <select value={x.pagaCon} onChange={(e) => cambiar({ pagaCon: e.target.value as Trato['pagaCon'] })}>
                    <option value="personaje">las monedas de {primero(pj?.nombre)}</option>
                    <option value="tesoro">la bolsa común</option>
                  </select>
                </label>
              )}
              <p className="tq-estado">{x.trueque?.aceptaJug ? `✓ ${primero(pj?.nombre)} acepta` : `… ${primero(pj?.nombre)} aún no acepta`}</p>
              {!esDm && <TiradasTienda t={t} />}
            </section>

            <section className="tq-col" aria-label="Inventario del jugador">
              <header><h3>{esDm ? `Inventario de ${primero(pj?.nombre)}` : 'Tu inventario'}</h3><small>{esDm ? 'lo ofrece su jugador' : 'clic: ofrecer'}</small></header>
              <Filtros valor={filtroI} onCambiar={setFiltroI} />
              <div className="tq-rejilla">
                {inventario.map((o) => {
                  const queda = o.cantidad - ofrecido(o.id);
                  return (
                    <CasillaRareza key={o.id} rareza={rarezaVisible(o, esDm)}>
                      <Ranura objeto={{ ...o, cantidad: queda }} extra={queda === 0 ? 'tq-agotado' : ''} etiqueta={o.nombre} onClick={() => ofrecer(o, 1)}
                        onPointerEnter={(ev: MouseEvent) => tip(o, ev.currentTarget, esDm ? 'Del inventario del jugador' : 'Clic: ofrecerlo', precioVentaPc(t, o))} onPointerLeave={tooltip.salir} />
                    </CasillaRareza>
                  );
                })}
              </div>
              {dinero && <div className="tq-monedas"><span>{x.pagaCon === 'tesoro' ? 'Bolsa común' : 'Lleva'}</span><Precio pc={valorPc(dinero)} /></div>}
            </section>
          </div>
        )}

        {x && !ayudado && (
          <footer className="tq-pie">
            <div className="tq-dif"><small>Diferencia</small><b>{vacio ? 'Aún no hay nada en las ofertas' : dif === 0 ? 'Las ofertas valen lo mismo' : <>El jugador ofrece <Precio pc={Math.abs(dif)} /> {dif > 0 ? 'más' : 'menos'}</>}</b></div>
            <span style={{ flex: 1 }} />
            {!esDm && conSueltos && <button type="button" className="btn sec" onClick={() => cambiar({ vende: x.vende.filter((v) => !sueltoDeOferta(estado.objetos.find((o) => o.id === v.objetoId), x.personajeId)) })}>Quitar lo que ya no llevas</button>}
            {!esDm && <button type="button" className="btn sec" onClick={() => void tirarPersuasion()}>Tirar Persuasión</button>}
            <button type="button" className="btn pri" disabled={!!yoAcepto || vacio || conSueltos} title={conSueltos ? 'En la oferta del jugador hay algo que ya no lleva: hay que quitarlo' : undefined} onClick={aceptar}>{yoAcepto ? 'Aceptado' : 'Aceptar el trato'}</button>
            <button type="button" className="btn sec" onClick={async () => { if (await preguntar({ titulo: '¿Cancelar el trueque?', texto: 'Cada uno se queda con lo suyo: nadie pierde nada.', confirmar: 'No hay trato', cancelar: 'Seguir tratando' })) hacerTiendas({ tipo: 'responder-trato', tratoId: x.id, respuesta: 'cancelar' }); }}>No hay trato</button>
            <small className="tq-nota">Si alguien cambia una oferta, se quitan las dos aceptaciones. Al aceptar los dos, todo cambia de manos a la vez.{x.trueque?.ayudas?.length ? ' Con objetos de compañeros, el trato lo cierra la web del Máster en cuanto aceptáis los dos.' : ''}</small>
          </footer>
        )}
    </>
  );
}

/**
 * Ayudar al trueque de un compañero (fase 5): lo que le pasas, a la izquierda (clic: retirar uno), y tu inventario, a
 * la derecha (clic: pasar uno, «Para el trato» o «Véndelo por mí»). Va en tu propia fila (ayudar-trueque); sigue
 * siendo tuyo hasta que se cierra el trato y, si se cancela, no pierdes nada.
 */
function Ayuda({ t, truequeId, de, pjId, onMiTrueque }: { t: Tienda; truequeId: string; de: string; pjId: string; onMiTrueque: () => void }) {
  const { estado, hacerTiendas } = useCofre();
  const tooltip = useTooltip();
  const [modo, setModo] = useState<ModoAyuda>('trato');
  const [filtro, setFiltro] = useState<CategoriaTienda | null>(null);
  const fila = (estado.tratos ?? []).find((x) => x.id === idAyuda(truequeId, pjId));
  const activo = (t.truecan ?? []).some((y) => y.truequeId === truequeId);
  const lineas = fila?.estado === 'propuesto' ? fila.ayuda?.lineas ?? [] : [];
  const quien = primero(estado.personajes.find((p) => p.id === de)?.nombre);
  const enviar = (l: LineaAyuda[]) => hacerTiendas({ tipo: 'ayudar-trueque', tiendaId: t.id, truequeId, personajeId: pjId, lineas: l });
  const pasado = (id: string) => lineas.filter((l) => l.objetoId === id).reduce((n, l) => n + l.cantidad, 0);
  const pasar = (o: Objeto) => {
    if (pasado(o.id) >= o.cantidad) return;
    const hay = lineas.find((l) => l.objetoId === o.id && l.modo === modo);
    enviar(hay ? lineas.map((l) => (l === hay ? { ...l, cantidad: l.cantidad + 1 } : l)) : [...lineas, { objetoId: o.id, cantidad: 1, modo }]);
  };
  const retirar = (l: LineaAyuda) => enviar(lineas.map((z) => (z === l ? { ...z, cantidad: z.cantidad - 1 } : z)).filter((z) => z.cantidad > 0));
  const mios = estado.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pjId && !o.dentroDe && !atrapado(o) && !(o.contenedor && estado.objetos.some((y) => y.dentroDe === o.id)));
  const inventario = mios.filter((o) => !filtro || categoriaTienda(o) === filtro);
  const vale = (m: ModoAyuda) => lineas.filter((l) => l.modo === m).reduce((n, l) => { const o = estado.objetos.find((y) => y.id === l.objetoId); return n + (o ? precioVentaPc(t, o) * l.cantidad : 0); }, 0);
  const tip = (o: Objeto, el: Element, ayuda: string) => tooltip.mostrar(o, el, { ayuda, extra: <div className="esc-tip-precio"><span>La tienda paga</span><Precio pc={precioVentaPc(t, o)} /></div> });

  if (!activo || (fila && fila.estado !== 'propuesto')) {
    return (
      <div className="tq-vacio">
        <p>{fila?.estado === 'cerrado' ? `¡Trato cerrado! Lo que pasaste a ${quien} ya es de la tienda${fila.precioPc ? ' y te han pagado lo vendido' : ''}.`
          : fila ? `El trueque de ${quien} ha terminado: no pierdes nada.` : `${quien} ya no está haciendo el trueque.`}</p>
        <button type="button" className="btn pri" onClick={onMiTrueque}>Tu trueque</button>
      </div>
    );
  }
  return (
    <div className="tq-zonas tq-ayudar">
      <section className="tq-col tq-oferta" aria-label={`Lo que pasas a ${quien}`}>
        <header><h3>Para {quien}</h3><small>lo que le pasas · clic: retirar uno</small></header>
        <div className="sum"><span>Para el trato</span><Precio pc={vale('trato')} /></div>
        <div className="tq-rejilla">
          {lineas.map((l) => (
            <CasillaAyuda key={`${l.objetoId}:${l.modo}`} y={{ ...l, personajeId: pjId }} estado={estado} onClick={() => retirar(l)} onLeave={tooltip.salir}
              onEnter={(o, el) => tip(o, el, `${l.modo === 'vende' ? 'Véndelo por mí: la tienda te lo paga a ti' : `Para el trato: cuenta en la oferta de ${quien}`} · clic: retirar uno`)} />
          ))}
        </div>
        <div className="sum"><span>La tienda te pagará</span><Precio pc={vale('vende')} /></div>
        <p className="tq-estado">Sigue siendo tuyo hasta que se cierre el trato. Si se cancela, no pierdes nada.</p>
        {lineas.length > 0 && <button type="button" className="btn sec" onClick={() => enviar([])}>Retirarlo todo</button>}
      </section>
      <section className="tq-col tq-ancha" aria-label="Tu inventario">
        <header><h3>Tu inventario</h3><small>clic: pasárselo a {quien}</small></header>
        <div className="tq-filtros" role="radiogroup" aria-label="Cómo lo pasas">
          <button type="button" role="radio" aria-checked={modo === 'trato'} className={`tn-chip ${modo === 'trato' ? 'on' : ''}`} onClick={() => setModo('trato')}>Para el trato</button>
          <button type="button" role="radio" aria-checked={modo === 'vende'} className={`tn-chip ${modo === 'vende' ? 'on' : ''}`} onClick={() => setModo('vende')}>Véndelo por mí</button>
          <small className="tq-modo">{modo === 'trato' ? `Se lo cedes a ${quien} para su oferta.` : 'La tienda lo compra y el dinero es para ti.'}</small>
        </div>
        <Filtros valor={filtro} onCambiar={setFiltro} />
        <div className="tq-rejilla">
          {inventario.map((o) => {
            const queda = o.cantidad - pasado(o.id);
            return <Ranura key={o.id} objeto={{ ...o, cantidad: queda }} extra={queda === 0 ? 'tq-agotado' : ''} etiqueta={o.nombre} onClick={() => pasar(o)}
              onPointerEnter={(ev: MouseEvent) => tip(o, ev.currentTarget, modo === 'trato' ? `Clic: pasárselo a ${quien} para el trato` : 'Clic: que lo venda por ti')} onPointerLeave={tooltip.salir} />;
          })}
        </div>
      </section>
    </div>
  );
}

/**
 * Avisos del trueque, estés donde estés: al Máster, cuando alguien abre uno (con «Ir al trueque»); al jugador, cuando
 * el Máster acepta y cuando se cierra o se cancela; a los compañeros, cuando alguien empieza uno (con «Ayudar») y
 * cuando se cierra o se cancela el trueque al que ayudan. Montado en App, junto al trato en directo.
 */
export function AvisoTrueque({ onIr }: { onIr: (tiendaId: string) => void }) {
  // Con los avisos, la animación del final de los tratos (ResumenTrueque.tsx), en las dos webs
  return <><VigiaResumenes /><AvisosTrueque onIr={onIr} /></>;
}

function AvisosTrueque({ onIr }: { onIr: (tiendaId: string) => void }) {
  const { estado, rol } = useCofre();
  const avisar = useAvisar();
  const esDm = rol?.tipo === 'dm';
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;

  // ── A los compañeros: alguien empieza un trueque (pueden ayudar); y cómo acaba el que ayudan ──
  const companeros = pjId ? (estado.tiendas ?? []).flatMap((t) => (t.truecan ?? []).filter((y) => y.personajeId !== pjId).map((y) => ({ ...y, tiendaId: t.id }))) : [];
  const vistosC = useRef<Set<string> | null>(null);
  if (!vistosC.current) vistosC.current = new Set(companeros.map((y) => y.truequeId));
  const [pideAyuda, setPideAyuda] = useState<{ truequeId: string; personajeId: string; tiendaId: string } | null>(null);
  useEffect(() => {
    for (const y of companeros) {
      if (vistosC.current!.has(y.truequeId)) continue;
      vistosC.current!.add(y.truequeId);
      setPideAyuda(y);
    }
    if (pideAyuda && !companeros.some((y) => y.truequeId === pideAyuda.truequeId)) setPideAyuda(null);
  });
  const ayudas = pjId ? (estado.tratos ?? []).filter((x) => x.ayuda && x.personajeId === pjId) : [];
  const vistasA = useRef<Map<string, string> | null>(null);
  if (!vistasA.current) vistasA.current = new Map(ayudas.map((x) => [x.id, x.estado]));
  useEffect(() => {
    for (const x of ayudas) {
      const antes = vistasA.current!.get(x.id);
      vistasA.current!.set(x.id, x.estado);
      if (antes === x.estado || x.estado === 'propuesto' || !x.ayuda?.lineas.length) continue;
      avisar(x.estado === 'cerrado' ? `Trato cerrado: lo que pasaste ya es de la tienda${x.precioPc ? ` y te han pagado ${textoPc(-x.precioPc)}` : ''}` : 'El trueque al que ayudabas ha terminado: no pierdes nada');
    }
  });
  const mios = (estado.tratos ?? []).filter((x) => x.trueque && (esDm || x.personajeId === pjId));
  const firma = (x: Trato) => `${x.estado}:${x.trueque?.aceptaDm ? 1 : 0}${x.trueque?.aceptaJug ? 1 : 0}`;
  const vistos = useRef<Map<string, string> | null>(null);
  if (!vistos.current) vistos.current = new Map(mios.map((x) => [x.id, firma(x)]));
  const [luego, setLuego] = useState<string[]>([]);
  const [nuevos, setNuevos] = useState<string[]>([]);
  useEffect(() => {
    for (const x of mios) {
      const antes = vistos.current!.get(x.id);
      const ahora = firma(x);
      if (antes === ahora) continue;
      vistos.current!.set(x.id, ahora);
      const t = (estado.tiendas ?? []).find((y) => y.id === x.tiendaId);
      const v = primero(t ? vendedorDe(estado, t)?.nombre : undefined);
      const pj = primero(estado.personajes.find((p) => p.id === x.personajeId)?.nombre);
      if (!antes && x.estado === 'propuesto') { if (esDm) { avisar(`${pj} quiere hacer un trueque en ${t?.nombre ?? 'una tienda'}`); setNuevos((l) => [...l, x.id]); } continue; }
      if (truequeSinUsar(x)) continue;
      if (x.estado === 'cerrado') avisar(esDm ? `Trueque cerrado con ${pj}` : `Trueque cerrado con ${v}: todo ha cambiado de manos`);
      else if (x.estado !== 'propuesto') avisar(esDm ? `${pj} ha cancelado el trueque` : 'El trueque se ha cancelado');
      // Que el otro acaba de aceptar (la firma es «estado:DJ», con 1 si acepta el Máster y el jugador)
      const [dmAntes, jugAntes] = [antes?.split(':')[1]?.[0] === '1', antes?.split(':')[1]?.[1] === '1'];
      if (!esDm && x.trueque?.aceptaDm && !dmAntes) avisar(`${v} acepta el trueque`);
      else if (esDm && x.trueque?.aceptaJug && !jugAntes) avisar(`${pj} acepta el trueque`);
    }
  });
  if (!esDm) {
    const ta = pideAyuda && (estado.tiendas ?? []).find((y) => y.id === pideAyuda.tiendaId);
    // Ya ayudando (tiene su fila de ayuda en ese trueque), el aviso sobra
    if (!pideAyuda || !ta || ayudas.some((x) => x.ayuda?.truequeId === pideAyuda.truequeId)) return null;
    const quien = primero(estado.personajes.find((p) => p.id === pideAyuda.personajeId)?.nombre);
    return (
      <Capa>
        <aside className="panel ti-directo ti-puerta" role="status" aria-label="Trueque de un compañero">
          <Esquinas />
          <header>
            <span className="ti-directo-cara"><Icono d={UI.cofre} /></span>
            <div><h2>{quien} está haciendo un trueque</h2><small>{ta.nombre} · puedes pasarle objetos</small></div>
          </header>
          <div className="ti-botones">
            <button type="button" className="btn pri" onClick={() => { setPideAyuda(null); onIr(ta.id); }}>Ayudar</button>
            <button type="button" className="btn sec" onClick={() => setPideAyuda(null)}>Luego</button>
          </div>
        </aside>
      </Capa>
    );
  }
  const x = mios.find((y) => y.estado === 'propuesto' && nuevos.includes(y.id) && !luego.includes(y.id));
  if (!x) return null;
  const t = (estado.tiendas ?? []).find((y) => y.id === x.tiendaId);
  const pj = primero(estado.personajes.find((p) => p.id === x.personajeId)?.nombre);
  return (
    <Capa>
      <aside className="panel ti-directo ti-puerta" role="status" aria-label="Trueque nuevo">
        <Esquinas />
        <header>
          <span className="ti-directo-cara"><Icono d={UI.cofre} /></span>
          <div><h2>{pj} quiere hacer un trueque</h2><small>{t?.nombre}</small></div>
        </header>
        <div className="ti-botones">
          <button type="button" className="btn pri" onClick={() => { setLuego((l) => [...l, x.id]); if (t) onIr(t.id); }}>Ir al trueque</button>
          <button type="button" className="btn sec" onClick={() => setLuego((l) => [...l, x.id])}>Luego</button>
        </div>
      </aside>
    </Capa>
  );
}

/**
 * La web del Máster pone al día los trueques (sincronizar-trueques): quién trata en cada tienda, las ayudas de los
 * compañeros y el cierre de los que llevan ayudas. Montado en App en las dos webs (cofre y Mesa), como los cofres: el
 * Máster puede estar en cualquiera. Una vez por estado, para no repetir mientras llega. También repone las tiendas al
 * empezar un día nuevo del reloj (reponer-tiendas).
 */
export function SincronizarTrueques() {
  const { estado, rol, hacerTiendas } = useCofre();
  const esDm = rol?.tipo === 'dm';
  // Con dos ventanas abiertas, solo una
  const principal = useVentanaPrincipal();
  const sincronizado = useRef<Estado | null>(null);
  useEffect(() => {
    if (!esDm || !principal || sincronizado.current === estado) return;
    sincronizado.current = estado;
    if (sincronizarTrueques(estado, 0) !== estado || truequesPorCerrar(estado).length) hacerTiendas({ tipo: 'sincronizar-trueques' });
    // Día nuevo en el reloj: se reponen los artículos con reposición diaria
    const dia = leerReloj(segundosDe(estado)).dia;
    if (tocaReponer(estado.tiendas, dia)) hacerTiendas({ tipo: 'reponer-tiendas', dia });
  }, [esDm, principal, estado, hacerTiendas]);
  return <></>;
}
