// El taller de una criatura del Máster: dos ventanas sincronizadas en una. A la izquierda, el editor por categorías
// (general, características, defensas, acciones, pasivas, recursos, conjuros, botín); a la derecha, su ficha visual de
// videojuego, con un «+» en cada sección que añade ahí mismo y lleva al editor. Lo que se cambia se guarda solo (y, en
// combate, la barra del tablero y la ficha lo enseñan al momento). Con `instanciaId`, la ficha enseña además la vida,
// los espacios y las legendarias de esa criatura en la mesa. La lógica: domain/fichaCriatura.ts.

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ACTITUDES, criaturaVacia, deLibro, fichaDeBotin, pxPorDesafio } from '../../domain/bestiario';
import { CARACTERISTICAS, CONDICIONES, HABILIDADES } from '../../domain/catalogo';
import { espacioDe, tamanoDe, textoEspacio } from '../../domain/distancias';
import {
  ataqueConjurosCriatura, automatizacionDe, bonoHabilidadFicha, bonoSalvacionFicha, cdConjurosCriatura, cdSalvacion, competenciaDe,
  competenciaPorDesafio, costeLegendario, escribirDefensas, espaciosLibres, leerDefensas, lineaAtaque, lineaDanos, modDe, nivelLanzador,
  NOMBRE_GASTO, pasivaEncendida, percepcionPasiva, recursosDe, textoPericias, textoSalvaciones, type DefensaTipo,
} from '../../domain/fichaCriatura';
import { puedeVerOculto } from '../../domain/contenedores';
import { CLASE_RAREZA, conSigno, modificador } from '../../domain/reglas';
import { rasgoDeEntrada, type EntradaCompendio, type EntradaConjuro } from '../../domain/compendio';
import type {
  AtaqueCriatura, BotinCriatura, Caracteristica, Criatura, DisparoPasiva, GastoCriatura, HabilidadCriatura, HabilidadPj, ImpactoCriatura, Instancia,
  ParteDanoCriatura, SalvacionCriatura, Tamano,
} from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { CampoLista } from '../CampoLista';
import { Campo, EditorModificadores, Numero } from '../camposEditor';
import { CampoEdicion } from '../Edicion';
import { DefensasBg3, SelectorDano } from '../danoBg3';
import { useEscape } from '../Dialogos';
import { CamposHabilidad } from '../Habilidades';
import { IconoAccion } from '../IconoAccion';
import { UI } from '../iconos';
import { IconoRasgo } from '../glifos';
import { Esquinas, Icono, ImagenObjeto } from '../piezas';
import { comoRasgo } from '../../domain/bestiario';
import { useAccionesCriatura } from '../mesa/accionesCriatura';
import { IconoCriatura, nombreCar, SECCIONES, seccionDe, type SeccionCriatura } from './piezasCriatura';
import '../../styles/criatura.css';
import { Imagen } from '../Imagen';
import { norm, sinAcentos } from '../../domain/texto';

type Datos = Omit<Criatura, 'id' | 'creada' | 'actualizada'>;
type Pestana = 'general' | 'caracteristicas' | 'defensas' | 'acciones' | 'pasivas' | 'recursos' | 'conjuros' | 'botin';

const PESTANAS: { id: Pestana; texto: string }[] = [
  { id: 'general', texto: 'General' }, { id: 'caracteristicas', texto: 'Características' }, { id: 'defensas', texto: 'Defensas' },
  { id: 'acciones', texto: 'Acciones' }, { id: 'pasivas', texto: 'Pasivas' }, { id: 'recursos', texto: 'Recursos' },
  { id: 'conjuros', texto: 'Conjuros' }, { id: 'botin', texto: 'Botín y notas' },
];

const CARS: Caracteristica[] = ['fue', 'des', 'con', 'int', 'sab', 'car'];
const CARAS = [4, 6, 8, 10, 12, 20];
const nuevoId = (p: string) => `${p}-${crypto.randomUUID().slice(0, 8)}`;
const comoCriatura = (c: Datos): Criatura => ({ ...c, id: '', creada: 0, actualizada: 0 });

/** El texto de siempre (salvaciones y pericias) a partir de la ficha estructurada, para lo que aún lee el texto. */
function conTextos(c: Datos): Datos {
  const cc = comoCriatura(c);
  return {
    ...c,
    ...(c.salvacionesFicha ? { salvaciones: textoSalvaciones(cc) } : {}),
    ...(c.habilidadesFicha ? { pericias: textoPericias(cc) } : {}),
  };
}

