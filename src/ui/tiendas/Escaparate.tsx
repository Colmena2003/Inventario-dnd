// El escaparate de una tienda (fase 2; hoja diseno/Tiendas.dc.html, tableros 1-3; rediseño 2026-12-21). Arriba, la escena
// de la tienda en pequeño (sus zonas siguen llevando a cada categoría); debajo, pestañas de categoría con cuántos hay,
// búsqueda y orden, y el género en tarjetas con nombre, rareza, existencias y precio ya con la reputación de la ciudad.
// Un clic mete el objeto en la cesta (a la derecha, con el vendedor); allí se cambian las cantidades, se ve el total y lo
// que queda en la bolsa, y «Comprar» lo compra al precio marcado sin esperar al Máster (accionesTiendas: responder-trato
// «comprar»). Para regatear o vender, la pestaña «Trueque» de la cabecera. El Máster ve lo mismo, con sus botones.
import { ESPECTADOR } from '../../domain/acciones';
import { useEffect, useMemo, useState } from 'react';
import { norm } from '../../domain/texto';
import {
  categoriaTienda, CATEGORIAS_TIENDA, cdDeLlamada, llamadaDe, NOMBRE_CATEGORIA, NOMBRE_REPUTACION, pctPara, pctTienda, precioConPct, rebajasDe, pcDePo, reputacionEn, trastiendaDe, vendedorDe,
  type Articulo, type CategoriaTienda, type Servicio, type Tienda, type Trato,
} from '../../domain/tiendas';
import { NOMBRE_HAB } from '../../domain/catalogo';
import { lineasVivas, maxDeArticulo, ponerEnCesta, totalCesta, type LineaCesta } from '../../domain/cestaTienda';
import { CLASE_RAREZA, fmtNum } from '../../domain/reglas';
import type { Habilidad, Monedas, Objeto } from '../../domain/tipos';
import { valorPc } from '../../domain/monedas';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { UI } from '../iconos';
import { CANDADO, Icono, Moneda, Ranura } from '../piezas';
import { useTooltip } from '../Tooltip';
import { Escena, nombreZona, type Zona } from './Escena';
import { Imagen } from '../Imagen';
import { resumenTrato } from '../../domain/resumenTrato';
import { mostrarResumen } from './ResumenTrueque';
import { EtiquetaRareza } from './RarezaTienda';
import { TiradasTienda } from './TiradasTienda';
import { CrearObjetoTienda } from './CrearObjetoTienda';

/** Un precio en monedas de oro, plata y cobre, con su icono y la cifra en Alegreya. */
export function Precio({ pc, tam = 14, className = '' }: { pc: number; tam?: number; className?: string }) {
  const n = Math.max(0, Math.round(pc));
  const partes = ([['po', Math.floor(n / 100)], ['pp', Math.floor((n % 100) / 10)], ['pc', n % 10]] as [keyof Monedas, number][]).filter(([, v]) => v > 0);
  return (
    <span className={`esc-precio ${className}`} aria-label={partes.length ? partes.map(([k, v]) => `${v} ${k}`).join(' ') : 'gratis'}>
      {(partes.length ? partes : [['po', 0] as [keyof Monedas, number]]).map(([k, v]) => <span key={k}><b>{fmtNum(v)}</b><Moneda k={k} tam={tam} titulo={false} /></span>)}
    </span>
  );
}

/** Un artículo como si fuera un objeto, para su ranura y su ficha flotante. */
const comoObjeto = (a: Articulo): Objeto => ({ ...(a.datos as Objeto), id: `art:${a.id}`, cantidad: 1, propietario: { tipo: 'alijo' }, equipadoEn: null });

/** Las dos caras de una tienda, en la cabecera del escaparate y del trueque: comprar a precio marcado o tratar. */
export function PestanasTienda({ en, onEscaparate, onTrueque }: { en: 'escaparate' | 'trueque'; onEscaparate: () => void; onTrueque: () => void }) {
  return (
    <nav className="esc-caras-tienda" aria-label="Qué hacer en la tienda">
      <button type="button" aria-current={en === 'escaparate' ? 'page' : undefined} className={en === 'escaparate' ? 'on' : ''} onClick={onEscaparate}>
        <Icono d={UI.cofre} size={16} /><span>Escaparate<small>Comprar a precio marcado</small></span>
      </button>
      <button type="button" aria-current={en === 'trueque' ? 'page' : undefined} className={en === 'trueque' ? 'on' : ''} onClick={onTrueque}>
        <Icono d={UI.mano} size={16} /><span>Trueque<small>Regatear y vender</small></span>
      </button>
    </nav>
  );
}

