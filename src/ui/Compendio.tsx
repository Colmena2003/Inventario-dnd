// Compendio, como un libro con índice: primero la portada con una carta por apartado; al entrar en uno, su lista (a la
// izquierda, con buscador, columnas para ordenar y la ventana de filtros) y la ficha elegida (a la derecha, con el
// botón de añadirla). «Volver» deshace el último paso. Lo que hace cada ficha lo calcula el dominio
// (domain/compendio.ts); aquí solo se elige.

import { TipoDanoBg3 } from './danoBg3';
import { ElegirOpcionDote, ElegirResistencias, pideOpcion, pideResistencia } from './ElegirResistencias';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cargarCompendio } from '../data/compendio';
import { ABREV_CAR, HABILIDADES, NOMBRE_HAB, PROPIEDADES } from '../domain/catalogo';
import {
  cap, CATEGORIAS_COMPENDIO, esObjeto, soloConsulta, filtrarCompendio, mejoraDeDote, ordenarCompendio, tieneEntrada, type CategoriaCompendio, type EntradaCompendio,
  type EntradaClase, type EntradaObjeto, type EntradaOpcion, type EntradaConjuro, type EntradaDote, type Eleccion, motivoOpcionDote, type FiltrosColumna, type OrdenCompendio, habilidadesAElegir,
} from '../domain/compendio';
import { opcionesLanzamiento } from '../domain/conjuros';
import { aEntradaClase, caserasDeLaParty } from '../domain/clasesCaseras';
import { edicionDe, edicionPj, type Edicion } from '../domain/ediciones';
import { describirMod } from '../domain/describir';
import { tipoAccion } from '../domain/habilidades';
import { basesDeMagico, conBase, conConjuro, conjurosParaObjeto, hallarConBase } from '../domain/objetosMagicos';
import { conSigno, nivelTotal, primerNombre } from '../domain/reglas';
import { conCaracteristica, faltaConjuros, rasgosDeConjuros } from '../domain/conjurosOtorgados';
import { motivoSinPermiso } from '../domain/roles';
import type { Caracteristica, Habilidad, Modificador, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { BarraRapida, PanelFiltros, type GrupoFiltro } from './CompendioFiltros';
import { PortadaCompendio } from './CompendioPortada';
import { BotonFijar, Dibujo, fmtKg, ICONO_CATEGORIA, UNO } from './compendioPiezas';
import { ValorPo } from './Dinero';
import { ElegirBase, ElegirConjuro, tituloBases } from './ElegirBase';
import { ElegirEdicion, ListaClases, VistaClase } from './CompendioClases';
import { ConjurosDeEntrada } from './creador/ConjurosOtorgados';
import { EtiquetaEdicion } from './Edicion';
import { ACCIONES, CosteConIcono, IconoAccion } from './IconoAccion';
import { UI, type ClaveIcono } from './iconos';
import { EditorConjuro } from './EditorConjuroDiferido';
import { BloqueConjuro } from './BloqueConjuro';
import { Esquinas, Icono, IconoObjeto, iniciales } from './piezas';
import { EdicionDelTexto, TextoRasgo } from './TablasRasgo';
import { CLASE_RAREZA } from '../domain/reglas';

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

/** `soloOrden`: la columna ordena, pero no tiene filtro. */
interface Columna { id: string; t: string; ancho: string; titulo?: string }

/** La edición va en todas las categorías; su ancho está en la rejilla (compendio.css). */
const COL_EDICION: Columna = { id: 'ed', t: 'Ed.', ancho: '', titulo: 'Edición' };

const ORDEN_INICIAL: OrdenCompendio = { columna: 'nombre', sentido: 'asc' };

/** Las columnas propias de cada categoría: el id con el que ordena el dominio, título y ancho (CSS grid). */
/** Los apartados con lista; las clases tienen sus propias pantallas (CompendioClases.tsx). */
type ConLista = Exclude<CategoriaCompendio, 'clase'>;

const COLUMNAS: Record<ConLista, Columna[]> = {
  conjuro: [{ id: 'nivel', t: 'Nv', ancho: '52px', titulo: 'Nivel' }, { id: 'tiempo', t: 'Tiempo', ancho: '84px' }, { id: 'escuela', t: 'Escuela', ancho: '120px' }, { id: 'conc', t: 'Conc.', ancho: '70px', titulo: 'Concentración' }, { id: 'alcance', t: 'Alcance', ancho: '110px' }],
  dote: [{ id: 'tipo', t: 'Tipo', ancho: '150px' }, { id: 'prerrequisito', t: 'Prerrequisito', ancho: '240px' }, { id: 'mejora', t: 'Mejora', ancho: '130px' }],
  raza: [{ id: 'base', t: 'Raza base', ancho: '130px' }, { id: 'tamano', t: 'Tamaño', ancho: '100px' }, { id: 'velocidad', t: 'Velocidad', ancho: '104px' }, { id: 'vision', t: 'Visión', ancho: '86px', titulo: 'Visión en la oscuridad' }],
  trasfondo: [{ id: 'habilidades', t: 'Habilidades', ancho: '240px' }, { id: 'dote', t: 'Dote', ancho: '170px' }, { id: 'caracteristicas', t: 'Mejora', ancho: '130px', titulo: 'Características que mejora' }],
  condicion: [{ id: 'tipo', t: 'Tipo', ancho: '130px' }],
  opcion: [{ id: 'tipo', t: 'Tipo', ancho: '190px' }, { id: 'clases', t: 'Clase', ancho: '110px' }, { id: 'prerrequisito', t: 'Prerrequisito', ancho: '240px' }],
  magico: [{ id: 'grupo', t: 'Tipo', ancho: '160px' }, { id: 'rareza', t: 'Rareza', ancho: '110px' }, { id: 'sintonia', t: 'Sint.', ancho: '64px', titulo: 'Necesita sintonización' }, { id: 'valor', t: 'Valor', ancho: '100px', titulo: 'Valor orientativo, según su rareza' }],
  objeto: [{ id: 'grupo', t: 'Tipo', ancho: '200px' }, { id: 'dano', t: 'Daño / CA', ancho: '150px' }, { id: 'peso', t: 'Peso', ancho: '80px' }, { id: 'valor', t: 'Valor', ancho: '90px' }],
};

/** Los grupos del panel de filtros de cada categoría, en el orden en que se enseñan. */
const ED: GrupoFiltro = { id: 'ed', titulo: 'Edición', estilo: 'medallas' };
const NIVEL_CORTO = { Truco: 'T' };
const ICONO_CLASE_OBJETO: Record<string, ClaveIcono> = { Armas: 'sword', Armaduras: 'armor', Equipo: 'bag', 'Kits de oficio': 'hammer', Pociones: 'potion' };
const ICONO_GRUPO: Record<string, ClaveIcono> = {
  'Arma cuerpo a cuerpo': 'sword', 'Arma a distancia': 'bow', 'Armadura ligera': 'armor', 'Armadura media': 'armor', 'Armadura pesada': 'armor', Escudo: 'shield',
  Munición: 'bow', 'Equipo de aventurero': 'bag', Herramientas: 'key', 'Kit de oficio': 'hammer', Juegos: 'gem', 'Instrumentos musicales': 'gem',
  'Canalizadores mágicos': 'staff', Explosivos: 'flask', Poción: 'potion', Otros: 'bag',
  'Arma mágica': 'sword', 'Armadura mágica': 'armor', 'Escudo mágico': 'shield', 'Munición mágica': 'bow', Anillo: 'ring', Varita: 'staff', Vara: 'staff', Bastón: 'staff',
  Canalizador: 'gem', 'Objeto maravilloso': 'amulet', Pergamino: 'scroll', Instrumento: 'gem', Tatuaje: 'drop',
};
const FILTROS: Record<ConLista, GrupoFiltro[]> = {
  trasfondo: [
    ED, { id: 'habilidades', titulo: 'Habilidades' }, { id: 'caracteristicas', titulo: 'Características que mejora', ayuda: 'solo 2024', estilo: 'medallas' },
    { id: 'dote', titulo: 'Dote de origen', ayuda: 'solo 2024' }, { id: 'herramientas', titulo: 'Da herramientas', estilo: 'medallas' },
  ],
  condicion: [ED, { id: 'tipo', titulo: 'Tipo' }],
  opcion: [ED, { id: 'tipo', titulo: 'Tipo de opción' }, { id: 'clases', titulo: 'Clase' }],
  conjuro: [
    ED, { id: 'nivel', titulo: 'Nivel', estilo: 'medallas', corto: NIVEL_CORTO }, { id: 'clases', titulo: 'Clase' }, { id: 'tiempo', titulo: 'Tiempo de lanzamiento' },
    { id: 'escuela', titulo: 'Escuela' }, { id: 'conc', titulo: 'Concentración', estilo: 'medallas' }, { id: 'alcance', titulo: 'Alcance' },
  ],
  dote: [ED, { id: 'tipo', titulo: 'Tipo de dote' }, { id: 'mejora', titulo: 'Mejora de característica', estilo: 'medallas' }],
  raza: [ED, { id: 'tamano', titulo: 'Tamaño' }, { id: 'velocidad', titulo: 'Velocidad', estilo: 'medallas' }, { id: 'vision', titulo: 'Visión en la oscuridad', estilo: 'medallas' }],
  magico: [
    ED, { id: 'rareza', titulo: 'Rareza' }, { id: 'grupo', titulo: 'Tipo', estilo: 'losetas', iconos: ICONO_GRUPO },
    { id: 'sintonia', titulo: 'Necesita sintonización', estilo: 'medallas' }, { id: 'maldito', titulo: 'Maldito', estilo: 'medallas' }, { id: 'libro', titulo: 'Libro' },
  ],
  objeto: [
    ED, { id: 'clase', titulo: 'Categoría', estilo: 'losetas', iconos: ICONO_CLASE_OBJETO }, { id: 'grupo', titulo: 'Tipo', estilo: 'losetas', iconos: ICONO_GRUPO },
    { id: 'rareza', titulo: 'Rareza' }, { id: 'arma', titulo: 'Arma', ayuda: 'sencilla o marcial' }, { id: 'dano', titulo: 'Tipo de daño' },
    { id: 'propiedades', titulo: 'Propiedades del arma' }, { id: 'maestria', titulo: 'Maestría', ayuda: 'solo 2024' },
  ],
};

/** El grupo de la barra rápida de cada apartado, además de la edición. */
const RAPIDO: Partial<Record<ConLista, string>> = { objeto: 'clase', magico: 'rareza', conjuro: 'nivel', dote: 'tipo', condicion: 'tipo', opcion: 'clases' };

const nada = <span className="comp-nulo">—</span>;
const salvacionesDe = (cs: Caracteristica[]) => cs.map((c) => ABREV_CAR[c]).join(' · ');

/** Lo que dice un objeto en la columna «Daño / CA». */
function danoOCa(o: EntradaObjeto['objeto']): ReactNode {
  if (o.dado) return <>{o.dado} <TipoDanoBg3 tipo={o.tipoDano} tam={14} /></>;
  if (o.armadura) return <>CA <b className="comp-nv">{o.armadura.caBase}</b></>;
  if (o.bonoCa) return <>CA <b className="comp-nv">+{o.bonoCa}</b></>;
  return nada;
}

const Rareza = ({ r }: { r: EntradaObjeto['objeto']['rareza'] }) => <span className={`comp-rareza ${CLASE_RAREZA[r]}`}>{cap(r)}</span>;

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
    case 'trasfondo': return [
      x.habilidades.length ? x.habilidades.map((h) => NOMBRE_HAB[h]).join(', ') : x.eligeHabilidades ? `${x.eligeHabilidades} a elegir` : nada,
      x.dote?.nombre ?? nada, x.eleccion ? x.eleccion.opciones.map((c) => ABREV_CAR[c]).join(' · ') : nada,
    ];
    case 'condicion': return [x.tipoCondicion];
    case 'opcion': return [x.tipoOpcion, x.clases.join(', ') || nada, x.prerrequisito ?? nada];
    case 'magico': return [
      x.grupo, <Rareza key="r" r={x.objeto.rareza} />, x.objeto.requiereSintonizacion ? <span key="s" className="comp-conc" title="Necesita sintonización">S</span> : nada,
      x.objeto.valorPo ? <ValorPo key="v" po={x.objeto.valorPo} /> : nada,
    ];
    case 'objeto': return [x.clase === 'pocion' ? <span key="r" className={`comp-rareza ${CLASE_RAREZA[x.objeto.rareza]}`}>{cap(x.objeto.rareza)}</span> : x.grupo, danoOCa(x.objeto), x.objeto.pesoKg ? fmtKg(x.objeto.pesoKg) : nada, x.objeto.valorPo ? <ValorPo key="v" po={x.objeto.valorPo} /> : nada];
  }
}

