// «Tiendas» (C-7; escaparate y trueque desde el 2026-12-12): la lista de tiendas. Al entrar en una, su escaparate
// (tiendas/Escaparate.tsx) y, por la pestaña del borde, el trueque (tiendas/Trueque.tsx); el Máster las crea y edita
// con tiendas/CrearTienda.tsx. Los tratos de regateo de antes siguen saliendo aquí para responderlos. Dominio en
// domain/tiendas.ts y accionesTiendas.ts.
import { useEffect, useState } from 'react';
import { esperaA, tiendasDeLista, vendedorDe } from '../domain/tiendas';
import { useCofre } from '../store/cofre';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';
import { CrearTienda } from './tiendas/CrearTienda';
import { Escaparate } from './tiendas/Escaparate';
import { Trueque } from './tiendas/Trueque';
import { TarjetaTrato } from './TratoEnDirecto';
import '../styles/tiendas.css';

/** `abrir`: el id de una tienda para entrar directo en su trueque (desde el aviso de un trueque nuevo). */
export function Tiendas({ abrir }: { abrir?: string } = {}) {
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
        <div className="bib-vacia"><h2>{esDm ? 'Aún no hay tiendas' : 'No hay ninguna tienda abierta'}</h2><p>{esDm ? 'Crea una tienda, ponle vendedor y artículos, y ábrela cuando la party llegue.' : 'Cuando el Máster abra una, aparecerá aquí.'}</p></div>
      ) : (
        <ul className="cr-rejilla" aria-label="Tiendas">
          {tiendas.map((t) => {
            const v = vendedorDe(estado, t);
            return (
              <li key={t.id}>
                <button type="button" className="cr-carta ti-carta" onClick={() => { setVer(t.id); setTrueque(false); }}>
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
      {abierta && !editar && trueque && <Trueque t={abierta} onVolver={() => setTrueque(false)} onCerrar={() => { setTrueque(false); setVer(null); }} />}
      {editar && <CrearTienda t={editar === 'nueva' ? undefined : tiendas.find((x) => x.id === editar)} onCerrar={() => setEditar(null)} />}
    </main>
  );
}