export function TallerCriatura({ criaturaId, instanciaId, onCerrar, onEliminada, onCreada }: {
  criaturaId?: string; instanciaId?: string; onCerrar: () => void; onEliminada?: () => void; onCreada?: (id: string) => void;
}) {
  const { estado, guardarCriatura, eliminarCriatura, prepararImagen } = useCofre();
  const avisar = useAvisar();
  const inicial = criaturaId ? (estado.bestiario ?? []).find((x) => x.id === criaturaId) : undefined;
  const [id, setId] = useState(criaturaId);
  const idRef = useRef(criaturaId);
  const [c, setC] = useState<Datos>(() => (inicial ? structuredClone(inicial) : deLibro(criaturaVacia(), 'dm')));
  const [pestana, setPestana] = useState<Pestana>('general');
  const [foco, setFoco] = useState<string | null>(null);
  const [guardado, setGuardado] = useState<'si' | 'pendiente' | { error: string }>('si');
  const [borrar, setBorrar] = useState(false);

  // Se guarda solo, un momento después del último cambio (y al cerrar, lo que quede)
  const pendiente = useRef(false);
  const ultimo = useRef(c);
  ultimo.current = c;
  const guardarRef = useRef(guardarCriatura);
  guardarRef.current = guardarCriatura;
  const volcar = useCallback(() => {
    if (!pendiente.current || !idRef.current) return;
    pendiente.current = false;
    const r = guardarRef.current(deLibro(conTextos(ultimo.current), 'dm'), idRef.current);
    setGuardado(r.ok ? 'si' : { error: r.motivo });
  }, []);
  useEffect(() => {
    if (!pendiente.current || !idRef.current) return;
    const t = window.setTimeout(volcar, 450);
    return () => window.clearTimeout(t);
  }, [c, volcar]);
  useEffect(() => volcar, [volcar]);
  const cerrar = () => { volcar(); onCerrar(); };
  useEscape(cerrar);

  const cambiar = (x: Partial<Datos>) => { pendiente.current = true; setGuardado('pendiente'); setC((v) => ({ ...v, ...x })); };
  const fijarHab = (hid: string, x: Partial<HabilidadCriatura>) => cambiar({ habilidades: ultimo.current.habilidades.map((h) => (h.id === hid ? { ...h, ...x } : h)) });
  const quitarHab = (hid: string) => cambiar({ habilidades: ultimo.current.habilidades.filter((h) => h.id !== hid) });

  const crear = () => {
    const r = guardarCriatura(deLibro(conTextos(c), 'dm'));
    if (!r.ok) { setGuardado({ error: r.motivo }); return; }
    idRef.current = r.id;
    setId(r.id);
    pendiente.current = false;
    setGuardado('si');
    avisar(`${c.nombre.trim()} añadida al bestiario del Máster`);
    onCreada?.(r.id);
  };

  /** El «+» de una sección de la ficha: la añade y la abre en el editor. */
  const anadir = (s: SeccionCriatura) => {
    const def = SECCIONES.find((x) => x.id === s)!;
    const h: HabilidadCriatura = { id: nuevoId('h'), ...def.nueva() };
    cambiar({ habilidades: [...ultimo.current.habilidades, h] });
    setPestana(s === 'pasiva' ? 'pasivas' : 'acciones');
    setFoco(h.id);
  };
  const elegir = (h: HabilidadCriatura) => { setPestana(h.tipo === 'rasgo' ? 'pasivas' : 'acciones'); setFoco(h.id); };
  const anadirConjuros = () => {
    if (!c.lanzador) cambiar({ lanzador: { car: 'int', espacios: [], conjuros: [] } });
    setPestana('conjuros');
  };

  const instancia = instanciaId ? (estado.instancias ?? []).find((x) => x.id === instanciaId) : undefined;
  const estadoGuardado = typeof guardado === 'object' ? guardado.error : !id ? 'Sin crear: pulsa «Crear criatura»' : guardado === 'pendiente' ? 'Guardando…' : 'Guardado';

  return (
    <Capa>
      <div className="velo" onClick={cerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="tc-t" className="panel tc">
        <Esquinas />
        <header className="tc-cab">
          <h2 id="tc-t">{id ? c.nombre || 'Sin nombre' : 'Nueva criatura'}</h2>
          <span className={`tc-guardado ${typeof guardado === 'object' ? 'error' : guardado}`} role={typeof guardado === 'object' ? 'alert' : 'status'}>{estadoGuardado}</span>
          <span style={{ flex: 1 }} />
          {!id && <button type="button" className="btn pri" onClick={crear}><Icono d={UI.mas} size={15} />Crear criatura</button>}
          {id && (borrar ? (
            <span className="ed-borrar">
              ¿Borrar {c.nombre} de tu bestiario?
              <button type="button" className="btn peligro" onClick={() => { pendiente.current = false; eliminarCriatura(id); avisar(`${c.nombre} borrada del bestiario`); (onEliminada ?? onCerrar)(); }}>Sí, borrar</button>
              <button type="button" className="btn sec" onClick={() => setBorrar(false)}>No</button>
            </span>
          ) : <button type="button" className="btn peligro-sec" onClick={() => setBorrar(true)}>Eliminar</button>)}
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={cerrar}><Icono d={UI.cruz} /></button>
        </header>
        <div className="tc-cuerpo">
          <div className="tc-editor">
            <nav className="tc-pestanas" role="tablist" aria-label="Partes de la ficha">
              {PESTANAS.map((p) => (
                <button key={p.id} type="button" role="tab" aria-selected={pestana === p.id} className={pestana === p.id ? 'on' : ''} onClick={() => setPestana(p.id)}>{p.texto}</button>
              ))}
            </nav>
            <div className="tc-panel" role="tabpanel">
              {pestana === 'general' && <PestanaGeneral c={c} cambiar={cambiar} prepararImagen={prepararImagen} />}
              {pestana === 'caracteristicas' && <PestanaCaracteristicas c={c} cambiar={cambiar} />}
              {pestana === 'defensas' && <PestanaDefensas c={c} cambiar={cambiar} />}
              {pestana === 'acciones' && <PestanaAcciones c={c} foco={foco} setFoco={setFoco} fijar={fijarHab} quitar={quitarHab} anadir={anadir} />}
              {pestana === 'pasivas' && <PestanaPasivas c={c} foco={foco} setFoco={setFoco} fijar={fijarHab} quitar={quitarHab} anadir={anadir} />}
              {pestana === 'recursos' && <PestanaRecursos c={c} cambiar={cambiar} />}
              {pestana === 'conjuros' && <PestanaConjuros c={c} cambiar={cambiar} />}
              {pestana === 'botin' && <PestanaBotin c={c} cambiar={cambiar} />}
            </div>
          </div>
          <FichaVisual c={comoCriatura(c)} i={instancia} foco={foco} onAnadir={anadir} onElegir={elegir} onConjuros={anadirConjuros} />
        </div>
      </section>
    </Capa>
  );
}

// ── Pestañas del editor ────────────────────────────────────────────

type PropsPestana = { c: Datos; cambiar: (x: Partial<Datos>) => void };

function Texto({ c, cambiar, k, label, ancho, placeholder = '' }: PropsPestana & { k: keyof Datos; label: string; ancho: number; placeholder?: string }) {
  return <Campo label={label} ancho={ancho}><input value={(c[k] as string | undefined) ?? ''} placeholder={placeholder} onChange={(e) => cambiar({ [k]: e.target.value } as Partial<Datos>)} /></Campo>;
}

function Bloque({ titulo, nota, children }: { titulo: string; nota?: string; children: ReactNode }) {
  return (
    <fieldset className="ed-sec tc-bloque">
      <legend>{titulo}</legend>
      {nota && <p className="ed-nota">{nota}</p>}
      <div className="ed-rejilla">{children}</div>
    </fieldset>
  );
}

function PestanaGeneral({ c, cambiar, prepararImagen }: PropsPestana & { prepararImagen: (f: File) => Promise<string> }) {
  const fichero = useRef<HTMLInputElement>(null);
  const token = useRef<HTMLInputElement>(null);
  const p = { c, cambiar };
  return (
    <>
      <Bloque titulo="Quién es">
        <Texto {...p} k="nombre" label="Nombre" ancho={4} placeholder="Dragón rojo joven, Capitán bandido…" />
        <Texto {...p} k="tipo" label="Tipo" ancho={2} placeholder="Dragón, Humanoide…" />
        <Texto {...p} k="subtipo" label="Subtipo" ancho={2} placeholder="demonio, cambiaformas" />
        <Texto {...p} k="tamano" label="Tamaño" ancho={2} placeholder="Mediano, Grande…" />
        <Campo label="Espacio (pies)" ancho={2} ayuda="Solo si no es el de su tamaño">
          <input value={c.espacio ?? ''} placeholder={`${textoEspacio(espacioDe(tamanoDe(c.tamano)))} (por su tamaño)`} onChange={(e) => cambiar({ espacio: e.target.value })} />
        </Campo>
        <Texto {...p} k="alineamiento" label="Alineamiento" ancho={2} placeholder="Caótico malvado" />
        <CampoEdicion valor={c.edicion} onCambio={(v) => cambiar({ edicion: v })} />
        <div className="campo" style={{ gridColumn: 'span 8' }}>
          <span className="k">Actitud</span>
          <div className="chips" role="radiogroup">
            {ACTITUDES.map((a) => <button key={a.id} type="button" role="radio" aria-checked={c.actitud === a.id} className={`chip ${c.actitud === a.id ? 'on' : ''}`} onClick={() => cambiar({ actitud: a.id })}>{a.texto}</button>)}
          </div>
        </div>
      </Bloque>
      <Bloque titulo="Combate">
        <Campo label="CA"><Numero valor={c.ca} min={0} vacio="?" onCambio={(n) => cambiar({ ca: n })} /></Campo>
        <Texto {...p} k="caNota" label="De qué" ancho={2} placeholder="armadura natural" />
        <Campo label="PV"><Numero valor={c.pv} min={0} vacio="?" onCambio={(n) => cambiar({ pv: n })} /></Campo>
        <Texto {...p} k="pvDados" label="Dados de golpe" ancho={2} placeholder="17d10+85" />
        <Texto {...p} k="velocidad" label="Velocidad" ancho={2} placeholder="40 pies, volar 80 pies" />
        <Texto {...p} k="desafio" label="Valor de desafío" ancho={2} placeholder="1/2, 10…" />
        <Campo label="Competencia" ancho={2} ayuda="Si falta, la de su desafío">
          <Numero valor={c.competencia} min={0} max={12} vacio={`+${competenciaPorDesafio(c.desafio)}`} onCambio={(n) => cambiar({ competencia: n })} />
        </Campo>
        <Campo label="PX" ancho={2}><Numero valor={c.px} min={0} vacio={pxPorDesafio(c.desafio) !== undefined ? `${pxPorDesafio(c.desafio)} (por el VD)` : '?'} onCambio={(n) => cambiar({ px: n })} /></Campo>
        <Texto {...p} k="sentidos" label="Sentidos" ancho={4} placeholder="Visión en la oscuridad 120 pies" />
        <Texto {...p} k="idiomas" label="Idiomas" ancho={4} placeholder="Común, Dracónico" />
      </Bloque>
      <Bloque titulo="Imagen y token">
        <div className="tc-imagenes" style={{ gridColumn: 'span 8' }}>
          {([['imagenUrl', 'Imagen', fichero], ['tokenUrl', 'Token', token]] as const).map(([k, t, ref]) => (
            <div key={k} className="tc-imagen">
              <span className="k">{t}</span>
              <button type="button" className={`subir ${c[k] ? 'con' : ''}`} onClick={() => ref.current?.click()}>
                {c[k] ? <img src={c[k]} alt="" /> : <><Icono d={UI.camara} size={24} />Subir</>}
              </button>
              {c[k] && <button type="button" className="enlace" onClick={() => cambiar({ [k]: undefined } as Partial<Datos>)}>Quitar</button>}
              <input ref={ref} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) cambiar({ [k]: await prepararImagen(f) } as Partial<Datos>); }} />
            </div>
          ))}
        </div>
      </Bloque>
    </>
  );
}

