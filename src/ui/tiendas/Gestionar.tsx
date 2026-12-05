// Gestionar (C-7, tercera vuelta): la trastienda del Máster. Catálogo con precio, recompra, rebaja, existencias y
// visibilidad de cada artículo (uno a uno o varios a la vez); añadir de la biblioteca o del compendio; crear, duplicar
// y cambiar fichas con el mismo editor de objetos del cofre (se guardan en la biblioteca); ajustes, economía, servicios
// y plantillas. Se trabaja sobre un borrador que se guarda de una vez (`guardar-tienda`, deshacible); lo que cambia
// mientras tanto en la tienda (compras de la party, fichas nuevas) se mezcla con el borrador en vez de pisarse.
import { useEffect, useMemo, useRef, useState } from 'react';
import { cargarCompendio } from '../../data/compendio';
import type { DatosTienda } from '../../domain/accionesTiendas';
import { datosFicha } from '../../domain/biblioteca';
import { NOMBRE_HAB } from '../../domain/catalogo';
import type { EntradaCompendio, EntradaObjeto } from '../../domain/compendio';
import { CATEGORIAS, CLASE_RAREZA, capital } from '../../domain/reglas';
import {
  pcDePo, precioArticulo, SERVICIOS_MAX, TIPOS_SERVICIO, TIPOS_TIENDA, VENTA_PCT,
  type Articulo, type Servicio, type Tienda, type TipoServicio, type TipoTienda,
} from '../../domain/tiendas';
import type { Categoria, DatosFicha, Habilidad, Objeto } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { useEditor } from '../editorCtx';
import { UI } from '../iconos';
import { Icono, ImagenObjeto } from '../piezas';
import { Cifra } from './comun';
import { datosPlantilla, desdePlantilla, exportar, guardarPlantilla } from './plantillas';

type Apartado = 'catalogo' | 'ajustes' | 'economia' | 'servicios' | 'plantillas';
const APARTADOS: { id: Apartado; nombre: string }[] = [
  { id: 'catalogo', nombre: 'Catálogo' }, { id: 'ajustes', nombre: 'La tienda' }, { id: 'economia', nombre: 'Economía' },
  { id: 'servicios', nombre: 'Servicios' }, { id: 'plantillas', nombre: 'Plantillas' },
];
type Visible = 'visible' | 'oculto' | 'pausado';
/** JSON con las claves en orden: dos objetos iguales salen iguales aunque sus claves vengan en otro orden. */
const estable = (v: unknown): string => JSON.stringify(v, (_k, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));
const igual = (a: unknown, b: unknown) => estable(a) === estable(b);
const num = (s: string) => (s.trim() === '' ? undefined : Number(s.replace(',', '.')));
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('es');

/** Mezcla a tres bandas: lo que el borrador no ha tocado (igual que `antes`) se pone al día con `ahora`. */
function fusionarLista<T extends { id: string }>(antes: T[] = [], borrador: T[] = [], ahora: T[] = []): T[] {
  const enAntes = new Map(antes.map((x) => [x.id, x]));
  const enAhora = new Map(ahora.map((x) => [x.id, x]));
  const l = borrador.flatMap((x) => {
    const a = enAntes.get(x.id);
    const n = enAhora.get(x.id);
    if (!a) return [x]; // nuevo del borrador
    if (!n) return igual(a, x) ? [] : [x]; // quitado fuera; si lo cambiaste, se queda
    const r = { ...x } as Record<string, unknown>;
    for (const k of new Set([...Object.keys(a), ...Object.keys(n), ...Object.keys(x)])) {
      if (igual((a as Record<string, unknown>)[k], (x as Record<string, unknown>)[k])) r[k] = (n as Record<string, unknown>)[k];
    }
    return [Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)) as T];
  });
  const ids = new Set(borrador.map((x) => x.id));
  // Lo que apareció fuera (fichas creadas, lo que la party vendió) y no estaba antes
  return [...l, ...ahora.filter((x) => !enAntes.has(x.id) && !ids.has(x.id))];
}
function fusionar(antes: Tienda, borrador: Tienda, ahora: Tienda): Tienda {
  const r = { ...borrador } as Record<string, unknown>;
  for (const k of new Set([...Object.keys(antes), ...Object.keys(ahora), ...Object.keys(borrador)])) {
    if (k === 'articulos' || k === 'ocultos' || k === 'servicios') continue;
    if (igual((antes as unknown as Record<string, unknown>)[k], r[k])) r[k] = (ahora as unknown as Record<string, unknown>)[k];
  }
  const t = r as unknown as Tienda;
  return { ...t, articulos: fusionarLista(antes.articulos, borrador.articulos, ahora.articulos), ocultos: fusionarLista(antes.ocultos, borrador.ocultos, ahora.ocultos), servicios: fusionarLista(antes.servicios, borrador.servicios, ahora.servicios) };
}

/** Igual salvo la fecha y las listas vacías (el servidor las quita). */
const mismaTienda = (a: Tienda, b: Tienda) => {
  const n = (t: Tienda) => ({ ...t, actualizada: 0, ocultos: t.ocultos?.length ? t.ocultos : undefined, servicios: t.servicios?.length ? t.servicios : undefined });
  return igual(n(a), n(b));
};

