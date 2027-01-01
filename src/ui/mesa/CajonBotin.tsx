// El cajón «Botín y tiendas» de la tira (solo el Máster): los cofres preparados, las tiendas y los objetos de la
// biblioteca, para arrastrarlos al mapa (o ponerlos en el centro de la vista con su botón, en tableta). Lo que hacen
// una vez puestos está en CosasMesa.tsx.
import { useMemo, useRef, useState } from 'react';
import { normalizar } from '../../domain/actor';
import { categoriasCofre, cofresDe, tiposCofreDe, vistaCofre } from '../../domain/cofres';
import type { SitioMapa } from '../../domain/cosasMapa';
import { herramientasDe } from '../../domain/herramientas';
import { CERO, monedasActivas, vacia } from '../../domain/monedas';
import { CLASE_RAREZA } from '../../domain/reglas';
import { tiendasDeLista, vendedorDe } from '../../domain/tiendas';
import { useCofre } from '../../store/cofre';
import { useCrearCofre } from '../abrirCofre';
import { ImagenCofre } from '../ImagenCofre';
import { ImagenObjeto, Moneda } from '../piezas';
import { Token } from '../Token';
import { propsArrastrar, type SoltarFicha } from './CapaFichas';
import { EntradaNumero } from '../EntradaNumero';

type Que = 'cofres' | 'tiendas' | 'objetos';
const NOMBRE: Record<Que, string> = { cofres: 'Cofres', tiendas: 'Tiendas', objetos: 'Objetos' };
/** Los objetos que se pintan de una vez: con más, se busca. */
const OBJETOS_MAX = 60;