function PestanaCaracteristicas({ c, cambiar }: PropsPestana) {
  const cc = comoCriatura(c);
  const conSalv = comoCriatura({ ...c, salvacionesFicha: c.salvacionesFicha ?? {} });
  const conHab = comoCriatura({ ...c, habilidadesFicha: c.habilidadesFicha ?? {} });
  const fijarSalv = (k: Caracteristica, x: { comp?: boolean; bono?: number }) => cambiar({ salvacionesFicha: { ...c.salvacionesFicha, [k]: { ...c.salvacionesFicha?.[k], ...x } } });
  type H = (typeof HABILIDADES)[number][0];
  const fijarHab = (k: H, x: { nivel?: 1 | 2; bono?: number }) => cambiar({ habilidadesFicha: { ...c.habilidadesFicha, [k]: { ...c.habilidadesFicha?.[k], ...x } } });
  return (
    <>
      <Bloque titulo="Las seis características">
        <div className="cars-pj tc-cars" style={{ gridColumn: 'span 8' }}>
          {CARACTERISTICAS.map(([k, a]) => (
            <label key={k} className="car-pj">
              <span className="k">{a}</span>
              <Numero valor={c.caracteristicas?.[k]} min={1} max={30} vacio="10" onCambio={(n) => cambiar({ caracteristicas: { ...c.caracteristicas, [k]: n } })} />
              <span className="car-mod tc-num">{conSigno(modificador(c.caracteristicas?.[k] ?? 10))}</span>
            </label>
          ))}
        </div>
      </Bloque>
      <Bloque titulo="Tiradas de salvación" nota={!c.salvacionesFicha && c.salvaciones ? `Del bloque de texto: ${c.salvaciones}. Marca aquí sus competencias y la mesa las tirará sola.` : 'Marca las que tiene con competencia. El bono de más, si tiene alguno.'}>
        <div className="tc-tabla" style={{ gridColumn: 'span 8' }}>
          {CARS.map((k) => (
            <div key={k} className="tc-fila">
              <span className="tc-fila-n">{nombreCar(k)}</span>
              <label className="tc-check"><input type="checkbox" checked={!!c.salvacionesFicha?.[k]?.comp} onChange={(e) => fijarSalv(k, { comp: e.target.checked || undefined })} />Competente</label>
              <Numero valor={c.salvacionesFicha?.[k]?.bono} vacio="+0" onCambio={(n) => fijarSalv(k, { bono: n })} />
              <b className="tc-num">{conSigno(bonoSalvacionFicha(conSalv, k) ?? modDe(cc, k))}</b>
            </div>
          ))}
        </div>
      </Bloque>
      <Bloque titulo="Habilidades" nota={!c.habilidadesFicha && c.pericias ? `Del bloque de texto: ${c.pericias}.` : `Percepción pasiva: ${percepcionPasiva(conHab)}`}>
        <div className="tc-tabla dos" style={{ gridColumn: 'span 8' }}>
          {HABILIDADES.map(([k, n, car]) => (
            <div key={k} className="tc-fila">
              <span className="tc-fila-n">{n} <small>{nombreCar(car)}</small></span>
              <select aria-label={`Competencia en ${n}`} value={c.habilidadesFicha?.[k]?.nivel ?? 0} onChange={(e) => fijarHab(k, { nivel: (Number(e.target.value) || undefined) as 1 | 2 | undefined })}>
                <option value={0}>—</option><option value={1}>Competente</option><option value={2}>Pericia</option>
              </select>
              <Numero valor={c.habilidadesFicha?.[k]?.bono} vacio="+0" onCambio={(b) => fijarHab(k, { bono: b })} />
              <b className="tc-num">{conSigno(bonoHabilidadFicha(conHab, k) ?? 0)}</b>
            </div>
          ))}
        </div>
      </Bloque>
    </>
  );
}

const DEFENSAS: { k: 'resistencias' | 'inmunidades' | 'vulnerabilidades'; titulo: string; nota: string }[] = [
  { k: 'resistencias', titulo: 'Resistencias', nota: 'Recibe la mitad de daño. Los jugadores las ven en el token si así lo dicen las reglas de la mesa.' },
  { k: 'inmunidades', titulo: 'Inmunidades al daño', nota: 'No recibe ese daño.' },
  { k: 'vulnerabilidades', titulo: 'Vulnerabilidades', nota: 'Recibe el doble. Solo las ve el Máster: los jugadores lo descubren pegando.' },
];

function PestanaDefensas({ c, cambiar }: PropsPestana) {
  const vistas = { resistencias: [] as string[], inmunidades: [] as string[], vulnerabilidades: [] as string[] };
  return (
    <>
      {DEFENSAS.map(({ k, titulo, nota }) => {
        const { tipos, otras } = leerDefensas(c[k]);
        const escribir = (t: DefensaTipo[], o = otras) => cambiar({ [k]: escribirDefensas(t, o) || undefined } as Partial<Datos>);
        vistas[k] = tipos.map((t) => `${t.tipo}${t.noMagico || t.noPlateado ? ` (${[t.noMagico ? 'no mágico' : '', t.noPlateado ? 'salvo plata' : ''].filter(Boolean).join('; ')})` : ''}`);
        return (
          <Bloque key={k} titulo={titulo} nota={nota}>
            <div className="tc-lista" style={{ gridColumn: 'span 8' }}>
              {tipos.map((t, n) => (
                <div key={n} className="tc-fila">
                  <SelectorDano valor={t.tipo} vacio="Elige un tipo" onCambio={(v) => escribir(v ? tipos.map((x, j) => (j === n ? { ...x, tipo: v } : x)) : tipos.filter((_, j) => j !== n))} />
                  {k !== 'vulnerabilidades' && (
                    <label className="tc-check"><input type="checkbox" checked={!!t.noMagico} onChange={(e) => escribir(tipos.map((x, j) => (j === n ? { ...x, ...(e.target.checked ? { noMagico: true } : { noMagico: undefined }) } : x)))} />Solo de ataques no mágicos</label>
                  )}
                  {k !== 'vulnerabilidades' && (
                    <label className="tc-check"><input type="checkbox" checked={!!t.noPlateado} onChange={(e) => escribir(tipos.map((x, j) => (j === n ? { ...x, ...(e.target.checked ? { noPlateado: true } : { noPlateado: undefined }) } : x)))} />No plateado</label>
                  )}
                  <button type="button" className="ibtn" aria-label="Quitar" onClick={() => escribir(tipos.filter((_, j) => j !== n))}><Icono d={UI.cruz} /></button>
                </div>
              ))}
              <div className="tc-fila">
                <SelectorDano valor={undefined} vacio="+ Añadir un tipo de daño" onCambio={(v) => { if (v) escribir([...tipos, { tipo: v }]); }} />
              </div>
              <Campo label="Otras (texto)" ancho={8} ayuda="Lo que no es un tipo de daño: «daño de armas no plateadas»">
                <input value={otras.join('; ')} onChange={(e) => escribir(tipos, e.target.value.split(';'))} />
              </Campo>
            </div>
          </Bloque>
        );
      })}
      <Bloque titulo="Inmunidades a estados" nota="No se le pueden poner: la mesa las rechaza solas.">
        <div className="chips" style={{ gridColumn: 'span 8' }}>
          {CONDICIONES.map((x) => {
            const on = !!c.inmuneCondiciones?.includes(x);
            return (
              <button key={x} type="button" className={`chip ${on ? 'on' : ''}`} aria-pressed={on}
                onClick={() => { const l = on ? (c.inmuneCondiciones ?? []).filter((y) => y !== x) : [...(c.inmuneCondiciones ?? []), x]; cambiar({ inmuneCondiciones: l.length ? l : undefined }); }}>
                {x}
              </button>
            );
          })}
        </div>
      </Bloque>
      <div className="tc-vista-def">
        <span className="k">Así se ven</span>
        <DefensasBg3 {...vistas} tam={28} />
      </div>
    </>
  );
}

type PropsHabs = { c: Datos; foco: string | null; setFoco: (id: string | null) => void; fijar: (id: string, x: Partial<HabilidadCriatura>) => void; quitar: (id: string) => void; anadir: (s: SeccionCriatura) => void };

function PestanaAcciones({ c, foco, setFoco, fijar, quitar, anadir }: PropsHabs) {
  const cc = comoCriatura(c);
  return (
    <>
      {SECCIONES.filter((s) => s.id !== 'pasiva').map((s) => {
        const habs = c.habilidades.filter((h) => h.tipo !== 'rasgo' && seccionDe(h) === s.id);
        return (
          <section key={s.id} className="tc-grupo">
            <h3 className="tc-grupo-t">{s.titulo}<button type="button" className="tc-mas" aria-label={`Añadir ${s.uno.toLowerCase()}`} onClick={() => anadir(s.id)}>+</button></h3>
            {habs.length === 0 && <p className="ed-nota">Ninguna.</p>}
            {habs.map((h) => (
              <Plegable key={h.id} abierta={foco === h.id} onAlternar={() => setFoco(foco === h.id ? null : h.id)} titulo={h.nombre || 'Sin nombre'}
                icono={<IconoCriatura c={cc} h={h} tam={26} />} resumen={resumenAccion(cc, h)} onQuitar={() => quitar(h.id)}>
                <EditorAccion c={cc} h={h} fijar={(x) => fijar(h.id, x)} />
              </Plegable>
            ))}
          </section>
        );
      })}
    </>
  );
}

