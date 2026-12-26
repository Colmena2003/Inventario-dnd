// «Cofres de botín» (fases 2 y 3 de docs/hoja-de-ruta/BIBLIOTECA-Y-BOTIN.md): el taller del Máster, en la columna de la
// Mesa (decisión D1). A la izquierda, los cofres; a la derecha, el que se prepara: categoría, imagen o tinte, lo que hay dentro
// (objetos fijos, al azar o monedas), lo que saldrá (relanzar o fijar cada línea) y si la party lo ve, si tiene llave o
// si se abre ya. Fase 3: plantillas, cerraduras con llave o prueba (CD secreta), garantías, preajustes por nivel, «nada que
// ya tenga la party», mejora sorpresa de tier y lo que se puede esperar (valor medio y probabilidad de algo raro).
// Todo se guarda solo al cambiarlo y se deshace con Ctrl+Z (sin confirmaciones: menos clics).
// Las categorías (pestaña «Categorías») están en CategoriasCofre.tsx y las piezas comunes en cofresLineas.tsx.
// La apertura y el aviso de la party están en CofresEnJuego.tsx. Dominio: domain/cofres.ts y accionesCofres.ts.
import { Fragment, useMemo, useState } from 'react';
import type { DatosCofre } from '../domain/accionesCofres';
import { datosFichaNueva } from '../domain/bibliotecaMaster';
import {
  alDia, categoriaDe, categoriasCofre, CD_POR_DEFECTO, cofresDe, contextoSorteo, estadisticasCofre, estadoCofre, idCategoria, juntar, lineasDe, prepararCofre, PRUEBAS_COFRE,
  textoCategoria, textoFuente, textoMonedas, tierEfectivo, TINTES, valorPoSacado, vistaCofre,
  type CategoriaCofre, type Cofre, type ContextoSorteo, type LineaCofre, type QuePrueba,
} from '../domain/cofres';
import { CLAVES } from '../domain/monedas';
import { COLOR_RAREZA, fmtNum, RAREZAS } from '../domain/reglas';
import type { FichaObjeto } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { CategoriasCofre, datosTipoNuevo, nuevoIdTipo, vistaCategoria } from './CategoriasCofre';
import { AnadirLinea, BuscarFicha, Campo, CARPETA_NUEVOS, ImagenesCofre, LineaEditor, nuevoIdLinea } from './cofresLineas';
import { Dinero } from './Dinero';
import { GemaRareza } from './GemaRareza';
import { UI } from './iconos';
import { JUEGO } from './iconosJuego';
import { ImagenCofre } from './ImagenCofre';
import { Esquinas, Icono, ImagenObjeto, PantallaVacia } from './piezas';
import '../styles/cofres.css';

const ESTADO_TEXTO = { plantilla: 'Plantilla', oculto: 'Escondido', cerrado: 'Con llave', listo: 'A la vista', abriendo: 'Abriéndose', abierto: 'Abierto' } as const;

const pct = (x: number) => `${Math.round(x * 100)} %`;

/** Lo que se guarda de un cofre (sin lo que pone la apertura). */
const datosDe = (c: Cofre): DatosCofre => {
  const { id: _i, creada: _c, actualizada: _a, pide: _p, abierto: _b, intentos: _t, aspecto: _s, clase: _k, mapa: _m, ...d } = c;
  return d;
};

/** Una línea contada en una frase, para lo que trae la categoría. */
function textoLinea(l: LineaCofre, bib: FichaObjeto[]): string {
  const que = l.tipo === 'fija' ? `${l.cantidad > 1 ? `${l.cantidad} × ` : ''}${bib.find((f) => f.id === l.fichaId)?.nombre ?? 'Ficha quitada'}`
    : l.tipo === 'monedas' ? textoMonedas(l) : `${l.cuantos} al azar de ${textoFuente(l.fuente)}`;
  return l.prob ? `${que} (${l.prob} %)` : que;
}

