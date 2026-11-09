// Compendio: fichas ya hechas (conjuros, dotes, razas, trasfondos, clases y sus opciones, y armas y armaduras base). A la izquierda se elige la
// categoría, se filtra y se fija lo que se quiere tener a mano; en el centro, la lista en filas con lo importante de
// cada tipo, con su buscador y sus columnas para ordenar; a la derecha, la ficha elegida y el botón de añadirla. Lo que
// hace cada ficha lo calcula el dominio (domain/compendio.ts); aquí solo se elige.

import { useDeferredValue, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import icoArma from '../assets/compendio/arma.webp';
import icoArmadura from '../assets/compendio/armadura.webp';
import icoClase from '../assets/compendio/clase.webp';
import icoConjuro from '../assets/compendio/conjuro.webp';
import icoDote from '../assets/compendio/dote.webp';
import icoRaza from '../assets/compendio/raza.webp';
import { cargarCompendio } from '../data/compendio';
import { ABREV_CAR, HABILIDADES, PROPIEDADES } from '../domain/catalogo';
import {
  cap, CATEGORIAS_COMPENDIO, eleccionDe, esObjeto, filtrarCompendio, habilidadesAElegir, mejoraDeDote, opcionesColumna, ordenarCompendio, tieneEntrada, type CategoriaCompendio, type EntradaCompendio, type EntradaConjuro, type FiltrosColumna, type OrdenCompendio,
} from '../domain/compendio';
import { opcionesLanzamiento } from '../domain/conjuros';
import { describirMod } from '../domain/describir';
import { tipoAccion } from '../domain/habilidades';
import { primerNombre } from '../domain/reglas';
import { motivoSinPermiso } from '../domain/roles';
import type { Caracteristica, Habilidad, Modificador, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { DetalleClase } from './DetalleClase';
import { EtiquetaEdicion } from './Edicion';
import { ACCIONES, CosteConIcono, IconoAccion } from './IconoAccion';
import { UI } from './iconos';
import { EditorConjuro } from './EditorConjuro';
import { Esquinas, Icono, IconoObjeto, iniciales } from './piezas';

const CLAVE_FIJADOS = 'cofre:compendio:fijados';

/** Lo fijado es de cada navegador, como quien hojea su propio libro: no viaja con la campaña. */
function leerFijados(): string[] {
  try {
    const l = JSON.parse(localStorage.getItem(CLAVE_FIJADOS) ?? '[]');
    return Array.isArray(l) ? l.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
function guardarFijados(ids: string[]) {
  try { localStorage.setItem(CLAVE_FIJADOS, JSON.stringify(ids)); } catch { /* solo esta sesión */ }
}

// Las opciones de clase y los trasfondos llevan de momento el dibujo de su pariente (clase, raza)
const ICONO_CATEGORIA: Record<CategoriaCompendio, string> = {
  conjuro: icoConjuro, dote: icoDote, raza: icoRaza, trasfondo: icoRaza, clase: icoClase, opcion: icoClase, arma: icoArma, armadura: icoArmadura,
};
const UNO: Record<CategoriaCompendio, string> = {
  conjuro: 'Conjuro', dote: 'Dote', raza: 'Raza', trasfondo: 'Trasfondo', clase: 'Clase', opcion: 'Opción de clase', arma: 'Arma', armadura: 'Armadura',
};

/** `soloOrden`: la columna ordena, pero no tiene filtro a la izquierda. */
interface Columna { id: string; t: string; ancho: string; titulo?: string; soloOrden?: boolean }

/** La edición va en todas las categorías; su ancho está en la rejilla (compendio.css). */
const COL_EDICION: Columna = { id: 'ed', t: 'Ed.', ancho: '', titulo: 'Edición' };

/** Se filtra por clase, pero no tiene columna: en una fila no caben las clases de un conjuro. */
const FILTRO_CLASE: Columna = { id: 'clases', t: 'Clase', ancho: '' };

const ORDEN_INICIAL: OrdenCompendio = { columna: 'nombre', sentido: 'asc' };

/** Las columnas propias de cada categoría: el id con el que filtra y ordena el dominio, título y ancho (CSS grid). */
const COLUMNAS: Record<CategoriaCompendio, Columna[]> = {
  conjuro: [{ id: 'nivel', t: 'Nv', ancho: '52px', titulo: 'Nivel' }, { id: 'tiempo', t: 'Tiempo', ancho: '84px' }, { id: 'escuela', t: 'Escuela', ancho: '112px' }, { id: 'conc', t: 'Conc.', ancho: '70px', titulo: 'Concentración' }, { id: 'alcance', t: 'Alcance', ancho: '92px' }],
  dote: [{ id: 'tipo', t: 'Tipo', ancho: '128px' }, { id: 'prerrequisito', t: 'Prerrequisito', ancho: '220px', soloOrden: true }, { id: 'mejora', t: 'Mejora', ancho: '124px' }],
  raza: [{ id: 'base', t: 'Raza base', ancho: '120px', soloOrden: true }, { id: 'tamano', t: 'Tamaño', ancho: '92px' }, { id: 'velocidad', t: 'Velocidad', ancho: '104px' }, { id: 'vision', t: 'Visión', ancho: '80px', titulo: 'Visión en la oscuridad' }],
  clase: [{ id: 'dado', t: 'Dado', ancho: '72px', titulo: 'Dado de golpe' }, { id: 'principal', t: 'Principal', ancho: '104px', titulo: 'Característica principal' }, { id: 'salvaciones', t: 'Salvaciones', ancho: '124px' }],
  opcion: [{ id: 'tipo', t: 'Tipo', ancho: '170px' }, { id: 'clases', t: 'Clase', ancho: '100px' }, { id: 'prerrequisito', t: 'Prerrequisito', ancho: '220px', soloOrden: true }],
  trasfondo: [{ id: 'habilidades', t: 'Habilidades', ancho: '190px' }, { id: 'dote', t: 'Dote de origen', ancho: '190px', soloOrden: true }, { id: 'mejora', t: 'Mejora', ancho: '124px' }],
  arma: [{ id: 'dano', t: 'Daño', ancho: '130px' }, { id: 'tipo', t: 'Tipo', ancho: '76px' }, { id: 'propiedades', t: 'Propiedades', ancho: '180px' }],
  armadura: [{ id: 'ca', t: 'CA', ancho: '58px', soloOrden: true }, { id: 'tipo', t: 'Tipo', ancho: '76px', soloOrden: true }, { id: 'peso', t: 'Peso', ancho: '72px', soloOrden: true }, { id: 'valor', t: 'Valor', ancho: '76px', soloOrden: true }],
};

const nada = <span className="comp-nulo">—</span>;
const salvacionesDe = (cs: Caracteristica[]) => cs.map((c) => ABREV_CAR[c]).join(' · ');
const NOMBRE_HAB = new Map(HABILIDADES.map(([k, n]) => [k, n]));
const nombreHab = (h: Habilidad) => NOMBRE_HAB.get(h) ?? h;

/** Las celdas de una fila, en el orden de COLUMNAS. */
function celdas(x: EntradaCompendio): ReactNode[] {
  switch (x.categoria) {
    case 'conjuro': {
      const tipo = tipoAccion(x.coste);
      return [
        <b key="n" className="comp-nv">{x.conjuro.nivel || 'T'}</b>, tipo ? <IconoAccion key="t" tipo={tipo} tam={24} /> : nada, x.conjuro.escuela ?? nada,
        x.conjuro.concentracion ? <span key="c" className="comp-conc" title="Concentración">C</span> : nada, x.alcance ?? nada,
      ];
    }
    case 'dote': return [x.tipoDote ?? nada, x.prerrequisito ?? nada, mejoraDeDote(x) ?? nada];
    case 'raza': {
      const vision = x.modificadores.find((m) => m.objetivo === 'sentido:oscuridad')?.valor;
      return [x.padre ?? nada, cap(x.tamano), `${x.velocidad} pies`, vision ? `${vision} pies` : nada];
    }
    case 'clase': return [<b key="d" className="comp-nv">d{x.dadoGolpe}</b>, ABREV_CAR[x.principal], salvacionesDe(x.salvaciones)];
    case 'opcion': return [x.tipoOpcion, x.clases.join(', ') || nada, x.prerrequisito ?? nada];
    case 'trasfondo': return [x.habilidades.length ? x.habilidades.map(nombreHab).join(', ') : nada, x.dote ?? nada, x.eleccion ? x.eleccion.opciones.map((c) => ABREV_CAR[c]).join('/') : nada];
    case 'arma': return [
      [x.objeto.dado, x.objeto.tipoDano].filter(Boolean).join(' '), x.objeto.tipoArma ? cap(x.objeto.tipoArma) : nada,
      x.objeto.propiedades?.length ? x.objeto.propiedades.map((p) => PROPIEDADES[p].nombre).join(', ') : nada,
    ];
    case 'armadura': return [
      <b key="c" className="comp-nv">{x.objeto.armadura ? x.objeto.armadura.caBase : `+${x.objeto.bonoCa ?? 0}`}</b>, cap(x.objeto.armadura?.tipo ?? 'escudo'), `${x.objeto.pesoKg} kg`, `${x.objeto.valorPo} PO`,
    ];
  }
}

const modsDe = (x: EntradaCompendio): Modificador[] => {
  if (esObjeto(x)) return x.objeto.modificadores ?? [];
  if (x.categoria === 'conjuro') return x.conjuro.efecto?.modificadores ?? [];
  return x.categoria === 'clase' ? [] : x.modificadores;
};

/** «V, S, M». */
const componentesDe = (c: NonNullable<EntradaConjuro['conjuro']['componentes']>) =>
  [c.v && 'V', c.s && 'S', c.m && 'M'].filter(Boolean).join(', ');

/** «Nivel 3 · Evocación», «1d8 · cortante · marcial»… */
function subtitulo(x: EntradaCompendio): string {
  switch (x.categoria) {
    case 'conjuro': return [x.conjuro.nivel ? `Nivel ${x.conjuro.nivel}` : 'Truco', x.conjuro.escuela, x.conjuro.concentracion ? 'concentración' : ''].filter(Boolean).join(' · ');
    case 'arma': return [x.objeto.dado, x.objeto.tipoDano, x.objeto.tipoArma].filter(Boolean).join(' · ');
    case 'armadura': return x.objeto.armadura ? `CA ${x.objeto.armadura.caBase} · ${x.objeto.armadura.tipo}` : `Escudo · CA +${x.objeto.bonoCa ?? 0}`;
    case 'dote': return [x.tipoDote ? `Dote de ${x.tipoDote.toLowerCase()}` : 'Dote', x.repetible ? 'repetible' : ''].filter(Boolean).join(' · ');
    case 'raza': return [x.padre, `${x.velocidad} pies`].filter(Boolean).join(' · ');
    case 'clase': return `Clase · dado de golpe d${x.dadoGolpe}`;
    case 'opcion': return [x.tipoOpcion, x.clases.join(', '), x.repetible ? 'repetible' : ''].filter(Boolean).join(' · ');
    case 'trasfondo': return ['Trasfondo', x.dote ? `dote ${x.dote}` : x.rasgo].filter(Boolean).join(' · ');
  }
}

/** El dibujo de la entrada: su icono o, si aún no está, el de la app. */
function Dibujo({ x }: { x: EntradaCompendio }) {
  if (x.iconoUrl) return <img src={x.iconoUrl} alt="" loading="lazy" />;
  const icono = esObjeto(x) ? x.objeto.icono : x.categoria === 'conjuro' ? 'scroll' : x.categoria === 'dote' || x.categoria === 'opcion' || x.categoria === 'trasfondo' ? 'book' : 'gem';
  return <IconoObjeto icono={icono} />;
}

function BotonFijar({ x, fijada, onFijar, conTexto }: { x: EntradaCompendio; fijada: boolean; onFijar: (id: string) => void; conTexto?: boolean }) {
  const texto = fijada ? `Quitar ${x.nombre} de fijados` : `Fijar ${x.nombre}`;
  return (
    <button type="button" className={`comp-fijar ${fijada ? 'on' : ''} ${conTexto ? 'largo' : ''}`} aria-pressed={fijada} aria-label={texto} title={texto} onClick={() => onFijar(x.id)}>
      <Icono d={UI.chincheta} size={conTexto ? 16 : 18} />{conTexto && (fijada ? 'Fijada' : 'Fijar')}
    </button>
  );
}

/** El título de una columna: al pulsarlo ordena de menor a mayor y, al volver a pulsarlo, al revés. */
function TituloColumna({ id, texto, titulo = texto, orden, onOrden }: { id: string; texto: string; titulo?: string; orden: OrdenCompendio; onOrden: (o: OrdenCompendio) => void }) {
  const activa = orden.columna === id;
  const estado = !activa ? '' : orden.sentido === 'asc' ? ', ahora de menor a mayor' : ', ahora de mayor a menor';
  return (
    <button
      type="button" className={`comp-col ${activa ? `on ${orden.sentido}` : ''}`} title={titulo} aria-label={`Ordenar por ${titulo}${estado}`}
      onClick={() => onOrden({ columna: id, sentido: activa && orden.sentido === 'asc' ? 'desc' : 'asc' })}
    >
      {texto}<Icono d={UI.flecha} size={10} />
    </button>
  );
}

/** Lo que se puede marcar de una columna: dentro de cada grupo vale cualquiera de lo marcado. */
function GrupoFiltro({ c, opciones, marcadas, onCambio }: { c: Columna; opciones: string[]; marcadas: string[]; onCambio: (v: string[]) => void }) {
  const nombre = c.titulo ?? c.t;
  return (
    <div className="comp-filtro-grupo" role="group" aria-label={`Filtrar por ${nombre}`}>
      <h3>{nombre}</h3>
      <div>
        {opciones.map((o) => {
          const on = marcadas.includes(o);
          return (
            <button key={o} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => onCambio(on ? marcadas.filter((m) => m !== o) : [...marcadas, o])}>
              {c.id === 'tiempo' ? <CosteConIcono coste={o} tam={16} /> : o}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Compendio({ personajeActivo }: { personajeActivo: string | null }) {
  const { estado, rol } = useCofre();
  const [lista, setLista] = useState<EntradaCompendio[] | null>(null);
  const [error, setError] = useState(false);
  const [categoria, setCategoria] = useState<CategoriaCompendio | null>(null);
  const [busqueda, setBusqueda] = useState('');
  // La edición empieza sin marcar: con la de la campaña, una mesa de 2024 lo abriría vacío (de momento todo es 2014)
  const [filtros, setFiltros] = useState<FiltrosColumna>({});
  const [orden, setOrden] = useState<OrdenCompendio>(ORDEN_INICIAL);
  const [elegida, setElegida] = useState<EntradaCompendio | null>(null);
  const [fijados, setFijados] = useState<string[]>(leerFijados);
  // Solo lo usa el DM: un jugador añade siempre a su personaje
  const [pjDm, setPjDm] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const texto = useDeferredValue(busqueda);

  useEffect(() => {
    let vivo = true;
    cargarCompendio().then((x) => { if (vivo) setLista(x); }).catch(() => { if (vivo) setError(true); });
    return () => { vivo = false; };
  }, []);

  const esConjuro = categoria === 'conjuro';
  const visibles = useMemo(
    () => (categoria ? ordenarCompendio(filtrarCompendio(lista ?? [], { texto, categoria, columnas: filtros }), orden) : []),
    [lista, texto, categoria, filtros, orden],
  );
  const deCategoria = useMemo(() => (lista ?? []).filter((x) => x.categoria === categoria), [lista, categoria]);
  const hayFiltros = Object.values(filtros).some((v) => v.length > 0);
  const porId = useMemo(() => new Map((lista ?? []).map((x) => [x.id, x])), [lista]);
  const cuantas = useMemo(() => {
    const r: Partial<Record<CategoriaCompendio, number>> = {};
    for (const x of lista ?? []) r[x.categoria] = (r[x.categoria] ?? 0) + 1;
    return r;
  }, [lista]);
  const entradasFijadas = fijados.flatMap((id) => porId.get(id) ?? []);

  // Cada categoría tiene sus columnas; la edición es común y se conserva
  const elegirCategoria = (c: CategoriaCompendio) => {
    if (c === categoria) return;
    setCategoria(c);
    setFiltros(({ ed }): FiltrosColumna => (ed ? { ed } : {}));
    setOrden(ORDEN_INICIAL);
  };

  const fijar = (id: string) => setFijados((l) => {
    const r = l.includes(id) ? l.filter((x) => x !== id) : [id, ...l];
    guardarFijados(r);
    return r;
  });

  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : pjDm ?? personajeActivo ?? estado.personajes[0]?.id ?? '';
  const columnas = categoria ? COLUMNAS[categoria] : [];
  const gruposFiltro = (esConjuro ? [COL_EDICION, columnas[0], FILTRO_CLASE, ...columnas.slice(1)] : [COL_EDICION, ...columnas]).filter((c) => !c.soloOrden);
  const rejilla = { '--comp-cols': columnas.map((c) => c.ancho).join(' ') } as CSSProperties;
  const pjCrear = estado.personajes.find((q) => q.id === pjId);

  return (
    <main className="biblioteca compendio">
      {creando && pjCrear && <EditorConjuro p={pjCrear} onHecho={() => setCreando(false)} />}
      <div className="comp-izq">
        <section className="panel comp-filtro" aria-label="Filtros">
          <Esquinas />
          <div className="comp-cats" role="group" aria-label="Categoría">
            {CATEGORIAS_COMPENDIO.map((c) => (
              <button key={c.id} type="button" className={`comp-cat ${categoria === c.id ? 'on' : ''}`} aria-pressed={categoria === c.id} onClick={() => elegirCategoria(c.id)}>
                <img className="comp-cat-ic" src={ICONO_CATEGORIA[c.id]} alt="" />
                <b>{c.texto}</b>
                <small>{cuantas[c.id] ?? ' '}</small>
              </button>
            ))}
          </div>
          {categoria && (
            <div className="comp-filtros">
              {hayFiltros && <button type="button" className="comp-quitar" onClick={() => setFiltros({})}>Quitar los filtros</button>}
              {gruposFiltro.map((c) => (
                <GrupoFiltro key={c.id} c={c} opciones={opcionesColumna(deCategoria, c.id)} marcadas={filtros[c.id] ?? []} onCambio={(v) => setFiltros({ ...filtros, [c.id]: v })} />
              ))}
            </div>
          )}
        </section>

        <section className="panel comp-fijados" aria-label="Fijados">
          <Esquinas />
          <h2><Icono d={UI.chincheta} size={18} />Fijados{entradasFijadas.length > 0 && <small>{entradasFijadas.length}</small>}</h2>
          {entradasFijadas.length ? (
            <ul>
              {entradasFijadas.map((x) => (
                <li key={x.id} className={elegida?.id === x.id ? 'on' : ''}>
                  <button type="button" className="comp-fijado" aria-pressed={elegida?.id === x.id} onClick={() => setElegida(x)}>
                    <span className="comp-ic"><Dibujo x={x} /></span>
                    <span className="comp-fijado-txt"><b>{x.nombre}</b><small>{UNO[x.categoria]}</small></span>
                  </button>
                  <BotonFijar x={x} fijada onFijar={fijar} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="comp-nada">Pulsa la chincheta de una ficha y se queda aquí a mano, busques lo que busques.</p>
          )}
        </section>
      </div>

      <section className="panel comp-lista" aria-label="Fichas del compendio" style={rejilla}>
        <Esquinas />
        {error ? (
          <div className="bib-vacia"><h2>No se pudo cargar</h2><p>Comprueba la conexión y vuelve a abrir esta pestaña.</p></div>
        ) : !categoria ? (
          <div className="bib-vacia"><h2>¿Qué estás buscando?</h2><p>Elige a la izquierda conjuros, dotes, razas, trasfondos, clases, opciones de clase, armas o armaduras.</p></div>
        ) : (
          <>
            <header className="comp-lista-cab">
              <h1>{CATEGORIAS_COMPENDIO.find((c) => c.id === categoria)!.texto}<small>{lista ? visibles.length : '…'}</small></h1>
              {esConjuro && (
                <button type="button" className="hab-mini on" disabled={!pjCrear} title={pjCrear ? `Crear un hechizo que no esté en el compendio para ${primerNombre(pjCrear.nombre)}` : 'Elige antes un personaje'} onClick={() => setCreando(true)}>
                  <Icono d={UI.mas} size={12} />Crear hechizo
                </button>
              )}
              {esConjuro && (
                <ul className="comp-leyenda" aria-label="Leyenda del tiempo de lanzamiento">
                  {ACCIONES.map((a) => <li key={a.id}><IconoAccion tipo={a.id} tam={18} />{a.texto}</li>)}
                </ul>
              )}
              <label className="comp-buscar">
                <span className="sr-only">Buscar por nombre</span>
                <Icono d={UI.lupa} size={18} />
                <input type="search" placeholder="Buscar por nombre…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              </label>
            </header>
            {/* Los títulos van dentro de lo que se desplaza: así la barra de scroll no descuadra las columnas */}
            <div className="comp-tabla">
              <div className="comp-rejilla comp-titulos">
                <span />
                <TituloColumna id="nombre" texto="Nombre" orden={orden} onOrden={setOrden} />
                {[COL_EDICION, ...columnas].map((c) => <TituloColumna key={c.id} id={c.id} texto={c.t} titulo={c.titulo} orden={orden} onOrden={setOrden} />)}
              </div>
              {lista && !visibles.length ? (
                <div className="bib-vacia">
                  <h2>Nada coincide</h2>
                  <p>Prueba con otro nombre u otros filtros.</p>
                  {hayFiltros && <button type="button" className="chip" onClick={() => setFiltros({})}>Quitar los filtros</button>}
                </div>
              ) : (
                <ul className="comp-filas">
                  {visibles.map((x) => (
                    <li key={x.id} className={elegida?.id === x.id ? 'on' : ''}>
                      <button type="button" className="comp-rejilla comp-fila" aria-pressed={elegida?.id === x.id} onClick={() => setElegida(x)}>
                        <span className="comp-ic"><Dibujo x={x} /></span>
                        <b className="comp-nombre">{x.nombre}</b>
                        <span><EtiquetaEdicion edicion={x.version} /></span>
                        {celdas(x).map((c, i) => <span key={i} className="comp-celda">{c}</span>)}
                      </button>
                      <BotonFijar x={x} fijada={fijados.includes(x.id)} onFijar={fijar} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </section>

      <aside className="panel comp-detalle" aria-label="Ficha elegida">
        <Esquinas />
        {elegida
          ? <Detalle key={elegida.id} x={elegida} pjId={pjId} onPj={setPjDm} fijada={fijados.includes(elegida.id)} onFijar={fijar} />
          : <p className="comp-nada">Elige una ficha para ver qué hace y añadirla a un personaje.</p>}
        <p className="comp-credito">
          Conjuros, dotes, razas, trasfondos, clases y sus opciones: datos de <a href="https://5e.tools/" target="_blank" rel="noreferrer noopener">5etools</a>, de los libros oficiales de D&D (© Wizards of the Coast).
          El resto, de <a href="https://bg3.wiki/" target="_blank" rel="noreferrer noopener">bg3.wiki</a> (CC BY-NC-SA 4.0 / CC BY-SA 4.0). Iconos © Larian Studios.
        </p>
      </aside>
    </main>
  );
}

function Retratito({ p }: { p: Personaje }) {
  return <span className="comp-retrato" style={{ '--pj': p.color } as CSSProperties}>{p.imagenUrl ? <img src={p.imagenUrl} alt="" /> : iniciales(p.nombre)}</span>;
}

function Detalle({ x, pjId, onPj, fijada, onFijar }: { x: EntradaCompendio; pjId: string; onPj: (id: string) => void; fijada: boolean; onFijar: (id: string) => void }) {
  const { estado, rol, anadirCompendio } = useCofre();
  const avisar = useAvisar();
  const [reparto, setReparto] = useState<Partial<Record<Caracteristica, number>>>({});
  const p = estado.personajes.find((q) => q.id === pjId);
  const mods = modsDe(x);
  const ya = !!p && tieneEntrada(estado, p.id, x);
  const eleccion = eleccionDe(x);
  const puntos = Object.values(reparto).reduce<number>((s, v) => s + (v ?? 0), 0);
  const cuantasHab = habilidadesAElegir(x);
  const [habilidades, setHabilidades] = useState<Habilidad[]>([]);
  const faltaElegir = (!!eleccion && puntos !== eleccion.puntos) || habilidades.length !== cuantasHab;
  // Avisa (sin impedirlo) si aún no podría lanzarlo: los espacios los decide la clase y pueden llegar más tarde
  const sinEspacios = x.categoria === 'conjuro' && !!p && x.conjuro.nivel > 0 && !opcionesLanzamiento({ ...p, espaciosUsados: [], pactoUsados: 0 }, x.conjuro.nivel).length;
  const sinPermiso = motivoSinPermiso(estado, rol);
  const esJugador = rol?.tipo === 'jugador';
  const destino = esObjeto(x) ? 'inventario' : 'ficha';

  const anadir = () => {
    if (!p) return;
    const m = anadirCompendio(p.id, x, { ...(eleccion ? { reparto } : {}), ...(cuantasHab ? { habilidades } : {}) });
    if (m) { avisar(m, true); return; }
    avisar(`${x.nombre} añadido a ${primerNombre(p.nombre)}`);
    setReparto({});
    setHabilidades([]);
  };

  return (
    <div className="comp-ficha">
      <header>
        <span className="comp-grande"><Dibujo x={x} /></span>
        <div>
          <h2>{x.nombre}</h2>
          <span className="comp-sub">{subtitulo(x)} <EtiquetaEdicion edicion={x.version} /></span>
        </div>
        <BotonFijar x={x} fijada={fijada} onFijar={onFijar} conTexto />
      </header>

      {x.categoria === 'conjuro' && (
        <dl className="comp-datos">
          <div><dt>Tiempo</dt><dd><CosteConIcono coste={x.coste} tam={22} /></dd></div>
          {x.alcance && <div><dt>Alcance</dt><dd>{x.alcance}</dd></div>}
          {x.tiradas?.map((t, i) => <div key={i}><dt>{t.tipo === 'curacion' ? 'Curación' : t.tipo === 'ataque' ? 'Ataque' : 'Daño'}</dt><dd>{t.tipo === 'ataque' ? 'De conjuro' : `${t.formula}${t.modConjuros ? ' + mod.' : ''} ${t.etiqueta ?? ''}`}</dd></div>)}
          {x.salvacion && <div><dt>Salvación</dt><dd>{ABREV_CAR[x.salvacion.car]}{x.salvacion.exito ? ` · ${x.salvacion.exito}` : ''}</dd></div>}
          {x.conjuro.porNivel && <div><dt>Por nivel extra</dt><dd>+{x.conjuro.porNivel}</dd></div>}
          {x.conjuro.componentes && <div><dt>Componentes</dt><dd>{componentesDe(x.conjuro.componentes)}</dd></div>}
          {x.conjuro.ritual && <div><dt>Ritual</dt><dd>Sí</dd></div>}
          {x.clases.length > 0 && <div className="ancho"><dt>Clases</dt><dd>{x.clases.join(', ')}</dd></div>}
          {x.conjuro.componentes?.material && <div className="ancho"><dt>Material</dt><dd>{x.conjuro.componentes.material}</dd></div>}
        </dl>
      )}
      {x.categoria === 'dote' && (x.prerrequisito || mejoraDeDote(x)) && (
        <dl className="comp-datos">
          {x.prerrequisito && <div className="ancho"><dt>Prerrequisito</dt><dd>{x.prerrequisito}</dd></div>}
          {mejoraDeDote(x) && <div><dt>Mejora</dt><dd>{mejoraDeDote(x)}</dd></div>}
        </dl>
      )}
      {x.categoria === 'opcion' && (
        <dl className="comp-datos">
          <div><dt>Tipo</dt><dd>{x.tipoOpcion}</dd></div>
          {x.clases.length > 0 && <div><dt>{x.clases.length > 1 ? 'Clases' : 'Clase'}</dt><dd>{x.clases.join(', ')}</dd></div>}
          {x.prerrequisito && <div className="ancho"><dt>Prerrequisito</dt><dd>{x.prerrequisito}</dd></div>}
        </dl>
      )}
      {x.categoria === 'trasfondo' && (
        <dl className="comp-datos">
          {x.habilidades.length > 0 && <div className="ancho"><dt>Habilidades</dt><dd>{x.habilidades.map(nombreHab).join(', ')}</dd></div>}
          {mejoraDeDote(x) && <div><dt>Mejora</dt><dd>{mejoraDeDote(x)}</dd></div>}
          {x.dote && <div><dt>Dote de origen</dt><dd>{x.dote}</dd></div>}
          {x.rasgo && <div className="ancho"><dt>Rasgo</dt><dd>{x.rasgo}</dd></div>}
        </dl>
      )}
      {x.categoria === 'clase' && (x.rasgos ? <DetalleClase x={x} /> : (
        <dl className="comp-datos">
          <div><dt>Dado de golpe</dt><dd>d{x.dadoGolpe}</dd></div>
          <div><dt>Principal</dt><dd>{ABREV_CAR[x.principal]}</dd></div>
          <div><dt>Salvaciones</dt><dd>{salvacionesDe(x.salvaciones)}</dd></div>
        </dl>
      ))}
      {x.categoria === 'arma' && (
        <dl className="comp-datos">
          <div><dt>Daño</dt><dd>{x.objeto.dado} {x.objeto.tipoDano}</dd></div>
          {x.objeto.dadoVersatil && <div><dt>A dos manos</dt><dd>{x.objeto.dadoVersatil}</dd></div>}
          <div><dt>Peso</dt><dd>{x.objeto.pesoKg} kg</dd></div>
          <div><dt>Valor</dt><dd>{x.objeto.valorPo} PO</dd></div>
        </dl>
      )}
      {x.categoria === 'armadura' && (
        <dl className="comp-datos">
          <div><dt>{x.objeto.armadura ? 'CA base' : 'CA'}</dt><dd>{x.objeto.armadura ? x.objeto.armadura.caBase : `+${x.objeto.bonoCa ?? 0}`}</dd></div>
          <div><dt>Tipo</dt><dd>{x.objeto.armadura?.tipo ?? 'escudo'}</dd></div>
          <div><dt>Peso</dt><dd>{x.objeto.pesoKg} kg</dd></div>
          <div><dt>Valor</dt><dd>{x.objeto.valorPo} PO</dd></div>
        </dl>
      )}
      {x.categoria === 'raza' && (
        <dl className="comp-datos">
          <div><dt>Velocidad</dt><dd>{x.velocidad} pies</dd></div>
          <div><dt>Tamaño</dt><dd>{x.tamano}</dd></div>
        </dl>
      )}

      {mods.length > 0 && (
        <section>
          <h3 className="k">{x.categoria === 'conjuro' ? 'Efecto que puede ponerse' : 'Lo que cambia en la hoja'}</h3>
          <div className="comp-mods">{mods.map((m, i) => <span key={i} className="cond buena">{describirMod(m)}</span>)}</div>
        </section>
      )}

      <section className="comp-texto">
        <h3 className="k">{x.libro ? `${x.libro} (inglés)` : 'Texto de la wiki (inglés)'}</h3>
        {/* Una clase ya enseña sus rasgos arriba: aquí solo va el enlace */}
        {x.categoria === 'clase' && x.rasgos ? null : x.descripcion ? x.descripcion.split('\n\n').map((t, i) => <p key={i}>{t}</p>) : <p className="vacio">Sin descripción.</p>}
        <a href={x.wiki} target="_blank" rel="noreferrer noopener">{x.fuente ? 'Ver en 5etools' : 'Ver en bg3.wiki'}</a>
      </section>

      {sinPermiso ? (
        <footer className="comp-anadir"><p className="ayuda">{sinPermiso}</p></footer>
      ) : (
        <footer className="comp-anadir">
          {eleccion && (
            <div className="comp-reparto" role="group" aria-label="Reparto de la dote">
              <span className="k">
                Reparte {eleccion.puntos} {eleccion.puntos === 1 ? 'punto' : 'puntos'}{eleccion.maxPorCar ? ` (+${eleccion.maxPorCar} como mucho en una)` : ''} ({puntos}/{eleccion.puntos})
              </span>
              <div>
                {eleccion.opciones.map((c) => {
                  const v = reparto[c] ?? 0;
                  return (
                    <span key={c} className="comp-car">
                      <button type="button" className="ibtn" aria-label={`Quitar un punto de ${ABREV_CAR[c]}`} disabled={!v} onClick={() => setReparto({ ...reparto, [c]: v - 1 })}><Icono d={UI.menos} /></button>
                      <b>{ABREV_CAR[c]} {v ? `+${v}` : ''}</b>
                      <button type="button" className="ibtn" aria-label={`Sumar un punto a ${ABREV_CAR[c]}`} disabled={puntos >= eleccion.puntos || (!!eleccion.maxPorCar && v >= eleccion.maxPorCar)} onClick={() => setReparto({ ...reparto, [c]: v + 1 })}><Icono d={UI.mas} /></button>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
          {cuantasHab > 0 && (
            <div className="comp-reparto" role="group" aria-label="Habilidades a elegir">
              <span className="k">Elige {cuantasHab} {cuantasHab === 1 ? 'habilidad' : 'habilidades'} ({habilidades.length}/{cuantasHab})</span>
              <div>
                {HABILIDADES.map(([k, nombre]) => {
                  const on = habilidades.includes(k);
                  return (
                    <button
                      key={k} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on} disabled={!on && habilidades.length >= cuantasHab}
                      onClick={() => setHabilidades(on ? habilidades.filter((h) => h !== k) : [...habilidades, k])}
                    >
                      {nombre}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {x.categoria === 'raza' && <p className="ayuda">Sustituye a la raza del compendio que tuviera y cambia su velocidad y tamaño.</p>}
          {x.categoria === 'trasfondo' && <p className="ayuda">Sustituye al trasfondo del compendio que tuviera.{x.dote ? ' La dote de origen se añade aparte, desde Dotes.' : ''}</p>}
          {x.categoria === 'clase' && <p className="ayuda">Se suma a sus clases a nivel 1. Los PV máximos no cambian solos.</p>}
          {sinEspacios && p && <p className="aviso-comp">{esJugador ? 'Aún no tienes' : `${primerNombre(p.nombre)} aún no tiene`} espacios de ese nivel: se añade, pero no se podrá lanzar hasta tenerlos.</p>}
          {!esJugador && (
            <div className="comp-para" role="radiogroup" aria-label="Personaje al que se añade">
              {estado.personajes.map((q) => (
                <button key={q.id} type="button" role="radio" aria-checked={q.id === pjId} className={q.id === pjId ? 'on' : ''} title={q.nombre} onClick={() => onPj(q.id)}>
                  <Retratito p={q} />{primerNombre(q.nombre)}
                </button>
              ))}
            </div>
          )}
          <button type="button" className="comp-cta" disabled={!p || ya || faltaElegir} onClick={anadir}>
            {esJugador && p && <Retratito p={p} />}
            {ya ? <><Icono d={UI.check} size={18} />{esJugador ? 'Ya lo tienes' : 'Ya lo tiene'}</>
              : esJugador ? `Añadir a mi ${destino}`
                : `Añadir a ${destino === 'ficha' ? 'la ficha' : 'el inventario'} de ${p ? primerNombre(p.nombre) : '…'}`}
          </button>
        </footer>
      )}
    </div>
  );
}