const TAMANOS_IMPACTO: Tamano[] = ['diminuto', 'pequeño', 'mediano', 'grande', 'enorme'];
/** «queda derribado si es mediano o menor (escapar CD 13)». */
const textoImpacto = (x: ImpactoCriatura) => `queda ${x.condicion}${x.tamanoMax ? ` si es ${x.tamanoMax} o menor` : ''}${x.nota ? ` (${x.nota})` : ''}`;

function resumenAccion(c: Criatura, h: HabilidadCriatura): string {
  if (h.ataque) {
    const s = h.ataque.salvacion;
    const partes = [
      h.ataque.tirada ? lineaAtaque(c, h.ataque).split(',')[0] : '', h.ataque.danos.length ? lineaDanos(c, h.ataque.danos) : '',
      s ? `CD ${cdSalvacion(c, s)} ${nombreCar(s.car)}${s.danos?.length ? `: ${lineaDanos(c, s.danos)}${s.alSuperar === 'mitad' ? ' (mitad si salva)' : ''}` : ''}${s.condicion ? ` o queda ${s.condicion}` : ''}` : '',
      ...(h.ataque.impacto ?? []).map(textoImpacto),
    ];
    return partes.filter(Boolean).join(' · ');
  }
  return h.detalle || 'Solo texto (la mesa lee sus números del texto si puede)';
}

function Plegable({ abierta, onAlternar, titulo, icono, resumen, onQuitar, children }: {
  abierta: boolean; onAlternar: () => void; titulo: string; icono: ReactNode; resumen: string; onQuitar: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (abierta) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [abierta]);
  return (
    <div ref={ref} className={`tc-hab ${abierta ? 'abierta' : ''}`}>
      <div className="tc-hab-cab">
        <button type="button" className="tc-hab-plegar" aria-expanded={abierta} onClick={onAlternar}>
          <span className="tc-hab-ic">{icono}</span>
          <b>{titulo}</b>
          <small>{resumen}</small>
        </button>
        <button type="button" className="ibtn" aria-label={`Quitar ${titulo}`} onClick={onQuitar}><Icono d={UI.cruz} /></button>
      </div>
      {abierta && <div className="tc-hab-cuerpo">{children}</div>}
    </div>
  );
}

const SELECT_CAR = (valor: string | undefined, onCambio: (v: string) => void, opciones: { vacio?: string; magia?: boolean } = {}) => (
  <select value={valor ?? ''} onChange={(e) => onCambio(e.target.value)}>
    {opciones.vacio !== undefined && <option value="">{opciones.vacio}</option>}
    {CARS.map((k) => <option key={k} value={k}>{nombreCar(k)}</option>)}
    {opciones.magia && <option value="magia">Lanzamiento</option>}
  </select>
);

