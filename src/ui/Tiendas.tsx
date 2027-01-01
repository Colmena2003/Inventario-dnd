// «Tiendas» (C-7; escaparate y trueque desde el 2026-12-12; rediseño 2026-12-21): la lista de tiendas, agrupada por
// ciudad con la reputación de la party en cada una, y cada tienda con la portada de su escena, su vendedor y lo que vende. Al entrar en una, su escaparate
// (tiendas/Escaparate.tsx) y, por la pestaña del borde, el trueque (tiendas/Trueque.tsx), los dos en la misma ventana
// (tiendas/VentanaTienda.tsx); el Máster las crea y edita
// con tiendas/CrearTienda.tsx. Los tratos de regateo de antes siguen saliendo aquí para responderlos. Dominio en
// domain/tiendas.ts y accionesTiendas.ts.
import { useEffect, useRef, useState } from 'react';
import { categoriaTienda, CATEGORIAS_TIENDA, esperaA, NOMBRE_REPUTACION, pctTienda, reputacionEn, tiendasDeLista, trastiendaDe, vendedorDe, type CategoriaTienda, type Tienda } from '../domain/tiendas';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { UI } from './iconos';
import { Esquinas, Icono, PantallaVacia } from './piezas';
import { CrearTienda } from './tiendas/CrearTienda';
import { MiniEscena } from './tiendas/Escena';
import { HistorialTiendas } from './tiendas/Historial';
import { VentanaTienda } from './tiendas/VentanaTienda';
import { TarjetaTrato } from './TratoEnDirecto';
import '../styles/tiendas.css';
import { Imagen } from './Imagen';

/** `abrir`: el id de una tienda para entrar directo en su trueque (desde el aviso de un trueque nuevo). */
export function Tiendas({ abrir }: { abrir?: string }) {
  const { estado, rol } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const tiendas = tiendasDeLista(estado.tiendas ?? []);
  const [ver, setVer] = useState<string | null>(null);
  const [editar, setEditar] = useState<string | 'nueva' | null>(null);
  /** El trueque se abre desde la pestaña del borde del escaparate. */
  const [trueque, setTrueque] = useState(false);
  useEffect(() => { if (abrir) { setVer(abrir); setTrueque(true); } }, [abrir]);
  const enTrueque = esDm ? (estado.tratos ?? []).filter((t) => t.trueque && t.estado === 'propuesto') : [];
  const abierta = tiendas.find((t) => t.id === ver);
  // Si el Máster la cierra mientras se mira, al jugador le deja de llegar: se le dice, y no vuelve a salir sola al abrirla
  const avisar = useAvisar();
  const mirada = useRef<string | null>(null);
  useEffect(() => {
    if (abierta) { mirada.current = abierta.nombre; return; }
    if (!ver || !mirada.current) return;
    if (!esDm) avisar(`${mirada.current} ha cerrado`);
    mirada.current = null;
    setVer(null);
    setTrueque(false);
  }, [abierta, ver, avisar, esDm]);
  const pendientes = (estado.tratos ?? []).filter((t) => esperaA(t) === (esDm ? 'dm' : 'jugador'));
  // Por ciudad, en orden alfabético; las que no tienen ciudad, al final
  const porCiudad = [...tiendas.reduce((m, t) => m.set(t.ciudad?.trim() ?? '', [...(m.get(t.ciudad?.trim() ?? '') ?? []), t]), new Map<string, Tienda[]>())]
    .sort(([a], [b]) => (a ? (b ? a.localeCompare(b, 'es') : -1) : 1));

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

      {enTrueque.length > 0 && (
        <section className="panel ti-pendientes" aria-label="Trueques en marcha">
          <h2>Trueques en marcha</h2>
          <div className="tn-chips">
            {enTrueque.map((x) => {
              const ti = tiendas.find((y) => y.id === x.tiendaId);
              const pj = estado.personajes.find((p) => p.id === x.personajeId);
              return ti ? <button key={x.id} type="button" className="btn sec" onClick={() => { setVer(ti.id); setTrueque(true); }}>{pj?.nombre.split(' ')[0] ?? 'Alguien'} · {ti.nombre}{x.trueque?.aceptaJug ? ' · acepta' : ''}</button> : null;
            })}
          </div>
        </section>
      )}

      {tiendas.length === 0 ? (
        <PantallaVacia icono={UI.cofre} titulo={esDm ? 'Aún no hay tiendas' : 'No hay ninguna tienda abierta'} accion={esDm && { texto: 'Crear la primera', hacer: () => setEditar('nueva') }}>
          {esDm ? 'Crea una tienda, ponle vendedor y artículos, y ábrela cuando la party llegue.' : 'Cuando el Máster abra una, aparecerá aquí.'}
        </PantallaVacia>
      ) : (
        porCiudad.map(([ciudad, lista]) => {
          const nivel = reputacionEn(estado, ciudad || undefined);
          const pct = lista[0] ? pctTienda(estado, lista[0]) : 0;
          return (
            <section key={ciudad} className="ti-ciudad" aria-label={ciudad || 'Sin ciudad'}>
              <header className="ti-ciudad-cab">
                <h2>{ciudad || 'Sin ciudad'}</h2>
                <small>{lista.length === 1 ? '1 tienda' : `${lista.length} tiendas`}</small>
                {ciudad && <span className={`esc-rep r-${nivel}`} title="La reputación es de la ciudad: todas sus tiendas la comparten">Reputación: {NOMBRE_REPUTACION[nivel]} <b>{pct > 0 ? '+' : ''}{pct} %</b></span>}
              </header>
              <ul className="ti-rejilla">
                {lista.map((t) => <li key={t.id}><TarjetaTienda t={t} esDm={esDm} onEntrar={() => { setVer(t.id); setTrueque(false); }} /></li>)}
              </ul>
            </section>
          );
        })
      )}

      <HistorialTiendas />

      {/* Una sola ventana para el escaparate y el trueque: al cambiar de cara no se reinicia (tiendas/VentanaTienda.tsx) */}
      {abierta && !editar && <VentanaTienda key={abierta.id} t={abierta} en={trueque ? 'trueque' : 'escaparate'} onEn={(c) => setTrueque(c === 'trueque')} onEditar={() => setEditar(abierta.id)} onCerrar={() => { setTrueque(false); setVer(null); }} />}
      {editar && <CrearTienda t={editar === 'nueva' ? undefined : tiendas.find((x) => x.id === editar)} onCerrar={() => setEditar(null)} />}
    </main>
  );
}