const comoObjeto = (a: Articulo): Objeto => ({ ...(a.datos as Objeto), id: a.fichaId ?? a.id, cantidad: 1, propietario: { tipo: 'alijo' }, equipadoEn: null });

export function Gestionar({ t, onBorrada }: { t: Tienda; onBorrada: () => void }) {
  const { estado, hacerTiendas } = useCofre();
  const avisar = useAvisar();
  const [b, setB] = useState<Tienda>(t);
  const base = useRef(t);
  /** Tras guardar, lo que vuelva es lo guardado: sustituye al borrador. */
  const recienGuardada = useRef(false);
  const sucio = !mismaTienda(b, base.current);
  // Lo que cambia fuera mientras editas se mezcla con el borrador
  useEffect(() => {
    const antes = base.current;
    if (t === antes) return;
    base.current = t;
    if (recienGuardada.current) { recienGuardada.current = false; setB(t); return; }
    setB((actual) => (mismaTienda(actual, antes) ? t : fusionar(antes, actual, t)));
  }, [t]);
  const [apartado, setApartado] = useState<Apartado>('catalogo');
  const cambiar = (c: Partial<Tienda>) => setB((x) => ({ ...x, ...c }));

  const guardar = () => {
    const { id: _i, creada: _c, actualizada: _a, ...datos } = b;
    recienGuardada.current = true;
    const m = hacerTiendas({ tipo: 'guardar-tienda', tiendaId: t.id, datos: datos as DatosTienda });
    if (m) recienGuardada.current = false;
    else avisar(`${b.nombre}: cambios guardados`);
  };

  return (
    <div className="ti-gestion">
      <nav className="ti-gest-nav" aria-label="Apartados de la gestión">
        {APARTADOS.map((x) => <button key={x.id} type="button" className={`ti-gest-tab ${apartado === x.id ? 'on' : ''}`} aria-pressed={apartado === x.id} onClick={() => setApartado(x.id)}>{x.nombre}</button>)}
        <span className="ti-gest-hueco" />
        {sucio && <span className="ti-gest-sucio">Cambios sin guardar</span>}
        <button type="button" className="btn sec ti-btn-s" disabled={!sucio} onClick={() => setB(base.current)}>Descartar</button>
        <button type="button" className="btn pri ti-btn-s" disabled={!sucio} onClick={guardar}>Guardar cambios</button>
      </nav>
      <div className="ti-gest-cuerpo">
        {apartado === 'catalogo' && <Catalogo t={t} b={b} cambiar={cambiar} />}
        {apartado === 'ajustes' && <Ajustes b={b} cambiar={cambiar} />}
        {apartado === 'economia' && <Economia b={b} cambiar={cambiar} />}
        {apartado === 'servicios' && <EditorServicios b={b} cambiar={cambiar} />}
        {apartado === 'plantillas' && <Plantillas t={t} onBorrada={onBorrada} />}
      </div>
      {estado.tiendas && sucio && <p className="ti-gest-nota">Los cambios no llegan a la party hasta que los guardes.</p>}
    </div>
  );
}

// ── Catálogo ─────────────────────────────────────────────────────────────

