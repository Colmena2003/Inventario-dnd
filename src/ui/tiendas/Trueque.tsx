// El trueque (fase 4; hoja diseno/Tiendas.dc.html, tablero 5). Cuatro rejillas anchas de izquierda a derecha:
// existencias de la tienda, oferta del Máster, oferta del jugador e inventario del jugador. Los dos ofrecen objetos y
// monedas; encima de cada oferta se suma lo que vale. Clic en las existencias pide un objeto (va a la oferta del Máster)
// y clic en el inventario lo ofrece; clic en una oferta lo quita. El trato se cierra cuando aceptan los dos y, si cambia
// una oferta, se anulan las aceptaciones (accionesTiendas.ts: abrir-trueque, cambiar-trueque, responder-trato).
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { estiloDe, tirar, type Tirada } from '../../domain/dados';
import { hoja } from '../../domain/hoja';
import { valorPc } from '../../domain/monedas';
import { atrapado } from '../../domain/reglas';
import {
  categoriaTienda, CATEGORIAS_TIENDA, NOMBRE_REPUTACION, pctTienda, precioConPct, precioVentaPc, reputacionEn, valorTrueque, vendedorDe,
  type Articulo, type CategoriaTienda, type Tienda, type Trato,
} from '../../domain/tiendas';
import type { Objeto } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { UI } from '../iconos';
import { Esquinas, Icono, Ranura } from '../piezas';
import { useTooltip } from '../Tooltip';
import { Precio } from './Escaparate';