const modsDe = (x: EntradaCompendio): Modificador[] => {
  if (esObjeto(x)) return x.objeto.modificadores ?? [];
  if (x.categoria === 'conjuro') return x.conjuro.efecto?.modificadores ?? [];
  return x.categoria === 'clase' || x.categoria === 'condicion' ? [] : x.modificadores;
};

/** «Nivel 3 · Evocación», «Arma cuerpo a cuerpo · marcial»… */
function subtitulo(x: EntradaCompendio): string {
  switch (x.categoria) {
    case 'conjuro': return [x.conjuro.nivel ? `Nivel ${x.conjuro.nivel}` : 'Truco', x.conjuro.escuela, x.conjuro.concentracion ? 'concentración' : ''].filter(Boolean).join(' · ');
    case 'magico': return [x.grupo, x.objeto.rareza, x.objeto.requiereSintonizacion ? 'con sintonización' : '', x.objeto.maldito ? 'maldito' : ''].filter(Boolean).join(' · ');
    case 'objeto': return [x.grupo, x.objeto.tipoArma].filter(Boolean).join(' · ');
    case 'dote': return [x.tipoDote ? `Dote de ${x.tipoDote.toLowerCase()}` : 'Dote', x.repetible ? 'repetible' : ''].filter(Boolean).join(' · ');
    case 'raza': return [x.padre, `${x.velocidad} pies`].filter(Boolean).join(' · ');
    case 'trasfondo': return x.dote ? `Trasfondo · dote ${x.dote.nombre}` : 'Trasfondo';
    case 'opcion': return [x.tipoOpcion, x.clases.join(', '), x.repetible ? 'repetible' : ''].filter(Boolean).join(' · ');
    case 'condicion': return x.tipoCondicion === 'Estado' ? `Estado · ${x.ingles}` : `Condición · ${x.ingles}`;
    case 'clase': return `Clase · dado de golpe d${x.dadoGolpe}`;
  }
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

/** Dónde se está: la portada o un apartado. «Volver» saca el último. */
type Vista =
  | { tipo: 'portada' }
  | { tipo: 'seccion'; categoria: ConLista }
  // Las clases van en pasos: edición, clase y la clase entera
  | { tipo: 'edicionClases' }
  | { tipo: 'clases'; edicion: Edicion }
  | { tipo: 'clase'; id: string };

export function Compendio({ personajeActivo }: { personajeActivo: string | null }) {
  const { estado, rol } = useCofre();
  const [lista, setLista] = useState<EntradaCompendio[] | null>(null);
  const [error, setError] = useState(false);
  const [pila, setPila] = useState<Vista[]>([{ tipo: 'portada' }]);
  const [busqueda, setBusqueda] = useState('');
  const [filtros, setFiltros] = useState<FiltrosColumna>({});
  const [verFiltros, setVerFiltros] = useState(false);
  const [soloFijadas, setSoloFijadas] = useState(false);
  const [orden, setOrden] = useState<OrdenCompendio>(ORDEN_INICIAL);
  const [elegida, setElegida] = useState<EntradaCompendio | null>(null);
  // Sobre qué va un «+1 Weapon», si lo que se buscó ya lo dice («+1 longsword»)
  const [baseInicial, setBaseInicial] = useState<string>();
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

  const vista = pila[pila.length - 1];
  const categoria = vista.tipo === 'seccion' ? vista.categoria : null;
  const deCategoria = useMemo(() => (lista ?? []).filter((x) => x.categoria === categoria), [lista, categoria]);
  // Lo del apartado que cumple el nombre buscado y «solo fijadas»: sobre esto cuentan los filtros
  const hechas = useMemo(() => (categoria === 'magico' && lista ? new Map(hallarConBase(lista, texto, Infinity).reverse().map((h) => [h.x.id, h.base!.id])) : new Map<string, string>()), [categoria, lista, texto]);
  const base = useMemo(() => {
    const l = soloFijadas ? deCategoria.filter((x) => fijados.includes(x.id)) : deCategoria;
    const porNombre = filtrarCompendio(l, { texto });
    if (!hechas.size) return porNombre;
    const vistas = new Set(porNombre);
    return [...porNombre, ...l.filter((x) => hechas.has(x.id) && !vistas.has(x))];
  }, [deCategoria, soloFijadas, fijados, texto, hechas]);
  const visibles = useMemo(() => ordenarCompendio(filtrarCompendio(base, { columnas: filtros }), orden), [base, filtros, orden]);
  const cuantosFiltros = Object.values(filtros).reduce((n, v) => n + v.length, 0);
  const porId = useMemo(() => new Map((lista ?? []).map((x) => [x.id, x])), [lista]);
  const entradasFijadas = fijados.flatMap((id) => porId.get(id) ?? []);

  /** Entra en un apartado; los filtros son de cada uno, salvo la edición, que se conserva. */
  const abrir = (c: CategoriaCompendio, x?: EntradaCompendio, baseId?: string) => {
    setBaseInicial(baseId);
    if (c === 'clase') {
      setPila((p) => [...p, x ? { tipo: 'clase', id: x.id } : { tipo: 'edicionClases' }]);
      return;
    }
    setPila((p) => [...p, { tipo: 'seccion', categoria: c }]);
    setFiltros(({ ed }): FiltrosColumna => (ed ? { ed } : {}));
    setOrden(ORDEN_INICIAL);
    setBusqueda('');
    setSoloFijadas(false);
    setElegida(x ?? null);
  };
  const volver = useCallback(() => {
    setPila((p) => (p.length > 1 ? p.slice(0, -1) : p));
    setElegida(null);
  }, []);

  const fijar = (id: string) => setFijados((l) => {
    const r = l.includes(id) ? l.filter((x) => x !== id) : [id, ...l];
    guardarFijados(r);
    return r;
  });

  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : pjDm ?? personajeActivo ?? estado.personajes[0]?.id ?? '';
  const pjCrear = estado.personajes.find((q) => q.id === pjId);

  const oficiales = (lista ?? []).filter((x): x is EntradaClase => x.categoria === 'clase');
  // Detrás de las del manual, las homebrew de la party, en la edición del personaje que las lleva
  const caseras = caserasDeLaParty(estado).clases.map(({ c, de, edicion }) => ({ x: aEntradaClase(c, { edicion: edicion ?? edicionDe(estado), clases: oficiales.filter((o) => o.version === (edicion ?? edicionDe(estado))) }), de }));
  const clases = [...oficiales, ...caseras.map((y) => y.x)];
  if (vista.tipo === 'edicionClases') {
    const cuentas = { '2014': clases.filter((x) => x.version === '2014').length, '2024': clases.filter((x) => x.version === '2024').length };
    return (
      <main className="biblioteca compendio portada">
        <ElegirEdicion cuentas={cuentas} onVolver={volver} onElegir={(e) => setPila((p) => [...p, { tipo: 'clases', edicion: e }])} />
      </main>
    );
  }
  if (vista.tipo === 'clases') {
    return (
      <main className="biblioteca compendio portada">
        <ListaClases
          autores={Object.fromEntries(caseras.map((y) => [y.x.id, y.de]))} clases={clases.filter((x) => x.version === vista.edicion)} edicion={vista.edicion} onVolver={volver}
          onEdicion={(e) => setPila((p) => [...p.slice(0, -1), { tipo: 'clases', edicion: e }])}
          onElegir={(x) => setPila((p) => [...p, { tipo: 'clase', id: x.id }])}
        />
      </main>
    );
  }
  if (vista.tipo === 'clase') {
    const x = clases.find((c) => c.id === vista.id);
    return (
      <main className="biblioteca compendio portada">
        {x ? <EdicionDelTexto.Provider value={x.version}><VistaClase key={x.id} x={x} onVolver={volver} fijada={fijados.includes(x.id)} onFijar={fijar} personajeActivo={personajeActivo} /></EdicionDelTexto.Provider>
          : <section className="panel cp-portada"><Esquinas /><div className="bib-vacia"><h2>{lista ? 'Esa clase ya no está' : 'Cargando…'}</h2></div></section>}
      </main>
    );
  }

  if (!categoria) {
    return (
      <main className="biblioteca compendio portada">
        <PortadaCompendio lista={lista} error={error} fijadas={entradasFijadas} onAbrir={(c) => abrir(c)} onElegir={(x, baseId) => abrir(x.categoria, x, baseId)} />
      </main>
    );
  }

  const columnas = COLUMNAS[categoria];
  const rejilla = { '--comp-cols': columnas.map((c) => c.ancho).join(' ') } as CSSProperties;
  const titulo = CATEGORIAS_COMPENDIO.find((c) => c.id === categoria)!.texto;
  const esConjuro = categoria === 'conjuro';
  const rapido = FILTROS[categoria].find((g) => g.id === RAPIDO[categoria]);
  // Lo marcado en el panel, para verlo y quitarlo de uno en uno; lo de la barra rápida ya se ve en ella
  const marcados = Object.entries(filtros).filter(([id]) => id !== 'ed' && id !== rapido?.id)
    .flatMap(([id, vs]) => vs.map((v) => ({ id, v, grupo: FILTROS[categoria].find((g) => g.id === id)?.titulo ?? id })));

  return (
    <main className="biblioteca compendio">
      {creando && pjCrear && <EditorConjuro p={pjCrear} onHecho={() => setCreando(false)} />}
      <section className="panel comp-lista" aria-label={`Lista de ${titulo.toLowerCase()}`} style={rejilla}>
        <Esquinas />
        {verFiltros && (
          <PanelFiltros grupos={FILTROS[categoria]} lista={base} filtros={filtros} total={visibles.length} onCambio={setFiltros} onCerrar={() => setVerFiltros(false)} />
        )}
        <header className="comp-lista-cab">
          <button type="button" className="comp-volver" onClick={volver} title="Volver al compendio">
            <Icono d={UI.flecha} size={14} />Volver
          </button>
          <img className="comp-cab-ic" src={ICONO_CATEGORIA[categoria]} alt="" />
          <h1>{titulo}<small>{lista ? visibles.length : '…'}</small></h1>
          <label className="comp-buscar">
            <span className="sr-only">Buscar por nombre</span>
            <Icono d={UI.lupa} size={18} />
            <input type="search" placeholder="Buscar por nombre…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          </label>
          <button type="button" className={`comp-boton ${cuantosFiltros ? 'on' : ''}`} aria-expanded={verFiltros} onClick={() => setVerFiltros(!verFiltros)}>
            <Icono d={UI.filtro} size={16} />Más filtros{cuantosFiltros > 0 && <span className="comp-burbuja">{cuantosFiltros}</span>}
          </button>
          <button type="button" className={`comp-boton ${soloFijadas ? 'on' : ''}`} aria-pressed={soloFijadas} title="Ver solo lo fijado" onClick={() => setSoloFijadas(!soloFijadas)}>
            <Icono d={UI.chincheta} size={16} />Fijadas
          </button>
        </header>
        <div className="comp-rapida">
          <BarraRapida g={{ ...ED, estilo: undefined }} todas={deCategoria} lista={base} filtros={filtros} onCambio={setFiltros} />
          {rapido && <BarraRapida g={rapido} todas={deCategoria} lista={base} filtros={filtros} onCambio={setFiltros} />}
        </div>
        {(marcados.length > 0 || esConjuro) && (
          <div className="comp-barra">
            {marcados.map((m) => (
              <button key={`${m.id}:${m.v}`} type="button" className="comp-marcado" title={`Quitar «${m.v}»`} onClick={() => setFiltros({ ...filtros, [m.id]: filtros[m.id].filter((v) => v !== m.v) })}>
                <small>{m.grupo}</small>{m.id === 'tiempo' ? <CosteConIcono coste={m.v} tam={16} /> : m.v}<Icono d={UI.cruz} size={12} />
              </button>
            ))}
            {marcados.length > 1 && <button type="button" className="comp-quitar" onClick={() => setFiltros(Object.fromEntries(Object.entries(filtros).filter(([id]) => id === 'ed' || id === rapido?.id)))}>Quitar estos</button>}
            {esConjuro && (
              <>
                <ul className="comp-leyenda" aria-label="Leyenda del tiempo de lanzamiento">
                  {ACCIONES.map((a) => <li key={a.id}><IconoAccion tipo={a.id} tam={18} />{a.texto}</li>)}
                </ul>
                <button type="button" className="hab-mini on" disabled={!pjCrear} title={pjCrear ? `Crear un hechizo que no esté en el compendio para ${primerNombre(pjCrear.nombre)}` : 'Elige antes un personaje'} onClick={() => setCreando(true)}>
                  <Icono d={UI.mas} size={12} />Crear hechizo
                </button>
              </>
            )}
          </div>
        )}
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
              <p>{soloFijadas ? 'No tienes fijada ninguna ficha de este apartado.' : 'Prueba con otro nombre u otros filtros.'}</p>
              {cuantosFiltros > 0 && <button type="button" className="chip" onClick={() => setFiltros({})}>Quitar los filtros</button>}
            </div>
          ) : (
            <FilasCompendio key={`${categoria}|${texto}|${soloFijadas}|${JSON.stringify([filtros, orden])}`} filas={visibles} elegida={elegida?.id} fijados={fijados} onFijar={fijar}
              onElegir={(x) => { setElegida(x); setBaseInicial(hechas.get(x.id)); }} />
          )}
        </div>
      </section>

      <aside className="panel comp-detalle" aria-label="Ficha elegida">
        <Esquinas />
        {elegida
          ? <Detalle key={`${elegida.id}${baseInicial ?? ''}`} x={elegida} lista={lista ?? []} baseInicial={baseInicial} pjId={pjId} onPj={setPjDm} fijada={fijados.includes(elegida.id)} onFijar={fijar} />
          : (
            <div className="comp-vacio">
              <img src={ICONO_CATEGORIA[categoria]} alt="" />
              <p>Elige {categoria === 'raza' || categoria === 'dote' || categoria === 'condicion' ? 'una' : 'un'} {UNO[categoria].toLowerCase()} de la lista para ver qué hace y añadirlo a un personaje.</p>
            </div>
          )}
        <p className="comp-credito">
          Datos de <a href="https://5e.tools/" target="_blank" rel="noreferrer noopener">5etools</a>, de los libros oficiales de D&D (© Wizards of the Coast).
          Dibujos de los objetos mágicos © Wizards of the Coast (vía 5etools). Iconos de armas, armaduras, conjuros y clases © Larian Studios (vía <a href="https://bg3.wiki/" target="_blank" rel="noreferrer noopener">bg3.wiki</a>).
        </p>
      </aside>
    </main>
  );
}