type Pestana = CategoriaTienda | 'todo' | 'trastienda';
type Orden = 'categoria' | 'barato' | 'caro' | 'nombre';

/** El tipo del artículo (la rareza va aparte, en su etiqueta). */
const tipoDe = (a: Articulo) => {
  const d = a.datos as Partial<Objeto>;
  return d.subtipo || d.categoria || '';
};

export function Escaparate({ t, onCerrar, onEditar, onTrueque }: { t: Tienda; onCerrar: () => void; onEditar: () => void; onTrueque: () => void }) {
  const { estado, rol, hacerTiendas, hacerConocidos } = useCofre();
  const avisar = useAvisar();
  const tooltip = useTooltip();
  const esDm = rol?.tipo === 'dm';
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const pj = estado.personajes.find((p) => p.id === pjId);
  const diseno = t.diseno ?? 'taller';
  const vendedor = vendedorDe(estado, t);
  const pct = pctTienda(estado, t);
  /** El % de cada artículo para este personaje: la reputación y las rebajas. */
  const pa = pctPara(estado, t, pjId);
  const nivel = reputacionEn(estado, t.ciudad);
  // La trastienda solo llega al jugador cuando está abierta; el Máster la tiene siempre
  const tras = trastiendaDe(estado.tiendas ?? [], t);
  const trasVisible = !!tras && (esDm || !!tras.abierta);
  const conPuerta = !!tras || !!t.conTrastienda;

  const porZona = useMemo(() => {
    const m = Object.fromEntries(CATEGORIAS_TIENDA.map((c) => [c, [] as Articulo[]])) as Record<CategoriaTienda, Articulo[]>;
    for (const a of t.articulos) m[categoriaTienda(a.datos)].push(a);
    return m;
  }, [t.articulos]);
  const cuantos = Object.fromEntries(CATEGORIAS_TIENDA.map((c) => [c, porZona[c].filter((a) => a.quedan !== 0).length])) as Record<CategoriaTienda, number>;

  const [pestana, setPestana] = useState<Pestana>('todo');
  const activa: Pestana = pestana === 'trastienda' && !trasVisible ? 'todo' : pestana;
  const [busca, setBusca] = useState('');
  const [orden, setOrden] = useState<Orden>('categoria');
  const enTras = activa === 'trastienda';
  const base: Articulo[] = enTras ? tras?.articulos ?? [] : activa === 'todo' ? t.articulos : porZona[activa];
  const lista = useMemo(() => {
    const q = norm(busca.trim());
    const r = q ? base.filter((a) => norm(a.datos.nombre).includes(q)) : [...base];
    const idx = (a: Articulo) => CATEGORIAS_TIENDA.indexOf(categoriaTienda(a.datos));
    const porNombre = (x: Articulo, y: Articulo) => x.datos.nombre.localeCompare(y.datos.nombre, 'es');
    r.sort(orden === 'barato' ? (x, y) => x.precioPo - y.precioPo || porNombre(x, y)
      : orden === 'caro' ? (x, y) => y.precioPo - x.precioPo || porNombre(x, y)
      : orden === 'nombre' ? porNombre
      : (x, y) => idx(x) - idx(y) || porNombre(x, y));
    // Lo agotado, al final
    return r.sort((x, y) => Number(x.quedan === 0) - Number(y.quedan === 0));
  }, [base, busca, orden]);

  // ── La cesta (domain/cestaTienda.ts) ──
  // Se guarda en este navegador: recargar o cerrar la pestaña con la cesta llena ya no la vacía (auditoría 2026-12-31).
  // Lo que ya no está o se ha agotado lo quita lineasVivas.
  const claveCesta = pjId ? `cofre:cesta:${t.id}:${pjId}` : null;
  const [cesta, setCesta] = useState<LineaCesta[]>(() => {
    try { const x = claveCesta ? JSON.parse(localStorage.getItem(claveCesta) ?? '[]') : []; return Array.isArray(x) ? x.filter((l) => typeof l?.id === 'string' && typeof l?.n === 'number') : []; } catch { return []; }
  });
  useEffect(() => {
    if (!claveCesta) return;
    try { if (cesta.length) localStorage.setItem(claveCesta, JSON.stringify(cesta)); else localStorage.removeItem(claveCesta); } catch { /* sin almacenamiento */ }
  }, [claveCesta, cesta]);
  const [pagaCon, setPagaCon] = useState<Trato['pagaCon']>('personaje');
  /** El Máster crea un objeto nuevo con el editor completo y lo pone a la venta aquí mismo. */
  const [creando, setCreando] = useState(false);
  const lineas = lineasVivas(cesta, t.articulos, tras?.articulos);
  const enCesta = (a: Articulo, deTras: boolean) => cesta.find((l) => l.id === a.id && l.tras === deTras)?.n ?? 0;
  const maxDe = maxDeArticulo;
  const poner = (a: Articulo, deTras: boolean, n: number) => setCesta((c) => ponerEnCesta(c, a, deTras, n));
  const total = totalCesta(lineas, pa);
  const unidades = lineas.reduce((s, l) => s + l.n, 0);
  const dinero = pagaCon === 'tesoro' ? estado.party.tesoro : pj?.monedas;
  const tiene = dinero ? valorPc(dinero) : 0;
  const alcanza = !dinero || tiene >= total;

  const anadir = (a: Articulo) => {
    if (a.quedan === 0) return;
    if (esDm) { avisar('Así lo ven los jugadores: ellos lo meten en la cesta y lo compran'); return; }
    if (!pj) { avisar(rol?.tipo === 'espectador' ? ESPECTADOR : 'Elige tu personaje para comprar'); return; }
    const ya = enCesta(a, enTras);
    if (ya >= maxDe(a)) { avisar(`No quedan más ${a.datos.nombre}`); return; }
    poner(a, enTras, ya + 1);
  };

  const comprar = () => {
    if (!pj || !lineas.length) return;
    // La tienda y la trastienda son filas distintas: una compra por cada una
    const grupos = ([false, true] as const).map((deTras) => ({ deTras, ls: lineas.filter((l) => l.tras === deTras) })).filter((g) => g.ls.length);
    const hechas: string[] = [];
    for (const g of grupos) {
      const de = g.deTras && tras ? tras : t;
      const tratoId = crypto.randomUUID();
      const compra = g.ls.map((l) => ({ articuloId: l.id, cantidad: l.n }));
      const motivo = hacerTiendas({ tipo: 'responder-trato', tratoId, respuesta: 'comprar', comprar: { tiendaId: de.id, personajeId: pj.id, pagaCon, compra } });
      if (motivo) {
        // No se ha comprado nada de este grupo: se cuenta en la animación del final (que no mueve nada)
        const precio = totalCesta(g.ls, pa);
        mostrarResumen(resumenTrato(estado, { id: tratoId, tiendaId: de.id, personajeId: pj.id, pagaCon, compra, vende: [], justoPc: precio, ofertaPc: precio, alPrecio: true, estado: 'propuesto', creada: 0, actualizada: 0 }, motivo));
        break;
      }
      hechas.push(...g.ls.map((l) => (l.n > 1 ? `${l.a.datos.nombre} ×${l.n}` : l.a.datos.nombre)));
      setCesta((c) => c.filter((l) => l.tras !== g.deTras));
    }
    if (hechas.length) avisar(`Comprado: ${hechas.join(', ')}`);
  };

  const cambiarZona = (z: Zona) => {
    if (z === 'trastienda' && !trasVisible) {
      // Cerrada: se llama a la puerta y el Máster decide (PuertaTrastienda.tsx)
      if (!pj) { avisar('Elige tu personaje para llamar'); return; }
      if (llamadaDe(estado.tratos ?? [], t.id, pj.id)) { avisar('Ya has llamado: espera al Máster'); return; }
      if (!hacerTiendas({ tipo: 'pedir-trastienda', tratoId: crypto.randomUUID(), tiendaId: t.id, personajeId: pj.id })) avisar(`Llamas a la puerta: ${vendedor?.nombre.split(' ')[0] ?? 'el vendedor'} lo pensará`);
      return;
    }
    setPestana(z === activa && z !== 'trastienda' ? 'todo' : z);
  };

  // «Añadir a personajes conocidos», sin duplicar (mismo nombre o el PNJ del registro de las tiendas de antes)
  const yaConocido = !!vendedor && (estado.conocidos ?? []).some((c) => c.id === t.vendedorId || norm(c.nombre) === norm(vendedor.nombre));
  const conocer = () => {
    if (!vendedor || yaConocido) return;
    const motivo = hacerConocidos({ tipo: 'crear-conocido', conocidoId: crypto.randomUUID(), datos: { nombre: vendedor.nombre, ...(vendedor.imagenUrl ? { imagenUrl: vendedor.imagenUrl } : {}), ...(vendedor.oficio ? { cargo: vendedor.oficio } : {}), ...(t.ciudad ? { region: t.ciudad } : {}) } });
    if (!motivo) avisar(`${vendedor.nombre} está en «Personajes conocidos»`);
  };

  const tip = (a: Articulo, el: Element) => tooltip.mostrar(comoObjeto(a), el, {
    enVenta: true,
    ayuda: esDm ? 'Así lo ven los jugadores' : 'Clic: a la cesta',
    extra: (
      <div className="esc-tip-precio">
        <span>{a.quedan == null ? 'Sin límite' : a.quedan ? `Quedan ${a.quedan}` : 'Agotado'}</span>
        <span>{pa(a) !== 0 && <s><Precio pc={pcDePo(a.precioPo)} tam={12} /></s>}<Precio pc={precioConPct(a.precioPo, pa(a))} /></span>
        {rebajasDe(t, a, pjId).length > 0 && <small className="bien">Rebaja: −{rebajasDe(t, a, pjId).reduce((x, r) => x + r.pct, 0)} %</small>}
        {pct !== 0 && <small className={pct < 0 ? 'bien' : 'mal'}>{pct < 0 ? `Descuento: ${NOMBRE_REPUTACION[nivel].toLocaleLowerCase('es')} ${pct} %` : `Recargo: ${NOMBRE_REPUTACION[nivel].toLocaleLowerCase('es')} +${pct} %`}</small>}
      </div>
    ),
  });
  const llamando = pj ? llamadaDe(estado.tratos ?? [], t.id, pj.id) : undefined;
  const textoPuerta = tras?.abierta ? 'abierta' : llamando ? 'has llamado' : t.requisito?.tipo === 'reputacion' ? `cerrada · desde ${NOMBRE_REPUTACION[t.requisito.nivel]}` : t.requisito?.tipo === 'tirada' ? `cerrada · tirada de ${NOMBRE_HAB[t.requisito.habilidad as Habilidad] ?? t.requisito.habilidad}${esDm ? ` CD ${cdDeLlamada(estado.tiendas ?? [], t, {})}` : ''}` : 'cerrada';

  const disponibles = t.articulos.filter((a) => a.quedan !== 0).length;
  const pestanas: { id: Pestana; nombre: string; n: number; titulo?: string }[] = [
    { id: 'todo', nombre: 'Todo', n: disponibles },
    ...CATEGORIAS_TIENDA.filter((c) => porZona[c].length).map((c) => ({ id: c as Pestana, nombre: NOMBRE_CATEGORIA[c], n: cuantos[c], titulo: nombreZona(diseno, c) })),
  ];
  const tituloLista = enTras ? 'Trastienda' : activa === 'todo' ? 'Todo el género' : NOMBRE_CATEGORIA[activa];
  const tachar = (a: Articulo) => pa(a) !== 0;

  return (
    <>
        <header className="esc-cab">
          <div className="esc-titulo">
            <h2 id="esc-t">{t.nombre}</h2>
            <span className="esc-ciudad">
              {t.ciudad ?? 'Sin ciudad'}
              {esDm && <em className={`ti-sello ${t.abierta ? 'on' : ''}`}>{t.abierta ? 'Abierta' : 'Cerrada'}</em>}
            </span>
          </div>
          {t.ciudad && <span className={`esc-rep r-${nivel}`} title="La reputación es de la ciudad: todas sus tiendas la comparten">Reputación: {NOMBRE_REPUTACION[nivel]} <b>{pct > 0 ? '+' : ''}{pct} %</b></span>}
          <PestanasTienda en="escaparate" onEscaparate={() => undefined} onTrueque={onTrueque} />
          <span className="esc-espacio" />
          {esDm && (
            <span className="esc-dm">
              {tras && <button type="button" className="btn sec" onClick={() => hacerTiendas({ tipo: 'abrir-trastienda', tiendaId: t.id, abierta: !tras.abierta })}>{tras.abierta ? 'Cerrar trastienda' : 'Abrir trastienda'}</button>}
              <button type="button" className="btn sec" onClick={() => hacerTiendas({ tipo: 'guardar-tienda', tiendaId: t.id, datos: { ...t, abierta: !t.abierta } })}>{t.abierta ? 'Cerrar la tienda' : 'Abrir la tienda'}</button>
              <button type="button" className="btn sec" onClick={onEditar}><Icono d={UI.lapiz} size={16} /> Editar</button>
            </span>
          )}
          <button type="button" className="ibtn" aria-label="Salir de la tienda" title="Salir (Esc)" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>

        <div className="esc-cuerpo">
          <div className="esc-principal">
            <div className="esc-zona-escena">
              <Escena diseno={diseno} vendedor={vendedor} cuantos={cuantos} activa={activa === 'todo' ? null : activa} trastienda={conPuerta ? { texto: textoPuerta } : undefined} onZona={cambiarZona} />
              <section className="esc-vendedor" aria-label="El vendedor">
                <span className="esc-cara"><Imagen src={vendedor?.imagenUrl} alt="" siFalla={<b>{(vendedor?.nombre ?? '?').split(/\s+/).slice(0, 2).map((p) => p[0]).join('')}</b>} /></span>
                <div className="esc-dice">
                  <h3>{vendedor?.nombre ?? 'Sin vendedor'}{vendedor?.oficio && <small>{vendedor.oficio}</small>}</h3>
                  {t.frase && <p className="esc-bocadillo">{t.frase}</p>}
                  {vendedor && <button type="button" className={`esc-conocer ${yaConocido ? 'on' : ''}`} disabled={yaConocido} onClick={conocer}>{yaConocido ? '✓ Ya lo conocéis' : '＋ Añadir a personajes conocidos'}</button>}
                </div>
              </section>
            </div>

            <div className="esc-barra">
              <div className="esc-cats" role="tablist" aria-label="Categorías">
                {pestanas.map((p) => (
                  <button key={p.id} type="button" role="tab" aria-selected={activa === p.id} className={`esc-cat ${activa === p.id ? 'on' : ''} ${p.n ? '' : 'vacia'}`} title={p.titulo} onClick={() => setPestana(p.id)}>
                    {p.nombre}<b>{p.n}</b>
                  </button>
                ))}
                {conPuerta && (
                  <button type="button" role="tab" aria-selected={enTras} className={`esc-cat tras ${enTras ? 'on' : ''} ${trasVisible ? '' : 'cerrada'}`} title={`Trastienda · ${textoPuerta}`} onClick={() => cambiarZona('trastienda')}>
                    <Icono d={CANDADO} size={13} />Trastienda{trasVisible ? <b>{tras!.articulos.filter((a) => a.quedan !== 0).length}</b> : <i>{llamando ? 'has llamado' : 'llamar'}</i>}
                  </button>
                )}
              </div>
              <div className="esc-herr">
                <label className="esc-busca"><Icono d={UI.lupa} size={15} /><input type="search" placeholder="Buscar en la tienda…" aria-label="Buscar en la tienda" value={busca} onChange={(e) => setBusca(e.target.value)} /></label>
                <label className="esc-orden"><Icono d={UI.ordenar} size={15} />
                  <select aria-label="Ordenar" value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
                    <option value="categoria">Por categoría</option>
                    <option value="barato">Más baratos</option>
                    <option value="caro">Más caros</option>
                    <option value="nombre">Por nombre</option>
                  </select>
                </label>
              </div>
            </div>

            <section className="esc-genero" aria-label={tituloLista}>
              {!esDm && <TiradasTienda t={t} />}
              {!enTras && !!t.servicios?.length && <ServiciosTienda t={t} pct={pa(undefined)} pagaCon={pagaCon} />}
              {enTras && <p className="esc-nota esc-nota-tras">{tras?.abierta ? 'La trastienda está abierta para la party.' : 'Cerrada: solo la ves tú.'}</p>}
              {lista.length === 0 ? (enTras || !t.servicios?.length) && (
                <p className="esc-vacio">{busca ? `Nada con «${busca.trim()}» aquí.` : base.length ? 'No queda nada aquí.' : 'Esta tienda aún no vende nada.'}</p>
              ) : (
                <ul className="esc-tarjetas">
                  {lista.map((a) => {
                    const n = enCesta(a, enTras);
                    const agotado = a.quedan === 0;
                    const obj = comoObjeto(a);
                    const caro = !esDm && !!dinero && precioConPct(a.precioPo, pa(a)) > tiene;
                    return (
                      <li key={a.id}>
                        <button type="button" className={`esc-art ${CLASE_RAREZA[obj.rareza] ?? 'r-c'} ${agotado ? 'agotado' : ''} ${n ? 'en-cesta' : ''}`} disabled={agotado}
                          aria-label={`${a.datos.nombre}${agotado ? ', agotado' : ''}${n ? `, ${n} en la cesta` : ''}`}
                          onClick={() => anadir(a)} onPointerEnter={(ev) => tip(a, ev.currentTarget)} onPointerLeave={tooltip.salir} onFocus={(ev) => tip(a, ev.currentTarget)} onBlur={tooltip.salir}>
                          <Ranura objeto={obj} aria-hidden="true" />
                          <span className="esc-art-txt">
                            <b>{a.datos.nombre}</b>
                            <span className="esc-art-tipo"><EtiquetaRareza rareza={obj.rareza} />{tipoDe(a) && <small>{tipoDe(a)}</small>}</span>
                          </span>
                          <span className="esc-art-pie">
                            <span className={`esc-quedan ${agotado ? 'no' : ''}`}>{agotado ? 'Agotado' : a.quedan == null ? 'Sin límite' : `Quedan ${a.quedan}`}</span>
                            <span className="esc-art-precio">
                              {tachar(a) && !agotado && <s><Precio pc={pcDePo(a.precioPo)} tam={11} /></s>}
                              <Precio pc={precioConPct(a.precioPo, pa(a))} tam={13} className={caro ? 'mal' : pa(a) < 0 ? 'bien' : pa(a) > 0 ? 'mal' : ''} />
                            </span>
                          </span>
                          {n > 0 && <span className="esc-art-n" aria-hidden="true">×{n}</span>}
                          {!esDm && !agotado && <span className="esc-art-mas" aria-hidden="true"><Icono d={UI.mas} size={14} /></span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <aside className="esc-lado">
            <section className="esc-cesta" aria-label="La cesta">
              {esDm ? (
                <>
                  <header><h3>Vista del Máster</h3></header>
                  <ul className="esc-resumen">
                    <li><span>En los estantes</span><b>{t.articulos.length}</b></li>
                    <li><span>Agotados</span><b>{t.articulos.filter((a) => a.quedan === 0).length}</b></li>
                    {tras && <li><span>En la trastienda</span><b>{tras.articulos.length} · {tras.abierta ? 'abierta' : 'cerrada'}</b></li>}
                    {!!t.rebajas?.length && <li><span>Rebajas</span><b className="bien">{t.rebajas.length}</b></li>}
                    {pct !== 0 && <li><span>Precios en {t.ciudad}</span><b className={pct < 0 ? 'bien' : 'mal'}>{pct > 0 ? '+' : ''}{pct} %</b></li>}
                  </ul>
                  <button type="button" className="btn sec esc-crear-obj" onClick={() => setCreando(true)}><Icono d={UI.mas} size={14} />Objeto nuevo</button>
                  {creando && <CrearObjetoTienda tienda={t} onCerrar={() => setCreando(false)} />}
                  <FondoMaster t={t} />
                  {!t.abierta && <p className="esc-aviso">Cerrada: los jugadores no la ven hasta que la abras.</p>}
                  <p className="esc-nota">Los jugadores meten lo que quieren en su cesta y lo compran al precio marcado. Los tratos y el regateo, en el trueque.</p>
                </>
              ) : !pj ? (
                <>
                  <header><h3>Cesta</h3></header>
                  <p className="esc-nota">{rol?.tipo === 'espectador' ? `${ESPECTADOR}.` : 'Elige tu personaje para comprar.'}</p>
                </>
              ) : (
                <>
                  <header>
                    <h3>Cesta</h3>
                    {lineas.length > 0 && <button type="button" className="esc-vaciar" onClick={() => setCesta([])}>Vaciar</button>}
                  </header>
                  {lineas.length === 0 ? (
                    <div className="esc-cesta-vacia">
                      <Icono d={UI.cofre} size={34} />
                      <p>Pulsa un objeto para meterlo en la cesta.</p>
                    </div>
                  ) : (
                    <ul className="esc-lineas">
                      {lineas.map((l) => (
                        <li key={`${l.tras ? 't' : 's'}:${l.id}`} className="esc-linea">
                          <Ranura objeto={comoObjeto(l.a)} aria-hidden="true" />
                          <span className="esc-linea-txt"><b>{l.a.datos.nombre}</b><small>{l.tras ? 'Trastienda · ' : ''}<Precio pc={precioConPct(l.a.precioPo, pa(l.a))} tam={11} /> c/u</small></span>
                          <span className="esc-cant">
                            <button type="button" className="ibtn" aria-label={`${l.a.datos.nombre}: uno menos`} onClick={() => poner(l.a, l.tras, l.n - 1)}><Icono d={l.n > 1 ? UI.menos : UI.papelera} size={13} /></button>
                            <b aria-live="polite">{l.n}</b>
                            <button type="button" className="ibtn" aria-label={`${l.a.datos.nombre}: uno más`} disabled={l.n >= maxDe(l.a)} onClick={() => poner(l.a, l.tras, l.n + 1)}><Icono d={UI.mas} size={13} /></button>
                          </span>
                          <Precio pc={precioConPct(l.a.precioPo, pa(l.a)) * l.n} tam={12} className="esc-linea-total" />
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="esc-cuenta-cesta">
                    <label className="esc-paga">
                      <span>Paga</span>
                      <select aria-label="Con qué pagas" value={pagaCon} onChange={(e) => setPagaCon(e.target.value as Trato['pagaCon'])}>
                        <option value="personaje">Monedas de {pj.nombre.split(' ')[0]}</option>
                        <option value="tesoro">Bolsa común</option>
                      </select>
                    </label>
                    <div className="esc-fila-cesta"><span>Tienes</span><Precio pc={tiene} tam={13} /></div>
                    <div className="esc-fila-cesta"><span>Total{unidades > 1 ? ` · ${unidades} objetos` : ''}</span><Precio pc={total} tam={14} /></div>
                    <div className={`esc-fila-cesta esc-queda ${alcanza ? '' : 'falta'}`}>
                      <span>{alcanza ? 'Te quedará' : 'Te falta'}</span>
                      <Precio pc={Math.abs(tiene - total)} tam={14} className={alcanza ? '' : 'mal'} />
                    </div>
                    <button type="button" className="btn pri esc-comprar" disabled={!lineas.length || !alcanza} title={alcanza ? undefined : 'No llega el dinero'} onClick={comprar}>
                      {lineas.length ? 'Comprar' : 'La cesta está vacía'}
                    </button>
                    <button type="button" className="esc-ir-trueque" onClick={onTrueque}>¿Quieres vender o regatear? <u>Ve al trueque</u></button>
                  </div>
                </>
              )}
            </section>
          </aside>
        </div>
    </>
  );
}

/**
 * Los servicios de la tienda (curación, identificar…): el jugador los contrata y queda un trato que el Máster acepta,
 * rechaza o contraoferta (domain/accionesTiendas.ts, contratar-servicio). Para identificar, elige qué objeto suyo.
 */
function ServiciosTienda({ t, pct, pagaCon }: { t: Tienda; pct: number; pagaCon: Trato['pagaCon'] }) {
  const { estado, rol, hacerTiendas } = useCofre();
  const avisar = useAvisar();
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const pj = estado.personajes.find((p) => p.id === pjId);
  const sinIdentificar = pj ? estado.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj.id && o.acceso === 'limitado') : [];
  const [objeto, setObjeto] = useState('');
  const pendiente = (servicioId: string) => !!pj && (estado.tratos ?? []).some((x) => x.personajeId === pj.id && x.servicio?.servicioId === servicioId && (x.estado === 'propuesto' || x.estado === 'contraoferta'));
  const contratar = (s: Servicio) => {
    if (!pj) return;
    const objetoId = s.tipo === 'identificar' ? objeto || sinIdentificar[0]?.id : undefined;
    const motivo = hacerTiendas({ tipo: 'contratar-servicio', tratoId: crypto.randomUUID(), tiendaId: t.id, personajeId: pj.id, servicioId: s.id, pagaCon, ...(objetoId ? { objetoId } : {}) });
    if (!motivo) avisar(`${s.nombre}: espera a que te responda el vendedor`);
  };
  return (
    <section className="esc-servicios" role="group" aria-label="Servicios">
      <h3>Servicios</h3>
      <ul>
        {t.servicios!.map((s) => (
          <li key={s.id}>
            <span className="esc-serv-n">{s.nombre}{s.descripcion && <small>{s.descripcion}</small>}</span>
            <Precio pc={precioConPct(s.precioPo, pct)} tam={12} />
            {pj && s.tipo === 'identificar' && sinIdentificar.length > 1 && (
              <select aria-label="Qué objeto identificar" value={objeto || sinIdentificar[0].id} onChange={(e) => setObjeto(e.target.value)}>
                {sinIdentificar.map((o) => <option key={o.id} value={o.id}>{o.aspecto?.nombre ?? o.nombre}</option>)}
              </select>
            )}
            {pj && (
              <button type="button" className="btn sec" disabled={pendiente(s.id) || (s.tipo === 'identificar' && !sinIdentificar.length)}
                title={pendiente(s.id) ? 'Ya lo has pedido: espera al vendedor' : s.tipo === 'identificar' && !sinIdentificar.length ? 'No llevas nada sin identificar' : undefined}
                onClick={() => contratar(s)}>{pendiente(s.id) ? 'Pedido' : 'Contratar'}</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** En la vista del Máster: cambiar o quitar el fondo de la ventana de la tienda sin abrir el editor. Sube la imagen como
 *  las demás de la campaña (prepararImagen, la misma del retrato del vendedor en CrearTienda.tsx) y la guarda con la
 *  tienda tal cual (guardar-tienda). Sin almacén de imágenes (la app sin nube) la imagen no cabe en la tienda: se avisa. */
function FondoMaster({ t }: { t: Tienda }) {
  const { hacerTiendas, prepararImagen } = useCofre();
  const avisar = useAvisar();
  const [subiendo, setSubiendo] = useState(false);
  const guardar = (fondoUrl?: string) => {
    const { fondoUrl: _f, ...resto } = t;
    return hacerTiendas({ tipo: 'guardar-tienda', tiendaId: t.id, datos: { ...resto, ...(fondoUrl ? { fondoUrl } : {}) } });
  };
  const subir = async (f: File) => {
    setSubiendo(true);
    try {
      const url = await prepararImagen(f, LADO_FONDO);
      if (url.startsWith('data:') && url.length > FONDO_MAX) { avisar('No se puede guardar el fondo sin el almacén de imágenes de la campaña', true); return; }
      if (!guardar(url)) avisar('Fondo cambiado');
    } catch { avisar('No se ha podido abrir la imagen', true); } finally { setSubiendo(false); }
  };
  return (
    <div className="esc-fondo-master">
      <span>Fondo</span>
      <b>{t.fondoUrl ? 'Imagen propia' : 'El de siempre'}</b>
      <label className={`btn sec ${subiendo ? 'off' : ''}`}>
        {subiendo ? 'Subiendo…' : t.fondoUrl ? 'Cambiar' : 'Poner'}
        <input type="file" accept="image/*" hidden disabled={subiendo} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void subir(f); }} />
      </label>
      {t.fondoUrl && <button type="button" className="btn sec" onClick={() => { if (!guardar()) avisar('Fondo quitado'); }}>Quitar</button>}
    </div>
  );
}
/** El lado mayor del fondo, como la portada de la campaña (Campana.tsx). */
const LADO_FONDO = 1600;
/** Lo que cabe en `fondoUrl` (domain/accionesTiendas.ts, guardar-tienda). */
const FONDO_MAX = 2000;