function EditorAccion({ c, h, fijar }: { c: Criatura; h: HabilidadCriatura; fijar: (x: Partial<HabilidadCriatura>) => void }) {
  const g = h.gasto ?? (h.tipo === 'legendaria' ? 'legendaria' : h.tipo === 'reaccion' ? 'reaccion' : 'accion');
  const a = h.ataque;
  const fijarA = (x: Partial<AtaqueCriatura>) => fijar({ ataque: { danos: [], ...a, ...x } });
  const fijarT = (x: Partial<NonNullable<AtaqueCriatura['tirada']>>) => fijarA({ tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: true, ...a?.tirada, ...x } });
  const fijarS = (x: Partial<SalvacionCriatura>) => fijarA({ salvacion: { car: 'des', alSuperar: 'mitad', ...a?.salvacion, ...x } });
  const tipoDeGasto = (x: GastoCriatura): HabilidadCriatura['tipo'] => (x === 'legendaria' ? 'legendaria' : x === 'reaccion' ? 'reaccion' : 'accion');
  return (
    <div className="ed-rejilla">
      <Campo label="Nombre" ancho={4}><input value={h.nombre ?? ''} onChange={(e) => fijar({ nombre: e.target.value })} /></Campo>
      <Campo label="Qué gasta" ancho={2}>
        <select value={g} onChange={(e) => { const x = e.target.value as GastoCriatura; fijar({ gasto: x, tipo: tipoDeGasto(x), ...(x === 'legendaria' && !h.gastoLegendario ? { gastoLegendario: 1 } : {}) }); }}>
          {(Object.keys(NOMBRE_GASTO) as GastoCriatura[]).map((x) => <option key={x} value={x}>{NOMBRE_GASTO[x]}</option>)}
        </select>
      </Campo>
      {g === 'legendaria'
        ? <Campo label="Cuesta (legendarias)" ancho={2}><Numero valor={h.gastoLegendario} min={1} max={5} vacio={String(costeLegendario(h))} onCambio={(n) => fijar({ gastoLegendario: n })} /></Campo>
        : <span className="tc-gasto-ic" style={{ gridColumn: 'span 2' }}>{(g === 'accion' || g === 'adicional' || g === 'reaccion') && <IconoAccion tipo={g} tam={26} />}</span>}
      {(g === 'reaccion' || g === 'legendaria') && <Campo label="Cuándo se usa" ancho={8}><input value={h.condicionUso ?? ''} placeholder={g === 'reaccion' ? 'Cuando una criatura que ve le impacta con un ataque cuerpo a cuerpo' : 'Al final del turno de otra criatura'} onChange={(e) => fijar({ condicionUso: e.target.value })} /></Campo>}
      <Campo label="Recarga" ancho={2} ayuda="5-6: se recarga con un d6 al empezar su turno"><input value={h.recarga ?? ''} placeholder="5-6" onChange={(e) => fijar({ recarga: e.target.value || undefined })} /></Campo>
      <Campo label="Usos" ancho={2} ayuda="3/día"><Numero valor={h.usosMax} min={1} vacio="∞" onCambio={(n) => fijar({ usosMax: n })} /></Campo>
      <Campo label="Descripción" ancho={8}><textarea rows={2} value={h.descripcion ?? ''} onChange={(e) => fijar({ descripcion: e.target.value })} /></Campo>

      {!a ? (
        <div className="tc-auto" style={{ gridColumn: 'span 8' }}>
          <p className="ed-nota">Sin números, la mesa intenta leerlos del texto. Con ellos, tira el ataque, el daño y la salvación sola y aplica resistencias.</p>
          <div className="chips">
            <button type="button" className="chip on" onClick={() => fijar({ ataque: { tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: true }, alcancePies: 5, objetivos: 1, danos: [{ cantidad: 1, caras: 6, car: 'fue', tipo: 'contundente' }] } })}>Con tirada de ataque</button>
            <button type="button" className="chip on" onClick={() => fijar({ ataque: { objetivos: 0, area: '', danos: [{ cantidad: 2, caras: 6, tipo: 'fuego' }], salvacion: { car: 'des', alSuperar: 'mitad' } } })}>Con salvación (aliento, explosión)</button>
          </div>
          <details className="tc-clasico">
            <summary>Tiradas sueltas (formulario clásico)</summary>
            <CamposHabilidad criatura b={comoRasgo(h)} cambiar={(x: Partial<HabilidadPj>) => { const { tipo: _t, modificadores: _m, ...resto } = x; fijar(resto as Partial<HabilidadCriatura>); }} />
          </details>
        </div>
      ) : (
        <>
          <fieldset className="tc-sub" style={{ gridColumn: 'span 8' }}>
            <legend>
              <label className="tc-check"><input type="checkbox" checked={!!a.tirada} onChange={(e) => fijarA({ tirada: e.target.checked ? { alcance: 'cac', clase: 'arma', car: 'fue', competente: true } : undefined })} />Tirada de ataque</label>
            </legend>
            {a.tirada && (
              <div className="ed-rejilla">
                <Campo label="Alcance" ancho={2}>
                  <select value={a.tirada.alcance} onChange={(e) => { const v = e.target.value as 'cac' | 'distancia'; fijarA({ tirada: { ...a.tirada!, alcance: v }, ...(v === 'distancia' ? { rango: a.rango ?? { normal: 80, largo: 320 } } : { rango: undefined }) }); }}>
                    <option value="cac">Cuerpo a cuerpo</option><option value="distancia">A distancia</option>
                  </select>
                </Campo>
                <Campo label="Con" ancho={2}>
                  <select value={a.tirada.clase} onChange={(e) => fijarT({ clase: e.target.value as 'arma' | 'conjuro' })}><option value="arma">Arma</option><option value="conjuro">Conjuro</option></select>
                </Campo>
                <Campo label="Característica" ancho={2}>{SELECT_CAR(a.tirada.car, (v) => fijarT({ car: v as Caracteristica | 'magia' }), { magia: true })}</Campo>
                <Campo label="Bono de más"><Numero valor={a.tirada.bono} vacio="+0" onCambio={(n) => fijarT({ bono: n })} /></Campo>
                <Campo label="Crítico desde"><Numero valor={a.tirada.critMin} min={1} max={20} vacio="20" onCambio={(n) => fijarT({ critMin: n })} /></Campo>
                <label className="tc-check" style={{ gridColumn: 'span 2' }}><input type="checkbox" checked={a.tirada.competente} onChange={(e) => fijarT({ competente: e.target.checked })} />Competente (+{competenciaDe(c)})</label>
              </div>
            )}
            <div className="ed-rejilla">
              {a.tirada?.alcance === 'distancia' ? (
                <>
                  <Campo label="Distancia (pies)" ancho={2}><Numero valor={a.rango?.normal} min={5} paso={5} onCambio={(n) => fijarA({ rango: { ...a.rango, normal: n ?? 30 } })} /></Campo>
                  <Campo label="Larga (pies)" ancho={2}><Numero valor={a.rango?.largo} min={5} paso={5} onCambio={(n) => fijarA({ rango: { normal: a.rango?.normal ?? 30, ...(n ? { largo: n } : {}) } })} /></Campo>
                </>
              ) : <Campo label="Alcance (pies)" ancho={2}><Numero valor={a.alcancePies} min={5} paso={5} vacio="5" onCambio={(n) => fijarA({ alcancePies: n })} /></Campo>}
              <Campo label="Objetivos" ancho={2} ayuda="0: todos los del área"><Numero valor={a.objetivos} min={0} vacio="1" onCambio={(n) => fijarA({ objetivos: n })} /></Campo>
              <Campo label="Área" ancho={2}><input value={a.area ?? ''} placeholder="cono de 30 pies" onChange={(e) => fijarA({ area: e.target.value || undefined })} /></Campo>
                <label className="tc-check" style={{ gridColumn: 'span 2' }} title="Este ataque atraviesa resistencias a ataques no mágicos"><input type="checkbox" checked={a.tirada?.clase === 'conjuro' || !!a.magico} disabled={a.tirada?.clase === 'conjuro'} onChange={(e) => fijarA({ magico: e.target.checked || undefined })} />Ataque mágico</label>
                <label className="tc-check" style={{ gridColumn: 'span 2' }} title="Este ataque atraviesa resistencias a ataques no plateados"><input type="checkbox" checked={!!a.plateada} onChange={(e) => fijarA({ plateada: e.target.checked || undefined })} />Arma plateada</label>
            </div>
          </fieldset>

          <fieldset className="tc-sub" style={{ gridColumn: 'span 8' }}>
            <legend>Daño</legend>
            <PartesDano c={c} partes={a.danos} onPartes={(danos) => fijarA({ danos })} />
          </fieldset>

          <fieldset className="tc-sub" style={{ gridColumn: 'span 8' }}>
            <legend>
              <label className="tc-check"><input type="checkbox" checked={!!a.salvacion} onChange={(e) => fijarA({ salvacion: e.target.checked ? { car: 'des', alSuperar: 'mitad' } : undefined })} />Salvación</label>
            </legend>
            {a.salvacion && (
              <div className="ed-rejilla">
                <Campo label="De" ancho={2}>{SELECT_CAR(a.salvacion.car, (v) => fijarS({ car: v as Caracteristica }))}</Campo>
                <Campo label="CD fija" ancho={2}><Numero valor={a.salvacion.cd} min={1} max={30} vacio={String(cdSalvacion(c, { ...a.salvacion, cd: undefined }))} onCambio={(n) => fijarS({ cd: n })} /></Campo>
                <Campo label="Si no, 8 + comp. +" ancho={2}>{SELECT_CAR(a.salvacion.cdDe, (v) => fijarS({ cdDe: (v || undefined) as Caracteristica | 'magia' | undefined }), { vacio: 'Nada', magia: true })}</Campo>
                <Campo label="Si la supera" ancho={2}>
                  <select value={a.salvacion.alSuperar} onChange={(e) => fijarS({ alSuperar: e.target.value as 'mitad' | 'nada' })}><option value="mitad">Mitad de daño</option><option value="nada">Nada</option></select>
                </Campo>
                <Campo label="Si la falla, queda" ancho={2}>
                  <select value={a.salvacion.condicion ?? ''} onChange={(e) => fijarS({ condicion: e.target.value || undefined })}>
                    <option value="">Sin estado</option>
                    {CONDICIONES.map((x) => <option key={x} value={x}>{x}</option>)}
                  </select>
                </Campo>
                <Campo label="Además (texto)" ancho={4}><input value={a.salvacion.alFallar ?? ''} placeholder="queda apresado 1 minuto" onChange={(e) => fijarS({ alFallar: e.target.value || undefined })} /></Campo>
                {a.tirada && <label className="tc-check" style={{ gridColumn: 'span 2' }}><input type="checkbox" checked={!!a.salvacion.soloSiImpacta} onChange={(e) => fijarS({ soloSiImpacta: e.target.checked || undefined })} />Solo si impacta</label>}
              </div>
            )}
          </fieldset>
          {a.tirada && (
            <fieldset className="tc-sub" style={{ gridColumn: 'span 8' }}>
              <legend>Al impactar, sin salvación</legend>
              {(a.impacto ?? []).map((x, n) => {
                const fijarI = (y: Partial<ImpactoCriatura>) => fijarA({ impacto: (a.impacto ?? []).map((z, k) => (k === n ? { ...z, ...y } : z)) });
                return (
                  <div key={n} className="ed-rejilla">
                    <Campo label="Queda" ancho={2}>
                      <select value={x.condicion} onChange={(e) => fijarI({ condicion: e.target.value })}>
                        {CONDICIONES.map((y) => <option key={y} value={y}>{y}</option>)}
                      </select>
                    </Campo>
                    <Campo label="Si es como mucho" ancho={2}>
                      <select value={x.tamanoMax ?? ''} onChange={(e) => fijarI({ tamanoMax: (e.target.value || undefined) as Tamano | undefined })}>
                        <option value="">De cualquier tamaño</option>
                        {TAMANOS_IMPACTO.map((y) => <option key={y} value={y}>{y}</option>)}
                      </select>
                    </Campo>
                    <Campo label="Nota" ancho={3}><input value={x.nota ?? ''} placeholder="escapar CD 13" onChange={(e) => fijarI({ nota: e.target.value || undefined })} /></Campo>
                    <button type="button" className="enlace" onClick={() => { const r = (a.impacto ?? []).filter((_, k) => k !== n); fijarA({ impacto: r.length ? r : undefined }); }}>Quitar</button>
                  </div>
                );
              })}
              <button type="button" className="enlace" onClick={() => fijarA({ impacto: [...(a.impacto ?? []), { condicion: 'agarrado' }] })}>Añadir una condición al impactar (agarrado, derribado…)</button>
            </fieldset>
          )}
          <p className="tc-linea" style={{ gridColumn: 'span 8' }}>
            {lineaAtaque(c, a)}{a.danos.length ? `. Impacto: ${lineaDanos(c, a.danos)}` : ''}{a.salvacion ? `. Salvación de ${nombreCar(a.salvacion.car)} CD ${cdSalvacion(c, a.salvacion)}` : ''}.
          </p>
          <button type="button" className="enlace" style={{ gridColumn: 'span 8' }} onClick={() => fijar({ ataque: undefined })}>Quitar los números (dejarla solo como texto)</button>
        </>
      )}
    </div>
  );
}

