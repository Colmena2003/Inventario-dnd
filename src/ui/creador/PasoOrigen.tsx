// Etapa «Origen»: quién es (nombre, aspecto, color) y de dónde viene, con dos subpestañas, Raza (Especie en 2024) y
// Trasfondo. Cada una es una galería de cartas con, al lado, todo lo que da lo elegido: competencias, velocidad,
// sentidos, rasgos, y en 2024 la mejora de características y la dote de origen del trasfondo.

import { useMemo, useState, type CSSProperties } from 'react';
import { ABREV_CAR, NOMBRE_HAB } from '../../domain/catalogo';
import { pideEleccionNota, tamanosAElegir, type Eleccion, type EntradaRaza } from '../../domain/compendio';
import { doteDeTrasfondo, dotesDeRaza, dotesDeTrasfondo, elegidoDe, habilidadesDeOrigen, herramientasDeOtros, listaDelTrasfondo, nivelTotalBorrador, origenDe, razaEfectiva, repetidasDeOrigen, sustitutasDe, vistaPrevia } from '../../domain/creador';
import { alternarDeOrigen, conEleccionDeOrigen, eleccionDeOrigen, razaConVariante, soloConRaza } from '../../domain/elegirRaza';
import { hoja } from '../../domain/hoja';
import { idiomasDe } from '../../domain/idiomas';
import { herramientasDeTrasfondo } from '../../domain/herramientasOrigen';
import { ElegirHerramientas } from './EleccionDote';
import { useCofre } from '../../store/cofre';
import { CartasDeRaza } from '../ElegirDeRaza';
import { ElegirIdiomas } from '../ElegirIdiomas';
import { tipoDano } from '../../domain/actor';
import { DANO, Glifo } from '../glifos';
import { motivoReparto, type FuenteOrigen, type OrigenCar } from '../../domain/origenCaracteristicas';
import { ConjurosDeEntrada } from './ConjurosOtorgados';
import { TablaConjurosRaza } from './TablaConjurosRaza';
import { EleccionDeEntrada, ElegirHabilidades, FichaEntrada, pideOpcion, pideResistencia, ElegirDoteDeRaza, Galeria, Rasgo, partirRasgos, type Carta, type PropsPaso } from './piezasCreador';
import { Imagen } from '../Imagen';
import type { Habilidad } from '../../domain/tipos';

/** La raza de la que es variante: las subrazas de 2014 van bajo su raza y los linajes de 2024 bajo su especie. */
const grupoDe = (r: EntradaRaza) => r.padre ?? r.nombre.replace(/ \(.*\)$/, '');

/** La raza en la galería: una carta por raza; si tiene variantes (subrazas, linajes, colores), una sola carta para todas. */
const cartaRaza = (r: EntradaRaza): Carta => ({ id: r.id, nombre: r.nombre, icono: r.iconoUrl, sub: `${r.velocidad} pies · ${r.tamano}`, etiqueta: r.fuente });
const ID_GRUPO = 'grupo:';

/** Los libros, para ordenar la galería: el Manual del Jugador primero y el resto detrás, con su nombre y su sigla. */
const LIBROS: Record<string, string> = {
  PHB: 'Manual del Jugador', XPHB: 'Manual del Jugador', MPMM: 'Monstruos del Multiverso', FTD: 'Tesoro de los dragones de Fizban',
  ERLW: 'Eberron', EFA: 'Eberron: Forja del Artífice', SCAG: 'Costa de la Espada', MTF: 'Tomo de enemigos de Mordenkainen',
  AAG: 'Spelljammer', EGW: 'Wildemount', VRGR: 'Ravenloft', RHW: 'Ravenloft', TCE: 'Caldero de Tasha', GGR: 'Rávnica',
  DMG: 'Guía del Dungeon Master', DSotDQ: 'Dragonlance', MOT: 'Theros', SCC: 'Strixhaven', AI: 'Acquisitions Incorporated', LFL: 'Lorwyn',
  ToA: 'Tomb of Annihilation', BGDIA: "Baldur's Gate: Descent Into Avernus", ABH: "Astarion's Book of Hungers", FRHoF: 'Heroes of Faerûn', AU: 'Arcana Unleashed',
  WBtW: 'The Wild Beyond the Witchlight', GoS: 'Ghosts of Saltmarsh', SatO: 'Sigil and the Outlands', BGG: 'Glory of the Giants', BMT: 'The Book of Many Things',
};
const BASICOS = new Set(['PHB', 'XPHB']);
const libroDe = (fuente = '') => (LIBROS[fuente] ? `${LIBROS[fuente]} · ${fuente}` : fuente);
/** Orden de los libros: el básico primero; los demás por su nombre. */
const ordenLibro = (a = '', c = '') => Number(BASICOS.has(c)) - Number(BASICOS.has(a)) || libroDe(a).localeCompare(libroDe(c), 'es');
/** El libro de un grupo de variantes: el básico si alguna sale en él (el dracónido del Manual con los de Fizban), si no el primero. */
const libroGrupo = (l: EntradaRaza[]) => [...new Set(l.map((r) => r.fuente ?? ''))].sort(ordenLibro)[0];

