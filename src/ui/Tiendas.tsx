// «Tiendas» (C-7, tercera vuelta: comercio completo). La lista de tiendas y, al entrar en una, su página: cabecera con
// el comerciante, el sitio y el dinero de quien compra, y los apartados Comprar, Vender, Negociar, Servicios, Historial
// y (el Máster) Gestionar. Dominio en domain/tiendas.ts y accionesTiendas.ts; piezas en ui/tiendas/.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { DatosTienda } from '../domain/accionesTiendas';
import { valorPc } from '../domain/monedas';
import { leerReloj, segundosDe } from '../domain/reloj';
import { esperaA, tipoTrato, TIPOS_TIENDA, type Tienda, type TipoTienda, type Trato } from '../domain/tiendas';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';
import { Cifra, primero } from './tiendas/comun';
import { Comprar } from './tiendas/Comprar';
import { Gestionar } from './tiendas/Gestionar';
import { Historial } from './tiendas/Historial';
import { Negociar } from './tiendas/Negociar';
import { borrarPlantilla, desdePlantilla, importar, leerPlantillas, type Plantilla } from './tiendas/plantillas';
import { ponerTiendaEnPantalla } from './tiendas/enPantalla';
import { Servicios } from './tiendas/Servicios';
import { Vender } from './tiendas/Vender';
import '../styles/tiendas.css';

type Apartado = 'comprar' | 'vender' | 'negociar' | 'servicios' | 'historial' | 'gestionar';
const NOMBRE_TIPO = Object.fromEntries(TIPOS_TIENDA.map((x) => [x.id, x.nombre])) as Record<TipoTienda, string>;

