// El escaparate de una tienda (fase 2; hoja diseno/Tiendas.dc.html, tableros 1-3). Entrar en la tienda como de verdad:
// el vendedor tras la barra, las zonas de la escena que enseñan cada categoría, el género con su precio ya con la
// reputación de la ciudad y la bolsa de quien juega. Clic elige un objeto, Ctrl+clic elige varios y «Comprar» los
// compra al precio marcado, sin esperar al Máster (accionesTiendas: responder-trato «comprar»). Para regatear o vender,
// la pestaña del trueque. El Máster ve lo mismo, con sus botones para editarla o abrirla y cerrarla.
import { useMemo, useState, type MouseEvent } from 'react';
import { norm } from '../../domain/texto';
import {
  categoriaTienda, CATEGORIAS_TIENDA, cdDeLlamada, llamadaDe, NOMBRE_CATEGORIA, NOMBRE_REPUTACION, pctTienda, precioConPct, pcDePo, reputacionEn, trastiendaDe, vendedorDe,
  type Articulo, type CategoriaTienda, type Tienda, type Trato,
} from '../../domain/tiendas';
import { NOMBRE_HAB } from '../../domain/catalogo';
import type { Habilidad, Monedas, Objeto } from '../../domain/tipos';
import { valorPc } from '../../domain/monedas';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { UI } from '../iconos';
import { Esquinas, Icono, Moneda, Ranura } from '../piezas';
import { useTooltip } from '../Tooltip';
import { Escena, nombreZona, type Zona } from './Escena';

/** Un precio en monedas de oro, plata y cobre, con su icono y la cifra en Alegreya. */
export function Precio({ pc, tam = 14, className = '' }: { pc: number; tam?: number; className?: string }) {
  const n = Math.max(0, Math.round(pc));
  const partes = ([['po', Math.floor(n / 100)], ['pp', Math.floor((n % 100) / 10)], ['pc', n % 10]] as [keyof Monedas, number][]).filter(([, v]) => v > 0);
  return (
    <span className={`esc-precio ${className}`} aria-label={partes.length ? partes.map(([k, v]) => `${v} ${k}`).join(' ') : 'gratis'}>
      {(partes.length ? partes : [['po', 0] as [keyof Monedas, number]]).map(([k, v]) => <span key={k}><b>{v}</b><Moneda k={k} tam={tam} titulo={false} /></span>)}
    </span>
  );
}

/** Un artículo como si fuera un objeto, para su ranura y su ficha flotante. */
const comoObjeto = (a: Articulo): Objeto => ({ ...(a.datos as Objeto), id: `art:${a.id}`, cantidad: 1, propietario: { tipo: 'alijo' }, equipadoEn: null });