/** El color de cada dragón, para la escama de su variante. */
const COLOR_DRAGON: Record<string, string> = {
  Black: '#2b2b2b', Blue: '#3c64b4', Brass: '#c9a34a', Bronze: '#a8743a', Copper: '#b8673c', Gold: '#e2b53b', Green: '#3f8a4a', Red: '#b8322a',
  Silver: '#b8bec6', White: '#e8edf0', Amethyst: '#8a5cc4', Crystal: '#cfe6f0', Emerald: '#2f9a6a', Sapphire: '#2f5fc4', Topaz: '#d89a2a',
};

/** «Dragonborn (Chromatic (Black))» → «Chromatic (Black)»: lo que distingue a la variante. */
const nombreVariante = (r: EntradaRaza) => { const m = /^[^(]+\((.*)\)$/.exec(r.nombre); return m ? m[1] : r.nombre; };
/** «Chromatic (Black)» → familia «Chromatic» y nombre corto «Black»; sin familia, la variante va con las de su libro. */
const familiaDe = (r: EntradaRaza) => { const m = /^(.+?) \((.+)\)$/.exec(nombreVariante(r)); return m ? { familia: m[1], corto: m[2] } : { corto: nombreVariante(r) }; };

/**
 * El mini menú de variantes de una raza (los colores del dracónido, las subrazas del elfo…): una carta por variante con
 * su escama de color o su icono, su nombre corto y el tipo de daño de su resistencia con su color. Si hay familias
 * (cromáticos, gemas, metálicos) o variantes de varios libros, van en bloques con su título.
 */
function Variantes({ razas, elegida, onElegir }: { razas: EntradaRaza[]; elegida?: string; onElegir: (id: string) => void }) {
  const bloques = useMemo(() => {
    const m = new Map<string, { r: EntradaRaza; corto: string }[]>();
    const orden = [...razas].sort((a, c) => ordenLibro(a.fuente, c.fuente) || (familiaDe(a).familia ?? '').localeCompare(familiaDe(c).familia ?? '', 'en') || a.nombre.localeCompare(c.nombre, 'en'));
    for (const r of orden) { const f = familiaDe(r); const t = f.familia ?? libroDe(r.fuente); m.set(t, [...(m.get(t) ?? []), { r, corto: f.corto }]); }
    return [...m.entries()];
  }, [razas]);
  return (
    <div className="cw-variantes">
      <h5>Elige la variante</h5>
      <div className="cw-en-cartas-rejilla" role="listbox" aria-label="Variantes">
        {bloques.map(([titulo, l]) => (
          <div key={titulo} role="group" aria-label={bloques.length > 1 ? titulo : undefined} className="cw-variantes-bloque">
            {bloques.length > 1 && <h6 className="cw-variantes-titulo">{titulo}</h6>}
            {l.map(({ r, corto }) => {
              const on = r.id === elegida;
              const color = COLOR_DRAGON[/(\w+)\)*$/.exec(corto)?.[1] ?? ''];
              const resist = r.modificadores.filter((m) => m.objetivo === 'resistencia').map((m) => m.texto);
              return (
                <button key={r.id} type="button" role="option" aria-selected={on} className={`cw-en-carta ${on ? 'on' : ''}`} onClick={() => onElegir(r.id)} title={r.nombre}>
                  {color ? <span className="cw-en-escama" style={{ '--escama': color } as CSSProperties} aria-hidden />
                    : <Imagen src={r.iconoUrl} alt="" siFalla={<span className="cw-en-escama" aria-hidden>{corto.charAt(0)}</span>} />}
                  <b>{corto}</b>
                  {resist.length > 0 && (
                    <small className="cw-en-resist">
                      {resist.map((t) => { const d = DANO[tipoDano(t) ?? '']; return <span key={t} style={d ? { color: d.color } : undefined}>{d && <Glifo id={d.glifo} color={d.color} tam={14} />}{t}</span>; })}
                    </small>
                  )}
                  {on && <span className="cw-carta-sello" aria-hidden>✓</span>}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Los aumentos de característica de lo elegido: los fijos, lo que queda por repartir (se hace en Características) y de dónde vienen. */
function ResumenAumentos({ o, fuente, ir }: { o: OrigenCar; fuente: FuenteOrigen; ir: PropsPaso['ir'] }) {
  const rep = o.reparto?.fuente === fuente ? o.reparto : undefined;
  const fijos = o.fijos.filter((x) => x.fuente === fuente);
  const manual = fuente === 'raza' ? o.delManual : undefined;
  const aviso = fuente === 'raza' ? o.aviso : undefined;
  if (!fijos.length && !rep && !aviso) return null;
  const texto = (l: { car: keyof typeof ABREV_CAR; valor: number }[]) => l.map((x) => `+${x.valor} ${ABREV_CAR[x.car]}`).join(', ');
  const puestos = rep ? (Object.entries(rep.valor) as [keyof typeof ABREV_CAR, number][]).filter(([, n]) => n).map(([car, valor]) => ({ car, valor })) : [];
  const falta = rep && motivoReparto(rep);
  return (
    <div className="cw-aumentos">
      <h5>Aumentos de característica</h5>
      {fijos.length > 0 && <p>Se aplican solos: <b>{texto(fijos)}</b>.</p>}
      {!!manual?.length && <p className="nota">El manual da {texto(manual)}; con las reglas de Tasha los repartes tú.</p>}
      {rep && <p>{falta ? <>Por repartir: {rep.texto}.</> : <>Repartido: <b>{texto(puestos)}</b>.</>}{' '}<button type="button" className="enlace" onClick={() => ir('caracteristicas')}>{falta ? 'Repartir en Características' : 'Cambiar en Características'}</button></p>}
      {aviso && <p className="nota">{aviso}</p>}
    </div>
  );
}

/** Lo que la raza deja elegir en su texto: las mejoras del Simic Hybrid, el dragón del Draconblood, el rasgo de un linaje de semielfo. */
const TODAS_HAB = Object.keys(NOMBRE_HAB) as Habilidad[];

function DeTuRaza({ raza, nivel, especie, valor, onCambio }: { raza: EntradaRaza; nivel: number; especie: string; valor?: string[]; onCambio: (v: string[]) => void }) {
  const p = useMemo(() => soloConRaza(raza, nivel), [raza, nivel]);
  const x = eleccionDeOrigen(conEleccionDeOrigen(p, valor))?.x;
  return x ? <div className="cw-tu-eleccion"><h5>Rasgo de tu {especie}</h5><CartasDeRaza x={x} onElegir={(n) => onCambio(alternarDeOrigen(p, valor, n))} /></div> : null;
}

export function PasoOrigen({ b, cat, cambiar, falta, ir }: PropsPaso) {
  const { estado } = useCofre();
  const el = elegidoDe(b, cat);
  // [2014] Lo que dan la raza y el trasfondo a la vez se cambia por otra habilidad (creador.ts)
  const repetidas = repetidasDeOrigen(b, el);
  const sust = new Set(sustitutasDe(b, el));
  const sinSustitutas = habilidadesDeOrigen(b, el).filter((h) => !sust.has(h));
  const origen = origenDe(b, cat);
  // Los idiomas (C-6): los fijos y los que dan a elegir la raza, el trasfondo, la clase y las dotes
  const previa = useMemo(() => (el.raza ? vistaPrevia(estado, b, cat) : undefined), [estado, b, cat, el.raza]);
  const idiomas = useMemo(() => previa && idiomasDe(previa, cat.edicion), [previa, cat.edicion]);
  const especie = cat.edicion === '2024' ? 'Especie' : 'Raza';
  // Las razas con variantes salen como una sola carta; la variante se elige en su detalle
  const grupos = useMemo(() => {
    const m = new Map<string, EntradaRaza[]>();
    for (const r of [...cat.razas].sort((a, c) => a.nombre.localeCompare(c.nombre, 'en'))) m.set(grupoDe(r), [...(m.get(grupoDe(r)) ?? []), r]);
    return m;
  }, [cat]);
  // Por libro: el Manual del Jugador primero, después cada libro con su título; dentro, por nombre
  const razas = useMemo<Carta[]>(() => [...grupos.entries()]
    .map(([g, l]) => ({ g, l, libro: libroGrupo(l) }))
    .sort((a, c) => ordenLibro(a.libro, c.libro) || a.g.localeCompare(c.g, 'en'))
    .map(({ g, l, libro }) => ({
      ...(l.length === 1 ? cartaRaza(l[0]) : {
        id: `${ID_GRUPO}${g}`, nombre: g, icono: l[0].iconoUrl, sub: `${l.length} variantes · ${l[0].velocidad} pies`, etiqueta: [...new Set(l.map((r) => r.fuente))].length === 1 ? l[0].fuente : undefined,
      }),
      // El libro ya va en el título del bloque; la sigla solo si alguna variante viene de otro
      etiqueta: l.some((r) => r.fuente !== libro) ? 'varios libros' : undefined,
      grupo: libroDe(libro),
    })), [grupos]);
  // La carta que va marcada: la de la raza o la de su grupo
  const cartaElegida = el.raza && (grupos.get(grupoDe(el.raza))?.length ?? 0) > 1 ? `${ID_GRUPO}${grupoDe(el.raza)}` : b.razaId;
  const nivelPj = nivelTotalBorrador(b);
  const doteRazaElegida = el.doteRaza;
  const trasfondos = useMemo<Carta[]>(() => [...cat.trasfondos].sort((a, c) => ordenLibro(a.fuente, c.fuente) || a.nombre.localeCompare(c.nombre, 'en')).map((t) => ({
    id: t.id, nombre: t.nombre, icono: t.iconoUrl, sub: t.dote?.nombre ?? t.habilidades.map((h) => NOMBRE_HAB[h]).join(', '), grupo: libroDe(t.fuente),
  })), [cat]);
  const faltaRaza = falta.origen.find((t) => /^Elige una (raza|especie)/.test(t) || (el.raza && t.startsWith(`${el.raza.nombre}:`)));
  const faltaTras = falta.origen.find((t) => t === 'Elige un trasfondo' || (el.trasfondo && t.startsWith(`${el.trasfondo.nombre}:`)) || (el.dote && t.startsWith(`${el.dote.nombre}:`)));
  // Se abre por donde falte algo: con la raza ya decidida, en el trasfondo
  const [sub, setSub] = useState<'raza' | 'trasfondo'>(() => (b.razaId && !faltaRaza && faltaTras ? 'trasfondo' : 'raza'));
  const faltaNombre = falta.origen.find((t) => /nombre/i.test(t));

  return (
    <div className="cw-origen">
      <section className="cw-identidad" aria-label="Identidad">
        <label className="cw-campo grande">
          <span>Nombre</span>
          <input value={b.nombre} placeholder="Tamsin Brezo" maxLength={60} onChange={(e) => cambiar({ nombre: e.target.value })} />
          {faltaNombre && b.nombre.trim() !== '' && <small className="cw-aviso">{faltaNombre}</small>}
        </label>
        <label className="cw-campo ancho">
          <span>Aspecto y descripción física</span>
          <textarea rows={3} value={b.descripcion ?? ''} maxLength={1500} placeholder="Altura, complexión, pelo y ojos, cicatrices, cómo viste, cómo se mueve…" onChange={(e) => cambiar({ descripcion: e.target.value })} />
        </label>
        <label className="cw-campo color">
          <span>Color</span>
          <input type="color" value={b.color} onChange={(e) => cambiar({ color: e.target.value })} />
        </label>
      </section>

      <div className="cw-subtabs" role="tablist" aria-label="Origen">
        <button type="button" role="tab" aria-selected={sub === 'raza'} className={`${sub === 'raza' ? 'on' : ''} ${el.raza && !faltaRaza ? 'ok' : ''}`} onClick={() => setSub('raza')}>
          {especie}{el.raza && <small>{el.raza.nombre}</small>}{faltaRaza && <i className="cw-pendiente" title={faltaRaza}>!</i>}
        </button>
        <button type="button" role="tab" aria-selected={sub === 'trasfondo'} className={`${sub === 'trasfondo' ? 'on' : ''} ${el.trasfondo && !faltaTras ? 'ok' : ''}`} onClick={() => setSub('trasfondo')}>
          Trasfondo{el.trasfondo && <small>{el.trasfondo.nombre}</small>}{faltaTras && <i className="cw-pendiente" title={faltaTras}>!</i>}
        </button>
      </div>

      <label className="cw-tasha-interruptor" title="Reglas opcionales de Tasha: personalización del origen">
        <input type="checkbox" checked={!!b.tasha} onChange={(e) => cambiar({ tasha: e.target.checked, bonosTasha: undefined, raza: b.raza && { ...b.raza, reparto: undefined }, trasfondo: b.trasfondo && { ...b.trasfondo, reparto: undefined } })} />
        <span>Reglas de Tasha: {cat.edicion === '2024' ? 'los aumentos del trasfondo pueden ir a cualquier característica' : 'reparto libre de los aumentos de la raza'}</span>
      </label>

      {sub === 'raza' ? (
        <Galeria
          key="raza" cartas={razas} elegido={cartaElegida}
          onElegir={(id) => { if (!id.startsWith(ID_GRUPO) && id !== b.razaId) cambiar({ razaId: id, raza: undefined, doteRaza: undefined }); }}
          detalle={(id) => {
            const variantes = id?.startsWith(ID_GRUPO) ? grupos.get(id.slice(ID_GRUPO.length)) ?? [] : [];
            // En una raza con variantes se ve la elegida (si es de este grupo) o la primera
            const r = variantes.length ? variantes.find((x) => x.id === b.razaId) ?? variantes[0] : cat.razas.find((x) => x.id === id);
            if (!r) return null;
            const suya = r.id === b.razaId;
            // Con el rasgo elegido de su linaje, si elige uno: sin Skill Versatility no hay dos habilidades que elegir
            const elegida = suya ? razaConVariante(r, b.raza?.deRaza) : r;
            const efectiva = razaEfectiva(b, elegida) ?? elegida;
            const menu = variantes.length > 0 && (
              <Variantes razas={variantes} elegida={b.razaId} onElegir={(v) => v !== b.razaId && cambiar({ razaId: v, raza: undefined, doteRaza: undefined })} />
            );
            return (
              <>
                {menu}
                {variantes.length > 0 && !suya && <p className="cw-falta-eleccion">Pulsa una variante para elegirla; abajo ves la primera.</p>}
                <FichaEntrada x={r} tabla={<TablaConjurosRaza x={r} conjuros={cat.conjuros} titulo={`Conjuros de tu ${especie.toLowerCase()}`} valor={suya ? b.raza : undefined} />} hijos={suya ? (
                  <>
                    <ResumenAumentos o={origen} fuente="raza" ir={ir} />
                    <DeTuRaza raza={r} nivel={nivelPj} especie={especie.toLowerCase()} valor={b.raza?.deRaza} onCambio={(deRaza) => cambiar({ raza: { ...b.raza, deRaza } })} />
                    {(efectiva.eligeHabilidades || pideResistencia(efectiva) || tamanosAElegir(efectiva).length > 0 || pideEleccionNota(efectiva)) && (
                      <div className="cw-tu-eleccion"><h5>Tu elección</h5><EleccionDeEntrada x={efectiva} sinReparto valor={b.raza} onCambio={(raza) => cambiar({ raza })} /></div>
                    )}
                    {elegida.conjuros && <ConjurosDeEntrada soloElegir x={elegida} antes={previa} cat={cat} nivelPj={nivelPj} valor={b.raza} onCambio={(raza) => cambiar({ raza })} />}
                    {r.dote && (
                      <div className="cw-tu-eleccion">
                        <h5>{r.dote.tipo === 'Origen' ? 'Dote de origen' : 'Dote'} de tu {especie.toLowerCase()}</h5>
                        <ElegirDoteDeRaza
                          dotes={dotesDeRaza(cat, r)} valor={b.doteRaza?.doteId} antes={previa} nivel={nivelPj} lanza={!!previa && !!hoja(estado, previa).conjuros}
                          onCambio={(d) => cambiar({ doteRaza: d ? { doteId: d } : undefined })}
                          pide={doteRazaElegida && (
                            <>
                              <EleccionDeEntrada x={doteRazaElegida} opciones={cat.opciones} antes={previa} valor={b.doteRaza} onCambio={(v) => cambiar({ doteRaza: { ...v, doteId: doteRazaElegida.id } })} />
                              <ConjurosDeEntrada x={doteRazaElegida} antes={previa} cat={cat} nivelPj={nivelPj} valor={b.doteRaza} onCambio={(v) => cambiar({ doteRaza: { ...v, doteId: doteRazaElegida.id } })} />
                            </>
                          )}
                        />
                      </div>
                    )}
                  </>
                ) : null} />
              </>
            );
          }}
        />
      ) : (
        <Galeria
          key="trasfondo" cartas={trasfondos} elegido={b.trasfondoId} onElegir={(id) => id !== b.trasfondoId && cambiar({ trasfondoId: id, trasfondo: undefined, doteOrigen: undefined })}
          detalle={(id) => {
            const t = cat.trasfondos.find((x) => x.id === id);
            if (!t) return null;
            const elegido = t.id === b.trasfondoId;
            const dotes = dotesDeTrasfondo(cat, t), doteDe = doteDeTrasfondo(cat, t, elegido ? b.doteOrigen?.doteId : undefined);
            const cambiarDote = (doteOrigen: Eleccion) => cambiar({ doteOrigen: { ...doteOrigen, ...(b.doteOrigen?.doteId ? { doteId: b.doteOrigen.doteId } : {}) } });
            const herrTrasfondo = herramientasDeTrasfondo(t);
            return (
              <FichaEntrada x={t} hijos={(
                <>
                  {elegido && <ResumenAumentos o={origen} fuente="trasfondo" ir={ir} />}
                  {elegido && t.eligeHabilidades && <div className="cw-tu-eleccion"><h5>Tu elección</h5><EleccionDeEntrada x={t} sinReparto valor={b.trasfondo} onCambio={(trasfondo) => cambiar({ trasfondo })} /></div>}
                  {elegido && repetidas.length > 0 && (
                    <div className="cw-tu-eleccion">
                      <h5>Competencia repetida</h5>
                      <p className="cr-nota">{repetidas.map((h) => NOMBRE_HAB[h]).join(', ')} ya {repetidas.length === 1 ? 'te la da' : 'te las da'} la raza. Elige otra habilidad en su lugar.</p>
                      <ElegirHabilidades cuantas={repetidas.length} de={TODAS_HAB} valor={b.sustitutas} yaTiene={sinSustitutas} onCambio={(sustitutas) => cambiar({ sustitutas })} />
                    </div>
                  )}
                  {elegido && herrTrasfondo && (
                    <div className="cw-tu-eleccion">
                      <h5>Herramientas</h5>
                      <ElegirHerramientas x={herrTrasfondo} valor={b.herramientas?.[t.id]} tiene={herramientasDeOtros(b, cat, t.id)} onCambio={(v) => cambiar({ herramientas: { ...b.herramientas, [t.id]: v } })} />
                    </div>
                  )}
                  {elegido && idiomas && (
                    <div className="cw-tu-eleccion">
                      <h5>Idiomas</h5>
                      <ElegirIdiomas idiomas={idiomas} edicion={cat.edicion} valor={b.idiomas ?? []} onCambio={(v) => cambiar({ idiomas: v })} />
                      {idiomas.faltan > 0 && <p className="cw-falta-eleccion">Si no los eliges ahora, la ficha te lo recordará.</p>}
                    </div>
                  )}
                  {dotes.length > 0 && (
                    <div className="cw-tu-eleccion">
                      <h5>Dote de origen a elegir</h5>
                      {elegido
                        ? <ElegirDoteDeRaza dotes={dotes} valor={doteDe?.id} antes={previa} nivel={nivelPj} lanza={!!previa && !!hoja(estado, previa).conjuros} onCambio={(doteId) => cambiar({ doteOrigen: doteId ? { doteId } : undefined })} />
                        : <p className="cr-nota">{dotes.map((d) => d.nombre).join(', ')}.</p>}
                    </div>
                  )}
                  {doteDe && (
                    <div className="cw-tu-eleccion">
                      <h5>Dote de origen: {doteDe.nombre}</h5>
                      {partirRasgos(doteDe.descripcion).map((r, i) => <Rasgo key={i} titulo={r.titulo} texto={r.texto} />)}
                      {elegido && (doteDe.eleccion || doteDe.eligeHabilidades || pideResistencia(doteDe) || pideOpcion(doteDe) || pideEleccionNota(doteDe)) && <EleccionDeEntrada x={doteDe} opciones={cat.opciones} valor={b.doteOrigen} onCambio={cambiarDote} />}
                      {elegido && doteDe.conjuros && (
                        <ConjurosDeEntrada x={doteDe} antes={previa} cat={cat} nivelPj={nivelPj} valor={b.doteOrigen} onCambio={cambiarDote} listaFija={listaDelTrasfondo({ trasfondo: t, dote: doteDe })} />
                      )}
                    </div>
                  )}
                </>
              )} />
            );
          }}
        />
      )}
    </div>
  );
}