export function Tiendas() {
  const { estado, rol, hacerTiendas } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const tiendas = estado.tiendas ?? [];
  const [ver, setVer] = useState<string | null>(null);
  const [abrirTrato, setAbrirTrato] = useState<string | null>(null);
  const [nueva, setNueva] = useState(false);
  const yo = esDm ? 'dm' : 'jugador';
  const tienda = tiendas.find((t) => t.id === ver);

  // «Abrir en la tienda» desde la ventanita de tratos en directo
  useEffect(() => {
    const leer = () => {
      const v = sessionStorage.getItem('cofre:ver-trato');
      if (!v) return;
      sessionStorage.removeItem('cofre:ver-trato');
      const [tiendaId, tratoId] = v.split('|');
      setVer(tiendaId); setAbrirTrato(tratoId);
    };
    leer();
    window.addEventListener('cofre:ver-trato', leer);
    return () => window.removeEventListener('cofre:ver-trato', leer);
  }, []);

  // Reposición automática: al pasar los días del reloj de la campaña, el Máster repone lo que se repone solo
  const dia = leerReloj(segundosDe(estado)).dia;
  const repuesto = useRef(new Set<string>());
  useEffect(() => {
    if (!esDm) return;
    for (const t of tiendas) {
      const clave = `${t.id}:${dia}`;
      if (repuesto.current.has(clave) || t.diaRepuesto === dia || ![...t.articulos, ...(t.ocultos ?? [])].some((a) => a.reponer)) continue;
      repuesto.current.add(clave);
      hacerTiendas({ tipo: 'reponer-tienda', tiendaId: t.id, dia });
    }
  }, [esDm, dia, tiendas, hacerTiendas]);

  if (tienda) return <PaginaTienda key={tienda.id} t={tienda} abrirTrato={abrirTrato} onVolver={() => { setVer(null); setAbrirTrato(null); }} />;

  const pendientes = (estado.tratos ?? []).filter((x) => esperaA(x) === yo);
  return (
    <main className="bestiario tiendas">
      <header className="panel bib-cab ti-lista-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={UI.cofre} />
          <div>
            <h1>Tiendas</h1>
            <span>{esDm ? 'Monta tiendas y mercaderes, ábrelos cuando la party llegue y responde a sus ofertas' : 'Las tiendas a las que puedes entrar'}</span>
          </div>
        </div>
        {esDm && <div className="bib-filtros"><button type="button" className="btn pri cr-nueva" onClick={() => setNueva(true)}><Icono d={UI.mas} />Nueva tienda</button></div>}
      </header>

      {pendientes.length > 0 && (
        <section className="panel ti-avisos" aria-label="Esperan tu respuesta">
          <Esquinas />
          <Icono d={UI.mano} size={22} />
          <b>{pendientes.length === 1 ? 'Una operación espera tu respuesta' : `${pendientes.length} operaciones esperan tu respuesta`}</b>
          <div className="ti-avisos-l">
            {pendientes.slice(0, 6).map((x) => {
              const t = tiendas.find((y) => y.id === x.tiendaId);
              return <button key={x.id} type="button" className="chip" onClick={() => { setVer(x.tiendaId); setAbrirTrato(x.id); }}>{t?.nombre ?? 'Tienda'} · {primero(estado.personajes.find((p) => p.id === x.personajeId)?.nombre)}</button>;
            })}
          </div>
        </section>
      )}

      {tiendas.length === 0 ? (
        <div className="bib-vacia"><h2>{esDm ? 'Aún no hay tiendas' : 'No hay ninguna tienda abierta'}</h2><p>{esDm ? 'Crea una tienda (o móntala desde una plantilla), ponle quién atiende y su mercancía, y ábrela cuando la party llegue.' : 'Cuando el Máster abra una, aparecerá aquí.'}</p></div>
      ) : (
        <ul className="ti-tiendas" aria-label="Tiendas">
          {tiendas.map((t) => {
            const v = (estado.conocidos ?? []).find((c) => c.id === t.vendedorId);
            const img = t.imagenUrl ?? v?.imagenUrl;
            const espera = (estado.tratos ?? []).filter((x) => x.tiendaId === t.id && esperaA(x) === yo).length;
            const estadoTxt = !t.abierta ? 'Cerrada' : t.abiertaPara?.length ? `Solo ${t.abiertaPara.map((id) => primero(estado.personajes.find((p) => p.id === id)?.nombre)).join(', ')}` : 'Abierta';
            return (
              <li key={t.id}>
                <button type="button" className={`ti-tienda-carta tipo-${t.tipo ?? 'general'} ${t.abierta ? 'abierta' : 'cerrada'}`} onClick={() => setVer(t.id)}>
                  <span className={`ti-tc-arte ${img ? 'con-imagen' : ''}`}>{img ? <img src={img} alt="" /> : <Icono d={UI.cofre} size={64} />}</span>
                  <span className="ti-tc-tipo">{NOMBRE_TIPO[t.tipo ?? 'general']}</span>
                  {esDm && <span className={`ti-tc-estado ${t.abierta ? 'on' : ''}`}>{estadoTxt}</span>}
                  {espera > 0 && <span className="ti-tc-espera" title="Esperan tu respuesta">{espera}</span>}
                  <span className="ti-tc-pie">
                    <span className="ti-tc-nombre">{t.nombre}</span>
                    <span className="ti-tc-sub">{v ? v.nombre : 'Sin vendedor'}{t.lugar ? ` · ${t.lugar}` : ''}</span>
                    <span className="ti-tc-cuenta">{t.articulos.length} artículos{t.servicios?.length ? ` · ${t.servicios.length} servicios` : ''}{esDm && t.ocultos?.length ? ` · ${t.ocultos.length} secretos` : ''}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {nueva && <NuevaTienda onCerrar={() => setNueva(false)} onCreada={(id) => { setNueva(false); setVer(id); }} />}
    </main>
  );
}

/** La página de una tienda, con sus apartados. */
function PaginaTienda({ t, abrirTrato, onVolver }: { t: Tienda; abrirTrato: string | null; onVolver: () => void }) {
  const { estado, rol, hacerTiendas } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const yo = esDm ? 'dm' : 'jugador';
  const propio = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const [comoPj, setComoPj] = useState<string>('');
  const pj = estado.personajes.find((p) => p.id === (propio ?? comoPj));
  const [pagaCon, setPagaCon] = useState<Trato['pagaCon']>('personaje');
  const [apartado, setApartado] = useState<Apartado>(abrirTrato ? 'negociar' : esDm ? 'gestionar' : 'comprar');
  useEffect(() => { if (abrirTrato) setApartado('negociar'); }, [abrirTrato]);
  useEffect(() => { ponerTiendaEnPantalla(t.id); return () => ponerTiendaEnPantalla(null); }, [t.id]);
  const vendedor = (estado.conocidos ?? []).find((c) => c.id === t.vendedorId);
  const quien = primero(vendedor?.nombre ?? t.nombre);
  const img = t.imagenUrl ?? vendedor?.imagenUrl;
  const tratos = (estado.tratos ?? []).filter((x) => x.tiendaId === t.id && (esDm || x.personajeId === pj?.id));
  const espera = tratos.filter((x) => esperaA(x) === yo && ['trato', 'pedido', 'servicio'].includes(tipoTrato(x))).length;
  const monedas = pagaCon === 'tesoro' ? estado.party.tesoro : pj?.monedas;

  const APARTADOS: { id: Apartado; nombre: string; icono: string; si: boolean; n?: number }[] = [
    { id: 'comprar', nombre: 'Comprar', icono: UI.cofre, si: !t.sinCompras || esDm },
    { id: 'vender', nombre: 'Vender', icono: UI.tableroMoneda, si: !!pj && (!t.sinVentas || esDm) },
    { id: 'negociar', nombre: 'Negociar', icono: UI.mano, si: true, n: espera },
    { id: 'servicios', nombre: 'Servicios', icono: UI.estrella, si: !!t.servicios?.length || esDm },
    { id: 'historial', nombre: 'Historial', icono: UI.biblioteca, si: true },
    { id: 'gestionar', nombre: 'Gestionar', icono: UI.engranaje, si: esDm },
  ];
  const visibles = APARTADOS.filter((x) => x.si);
  const actual = visibles.some((x) => x.id === apartado) ? apartado : visibles[0].id;
  const necesitaPj = (actual === 'vender' || actual === 'servicios' || actual === 'negociar' || actual === 'comprar') && !pj;

  return (
    <main className={`bestiario tiendas ti-pagina tipo-${t.tipo ?? 'general'}`}>
      <header className="panel ti-tienda-cab">
        <Esquinas />
        <button type="button" className="ibtn ti-volver" aria-label="Volver a las tiendas" onClick={onVolver}><Icono d={UI.flecha} /></button>
        <span className={`ti-retrato ${img ? 'con-imagen' : ''}`}>{img ? <img src={img} alt="" /> : <Icono d={UI.cofre} size={48} />}</span>
        <div className="ti-tienda-txt">
          <span className="ti-tienda-tipo">{NOMBRE_TIPO[t.tipo ?? 'general']}{t.lugar ? ` · ${t.lugar}` : ''}</span>
          <h1>{t.nombre}</h1>
          <span className="ti-tienda-vend">{vendedor ? <>Atiende <b>{vendedor.nombre}</b></> : 'Sin vendedor: elige quién atiende en Gestionar'}</span>
          {t.descripcion && <p className="ti-tienda-desc">{t.descripcion}</p>}
          {t.notas && <p className="ti-tienda-notas">{t.notas}</p>}
        </div>
        <div className="ti-tienda-lado">
          {esDm && (
            <div className="ti-dm-barra">
              <button type="button" className={`btn ${t.abierta ? 'sec' : 'pri'} ti-btn-s`} onClick={() => { const { id: _i, creada: _c, actualizada: _a, ...d } = t; hacerTiendas({ tipo: 'guardar-tienda', tiendaId: t.id, datos: { ...d, abierta: !t.abierta } }); }}>
                {t.abierta ? 'Cerrar la tienda' : 'Abrir la tienda'}
              </button>
              <span className={`ti-tc-estado ${t.abierta ? 'on' : ''}`}>{!t.abierta ? 'Cerrada' : t.abiertaPara?.length ? 'Abierta para algunos' : 'Abierta'}</span>
              <label className="ti-como">Ver como
                <select value={comoPj} onChange={(e) => setComoPj(e.target.value)}>
                  <option value="">Máster</option>
                  {estado.personajes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                </select>
              </label>
            </div>
          )}
          {pj && (
            <div className="ti-bolsa" aria-label="Dinero">
              <span className="ti-bolsa-k">{pagaCon === 'tesoro' ? 'Tesoro común' : `Bolsa de ${primero(pj.nombre)}`}</span>
              <Cifra pc={monedas ? valorPc(monedas) : 0} tam={20} />
              <div className="ti-chips">
                <button type="button" className={`chip ${pagaCon === 'personaje' ? 'on' : ''}`} aria-pressed={pagaCon === 'personaje'} onClick={() => setPagaCon('personaje')}>Mi bolsa</button>
                <button type="button" className={`chip ${pagaCon === 'tesoro' ? 'on' : ''}`} aria-pressed={pagaCon === 'tesoro'} onClick={() => setPagaCon('tesoro')}>Tesoro común</button>
              </div>
            </div>
          )}
        </div>
      </header>

      <nav className="ti-pestanas" role="tablist" aria-label="Apartados de la tienda">
        {visibles.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={actual === x.id} className={`ti-pestana ${actual === x.id ? 'on' : ''}`} onClick={() => setApartado(x.id)}>
            <Icono d={x.icono} size={18} />{x.nombre}{!!x.n && <span className="ti-badge">{x.n}</span>}
          </button>
        ))}
      </nav>

      <section className="panel ti-contenido" role="tabpanel" aria-label={visibles.find((x) => x.id === actual)?.nombre}>
        <Esquinas />
        {actual === 'gestionar' ? <Gestionar t={t} onBorrada={onVolver} />
          : actual === 'historial' ? <Historial t={t} />
          : necesitaPj && actual !== 'comprar' && actual !== 'negociar' ? <p className="ti-vacio">Elige arriba en «Ver como» a qué personaje atiende la tienda.</p>
          : actual === 'comprar' ? <Comprar t={t} pj={pj} pagaCon={pagaCon} setPagaCon={setPagaCon} />
          : actual === 'vender' && pj ? <Vender t={t} pj={pj} pagaCon={pagaCon} quien={quien} />
          : actual === 'negociar' ? <Negociar key={abrirTrato ?? 'n'} t={t} pj={pj} pagaCon={pagaCon} quien={quien} abrir={abrirTrato} />
          : <Servicios t={t} pj={pj} pagaCon={pagaCon} quien={quien} />}
      </section>
    </main>
  );
}

/** Nueva tienda: nombre, tipo y quién atiende, en blanco o desde una plantilla (de este navegador o de un archivo). */
function NuevaTienda({ onCerrar, onCreada }: { onCerrar: () => void; onCreada: (id: string) => void }) {
  const { estado, hacerTiendas } = useCofre();
  const avisar = useAvisar();
  useEscape(onCerrar);
  const [plantillas, setPlantillas] = useState<Plantilla[]>(() => leerPlantillas());
  const [base, setBase] = useState<DatosTienda | null>(null);
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<TipoTienda>('general');
  const [vendedorId, setVendedorId] = useState('');
  const [lugar, setLugar] = useState('');
  const fichero = useRef<HTMLInputElement>(null);
  const conocidos = estado.conocidos ?? [];
  const elegir = (d: DatosTienda) => { setBase(d); setNombre(d.nombre); setTipo(d.tipo ?? 'general'); setLugar(d.lugar ?? ''); if (d.vendedorId && conocidos.some((c) => c.id === d.vendedorId)) setVendedorId(d.vendedorId); };
  const crear = () => {
    const id = crypto.randomUUID();
    const datos: DatosTienda = { ...(base ? desdePlantilla(base) : { articulos: [] }), nombre, tipo, vendedorId, lugar, abierta: false };
    if (!hacerTiendas({ tipo: 'guardar-tienda', tiendaId: id, datos })) { avisar(`${nombre.trim()}: creada (cerrada hasta que la abras)`); onCreada(id); }
  };
  const resumen = useMemo(() => base ? `${base.articulos.length} artículos${base.ocultos?.length ? `, ${base.ocultos.length} secretos` : ''}${base.servicios?.length ? `, ${base.servicios.length} servicios` : ''}` : '', [base]);
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="ti-nueva-t" className="panel dialogo ti-nueva">
        <Esquinas />
        <header className="ti-nueva-cab">
          <h2 id="ti-nueva-t">Nueva tienda</h2>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>
        {(
          <div className="ti-nueva-plant">
            <span className="k">Empezar desde</span>
            <div className="ti-chips">
              <button type="button" className={`chip ${!base ? 'on' : ''}`} aria-pressed={!base} onClick={() => setBase(null)}>En blanco</button>
              {plantillas.map((p) => (
                <span key={p.id} className="ti-plant-chip">
                  <button type="button" className={`chip ${base === p.datos ? 'on' : ''}`} aria-pressed={base === p.datos} onClick={() => elegir(p.datos)}>{p.nombre}</button>
                  <button type="button" className="ibtn" aria-label={`Borrar la plantilla ${p.nombre}`} onClick={() => { borrarPlantilla(p.id); setPlantillas(leerPlantillas()); if (base === p.datos) setBase(null); }}><Icono d={UI.cruz} size={12} /></button>
                </span>
              ))}
              <button type="button" className="chip" onClick={() => fichero.current?.click()}><Icono d={UI.enlace} size={12} /> Desde un archivo…</button>
              <input ref={fichero} type="file" accept=".json,application/json" hidden aria-label="Plantilla de tienda" onChange={(e) => {
                const f = e.target.files?.[0]; e.target.value = '';
                if (f) importar(f).then(elegir).catch((err: Error) => avisar(err.message, true));
              }} />
            </div>
            {base && <small className="ti-ayuda">Con {resumen}. Las fichas que falten se crean en la biblioteca al guardar.</small>}
          </div>
        )}
        <div className="ti-nueva-campos">
          <label className="campo"><span className="k">Nombre</span><input value={nombre} maxLength={80} placeholder="La Jarra Mellada" autoFocus onChange={(e) => setNombre(e.target.value)} /></label>
          <label className="campo"><span className="k">Tipo</span><select value={tipo} onChange={(e) => setTipo(e.target.value as TipoTienda)}>{TIPOS_TIENDA.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>
          <label className="campo"><span className="k">Quién atiende</span>
            <select value={vendedorId} onChange={(e) => setVendedorId(e.target.value)}>
              <option value="">{conocidos.length ? 'Elige…' : 'Apunta antes al vendedor en «Personajes conocidos»'}</option>
              {conocidos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
          <label className="campo"><span className="k">Dónde está</span><input value={lugar} maxLength={120} placeholder="Puerta Norte de Neverwinter" onChange={(e) => setLugar(e.target.value)} /></label>
        </div>
        <footer className="ti-botones">
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!nombre.trim() || !vendedorId} onClick={crear}>Crear la tienda</button>
        </footer>
      </section>
    </Capa>
  );
}