export function Escaparate({ t, onCerrar, onEditar, onTrueque }: { t: Tienda; onCerrar: () => void; onEditar: () => void; onTrueque: () => void }) {
  const { estado, rol, hacerTiendas, hacerConocidos } = useCofre();
  const avisar = useAvisar();
  const tooltip = useTooltip();
  useEscape(onCerrar);
  const esDm = rol?.tipo === 'dm';
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const pj = estado.personajes.find((p) => p.id === pjId);
  const diseno = t.diseno ?? 'taller';
  const vendedor = vendedorDe(estado, t);
  const pct = pctTienda(estado, t);
  const nivel = reputacionEn(estado, t.ciudad);
  // La trastienda solo llega al jugador cuando está abierta; el Máster la tiene siempre
  const tras = trastiendaDe(estado.tiendas ?? [], t);
  const trasVisible = !!tras && (esDm || !!tras.abierta);

  const porZona = useMemo(() => {
    const m = Object.fromEntries(CATEGORIAS_TIENDA.map((c) => [c, [] as Articulo[]])) as Record<CategoriaTienda, Articulo[]>;
    for (const a of t.articulos) m[categoriaTienda(a.datos)].push(a);
    return m;
  }, [t.articulos]);
  const cuantos = Object.fromEntries(CATEGORIAS_TIENDA.map((c) => [c, porZona[c].filter((a) => a.quedan !== 0).length])) as Record<CategoriaTienda, number>;
  const primera = CATEGORIAS_TIENDA.find((c) => cuantos[c] > 0) ?? null;
  const [zona, setZona] = useState<Zona | null>(primera);
  const activa = zona === 'trastienda' && !trasVisible ? primera : zona && zona !== 'trastienda' && !porZona[zona].length ? primera : zona;
  const lista: Articulo[] = activa === 'trastienda' ? tras?.articulos ?? [] : activa ? porZona[activa] : [];
  const deTienda = activa === 'trastienda' && tras ? tras : t;

  const [sel, setSel] = useState<string[]>([]);
  const [cant, setCant] = useState(1);
  const [pagaCon, setPagaCon] = useState<Trato['pagaCon']>('personaje');
  const elegidos = lista.filter((a) => sel.includes(a.id));
  const unidades = () => (elegidos.length === 1 ? cant : 1);
  const total = elegidos.reduce((s, a) => s + precioConPct(a.precioPo, pct) * unidades(), 0);
  const dinero = pagaCon === 'tesoro' ? estado.party.tesoro : pj?.monedas;
  const alcanza = !dinero || valorPc(dinero) >= total;
  const maxCant = elegidos.length === 1 && elegidos[0].quedan != null ? elegidos[0].quedan : 99;

  const cambiarZona = (z: Zona) => {
    if (z === 'trastienda' && !trasVisible) {
      // Cerrada: se llama a la puerta y el Máster decide (PuertaTrastienda.tsx)
      if (!pj) { avisar('Elige tu personaje para llamar'); return; }
      if (llamadaDe(estado.tratos ?? [], t.id, pj.id)) { avisar('Ya has llamado: espera al Máster'); return; }
      if (!hacerTiendas({ tipo: 'pedir-trastienda', tratoId: crypto.randomUUID(), tiendaId: t.id, personajeId: pj.id })) avisar(`Llamas a la puerta: ${vendedor?.nombre.split(' ')[0] ?? 'el vendedor'} lo pensará`);
      return;
    }
    setZona(z); setSel([]); setCant(1);
  };
  const elegir = (a: Articulo, ev: MouseEvent) => {
    if (a.quedan === 0) return;
    setCant(1);
    if (ev.ctrlKey || ev.metaKey) setSel((s) => (s.includes(a.id) ? s.filter((x) => x !== a.id) : [...s, a.id]));
    else setSel((s) => (s.length === 1 && s[0] === a.id ? [] : [a.id]));
  };
  const comprar = () => {
    if (!pj || !elegidos.length) return;
    const motivo = hacerTiendas({ tipo: 'responder-trato', tratoId: crypto.randomUUID(), respuesta: 'comprar', comprar: { tiendaId: deTienda.id, personajeId: pj.id, pagaCon, compra: elegidos.map((a) => ({ articuloId: a.id, cantidad: unidades() })) } });
    if (!motivo) { avisar(`Comprado: ${elegidos.map((a) => a.datos.nombre).join(', ')}`); setSel([]); setCant(1); }
  };

  // «Añadir a personajes conocidos», sin duplicar (mismo nombre o el PNJ del registro de las tiendas de antes)
  const yaConocido = !!vendedor && (estado.conocidos ?? []).some((c) => c.id === t.vendedorId || norm(c.nombre) === norm(vendedor.nombre));
  const conocer = () => {
    if (!vendedor || yaConocido) return;
    const motivo = hacerConocidos({ tipo: 'crear-conocido', conocidoId: crypto.randomUUID(), datos: { nombre: vendedor.nombre, ...(vendedor.imagenUrl ? { imagenUrl: vendedor.imagenUrl } : {}), ...(vendedor.oficio ? { cargo: vendedor.oficio } : {}), ...(t.ciudad ? { region: t.ciudad } : {}) } });
    if (!motivo) avisar(`${vendedor.nombre} está en «Personajes conocidos»`);
  };

  const tip = (a: Articulo, el: Element) => tooltip.mostrar(comoObjeto(a), el, {
    ayuda: esDm ? 'Así lo ven los jugadores' : 'Clic: elegir · Ctrl+clic: elegir varios',
    extra: (
      <div className="esc-tip-precio">
        <span>{a.quedan == null ? 'Sin límite' : a.quedan ? `Quedan ${a.quedan}` : 'Agotado'}</span>
        <span>{pct !== 0 && <s><Precio pc={pcDePo(a.precioPo)} tam={12} /></s>}<Precio pc={precioConPct(a.precioPo, pct)} /></span>
        {pct !== 0 && <small className={pct < 0 ? 'bien' : 'mal'}>{pct < 0 ? `Descuento: ${NOMBRE_REPUTACION[nivel].toLocaleLowerCase('es')} ${pct} %` : `Recargo: ${NOMBRE_REPUTACION[nivel].toLocaleLowerCase('es')} +${pct} %`}</small>}
      </div>
    ),
  });
  const llamando = pj ? llamadaDe(estado.tratos ?? [], t.id, pj.id) : undefined;
  const textoPuerta = tras?.abierta ? 'abierta' : llamando ? 'has llamado' : t.requisito?.tipo === 'reputacion' ? `cerrada · desde ${NOMBRE_REPUTACION[t.requisito.nivel]}` : t.requisito?.tipo === 'tirada' ? `cerrada · tirada de ${NOMBRE_HAB[t.requisito.habilidad as Habilidad] ?? t.requisito.habilidad}${esDm ? ` CD ${cdDeLlamada(estado.tiendas ?? [], t, {})}` : ''}` : 'cerrada';
  const mios = pj ? estado.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj.id && !o.dentroDe) : [];

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="esc-t" className={`panel dialogo esc esc-${diseno}`}>
        <Esquinas />
        <header className="esc-cab">
          <h2 id="esc-t">{t.nombre}</h2>
          {t.ciudad && <span className="esc-ciudad">{t.ciudad}</span>}
          <span style={{ flex: 1 }} />
          {t.ciudad && <span className={`esc-rep r-${nivel}`} title="La reputación es de la ciudad: todas sus tiendas la comparten">Reputación en {t.ciudad}: {NOMBRE_REPUTACION[nivel]} <b>{pct > 0 ? '+' : ''}{pct} %</b></span>}
          {esDm && tras && <button type="button" className="btn sec" onClick={() => hacerTiendas({ tipo: 'abrir-trastienda', tiendaId: t.id, abierta: !tras.abierta })}>{tras.abierta ? 'Cerrar la trastienda' : 'Abrir la trastienda'}</button>}
          {esDm && <button type="button" className="btn sec" onClick={() => hacerTiendas({ tipo: 'guardar-tienda', tiendaId: t.id, datos: { ...t, abierta: !t.abierta } })}>{t.abierta ? 'Cerrar la tienda' : 'Abrir la tienda'}</button>}
          {esDm && <button type="button" className="btn sec" onClick={onEditar}><Icono d={UI.lapiz} size={16} /> Editar</button>}
          <button type="button" className="ibtn" aria-label="Salir de la tienda" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>

        <div className="esc-zona-escena">
          <Escena diseno={diseno} vendedor={vendedor} cuantos={cuantos} activa={activa} trastienda={tras || t.conTrastienda ? { texto: textoPuerta } : undefined} onZona={cambiarZona} />
        </div>

        <section className="esc-vendedor" aria-label="El vendedor">
          <div className="esc-retrato">
            <span className="esc-cara">{vendedor?.imagenUrl ? <img src={vendedor.imagenUrl} alt="" /> : <b>{(vendedor?.nombre ?? '?').split(/\s+/).slice(0, 2).map((p) => p[0]).join('')}</b>}</span>
            {vendedor && <button type="button" className={`esc-conocer ${yaConocido ? 'on' : ''}`} disabled={yaConocido} onClick={conocer}>{yaConocido ? '✓ Ya lo conocéis' : '＋ Añadir a personajes conocidos'}</button>}
          </div>
          <div className="esc-dice">
            <h3>{vendedor?.nombre ?? 'Sin vendedor'}{vendedor?.oficio && <small>{vendedor.oficio}</small>}</h3>
            {t.frase ? <p className="esc-bocadillo">{t.frase}</p> : <p className="esc-bocadillo vacio">«…»</p>}
            {!t.abierta && esDm && <small className="esc-aviso">Cerrada: los jugadores no la ven hasta que la abras.</small>}
          </div>
        </section>

        <section className="esc-genero" aria-label="Lo que se vende aquí">
          <header>
            <h3>{activa === 'trastienda' ? 'Trastienda' : activa ? nombreZona(diseno, activa) : 'Nada a la venta'}</h3>
            <small>{activa === 'trastienda' ? (tras?.abierta ? 'abierta para la party' : 'cerrada: solo la ves tú') : activa ? NOMBRE_CATEGORIA[activa].toLocaleLowerCase('es') : ''}</small>
          </header>
          {lista.length === 0 ? <p className="esc-vacio">{activa ? 'No queda nada aquí.' : 'Esta tienda aún no vende nada.'}</p> : (
            <div className="esc-rejilla" role="listbox" aria-label="Género" aria-multiselectable="true">
              {lista.map((a) => {
                const on = sel.includes(a.id);
                return (
                  <div key={a.id} className={`esc-art ${a.quedan === 0 ? 'agotado' : ''}`}>
                    <Ranura objeto={comoObjeto(a)} extra={on ? 'on' : ''} role="option" aria-selected={on} etiqueta={`${a.datos.nombre}${a.quedan === 0 ? ', agotado' : ''}`}
                      onClick={(ev: MouseEvent) => elegir(a, ev)} onPointerEnter={(ev: MouseEvent) => tip(a, ev.currentTarget)} onPointerLeave={tooltip.salir}>
                      {a.quedan != null && <span className="qty">{a.quedan}</span>}
                    </Ranura>
                    <Precio pc={precioConPct(a.precioPo, pct)} tam={12} className={pct < 0 ? 'bien' : pct > 0 ? 'mal' : ''} />
                  </div>
                );
              })}
            </div>
          )}
          <div className="esc-compra">
            {esDm ? <span className="esc-nota">Así lo ven los jugadores: eligen y compran al precio marcado.</span> : !pj ? <span className="esc-nota">Elige tu personaje para comprar.</span> : (
              <>
                <span className="esc-elegido">{elegidos.length > 1 ? `${elegidos.length} objetos elegidos` : elegidos[0]?.datos.nombre ?? 'Elige algo (Ctrl+clic: varios)'}</span>
                {elegidos.length === 1 && (
                  <span className="esc-cant">
                    <button type="button" className="ibtn" aria-label="Uno menos" disabled={cant <= 1} onClick={() => setCant((c) => c - 1)}><Icono d={UI.menos} size={14} /></button>
                    <b>{cant}</b>
                    <button type="button" className="ibtn" aria-label="Uno más" disabled={cant >= maxCant} onClick={() => setCant((c) => c + 1)}><Icono d={UI.mas} size={14} /></button>
                  </span>
                )}
                {elegidos.length > 0 && <Precio pc={total} />}
                <span style={{ flex: 1 }} />
                <select aria-label="Con qué pagas" value={pagaCon} onChange={(e) => setPagaCon(e.target.value as Trato['pagaCon'])}>
                  <option value="personaje">Monedas de {pj.nombre.split(' ')[0]}</option>
                  <option value="tesoro">Bolsa común</option>
                </select>
                <button type="button" className="btn pri" disabled={!elegidos.length || !alcanza} title={alcanza ? undefined : 'No llega el dinero'} onClick={comprar}>Comprar</button>
              </>
            )}
          </div>
        </section>

        <section className="esc-bolsa" aria-label={pj ? `La bolsa de ${pj.nombre}` : 'Tratos'}>
          {pj ? (
            <>
              <header><h3>Tu bolsa · {pj.nombre.split(' ')[0]}</h3><Precio pc={valorPc(pj.monedas)} /></header>
              <div className="esc-mios">
                {mios.map((o) => <Ranura key={o.id} objeto={o} onPointerEnter={(ev: MouseEvent) => tooltip.mostrar(o, ev.currentTarget, { ayuda: 'Para vender, ábrelo en el trueque' })} onPointerLeave={tooltip.salir} />)}
                {mios.length === 0 && <p className="esc-vacio">No llevas nada.</p>}
              </div>
            </>
          ) : (
            <>
              <header><h3>Vista del Máster</h3></header>
              <p className="esc-nota">{t.articulos.length} objetos en los estantes{tras ? ` · ${tras.articulos.length} en la trastienda (${tras.abierta ? 'abierta' : 'cerrada'})` : ''}. Los tratos y el regateo, en el trueque.</p>
            </>
          )}
        </section>

        <button type="button" className="esc-pestana" onClick={onTrueque} aria-label="Abrir el trueque">
          <Icono d={UI.cofre} size={18} /><span>Trueque</span>
        </button>
      </section>
    </Capa>
  );
}
