// Alta y edición de personajes: identidad, clases, características, competencias y defensas. Los rasgos y
// habilidades se escriben en la ficha (Habilidades.tsx).
// La columna de la derecha enseña la hoja resultante (CA, PV, salvaciones…) con su equipo actual.

import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import type { EntradaClase } from '../domain/compendio';
import { edicionPj } from '../domain/ediciones';
import { claseDelCompendio, conSubclase, rasgosQueFaltan } from '../domain/subclases';
import { ARMAS, CARACTERISTICAS, datosClase, HABILIDADES, NOMBRE_CAR, TIPOS_DANO } from '../domain/catalogo';
import { idiomasDe } from '../domain/idiomas';
import { ElegirIdiomas } from './ElegirIdiomas';
import { clave, competenciasEquipo, GRUPOS_ARMAS, NOMBRE_ARMADURA_COMP, nombreArmaComp, nombreHerramienta, type CompArmadura } from '../domain/competenciasEquipo';
import { HERRAMIENTAS_CONOCIDAS } from '../domain/herramientasManual';
import { espaciosMax, pacto } from '../domain/conjuros';
import { hoja } from '../domain/hoja';
import { cambiarConstitucion, personajeVacio, pvActualAlGuardar, pvFijos } from '../domain/personajes';
import { capital, conSigno, modificador, nivelTotal, nuevoId } from '../domain/reglas';
import type { Caracteristica, Habilidad, Personaje, Tamano } from '../domain/tipos';
import { usa } from '../domain/herramientas';
import { useCofre } from '../store/cofre';
import { RetratoPj } from './creador/RetratoPj';
import { useEscape } from './Dialogos';
import { Campo, Numero, Seccion } from './camposEditor';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';
import { CampoLista } from './CampoLista';
import { preguntar, useCerrarSinPerder } from './preguntar';
import { useCompendio } from './useCompendio';

// El creador, la subida de nivel y el panel de rasgos pesan mucho (el compendio de clases): se cargan al abrirlos
// (A5.2, peso de la web), no al entrar en la app
const PanelRasgos = lazy(() => import('./creador/PanelRasgos').then((m) => ({ default: m.PanelRasgos })));

const CLASES = ['Artífice', 'Bárbaro', 'Bardo', 'Brujo', 'Clérigo', 'Druida', 'Explorador', 'Guerrero', 'Hechicero', 'Mago', 'Monje', 'Paladín', 'Pícaro'];
const TAMANOS: Tamano[] = ['diminuto', 'pequeño', 'mediano', 'grande', 'enorme', 'gargantuesco'];
const alternar = <T,>(lista: T[] | undefined, x: T) => (lista?.includes(x) ? lista.filter((y) => y !== x) : [...(lista ?? []), x]);

/**
 * Guardar la ficha en otro sitio (un PNJ del Máster) en vez de en la party: sin «Quitar personaje» y con sus textos.
 * `guardar` devuelve el motivo si no se puede, como guardarPersonaje.
 */
export interface DestinoEditorPj {
  titulo: string;
  accion: string;
  guardar: (p: Personaje) => Promise<string | null>;
}