function PartesDano({ c, partes, onPartes }: { c: Criatura; partes: ParteDanoCriatura[]; onPartes: (p: ParteDanoCriatura[]) => void }) {
  const fijar = (n: number, x: Partial<ParteDanoCriatura>) => onPartes(partes.map((p, j) => (j === n ? { ...p, ...x } : p)));
  return (
    <div className="tc-partes">
      {partes.map((p, n) => (
        <div key={n} className="tc-parte">
          <Numero valor={p.cantidad} min={0} max={40} onCambio={(v) => fijar(n, { cantidad: v ?? 0 })} />
          <span>d</span>
          <select aria-label="Caras" value={p.caras} onChange={(e) => fijar(n, { caras: Number(e.target.value) })}>{CARAS.map((x) => <option key={x} value={x}>{x}</option>)}</select>
          <span>+</span>
          {SELECT_CAR(p.car, (v) => fijar(n, { car: (v || undefined) as Caracteristica | 'magia' | undefined }), { vacio: 'Sin mod.', magia: true })}
          <span>+</span>
          <Numero valor={p.bono} vacio="0" onCambio={(v) => fijar(n, { bono: v })} />
          <SelectorDano valor={p.tipo} onCambio={(v) => fijar(n, { tipo: v })} />
          <input className="tc-crit" aria-label="Dados de más en crítico" placeholder="+ crítico" value={p.critExtra ?? ''} onChange={(e) => fijar(n, { critExtra: e.target.value || undefined })} />
          <span className="tc-num tc-media" title="Media">{lineaDanos(c, [p]).split(' ')[0]}</span>
          <button type="button" className="ibtn" aria-label="Quitar este daño" onClick={() => onPartes(partes.filter((_, j) => j !== n))}><Icono d={UI.cruz} /></button>
        </div>
      ))}
      <button type="button" className="chip on chip-i anadir-fila" onClick={() => onPartes([...partes, { cantidad: 1, caras: 6 }])}><Icono d={UI.mas} size={13} />Añadir daño</button>
    </div>
  );
}

const CUANDO_PASIVA: { id: DisparoPasiva['cuando']; texto: string }[] = [
  { id: 'inicio-turno', texto: 'Al empezar su turno' }, { id: 'fin-turno', texto: 'Al acabar su turno' },
  { id: 'al-impactar', texto: 'Al impactar con un ataque' }, { id: 'al-recibir-dano', texto: 'Cuando la golpean cuerpo a cuerpo' },
];

function PestanaPasivas({ c, foco, setFoco, fijar, quitar, anadir }: PropsHabs) {
  const cc = comoCriatura(c);
  const habs = c.habilidades.filter((h) => h.tipo === 'rasgo');
  return (
    <section className="tc-grupo">
      <h3 className="tc-grupo-t">Pasivas<button type="button" className="tc-mas" aria-label="Añadir pasiva" onClick={() => anadir('pasiva')}>+</button></h3>
      <p className="ed-nota">Una pasiva puede solo leerse, hacer efecto sola (sus modificadores y lo que hace en cada momento) o encenderse a mano desde la ficha o el tablero. Nunca se lee su texto para automatizarla.</p>
      {habs.map((h) => {
        const au = automatizacionDe(h);
        return (
          <Plegable key={h.id} abierta={foco === h.id} onAlternar={() => setFoco(foco === h.id ? null : h.id)} titulo={h.nombre || 'Sin nombre'}
            icono={<IconoCriatura c={cc} h={h} tam={26} />} resumen={au === 'auto' ? 'Automática' : au === 'manual' ? 'Se enciende a mano' : 'Solo texto'} onQuitar={() => quitar(h.id)}>
            <div className="ed-rejilla">
              <Campo label="Nombre" ancho={4}><input value={h.nombre ?? ''} onChange={(e) => fijar(h.id, { nombre: e.target.value })} /></Campo>
              <div className="campo" style={{ gridColumn: 'span 4' }}>
                <span className="k">Cómo funciona</span>
                <div className="chips" role="radiogroup">
                  {([['texto', 'Solo se lee'], ['auto', 'Automática'], ['manual', 'Manual']] as const).map(([v, t]) => (
                    <button key={v} type="button" role="radio" aria-checked={au === v} className={`chip ${au === v ? 'on' : ''}`} onClick={() => fijar(h.id, { automatizacion: v })}>{t}</button>
                  ))}
                </div>
              </div>
              <Campo label="Descripción" ancho={8}><textarea rows={2} value={h.descripcion ?? ''} onChange={(e) => fijar(h.id, { descripcion: e.target.value })} /></Campo>
              {au !== 'texto' && (
                <EditorModificadores lista={h.modificadores ?? []} onLista={(modificadores) => fijar(h.id, { modificadores })}
                  ayuda="Lo que cambia mientras hace efecto: ventaja en salvaciones contra conjuros, resistencia, +CA…" />
              )}
              {au === 'auto' && (
                <div className="tc-disparos" style={{ gridColumn: 'span 8' }}>
                  <span className="k">Lo que hace sola</span>
                  {(h.disparos ?? []).map((d, n) => (
                    <EditorDisparo key={n} d={d} onCambio={(x) => fijar(h.id, { disparos: (h.disparos ?? []).map((y, j) => (j === n ? x : y)) })}
                      onQuitar={() => fijar(h.id, { disparos: (h.disparos ?? []).filter((_, j) => j !== n) })} />
                  ))}
                  <div className="chips">
                    <button type="button" className="chip on chip-i anadir-fila" onClick={() => fijar(h.id, { disparos: [...(h.disparos ?? []), { cuando: 'inicio-turno', cura: true, formula: '10' }] })}><Icono d={UI.mas} size={13} />Regenera al empezar su turno</button>
                    <button type="button" className="chip" onClick={() => fijar(h.id, { disparos: [...(h.disparos ?? []), { cuando: 'al-impactar', formula: '1d6', tipo: 'fuego' }] })}>Daño de más al impactar</button>
                    <button type="button" className="chip" onClick={() => fijar(h.id, { disparos: [...(h.disparos ?? []), { cuando: 'al-recibir-dano', formula: '1d10', tipo: 'fuego' }] })}>Daña a quien la golpea</button>
                  </div>
                </div>
              )}
            </div>
          </Plegable>
        );
      })}
    </section>
  );
}