/** Filas que se pintan de entrada y las que se suman al acercarse al final. */
const FILAS_TANDA = 60;
/** El alto de una fila (`.comp-fila` y su raya): lo que ocupa cada una de las que faltan. */
const ALTO_FILA = 57;

/**
 * Las filas de la lista, por tandas: con los 1767 objetos mágicos de golpe, abrir el apartado o escribir en el buscador
 * se quedaba parado. Las que faltan ocupan su hueco, para que la barra de desplazamiento mida lo que toca.
 */
function FilasCompendio({ filas, elegida, fijados, onElegir, onFijar }: {
  filas: EntradaCompendio[]; elegida: string | undefined; fijados: string[]; onElegir: (x: EntradaCompendio) => void; onFijar: (id: string) => void;
}) {
  const [cuantas, setCuantas] = useState(FILAS_TANDA);
  const resto = useRef<HTMLDivElement>(null);
  const faltan = Math.max(0, filas.length - cuantas);
  useEffect(() => {
    const el = resto.current;
    if (!el) return;
    // Al crecer se vuelve a mirar: si se ha bajado de golpe hasta el final, siguen saliendo tandas hasta llegar
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) setCuantas((n) => n + FILAS_TANDA * 2); }, { root: el.closest('.comp-tabla'), rootMargin: '1200px 0px' });
    o.observe(el);
    return () => o.disconnect();
  }, [cuantas, faltan]);
  return (
    <>
      <ul className="comp-filas">
        {filas.slice(0, cuantas).map((x) => (
          <li key={x.id} className={elegida === x.id ? 'on' : ''}>
            <button type="button" className="comp-rejilla comp-fila" aria-pressed={elegida === x.id} onClick={() => onElegir(x)}>
              <span className="comp-ic"><Dibujo x={x} /></span>
              <b className="comp-nombre">{x.nombre}</b>
              <span><EtiquetaEdicion edicion={x.version} /></span>
              {celdas(x).map((c, i) => <span key={i} className="comp-celda">{c}</span>)}
            </button>
            <BotonFijar x={x} fijada={fijados.includes(x.id)} onFijar={onFijar} />
          </li>
        ))}
      </ul>
      {faltan > 0 && <div ref={resto} style={{ flex: 'none', height: faltan * ALTO_FILA }} aria-hidden="true" />}
    </>
  );
}