/** El editor a mano de una ficha. Con `destino`, para fuera de la party (ui/Pnj.tsx); si no, lo abre EditorPersonajeProvider. */
/** `semilla`: lo que ya se sabe de uno nuevo (el nombre y el retrato de un PNJ al que se le da ficha). */
/** `onAPasos`: volver al creador paso a paso (solo con uno nuevo de la party y si la campaña usa el creador). */
export function Editor({ inicial, semilla, propio, destino, onCerrar, onAPasos, onAviso }: { inicial?: Personaje; semilla?: Partial<Personaje>; propio?: boolean; destino?: DestinoEditorPj; onCerrar: (creado?: unknown) => void; onAPasos?: () => void; onAviso: (t: string, e?: boolean) => void }) {
  const { estado, guardarPersonaje, eliminarPersonaje, publicarImagen } = useCofre();
  const editando = !!inicial;
  const [p, setP] = useState<Personaje>(() => (inicial ? structuredClone(inicial) : { ...personajeVacio(estado), ...semilla }));
  // Cómo empezó, para saber si se ha rellenado algo antes de volver al creador o de empezar de cero
  const [deInicio, setDeInicio] = useState(p);
  const tocado = p !== deInicio;
  const [error, setError] = useState<string | null>(null);
  const [borrar, setBorrar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const cerrar = useCerrarSinPerder(p, onCerrar, deInicio);
  useEscape(cerrar);
  const cambiar = useCallback((c: Partial<Personaje>) => { setError(null); setP((x) => ({ ...x, ...c })); }, []);

  const guardar = async () => {
    if (guardando) return;
    setGuardando(true);
    try {
      if (destino) {
        const motivo = await destino.guardar(p);
        if (motivo) { setError(motivo); return; }
        onCerrar(true);
        return;
      }
      // Una imagen nueva se sube ahora, una sola vez: si se cancelaba antes, no quedaba nada en el almacenamiento
      const imagenUrl = p.imagenUrl ? await publicarImagen(p.imagenUrl) : undefined;
      // Solo se guardan los campos que se han tocado en el editor (comparados con la ficha al abrirlo): los PV que
      // quitó el DM o los rasgos gastados desde la ficha mientras tanto no se pisan con la copia del editor
      const tokenUrl = p.tokenUrl ? await publicarImagen(p.tokenUrl) : undefined;
      const vivo = inicial && estado.personajes.find((x) => x.id === inicial.id);
      const pvActual = inicial && vivo ? pvActualAlGuardar(inicial, p, vivo) : p.pvActual;
      const motivo = guardarPersonaje({ ...p, imagenUrl, tokenUrl, pvActual }, !editando, { propio, ...(inicial ? { original: inicial } : {}) });
      if (motivo) { setError(motivo); return; }
      onAviso(editando ? `${p.nombre.trim()}: ficha guardada` : `${p.nombre.trim()} se une a la party`);
      onCerrar(!editando);
    } catch (err) {
      setError(err && typeof err === 'object' && 'message' in err ? String(err.message) : 'No se pudo guardar la ficha');
    } finally { setGuardando(false); }
  };

  return (
    <>
      <div className="velo" onClick={cerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="pj-t" className="panel editor editor-pj cw-mano">
        <Esquinas />
        <header className="ed-cab">
          <h2 id="pj-t">{destino ? destino.titulo : editando ? 'Editar personaje' : 'Nuevo personaje'}</h2>
          <span className="ed-paso">{p.nombre || 'Sin nombre'} · nivel {nivelTotal(p)}{p.edicion ? ` · reglas ${p.edicion}${p.edicionConjuros && p.edicionConjuros !== p.edicion ? ` · conjuros ${p.edicionConjuros}` : ''}` : ''}</span>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={cerrar}><Icono d={UI.cruz} /></button>
        </header>

        <div className="cw-mano-cuerpo">
          <aside className="cw-mano-lateral" aria-label="Retrato y hoja">
            <RetratoPj imagenUrl={p.imagenUrl} nombre={p.nombre} color={p.color} onCambiar={(imagenUrl) => cambiar({ imagenUrl })} onQuitar={() => cambiar({ imagenUrl: undefined })} onError={(t) => onAviso(t, true)} />
            <RetratoPj tipo="token" imagenUrl={p.tokenUrl} nombre={p.nombre} color={p.color} onCambiar={(tokenUrl) => cambiar({ tokenUrl })} onQuitar={() => cambiar({ tokenUrl: undefined })} onError={(t) => onAviso(t, true)} />
            <Resumen p={p} />
          </aside>
          <form className="ed-form" onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
            <Identidad p={p} cambiar={cambiar} nuevo={!editando} />
            <Clases p={p} cambiar={cambiar} />
            <Espacios p={p} cambiar={cambiar} />
            <Caracteristicas p={p} cambiar={cambiar} original={inicial} />
            <Competencias p={p} cambiar={cambiar} />
            <Seccion titulo="Rasgos y habilidades" nota="Los de su raza, su clase y sus dotes: se leen, se añaden, se modifican y se quitan aquí mismo.">
              <div style={{ gridColumn: 'span 8' }}><Suspense fallback={null}><PanelRasgos p={p} cambiar={cambiar} /></Suspense></div>
            </Seccion>
            <Defensas p={p} cambiar={cambiar} />
            <button type="submit" hidden />
          </form>
        </div>

        <footer className="ed-pie">
          {editando && !destino && (borrar ? (
            <span className="ed-borrar">
              ¿Quitar a {p.nombre} de la party? Su equipo pasa al alijo y sus monedas a la bolsa común.
              <button type="button" className="btn peligro" onClick={() => { eliminarPersonaje(p.id); onAviso(`${p.nombre} deja la party`); onCerrar(); }}>Sí, quitar</button>
              <button type="button" className="btn sec" onClick={() => setBorrar(false)}>No</button>
            </span>
          ) : (
            <button type="button" className="btn peligro-sec" onClick={() => setBorrar(true)}>Quitar personaje</button>
          ))}
          {/* Como en el creador guiado: volver a él y empezar de cero, mientras se crea uno nuevo */}
          {!editando && onAPasos && (
            <button type="button" className="btn sec" onClick={async () => { if (!tocado || await preguntar({ titulo: '¿Volver al creador paso a paso?', texto: 'Lo que has rellenado a mano se pierde.', confirmar: 'Volver', cancelar: 'Seguir aquí' })) onAPasos(); }}>Crear paso a paso</button>
          )}
          {!editando && (
            <button type="button" className="btn sec" disabled={!tocado} onClick={async () => { if (await preguntar({ titulo: '¿Empezar de cero?', texto: 'Se borra todo lo que has rellenado.', confirmar: 'Empezar de cero', cancelar: 'Seguir aquí' })) { const n = { ...personajeVacio(estado), ...semilla }; setP(n); setDeInicio(n); setError(null); } }}>Empezar de cero</button>
          )}
          {error && <span className="ed-error" role="alert">{error}</span>}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={guardando} onClick={() => void guardar()}>{destino ? destino.accion : editando ? 'Guardar ficha' : 'Crear personaje'}</button>
        </footer>
      </section>
    </>
  );
}

type Sec = { p: Personaje; cambiar: (c: Partial<Personaje>) => void };

function Identidad({ p, cambiar, nuevo }: Sec & { nuevo: boolean }) {
  const { estado } = useCofre();
  const fijos = nuevo ? pvFijos(p) : null;
  return (
    <Seccion titulo="Identidad">
      <Campo label="Nombre" ancho={3}><input value={p.nombre} placeholder="Tamsin Brezo" onChange={(e) => cambiar({ nombre: e.target.value })} /></Campo>
      <Campo label="Raza" ancho={2}><input value={p.raza} onChange={(e) => cambiar({ raza: e.target.value })} /></Campo>
      <Campo label="Trasfondo" ancho={2}><input value={p.trasfondo ?? ''} onChange={(e) => cambiar({ trasfondo: e.target.value })} /></Campo>
      <Campo label="Color" ancho={1}><input type="color" value={p.color} onChange={(e) => cambiar({ color: e.target.value })} /></Campo>
      <Campo label="Tamaño" ayuda="Automático: Pequeño para medianos, gnomos…">
        <select value={p.tamano ?? ''} onChange={(e) => cambiar({ tamano: (e.target.value || undefined) as Tamano | undefined })}>
          <option value="">Automático</option>
          {TAMANOS.map((t) => <option key={t} value={t}>{capital(t)}</option>)}
        </select>
      </Campo>
      <Campo label="Espacio (pies)" ayuda="Solo si no es el de su tamaño (Agrandar, una forma grande): «10» son 2×2 casillas; «20 × 40», un rectángulo">
        <input value={p.espacio ?? ''} placeholder="Por su tamaño" onChange={(e) => cambiar({ espacio: e.target.value.trim() ? e.target.value : undefined })} />
      </Campo>
      <Campo label="Velocidad (pies)" ayuda={edicionPj(estado, p) === '2014' ? 'Vacío: 30 pies, o 25 para enanos, medianos y gnomos' : 'Vacío: 30 pies'}>
        <Numero valor={p.velocidad} min={0} paso={5} vacio="Auto" onCambio={(n) => cambiar({ velocidad: n })} />
      </Campo>
      <Campo label="PX"><Numero valor={p.px} min={0} onCambio={(n) => cambiar({ px: n })} /></Campo>
      <Campo label="PV actuales / máximos">
        <span className="par-num">
          <Numero nombre="PV actuales" valor={p.pvActual} min={0} onCambio={(n) => cambiar({ pvActual: n ?? 0 })} />
          <Numero nombre="PV máximos" valor={p.pvMax} min={1} onCambio={(n) => cambiar({ pvMax: n ?? 1 })} />
        </span>
        {fijos != null && fijos !== p.pvMax && <button type="button" className="enlace" title="El dado entero en el nivel 1 y su valor fijo en los demás, con la CON" onClick={() => cambiar({ pvMax: fijos, pvActual: fijos })}>Poner {fijos}, los de sus clases</button>}
      </Campo>
    </Seccion>
  );
}

/** Las clases del compendio, que se cargan aparte al abrir el editor. */
function useClasesCompendio(): EntradaClase[] {
  const { lista } = useCompendio();
  return useMemo(() => (lista ?? []).filter((x): x is EntradaClase => x.categoria === 'clase'), [lista]);
}

/** La subclase de una de las clases: las de la edición del personaje (si no la trae, la de la party), desde el nivel al que se elige. */
function SelectorSubclase({ p, i, cambiar, clases }: Sec & { i: number; clases: EntradaClase[] }) {
  const { estado } = useCofre();
  const c = p.clases[i];
  const deCompendio = claseDelCompendio(clases, c, edicionPj(estado, p));
  if (!deCompendio?.subclases?.length) return null;
  const nivel = deCompendio.nivelSubclase ?? 3;
  const elegida = deCompendio.subclases.find((s) => s.id === c.subclaseId);
  const faltan = elegida ? rasgosQueFaltan(p, elegida, c.nivel) : [];
  const poner = (id: string) => cambiar(conSubclase(p, i, deCompendio.subclases!.find((s) => s.id === id) ?? null, () => nuevoId('h')));
  if (c.nivel < nivel) return <span className="sub-pronto" title={deCompendio.tituloSubclase}>Subclase a nivel {nivel}</span>;
  return (
    <>
      <select className="sel-subclase" aria-label={`Subclase de ${c.clase}`} value={elegida?.id ?? ''} onChange={(e) => poner(e.target.value)}>
        <option value="">{c.subclase && !elegida ? c.subclase : '— Elige subclase —'}</option>
        {deCompendio.subclases.map((s) => <option key={s.id} value={s.id}>{s.nombre}{['PHB', 'XPHB'].includes(s.fuente) ? '' : ` (${s.fuente})`}</option>)}
      </select>
      {faltan.length > 0 && (
        <button type="button" className="chip on chip-i" onClick={() => poner(elegida!.id)} title={faltan.map((r) => `${r.nombre} (nivel ${r.nivel})`).join(', ')}>
          <Icono d={UI.mas} />{faltan.length === 1 ? 'Añadir 1 rasgo' : `Añadir ${faltan.length} rasgos`}
        </button>
      )}
    </>
  );
}

function Clases({ p, cambiar }: Sec) {
  const fijar = (i: number, c: Partial<Personaje['clases'][number]>) => cambiar({ clases: p.clases.map((x, j) => (j === i ? { ...x, ...c } : x)) });
  const clase = datosClase(p.clases[0]?.clase ?? '');
  const compendio = useClasesCompendio();
  return (
    <Seccion titulo="Clases" nota="La primera clase decide las salvaciones con competencia, la característica de conjuros y la defensa sin armadura, salvo que elijas otra cosa. La subclase añade sus rasgos hasta el nivel de la clase; al subir de nivel, pulsa «Añadir rasgos» para los nuevos.">
      {p.clases.map((c, i) => (
        <div key={i} className="fila-clase" style={{ gridColumn: 'span 8' }}>
          <CampoLista opciones={CLASES} aria-label="Clase" value={c.clase} onChange={(e) => fijar(i, { clase: e.target.value })} />
          <Numero nombre={`Nivel de ${c.clase || 'la clase'}`} valor={c.nivel} min={1} max={20} onCambio={(n) => fijar(i, { nivel: n ?? 1 })} />
          <SelectorSubclase p={p} i={i} cambiar={cambiar} clases={compendio} />
          {p.clases.length > 1 && <button type="button" className="ibtn" aria-label="Quitar clase" onClick={() => cambiar({ clases: p.clases.filter((_, j) => j !== i) })}><Icono d={UI.cruz} /></button>}
        </div>
      ))}
      <div style={{ gridColumn: 'span 8' }}>
        <button type="button" className="chip on anadir-fila chip-i" onClick={() => cambiar({ clases: [...p.clases, { clase: '', nivel: 1 }] })}><Icono d={UI.mas} />Añadir clase (multiclase)</button>
      </div>
      <Campo label="Conjuros con" ancho={2}>
        <select
          value={p.caracteristicaConjuros === undefined ? 'auto' : p.caracteristicaConjuros ?? 'no'}
          onChange={(e) => cambiar({ caracteristicaConjuros: e.target.value === 'auto' ? undefined : e.target.value === 'no' ? null : (e.target.value as Caracteristica) })}
        >
          <option value="auto">De la clase ({clase?.conjuros ? NOMBRE_CAR[clase.conjuros] : 'no lanza'})</option>
          <option value="no">No lanza conjuros</option>
          {CARACTERISTICAS.map(([k, , n]) => <option key={k} value={k}>{n}</option>)}
        </select>
      </Campo>
      <Campo label="Defensa sin armadura" ancho={2}>
        <select
          value={p.caSinArmadura === undefined ? 'auto' : p.caSinArmadura ?? 'no'}
          onChange={(e) => cambiar({ caSinArmadura: e.target.value === 'auto' ? undefined : e.target.value === 'no' ? null : (e.target.value as Caracteristica) })}
        >
          <option value="auto">De la clase ({clase?.sinArmadura ? `10 + DES + ${NOMBRE_CAR[clase.sinArmadura].slice(0, 3).toUpperCase()}` : 'no tiene'})</option>
          <option value="no">No tiene</option>
          <option value="con">10 + DES + CON</option>
          <option value="sab">10 + DES + SAB</option>
        </select>
      </Campo>
      <Campo label="CA extra" ancho={2} ayuda="Estilo Defensa, rasgos… (no objetos)">
        <Numero valor={p.caExtra} vacio="0" onCambio={(n) => cambiar({ caExtra: n || undefined })} />
      </Campo>
    </Seccion>
  );
}

/** Espacios de conjuro: salen solos de las clases y de las subclases que lanzan (Eldritch Knight, Arcane Trickster); se pueden poner a mano. */
function Espacios({ p, cambiar }: Sec) {
  const { estado } = useCofre();
  const aMano = !!p.espaciosMax?.some((n) => n > 0);
  const auto = espaciosMax({ ...p, espaciosMax: undefined }, edicionPj(estado, p));
  const pc = pacto(p);
  const lista = aMano ? p.espaciosMax! : auto;
  const resumen = auto.length ? auto.map((n, i) => `${n} de nivel ${i + 1}`).join(', ') : 'ninguno';
  return (
    <Seccion titulo="Espacios de conjuro" nota={`Según sus clases y subclases: ${resumen}${pc ? ` · magia del pacto: ${pc.espacios} de nivel ${pc.nivel}` : ''}. Ajústalos a mano solo si tu mesa usa otros.`}>
      <label className="check" style={{ gridColumn: 'span 8' }}>
        <input
          type="checkbox" checked={aMano}
          onChange={(e) => cambiar({ espaciosMax: e.target.checked ? (auto.length ? [...auto] : [2]) : undefined })}
        />
        Ajustar a mano
      </label>
      {aMano && (
        <div className="cars-pj espacios-pj" style={{ gridColumn: 'span 8' }}>
          {Array.from({ length: 9 }, (_, i) => (
            <label key={i} className="car-pj">
              <span className="k">Nivel {i + 1}</span>
              <Numero valor={lista[i] || undefined} min={0} max={9} vacio="0" onCambio={(n) => {
                const nuevo = Array.from({ length: 9 }, (_, j) => (j === i ? n ?? 0 : lista[j] ?? 0));
                while (nuevo.length && !nuevo[nuevo.length - 1]) nuevo.pop();
                cambiar({ espaciosMax: nuevo.length ? nuevo : [0] });
              }} />
            </label>
          ))}
        </div>
      )}
    </Seccion>
  );
}

function Caracteristicas({ p, cambiar, original }: Sec & { original?: Personaje }) {
  return (
    <Seccion titulo="Características" nota={`Puntuaciones base, sin objetos ni efectos: esos se suman solos en la hoja.${original ? ' Al cambiar la CON, los PV máximos se ajustan en todos sus niveles, salvo que los escribas tú.' : ''}`}>
      <div className="cars-pj" style={{ gridColumn: 'span 8' }}>
        {CARACTERISTICAS.map(([k, a, n]) => (
          <label key={k} className="car-pj" title={n}>
            <span className="k">{a}</span>
            <Numero valor={p[k]} min={1} max={30} onCambio={(v) => cambiar(k === 'con' ? cambiarConstitucion(original, p, v ?? 10) : { [k]: v ?? 10 })} />
            <span className="car-mod">{conSigno(modificador(p[k] ?? 10))}</span>
          </label>
        ))}
      </div>
    </Seccion>
  );
}

function Competencias({ p, cambiar }: Sec) {
  const comp = p.competencias ?? {};
  const fijar = (c: Partial<NonNullable<Personaje['competencias']>>) => cambiar({ competencias: { ...comp, ...c } });
  const deClase = datosClase(p.clases[0]?.clase ?? '')?.salvaciones ?? [];
  const nivel = (h: Habilidad) => (comp.pericia?.includes(h) ? 2 : comp.habilidades?.includes(h) ? 1 : 0);
  // Cada clic sube un paso: sin competencia → competencia → pericia → sin competencia
  const siguiente = (h: Habilidad) => {
    const n = nivel(h);
    fijar({
      habilidades: n === 0 ? [...(comp.habilidades ?? []), h] : n === 2 ? comp.habilidades?.filter((x) => x !== h) : comp.habilidades,
      pericia: n === 1 ? [...(comp.pericia ?? []), h] : comp.pericia?.filter((x) => x !== h),
    });
  };
  return (
    <Seccion titulo="Competencias" nota="Clic en una habilidad: competencia (●), pericia (●●) o nada. Las salvaciones de la clase ya cuentan aunque no las marques; las armaduras, armas y herramientas marcadas «fija» salen de su clase, raza y rasgos.">
      <div className="campo" style={{ gridColumn: 'span 8' }}>
        <span className="k">Salvaciones</span>
        <div className="chips">
          {CARACTERISTICAS.map(([k, , n]) => {
            const clase = deClase.includes(k);
            const on = clase || !!comp.salvaciones?.includes(k);
            return (
              <button key={k} type="button" role="checkbox" aria-checked={on} disabled={clase} className={`chip ${on ? 'on' : ''}`} title={clase ? 'De la clase' : undefined} onClick={() => fijar({ salvaciones: alternar(comp.salvaciones, k) })}>
                {n}{clase ? ' · clase' : ''}
              </button>
            );
          })}
        </div>
      </div>
      <div className="habs-pj" style={{ gridColumn: 'span 8' }}>
        {HABILIDADES.map(([k, n, c]) => {
          const v = nivel(k);
          return (
            <button key={k} type="button" className={`hab-pj n${v}`} aria-label={`${n}: ${['sin competencia', 'competencia', 'pericia'][v]}`} onClick={() => siguiente(k)}>
              <span className="hab-marca">{v === 2 ? '●●' : v === 1 ? '●' : '○'}</span>
              {n}<span className="hab-car">{c.toUpperCase()}</span>
            </button>
          );
        })}
      </div>
      <EquipoComp p={p} cambiar={cambiar} />
    </Seccion>
  );
}

/**
 * [5e] Armaduras, armas y herramientas (C-3.2): las que ya le dan su clase, su raza y sus rasgos salen marcadas y no se
 * tocan; aquí se añaden las demás (una dote a mano, lo que diga el Máster).
 */
function EquipoComp({ p, cambiar }: Sec) {
  const { estado } = useCofre();
  const comp = p.competencias ?? {};
  const fijar = (c: Partial<NonNullable<Personaje['competencias']>>) => cambiar({ competencias: { ...comp, ...c } });
  const fijas = competenciasEquipo({ ...p, competencias: { ...comp, armas: [], armaduras: [], herramientas: [] } }, edicionPj(estado, p));
  const FIJA = 'Se la dan su clase, su raza o sus rasgos';
  if (!fijas.armas) return <><Idiomas p={p} cambiar={cambiar} /><p className="ayuda" style={{ gridColumn: 'span 8' }}>Sin una clase conocida cuenta como competente con todas las armas y armaduras.</p></>;
  const chip = (k: string, nombre: string, fija: boolean, on: boolean, alternarla: () => void) => (
    <button key={k} type="button" role="checkbox" aria-checked={on} disabled={fija} className={`chip ${on ? 'on' : ''}`} title={fija ? FIJA : undefined} onClick={alternarla}>
      {nombre}{fija ? ' · fija' : ''}
    </button>
  );
  const quitable = (k: string, nombre: string, quitar: () => void) => (
    <button key={k} type="button" className="chip on" aria-label={`Quitar ${nombre}`} title="Quitar" onClick={quitar}>{nombre} ×</button>
  );
  const armasFijas = fijas.armas.filter((k) => !['sencillas', 'marciales'].includes(k));
  const armasMano = (comp.armas ?? []).filter((k) => !['sencillas', 'marciales'].includes(k) && !fijas.armas!.includes(k));
  const herrMano = (comp.herramientas ?? []).filter((h) => !fijas.herramientas.includes(nombreHerramienta(h)));
  return (
    <>
      <Idiomas p={p} cambiar={cambiar} />
      <div className="campo" style={{ gridColumn: 'span 8' }}>
        <span className="k">Armaduras</span>
        <div className="chips">
          {(Object.keys(NOMBRE_ARMADURA_COMP) as CompArmadura[]).map((k) => {
            const fija = !!fijas.armaduras?.includes(k);
            return chip(k, NOMBRE_ARMADURA_COMP[k], fija, fija || !!comp.armaduras?.includes(k), () => fijar({ armaduras: alternar(comp.armaduras, k) }));
          })}
        </div>
      </div>
      <div className="campo" style={{ gridColumn: 'span 8' }}>
        <span className="k">Armas</span>
        <div className="chips">
          {['sencillas', 'marciales'].map((k) => {
            const fija = fijas.armas!.includes(k);
            return chip(k, GRUPOS_ARMAS[k], fija, fija || !!comp.armas?.includes(k), () => fijar({ armas: alternar(comp.armas, k) }));
          })}
          {armasFijas.map((k) => chip(k, nombreArmaComp(k), true, true, () => {}))}
          {armasMano.map((k) => quitable(k, nombreArmaComp(k), () => fijar({ armas: comp.armas?.filter((x) => x !== k) })))}
          <select aria-label="Añadir un arma" value="" onChange={(e) => e.target.value && fijar({ armas: [...(comp.armas ?? []), e.target.value] })}>
            <option value="">Añadir un arma…</option>
            {ARMAS.filter((a) => !fijas.armas!.includes(clave(a.ingles)) && !comp.armas?.includes(clave(a.ingles)))
              .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((a) => <option key={a.ingles} value={clave(a.ingles)}>{a.nombre}</option>)}
          </select>
        </div>
      </div>
      <div className="campo" style={{ gridColumn: 'span 8' }}>
        <span className="k">Herramientas</span>
        <div className="chips">
          {fijas.herramientas.map((h) => chip(h, capital(h), true, true, () => {}))}
          {herrMano.map((h) => quitable(h, capital(nombreHerramienta(h)), () => fijar({ herramientas: comp.herramientas?.filter((x) => x !== h) })))}
          <select aria-label="Añadir unas herramientas" value="" onChange={(e) => e.target.value && fijar({ herramientas: [...(comp.herramientas ?? []), e.target.value] })}>
            <option value="">Añadir herramientas…</option>
            {HERRAMIENTAS_CONOCIDAS.filter((h) => !fijas.herramientas.includes(h) && !herrMano.includes(h)).map((h) => <option key={h} value={h}>{capital(h)}</option>)}
          </select>
        </div>
      </div>
    </>
  );
}

/** [5e] Idiomas (C-6): los fijos salen de su raza, su trasfondo y su clase; aquí se marcan los que elige (y los que dé el Máster). */
function Idiomas({ p, cambiar }: Sec) {
  const { estado } = useCofre();
  const edicion = edicionPj(estado, p);
  const i = idiomasDe(p, edicion);
  return (
    <div className="campo" style={{ gridColumn: 'span 8' }}>
      <span className="k">Idiomas</span>
      <ElegirIdiomas idiomas={i} edicion={edicion} valor={p.idiomas ?? []} libre onCambio={(v) => cambiar({ idiomas: v.length ? v : undefined })} />
    </div>
  );
}

/** Resistencias del personaje. Las condiciones y el agotamiento ya no se tocan aquí (siguen en la ficha y en el modelo). */
function Defensas({ p, cambiar }: Sec) {
  return (
    <Seccion titulo="Resistencias" nota="Las resistencias de objetos y efectos se añaden solas; aquí van las del personaje (raza, clase…).">
      <div className="campo" style={{ gridColumn: 'span 8' }}>
        <div className="chips">
          {TIPOS_DANO.map((t) => (
            <button key={t} type="button" role="checkbox" aria-checked={p.resistencias.includes(t)} className={`chip ${p.resistencias.includes(t) ? 'on' : ''}`} onClick={() => cambiar({ resistencias: alternar(p.resistencias, t) })}>
              {capital(t)}
            </button>
          ))}
        </div>
      </div>
    </Seccion>
  );
}

/** La hoja que saldría al guardar, con el equipo que ya lleva. */
function Resumen({ p }: { p: Personaje }) {
  const { estado } = useCofre();
  const sim = { ...p, id: p.id || '__nuevo' };
  const h = hoja({ ...estado, personajes: [...estado.personajes.filter((x) => x.id !== sim.id), sim] }, sim);
  const filas: [string, string][] = [
    ['CA', String(h.ca.total)],
    ['PV máximos', String(h.pvMax.total)],
    ['Iniciativa', conSigno(h.iniciativa.total)],
    ['Velocidad', `${h.velocidad.caminar.total} pies`],
    ['Competencia', conSigno(h.competencia.total)],
    ['Percepción pasiva', String(h.pasivas.percepcion.total)],
    ['CD de conjuros', h.conjuros ? String(h.conjuros.cd.total) : '—'],
    ...(usa(estado, 'peso') ? [['Carga máxima', `${h.cargaMax} kg`] as [string, string]] : []),
  ];
  return (
    <aside className="ed-previa" aria-label="Hoja resultante">
      <span className="k">Así queda la hoja</span>
      <div className="previa-ficha pj-previa" style={{ '--rc': p.color, '--rg': 'transparent' } as React.CSSProperties}>
        <div>
          <b className="previa-nombre">{p.nombre || 'Sin nombre'}</b>
          <span>{p.raza} · {p.clases.map((c) => `${c.clase || '¿?'} ${c.nivel}`).join(' / ')}</span>
        </div>
      </div>
      <ul className="previa-cambios">
        {filas.map(([k, v]) => <li key={k}><span>{k}</span><b>{v}</b></li>)}
      </ul>
      <span className="k">Salvaciones</span>
      <ul className="previa-cambios salv-pj">
        {CARACTERISTICAS.map(([k, a]) => (
          <li key={k}><span>{a}{h.salvaciones[k].competente ? ' ●' : ''}</span><b>{conSigno(h.salvaciones[k].total)}</b></li>
        ))}
      </ul>
      {!!h.p.efectos?.length && <span className="ayuda">Incluye los efectos temporales activos.</span>}
    </aside>
  );
}
