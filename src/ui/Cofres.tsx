// «Cofres de botín» (fases 2 y 3 de docs/hoja-de-ruta/BIBLIOTECA-Y-BOTIN.md): el taller del Máster, en la columna de la
// Mesa (decisión D1). A la izquierda, los cofres; a la derecha, el que se prepara: tier y tinte, lo que hay dentro
// (objetos fijos, al azar o monedas), lo que saldrá (relanzar o fijar cada línea) y si la party lo ve, si tiene llave o
// si se abre ya. Fase 3: plantillas, cerraduras con llave o prueba (CD secreta), garantías, preajustes por nivel, «nada que
// ya tenga la party», mejora sorpresa de tier y lo que se puede esperar (valor medio y probabilidad de algo raro).
// Todo se guarda solo al cambiarlo y se deshace con Ctrl+Z (sin confirmaciones: menos clics).
// La apertura y el aviso de la party están en CofresEnJuego.tsx. Dominio: domain/cofres.ts y accionesCofres.ts.
import { Fragment, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { cargarCompendio } from '../data/compendio';
import type { DatosCofre } from '../domain/accionesCofres';
import { arbolCarpetas, coincideBusqueda, datosFichaNueva, etiquetasUsadas } from '../domain/bibliotecaMaster';
import {
  CD_POR_DEFECTO, PRUEBAS_COFRE, estadisticasCofre, estadoCofre, fichasDeFuente, fichasDeLaParty, formulaValida, juntar, PESOS_NIVEL, prepararCofre, rangoFormula,
  sortearLinea, textoFuente, tierDe, tierEfectivo, tierVisto, TIERS, TINTES, valorPoSacado,
  type Cofre, type ContextoSorteo, type FuenteAzar, type LineaCofre, type QuePrueba, type SacadoLinea, type TierCofre,
} from '../domain/cofres';
import { CLAVES, NOMBRE_MONEDA, type ClaveMoneda } from '../domain/monedas';
import type { EntradaCompendio, EntradaObjeto } from '../domain/compendio';
import { edicionDe } from '../domain/ediciones';
import { basesDeMagico, entradaHallada, hallarObjetos } from '../domain/objetosMagicos';
import { datosDeCompendio } from '../domain/plantillasTienda';
import { CATEGORIAS, COLOR_RAREZA, fmtNum, RAREZAS } from '../domain/reglas';
import type { Categoria, FichaObjeto, Rareza } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { DibujoCofre } from './DibujoCofre';
import { Dinero } from './Dinero';
import { GemaRareza } from './GemaRareza';
import { EtiquetaEdicion } from './Edicion';
import { VentanaBase } from './ElegirBase';
import { UI } from './iconos';
import { JUEGO } from './iconosJuego';
import { Esquinas, Icono, ImagenObjeto, Moneda } from './piezas';
import '../styles/cofres.css';

const CARPETA_NUEVOS = 'Creados en cofres';
const CARPETA_COMPENDIO = 'Del compendio';
const nuevoIdLinea = () => `l${crypto.randomUUID().slice(0, 8)}`;

const ESTADO_TEXTO = { plantilla: 'Plantilla', oculto: 'Escondido', cerrado: 'Con llave', listo: 'A la vista', abriendo: 'Abriéndose', abierto: 'Abierto' } as const;

const pct = (x: number) => `${Math.round(x * 100)} %`;

/** Lo que se guarda de un cofre (sin lo que pone la apertura). */
const datosDe = (c: Cofre): DatosCofre => {
  const { id: _i, creada: _c, actualizada: _a, pide: _p, abierto: _b, intentos: _t, ...d } = c;
  return d;
};

/** Lo sorteado al día con unas líneas nuevas: la cambiada y las nuevas se tiran; las demás se quedan como estaban. */
function alDia(c: Pick<Cofre, 'tier' | 'sube'>, lineas: LineaCofre[], previo: SacadoLinea[], bib: FichaObjeto[], ctx: ContextoSorteo, cambiada?: string): SacadoLinea[] {
  return lineas.map((l) => {
    const antes = previo.find((s) => s.lineaId === l.id);
    return antes && l.id !== cambiada ? antes : sortearLinea(l, bib, tierEfectivo(c), Math.random, ctx);
  });
}

export function Cofres({ busqueda }: { busqueda: string }) {
  const { estado, hacerCofres } = useCofre();
  const cofres = estado.cofres ?? [];
  const bib = estado.biblioteca ?? [];
  const ctx = useMemo<ContextoSorteo>(() => ({ tiene: fichasDeLaParty(estado) }), [estado]);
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

  const nuevo = () => {
    const id = `co${crypto.randomUUID().slice(0, 10)}`;
    const t = tierDe(2);
    const lineas: LineaCofre[] = [
      { id: nuevoIdLinea(), tipo: 'azar', fuente: {}, cuantos: '1d3' },
      { id: nuevoIdLinea(), tipo: 'monedas', moneda: 'po', formula: '3d6' },
    ];
    const motivo = hacerCofres({ tipo: 'guardar-cofre', cofreId: id, datos: { nombre: t.nombre, tier: t.n, lineas, ...prepararCofre({ tier: t.n, lineas }, bib, Math.random, [], ctx) } });
    if (!motivo) setSel(id);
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
        <div className="bib-filtros">
          {cofres.some((c) => c.plantilla) && (
            <select className="co-desde" value="" aria-label="Nuevo cofre desde una plantilla"
              onChange={(e) => { const p = cofres.find((c) => c.id === e.target.value); if (p) usarPlantilla(p); }}>
              <option value="">Desde plantilla…</option>
              {cofres.filter((c) => c.plantilla).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          )}
          <button type="button" className="btn pri cr-nueva" onClick={nuevo}><Icono d={UI.mas} />Nuevo cofre</button>
        </div>
      </header>

      {cofres.length === 0 ? (
        <div className="bib-vacia">
          <h2>Aún no hay cofres</h2>
          <p>Un cofre nuevo ya trae de 1 a 3 objetos al azar de la biblioteca y unas monedas: cámbialo a tu gusto o enséñalo tal cual.</p>
          <button type="button" className="btn pri" onClick={nuevo}>Crear el primero</button>
        </div>
      ) : (
        <div className="co-cuerpo">
          <nav className="panel co-lista" aria-label="Cofres">
            {[...normales, ...plantillas].map((c, i, todos) => {
              const est = estadoCofre(c);
              return (
                <Fragment key={c.id}>
                  {c.plantilla && !todos[i - 1]?.plantilla && <h2 className="co-lista-titulo">Plantillas</h2>}
                  <button type="button" className={`co-item ${c.id === actual?.id ? 'on' : ''}`} aria-current={c.id === actual?.id} onClick={() => setSel(c.id)}>
                    <DibujoCofre tier={tierVisto(c)} color={c.color} abierto={!!c.abierto} size={64} />
                    <span className="co-item-txt">
                      <b>{c.nombre}</b>
                      <span>{tierDe(tierVisto(c)).nombre} · {(c.lineas ?? []).length} líneas</span>
                    </span>
                    <span className={`co-sello ${est}`}>{ESTADO_TEXTO[est]}</span>
                  </button>
                </Fragment>
              );
            })}
            {!lista.length && <p className="co-nada">Ningún cofre se llama así.</p>}
          </nav>
          {actual && <Editor key={actual.id} c={actual} bib={bib} ctx={ctx} onBorrado={() => setSel(null)} onDuplicado={setSel} onUsar={usarPlantilla} />}
        </div>
      )}
    </main>
  );
}

function Editor({ c, bib, ctx, onBorrado, onDuplicado, onUsar }: {
  c: Cofre; bib: FichaObjeto[]; ctx: ContextoSorteo; onBorrado: () => void; onDuplicado: (id: string) => void; onUsar: (p: Cofre) => void;
}) {
  const { hacerCofres, hacerBiblioteca } = useCofre();
  const plantilla = !!c.plantilla;
  const t = tierDe(c.tier);
  const lineas = c.lineas ?? [];
  const preparado = c.preparado ?? [];
  const est = estadoCofre(c);

  const guardar = (cambios: Partial<DatosCofre>, reiniciar?: boolean) =>
    hacerCofres({ tipo: 'guardar-cofre', cofreId: c.id, datos: { ...datosDe(c), ...cambios }, ...(reiniciar ? { reiniciar } : {}) });
  /** Cambia las líneas y vuelve a tirar solo la que cambia (y las nuevas). */
  const conLineas = (nuevas: LineaCofre[], cambiada?: string) => guardar({ lineas: nuevas, preparado: alDia(c, nuevas, preparado, bib, ctx, cambiada) });
  const cambiarLinea = (l: LineaCofre, tirar = true) => conLineas(lineas.map((x) => (x.id === l.id ? l : x)), tirar ? l.id : undefined);
  const quitarLinea = (id: string) => conLineas(lineas.filter((x) => x.id !== id));
  const relanzar = (id?: string) => guardar(id
    ? { preparado: preparado.map((s) => (s.lineaId === id ? sortearLinea(lineas.find((l) => l.id === id)!, bib, tierEfectivo(c), Math.random, ctx) : s)) }
    // Relanzar todo también vuelve a tirar si sube de tier (lo fijado se queda)
    : prepararCofre(c, bib, Math.random, preparado, ctx));
  const fijar = (id: string) => guardar({ preparado: preparado.map((s) => (s.lineaId === id ? { ...s, fijada: !s.fijada } : s)) });

  const anadirFicha = (fichaId: string) => conLineas([...lineas, { id: nuevoIdLinea(), tipo: 'fija', fichaId, cantidad: 1 }]);
  const crearYAnadir = (nombre: string) => crearFicha(datosFichaNueva(nombre, { carpeta: CARPETA_NUEVOS }));
  /** Del compendio: la ficha que ya hubiera con su nombre y edición o, si no, una nueva (secreta, en «Del compendio»). */
  const anadirDeCompendio = (x: EntradaObjeto) => {
    const datos = datosDeCompendio(x);
    const ya = bib.find((f) => f.nombre === datos.nombre && (f.edicion ?? x.version) === x.version);
    if (ya) anadirFicha(ya.id); else crearFicha({ ...datos, carpeta: CARPETA_COMPENDIO });
  };
  const crearFicha = (datos: ReturnType<typeof datosFichaNueva>) => {
    const fichaId = `f${crypto.randomUUID().slice(0, 10)}`;
    if (hacerBiblioteca({ tipo: 'bib-crear', fichas: [{ id: fichaId, datos }] })) return;
    // La ficha aún no está en `bib` de este render: la línea se tira con ella a mano
    const l: LineaCofre = { id: nuevoIdLinea(), tipo: 'fija', fichaId, cantidad: 1 };
    guardar({ lineas: [...lineas, l], preparado: [...alDia(c, lineas, preparado, bib, ctx), { lineaId: l.id, objetos: [{ fichaId, cantidad: 1 }] }] });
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
  const stats = useMemo(() => (lineas.length ? estadisticasCofre(c, bib, ctx, 300) : null), [c, bib, ctx, lineas.length]);
  const tierFinal = tierEfectivo(c);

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
          <div className="co-dibujo"><DibujoCofre tier={tierVisto(c)} color={c.color} abierto={!!c.abierto} luz={luz} size={150} titulo={`${tierDe(tierVisto(c)).nombre}, tier ${tierDe(tierVisto(c)).romano}`} /></div>
          <div className="co-cab-datos">
            <Campo className="co-nombre" valor={c.nombre} etiqueta="Nombre del cofre" onGuardar={(nombre) => guardar({ nombre })} />
            <div className="co-tiers" role="radiogroup" aria-label="Tier del cofre">
              {TIERS.map((x) => (
                <button key={x.n} type="button" role="radio" aria-checked={x.n === c.tier} className={`co-tier ${x.n === c.tier ? 'on' : ''}`}
                  title={`${x.nombre}: ${x.forma}`} onClick={() => guardar({ tier: x.n, ...(c.nombre === t.nombre ? { nombre: x.nombre } : {}) })}>
                  <DibujoCofre tier={x.n} color={x.n === c.tier ? c.color : undefined} size={46} />
                  <span>{x.romano}</span>
                </button>
              ))}
            </div>
            <div className="co-tintes" role="radiogroup" aria-label="Tinte">
              <span className="co-rot">Tinte</span>
              {TINTES.map((x) => (
                <button key={x.color} type="button" role="radio" aria-checked={(c.color ?? t.color) === x.color} title={x.nombre} aria-label={x.nombre}
                  className={`co-tinte ${(c.color ?? t.color) === x.color ? 'on' : ''}`} style={{ background: x.color }} onClick={() => guardar({ color: x.color === t.color ? undefined : x.color })} />
              ))}
            </div>
          </div>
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
          <button type="button" className="btn sec peligro" onClick={() => { if (!hacerCofres({ tipo: 'borrar-cofre', cofreId: c.id })) onBorrado(); }}>
            <Icono d={UI.papelera} size={14} />Quitar
          </button>
        </div>
        {c.pide && !c.abierto && <p className="co-aviso">{c.pide.actor} ha pedido abrirlo{c.pide.metodo === 'llave' ? ' con la llave' : c.pide.metodo === 'forzar' ? ` forzándolo (${c.pide.total})` : ''}: tu app lo resuelve en cuanto lo ve.</p>}
        {c.cerrado && !c.abierto && <Cerradura c={c} bib={bib} guardar={guardar} />}
        {c.abierto && (
          <section className="co-salio">
            <h3>Lo abrió {c.abierto.actor}{c.abierto.metodo === 'llave' ? ' con la llave' : c.abierto.metodo === 'forzar' ? ' forzándolo' : ''}{c.abierto.tier ? ` · ¡era un ${tierDe(c.abierto.tier).nombre.toLocaleLowerCase('es')}!` : ''}</h3>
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
          <ul className="co-lineas">
            {lineas.map((l) => (
              <li key={l.id} className={`co-linea co-t-${l.tipo}`}>
                <LineaEditor l={l} bib={bib} tier={tierFinal} onCambiar={cambiarLinea} />
                <button type="button" className="ibtn" aria-label="Quitar esta línea" title="Quitar" onClick={() => quitarLinea(l.id)}><Icono d={UI.cruz} size={14} /></button>
              </li>
            ))}
            {!lineas.length && <li className="co-nada">Vacío: añade objetos, algo al azar o monedas.</li>}
          </ul>
          <div className="co-anadir">
            <BuscarFicha bib={bib} onElegir={anadirFicha} onCrear={crearYAnadir} onCompendio={anadirDeCompendio} />
            <button type="button" className="btn sec" onClick={() => conLineas([...lineas, { id: nuevoIdLinea(), tipo: 'azar', fuente: {}, cuantos: '1' }])}><Icono d={UI.dado} size={15} />Al azar</button>
            <button type="button" className="btn sec" onClick={() => conLineas([...lineas, { id: nuevoIdLinea(), tipo: 'monedas', moneda: 'po', formula: '2d6 × 10' }])}>Monedas</button>
          </div>
        </section>

        {/* ── Lo que saldrá ── */}
        <section className="co-seccion">
          <div className="co-seccion-cab">
            <h3>Lo que saldrá</h3>
            <label className="co-check" title="El azar se tira al abrirlo: ni tú sabrás qué sale">
              <input type="checkbox" checked={!!c.sorpresa} onChange={(e) => guardar({ sorpresa: e.target.checked })} />Sorpresa también para mí
            </label>
            {!c.sorpresa && !plantilla && lineas.length > 0 && <button type="button" className="btn sec" onClick={() => relanzar()} title="Vuelve a tirar todo menos lo fijado"><Icono d={UI.dado} size={15} />Relanzar todo</button>}
          </div>
          <div className="co-extra">
            {c.tier < 5 && (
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
            {c.sube && !c.sorpresa && !plantilla && <span className="co-sube">Esta vez sube a {tierDe(tierFinal).nombre.toLocaleLowerCase('es')} ({tierDe(tierFinal).romano}): solo lo sabes tú</span>}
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
                {lineas.map((l) => {
                  const s = preparado.find((x) => x.lineaId === l.id);
                  return (
                    <li key={l.id} className={s?.fijada ? 'fijada' : ''}>
                      <span className="co-prep-de">{l.tipo === 'azar' ? `Al azar · ${textoFuente(l.fuente)}` : l.tipo === 'monedas' ? 'Monedas' : 'Fijo'}</span>
                      <span className="co-prep-sale">
                        {s?.objetos.map((o) => {
                          const f = bib.find((x) => x.id === o.fichaId);
                          return <span key={o.fichaId} className="co-sale">{f && <GemaRareza rareza={f.rareza} size={13} />}{o.cantidad > 1 ? `${o.cantidad} × ` : ''}{f?.nombre ?? 'Ficha quitada'}</span>;
                        })}
                        {s?.monedas && CLAVES.filter((k) => (s.monedas![k] ?? 0) > 0).map((k) => <span key={k} className="co-sale"><Dinero k={k} cantidad={s.monedas![k]!} /></span>)}
                        {(!s || (!s.objetos.length && !CLAVES.some((k) => (s.monedas?.[k] ?? 0) > 0))) && <span className="co-sale vacio">nada</span>}
                      </span>
                      {l.tipo !== 'fija' && (
                        <span className="co-prep-acc">
                          <button type="button" className="ibtn" aria-label="Relanzar esta línea" title="Relanzar" disabled={s?.fijada} onClick={() => relanzar(l.id)}><Icono d={UI.dado} size={15} /></button>
                          <button type="button" className={`ibtn ${s?.fijada ? 'on' : ''}`} aria-pressed={!!s?.fijada} aria-label={s?.fijada ? 'Soltar' : 'Fijar'} title={s?.fijada ? 'Fijada: «Relanzar todo» no la toca' : 'Fijar'} onClick={() => fijar(l.id)}><Candado abierto={!s?.fijada} /></button>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              {lineas.length > 0 && <p className="co-total">Vale unas <b>{fmtNum(total)}</b> po en total</p>}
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

/** Una línea de contenido, editable en su sitio. */
function LineaEditor({ l, bib, tier, onCambiar }: { l: LineaCofre; bib: FichaObjeto[]; tier: TierCofre; onCambiar: (l: LineaCofre, tirar?: boolean) => void }) {
  if (l.tipo === 'fija') {
    const f = bib.find((x) => x.id === l.fichaId);
    return (
      <div className="co-l-cuerpo">
        <span className="co-l-ic"><ImagenObjeto o={f} /></span>
        <span className="co-l-nombre">{f ? <><GemaRareza rareza={f.rareza} size={14} />{f.nombre}</> : 'Ficha quitada de la biblioteca'}</span>
        <label className="co-l-num">×<input type="number" min={1} max={999} value={l.cantidad} aria-label="Cantidad"
          onChange={(e) => { const n = Math.floor(Number(e.target.value)); if (n >= 1) onCambiar({ ...l, cantidad: Math.min(999, n) }); }} /></label>
      </div>
    );
  }
  if (l.tipo === 'monedas') {
    const [min, max] = formulaValida(l.formula) ? rangoFormula(l.formula) : [0, 0];
    return (
      <div className="co-l-cuerpo">
        <span className="co-l-ic"><Moneda k={l.moneda} tam={22} titulo={false} /></span>
        <Campo className="co-l-formula" valor={l.formula} etiqueta="Cuántas monedas" valida={formulaValida} onGuardar={(formula) => onCambiar({ ...l, formula })} />
        <select value={l.moneda} aria-label="Moneda" onChange={(e) => onCambiar({ ...l, moneda: e.target.value as ClaveMoneda })}>
          {CLAVES.map((k) => <option key={k} value={k}>{NOMBRE_MONEDA[k]}</option>)}
        </select>
        <span className="co-l-rango">{min === max ? fmtNum(min) : `${fmtNum(min)}–${fmtNum(max)}`}</span>
      </div>
    );
  }
  return <LineaAzar l={l} bib={bib} tier={tier} onCambiar={onCambiar} />;
}

function LineaAzar({ l, bib, tier, onCambiar }: { l: Extract<LineaCofre, { tipo: 'azar' }>; bib: FichaObjeto[]; tier: TierCofre; onCambiar: (l: LineaCofre, tirar?: boolean) => void }) {
  const [pesosAbiertos, setPesosAbiertos] = useState(false);
  const carpetas = useMemo(() => arbolCarpetas(bib), [bib]);
  const etiquetas = useMemo(() => etiquetasUsadas(bib), [bib]);
  const posibles = fichasDeFuente(bib, l.fuente).length;
  const pesos = l.pesos ?? tierDe(tier).pesos;
  const valor = l.fuente.carpeta ? `c:${l.fuente.carpeta}` : l.fuente.etiqueta ? `e:${l.fuente.etiqueta}` : l.fuente.categoria ? `k:${l.fuente.categoria}` : '';
  const elegirFuente = (v: string) => {
    const fuente: FuenteAzar = v.startsWith('c:') ? { carpeta: v.slice(2) } : v.startsWith('e:') ? { etiqueta: v.slice(2) } : v.startsWith('k:') ? { categoria: v.slice(2) as Categoria } : {};
    onCambiar({ ...l, fuente });
  };
  const sumaPesos = RAREZAS.reduce((s, r) => s + pesos[r], 0) || 1;
  return (
    <div className="co-l-azar">
      <div className="co-l-cuerpo">
        <span className="co-l-ic"><Icono d={UI.dado} size={18} /></span>
        <Campo className="co-l-formula" valor={l.cuantos} etiqueta="Cuántos objetos" valida={formulaValida} onGuardar={(cuantos) => onCambiar({ ...l, cuantos })} />
        <span className="co-l-de">al azar de</span>
        <select value={valor} aria-label="De dónde salen" onChange={(e) => elegirFuente(e.target.value)}>
          <option value="">Toda la biblioteca</option>
          {carpetas.length > 0 && <optgroup label="Carpetas">{carpetas.map((n) => <option key={n.ruta} value={`c:${n.ruta}`}>{'  '.repeat(n.nivel)}{n.nombre} ({n.total})</option>)}</optgroup>}
          {etiquetas.length > 0 && <optgroup label="Etiquetas">{etiquetas.map((x) => <option key={x.etiqueta} value={`e:${x.etiqueta}`}>#{x.etiqueta} ({x.total})</option>)}</optgroup>}
          <optgroup label="Categorías">{CATEGORIAS.map((k) => <option key={k} value={`k:${k}`}>{k}</option>)}</optgroup>
        </select>
        <span className={`co-l-posibles ${posibles ? '' : 'vacio'}`}>{posibles ? `${posibles} posibles` : 'no hay ninguno'}</span>
      </div>
      <div className="co-l-pesos">
        {/* La barra de pesos: cuánto sale cada rareza (con su gema, no solo su color) */}
        <button type="button" className="co-barra" onClick={() => setPesosAbiertos(!pesosAbiertos)} aria-expanded={pesosAbiertos}
          title={RAREZAS.filter((r) => pesos[r] > 0).map((r) => `${r}: ${Math.round((pesos[r] / sumaPesos) * 100)} %`).join(' · ')}>
          {RAREZAS.filter((r) => pesos[r] > 0).map((r, i) => <span key={r} className="co-barra-tramo" style={{ flexGrow: pesos[r], background: COLOR_RAREZA[r] }} data-i={i} />)}
        </button>
        <span className="co-l-pesos-txt">{l.pesos ? 'Pesos propios' : `Pesos del ${tierDe(tier).nombre.toLowerCase()}`}</span>
        <label className="co-check"><input type="checkbox" checked={!!l.repetir} onChange={(e) => onCambiar({ ...l, repetir: e.target.checked || undefined })} />Puede repetir</label>
        <label className="co-check" title="No sale nada de lo que ya lleva la party (ni lo del alijo)"><input type="checkbox" checked={!!l.nuevo} onChange={(e) => onCambiar({ ...l, nuevo: e.target.checked || undefined })} />Nada que ya tengan</label>
        <label className="co-garantia" title="Si no sale, lo menos raro se cambia por algo de esa rareza o mejor">
          Garantía
          <select value={l.garantia ?? ''} onChange={(e) => onCambiar({ ...l, garantia: (e.target.value || undefined) as Rareza | undefined })}>
            <option value="">ninguna</option>
            {RAREZAS.slice(1).map((r) => <option key={r} value={r}>al menos un {r}</option>)}
          </select>
        </label>
      </div>
      {pesosAbiertos && (
        <div className="co-pesos">
          {RAREZAS.map((r) => (
            <label key={r} className="co-peso">
              <GemaRareza rareza={r} size={14} texto />
              <input type="number" min={0} max={100} value={pesos[r]} onChange={(e) => onCambiar({ ...l, pesos: { ...pesos, [r]: Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))) } as Record<Rareza, number> })} />
            </label>
          ))}
          <span className="co-preajustes" role="group" aria-label="Pesos según el nivel de la party">
            {PESOS_NIVEL.map((n) => <button key={n.nombre} type="button" className="btn sec" onClick={() => onCambiar({ ...l, pesos: { ...n.pesos } })}>{n.nombre}</button>)}
          </span>
          {l.pesos && <button type="button" className="btn sec" onClick={() => { const { pesos: _p, ...sin } = l; onCambiar(sin); }}>Usar los del tier</button>}
        </div>
      )}
    </div>
  );
}

/**
 * Añadir un objeto fijo: buscar en la biblioteca, en el compendio (con `onCompendio`: normales y mágicos, de la edición
 * de la campaña) o crearlo ahí mismo (queda en «Creados en cofres», secreto).
 */
function BuscarFicha({ bib, onElegir, onCrear, onCompendio, texto = onCompendio ? 'Añadir objeto: de tu biblioteca o del compendio…' : 'Añadir objeto: escribe su nombre…' }: { bib: FichaObjeto[]; onElegir: (id: string) => void; onCrear: (nombre: string) => void; onCompendio?: (x: EntradaObjeto) => void; texto?: string }) {
  const { estado } = useCofre();
  const edicion = edicionDe(estado);
  const [compendio, setCompendio] = useState<EntradaCompendio[]>();
  // Un «+1 Weapon» suelto: hay que decir sobre qué arma
  const [sinBase, setSinBase] = useState<EntradaObjeto | null>(null);
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const listaId = useId();
  const encontradas = q.trim() ? bib.filter((f) => coincideBusqueda(f, q)).slice(0, 8) : [];
  const exacta = bib.some((f) => f.nombre.trim().toLowerCase() === q.trim().toLowerCase());
  // El compendio pesa: se trae al empezar a escribir
  const conCompendio = !!onCompendio && q.trim().length >= 2;
  useEffect(() => {
    if (!conCompendio) return;
    let vivo = true;
    cargarCompendio().then((l) => { if (vivo) setCompendio(l); }).catch(() => { /* sin compendio, queda la biblioteca */ });
    return () => { vivo = false; };
  }, [conCompendio]);
  // Lo que ya está en la biblioteca no se repite
  const enBib = useMemo(() => new Set(bib.map((f) => `${f.nombre}|${f.edicion ?? edicion}`)), [bib, edicion]);
  const delCompendio = useMemo(() => (conCompendio && compendio ? hallarObjetos(compendio, q, edicion, 40, true).filter((h) => !enBib.has(`${h.nombre}|${h.x.version}`)).slice(0, 20) : []), [conCompendio, compendio, q, edicion, enBib]);
  const lista = useRef<HTMLUListElement>(null);
  useEffect(() => { lista.current?.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }, [i]);
  type Opcion = { id: string; f?: FichaObjeto; h?: (typeof delCompendio)[number] };
  const opciones: Opcion[] = [
    ...encontradas.map((f) => ({ id: f.id, f })), ...delCompendio.map((h) => ({ id: h.x.id + (h.base?.id ?? ''), h })), ...(q.trim() && !exacta ? [{ id: '' }] : []),
  ];
  const elegir = (k: number) => {
    const o = opciones[k];
    if (!o) return;
    if (o.f) onElegir(o.f.id);
    else if (o.h) { if (o.h.x.bases?.length && !o.h.base) setSinBase(o.h.x); else onCompendio?.(entradaHallada(o.h)); }
    else onCrear(q.trim());
    setQ(''); setI(0);
  };
  const tecla = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(opciones.length - 1, x + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); elegir(i); }
    else if (e.key === 'Escape') setQ('');
  };
  return (
    <div className="co-buscar">
      {sinBase && <VentanaBase x={sinBase} bases={basesDeMagico(sinBase, compendio ?? [])} onCerrar={() => setSinBase(null)} onElegir={(x) => { onCompendio?.(x); setSinBase(null); }} />}
      <label className="buscar">
        <span className="sr-only">Añadir un objeto</span>
        <Icono d={UI.lupa} />
        <input type="search" value={q} placeholder={texto} onChange={(e) => { setQ(e.target.value); setI(0); }} onKeyDown={tecla}
          role="combobox" aria-expanded={opciones.length > 0} aria-controls={listaId} aria-autocomplete="list" />
      </label>
      {opciones.length > 0 && (
        <ul ref={lista} id={listaId} className="co-sugerencias" role="listbox">
          {opciones.map((o, k) => (
            <li key={o.id || 'crear'} role="option" aria-selected={k === i} className={k === i ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); elegir(k); }} onMouseEnter={() => setI(k)}>
              {o.f ? <><span className="co-l-ic"><ImagenObjeto o={o.f} /></span><GemaRareza rareza={o.f.rareza} size={13} />{o.f.nombre}{o.f.carpeta && <small>{o.f.carpeta}</small>}</>
                : o.h ? <><span className="co-l-ic"><ImagenObjeto o={{ imagenUrl: o.h.x.iconoUrl ?? o.h.base?.iconoUrl, icono: o.h.x.objeto.icono }} /></span><GemaRareza rareza={o.h.x.objeto.rareza} size={13} />{o.h.nombre}<small>Compendio</small><EtiquetaEdicion edicion={o.h.x.version} /></>
                : <><Icono d={UI.mas} size={14} />Crear «{q.trim()}»<small>en {CARPETA_NUEVOS}, secreto</small></>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Un texto que se guarda al salir de él o con Enter (y vuelve a lo guardado con Escape o si no vale). */
function Campo({ valor, etiqueta, onGuardar, valida, multilinea, placeholder, className = '' }: {
  valor: string; etiqueta: string; onGuardar: (v: string) => void; valida?: (v: string) => boolean; multilinea?: boolean; placeholder?: string; className?: string;
}) {
  const [v, setV] = useState(valor);
  const [antes, setAntes] = useState(valor);
  if (valor !== antes) { setAntes(valor); setV(valor); }
  const malo = !!valida && !valida(v);
  const guardar = () => { if (v !== valor && !malo) onGuardar(v); else if (malo) setV(valor); };
  const props = {
    value: v, 'aria-label': etiqueta, placeholder, className: `co-campo ${malo ? 'malo' : ''} ${className}`,
    onChange: (e: { target: { value: string } }) => setV(e.target.value), onBlur: guardar,
  };
  return multilinea
    ? <textarea {...props} rows={3} />
    : <input {...props} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setV(valor); }} />;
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