function Retratito({ p }: { p: Personaje }) {
  return <span className="comp-retrato" style={{ '--pj': p.color } as CSSProperties}>{p.imagenUrl ? <img src={p.imagenUrl} alt="" /> : iniciales(p.nombre)}</span>;
}

function Detalle({ x: entrada, lista, baseInicial, pjId, onPj, fijada, onFijar }: { x: EntradaCompendio; lista: EntradaCompendio[]; baseInicial?: string; pjId: string; onPj: (id: string) => void; fijada: boolean; onFijar: (id: string) => void }) {
  const { estado, rol, anadirCompendio } = useCofre();
  const avisar = useAvisar();
  // Un «+1 Weapon» se hace sobre un arma: al elegirla, la ficha enseña ya sus números
  const bases = useMemo(() => (esObjeto(entrada) ? basesDeMagico(entrada, lista) : []), [entrada, lista]);
  const [baseId, setBaseId] = useState(baseInicial ?? (bases.length === 1 ? bases[0].id : undefined));
  const sobre = bases.find((b) => b.id === baseId);
  // Un pergamino o un arma encantada llevan dentro el conjuro que se elija
  const conjuros = useMemo(() => (esObjeto(entrada) ? conjurosParaObjeto(entrada, lista) : []), [entrada, lista]);
  const [conjuroId, setConjuroId] = useState<string>();
  const dentro = conjuros.find((c) => c.id === conjuroId);
  const x = useMemo(() => {
    if (!esObjeto(entrada)) return entrada;
    const hecho = sobre ? conBase(entrada, sobre) : entrada;
    return dentro ? conConjuro(hecho, dentro) : hecho;
  }, [entrada, sobre, dentro]);
  const [reparto, setReparto] = useState<Partial<Record<Caracteristica, number>>>({});
  const p = estado.personajes.find((q) => q.id === pjId);
  const mods = modsDe(x);
  const ya = !!p && tieneEntrada(estado, p.id, x);
  const eleccion = x.categoria === 'dote' || x.categoria === 'raza' || x.categoria === 'trasfondo' ? x.eleccion : undefined;
  const puntos = Object.values(reparto).reduce<number>((s, v) => s + (v ?? 0), 0);
  const cuantasHab = x.categoria === 'dote' || x.categoria === 'raza' || x.categoria === 'trasfondo' ? x.eligeHabilidades ?? 0 : 0;
  // Las condiciones que la ficha no lleva (agotamiento va por niveles; Concentración, Sorprendido…) son de consulta
  const consulta = soloConsulta(x);
  const [habilidades, setHabilidades] = useState<Habilidad[]>([]);
  const pideRes = pideResistencia(x);
  const [resistencias, setResistencias] = useState<string[]>([]);
  const pideOp = pideOpcion(x);
  const [opcion, setOpcion] = useState<Pick<Eleccion, 'opcion' | 'opcionesDote' | 'carOpcion'>>({});
  const faltaBase = bases.length > 0 && !sobre;
  const faltaConjuro = conjuros.length > 0 && !dentro;
  // Los conjuros que da la raza, la dote o la opción, con lo que haya que elegir de ellos
  const conSuyos = x.categoria === 'dote' || x.categoria === 'raza' || x.categoria === 'opcion' ? x : undefined;
  const [suyos, setSuyos] = useState<Eleccion>({});
  const hechizos = useMemo(() => lista.filter((y): y is EntradaConjuro => y.categoria === 'conjuro' && y.version === x.version), [lista, x.version]);
  const nivelPj = Math.max(1, p ? nivelTotal(p) : 1);
  const faltaSuyos = !!conSuyos && faltaConjuros(conSuyos, { reparto, conjuros: suyos.conjuros }, nivelPj, hechizos).length > 0;
  const faltaElegir = faltaSuyos || faltaBase || faltaConjuro || (!!eleccion && puntos !== eleccion.puntos) || habilidades.length !== cuantasHab || (!!pideRes && resistencias.length !== pideRes.cuantas) || (!!pideOp && !!motivoOpcionDote(pideOp, opcion));
  // Avisa (sin impedirlo) si aún no podría lanzarlo: los espacios los decide la clase y pueden llegar más tarde
  const sinEspacios = x.categoria === 'conjuro' && !!p && x.conjuro.nivel > 0 && !opcionesLanzamiento({ ...p, espaciosUsados: [], pactoUsados: 0 }, x.conjuro.nivel, [], edicionPj(estado, p)).length;
  const sinPermiso = motivoSinPermiso(estado, rol);
  const esJugador = rol?.tipo === 'jugador';
  const destino = esObjeto(x) ? 'inventario' : 'ficha';

  const anadir = () => {
    if (!p) return;
    const m = anadirCompendio(p.id, x, { ...(conSuyos?.conjuros?.length ? { conjuros: suyos.conjuros, conjurosPropios: (ids: () => string) => rasgosDeConjuros(conSuyos, { reparto, conjuros: suyos.conjuros }, nivelPj, hechizos, ids) } : {}), ...(eleccion ? { reparto } : {}), ...(cuantasHab ? { habilidades } : {}), ...(pideRes ? { resistencias } : {}), ...(pideOp ? { ...opcion, ...(pideOp.deDote ? { dotes: lista.filter((y): y is EntradaDote => y.categoria === 'dote') } : {}), ...(pideOp.deClase ? { opcionesClase: lista.filter((y): y is EntradaOpcion => y.categoria === 'opcion'), conjurosDeOpcion: (o: EntradaOpcion, ids: () => string, car?: Caracteristica) => rasgosDeConjuros(conCaracteristica(o, car), {}, nivelTotal(p), lista.filter((y): y is EntradaConjuro => y.categoria === 'conjuro'), ids) } : {}) } : {}) });
    if (m) { avisar(m, true); return; }
    avisar(`${x.nombre} añadido a ${primerNombre(p.nombre)}`);
    setReparto({});
    setHabilidades([]);
    setResistencias([]);
    setOpcion({});
    setSuyos({});
  };

  return (
    <div className="comp-ficha">
      <header>
        <span className="comp-grande"><Dibujo x={x} /></span>
        <div>
          <h2>{x.nombre}</h2>
          <span className="comp-sub">{subtitulo(x)} <EtiquetaEdicion edicion={x.version} /></span>
        </div>
        <BotonFijar x={entrada} fijada={fijada} onFijar={onFijar} conTexto />
      </header>

      {bases.length > 1 && (
        <section>
          <h3 className="k">{sobre ? `Sobre: ${sobre.nombre}` : tituloBases(bases)}</h3>
          <ElegirBase bases={bases} valor={baseId} onElegir={(b) => setBaseId(b.id)} />
        </section>
      )}

      {conjuros.length > 0 && (
        <section>
          <h3 className="k">{dentro ? `Conjuro: ${dentro.nombre}` : 'Elige el conjuro que lleva'}</h3>
          <ElegirConjuro conjuros={conjuros} valor={conjuroId} onElegir={(c) => setConjuroId(c.id)} />
        </section>
      )}

      {x.categoria === 'conjuro' && <BloqueConjuro x={x} />}
      {x.categoria === 'conjuro' && (x.tiradas?.length || x.salvacion || x.conjuro.porNivel || x.clases.length > 0) && (
        <dl className="comp-datos">
          {x.tiradas?.map((t, i) => <div key={i}><dt>{t.tipo === 'curacion' ? 'Curación' : t.tipo === 'ataque' ? 'Ataque' : 'Daño'}</dt><dd>{t.tipo === 'ataque' ? 'De conjuro' : `${t.formula}${t.modConjuros ? ' + mod.' : ''} ${t.etiqueta ?? ''}`}</dd></div>)}
          {x.salvacion && <div><dt>Salvación</dt><dd>{ABREV_CAR[x.salvacion.car]}{x.salvacion.exito ? ` · ${x.salvacion.exito}` : ''}</dd></div>}
          {x.conjuro.porNivel && <div><dt>Por nivel extra</dt><dd>+{x.conjuro.porNivel}</dd></div>}
          {x.clases.length > 0 && <div className="ancho"><dt>Clases</dt><dd>{x.clases.join(', ')}</dd></div>}
        </dl>
      )}
      {x.categoria === 'dote' && (x.prerrequisito || mejoraDeDote(x)) && (
        <dl className="comp-datos">
          {x.prerrequisito && <div className="ancho"><dt>Prerrequisito</dt><dd>{x.prerrequisito}</dd></div>}
          {mejoraDeDote(x) && <div><dt>Mejora</dt><dd>{mejoraDeDote(x)}</dd></div>}
        </dl>
      )}
      {esObjeto(x) && <DatosObjeto x={x} />}
      {esObjeto(x) && !!x.objeto.habilidades?.length && <Poderes x={x} />}
      {x.categoria === 'opcion' && (
        <dl className="comp-datos">
          <div><dt>Tipo</dt><dd>{x.tipoOpcion}</dd></div>
          {x.clases.length > 0 && <div><dt>{x.clases.length > 1 ? 'Clases' : 'Clase'}</dt><dd>{x.clases.join(', ')}</dd></div>}
          {x.prerrequisito && <div className="ancho"><dt>Prerrequisito</dt><dd>{x.prerrequisito}</dd></div>}
        </dl>
      )}
      {x.categoria === 'trasfondo' && (
        <dl className="comp-datos">
          {(x.habilidades.length > 0 || x.eligeHabilidades) && <div className="ancho"><dt>Habilidades</dt><dd>{[...x.habilidades.map((h) => NOMBRE_HAB[h]), ...(x.eligeHabilidades ? [`${x.eligeHabilidades} a elegir`] : [])].join(', ')}</dd></div>}
          {x.herramientas && <div className="ancho"><dt>Herramientas</dt><dd>{x.herramientas.join(', ')}</dd></div>}
          {x.idiomas && <div className="ancho"><dt>Idiomas</dt><dd>{x.idiomas.join(', ')}</dd></div>}
          {x.eleccion && <div><dt>Mejora</dt><dd>{x.eleccion.opciones.map((c) => ABREV_CAR[c]).join(' · ')}</dd></div>}
          {x.dote && <div><dt>Dote de origen</dt><dd>{x.dote.nombre}</dd></div>}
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
        {x.descripcion ? <TextoRasgo texto={x.descripcion} edicion={x.version as Edicion} /> : <p className="vacio">{esObjeto(x) ? 'El manual no añade nada más: todo está en sus datos.' : 'Sin descripción.'}</p>}
        <a href={x.wiki} target="_blank" rel="noreferrer noopener">{x.fuente ? 'Ver en 5etools' : 'Ver en bg3.wiki'}</a>
      </section>

      {sinPermiso || consulta ? (
        <footer className="comp-anadir"><p className="ayuda">{sinPermiso || 'Solo de consulta: no se pone en la ficha.'}</p></footer>
      ) : (
        <footer className="comp-anadir">
          {eleccion && (
            <div className="comp-reparto" role="group" aria-label="Reparto de la dote">
              <span className="k">Reparte {eleccion.puntos} {eleccion.puntos === 1 ? 'punto' : 'puntos'} ({puntos}/{eleccion.puntos})</span>
              <div>
                {eleccion.opciones.map((c) => {
                  const v = reparto[c] ?? 0;
                  return (
                    <span key={c} className="comp-car">
                      <button type="button" className="ibtn" aria-label={`Quitar un punto de ${ABREV_CAR[c]}`} disabled={!v} onClick={() => setReparto({ ...reparto, [c]: v - 1 })}><Icono d={UI.menos} /></button>
                      <b>{ABREV_CAR[c]} {v ? `+${v}` : ''}</b>
                      <button type="button" className="ibtn" aria-label={`Sumar un punto a ${ABREV_CAR[c]}`} disabled={puntos >= eleccion.puntos || (!!eleccion.maxCada && v >= eleccion.maxCada)} onClick={() => setReparto({ ...reparto, [c]: v + 1 })}><Icono d={UI.mas} /></button>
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
                {HABILIDADES.filter(([k]) => habilidadesAElegir(x).includes(k)).map(([k, nombre]) => {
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
          {pideRes && <div className="comp-reparto" role="group" aria-label="Resistencias a elegir"><ElegirResistencias r={pideRes} valor={resistencias} onCambio={setResistencias} /></div>}
          {pideOp && <div className="comp-reparto" role="group" aria-label={pideOp.titulo}><ElegirOpcionDote o={pideOp} valor={opcion} onCambio={setOpcion} /></div>}
          {conSuyos && <ConjurosDeEntrada x={conSuyos} cat={{ conjuros: hechizos }} valor={suyos} onCambio={setSuyos} nivelPj={nivelPj} />}
          {x.categoria === 'raza' && <p className="ayuda">Sustituye a la raza del compendio que tuviera y cambia su velocidad y tamaño.</p>}
          {x.categoria === 'trasfondo' && <p className="ayuda">Pasa a ser su trasfondo y sustituye al del compendio que tuviera.{x.dote ? ` La dote ${x.dote.nombre} se añade aparte, desde Dotes.` : ''}{x.eleccion ? ' Reparte 3 puntos: +2 y +1, o +1 a cada una.' : ''}</p>}
          {x.categoria === 'condicion' && <p className="ayuda">Se pone en sus condiciones, como desde la ficha.</p>}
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
            {faltaBase ? tituloBases(bases) : faltaConjuro ? 'Elige el conjuro' : ya ? <><Icono d={UI.check} size={18} />{esJugador ? 'Ya lo tienes' : 'Ya lo tiene'}</>
              : esJugador ? `Añadir a mi ${destino}`
                : `Añadir ${destino === 'ficha' ? 'a la ficha' : 'al inventario'} de ${p ? primerNombre(p.nombre) : '…'}`}
          </button>
        </footer>
      )}
    </div>
  );
}

/** Los conjuros y poderes que da un objeto mágico a quien lo lleva, con lo que gasta cada uno. */
function Poderes({ x }: { x: EntradaObjeto }) {
  return (
    <section>
      <h3 className="k">Poderes que da a quien lo lleva</h3>
      <ul className="comp-poderes">
        {x.objeto.habilidades!.map((h) => (
          <li key={h.id}>
            <span className="comp-ic">{h.iconoUrl ? <img src={h.iconoUrl} alt="" loading="lazy" /> : <IconoObjeto icono="scroll" />}</span>
            <b>{h.nombre}</b>
            <small>{h.consume ? 'Se gasta al usarlo' : h.cargas ? `${h.cargas} ${h.cargas === 1 ? 'carga' : 'cargas'}` : h.usosMax ? `${h.usosMax} ${h.usosMax === 1 ? 'uso' : 'usos'}${h.recarga && h.recarga !== 'Nunca' ? ` · ${h.recarga.toLowerCase()}` : ''}` : h.coste ?? 'A voluntad'}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Los datos de un arma, una armadura o una pieza de equipo, con las reglas de sus propiedades y su maestría. */
function DatosObjeto({ x }: { x: EntradaObjeto }) {
  const o = x.objeto;
  return (
    <>
      <dl className="comp-datos">
        {o.dado && <div><dt>Daño</dt><dd>{o.dado} <TipoDanoBg3 tipo={o.tipoDano} /></dd></div>}
        {o.dadoVersatil && <div><dt>A dos manos</dt><dd>{o.dadoVersatil}</dd></div>}
        {o.rango && <div><dt>Alcance</dt><dd>{o.rango}</dd></div>}
        {o.tipoArma && <div><dt>Arma</dt><dd>{cap(o.tipoArma)}</dd></div>}
        {o.armadura && <div><dt>CA base</dt><dd>{o.armadura.caBase}{o.armadura.tipo === 'ligera' ? ' + DES' : o.armadura.tipo === 'media' ? ' + DES (máx. 2)' : ''}</dd></div>}
        {o.bonoCa != null && <div><dt>CA</dt><dd>+{o.bonoCa}</dd></div>}
        {o.armadura?.fueMin && <div><dt>Fuerza mínima</dt><dd>{o.armadura.fueMin}</dd></div>}
        {o.armadura?.sigiloDesventaja && <div><dt>Sigilo</dt><dd>Desventaja</dd></div>}
        {x.categoria === 'magico' && <div><dt>Rareza</dt><dd><Rareza r={o.rareza} /></dd></div>}
        {x.categoria === 'magico' && <div><dt>Sintonización</dt><dd>{o.requiereSintonizacion ? 'Necesita' : 'No hace falta'}</dd></div>}
        {!!o.bonoMagico && <div><dt>{o.armadura || x.grupo === 'Escudo mágico' ? 'CA mágica' : 'Ataque y daño'}</dt><dd>{conSigno(o.bonoMagico)}</dd></div>}
        {!!o.bonoAtaque && <div><dt>Ataque</dt><dd>{conSigno(o.bonoAtaque)}</dd></div>}
        {!!o.bonoDano && <div><dt>Daño mágico</dt><dd>{conSigno(o.bonoDano)}</dd></div>}
        {o.danosExtra?.map((d, i) => <div key={i}><dt>Daño extra</dt><dd>{d.dado} {d.tipo && <TipoDanoBg3 tipo={d.tipo} />} {d.condicion && <small>{d.condicion}</small>}</dd></div>)}
        {!!o.critico && o.critico < 20 && <div><dt>Crítico</dt><dd>{o.critico}–20</dd></div>}
        {!!o.cargasMax && <div><dt>Cargas</dt><dd>{o.cargasMax} {o.recarga && <small>{o.recarga === 'Nunca' ? 'no se recuperan' : o.recarga}</small>}</dd></div>}
        {o.maldito && <div><dt>Maldito</dt><dd>Sí</dd></div>}
        {x.clase === 'pocion' && <div><dt>Rareza</dt><dd className={`comp-rareza ${CLASE_RAREZA[o.rareza]}`}>{cap(o.rareza)}</dd></div>}
        {o.tiradaUso && <div><dt>Al beberla</dt><dd>{o.tiradaUso.formula} {o.tiradaUso.efecto === 'curacion' ? 'PV' : ''}</dd></div>}
        <div><dt>Peso</dt><dd>{fmtKg(o.pesoKg)}</dd></div>
        <div title={x.categoria === 'magico' ? 'Orientativo, según su rareza' : undefined}><dt>Valor</dt><dd>{x.categoria === 'magico' && !o.valorPo ? 'Sin precio' : <ValorPo po={o.valorPo} />}</dd></div>
      </dl>
      {(o.propiedades?.length || o.otrasPropiedades?.length) ? (
        <section>
          <h3 className="k">Propiedades</h3>
          <ul className="comp-reglas">
            {o.propiedades?.map((p) => <li key={p}><b>{PROPIEDADES[p].nombre}</b>{PROPIEDADES[p].regla}</li>)}
            {o.otrasPropiedades?.map((p) => <li key={p}><b>{p}</b></li>)}
          </ul>
        </section>
      ) : null}
      {x.contenido && (
        <section>
          <h3 className="k">Lleva dentro · se añade como bolsa</h3>
          <ul className="comp-contenido">
            {x.contenido.map((c, i) => (
              <li key={i}><span className="comp-ic"><IconoObjeto icono={c.objeto.icono} /></span><b>{c.objeto.nombre}</b>{c.cantidad > 1 && <small>× {c.cantidad}</small>}</li>
            ))}
          </ul>
        </section>
      )}
      {x.maestria && (
        <section className="comp-maestria">
          <h3 className="k">Maestría · {x.maestria.nombre}</h3>
          <p>{x.maestria.descripcion}</p>
        </section>
      )}
    </>
  );
}