function EditorDisparo({ d, onCambio, onQuitar }: { d: DisparoPasiva; onCambio: (d: DisparoPasiva) => void; onQuitar: () => void }) {
  const fijar = (x: Partial<DisparoPasiva>) => onCambio({ ...d, ...x });
  return (
    <div className="tc-disparo">
      <select aria-label="Cuándo" value={d.cuando} onChange={(e) => fijar({ cuando: e.target.value as DisparoPasiva['cuando'] })}>
        {CUANDO_PASIVA.map((x) => <option key={x.id} value={x.id}>{x.texto}</option>)}
      </select>
      <label className="tc-check"><input type="checkbox" checked={!!d.cura} onChange={(e) => fijar({ cura: e.target.checked || undefined, ...(e.target.checked ? { tipo: undefined } : {}) })} />Cura</label>
      <input aria-label="Dados o número" placeholder="1d10" value={d.formula ?? ''} onChange={(e) => fijar({ formula: e.target.value || undefined })} />
      {!d.cura && <SelectorDano valor={d.tipo} onCambio={(v) => fijar({ tipo: v })} />}
      <select aria-label="Estado que pone" value={d.condicion ?? ''} onChange={(e) => fijar({ condicion: e.target.value || undefined })}>
        <option value="">Sin estado</option>
        {CONDICIONES.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
      <label className="tc-check"><input type="checkbox" checked={!!d.salvacion} onChange={(e) => fijar({ salvacion: e.target.checked ? { car: 'con', cd: 13 } : undefined })} />Salvación</label>
      {d.salvacion && (
        <>
          {SELECT_CAR(d.salvacion.car, (v) => fijar({ salvacion: { ...d.salvacion!, car: v as Caracteristica } }))}
          <Numero valor={d.salvacion.cd} min={1} max={30} onCambio={(n) => fijar({ salvacion: { ...d.salvacion!, cd: n ?? 10 } })} />
        </>
      )}
      <button type="button" className="ibtn" aria-label="Quitar" onClick={onQuitar}><Icono d={UI.cruz} /></button>
    </div>
  );
}

function PestanaRecursos({ c, cambiar }: PropsPestana) {
  const r = recursosDe(comoCriatura(c));
  const fijar = (k: keyof NonNullable<Datos['recursos']>, n: number | undefined) => cambiar({ recursos: { ...c.recursos, [k]: n } });
  const fila = (k: keyof NonNullable<Datos['recursos']>, texto: string, ic: ReactNode, ayuda: string) => (
    <div className="tc-recurso">
      <span className="tc-recurso-ic">{ic}</span>
      <span><b>{texto}</b><small>{ayuda}</small></span>
      <Numero valor={c.recursos?.[k]} min={0} max={9} vacio={String(r[k])} onCambio={(n) => fijar(k, n)} />
    </div>
  );
  return (
    <Bloque titulo="Economía de acción" nota="Cuántas tiene en cada turno. Cada acción de su ficha gasta la suya; las legendarias tienen su propia reserva, que se repone al empezar su turno.">
      <div className="tc-recursos" style={{ gridColumn: 'span 8' }}>
        {fila('acciones', 'Acciones', <IconoAccion tipo="accion" tam={30} />, 'Por turno')}
        {fila('adicionales', 'Acciones adicionales', <IconoAccion tipo="adicional" tam={30} />, 'Por turno')}
        {fila('reacciones', 'Reacciones', <IconoAccion tipo="reaccion" tam={30} />, 'Por ronda')}
        {fila('legendarias', 'Acciones legendarias', <span className="tc-leg-ic">✦</span>, 'Por ronda (3 si tiene alguna)')}
      </div>
    </Bloque>
  );
}

function PestanaConjuros({ c, cambiar }: PropsPestana) {
  const [q, setQ] = useState('');
  const [lista, setLista] = useState<EntradaConjuro[] | null>(null);
  const l = c.lanzador;
  const cc = comoCriatura(c);
  useEffect(() => {
    if (!l || lista) return;
    let vivo = true;
    void import('../../data/compendio').then((m) => m.cargarCompendio()).then((x: EntradaCompendio[]) => { if (vivo) setLista(x.filter((y): y is EntradaConjuro => y.categoria === 'conjuro')); }).catch(() => { if (vivo) setLista([]); });
    return () => { vivo = false; };
  }, [l, lista]);
  if (!l) {
    return (
      <Bloque titulo="Lanzadora de conjuros" nota="Si lanza conjuros, sus espacios y sus conjuros (del compendio) salen en su barra y se lanzan con el sistema de siempre.">
        <button type="button" className="btn pri" onClick={() => cambiar({ lanzador: { car: 'int', espacios: [], conjuros: [] } })}>Es lanzadora de conjuros</button>
      </Bloque>
    );
  }
  const fijar = (x: Partial<NonNullable<Datos['lanzador']>>) => cambiar({ lanzador: { ...l, ...x } });
  const qn = norm(q);
  const encontrados = qn && lista ? lista.filter((x) => sinAcentos(x.nombre).includes(qn) && !l.conjuros.some((y) => y.compendioId === x.id)).slice(0, 10) : [];
  const porNivel = [...l.conjuros].sort((a, b) => (a.conjuro?.nivel ?? 0) - (b.conjuro?.nivel ?? 0) || a.nombre.localeCompare(b.nombre, 'es'));
  return (
    <>
      <Bloque titulo="Lanzadora de conjuros">
        <Campo label="Característica" ancho={2}>{SELECT_CAR(l.car, (v) => fijar({ car: v as Caracteristica }))}</Campo>
        <Campo label="Nivel de lanzador" ancho={2}><Numero valor={l.nivel} min={1} max={20} vacio={String(nivelLanzador(cc))} onCambio={(n) => fijar({ nivel: n })} /></Campo>
        <Campo label="CD de conjuros" ancho={2}><Numero valor={l.cd} min={1} max={30} vacio={String(cdConjurosCriatura({ ...cc, lanzador: { ...l, cd: undefined } }))} onCambio={(n) => fijar({ cd: n })} /></Campo>
        <Campo label="Ataque de conjuro" ancho={2}><Numero valor={l.ataque} vacio={conSigno(ataqueConjurosCriatura({ ...cc, lanzador: { ...l, ataque: undefined } }) ?? 0)} onCambio={(n) => fijar({ ataque: n })} /></Campo>
        <div className="tc-espacios" style={{ gridColumn: 'span 8' }}>
          <span className="k">Espacios por nivel</span>
          <div>
            {Array.from({ length: 9 }, (_, k) => (
              <label key={k}><span className="tc-num">{k + 1}</span>
                <Numero valor={l.espacios[k] || undefined} min={0} max={9} vacio="0" onCambio={(n) => { const e = Array.from({ length: 9 }, (_, j) => (j === k ? n ?? 0 : l.espacios[j] ?? 0)); while (e.length && !e[e.length - 1]) e.pop(); fijar({ espacios: e }); }} />
              </label>
            ))}
          </div>
        </div>
        <button type="button" className="enlace" style={{ gridColumn: 'span 8' }} onClick={() => cambiar({ lanzador: undefined })}>No lanza conjuros</button>
      </Bloque>
      <Bloque titulo="Sus conjuros" nota="Del compendio, con todos sus datos: se lanzan como los de un personaje (objetivos, salvaciones, daño, concentración).">
        <div className="tc-buscar" style={{ gridColumn: 'span 8' }}>
          <input type="search" placeholder={lista ? 'Busca un conjuro: Bola de fuego, Fireball…' : 'Cargando el compendio…'} value={q} onChange={(e) => setQ(e.target.value)} disabled={!lista} />
          {encontrados.length > 0 && (
            <ul className="tc-resultados">
              {encontrados.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => { fijar({ conjuros: [...l.conjuros, rasgoDeEntrada(x, nuevoId('cj'))] }); setQ(''); }}>
                    <IconoRasgo h={{ nombre: x.nombre, iconoUrl: x.iconoUrl, conjuro: x.conjuro }} tam={24} />
                    <b>{x.nombre}</b><small>{x.conjuro.nivel ? `Nivel ${x.conjuro.nivel}` : 'Truco'}{x.conjuro.escuela ? ` · ${x.conjuro.escuela}` : ''}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <ul className="tc-conjuros" style={{ gridColumn: 'span 8' }}>
          {porNivel.map((h) => (
            <li key={h.id}>
              <IconoRasgo h={h} tam={28} />
              <b>{h.nombre}</b><small>{h.conjuro?.nivel ? `Nivel ${h.conjuro.nivel}` : 'Truco'}</small>
              <button type="button" className="ibtn" aria-label={`Quitar ${h.nombre}`} onClick={() => fijar({ conjuros: l.conjuros.filter((y) => y.id !== h.id) })}><Icono d={UI.cruz} /></button>
            </li>
          ))}
        </ul>
      </Bloque>
    </>
  );
}

function PestanaBotin({ c, cambiar }: PropsPestana) {
  const { estado, actor, rol } = useCofre();
  const fichas = (estado.biblioteca ?? []).filter((f) => puedeVerOculto(estado, actor, f.ocultaPara ?? f.soloPara));
  const fijarBotin = (i: number, b: Partial<BotinCriatura>) => cambiar({ botin: c.botin.map((x, j) => (j === i ? { ...x, ...b } : x)) });
  return (
    <>
      <Bloque titulo="Botín que deja">
        <div className="habs-crf" style={{ gridColumn: 'span 8' }}>
          {c.botin.map((b, i) => {
            const f = fichaDeBotin(estado, b);
            return (
              <div key={i} className="botin-crf">
                <span className={`slot has ${f ? CLASE_RAREZA[f.rareza] : 'r-c'}`}><ImagenObjeto o={f} /></span>
                <CampoLista opciones={fichas.map((x) => x.nombre)} aria-label="Objeto" placeholder="Busca en la biblioteca o escribe" value={f?.nombre ?? b.nombre ?? ''}
                  onChange={(e) => { const n = e.target.value; const ficha = fichas.find((x) => x.nombre.toLocaleLowerCase('es') === n.trim().toLocaleLowerCase('es')); fijarBotin(i, { fichaId: ficha?.id, nombre: ficha ? undefined : n }); }} />
                <input aria-label="Cantidad" placeholder="1, 2d4…" value={b.cantidad ?? ''} onChange={(e) => fijarBotin(i, { cantidad: e.target.value })} />
                <input aria-label="Nota" placeholder="Nota" value={b.nota ?? ''} onChange={(e) => fijarBotin(i, { nota: e.target.value })} />
                <button type="button" className="ibtn" aria-label="Quitar del botín" onClick={() => cambiar({ botin: c.botin.filter((_, j) => j !== i) })}><Icono d={UI.cruz} /></button>
              </div>
            );
          })}
          <div className="chips"><button type="button" className="chip on chip-i anadir-fila" onClick={() => cambiar({ botin: [...c.botin, {}] })}><Icono d={UI.mas} />Añadir al botín</button></div>
        </div>
      </Bloque>
      <Bloque titulo="Notas">
        <Texto c={c} cambiar={cambiar} k="lugar" label="Dónde se la encuentra" ancho={8} placeholder="Cubil del volcán" />
        <Campo label="Notas (tácticas, debilidades…)" ancho={8}><textarea rows={3} value={c.notas ?? ''} onChange={(e) => cambiar({ notas: e.target.value })} /></Campo>
        {rol?.tipo === 'dm' && <Campo label="Notas del DM (no pasan nunca a la party)" ancho={8}><textarea rows={3} value={c.notasDm ?? ''} onChange={(e) => cambiar({ notasDm: e.target.value || undefined })} /></Campo>}
      </Bloque>
    </>
  );
}

// ── La ficha visual ────────────────────────────────────────────────

export function FichaVisual({ c, i, foco, onAnadir, onElegir, onConjuros }: {
  c: Criatura; i?: Instancia; foco?: string | null; onAnadir?: (s: SeccionCriatura) => void; onElegir?: (h: HabilidadCriatura) => void; onConjuros?: () => void;
}) {
  const acc = useAccionesCriatura();
  const r = recursosDe(c);
  const def = { resistencias: leerDefensas(c.resistencias).tipos, inmunidades: leerDefensas(c.inmunidades).tipos, vulnerabilidades: leerDefensas(c.vulnerabilidades).tipos };
  const linea = (t: DefensaTipo) => `${t.tipo}${t.noMagico ? ' (no mágico)' : ''}`;
  const salvs = CARS.map((k) => [k, bonoSalvacionFicha(c, k) ?? modDe(c, k)] as const);
  const pv = i ? { actual: i.pvActual, max: i.pvMax, temp: i.pvTemporales ?? 0 } : null;
  const legUsadas = i?.legendarias?.usadas ?? 0;
  const slots = espaciosLibres(c, i);
  const sub = [c.tamano, [c.tipo, c.subtipo && `(${c.subtipo})`].filter(Boolean).join(' '), c.alineamiento].filter(Boolean).join(' · ');
  return (
    <article className="tc-ficha" aria-label={`Ficha de ${c.nombre || 'la criatura'}`}>
      <header className="tc-f-cab">
        <div className="tc-f-retrato"><Imagen src={c.tokenUrl || c.imagenUrl} siFalla={<Icono d={UI.calavera} size={40} />} /></div>
        <div className="tc-f-titulo">
          <h3>{c.nombre || 'Sin nombre'}</h3>
          <span>{sub || 'Tipo y tamaño sin apuntar'}</span>
          {pv && (
            <div className="tc-f-pv" role="meter" aria-label="Puntos de golpe" aria-valuenow={pv.actual} aria-valuemin={0} aria-valuemax={pv.max}>
              <span style={{ width: `${Math.max(0, Math.min(100, (pv.actual / Math.max(1, pv.max)) * 100))}%` }} />
              <b className="tc-num">{pv.actual}/{pv.max}{pv.temp ? ` +${pv.temp}` : ''}</b>
            </div>
          )}
        </div>
      </header>
      <div className="tc-f-stats">
        <div><span>CA</span><b className="tc-num">{c.ca ?? '?'}</b><small>{c.caNota}</small></div>
        <div><span>PV</span><b className="tc-num">{c.pv ?? '?'}</b><small>{c.pvDados}</small></div>
        <div><span>Velocidad</span><b className="tc-num peq">{c.velocidad || '?'}</b></div>
        <div><span>Desafío</span><b className="tc-num">{c.desafio ?? '?'}</b><small>Comp. +{competenciaDe(c)}</small></div>
      </div>
      <div className="tc-f-cars">
        {salvs.map(([k, s]) => (
          <div key={k} className={c.salvacionesFicha?.[k]?.comp ? 'comp' : ''} title={`Salvación de ${nombreCar(k)}: ${conSigno(s)}`}>
            <span>{nombreCar(k)}</span>
            <b className="tc-num">{conSigno(modDe(c, k))}</b>
            <small className="tc-num">{c.caracteristicas?.[k] ?? 10} · S {conSigno(s)}</small>
          </div>
        ))}
      </div>
      <dl className="tc-f-datos">
        {(c.habilidadesFicha ? textoPericias(c) : c.pericias) && <div><dt>Habilidades</dt><dd>{c.habilidadesFicha ? textoPericias(c) : c.pericias}</dd></div>}
        {c.sentidos && <div><dt>Sentidos</dt><dd>{c.sentidos} · Percepción pasiva {percepcionPasiva(c)}</dd></div>}
        {c.idiomas && <div><dt>Idiomas</dt><dd>{c.idiomas}</dd></div>}
      </dl>
      {(def.resistencias.length + def.inmunidades.length + def.vulnerabilidades.length > 0 || c.inmuneCondiciones?.length) ? (
        <div className="tc-f-defensas">
          <DefensasBg3 resistencias={def.resistencias.map(linea)} inmunidades={def.inmunidades.map(linea)} vulnerabilidades={def.vulnerabilidades.map(linea)} tam={30} />
          {c.inmuneCondiciones?.length ? <span className="tc-f-cond">Inmune a: {c.inmuneCondiciones.join(', ')}</span> : null}
        </div>
      ) : null}
      <div className="tc-f-economia" aria-label="Economía de acción">
        <span title="Acciones"><IconoAccion tipo="accion" tam={20} /><b className="tc-num">{r.acciones}</b></span>
        <span title="Acciones adicionales"><IconoAccion tipo="adicional" tam={20} /><b className="tc-num">{r.adicionales}</b></span>
        <span title="Reacciones"><IconoAccion tipo="reaccion" tam={20} /><b className="tc-num">{r.reacciones}</b></span>
        {r.legendarias > 0 && (
          <span className="tc-f-leg" title="Acciones legendarias">
            {Array.from({ length: r.legendarias }, (_, n) => <i key={n} className={n < r.legendarias - legUsadas ? 'libre' : ''} />)}
          </span>
        )}
      </div>
      {SECCIONES.map((s) => {
        const habs = c.habilidades.filter((h) => seccionDe(h) === s.id);
        if (!habs.length && !onAnadir) return null;
        return (
          <section key={s.id} className={`tc-f-sec sec-${s.id}`}>
            <h4>{s.titulo}{onAnadir && <button type="button" className="tc-mas" aria-label={`Añadir ${s.uno.toLowerCase()}`} title={`Añadir ${s.uno.toLowerCase()}`} onClick={() => onAnadir(s.id)}>+</button>}</h4>
            {habs.map((h) => {
              const manual = s.id === 'pasiva' && automatizacionDe(h) === 'manual';
              const on = manual && pasivaEncendida(i, h);
              return (
                <div key={h.id} className={`tc-f-hab ${foco === h.id ? 'foco' : ''} ${i?.recargando?.includes(h.id) ? 'gastada' : ''}`}>
                  <button type="button" className="tc-f-hab-ic" onClick={() => onElegir?.(h)} aria-label={`Editar ${h.nombre || 'habilidad'}`}><IconoCriatura c={c} h={h} tam={34} /></button>
                  <div className="tc-f-hab-txt" onClick={() => onElegir?.(h)}>
                    <b>{h.nombre || 'Sin nombre'}</b>
                    {s.id === 'legendaria' && costeLegendario(h) > 1 && <small> (cuesta {costeLegendario(h)})</small>}
                    {h.recarga && <small> · Recarga {h.recarga}</small>}
                    {h.usosMax && <small> · {h.usosMax - (i?.usosGastados?.[h.id] ?? 0)}/{h.usosMax}</small>}
                    <p>{h.ataque ? resumenAccion(c, h) : h.descripcion || h.detalle || ''}</p>
                  </div>
                  {manual && i && acc.esDm && (
                    <button type="button" className={`tc-interruptor ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => acc.pasiva(i.id, h.id, !on)}>{on ? 'Encendida' : 'Apagada'}</button>
                  )}
                </div>
              );
            })}
          </section>
        );
      })}
      {(c.lanzador || onConjuros) && (
        <section className="tc-f-sec sec-conjuros">
          <h4>Conjuros{c.lanzador && <small> · CD {cdConjurosCriatura(c)} · {conSigno(ataqueConjurosCriatura(c) ?? 0)}</small>}{onConjuros && <button type="button" className="tc-mas" aria-label="Añadir conjuros" onClick={onConjuros}>+</button>}</h4>
          {slots.length > 0 && (
            <div className="tc-f-slots">
              {slots.map((x) => (
                <span key={x.nivel} title={`Nivel ${x.nivel}: ${x.quedan} de ${x.max}`}>
                  <small className="tc-num">{x.nivel}</small>
                  {Array.from({ length: x.max }, (_, n) => (
                    <i key={n} className={n < x.quedan ? 'libre' : ''}
                      onClick={i && acc.esDm ? () => acc.espacios(i.id, x.nivel, n < x.quedan ? x.max - n : x.max - n - 1) : undefined} />
                  ))}
                </span>
              ))}
            </div>
          )}
          <div className="tc-f-conjuros">
            {(c.lanzador?.conjuros ?? []).filter((h) => !h.conjuro?.soloAccion).map((h) => <span key={h.id} title={`${h.nombre} · ${h.conjuro?.nivel ? `nivel ${h.conjuro.nivel}` : 'truco'}`}><IconoRasgo h={h} tam={30} /></span>)}
          </div>
        </section>
      )}
    </article>
  );
}

