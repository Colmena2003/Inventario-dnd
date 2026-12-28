// Biblioteca de objetos: todo lo que la party ha conocido y, para el Máster, su almacén ordenado en carpetas y
// etiquetas (docs/hoja-de-ruta/BIBLIOTECA-Y-BOTIN.md, fase 1). Dos vistas: Tabla (filas y columnas, como un compendio)
// y Estantería (cartas grandes). El Máster crea con la fila de arriba (nombre + Enter), cambia celdas sin salir de la
// tabla, selecciona varias filas para moverlas, etiquetarlas, copiarlas o quitarlas, y arrastra filas a una carpeta.
// Todo se deshace con Ctrl+Z. Los jugadores ven lo mismo sin carpetas, etiquetas ni edición.

import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent as KeyboardEventReact, type ReactNode } from 'react';
import { cuantos } from '../domain/texto';
import type { CambiosFichas } from '../domain/accionesBiblioteca';
import { objetosDeFicha } from '../domain/biblioteca';
import {
  admiteVariantes, arbolCarpetas, coincideBusqueda, datosCopia, datosFichaNueva, enCarpeta, etiquetasUsadas, nombreCopia, normEtiqueta,
  variantesMagicas, type OrganizacionFicha,
} from '../domain/bibliotecaMaster';
import { puedeVerOculto } from '../domain/contenedores';
import { cumpleEdicion, edicionDe, type FiltroEdicion } from '../domain/ediciones';
import { cumpleFiltros } from '../domain/filtros';
import { CATEGORIAS, CLASE_RAREZA, fmtKg, nombreDe, nuevoId, primerNombre, RAREZAS } from '../domain/reglas';
import type { Categoria, DatosFicha, FichaObjeto, Objeto, Rareza } from '../domain/tipos';
import { usa } from '../domain/herramientas';
import { useCofre } from '../store/cofre';
import { useDetalle } from './detalleCtx';
import { EtiquetaEdicion, SelectorEdicion } from './Edicion';
import { useFiltros } from './filtrosCtx';
import { GemaRareza } from './GemaRareza';
import { ValorPo } from './Dinero';
import { claseDe, UI } from './iconos';
import { Esquinas, Icono, ImagenObjeto } from './piezas';
import '../styles/bibliotecaTabla.css';

type Quien = 'todos' | 'party' | 'nadie';
type Vista = 'tabla' | 'estanteria';
type Campo = 'nombre' | 'rareza' | 'categoria' | 'carpeta' | 'valor' | 'peso' | 'quien' | 'actualizada';
/** null: todas; '': sin carpeta; si no, la ruta. */
type FiltroCarpeta = string | null;

const FILA = 44;
const DE_MAS = 8;
const CLAVE_VISTA = 'cofre:biblioteca-vista';
const escribiendo = (t: EventTarget | null) => t instanceof Element && !!t.closest('input, textarea, select, [contenteditable="true"]');