const comoObjeto = (a: Articulo, cantidad = 1): Objeto => ({ ...(a.datos as Objeto), id: `art:${a.id}`, cantidad, propietario: { tipo: 'alijo' }, equipadoEn: null });
const primero = (n?: string) => n?.split(' ')[0] ?? 'Alguien';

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
  useEscape(onCerrar);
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

  // El jugador empieza su trueque al entrar (uno por tienda); el Máster entra en los que haya
  const empezado = useRef(false);
  const empezar = () => { if (pjId) hacerTiendas({ tipo: 'abrir-trueque', tratoId: crypto.randomUUID(), tiendaId: t.id, personajeId: pjId }); };
  useEffect(() => {
    // Solo al entrar: si ya había uno, se sigue con ese; al cerrarse, no se abre otro solo («Otro trueque»)
    if (empezado.current || esDm || !pjId) return;
    empezado.current = true;
    if (!abiertos.length) empezar();
  });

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
    cambiar({ vende: sumar(x.vende, (v) => v.objetoId === o.id, { objetoId: o.id, cantidad: 1 }, d) });
  };

  const mios = pj ? estado.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj.id && !o.dentroDe && !atrapado(o) && !(o.contenedor && estado.objetos.some((y) => y.dentroDe === o.id))) : [];
  const valor = x ? valorTrueque(t, estado.objetos, x, pct) : { dm: 0, jugador: 0 };
  const yoAcepto = x ? (esDm ? x.trueque?.aceptaDm : x.trueque?.aceptaJug) : false;
  const dinero = x?.pagaCon === 'tesoro' ? estado.party.tesoro : pj?.monedas;
  const tip = (o: Objeto, el: Element, ayuda: string, precio?: number) => tooltip.mostrar(o, el, { ayuda, ...(precio != null ? { extra: <div className="esc-tip-precio"><span>{ayuda.startsWith('Clic: ofrecer') || ayuda.startsWith('Clic: quitar de tu') ? 'La tienda paga' : 'Precio'}</span><Precio pc={precio} /></div> } : {}) });
  const tirarPersuasion = async () => {
    if (!pj) return;
    const tr: Tirada = { id: crypto.randomUUID(), fecha: Date.now(), quien: pj.id, nombre: primero(pj.nombre), estilo: estiloDe(pj), dados: tirar({ d20: 1 }), modificador: hoja(estado, pj).habilidades.persuasion.total, motivo: `Persuasión · regatear en ${t.nombre}` };
    await tirarYAnotar(tr);
  };

  const existencias = t.articulos.filter((a) => !filtroT || categoriaTienda(a.datos) === filtroT);
  const inventario = mios.filter((o) => !filtroI || categoriaTienda(o) === filtroI);
  const dif = valor.jugador - valor.dm;

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="tq-t" className="panel dialogo esc tq">
        <Esquinas />
        <header className="esc-cab">
          <h2 id="tq-t">Trueque con {vendedor?.nombre ?? t.nombre}</h2>
          <span className="esc-ciudad">{t.nombre}{t.ciudad ? ` · ${t.ciudad}` : ''}</span>
          {t.ciudad && <span className={`esc-rep r-${nivel}`}>{NOMBRE_REPUTACION[nivel]} <b>{pct > 0 ? '+' : ''}{pct} %</b></span>}
          <span style={{ flex: 1 }} />
          {esDm && abiertos.length > 1 && (
            <span className="tq-quien" role="radiogroup" aria-label="Con quién">
              {abiertos.map((y) => <button key={y.id} type="button" role="radio" aria-checked={y.id === x?.id} className={`tn-chip ${y.id === x?.id ? 'on' : ''}`} onClick={() => setElegido(y.id)}>{primero(estado.personajes.find((p) => p.id === y.personajeId)?.nombre)}</button>)}
            </span>
          )}
          <button type="button" className="btn sec" onClick={onVolver}>Volver al escaparate</button>
          <button type="button" className="ibtn" aria-label="Salir de la tienda" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>

        {!x ? (
          <div className="tq-vacio">
            {terminado ? <p>{terminado.estado === 'cerrado' ? '¡Trato cerrado! Todo ha cambiado de manos.' : 'El trueque se ha cancelado.'}</p>
              : <p>{esDm ? 'Nadie está haciendo un trueque en esta tienda.' : 'Preparando el trueque…'}</p>}
            {!esDm && pjId && terminado && <button type="button" className="btn pri" onClick={() => { setUltimo(null); empezar(); }}>Otro trueque</button>}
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
                    <Ranura key={a.id} objeto={comoObjeto(a, quedan ?? 1)} extra={quedan === 0 ? 'tq-agotado' : ''} etiqueta={a.datos.nombre}
                      onClick={() => pedir(a, 1)} onPointerEnter={(ev: MouseEvent) => tip(comoObjeto(a), ev.currentTarget, 'Clic: pedirlo (va a la oferta del Máster)', precioConPct(a.precioPo, pct))} onPointerLeave={tooltip.salir} />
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
                  return a ? <Ranura key={c.articuloId} objeto={comoObjeto(a, c.cantidad)} etiqueta={`${a.datos.nombre} ×${c.cantidad}`} onClick={() => pedir(a, -1)}
                    onPointerEnter={(ev: MouseEvent) => tip(comoObjeto(a), ev.currentTarget, 'Clic: quitar uno de la oferta', precioConPct(a.precioPo, pct))} onPointerLeave={tooltip.salir} /> : null;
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
                  return o ? <Ranura key={v.objetoId} objeto={{ ...o, cantidad: v.cantidad }} etiqueta={`${o.nombre} ×${v.cantidad}`} onClick={() => ofrecer(o, -1)}
                    onPointerEnter={(ev: MouseEvent) => tip(o, ev.currentTarget, esDm ? 'Lo ofrece el jugador' : 'Clic: quitar de tu oferta', precioVentaPc(t, o))} onPointerLeave={tooltip.salir} /> : null;
                })}
              </div>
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
            </section>

            <section className="tq-col" aria-label="Inventario del jugador">
              <header><h3>{esDm ? `Inventario de ${primero(pj?.nombre)}` : 'Tu inventario'}</h3><small>{esDm ? 'lo ofrece su jugador' : 'clic: ofrecer'}</small></header>
              <Filtros valor={filtroI} onCambiar={setFiltroI} />
              <div className="tq-rejilla">
                {inventario.map((o) => {
                  const queda = o.cantidad - ofrecido(o.id);
                  return <Ranura key={o.id} objeto={{ ...o, cantidad: queda }} extra={queda === 0 ? 'tq-agotado' : ''} etiqueta={o.nombre} onClick={() => ofrecer(o, 1)}
                    onPointerEnter={(ev: MouseEvent) => tip(o, ev.currentTarget, esDm ? 'Del inventario del jugador' : 'Clic: ofrecerlo', precioVentaPc(t, o))} onPointerLeave={tooltip.salir} />;
                })}
              </div>
              {dinero && <div className="tq-monedas"><span>{x.pagaCon === 'tesoro' ? 'Bolsa común' : 'Lleva'}</span><Precio pc={valorPc(dinero)} /></div>}
            </section>
          </div>
        )}

        {x && (
          <footer className="tq-pie">
            <div className="tq-dif"><small>Diferencia</small><b>{dif === 0 ? 'Las ofertas valen lo mismo' : <>El jugador ofrece <Precio pc={Math.abs(dif)} /> {dif > 0 ? 'más' : 'menos'}</>}</b></div>
            <span style={{ flex: 1 }} />
            {!esDm && <button type="button" className="btn sec" onClick={() => void tirarPersuasion()}>Tirar Persuasión</button>}
            <button type="button" className="btn pri" disabled={!!yoAcepto} onClick={() => hacerTiendas({ tipo: 'responder-trato', tratoId: x.id, respuesta: 'aceptar' })}>{yoAcepto ? 'Aceptado' : 'Aceptar el trato'}</button>
            <button type="button" className="btn sec" onClick={() => { if (confirm('¿Cancelar el trueque? Nadie pierde nada.')) hacerTiendas({ tipo: 'responder-trato', tratoId: x.id, respuesta: 'cancelar' }); }}>No hay trato</button>
            <small className="tq-nota">Si alguien cambia una oferta, se quitan las dos aceptaciones. Al aceptar los dos, todo cambia de manos a la vez.</small>
          </footer>
        )}
      </section>
    </Capa>
  );
}

/**
 * Avisos del trueque, estés donde estés: al Máster, cuando alguien abre uno (con «Ir al trueque»); al jugador, cuando
 * el Máster acepta y cuando se cierra o se cancela. Montado en App, junto al trato en directo.
 */
export function AvisoTrueque({ onIr }: { onIr: (tiendaId: string) => void }) {
  const { estado, rol } = useCofre();
  const avisar = useAvisar();
  const esDm = rol?.tipo === 'dm';
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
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
      if (x.estado === 'cerrado') avisar(esDm ? `Trueque cerrado con ${pj}` : `Trueque cerrado con ${v}: todo ha cambiado de manos`);
      else if (x.estado !== 'propuesto') avisar(esDm ? `${pj} ha cancelado el trueque` : 'El trueque se ha cancelado');
      // Que el otro acaba de aceptar (la firma es «estado:DJ», con 1 si acepta el Máster y el jugador)
      const [dmAntes, jugAntes] = [antes?.split(':')[1]?.[0] === '1', antes?.split(':')[1]?.[1] === '1'];
      if (!esDm && x.trueque?.aceptaDm && !dmAntes) avisar(`${v} acepta el trueque`);
      else if (esDm && x.trueque?.aceptaJug && !jugAntes) avisar(`${pj} acepta el trueque`);
    }
  });
  if (!esDm) return null;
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