export function CajonBotin({ escenaId, onPoner }: { escenaId: string | undefined; onPoner: (d: SoltarFicha) => void }) {
  const { estado, hacerMesa } = useCofre();
  const h = herramientasDe(estado);
  const crear = useCrearCofre();
  const pestanas: Que[] = [...(h.cofres ? ['cofres' as const] : []), ...(h.tiendas ? ['tiendas' as const] : []), 'objetos'];
  const poner = useRef(onPoner);
  poner.current = onPoner;
  const [que, setQue] = useState<Que>(pestanas[0]);
  const [buscar, setBuscar] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [escondido, setEscondido] = useState(false);
  const [dinero, setDinero] = useState({ ...CERO });
  const q = normalizar(buscar);
  const casa = (n: string) => !q || normalizar(n).includes(q);
  const porNombre = (a: { nombre: string }, b: { nombre: string }) => a.nombre.localeCompare(b.nombre, 'es');
  const cofres = cofresDe(estado).filter((c) => !c.plantilla && casa(c.nombre)).sort(porNombre);
  const tiendas = tiendasDeLista(estado.tiendas ?? []).filter((t) => casa(t.nombre) || casa(vendedorDe(estado, t)?.nombre ?? '')).sort(porNombre);
  const objetos = useMemo(() => (estado.biblioteca ?? []).filter((f) => !q || normalizar(f.nombre).includes(q)).sort(porNombre), [estado.biblioteca, q]);
  const donde = (s: SitioMapa | undefined) => (s ? <span className="ya">{s.escenaId === escenaId ? 'En el mapa' : `En ${estado.escenas?.find((x) => x.id === s.escenaId)?.nombre ?? 'otra escena'}`}</span> : null);
  const boton = (d: SoltarFicha, nombre: string, s?: SitioMapa, conCriatura = false) => (conCriatura || (s?.escenaId === escenaId && s) ? (
    <button type="button" className="btn sec peq" aria-label={`Quitar ${nombre} del mapa`}
      onClick={() => hacerMesa({ tipo: 'poner-cosa', cosa: 'cofre' in d ? 'cofre' : 'tienda', cosaId: 'cofre' in d ? d.cofre : 'tienda' in d ? d.tienda : '', sitio: null })}>Quitar</button>
  ) : <button type="button" className="btn sec peq" onClick={() => onPoner(d)} aria-label={`Poner ${nombre} en el centro del mapa`}>Al mapa</button>);
  const vacio = que === 'cofres' ? (cofresDe(estado).length ? 'Ninguno se llama así.' : 'No hay cofres: saca uno de una categoría o prepáralos en Cofres de botín.')
    : que === 'tiendas' ? (estado.tiendas?.length ? 'Ninguna se llama así.' : 'No hay tiendas: móntalas en Tiendas, en el cofre.')
    : (estado.biblioteca?.length ? 'Ninguno se llama así.' : 'La biblioteca está vacía.');
  const hay = { cofres, tiendas, objetos }[que].length;
  return (
    <div className="mesa-cri cb">
      <div className="mesa-cri-cab"><b>Botín y tiendas</b></div>
      <div className="cb-pestanas" role="tablist" aria-label="Qué poner en el mapa">
        {pestanas.map((p) => <button key={p} type="button" role="tab" aria-selected={que === p} className={que === p ? 'on' : ''} onClick={() => setQue(p)}>{NOMBRE[p]}</button>)}
      </div>
      <label className="mesa-cri-buscar">
        <span className="sr-only">Buscar en {NOMBRE[que]}</span>
        <input type="search" placeholder={que === 'objetos' ? 'Buscar en la biblioteca…' : `Buscar en ${NOMBRE[que].toLowerCase()}…`} value={buscar} onChange={(e) => setBuscar(e.target.value)} />
      </label>
      {que === 'objetos' && (
        <div className="cb-opciones">
          <label>Cantidad <EntradaNumero min={1} max={999} value={cantidad} onChange={(e) => setCantidad(Math.max(1, Math.min(999, Math.floor(Number(e.target.value) || 1))))} /></label>
          <label title="La party no lo ve hasta que se lo enseñes"><input type="checkbox" checked={escondido} onChange={(e) => setEscondido(e.target.checked)} /> Escondido</label>
        </div>
      )}
      {!escenaId ? <p className="mesa-vacio">Abre una escena para poner cosas en ella.</p> : !hay && <p className="mesa-vacio">{vacio}</p>}
      {escenaId && que === 'objetos' && (
        <div className="cb-monedas" {...(vacia(dinero) ? {} : propsArrastrar({ monedas: dinero, ...(escondido ? { escondido: true } : {}) }))}>
          {monedasActivas(estado).map((k) => (
            <label key={k}><Moneda k={k} tam={22} />
              <input inputMode="numeric" aria-label={`Cuántas ${k.toUpperCase()}`} placeholder="0" value={dinero[k] || ''} onFocus={(e) => e.target.select()}
                onChange={(e) => setDinero({ ...dinero, [k]: Math.min(999999, parseInt(e.target.value.replace(/\D/g, ''), 10) || 0) })} />
            </label>
          ))}
          <button type="button" className="btn sec peq" disabled={vacia(dinero)} title={vacia(dinero) ? 'Escribe antes cuántas monedas' : undefined} onClick={() => onPoner({ monedas: dinero, ...(escondido ? { escondido: true } : {}) })}>Al mapa</button>
        </div>
      )}
      {escenaId && que === 'cofres' && (
        <select className="cb-nuevo" value="" aria-label="Poner un cofre nuevo en el mapa" title="Sale ya sorteado y la party no lo ve hasta que lo enseñes"
          onChange={(e) => {
            const cat = categoriasCofre(tiposCofreDe(estado)).find((c) => c.id === e.target.value);
            const id = cat && crear(cat);
            // Al siguiente fotograma, con el cofre ya creado
            if (id) requestAnimationFrame(() => poner.current({ cofre: id }));
          }}>
          <option value="">Poner uno nuevo…</option>
          {categoriasCofre(tiposCofreDe(estado)).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      )}
      <ul className="mesa-cri-lista">
        {escenaId && que === 'cofres' && cofres.map((c) => {
          const v = vistaCofre(c);
          return (
            <li key={c.id} {...propsArrastrar({ cofre: c.id })} title={`Arrastra ${c.nombre} al mapa`}>
              <ImagenCofre v={v} abierto={!!c.abierto} size={42} />
              <span className="tx"><b>{c.nombre}</b><span>{v.nombre !== c.nombre && `${v.nombre} · `}{c.abierto ? 'abierto' : c.visible ? 'a la vista' : 'la party no lo ve'}</span>{donde(c.mapa)}</span>
              {boton({ cofre: c.id }, c.nombre, c.mapa)}
            </li>
          );
        })}
        {escenaId && que === 'tiendas' && tiendas.map((t) => {
          const v = vendedorDe(estado, t);
          const cri = t.enCriatura ? estado.instancias?.find((i) => i.id === t.enCriatura) : undefined;
          return (
            <li key={t.id} {...propsArrastrar({ tienda: t.id })} title={`Arrastra ${t.nombre} al mapa, o encima de una criatura para que la lleve ella`}>
              <Token nombre={v?.nombre ?? t.nombre} token={v?.imagenUrl} tam={36} pv={1} max={1} modoVida="oculta" bando="aliado" />
              <span className="tx"><b>{t.nombre}</b><span>{[v?.nombre, t.abierta ? 'abierta' : 'cerrada: la party no la ve'].filter(Boolean).join(' · ')}</span>{cri ? <span className="ya">La lleva {cri.nombre}</span> : donde(t.mapa)}</span>
              {boton({ tienda: t.id }, t.nombre, t.mapa, !!cri)}
            </li>
          );
        })}
        {escenaId && que === 'objetos' && objetos.slice(0, OBJETOS_MAX).map((f) => {
          const d: SoltarFicha = { objeto: f.id, cantidad, ...(escondido ? { escondido: true } : {}) };
          return (
            <li key={f.id} className={CLASE_RAREZA[f.rareza]} {...propsArrastrar(d)} title={`Arrastra ${f.nombre} al mapa`}>
              <span className="cm-img"><ImagenObjeto o={f} /></span>
              <span className="tx"><b>{f.nombre}</b><span>{f.categoria}, {f.rareza}</span></span>
              {boton(d, f.nombre)}
            </li>
          );
        })}
      </ul>
      {que === 'objetos' && objetos.length > OBJETOS_MAX && <p className="mesa-pista">Salen {OBJETOS_MAX} de {objetos.length}: busca por nombre.</p>}
    </div>
  );
}