function Catalogo({ t, b, cambiar }: { t: Tienda; b: Tienda; cambiar: (c: Partial<Tienda>) => void }) {
  const { estado, hacerTiendas } = useCofre();
  const editor = useEditor();
  const avisar = useAvisar();
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<'' | Visible>('');
  const [pct, setPct] = useState('');
  const todos = useMemo(() => [
    ...b.articulos.map((a) => ({ a, vis: (a.pausado ? 'pausado' : 'visible') as Visible })),
    ...(b.ocultos ?? []).map((a) => ({ a, vis: 'oculto' as Visible })),
  ], [b.articulos, b.ocultos]);
  const n = norm(q.trim());
  const lista = todos.filter((x) => (!n || norm(x.a.datos.nombre).includes(n)) && (!filtro || x.vis === filtro));
  const elegidos = todos.filter((x) => sel.has(x.a.id));

  /** Cambia artículos (estén a la vista u ocultos) y los mueve de lista si cambia su visibilidad. */
  const tocar = (ids: string[], f: (a: Articulo, vis: Visible) => { a: Articulo; vis: Visible } | null) => {
    const art: Articulo[] = [];
    const ocu: Articulo[] = [];
    for (const x of todos) {
      const r = ids.includes(x.a.id) ? f(x.a, x.vis) : x;
      if (!r) continue;
      if (r.vis === 'oculto') { const { pausado: _p, ...s } = r.a; ocu.push(s); } else art.push(r.vis === 'pausado' ? { ...r.a, pausado: true } : (({ pausado: _p, ...s }) => s)(r.a));
    }
    cambiar({ articulos: art, ocultos: ocu });
  };
  const uno = (id: string, c: Partial<Articulo>) => tocar([id], (a, vis) => ({ a: Object.fromEntries(Object.entries({ ...a, ...c }).filter(([, v]) => v !== undefined)) as unknown as Articulo, vis }));
  const ids = elegidos.map((x) => x.a.id);
  const lote = {
    precio: () => { const p = Number(pct.replace(',', '.')); if (!Number.isFinite(p) || !p) return; tocar(ids, (a, vis) => ({ a: { ...a, precioPo: Math.max(0, Math.round(a.precioPo * (100 + p)) / 100) }, vis })); setPct(''); },
    rebaja: () => { const p = Number(pct.replace(',', '.')); if (!Number.isFinite(p)) return; tocar(ids, (a, vis) => ({ a: { ...a, descuentoPct: p > 0 ? Math.min(100, Math.round(p)) : undefined }, vis })); setPct(''); },
    ver: (vis: Visible) => tocar(ids, (a) => ({ a, vis })),
    llenar: () => tocar(ids, (a, vis) => ({ a: a.quedan != null ? { ...a, quedan: a.maximo ?? a.inicial ?? a.quedan } : a, vis })),
    quitar: () => { if (confirm(`¿Quitar ${ids.length} artículos de la tienda? Sus fichas siguen en la biblioteca.`)) { tocar(ids, () => null); setSel(new Set()); } },
  };
  const elegir = (id: string, si: boolean) => setSel((s) => { const r = new Set(s); if (si) r.add(id); else r.delete(id); return r; });

  const anadir = (datos: DatosFicha, fichaId?: string) => {
    const a: Articulo = { id: crypto.randomUUID(), datos, ...(fichaId ? { fichaId } : {}), precioPo: datos.valorPo ?? 0 };
    cambiar({ articulos: [...b.articulos, a] });
    avisar(`${datos.nombre}: añadido (guarda para que llegue a la tienda)`);
  };
  const crear = (desde?: Articulo) => editor.ficha({
    titulo: desde ? `Duplicar ${desde.datos.nombre}` : 'Nuevo objeto para la tienda', boton: desde ? 'Crear la copia' : 'Crear y poner a la venta', cantidad: null,
    alGuardar: (o) => {
      const datos = datosFicha(o);
      // Se crea ya (ficha en la biblioteca y artículo en la tienda); llega al borrador con la mezcla
      return hacerTiendas({ tipo: 'crear-ficha-tienda', tiendaId: t.id, fichaId: `f-${crypto.randomUUID()}`, articuloId: crypto.randomUUID(), datos, precioPo: desde?.precioPo ?? datos.valorPo ?? 0, ...(desde?.quedan != null ? { quedan: desde.quedan } : {}) });
    },
  }, desde ? { ...comoObjeto(desde), id: crypto.randomUUID(), nombre: `${desde.datos.nombre} (copia)` } : undefined);
  const editarFicha = (a: Articulo) => {
    if (!a.fichaId || !(estado.biblioteca ?? []).some((f) => f.id === a.fichaId)) { avisar('Guarda la tienda primero: así este artículo tiene su ficha en la biblioteca', true); return; }
    editor.ficha({
      titulo: `Ficha de ${a.datos.nombre}`, boton: 'Guardar la ficha', cantidad: null,
      alGuardar: (o) => hacerTiendas({ tipo: 'editar-ficha-tienda', fichaId: a.fichaId!, datos: datosFicha(o) }),
    }, comoObjeto(a));
  };

  return (
    <div className="ti-catalogo">
      <div className="ti-cat-barra">
        <label className="ti-buscar"><Icono d={UI.lupa} size={16} /><input type="search" value={q} placeholder="Buscar en el catálogo" aria-label="Buscar en el catálogo" onChange={(e) => setQ(e.target.value)} /></label>
        <div className="ti-chips" role="group" aria-label="Ver">
          {([['', 'Todo'], ['visible', 'A la venta'], ['pausado', 'Pausado'], ['oculto', 'Secreto']] as const).map(([k, v]) => (
            <button key={k} type="button" className={`chip ${filtro === k ? 'on' : ''}`} aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{v} <small>{k ? todos.filter((x) => x.vis === k).length : todos.length}</small></button>
          ))}
        </div>
        <span className="ti-gest-hueco" />
        <button type="button" className="btn sec ti-btn-s" onClick={() => crear()}><Icono d={UI.mas} size={14} /> Crear objeto</button>
      </div>

      {elegidos.length > 0 && (
        <div className="ti-lote" role="toolbar" aria-label="Cambiar los elegidos">
          <b>{elegidos.length} elegidos</b>
          <label>%<input type="number" value={pct} placeholder="±10" aria-label="Porcentaje" onChange={(e) => setPct(e.target.value)} /></label>
          <button type="button" className="pbtn" onClick={lote.precio}>Ajustar precio</button>
          <button type="button" className="pbtn" onClick={lote.rebaja}>Poner rebaja</button>
          <span className="ti-lote-sep" />
          <button type="button" className="pbtn" onClick={() => lote.ver('visible')}>A la venta</button>
          <button type="button" className="pbtn" onClick={() => lote.ver('pausado')}>Pausar</button>
          <button type="button" className="pbtn" onClick={() => lote.ver('oculto')}>Hacer secreto</button>
          <button type="button" className="pbtn" onClick={lote.llenar}>Reponer</button>
          <button type="button" className="pbtn peligro" onClick={lote.quitar}><Icono d={UI.papelera} size={14} /> Quitar</button>
          <button type="button" className="ibtn" aria-label="Dejar de elegir" onClick={() => setSel(new Set())}><Icono d={UI.cruz} size={14} /></button>
        </div>
      )}

      <div className="ti-cat-tabla-caja">
        <table className="ti-tabla ti-cat-tabla">
          <thead>
            <tr>
              <th><input type="checkbox" aria-label="Elegir todos" checked={lista.length > 0 && lista.every((x) => sel.has(x.a.id))} onChange={(e) => setSel(e.target.checked ? new Set(lista.map((x) => x.a.id)) : new Set())} /></th>
              <th>Artículo</th><th>Precio (po)</th><th>Rebaja %</th><th>Final</th><th>Recompra (po)</th><th title="Quedan · con cuántos empezó · tope · repone al día">Existencias</th><th>Estado</th><th title="Se puede regatear">Regateo</th><th />
            </tr>
          </thead>
          <tbody>
            {lista.map(({ a, vis }) => {
              const { basePc, finalPc } = precioArticulo(b, a);
              const ficha = (estado.biblioteca ?? []).find((f) => f.id === a.fichaId);
              return (
                <tr key={a.id} className={`${CLASE_RAREZA[a.datos.rareza ?? 'común']} vis-${vis} ${sel.has(a.id) ? 'elegida' : ''}`}>
                  <td><input type="checkbox" aria-label={`Elegir ${a.datos.nombre}`} checked={sel.has(a.id)} onChange={(e) => elegir(a.id, e.target.checked)} /></td>
                  <td className="ti-cat-art">
                    <span className="ti-cat-img"><ImagenObjeto o={a.datos} /></span>
                    <span className="ti-cat-nom"><b>{a.datos.nombre}</b><small>{capital(a.datos.rareza ?? 'común')} · {a.datos.categoria}{ficha?.soloDm ? ' · ficha solo tuya' : ficha ? '' : ' · ficha al guardar'}</small></span>
                  </td>
                  <td><input type="number" min={0} step="0.1" value={a.precioPo} aria-label={`Precio de ${a.datos.nombre}`} onChange={(e) => uno(a.id, { precioPo: Math.max(0, num(e.target.value) ?? 0) })} /></td>
                  <td><input type="number" min={0} max={100} value={a.descuentoPct ?? ''} placeholder="—" aria-label={`Rebaja de ${a.datos.nombre}`} onChange={(e) => uno(a.id, { descuentoPct: num(e.target.value) || undefined })} /></td>
                  <td className="ti-cat-final"><Cifra pc={finalPc} antes={basePc} tam={13} /></td>
                  <td><input type="number" min={0} step="0.1" value={a.recompraPo ?? ''} placeholder={`${b.ventaPct ?? VENTA_PCT} %`} aria-label={`Recompra de ${a.datos.nombre}`} onChange={(e) => uno(a.id, { recompraPo: num(e.target.value) })} /></td>
                  <td className="ti-cat-stock">
                    <input type="number" min={0} value={a.quedan ?? ''} placeholder="∞" aria-label={`Quedan de ${a.datos.nombre}`} onChange={(e) => { const v = num(e.target.value); uno(a.id, v == null ? { quedan: undefined, inicial: undefined, maximo: undefined, reponer: undefined } : { quedan: Math.max(0, Math.floor(v)), ...(a.inicial == null ? { inicial: Math.max(0, Math.floor(v)) } : {}) }); }} />
                    {a.quedan != null && (
                      <>
                        <input type="number" min={0} value={a.inicial ?? ''} placeholder="ini." title="Con cuántos empezó" aria-label={`Existencias iniciales de ${a.datos.nombre}`} onChange={(e) => uno(a.id, { inicial: num(e.target.value) })} />
                        <input type="number" min={1} value={a.maximo ?? ''} placeholder="tope" title="Tope al reponer" aria-label={`Tope de ${a.datos.nombre}`} onChange={(e) => uno(a.id, { maximo: num(e.target.value) || undefined })} />
                        <input type="number" min={0} value={a.reponer ?? ''} placeholder="+/día" title="Cuántos repone cada día de la campaña" aria-label={`Reposición diaria de ${a.datos.nombre}`} onChange={(e) => uno(a.id, { reponer: num(e.target.value) || undefined })} />
                      </>
                    )}
                    {a.quedan === 0 && <span className="ti-agotado-mini">Agotado</span>}
                  </td>
                  <td>
                    <select value={vis} aria-label={`Estado de ${a.datos.nombre}`} onChange={(e) => tocar([a.id], (x) => ({ a: x, vis: e.target.value as Visible }))}>
                      <option value="visible">A la venta</option><option value="pausado">Pausado</option><option value="oculto">Secreto</option>
                    </select>
                  </td>
                  <td className="ti-cat-centro"><input type="checkbox" checked={a.negociable !== false} aria-label={`Se puede regatear ${a.datos.nombre}`} onChange={(e) => uno(a.id, { negociable: e.target.checked ? undefined : false })} /></td>
                  <td className="ti-cat-acc">
                    <button type="button" className="ibtn" title="Cambiar la ficha (en la biblioteca y en todas las tiendas)" aria-label={`Cambiar la ficha de ${a.datos.nombre}`} onClick={() => editarFicha(a)}><Icono d={UI.lapiz} size={14} /></button>
                    <button type="button" className="ibtn" title="Duplicar como objeto nuevo" aria-label={`Duplicar ${a.datos.nombre}`} onClick={() => crear(a)}><Icono d={UI.biblioteca} size={14} /></button>
                    <button type="button" className="ibtn" title="Quitar de la tienda" aria-label={`Quitar ${a.datos.nombre}`} onClick={() => tocar([a.id], () => null)}><Icono d={UI.papelera} size={14} /></button>
                  </td>
                </tr>
              );
            })}
            {lista.length === 0 && <tr><td colSpan={10} className="ti-vacio">{todos.length ? 'Nada coincide.' : 'La tienda no tiene nada todavía: añade objetos de la biblioteca o del compendio, o crea uno.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <Anadir b={b} onAnadir={anadir} />
    </div>
  );
}

/** Buscar en la biblioteca de la campaña y en el compendio para añadir artículos. */
function Anadir({ b, onAnadir }: { b: Tienda; onAnadir: (d: DatosFicha, fichaId?: string) => void }) {
  const { estado } = useCofre();
  const [q, setQ] = useState('');
  const [compendio, setCompendio] = useState<EntradaObjeto[]>();
  const [cat, setCat] = useState<Categoria | ''>('');
  useEffect(() => {
    if (compendio || q.trim().length < 2) return;
    let vivo = true;
    cargarCompendio().then((l: EntradaCompendio[]) => { if (vivo) setCompendio(l.filter((x): x is EntradaObjeto => x.categoria === 'objeto')); }).catch(() => { if (vivo) setCompendio([]); });
    return () => { vivo = false; };
  }, [q, compendio]);
  const n = norm(q.trim());
  const ya = new Set([...b.articulos, ...(b.ocultos ?? [])].map((a) => a.fichaId).filter(Boolean));
  const res = useMemo(() => {
    if (n.length < 2 && !cat) return [];
    const bib = (estado.biblioteca ?? []).filter((f) => (!n || norm(f.nombre).includes(n)) && (!cat || f.categoria === cat))
      .map((f) => ({ k: `b:${f.id}`, datos: datosFicha(f), fichaId: f.id, de: f.soloDm ? 'Biblioteca · solo tuya' : 'Biblioteca' }));
    const com = n.length < 2 ? [] : (compendio ?? []).filter((x) => norm(x.nombre).includes(n)).slice(0, 40)
      .map((x) => ({ k: `c:${x.id}`, datos: datosFicha(x.objeto), fichaId: undefined, de: `Compendio ${x.version}` }))
      .filter((x) => !cat || x.datos.categoria === cat);
    return [...bib, ...com].slice(0, 60);
  }, [n, cat, estado.biblioteca, compendio]);
  return (
    <section className="ti-anadir-caja" aria-label="Añadir artículos">
      <div className="ti-cat-barra">
        <h3 className="ti-sec">Añadir a la tienda</h3>
        <label className="ti-buscar"><Icono d={UI.biblioteca} size={16} /><input type="search" value={q} placeholder="Busca en la biblioteca o en el compendio…" aria-label="Buscar objeto para añadir" onChange={(e) => setQ(e.target.value)} /></label>
        <select value={cat} aria-label="Categoría" onChange={(e) => setCat(e.target.value as Categoria | '')}><option value="">Cualquier categoría</option>{CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}</select>
      </div>
      {res.length > 0 && (
        <ul className="ti-anadir-lista">
          {res.map((x) => (
            <li key={x.k} className={CLASE_RAREZA[x.datos.rareza ?? 'común']}>
              <span className="ti-cat-img"><ImagenObjeto o={x.datos} /></span>
              <span className="ti-cat-nom"><b>{x.datos.nombre}</b><small>{x.de} · {x.datos.valorPo ?? 0} po{x.fichaId && ya.has(x.fichaId) ? ' · ya está en la tienda' : ''}</small></span>
              <button type="button" className="pbtn" aria-label={`Añadir ${x.datos.nombre}`} onClick={() => onAnadir(x.datos as DatosFicha, x.fichaId)}><Icono d={UI.mas} size={14} />Añadir</button>
            </li>
          ))}
        </ul>
      )}
      {q.trim().length >= 2 && !res.length && <p className="ti-vacio">{compendio ? 'No hay nada con ese nombre.' : 'Buscando…'}</p>}
    </section>
  );
}

// ── La tienda: nombre, tipo, vendedor, lugar, imagen, apertura y notas ──

function Ajustes({ b, cambiar }: { b: Tienda; cambiar: (c: Partial<Tienda>) => void }) {
  const { estado, prepararImagen } = useCofre();
  const avisar = useAvisar();
  const fichero = useRef<HTMLInputElement>(null);
  const apertura = !b.abierta ? 'cerrada' : b.abiertaPara?.length ? 'algunos' : 'todos';
  const vendedor = (estado.conocidos ?? []).find((c) => c.id === b.vendedorId);
  return (
    <div className="ti-ajustes">
      <div className="ti-aj-img">
        <button type="button" className={`ti-aj-subir ${b.imagenUrl ? 'con' : ''}`} onClick={() => fichero.current?.click()} aria-label={b.imagenUrl ? 'Cambiar la imagen de la tienda' : 'Subir una imagen de la tienda'}>
          {b.imagenUrl ? <img src={b.imagenUrl} alt="" /> : vendedor?.imagenUrl ? <img src={vendedor.imagenUrl} alt="" className="prestada" /> : <Icono d={UI.camara} size={28} />}
          <span>{b.imagenUrl ? 'Cambiar imagen' : 'Imagen de la tienda'}</span>
        </button>
        {b.imagenUrl && <button type="button" className="enlace" onClick={() => cambiar({ imagenUrl: undefined })}>Quitar (se ve la del vendedor)</button>}
        <input ref={fichero} type="file" accept="image/*" hidden aria-label="Imagen de la tienda" onChange={(e) => {
          const f = e.target.files?.[0]; e.target.value = '';
          if (f) prepararImagen(f, 1200).then((url) => cambiar({ imagenUrl: url })).catch(() => avisar('No se ha podido abrir la imagen', true));
        }} />
      </div>
      <div className="ti-aj-campos">
        <label className="campo"><span className="k">Nombre</span><input value={b.nombre} maxLength={80} onChange={(e) => cambiar({ nombre: e.target.value })} /></label>
        <label className="campo"><span className="k">Tipo</span>
          <select value={b.tipo ?? 'general'} onChange={(e) => cambiar({ tipo: e.target.value as TipoTienda })}>{TIPOS_TIENDA.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
        </label>
        <label className="campo"><span className="k">Quién atiende</span>
          <select value={b.vendedorId ?? ''} onChange={(e) => cambiar({ vendedorId: e.target.value || undefined })}>
            <option value="">Elige del registro de personajes conocidos…</option>
            {(estado.conocidos ?? []).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </label>
        <label className="campo"><span className="k">Dónde está</span><input value={b.lugar ?? ''} maxLength={120} placeholder="Puerta Norte de Neverwinter" onChange={(e) => cambiar({ lugar: e.target.value })} /></label>
        <label className="campo ancho"><span className="k">Descripción (la ve la party)</span><textarea rows={3} maxLength={2000} value={b.descripcion ?? ''} placeholder="Huele a cuero curtido y a aceite de lámpara…" onChange={(e) => cambiar({ descripcion: e.target.value })} /></label>
        <fieldset className="campo ancho ti-apertura">
          <legend className="k">Quién puede entrar</legend>
          <div className="ti-chips">
            <button type="button" className={`chip ${apertura === 'cerrada' ? 'on' : ''}`} aria-pressed={apertura === 'cerrada'} onClick={() => cambiar({ abierta: false, abiertaPara: undefined })}>Cerrada</button>
            <button type="button" className={`chip ${apertura === 'todos' ? 'on' : ''}`} aria-pressed={apertura === 'todos'} onClick={() => cambiar({ abierta: true, abiertaPara: undefined })}>Abierta a toda la party</button>
            <button type="button" className={`chip ${apertura === 'algunos' ? 'on' : ''}`} aria-pressed={apertura === 'algunos'} onClick={() => cambiar({ abierta: true, abiertaPara: b.abiertaPara?.length ? b.abiertaPara : estado.personajes.slice(0, 1).map((p) => p.id) })}>Solo para algunos</button>
          </div>
          {apertura === 'algunos' && (
            <div className="ti-chips">
              {estado.personajes.map((p) => {
                const on = b.abiertaPara?.includes(p.id);
                return <label key={p.id} className="ti-check"><input type="checkbox" checked={!!on} onChange={(e) => { const l = (b.abiertaPara ?? []).filter((x) => x !== p.id); cambiar({ abiertaPara: e.target.checked ? [...l, p.id] : l.length ? l : b.abiertaPara }); }} /> {p.nombre}</label>;
              })}
            </div>
          )}
        </fieldset>
        <label className="campo ancho"><span className="k">Notas para la party</span><textarea rows={2} maxLength={2000} value={b.notas ?? ''} placeholder="Cierra al anochecer. No fía." onChange={(e) => cambiar({ notas: e.target.value })} /></label>
        <label className="campo ancho ti-solo-dm"><span className="k">Notas del Máster (no las ve nadie más)</span><textarea rows={3} maxLength={4000} value={b.notasDm ?? ''} placeholder="Vende a los Zhentarim por la puerta de atrás…" onChange={(e) => cambiar({ notasDm: e.target.value })} /></label>
      </div>
    </div>
  );
}

// ── Economía ─────────────────────────────────────────────────────────────

function Economia({ b, cambiar }: { b: Tienda; cambiar: (c: Partial<Tienda>) => void }) {
  const { estado } = useCofre();
  const habs = Object.keys(NOMBRE_HAB) as Habilidad[];
  const regateo = b.regateo ?? [];
  return (
    <div className="ti-economia">
      <section className="ti-eco-bloque">
        <h3 className="ti-sec">Comprar y vender</h3>
        <label className="ti-check"><input type="checkbox" checked={!b.sinCompras} onChange={(e) => cambiar({ sinCompras: !e.target.checked || undefined })} /> Vende a la party</label>
        <label className="ti-check"><input type="checkbox" checked={!b.sinVentas} onChange={(e) => cambiar({ sinVentas: !e.target.checked || undefined })} /> Compra lo que le vendan</label>
        <label className="ti-check"><input type="checkbox" checked={!b.sinReventa} onChange={(e) => cambiar({ sinReventa: !e.target.checked || undefined })} /> Pone a la venta lo que le venden</label>
        <label className="campo"><span className="k">Paga por lo que le venden (% del valor)</span><input type="number" min={0} max={200} value={b.ventaPct ?? VENTA_PCT} onChange={(e) => cambiar({ ventaPct: num(e.target.value) ?? VENTA_PCT })} /></label>
        <fieldset className="campo">
          <legend className="k">Dinero del comerciante</legend>
          <div className="ti-chips">
            <button type="button" className={`chip ${b.fondosPc == null ? 'on' : ''}`} aria-pressed={b.fondosPc == null} onClick={() => cambiar({ fondosPc: undefined })}>Sin límite</button>
            <button type="button" className={`chip ${b.fondosPc != null ? 'on' : ''}`} aria-pressed={b.fondosPc != null} onClick={() => cambiar({ fondosPc: b.fondosPc ?? pcDePo(500) })}>Limitado</button>
          </div>
          {b.fondosPc != null && <label className="ti-paga">Tiene (po)<input type="number" min={0} step="1" value={b.fondosPc / 100} onChange={(e) => cambiar({ fondosPc: pcDePo(Math.max(0, num(e.target.value) ?? 0)) })} /></label>}
          <small className="ti-ayuda">Sube con lo que vende y baja con lo que compra.</small>
        </fieldset>
      </section>
      <section className="ti-eco-bloque">
        <h3 className="ti-sec">Rebajas</h3>
        <label className="campo"><span className="k">Rebaja general (%)</span><input type="number" min={0} max={100} value={b.descuentoPct ?? ''} placeholder="0" onChange={(e) => cambiar({ descuentoPct: num(e.target.value) || undefined })} /></label>
        <span className="ti-sec">Rebaja por personaje (%)</span>
        <div className="ti-eco-rejilla">
          {estado.personajes.map((p) => (
            <label key={p.id} className="ti-eco-fila">{p.nombre}<input type="number" min={0} max={100} value={b.descuentosPj?.[p.id] ?? ''} placeholder="0" onChange={(e) => { const v = num(e.target.value); const { [p.id]: _f, ...r } = b.descuentosPj ?? {}; cambiar({ descuentosPj: v ? { ...r, [p.id]: v } : r }); }} /></label>
          ))}
        </div>
      </section>
      <section className="ti-eco-bloque">
        <h3 className="ti-sec">Precio por categoría (%)</h3>
        <small className="ti-ayuda">+20 = un 20 % más caro; −30 = un 30 % más barato.</small>
        <div className="ti-eco-rejilla">
          {CATEGORIAS.map((c) => (
            <label key={c} className="ti-eco-fila">{c}<input type="number" min={-100} max={100} value={b.modCategoria?.[c] ?? ''} placeholder="0" onChange={(e) => { const v = num(e.target.value); const { [c]: _f, ...r } = b.modCategoria ?? {}; cambiar({ modCategoria: v ? { ...r, [c]: v } : r }); }} /></label>
          ))}
        </div>
      </section>
      <section className="ti-eco-bloque">
        <h3 className="ti-sec">Regateo</h3>
        <small className="ti-ayuda">Con qué habilidades puede tirar la party al negociar. La tirada se apunta en el trato; el precio lo decides tú.</small>
        <div className="ti-eco-habs">
          {habs.map((h) => <label key={h} className="ti-check"><input type="checkbox" checked={regateo.includes(h)} onChange={(e) => cambiar({ regateo: e.target.checked ? [...regateo, h] : regateo.filter((x) => x !== h) })} /> {NOMBRE_HAB[h]}</label>)}
        </div>
      </section>
    </div>
  );
}

// ── Servicios ────────────────────────────────────────────────────────────

function EditorServicios({ b, cambiar }: { b: Tienda; cambiar: (c: Partial<Tienda>) => void }) {
  const l = b.servicios ?? [];
  const poner = (id: string, c: Partial<Servicio>) => cambiar({ servicios: l.map((s) => (s.id === id ? { ...s, ...c } : s)) });
  const nuevo = (tipo: TipoServicio) => cambiar({ servicios: [...l, { id: crypto.randomUUID(), tipo, nombre: TIPOS_SERVICIO.find((x) => x.id === tipo)!.nombre, precioPo: tipo === 'curacion' ? 10 : tipo === 'identificar' ? 20 : 5 }] });
  return (
    <div className="ti-serv-ed">
      <div className="ti-chips" role="group" aria-label="Añadir servicio">
        {TIPOS_SERVICIO.map((x) => <button key={x.id} type="button" className="chip" disabled={l.length >= SERVICIOS_MAX} onClick={() => nuevo(x.id)}><Icono d={UI.mas} size={12} /> {x.nombre}</button>)}
      </div>
      {l.length === 0 && <p className="ti-vacio">Sin servicios. Curación e identificar se hacen solos al aceptarlos; el resto los resuelves tú en la partida.</p>}
      {l.map((s) => {
        const tipo = TIPOS_SERVICIO.find((x) => x.id === s.tipo);
        return (
          <div key={s.id} className={`ti-serv-fila ${s.pausado ? 'apagado' : ''}`}>
            <label className="campo"><span className="k">{tipo?.nombre}{tipo?.auto ? ' · automático' : ''}</span><input value={s.nombre} maxLength={80} onChange={(e) => poner(s.id, { nombre: e.target.value })} /></label>
            <label className="campo corto"><span className="k">Precio (po)</span><input type="number" min={0} step="0.1" value={s.precioPo} onChange={(e) => poner(s.id, { precioPo: Math.max(0, num(e.target.value) ?? 0) })} /></label>
            <label className="campo"><span className="k">Descripción</span><input value={s.descripcion ?? ''} maxLength={1000} placeholder={tipo?.auto ?? ''} onChange={(e) => poner(s.id, { descripcion: e.target.value })} /></label>
            <label className="campo"><span className="k">Condiciones</span><input value={s.condiciones ?? ''} maxLength={300} placeholder="Solo de día" onChange={(e) => poner(s.id, { condiciones: e.target.value })} /></label>
            <label className="ti-check"><input type="checkbox" checked={!s.pausado} onChange={(e) => poner(s.id, { pausado: !e.target.checked || undefined })} /> Disponible</label>
            <button type="button" className="ibtn" aria-label={`Quitar ${s.nombre}`} onClick={() => cambiar({ servicios: l.filter((x) => x.id !== s.id) })}><Icono d={UI.papelera} size={14} /></button>
          </div>
        );
      })}
    </div>
  );
}

// ── Plantillas, copias y quitar ──────────────────────────────────────────

function Plantillas({ t, onBorrada }: { t: Tienda; onBorrada: () => void }) {
  const { hacerTiendas } = useCofre();
  const avisar = useAvisar();
  const duplicar = () => {
    const datos = desdePlantilla({ ...datosPlantilla(t), nombre: `${t.nombre} (copia)` });
    if (!hacerTiendas({ tipo: 'guardar-tienda', tiendaId: crypto.randomUUID(), datos })) avisar(`${datos.nombre}: creada (cerrada)`);
  };
  const reponer = () => { if (!hacerTiendas({ tipo: 'reponer-tienda', tiendaId: t.id, todo: true })) avisar('Existencias repuestas hasta su tope'); };
  const borrar = () => {
    if (!confirm(`¿Quitar la tienda ${t.nombre}? Sus tratos abiertos se cancelan; el historial de lo cerrado se queda.`)) return;
    if (!hacerTiendas({ tipo: 'borrar-tienda', tiendaId: t.id })) onBorrada();
  };
  return (
    <div className="ti-plantillas">
      <section className="ti-eco-bloque">
        <h3 className="ti-sec">Plantilla</h3>
        <p className="ti-ayuda">Guarda esta tienda tal como está (catálogo, precios, servicios y economía) para montarla en otro sitio o en otra campaña. No se lleva quién puede entrar ni las rebajas por personaje.</p>
        <div className="ti-botones">
          <button type="button" className="btn sec" onClick={() => { guardarPlantilla(t); avisar(`Plantilla «${t.nombre}» guardada en este navegador`); }}><Icono d={UI.biblioteca} size={16} /> Guardar como plantilla</button>
          <button type="button" className="btn sec" onClick={() => exportar(t)}><Icono d={UI.enlace} size={16} /> Exportar a un archivo</button>
          <button type="button" className="btn sec" onClick={duplicar}><Icono d={UI.mas} size={16} /> Duplicar la tienda</button>
        </div>
      </section>
      <section className="ti-eco-bloque">
        <h3 className="ti-sec">Existencias</h3>
        <p className="ti-ayuda">Lo que tiene reposición diaria se repone solo al pasar los días del reloj de la campaña. Aquí puedes llenarlo todo hasta su tope ahora.</p>
        <button type="button" className="btn sec" onClick={reponer}>Reponer todo</button>
      </section>
      <section className="ti-eco-bloque peligro">
        <h3 className="ti-sec">Quitar la tienda</h3>
        <button type="button" className="btn sec" onClick={borrar}><Icono d={UI.papelera} size={16} /> Quitar {t.nombre}</button>
      </section>
    </div>
  );
}