const CORTO: Record<CategoriaTienda, string> = { marciales: 'Armas marciales', sencillas: 'Armas sencillas', armaduras: 'Armaduras', pociones: 'Pociones', equipo: 'Equipo' };

/** Una tienda en la lista: la portada de su escena, el vendedor y qué vende, con cuántos hay de cada cosa. */
function TarjetaTienda({ t, esDm, onEntrar }: { t: Tienda; esDm: boolean; onEntrar: () => void }) {
  const { estado } = useCofre();
  const v = vendedorDe(estado, t);
  const quedan = t.articulos.filter((a) => a.quedan !== 0);
  const cuantos = CATEGORIAS_TIENDA.map((c) => [c, quedan.filter((a) => categoriaTienda(a.datos) === c).length] as const).filter(([, n]) => n > 0);
  const tras = trastiendaDe(estado.tiendas ?? [], t);
  const conPuerta = !!tras || !!t.conTrastienda;
  const ini = (v?.nombre ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toLocaleUpperCase('es')).join('');
  return (
    <button type="button" className={`ti-tarjeta d-${t.diseno ?? 'taller'} ${esDm && !t.abierta ? 'cerrada' : ''}`} onClick={onEntrar} aria-label={`Entrar en ${t.nombre}`}>
      <span className="ti-portada">
        <MiniEscena diseno={t.diseno ?? 'taller'} vendedor={v} />
        {esDm && <span className={`ti-sello ${t.abierta ? 'on' : ''}`}>{t.abierta ? 'Abierta' : 'Cerrada'}</span>}
      </span>
      <span className="ti-cuerpo-t">
        <span className="ti-medallon"><Imagen src={v?.imagenUrl} alt="" siFalla={<b>{ini}</b>} /></span>
        <span className="ti-txt">
          <b>{t.nombre}</b>
          <small>{v ? `${v.nombre}${v.oficio ? ` · ${v.oficio}` : ''}` : 'Sin vendedor'}</small>
        </span>
      </span>
      {t.frase && <span className="ti-frase">{t.frase}</span>}
      <span className="ti-cats">
        {cuantos.map(([c, n]) => <span key={c}>{CORTO[c]} <b>{n}</b></span>)}
        {!!t.servicios?.length && <span>Servicios <b>{t.servicios.length}</b></span>}
        {!cuantos.length && !t.servicios?.length && <i>Aún no vende nada</i>}
        {conPuerta && <span className="ti-tras">Trastienda{esDm && tras ? ` · ${tras.abierta ? 'abierta' : 'cerrada'}` : ''}</span>}
      </span>
      <span className="ti-pie-t">
        <span>{quedan.length} {quedan.length === 1 ? 'artículo' : 'artículos'} a la venta</span>
        <span className="ti-entrar">Entrar<Icono d={UI.flecha} size={14} style={{ transform: 'rotate(-90deg)' }} /></span>
      </span>
    </button>
  );
}