export function Biblioteca({ busqueda }: { busqueda: string }) {
  const { estado, actor, rol, hacerBiblioteca } = useCofre();
  const dm = rol?.tipo === 'dm';
  const detalle = useDetalle();
  const { filtros } = useFiltros();
  const [vista, setVistaGuardada] = useState<Vista>(() => (localStorage.getItem(CLAVE_VISTA) as Vista | null) ?? (dm ? 'tabla' : 'estanteria'));
  const setVista = (v: Vista) => { setVistaGuardada(v); try { localStorage.setItem(CLAVE_VISTA, v); } catch { /* sin sitio: vale hasta recargar */ } };
  const [q, setQ] = useState('');
  const [quien, setQuien] = useState<Quien>('todos');
  const [rarezas, setRarezas] = useState<Rareza[]>([]);
  const [cat, setCat] = useState<Categoria | null>(null);
  const [carpeta, setCarpeta] = useState<FiltroCarpeta>(null);
  const [etiqueta, setEtiqueta] = useState<string | null>(null);
  const [orden, setOrden] = useState<{ campo: Campo; asc: boolean }>({ campo: 'actualizada', asc: false });
  // Propone la edición de la partida; los objetos sin edición salen siempre
  const [ed, setEd] = useState<FiltroEdicion>(() => edicionDe(estado));
  const [sel, setSel] = useState<Set<string>>(new Set());
  const ancla = useRef<string | null>(null);
  const refBuscar = useRef<HTMLInputElement>(null);
  const refNueva = useRef<HTMLInputElement>(null);

  // Lo oculto solo lo ve el jugador al que se reservó
  const fichas = useMemo(() => (estado.biblioteca ?? []).filter((f) => puedeVerOculto(estado, actor, f.ocultaPara ?? f.soloPara)), [estado, actor]);
  const tienen = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const f of fichas) m.set(f.id, [...new Set(objetosDeFicha(estado, f.id).map((o) => primerNombre(nombreDe(estado, o.propietario))))]);
    return m;
  }, [estado, fichas]);
  const carpetas = useMemo(() => arbolCarpetas(fichas), [fichas]);
  const etiquetas = useMemo(() => etiquetasUsadas(fichas), [fichas]);
  const perdidas = fichas.filter((f) => !tienen.get(f.id)?.length).length;

  const visibles = useMemo(() => {
    const texto = `${q} ${busqueda}`;
    const l = fichas
      .filter((f) => quien === 'todos' || (quien === 'party') === (tienen.get(f.id)?.length ?? 0) > 0)
      .filter((f) => !rarezas.length || rarezas.includes(f.rareza))
      .filter((f) => !cat || f.categoria === cat)
      .filter((f) => cumpleEdicion(f.edicion, ed))
      .filter((f) => carpeta === null || (carpeta === '' ? !f.carpeta : enCarpeta(f, carpeta)))
      .filter((f) => !etiqueta || !!f.etiquetas?.includes(etiqueta))
      // Los filtros de la barra de arriba: las fichas no tienen dueño ni equipo, se miran por lo que describen
      .filter((f) => cumpleFiltros({ ...f, propietario: { tipo: 'alijo' }, equipadoEn: null, cantidad: 1 } as Objeto, { ...filtros, rasgos: filtros.rasgos.filter((r) => r !== 'equipado') }))
      .filter((f) => coincideBusqueda(dm ? f : { ...f, etiquetas: undefined, carpeta: undefined }, texto));
    const nombre = (a: FichaObjeto, b: FichaObjeto) => a.nombre.localeCompare(b.nombre, 'es');
    const cmp: Record<Campo, (a: FichaObjeto, b: FichaObjeto) => number> = {
      nombre,
      rareza: (a, b) => RAREZAS.indexOf(a.rareza) - RAREZAS.indexOf(b.rareza),
      categoria: (a, b) => CATEGORIAS.indexOf(a.categoria) - CATEGORIAS.indexOf(b.categoria),
      carpeta: (a, b) => (a.carpeta ?? '￿').localeCompare(b.carpeta ?? '￿', 'es'),
      valor: (a, b) => a.valorPo - b.valorPo,
      peso: (a, b) => a.pesoKg - b.pesoKg,
      quien: (a, b) => (tienen.get(a.id)?.join(', ') ?? '').localeCompare(tienen.get(b.id)?.join(', ') ?? '', 'es'),
      actualizada: (a, b) => a.actualizada - b.actualizada,
    };
    const s = orden.asc ? 1 : -1;
    return l.sort((a, b) => s * cmp[orden.campo](a, b) || nombre(a, b));
  }, [fichas, tienen, q, busqueda, quien, rarezas, cat, ed, carpeta, etiqueta, orden, dm, filtros]);

  // La selección solo guarda lo que sigue a la vista
  const elegidas = useMemo(() => visibles.filter((f) => sel.has(f.id)), [visibles, sel]);

  const editar = (ids: string[], cambios: CambiosFichas) => { if (ids.length) hacerBiblioteca({ tipo: 'bib-editar', fichaIds: ids, cambios }); };
  const crear = (datos: (DatosFicha & OrganizacionFicha)[]) => {
    if (!datos.length) return [];
    const nuevas = datos.map((d) => ({ id: nuevoId('f'), datos: d }));
    return hacerBiblioteca({ tipo: 'bib-crear', fichas: nuevas }) ? [] : nuevas.map((n) => n.id);
  };
  const duplicar = (l: FichaObjeto[]) => {
    const usados = fichas.map((f) => f.nombre);
    const ids = crear(l.map((f) => { const n = nombreCopia(f.nombre, usados); usados.push(n); return { ...datosCopia(f), nombre: n }; }));
    if (ids.length) setSel(new Set(ids));
  };
  const variantes = (l: FichaObjeto[]) => {
    const ids = crear(l.filter(admiteVariantes).flatMap(variantesMagicas));
    if (ids.length) setSel(new Set(ids));
  };
  const quitar = (l: FichaObjeto[]) => {
    if (!hacerBiblioteca({ tipo: 'bib-olvidar', fichaIds: l.map((f) => f.id) })) setSel(new Set());
  };

  const nuevaDesdeVista = (nombre: string) => {
    const unaRareza = rarezas.length === 1 ? rarezas[0] : undefined;
    const ids = crear([datosFichaNueva(nombre, {
      ...(cat ? { categoria: cat } : {}),
      ...(unaRareza ? { rareza: unaRareza } : {}),
      ...(carpeta ? { carpeta } : {}),
      ...(etiqueta ? { etiquetas: [etiqueta] } : {}),
    })]);
    // Con un orden que la escondería, se vuelve a «Recién cambiadas» para verla arriba
    if (ids.length) setOrden({ campo: 'actualizada', asc: false });
    return ids.length > 0;
  };

  const elegir = (id: string, ev: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) => {
    setSel((antes) => {
      const r = new Set(ev.ctrlKey || ev.metaKey || ev.shiftKey ? antes : []);
      if (ev.shiftKey && ancla.current) {
        const i = visibles.findIndex((f) => f.id === ancla.current);
        const j = visibles.findIndex((f) => f.id === id);
        if (i >= 0 && j >= 0) for (const f of visibles.slice(Math.min(i, j), Math.max(i, j) + 1)) r.add(f.id);
        return r;
      }
      if (antes.has(id) && (ev.ctrlKey || ev.metaKey)) r.delete(id); else r.add(id);
      ancla.current = id;
      return r;
    });
  };
  const marcar = (id: string, si: boolean, shift: boolean) => {
    if (shift) { elegir(id, { shiftKey: true, ctrlKey: false, metaKey: false }); return; }
    setSel((antes) => { const r = new Set(antes); if (si) r.add(id); else r.delete(id); return r; });
    ancla.current = id;
  };

  // Atajos: / buscar, N nuevo, Supr (en Mac, la tecla de borrar) quitar, Ctrl+D copiar, Esc soltar la selección
  const atajos = useRef<(e: KeyboardEvent) => void>(() => {});
  atajos.current = (e) => {
    if (escribiendo(e.target) || document.querySelector('[aria-modal="true"]')) return;
    if (e.key === '/') { e.preventDefault(); refBuscar.current?.focus(); return; }
    if (!dm) return;
    if ((e.key === 'n' || e.key === 'N') && !e.ctrlKey && !e.metaKey && vista === 'tabla') { e.preventDefault(); refNueva.current?.focus(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && elegidas.length) { e.preventDefault(); quitar(elegidas); }
    else if ((e.ctrlKey || e.metaKey) && (e.key === 'd' || e.key === 'D') && elegidas.length) { e.preventDefault(); duplicar(elegidas); }
    else if (e.key === 'Escape' && sel.size) setSel(new Set());
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => atajos.current(e);
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);

  const soltarEnCarpeta = (ruta: string | null) => (ev: DragEvent) => {
    ev.preventDefault();
    const id = ev.dataTransfer.getData('text/x-ficha');
    if (!id) return;
    editar(sel.has(id) ? [...sel] : [id], { carpeta: ruta });
  };
  const alArrastrar = (id: string) => (ev: DragEvent) => {
    ev.dataTransfer.setData('text/x-ficha', id);
    ev.dataTransfer.effectAllowed = 'move';
    const n = sel.has(id) ? sel.size : 1;
    if (n > 1) ev.dataTransfer.setData('text/plain', `${n} objetos`);
  };

  const hayFiltros = !!(q || rarezas.length || cat || quien !== 'todos' || carpeta !== null || etiqueta);
  const limpiar = () => { setQ(''); setRarezas([]); setCat(null); setQuien('todos'); setCarpeta(null); setEtiqueta(null); };

  return (
    <main className={`biblioteca bib-v2 ${dm ? 'es-dm' : ''}`}>
      <header className="panel bib-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={UI.biblioteca} />
          <div>
            <h1>Biblioteca de objetos</h1>
            <span>
              {cuantos(fichas.length, 'objeto', 'objetos')} · {perdidas} que no tiene nadie
              {dm ? ' · lo que creas aquí es secreto hasta que lo des · Ctrl+Z deshace' : ' · se guardan solos al crearlos o editarlos'}
            </span>
          </div>
        </div>
        <div className="bib-filtros">
          <label className="bib-buscar">
            <Icono d={UI.lupa} size={16} />
            <input ref={refBuscar} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={dm ? 'Buscar: nombre, etiqueta, carpeta…  ( / )' : 'Buscar…  ( / )'} aria-label="Buscar en la biblioteca" />
          </label>
          <SelectorEdicion valor={ed} onCambio={setEd} todas />
          <div className="bib-vistas" role="group" aria-label="Vista">
            <button type="button" className={`chip ${vista === 'tabla' ? 'on' : ''}`} aria-pressed={vista === 'tabla'} onClick={() => setVista('tabla')}>Tabla</button>
            <button type="button" className={`chip ${vista === 'estanteria' ? 'on' : ''}`} aria-pressed={vista === 'estanteria'} onClick={() => setVista('estanteria')}>Estantería</button>
          </div>
        </div>
        <div className="bib-chips">
          <div className="filtros" role="group" aria-label="Quién lo tiene">
            {([['todos', 'Todos'], ['party', 'En la party'], ['nadie', 'Nadie lo tiene']] as [Quien, string][]).map(([k, t]) => (
              <button key={k} type="button" className={`chip ${quien === k ? 'on' : ''}`} aria-pressed={quien === k} onClick={() => setQuien(k)}>{t}</button>
            ))}
          </div>
          <span className="bib-sep" />
          <div className="filtros" role="group" aria-label="Rareza">
            {RAREZAS.map((r) => {
              const on = rarezas.includes(r);
              return (
                <button key={r} type="button" className={`chip bib-chip-rareza ${on ? 'on' : ''}`} aria-pressed={on} title={r}
                  onClick={() => setRarezas(on ? rarezas.filter((x) => x !== r) : [...rarezas, r])}>
                  <GemaRareza rareza={r} size={15} texto />
                </button>
              );
            })}
          </div>
          <span className="bib-sep" />
          <select className="bib-select" value={cat ?? ''} onChange={(e) => setCat((e.target.value || null) as Categoria | null)} aria-label="Categoría">
            <option value="">Todas las categorías</option>
            {CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {hayFiltros && <button type="button" className="chip bib-limpiar" onClick={limpiar}><Icono d={UI.cruz} size={12} /> Quitar filtros</button>}
          <span className="bib-cuenta">{visibles.length} de {fichas.length}</span>
        </div>
      </header>

      <div className="bib-cuerpo">
        {dm && (
          <nav className="panel bib-lateral" aria-label="Carpetas y etiquetas">
            <h2>Carpetas</h2>
            <ul className="bib-carpetas">
              <NodoLateral activo={carpeta === null} onClick={() => setCarpeta(null)} total={fichas.length} nivel={0} onDrop={soltarEnCarpeta(null)}>Todas</NodoLateral>
              <NodoLateral activo={carpeta === ''} onClick={() => setCarpeta('')} total={fichas.filter((f) => !f.carpeta).length} nivel={0} onDrop={soltarEnCarpeta(null)}>Sin carpeta</NodoLateral>
              {carpetas.map((n) => (
                <NodoLateral key={n.ruta} activo={carpeta === n.ruta} onClick={() => setCarpeta(n.ruta)} total={n.total} nivel={n.nivel} onDrop={soltarEnCarpeta(n.ruta)} titulo={n.ruta}>
                  {n.nombre}
                </NodoLateral>
              ))}
            </ul>
            {!carpetas.length && <p className="bib-pista">Selecciona filas y usa «Mover a carpeta» para crear la primera.</p>}
            <h2>Etiquetas</h2>
            {etiquetas.length ? (
              <div className="bib-etiquetas">
                {etiquetas.map(({ etiqueta: t, total }) => (
                  <button key={t} type="button" className={`chip ${etiqueta === t ? 'on' : ''}`} aria-pressed={etiqueta === t} onClick={() => setEtiqueta(etiqueta === t ? null : t)}>
                    #{t} <small>{total}</small>
                  </button>
                ))}
              </div>
            ) : <p className="bib-pista">Aún no hay etiquetas: ponlas a varias filas a la vez desde la selección.</p>}
          </nav>
        )}

        <section className="bib-principal">
          {dm && elegidas.length > 0 && (
            <BarraLote
              elegidas={elegidas}
              carpetas={carpetas.map((n) => n.ruta)}
              etiquetas={etiquetas.map((t) => t.etiqueta)}
              llevadas={elegidas.filter((f) => tienen.get(f.id)?.length).length}
              editar={(c) => editar(elegidas.map((f) => f.id), c)}
              duplicar={() => duplicar(elegidas)}
              variantes={() => variantes(elegidas)}
              quitar={() => quitar(elegidas)}
              soltar={() => setSel(new Set())}
            />
          )}
          {vista === 'tabla' ? (
            <Tabla
              dm={dm}
              fichas={visibles}
              tienen={tienen}
              sel={sel}
              carpetas={carpetas.map((n) => n.ruta)}
              orden={orden}
              ordenar={(campo) => setOrden((o) => ({ campo, asc: o.campo === campo ? !o.asc : campo === 'nombre' || campo === 'carpeta' || campo === 'categoria' }))}
              elegirTodas={(si) => setSel(si ? new Set(visibles.map((f) => f.id)) : new Set())}
              marcar={marcar}
              abrir={(f) => detalle.verFicha(f)}
              editar={(id, c) => editar([id], c)}
              arrastrar={alArrastrar}
              refNueva={refNueva}
              crear={nuevaDesdeVista}
              pistaNueva={[cat, rarezas.length === 1 ? rarezas[0] : null, carpeta, etiqueta && `#${etiqueta}`].filter(Boolean).join(' · ')}
              vacia={!fichas.length ? 'La biblioteca está vacía' : visibles.length ? null : 'Nada coincide'}
            />
          ) : (
            <Estanteria fichas={visibles} tienen={tienen} total={fichas.length} abrir={(f) => detalle.verFicha(f)} sel={sel} dm={dm} elegir={elegir} />
          )}
        </section>
      </div>
    </main>
  );
}

function NodoLateral({ activo, onClick, total, nivel, onDrop, titulo, children }: { activo: boolean; onClick: () => void; total: number; nivel: number; onDrop: (e: DragEvent) => void; titulo?: string; children: ReactNode }) {
  const [encima, setEncima] = useState(false);
  return (
    <li>
      <button type="button" className={`bib-nodo ${activo ? 'on' : ''} ${encima ? 'encima' : ''}`} style={{ paddingLeft: 10 + nivel * 16 }} onClick={onClick} title={titulo}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('text/x-ficha')) { e.preventDefault(); setEncima(true); } }}
        onDragLeave={() => setEncima(false)}
        onDrop={(e) => { setEncima(false); onDrop(e); }}>
        <span className="bib-nodo-nombre">{children}</span>
        <small>{total}</small>
      </button>
    </li>
  );
}