export function Cofres({ busqueda }: { busqueda: string }) {
  const { estado, hacerCofres } = useCofre();
  const cofres = cofresDe(estado);
  const [vista, setVista] = useState<'cofres' | 'categorias'>('cofres');
  const [catSel, setCatSel] = useState<string | null>(null);
  const bib = estado.biblioteca ?? [];
  const ctx = useMemo<ContextoSorteo>(() => contextoSorteo(estado), [estado]);
  const [sel, setSel] = useState<string | null>(null);
  const q = busqueda.trim().toLowerCase();
  const lista = q ? cofres.filter((c) => c.nombre.toLowerCase().includes(q)) : cofres;
  const normales = lista.filter((c) => !c.plantilla);
  const plantillas = lista.filter((c) => c.plantilla);
  const actual = cofres.find((c) => c.id === sel) ?? normales[0] ?? plantillas[0];

  /** Un cofre nuevo a partir de una plantilla, ya sorteado. */
  const usarPlantilla = (p: Cofre) => {
    const id = `co${crypto.randomUUID().slice(0, 10)}`;
    const { plantilla: _p, ...d } = datosDe(p);
    if (!hacerCofres({ tipo: 'guardar-cofre', cofreId: id, datos: { ...d, visible: false, ...prepararCofre(p, bib, Math.random, [], ctx) } })) setSel(id);
  };

  const verCategoria = (id: string) => { setCatSel(id); setVista('categorias'); };
  const nuevaCategoria = () => { const tipoId = nuevoIdTipo(); if (!hacerCofres({ tipo: 'guardar-tipo-cofre', tipoId, datos: datosTipoNuevo() })) verCategoria(tipoId); };

  const nuevo = (cat: CategoriaCofre = categoriaDe({ tier: 2 }, ctx.tipos)) => {
    const id = `co${crypto.randomUUID().slice(0, 10)}`;
    const de = { tier: cat.tier, ...(cat.romano ? {} : { tipoId: cat.id }) };
    // Si su categoría ya trae lo suyo, no hace falta proponer nada más
    const lineas: LineaCofre[] = cat.lineas.length ? [] : [
      { id: nuevoIdLinea(), tipo: 'azar', fuente: {}, cuantos: '1d3' },
      { id: nuevoIdLinea(), tipo: 'monedas', moneda: 'po', formula: '3d6' },
    ];
    const motivo = hacerCofres({ tipo: 'guardar-cofre', cofreId: id, datos: { nombre: cat.nombre, ...de, lineas, ...prepararCofre({ ...de, lineas }, bib, Math.random, [], ctx) } });
    if (!motivo) { setSel(id); setVista('cofres'); }
  };

  return (
    <main className="bestiario cofres">
      <header className="panel bib-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={JUEGO.cofre} />
          <div>
            <h1>Cofres de botín</h1>
            <span>Prepáralos aquí; cuando la party abre uno, todos ven la apertura y el botín va al alijo · Ctrl+Z deshace</span>
          </div>
        </div>
        <div className="bib-filtros"><div className="co-vistas" role="tablist" aria-label="Qué preparar">
          {(['cofres', 'categorias'] as const).map((v) => <button key={v} type="button" role="tab" aria-selected={vista === v} className={vista === v ? 'on' : ''} onClick={() => setVista(v)}>{v === 'cofres' ? 'Cofres' : 'Categorías'}</button>)}
        </div>
          {vista === 'cofres' && cofres.some((c) => c.plantilla) && (
            <select className="co-desde" value="" aria-label="Nuevo cofre desde una plantilla"
              onChange={(e) => { const p = cofres.find((c) => c.id === e.target.value); if (p) usarPlantilla(p); }}>
              <option value="">Desde plantilla…</option>
              {cofres.filter((c) => c.plantilla).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          )}
          {vista === 'cofres'
            ? <button type="button" className="btn pri cr-nueva" onClick={() => nuevo()}><Icono d={UI.mas} />Nuevo cofre</button>
            : <button type="button" className="btn pri cr-nueva" onClick={nuevaCategoria}><Icono d={UI.mas} />Nueva categoría</button>}
        </div>
      </header>

      {vista === 'categorias' ? <CategoriasCofre sel={catSel} onSel={setCatSel} busqueda={busqueda} onCrearCofre={nuevo} /> : cofres.length === 0 ? (
        <PantallaVacia icono={UI.cofre} titulo="Aún no hay cofres" accion={{ texto: 'Crear el primero', hacer: () => nuevo() }}>
          Un cofre nuevo ya trae de 1 a 3 objetos al azar de la biblioteca y unas monedas: cámbialo a tu gusto o enséñalo tal cual.
        </PantallaVacia>
      ) : (
        <div className="co-cuerpo">
          <nav className="panel cof-lista" aria-label="Cofres">
            {[...normales, ...plantillas].map((c, i, todos) => {
              const est = estadoCofre(c);
              return (
                <Fragment key={c.id}>
                  {c.plantilla && !todos[i - 1]?.plantilla && <h2 className="cof-lista-titulo">Plantillas</h2>}
                  <button type="button" className={`co-item ${c.id === actual?.id ? 'on' : ''}`} aria-current={c.id === actual?.id} onClick={() => setSel(c.id)}>
                    <ImagenCofre v={vistaCofre(c)} abierto={!!c.abierto} size={64} />
                    <span className="co-item-txt">
                      <b>{c.nombre}</b>
                      <span>{vistaCofre(c).nombre} · {lineasDe(c, ctx.tipos).length} líneas</span>
                    </span>
                    <span className={`co-sello ${est}`}>{ESTADO_TEXTO[est]}</span>
                  </button>
                </Fragment>
              );
            })}
            {!lista.length && <p className="co-nada">Ningún cofre se llama así.</p>}
          </nav>
          {actual && <Editor key={actual.id} c={actual} bib={bib} ctx={ctx} onBorrado={() => setSel(null)} onDuplicado={setSel} onUsar={usarPlantilla} onCategoria={verCategoria} onNuevaCategoria={nuevaCategoria} />}
        </div>
      )}
    </main>
  );
}

function Editor({ c, bib, ctx, onBorrado, onDuplicado, onUsar, onCategoria, onNuevaCategoria }: {
  c: Cofre; bib: FichaObjeto[]; ctx: ContextoSorteo; onBorrado: () => void; onDuplicado: (id: string) => void; onUsar: (p: Cofre) => void; onCategoria: (id: string) => void; onNuevaCategoria: () => void;
}) {
  const { hacerCofres } = useCofre();
  const plantilla = !!c.plantilla;
  const cat = categoriaDe(c, ctx.tipos);
  /** Con los porcentajes con los que se tira: los de la siguiente, si esta vez sube. */
  const catFinal = categoriaDe({ ...c, tier: tierEfectivo(c) }, ctx.tipos);
  const vista = vistaCofre(c);
  const lineas = c.lineas ?? [];
  const todas = lineasDe(c, ctx.tipos);
  const preparado = c.preparado ?? [];
  const est = estadoCofre(c);

  const guardar = (cambios: Partial<DatosCofre>, reiniciar?: boolean) =>
    hacerCofres({ tipo: 'guardar-cofre', cofreId: c.id, datos: { ...datosDe(c), ...cambios }, ...(reiniciar ? { reiniciar } : {}) });
  /** Cambia las líneas y vuelve a tirar solo la que cambia (y las nuevas). */
  const conLineas = (nuevas: LineaCofre[], cambiada?: string, con = bib) => guardar({ lineas: nuevas, preparado: alDia({ ...c, lineas: nuevas }, con, preparado, ctx, cambiada) });
  const cambiarLinea = (l: LineaCofre) => conLineas(lineas.map((x) => (x.id === l.id ? l : x)), l.id);
  const quitarLinea = (id: string) => conLineas(lineas.filter((x) => x.id !== id));
  const relanzar = (id?: string) => guardar(id
    ? { preparado: alDia(c, bib, preparado, ctx, id) }
    // Relanzar todo también vuelve a tirar si sube de tier (lo fijado se queda)
    : prepararCofre(c, bib, Math.random, preparado, ctx));
  const fijar = (id: string) => guardar({ preparado: preparado.map((s) => (s.lineaId === id ? { ...s, fijada: !s.fijada } : s)) });

  /** Otra categoría: su nombre, si llevaba el de la anterior, y un sorteo nuevo con lo que toca ahora (menos lo fijado). */
  const cambiarCategoria = (x: CategoriaCofre) => {
    const d = { tier: x.tier, tipoId: x.romano ? undefined : x.id, ...(c.nombre === cat.nombre ? { nombre: x.nombre } : {}) };
    guardar({ ...d, ...(plantilla || c.sorpresa || c.abierto ? {} : prepararCofre({ ...c, ...d }, bib, Math.random, preparado, ctx)) });
  };

  const duplicar = () => {
    const id = `co${crypto.randomUUID().slice(0, 10)}`;
    const d = datosDe(c);
    if (!hacerCofres({ tipo: 'guardar-cofre', cofreId: id, datos: { ...d, nombre: `${c.nombre} (copia)`, visible: false, ...(plantilla ? {} : prepararCofre(c, bib, Math.random, preparado, ctx)) } })) onDuplicado(id);
  };
  /** Guarda este cofre como plantilla (sin lo sorteado ni si se ve). */
  const comoPlantilla = () => {
    const id = `co${crypto.randomUUID().slice(0, 10)}`;
    const { preparado: _p, sube: _s, visible: _v, ...d } = datosDe(c);
    if (!hacerCofres({ tipo: 'guardar-cofre', cofreId: id, datos: { ...d, plantilla: true } })) onDuplicado(id);
  };
  const abrirYa = () => hacerCofres({ tipo: 'abrir-cofre', cofreId: c.id, ...(c.sorpresa || !preparado.length ? prepararCofre(c, bib, Math.random, [], ctx) : {}) });
  const rellenar = () => guardar(prepararCofre(c, bib, Math.random, [], ctx), true);
  const stats = useMemo(() => (todas.length ? estadisticasCofre(c, bib, ctx, 300) : null), [c, bib, ctx, todas.length]);

  const total = valorPoSacado(preparado, bib);
  const luz = useMemo(() => {
    const j = juntar(preparado);
    let mejor = -1;
    for (const o of j.objetos) mejor = Math.max(mejor, RAREZAS.indexOf(bib.find((f) => f.id === o.fichaId)?.rareza ?? 'común'));
    return mejor >= 0 ? COLOR_RAREZA[RAREZAS[mejor]] : undefined;
  }, [preparado, bib]);

  return (
    <section className="panel co-editor" aria-label={`Preparar ${c.nombre}`}>
      <Esquinas />
      <div className="co-scroll">
        {/* ── Cabecera: el dibujo, el nombre, el tier y el tinte ── */}
        <header className="co-cab">
          <div className="co-dibujo"><ImagenCofre v={vista} abierto={!!c.abierto} luz={luz} size={150} titulo={textoCategoria(vista)} /></div>
          <div className="co-cab-datos">
            <Campo className="co-nombre" valor={c.nombre} etiqueta="Nombre del cofre" onGuardar={(nombre) => guardar({ nombre })} />
            <div className="co-tiers" role="radiogroup" aria-label="Categoría del cofre">
              {categoriasCofre(ctx.tipos ?? []).map((x) => (
                <button key={x.id} type="button" role="radio" aria-checked={x.id === cat.id} aria-label={x.nombre} className={`co-tier ${x.id === cat.id ? 'on' : ''}`} title={textoCategoria(x)} onClick={() => { if (x.id !== idCategoria(c)) cambiarCategoria(x); }}>
                  <ImagenCofre v={vistaCategoria(x)} size={46} />
                  <span>{x.romano ?? x.nombre}</span>
                </button>
              ))}
              <button type="button" className="co-tier co-tier-nueva" title="Una categoría tuya, con su imagen, sus porcentajes y lo que lleva siempre" onClick={onNuevaCategoria}><Icono d={UI.mas} size={22} /><span>Nueva</span></button>
            </div>
            {!vista.imagen && <div className="co-tintes" role="radiogroup" aria-label="Tinte">
              <span className="co-rot">Tinte</span>
              {TINTES.map((x) => (
                <button key={x.color} type="button" role="radio" aria-checked={vista.color === x.color} title={x.nombre} aria-label={x.nombre}
                  className={`co-tinte ${vista.color === x.color ? 'on' : ''}`} style={{ background: x.color }} onClick={() => guardar({ color: x.color === cat.color ? undefined : x.color })} />
              ))}
            </div>}
          </div>
          <ImagenesCofre imagenUrl={c.imagenUrl} imagenAbiertaUrl={c.imagenAbiertaUrl} onCambiar={guardar} />
        </header>

        {/* ── Estado y lo que se puede hacer con él ── */}
        <div className="co-acciones">
          <span className={`co-sello grande ${est}`}>{ESTADO_TEXTO[est]}</span>
          {plantilla && (
            <button type="button" className="btn pri" onClick={() => onUsar(c)} title="Un cofre nuevo con estas líneas, ya sorteado y escondido">
              <Icono d={UI.mas} size={15} />Crear un cofre con ella
            </button>
          )}
          {!plantilla && !c.abierto && (
            <>
              <button type="button" className={`btn ${c.visible ? 'sec' : 'pri'}`} onClick={() => guardar({ visible: !c.visible })}>
                <Icono d={UI.ojo} size={15} />{c.visible ? 'Esconder' : 'Enseñar a la party'}
              </button>
              <button type="button" className="btn sec" onClick={() => guardar({ cerrado: !c.cerrado })} title={c.cerrado ? 'La party podrá abrirlo' : 'Solo lo abrirás tú'}>
                <Candado abierto={!c.cerrado} />{c.cerrado ? 'Quitar la llave' : 'Cerrar con llave'}
              </button>
              <button type="button" className="btn sec" onClick={abrirYa} title="Lo abres tú: todos ven la apertura y el botín va al alijo">Abrir para todos</button>
            </>
          )}
          {c.abierto && <button type="button" className="btn pri" onClick={rellenar} title="Vuelve a estar lleno y cerrado (con un sorteo nuevo)">Volver a llenar</button>}
          <span className="co-hueco" />
          {!plantilla && <button type="button" className="btn sec" onClick={comoPlantilla} title="Guarda estas líneas para hacer más cofres iguales">Guardar como plantilla</button>}
          <button type="button" className="btn sec" onClick={duplicar}>Duplicar</button>
          <button type="button" className="btn peligro-sec" onClick={() => { if (!hacerCofres({ tipo: 'borrar-cofre', cofreId: c.id })) onBorrado(); }}>
            <Icono d={UI.papelera} size={14} />Quitar
          </button>
        </div>
        {c.pide && !c.abierto && <p className="co-aviso">{c.pide.actor} ha pedido abrirlo{c.pide.metodo === 'llave' ? ' con la llave' : c.pide.metodo === 'forzar' ? ` forzándolo (${c.pide.total})` : ''}: tu app lo resuelve en cuanto lo ve.</p>}
        {c.cerrado && !c.abierto && <Cerradura c={c} bib={bib} guardar={guardar} />}
        {c.abierto && (
          <section className="co-salio">
            <h3>Lo abrió {c.abierto.actor}{c.abierto.metodo === 'llave' ? ' con la llave' : c.abierto.metodo === 'forzar' ? ' forzándolo' : ''}{c.abierto.tier ? ` · ¡era un ${vista.nombre.toLocaleLowerCase('es')}!` : ''}</h3>
            <ul>
              {c.abierto.salio.objetos.map((o) => <li key={o.objetoId}><GemaRareza rareza={o.rareza} size={14} />{o.cantidad > 1 ? `${o.cantidad} × ` : ''}{o.nombre}</li>)}
              {CLAVES.filter((k) => c.abierto!.salio.monedas[k] > 0).map((k) => <li key={k}><Dinero k={k} cantidad={c.abierto!.salio.monedas[k]} /></li>)}
              {!c.abierto.salio.objetos.length && !CLAVES.some((k) => c.abierto!.salio.monedas[k] > 0) && <li>Estaba vacío</li>}
            </ul>
          </section>
        )}

        {/* ── Lo que hay dentro ── */}
        <section className="co-seccion">
          <h3>Qué hay dentro</h3>
          {cat.lineas.length > 0 && (
            <p className="co-de-cat"><b>Siempre, por ser {cat.nombre}:</b> {cat.lineas.map((l) => textoLinea(l, bib)).join(' · ')}
              <button type="button" className="enlace" onClick={() => onCategoria(cat.id)}>Cambiar la categoría</button></p>
          )}
          <ul className="co-lineas">
            {lineas.map((l) => (
              <li key={l.id} className={`co-linea co-t-${l.tipo}`}>
                <LineaEditor l={l} bib={bib} cat={catFinal} onCambiar={cambiarLinea} />
                <button type="button" className="ibtn" aria-label="Quitar esta línea" title="Quitar" onClick={() => quitarLinea(l.id)}><Icono d={UI.cruz} size={14} /></button>
              </li>
            ))}
            {!lineas.length && <li className="co-nada">{cat.lineas.length ? 'Nada más: añade lo que quieras solo para este cofre.' : 'Vacío: añade objetos, algo al azar o monedas.'}</li>}
          </ul>
          <AnadirLinea bib={bib} onLinea={(l, con) => conLineas([...lineas, l], undefined, con)} />
        </section>

        {/* ── Lo que saldrá ── */}
        <section className="co-seccion">
          <div className="co-seccion-cab">
            <h3>Lo que saldrá</h3>
            <label className="co-check" title="El azar se tira al abrirlo: ni tú sabrás qué sale">
              <input type="checkbox" checked={!!c.sorpresa} onChange={(e) => guardar({ sorpresa: e.target.checked })} />Sorpresa también para mí
            </label>
            {!c.sorpresa && !plantilla && todas.length > 0 && <button type="button" className="btn sec" onClick={() => relanzar()} title="Vuelve a tirar todo menos lo fijado"><Icono d={UI.dado} size={15} />Relanzar todo</button>}
          </div>
          <div className="co-extra">
            {c.tier < 5 && !c.tipoId && (
              <label className="co-mejora" title="Al abrirlo puede resultar ser un cofre mejor (con sus pesos)">
                Mejora sorpresa
                <input type="number" min={0} max={100} value={c.mejora ?? 0} aria-label="Probabilidad de subir de tier, en %"
                  onChange={(e) => {
                    const mejora = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)));
                    guardar({ mejora, ...(plantilla || c.sorpresa ? {} : prepararCofre({ ...c, mejora }, bib, Math.random, preparado, ctx)) });
                  }} />
                %
              </label>
            )}
            {c.sube && !c.sorpresa && !plantilla && <span className="co-sube">Esta vez sube a {catFinal.nombre.toLocaleLowerCase('es')} ({catFinal.romano}): solo lo sabes tú</span>}
            {stats && (
              <span className="co-stats" title="Tirándolo muchas veces, con las mismas líneas">
                De media, <b>{fmtNum(stats.valorMedio)}</b> po · algo raro o mejor: <b>{pct(stats.probRaro)}</b>
                {(c.mejora ?? 0) > 0 && <> · sube: <b>{pct(stats.probSube)}</b></>}
              </span>
            )}
          </div>
          {plantilla ? (
            <p className="co-nota-sorpresa">Una plantilla no se sortea: cada cofre que crees con ella tendrá su propio sorteo.</p>
          ) : c.sorpresa ? (
            <p className="co-nota-sorpresa">Se sortea al abrirlo, con las mismas líneas. Lo verás a la vez que la party.</p>
          ) : (
            <>
              <ul className="co-preparado">
                {todas.map((l) => {
                  const s = preparado.find((x) => x.lineaId === l.id);
                  return (
                    <li key={l.id} className={s?.fijada ? 'fijada' : ''}>
                      <span className="co-prep-de">{l.tipo === 'azar' ? `Al azar · ${textoFuente(l.fuente)}` : l.tipo === 'monedas' ? 'Monedas' : 'Fijo'}{l.prob ? ` · ${l.prob} %` : ''}</span>
                      <span className="co-prep-sale">
                        {s?.objetos.map((o) => {
                          const f = bib.find((x) => x.id === o.fichaId);
                          return <span key={o.fichaId} className="co-sale">{f && <GemaRareza rareza={f.rareza} size={13} />}{o.cantidad > 1 ? `${o.cantidad} × ` : ''}{f?.nombre ?? 'Ficha quitada'}</span>;
                        })}
                        {s?.monedas && CLAVES.filter((k) => (s.monedas![k] ?? 0) > 0).map((k) => <span key={k} className="co-sale"><Dinero k={k} cantidad={s.monedas![k]!} /></span>)}
                        {(!s || (!s.objetos.length && !CLAVES.some((k) => (s.monedas?.[k] ?? 0) > 0))) && <span className="co-sale vacio">nada</span>}
                      </span>
                      {(l.tipo !== 'fija' || l.prob) && (
                        <span className="co-prep-acc">
                          <button type="button" className="ibtn" aria-label="Relanzar esta línea" title="Relanzar" disabled={s?.fijada} onClick={() => relanzar(l.id)}><Icono d={UI.dado} size={15} /></button>
                          <button type="button" className={`ibtn ${s?.fijada ? 'on' : ''}`} aria-pressed={!!s?.fijada} aria-label={s?.fijada ? 'Soltar' : 'Fijar'} title={s?.fijada ? 'Fijada: «Relanzar todo» no la toca' : 'Fijar'} onClick={() => fijar(l.id)}><Candado abierto={!s?.fijada} /></button>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              {todas.length > 0 && <p className="co-total">Vale unas <b>{fmtNum(total)}</b> po en total</p>}
            </>
          )}
        </section>

        <section className="co-seccion">
          <h3>Nota del Máster</h3>
          <Campo multilinea valor={c.notaDm ?? ''} etiqueta="Nota del Máster" placeholder="Solo para ti: dónde está, la trampa, quién lo dejó…" onGuardar={(notaDm) => guardar({ notaDm })} />
        </section>
      </div>
    </section>
  );
}

/** La cerradura de un cofre cerrado: con qué llave se abre, con qué prueba se fuerza (y su CD, secreta) y quién lo intentó. */
function Cerradura({ c, bib, guardar }: { c: Cofre; bib: FichaObjeto[]; guardar: (cambios: Partial<DatosCofre>) => unknown }) {
  const { hacerBiblioteca } = useCofre();
  const llave = bib.find((f) => f.id === c.llave);
  const crearLlave = (nombre: string) => {
    const fichaId = `f${crypto.randomUUID().slice(0, 10)}`;
    if (!hacerBiblioteca({ tipo: 'bib-crear', fichas: [{ id: fichaId, datos: datosFichaNueva(nombre, { carpeta: CARPETA_NUEVOS, categoria: 'Llaves/misión' }) }] })) guardar({ llave: fichaId });
  };
  return (
    <section className="co-seccion co-cerradura" aria-label="La cerradura">
      <h3>La cerradura</h3>
      <p className="co-ayuda">Cerrado, solo lo abres tú, salvo que pongas una llave o una prueba para forzarlo.</p>
      <div className="co-cerr-fila">
        <span className="co-rot">Llave</span>
        {llave
          ? <span className="co-llave"><span className="co-l-ic"><ImagenObjeto o={llave} /></span>{llave.nombre}
              <button type="button" className="ibtn" aria-label="Quitar la llave" title="Quitar" onClick={() => guardar({ llave: undefined })}><Icono d={UI.cruz} size={13} /></button></span>
          : <BuscarFicha bib={bib} onElegir={(id) => guardar({ llave: id })} onCrear={crearLlave} texto="La llave: escribe su nombre…" />}
      </div>
      {llave && <p className="co-ayuda">Quien la lleve (o si está en el alijo) verá «Abrir con la llave».</p>}
      <div className="co-cerr-fila">
        <span className="co-rot">Forzar</span>
        <select value={c.prueba ?? ''} aria-label="Con qué se fuerza" onChange={(e) => guardar({ prueba: (e.target.value || undefined) as QuePrueba | undefined })}>
          <option value="">No se puede forzar</option>
          {PRUEBAS_COFRE.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
        {c.prueba && (
          <label className="co-cd">CD
            <input type="number" min={1} max={40} value={c.cd ?? CD_POR_DEFECTO} aria-label="CD para forzarlo"
              onChange={(e) => { const cd = Math.round(Number(e.target.value)); if (cd >= 1 && cd <= 40) guardar({ cd }); }} />
            <small>solo la ves tú</small>
          </label>
        )}
      </div>
      {(c.intentos ?? []).length > 0 && (
        <ul className="co-intentos">
          {c.intentos!.map((x) => <li key={x.fecha}>{x.actor} lo intentó: <b>{x.total}</b>{x.exito ? '' : ' · no pudo'}</li>)}
        </ul>
      )}
    </section>
  );
}

/** Un candado pequeño (cerrado o abierto). */
function Candado({ abierto }: { abierto?: boolean }) {
  return (
    <svg className="co-candado" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" opacity=".85" />
      <path d={abierto ? 'M8 11V7a4 4 0 0 1 7.6-1.7' : 'M8 11V7a4 4 0 0 1 8 0v4'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