// ── Barra de acciones de la selección ─────────────────────────────

function BarraLote({ elegidas, carpetas, etiquetas, llevadas, editar, duplicar, variantes, quitar, soltar }: {
  elegidas: FichaObjeto[]; carpetas: string[]; etiquetas: string[]; llevadas: number;
  editar: (c: CambiosFichas) => void; duplicar: () => void; variantes: () => void; quitar: () => void; soltar: () => void;
}) {
  const [destino, setDestino] = useState('');
  const [nuevaEtiqueta, setNuevaEtiqueta] = useState('');
  const n0 = elegidas.length;
  const enSeleccion = [...new Set(elegidas.flatMap((f) => f.etiquetas ?? []))].sort((a, b) => a.localeCompare(b, 'es'));
  const conVariantes = elegidas.filter(admiteVariantes).length;
  // Ocultar o enseñar solo vale para lo que nadie lleva (lo demás lo decide lo que se ve de sus objetos)
  const sinDueno = n0 - llevadas;
  const secretas = elegidas.filter((f) => f.soloDm).length;
  const mover = () => { editar({ carpeta: destino.trim() || null }); setDestino(''); };
  const etiquetar = () => { const t = normEtiqueta(nuevaEtiqueta); if (t) editar({ ponerEtiquetas: [t] }); setNuevaEtiqueta(''); };
  const intro = (f: () => void) => (e: KeyboardEventReact) => { if (e.key === 'Enter') { e.preventDefault(); f(); } };
  const n = n0;
  return (
    <div className="panel bib-lote" role="toolbar" aria-label={`${n} seleccionados`}>
      <span className="bib-lote-n"><b>{n}</b> {n === 1 ? 'seleccionado' : 'seleccionados'}</span>
      <span className="bib-lote-grupo">
        <input list="bib-carpetas-lista" value={destino} onChange={(e) => setDestino(e.target.value)} onKeyDown={intro(mover)} placeholder="Carpeta (A/B)…" aria-label="Carpeta de destino" />
        <datalist id="bib-carpetas-lista">{carpetas.map((c) => <option key={c} value={c} />)}</datalist>
        <button type="button" className="btn sec" onClick={mover}>{destino.trim() ? 'Mover' : 'Sacar de carpeta'}</button>
      </span>
      <span className="bib-lote-grupo">
        <input list="bib-etiquetas-lista" value={nuevaEtiqueta} onChange={(e) => setNuevaEtiqueta(e.target.value)} onKeyDown={intro(etiquetar)} placeholder="Etiqueta…" aria-label="Poner etiqueta" />
        <datalist id="bib-etiquetas-lista">{etiquetas.map((t) => <option key={t} value={t} />)}</datalist>
        <button type="button" className="btn sec" onClick={etiquetar} disabled={!nuevaEtiqueta.trim()}>Etiquetar</button>
        {enSeleccion.map((t) => (
          <button key={t} type="button" className="chip bib-quitar-etiqueta" onClick={() => editar({ quitarEtiquetas: [t] })} title={`Quitar #${t}`}>#{t} <Icono d={UI.cruz} size={10} /></button>
        ))}
      </span>
      <span className="bib-lote-grupo">
        <select className="bib-select" value="" onChange={(e) => e.target.value && editar({ rareza: e.target.value as Rareza })} aria-label="Cambiar rareza">
          <option value="">Rareza…</option>
          {RAREZAS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
        <select className="bib-select" value="" onChange={(e) => e.target.value && editar({ categoria: e.target.value as Categoria })} aria-label="Cambiar categoría">
          <option value="">Categoría…</option>
          {CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
      </span>
      <span className="bib-lote-grupo">
        {sinDueno > 0 && (secretas < sinDueno
          ? <button type="button" className="btn sec" onClick={() => editar({ soloDm: true })} title="La party deja de verlas en su biblioteca"><Icono d={UI.ojo} size={14} /> Ocultar a la party</button>
          : <button type="button" className="btn sec" onClick={() => editar({ soloDm: false })} title="La party las verá en su biblioteca"><Icono d={UI.ojo} size={14} /> Enseñar a la party</button>)}
        <button type="button" className="btn sec" onClick={duplicar} title="Ctrl+D">Duplicar</button>
        {conVariantes > 0 && <button type="button" className="btn sec" onClick={variantes} title="Crea las versiones mágicas con la rareza de la Guía del Dungeon Master">Variantes +1 +2 +3</button>}
        <button type="button" className="btn peligro" onClick={quitar} disabled={llevadas === n} title={llevadas ? `${llevadas} los lleva alguien: se quedan` : 'Supr · se deshace con Ctrl+Z'}>
          <Icono d={UI.papelera} size={14} /> Quitar{llevadas && llevadas < n ? ` (${n - llevadas})` : ''}
        </button>
      </span>
      <button type="button" className="bib-lote-soltar" onClick={soltar} aria-label="Soltar la selección" title="Esc"><Icono d={UI.cruz} size={14} /></button>
    </div>
  );
}

// ── Tabla ─────────────────────────────────────────────────────────

const COLUMNAS: { campo: Campo; texto: string; soloDm?: boolean; clase: string }[] = [
  { campo: 'nombre', texto: 'Nombre', clase: 'c-nombre' },
  { campo: 'rareza', texto: 'Rareza', clase: 'c-rareza' },
  { campo: 'categoria', texto: 'Tipo', clase: 'c-tipo' },
  { campo: 'carpeta', texto: 'Carpeta', soloDm: true, clase: 'c-carpeta' },
  { campo: 'valor', texto: 'Valor', clase: 'c-num' },
  { campo: 'peso', texto: 'Peso', clase: 'c-num' },
  { campo: 'quien', texto: 'Lo tiene', clase: 'c-quien' },
];

function Tabla(p: {
  dm: boolean; fichas: FichaObjeto[]; tienen: Map<string, string[]>; sel: Set<string>; carpetas: string[];
  orden: { campo: Campo; asc: boolean }; ordenar: (c: Campo) => void; elegirTodas: (si: boolean) => void;
  marcar: (id: string, si: boolean, shift: boolean) => void; abrir: (f: FichaObjeto) => void; editar: (id: string, c: CambiosFichas) => void;
  arrastrar: (id: string) => (e: DragEvent) => void; refNueva: React.RefObject<HTMLInputElement>; crear: (nombre: string) => boolean;
  pistaNueva: string; vacia: string | null;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [arriba, setArriba] = useState(0);
  const [alto, setAlto] = useState(700);
  const [nombre, setNombre] = useState('');
  useEffect(() => {
    const c = caja.current;
    if (!c) return;
    const ro = new ResizeObserver(() => setAlto(c.clientHeight));
    ro.observe(c);
    return () => ro.disconnect();
  }, []);
  const desde = Math.max(0, Math.floor(arriba / FILA) - DE_MAS);
  const hasta = Math.min(p.fichas.length, Math.ceil((arriba + alto) / FILA) + DE_MAS);
  const conPeso = usa(useCofre().estado, 'peso');
  const columnas = COLUMNAS.filter((c) => (!c.soloDm || p.dm) && (conPeso || c.campo !== 'peso'));
  const todas = p.fichas.length > 0 && p.fichas.every((f) => p.sel.has(f.id));
  const alguna = p.fichas.some((f) => p.sel.has(f.id));

  return (
    <div className={`panel bib-tabla ${p.dm ? 'con-sel' : ''} ${conPeso ? '' : 'sin-peso'}`} role="table" aria-label="Objetos de la biblioteca" aria-rowcount={p.fichas.length}>
      <div className="bib-fila bib-cabecera" role="row">
        {p.dm && (
          <span className="c-sel" role="columnheader">
            <input type="checkbox" checked={todas} ref={(el) => { if (el) el.indeterminate = alguna && !todas; }} onChange={(e) => p.elegirTodas(e.target.checked)} aria-label="Seleccionar todo lo que se ve" />
          </span>
        )}
        <span className="c-icono" role="columnheader" aria-label="Imagen" />
        {columnas.map((c) => (
          <span key={c.campo} className={c.clase} role="columnheader" aria-sort={p.orden.campo === c.campo ? (p.orden.asc ? 'ascending' : 'descending') : 'none'}>
            <button type="button" onClick={() => p.ordenar(c.campo)}>
              {c.texto}{p.orden.campo === c.campo && <span className="bib-flecha">{p.orden.asc ? '▲' : '▼'}</span>}
            </button>
          </span>
        ))}
        {p.dm && <span className="c-etiquetas" role="columnheader">Etiquetas</span>}
      </div>

      {p.dm && (
        <div className="bib-fila bib-nueva" role="row">
          <span className="c-sel" aria-hidden="true" />
          <span className="c-icono" aria-hidden="true"><Icono d={UI.mas} size={18} /></span>
          <span role="cell" style={{ display: 'contents' }}><input
            ref={p.refNueva}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && nombre.trim()) { e.preventDefault(); if (p.crear(nombre)) setNombre(''); }
              if (e.key === 'Escape') { setNombre(''); (e.target as HTMLInputElement).blur(); }
            }}
            placeholder={`Nuevo objeto: escribe el nombre y pulsa Enter (N)${p.pistaNueva ? ` · nace en ${p.pistaNueva}` : ''}`}
            aria-label="Nombre del objeto nuevo"
          /></span>
        </div>
      )}

      {p.vacia ? (
        <div className="bib-vacia">
          <h2>{p.vacia}</h2>
          <p>{p.vacia === 'Nada coincide' ? 'Prueba con otros filtros o busca otro nombre.' : p.dm ? 'Escribe un nombre en la fila de arriba, o crea objetos en el inventario: se guardan aquí solos.' : 'Cada objeto que creéis o editéis se guardará aquí automáticamente.'}</p>
        </div>
      ) : (
        <div className="bib-filas" ref={caja} onScroll={(e) => setArriba(e.currentTarget.scrollTop)}>
          <div style={{ height: p.fichas.length * FILA, position: 'relative' }}>
            {p.fichas.slice(desde, hasta).map((f, i) => (
              <FilaFicha key={f.id} f={f} conPeso={conPeso} top={(desde + i) * FILA} dm={p.dm} elegida={p.sel.has(f.id)} quienes={p.tienen.get(f.id) ?? []}
                carpetas={p.carpetas} marcar={p.marcar} abrir={p.abrir} editar={p.editar} arrastrar={p.arrastrar} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function FilaFicha({ f, conPeso, top, dm, elegida, quienes, carpetas, marcar, abrir, editar, arrastrar }: {
  f: FichaObjeto; conPeso: boolean; top: number; dm: boolean; elegida: boolean; quienes: string[]; carpetas: string[];
  marcar: (id: string, si: boolean, shift: boolean) => void; abrir: (f: FichaObjeto) => void; editar: (id: string, c: CambiosFichas) => void;
  arrastrar: (id: string) => (e: DragEvent) => void;
}) {
  const [editando, setEditando] = useState<null | 'nombre' | 'valor' | 'peso' | 'carpeta'>(null);
  const cambiar = (c: CambiosFichas) => { editar(f.id, c); setEditando(null); };
  return (
    <div className={`bib-fila ${CLASE_RAREZA[f.rareza]} ${elegida ? 'elegida' : ''} ${quienes.length ? '' : 'perdida'}`} role="row" style={{ top }}
      draggable={dm && !editando} onDragStart={arrastrar(f.id)}>
      {dm && (
        <span className="c-sel" role="cell">
          <input type="checkbox" checked={elegida} onChange={(e) => marcar(f.id, e.target.checked, (e.nativeEvent as MouseEvent).shiftKey)} aria-label={`Seleccionar ${f.nombre}`} />
        </span>
      )}
      <span className="c-icono" role="cell"><ImagenObjeto o={f} /></span>
      <span className="c-nombre" role="cell">
        {editando === 'nombre' ? (
          <EditorTexto inicial={f.nombre} guardar={(v) => (v.trim() && v.trim() !== f.nombre ? cambiar({ nombre: v }) : setEditando(null))} cancelar={() => setEditando(null)} />
        ) : (
          <button type="button" className="bib-nombre-celda" onClick={() => abrir(f)} onDoubleClick={dm ? (e) => { e.preventDefault(); setEditando('nombre'); } : undefined}
            title={`${f.nombre}\n${dm ? 'Clic: abrir la ficha · doble clic: cambiar el nombre' : 'Clic: abrir la ficha'}`}>
            {(f.ocultaPara || (dm && f.soloDm)) && <span className="bib-secreta" title={f.soloDm ? 'Secreta: la party no la ve' : 'Oculta'}><Icono d={UI.ojo} size={13} /></span>}
            <span>{f.nombre}</span>
            {f.requiereSintonizacion && <span className="bib-sint" title="Requiere sintonización">S</span>}
            <EtiquetaEdicion edicion={f.edicion} />
          </button>
        )}
      </span>
      <span className="c-rareza" role="cell">
        {dm ? (
          <label className="bib-celda-select">
            <GemaRareza rareza={f.rareza} size={14} />
            <select value={f.rareza} onChange={(e) => editar(f.id, { rareza: e.target.value as Rareza })} aria-label={`Rareza de ${f.nombre}`} style={{ color: 'var(--rc)' }}>
              {RAREZAS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </label>
        ) : <GemaRareza rareza={f.rareza} size={14} texto />}
      </span>
      <span className="c-tipo" role="cell">
        {dm ? (
          <select className="bib-celda-select-sola" value={f.categoria} onChange={(e) => editar(f.id, { categoria: e.target.value as Categoria })} aria-label={`Categoría de ${f.nombre}`} title={claseDe(f)}>
            {CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        ) : <span title={claseDe(f)}>{f.categoria}</span>}
      </span>
      {dm && (
        <span className="c-carpeta" role="cell">
          {editando === 'carpeta' ? (
            <EditorTexto inicial={f.carpeta ?? ''} lista={carpetas} guardar={(v) => cambiar({ carpeta: v.trim() || null })} cancelar={() => setEditando(null)} />
          ) : (
            <button type="button" className="bib-celda-texto" onClick={() => setEditando('carpeta')} title={f.carpeta ?? 'Sin carpeta: clic para elegir'}>
              {f.carpeta ? f.carpeta.split('/').join(' › ') : <i>—</i>}
            </button>
          )}
        </span>
      )}
      <span className="c-num" role="cell">
        {dm && editando === 'valor' ? (
          <EditorTexto inicial={String(f.valorPo)} numero guardar={(v) => { const n = Number(v.replace(',', '.')); if (Number.isFinite(n) && n >= 0) cambiar({ valorPo: n }); else setEditando(null); }} cancelar={() => setEditando(null)} />
        ) : (
          <button type="button" className="bib-celda-texto num" disabled={!dm} title={dm ? 'Clic para cambiarlo, en piezas de oro' : undefined} onClick={() => setEditando('valor')}><ValorPo po={f.valorPo} tam={14} /></button>
        )}
      </span>
      {conPeso && <span className="c-num" role="cell">
        {dm && editando === 'peso' ? (
          <EditorTexto inicial={String(f.pesoKg)} numero guardar={(v) => { const n = Number(v.replace(',', '.')); if (Number.isFinite(n) && n >= 0) cambiar({ pesoKg: n }); else setEditando(null); }} cancelar={() => setEditando(null)} />
        ) : (
          <button type="button" className="bib-celda-texto num" disabled={!dm} onClick={() => setEditando('peso')}>{fmtKg(f.pesoKg)}</button>
        )}
      </span>}
      <span className={`c-quien ${quienes.length ? 'en-party' : ''}`} role="cell" title={quienes.length ? quienes.join(', ') : f.ultimoDueno ? `Lo tuvo ${f.ultimoDueno}` : 'Nadie'}>
        {quienes.length ? quienes.join(', ') : <i>nadie</i>}
      </span>
      {dm && (
        <span className="c-etiquetas" role="cell">
          {(f.etiquetas ?? []).map((t) => <span key={t} className="bib-etiqueta">#{t}</span>)}
        </span>
      )}
    </div>
  );
}

function EditorTexto({ inicial, guardar, cancelar, numero, lista }: { inicial: string; guardar: (v: string) => void; cancelar: () => void; numero?: boolean; lista?: string[] }) {
  const [v, setV] = useState(inicial);
  const hecho = useRef(false);
  const id = useMemo(() => `bib-l-${Math.random().toString(36).slice(2)}`, []);
  const fin = (ok: boolean) => { if (hecho.current) return; hecho.current = true; if (ok) guardar(v); else cancelar(); };
  return (
    <>
      <input className={`bib-editor ${numero ? 'num' : ''}`} autoFocus value={v} inputMode={numero ? 'decimal' : undefined} list={lista ? id : undefined}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setV(e.target.value)}
        onBlur={() => fin(true)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); fin(true); } else if (e.key === 'Escape') { e.preventDefault(); fin(false); } }} />
      {lista && <datalist id={id}>{lista.map((c) => <option key={c} value={c} />)}</datalist>}
    </>
  );
}

// ── Estantería (cartas grandes) ───────────────────────────────────

function Estanteria({ fichas, tienen, total, abrir, sel, dm, elegir }: {
  fichas: FichaObjeto[]; tienen: Map<string, string[]>; total: number; abrir: (f: FichaObjeto) => void; sel: Set<string>; dm: boolean;
  elegir: (id: string, ev: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) => void;
}) {
  if (!fichas.length) {
    return (
      <div className="bib-vacia">
        <h2>{total ? 'Nada coincide' : 'La biblioteca está vacía'}</h2>
        <p>{total ? 'Prueba con otros filtros o busca otro nombre.' : 'Cada objeto que creéis o editéis se guardará aquí automáticamente.'}</p>
      </div>
    );
  }
  return (
    <ul className="bib-rejilla" aria-label="Objetos de la biblioteca">
      {fichas.map((f) => {
        const quienes = tienen.get(f.id) ?? [];
        return (
          <li key={f.id}>
            <button type="button" className={`bib-carta ${CLASE_RAREZA[f.rareza]} ${quienes.length ? '' : 'perdida'} ${sel.has(f.id) ? 'elegida' : ''}`}
              onClick={(e) => { if (dm && (e.ctrlKey || e.metaKey || e.shiftKey)) elegir(f.id, e); else abrir(f); }}>
              <span className="bib-arte">
                <ImagenObjeto o={f} />
                {f.requiereSintonizacion && <span className="attm" title="Requiere sintonización" />}
              </span>
              <span className="bib-nombre">{f.ocultaPara && <Icono d={UI.ojo} size={14} />}{f.nombre}</span>
              <span className="bib-sub">{claseDe(f)} · <GemaRareza rareza={f.rareza} size={13} texto /> <EtiquetaEdicion edicion={f.edicion} /></span>
              <span className="bib-resumen">{f.efectos ?? f.descripcion ?? ''}</span>
              <span className={`bib-estado ${quienes.length ? 'en-party' : ''}`}>
                <Icono d={quienes.length ? UI.persona : UI.cofre} size={14} />
                {quienes.length ? quienes.join(', ') : `Nadie lo tiene${f.ultimoDueno ? ` · lo tuvo ${primerNombre(f.ultimoDueno)}` : ''}`}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
