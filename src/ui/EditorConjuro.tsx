// El creador de hechizos: crear uno que no esté en el compendio o cambiar cualquiera de la ficha. A la izquierda se
// enciende lo que hace (ataque, salvación, curación, efecto…), todo a la vez si hace falta; a la derecha se ve en
// vivo lo que pasará al lanzarlo, paso a paso. Los números del personaje (CD, ataque, modificador) salen solos.
// La lógica está en domain/creadorConjuro.ts: aquí solo se pinta y se elige.

import { textoEnPies } from '../domain/distancias';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cargarCompendio } from '../data/compendio';
import { CONDICIONES, TIPOS_DANO } from '../domain/catalogo';
import type { EntradaConjuro } from '../domain/compendio';
import {
  A_ELEGIR, ALCANCES, conMecanica, danos, DURACIONES, duracionDe, escalera, ESCUELAS, fijarAtaque, fijarCura, fijarDirecto, fijarDuracion, fijarEfecto, fijarSalvacion, nuevoConjuro,
  PLANTILLAS, sumarDado, terminarConjuro, tiempoDe, tieneCura, TIEMPOS, TIPOS_ELEMENTALES,
} from '../domain/creadorConjuro';
import { CASEROS, parsearFormula } from '../domain/dados';
import { camposHabilidadCambiados, CARACTERISTICAS_SALV, formulaConMod, nombreCar, tipoAccion, validarHabilidad, type BonosConjuro, type FaseDano } from '../domain/habilidades';
import { hoja } from '../domain/hoja';
import { bonosDeHoja, hechizoResuelto, textoComponentes } from '../domain/lanzamiento';
import { conSigno, primerNombre } from '../domain/reglas';
import type { Caracteristica, DatosConjuro, HabilidadPj, ObjetivosConjuro, Personaje, SalvacionHab, TiradaHab } from '../domain/tipos';
import { textoDuracion } from '../domain/uso';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { useCerrarSinPerder } from './preguntar';
import { CamposDuracion, EditorModificadores } from './camposEditor';
import { IconoAccion } from './IconoAccion';
import { UI } from './iconos';
import { IconoLinea, LINEA } from './iconosFicha';
import { DADOS } from './iconosJuego';
import { Esquinas, Icono } from './piezas';
import { EditorEfectos, SelectorCritico, SelectorModoFijo, SelectorRango } from './CombateEditor';
import { Imagen } from './Imagen';
import { EntradaNumero } from './EntradaNumero';
import { norm, sinAcentos } from '../domain/texto';
import { useAbrirImagen } from './archivoImagen';

const NIVELES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
const CARAS = [4, 6, 8, 10, 12] as const;
const COLOR_FASE: Record<FaseDano, string> = { ataque: '#e2a14a', salvacion: '#e0534d', directo: '#b874ff' };
const SUPERA = ['mitad de daño', 'no le afecta'];
const CONDICIONES_FALLO = ['apresado', 'asustado', 'aturdido', 'cegado', 'derribado', 'envenenado', 'hechizado', 'paralizado'];
const OBJETIVOS: { id: ObjetivosConjuro['tipo']; titulo: string; ayuda: string; d: string; linea?: boolean }[] = [
  { id: 'yo', titulo: 'Yo', ayuda: 'Solo sobre quien lo lanza', d: UI.persona },
  { id: 'aliado', titulo: 'Aliados', ayuda: 'Se eligen al lanzarlo y la app lo aplica', d: LINEA.corazon, linea: true },
  { id: 'enemigo', titulo: 'Enemigos', ayuda: 'El resultado queda en la tarjeta', d: UI.calavera },
  { id: 'punto', titulo: 'Zona', ayuda: 'A quien esté dentro; se marcan los aliados', d: LINEA.llama, linea: true },
];

/** Un grupo de chips de los que se elige uno. */
function Elegir<T extends string | number>({ opciones, valor, onCambio, texto, etiqueta }: { opciones: readonly T[]; valor: T | undefined; onCambio: (v: T) => void; texto?: (v: T) => ReactNode; etiqueta: string }) {
  return (
    <div className="ec-chips" role="radiogroup" aria-label={etiqueta}>
      {opciones.map((o) => <button key={String(o)} type="button" role="radio" aria-checked={valor === o} className={valor === o ? 'on' : ''} onClick={() => onCambio(o)}>{texto ? texto(o) : o}</button>)}
    </div>
  );
}

function Interruptor({ on, onCambio, texto, ayuda }: { on: boolean; onCambio: (v: boolean) => void; texto: string; ayuda?: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} className={`ec-sw ${on ? 'on' : ''}`} title={ayuda} onClick={() => onCambio(!on)}>
      <i aria-hidden="true" />{texto}
    </button>
  );
}

function Fila({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return <div className="ec-fila"><span className="ec-k">{etiqueta}</span><div className="ec-v">{children}</div></div>;
}

/** Una tarjeta de lo que hace el hechizo: se enciende de un clic y despliega lo suyo. */
function Paso({ on, onCambio, color, icono, titulo, ayuda, bloqueo, children }: {
  on: boolean; onCambio: (v: boolean) => void; color: string; icono: ReactNode; titulo: string; ayuda: string; bloqueo?: string; children?: ReactNode;
}) {
  return (
    <section className={`ec-paso ${on ? 'on' : ''}`} style={{ '--p': color } as CSSProperties}>
      <button type="button" role="switch" aria-checked={on} className="ec-paso-cab" disabled={!!bloqueo} title={bloqueo} onClick={() => onCambio(!on)}>
        <span className="ec-paso-ic" aria-hidden="true">{icono}</span>
        <span className="ec-paso-txt"><b>{titulo}</b><small>{bloqueo ?? ayuda}</small></span>
        <i className="ec-sw-i" aria-hidden="true" />
      </button>
      {on && children && <div className="ec-paso-cuerpo">{children}</div>}
    </section>
  );
}

/** Dados que se escriben o se tocan: cada toque suma uno. */
function CampoDados({ valor, onCambio, etiqueta, placeholder }: { valor: string; onCambio: (v: string) => void; etiqueta: string; placeholder?: string }) {
  const mal = !!valor.trim() && !parsearFormula(valor, CASEROS);
  return (
    <span className="ec-dados">
      <input value={valor} aria-label={etiqueta} aria-invalid={mal} placeholder={placeholder ?? '2d6'} title="Dados de D&D o caseros: 8d6, 2d4+2, 1d15…" onChange={(e) => onCambio(e.target.value.replace(/\s+/g, ''))} />
      {CARAS.map((c) => (
        <button key={c} type="button" title={`Sumar 1d${c}`} aria-label={`Sumar 1d${c} a ${etiqueta}`} onClick={() => onCambio(sumarDado(valor, c))}>
          <Icono d={DADOS[`d${c}`]} size={18} /><small>{c}</small>
        </button>
      ))}
    </span>
  );
}

/** Las filas de daño de un paso: dados, tipo y si suma el modificador. */
function FilasDano({ h, fase, bonos, onCambio }: { h: HabilidadPj; fase: FaseDano; bonos: BonosConjuro; onCambio: (h: HabilidadPj) => void }) {
  const tiradas = h.tiradas ?? [];
  const filas = danos(h, fase);
  const fijar = (t: TiradaHab, c: Partial<TiradaHab>) => onCambio({ ...h, tiradas: tiradas.map((x) => (x === t ? { ...x, ...c } : x)) });
  const elegirTipo = (t: TiradaHab, v: string) => {
    const conLista = v === A_ELEGIR && !h.conjuro?.elige;
    const siguiente = { ...h, tiradas: tiradas.map((x) => (x === t ? { ...x, etiqueta: v || undefined } : x)) };
    onCambio(conLista ? { ...siguiente, conjuro: { nivel: 1, ...h.conjuro, elige: { titulo: 'Tipo de daño', opciones: TIPOS_ELEMENTALES } } } : siguiente);
  };
  return (
    <div className="ec-danos">
      {filas.map((t, i) => (
        <div key={i} className="ec-dano">
          <CampoDados valor={t.formula} etiqueta={`Dados de daño ${i + 1}`} onCambio={(formula) => fijar(t, { formula })} />
          <select aria-label="Tipo de daño" value={t.etiqueta ?? ''} onChange={(e) => elegirTipo(t, e.target.value)}>
            <option value="">Sin tipo</option>
            {TIPOS_DANO.map((x) => <option key={x} value={x}>{x}</option>)}
            <option value={A_ELEGIR}>A elegir al lanzarlo</option>
            {t.etiqueta && t.etiqueta !== A_ELEGIR && !TIPOS_DANO.includes(t.etiqueta) && <option value={t.etiqueta}>{t.etiqueta}</option>}
          </select>
          <Interruptor on={!!t.modConjuros} onCambio={(v) => fijar(t, { modConjuros: v || undefined })} texto={`+ mod.${bonos.mod != null ? ` (${conSigno(bonos.mod)})` : ''}`} ayuda="Suma tu modificador de lanzamiento al daño" />
          {/* Solo el daño de un ataque puede ser crítico */}
          {fase === 'ataque' && (
            <span className="ec-dano-crit"><small>Crítico</small><SelectorCritico valor={t.critDano} base={t.formula} onCambio={(critDano) => fijar(t, { critDano })} /></span>
          )}
          {!!h.conjuro?.nivel && !!h.conjuro.porNivel?.trim() && <Interruptor on={!t.sinEscala} onCambio={(v) => fijar(t, { sinEscala: v ? undefined : true })} texto="Sube de nivel" ayuda="Este daño suma los dados de «A más nivel»" />}
          <button type="button" className="ibtn" aria-label="Quitar este daño" title="Quitar este daño" onClick={() => onCambio(conMecanica({ ...h, tiradas: tiradas.filter((x) => x !== t) }))}><Icono d={UI.cruz} /></button>
        </div>
      ))}
      <button
        type="button" className="ec-mas"
        onClick={() => onCambio(conMecanica({ ...h, tiradas: [...tiradas, { tipo: 'dano', formula: '', ...(fase === 'directo' ? {} : { fase }), ...(tiradas.some((x) => x.tipo === 'dano') ? { sinEscala: true } : {}) }] }))}
      >
        <Icono d={UI.mas} size={13} />{filas.length ? 'Otro tipo de daño' : 'Añadir daño'}
      </button>
    </div>
  );
}

/** Lo que se ve a la derecha: lo que pasará al lanzarlo, paso a paso. */
function VistaPrevia({ h, p, bonos }: { h: HabilidadPj; p: Personaje; bonos: BonosConjuro }) {
  const c = h.conjuro;
  const nivel = c?.nivel ?? 1;
  const tiempo = tiempoDe(h.coste);
  const accion = tipoAccion(tiempo);
  const dur = duracionDe(c);
  const s = h.salvacion;
  const cd = s?.cdConjuros ? bonos.cd : s?.cd;
  const ataque = h.tiradas?.find((t) => t.tipo === 'ataque');
  const textoDano = (fase: FaseDano) => danos(h, fase).filter((t) => t.formula).map((t) => `${formulaConMod(t, bonos)}${t.etiqueta && t.etiqueta !== A_ELEGIR ? ` ${t.etiqueta}` : t.etiqueta ? ' a elegir' : ''}`).join(' + ');
  const danoAtaque = textoDano('ataque'), danoSalv = textoDano('salvacion'), danoDirecto = textoDano('directo');
  const curas = h.tiradas?.filter((t) => t.tipo === 'curacion' && t.formula) ?? [];
  const nAtaques = c?.ataques?.base ?? 1;
  const hace = !!ataque || !!s || !!danoDirecto || tieneCura(h) || !!c?.efecto || !!c?.quita;
  const atk = ataque?.bonoConjuros ? bonos.ataque ?? 0 : Number(ataque?.formula.match(/[+-]\d+$/)?.[0] ?? 0);
  return (
    <aside className="ec-vista" aria-label="Vista previa del conjuro" style={{ '--c': p.color, '--t': '#b874ff' } as CSSProperties}>
      <h3>Así saldrá al lanzarlo</h3>
      <article className="tj hab lanz ec-tj">
        <div className="tj-hab-nombre">
          {h.iconoUrl && <span className="tj-hab-ic"><img src={h.iconoUrl} alt="" /></span>}
          <h3>{h.nombre.trim() || 'Sin nombre'}{c?.concentracion && <span className="conc" title="Concentración"> ◆</span>}</h3>
        </div>
        <p className="ec-sub">
          {accion && <IconoAccion tipo={accion} tam={16} />}
          {[nivel ? `Nivel ${nivel}` : 'Truco', c?.escuela, tiempo].filter(Boolean).join(' · ')}{c?.ritual ? ' · ritual' : ''}{c?.innato ? ' · innato' : ''}
        </p>
        {(c?.alcance || textoComponentes(c?.componentes) || dur) && (
          <p className="ec-sub tenue">{[c?.alcance && textoEnPies(c.alcance), textoComponentes(c?.componentes), dur && textoDuracion(dur)].filter(Boolean).join(' · ')}</p>
        )}
        <ol className="ec-flujo">
          {ataque && (
            <li style={{ '--p': COLOR_FASE.ataque } as CSSProperties}>
              <b>{nAtaques > 1 || c?.ataques?.porTramo ? `${nAtaques}${c?.ataques?.porTramo ? '+' : ''} ataques` : 'Tirada de ataque'} {conSigno(atk)}</b>
              <small>El d20 sale en el registro</small>
              {danoAtaque && <span className="ec-boton"><Icono d={DADOS.d6} size={14} />Tirar daño · {danoAtaque}</span>}
            </li>
          )}
          {s && (
            <li style={{ '--p': COLOR_FASE.salvacion } as CSSProperties}>
              <b>Salvación de {nombreCar(s.car)} · CD {cd ?? '?'}</b>
              {ataque && s.soloSiImpacta && <small>Solo si el ataque impacta</small>}
              {s.alFallar?.trim() && <small><em>Si la falla:</em> {s.alFallar}</small>}
              {s.exito?.trim() && <small><em>Si la supera:</em> {s.exito}</small>}
              {danoSalv && <span className="ec-boton"><Icono d={DADOS.d6} size={14} />Tirar daño · {danoSalv}</span>}
            </li>
          )}
          {danoDirecto && (
            <li style={{ '--p': COLOR_FASE.directo } as CSSProperties}>
              <b>Acierta sin tirar</b>
              <span className="ec-boton"><Icono d={DADOS.d6} size={14} />Tirar daño · {danoDirecto}</span>
            </li>
          )}
          {tieneCura(h) && (
            <li style={{ '--p': '#9cc95e' } as CSSProperties}>
              <b>Cura {[...curas.map((t) => formulaConMod(t, bonos)), c?.curaFija ? `${c.curaFija.base} PV` : ''].filter(Boolean).join(' + ')}</b>
              <small>{c?.curaFija?.soloCaidos ? 'Solo a quien está caído' : 'Se aplica sola a los objetivos'}</small>
            </li>
          )}
          {c?.efecto && (
            <li style={{ '--p': '#8fc3ff' } as CSSProperties}>
              <b>Efecto: {c.efecto.nombre || h.nombre || 'sin nombre'}</b>
              <small>{c.efecto.modificadores.length ? `Cambia la hoja durante ${textoDuracion(c.efecto.duracion)}` : `Dura ${textoDuracion(c.efecto.duracion)}: añade qué cambia`}</small>
            </li>
          )}
          {c?.quita && (
            <li style={{ '--p': '#5fc9b8' } as CSSProperties}>
              <b>Quita {[...c.quita.condiciones, c.quita.agotamiento ? 'un nivel de agotamiento' : ''].filter(Boolean).join(', ') || 'una condición'}</b>
            </li>
          )}
          {!hace && <li className="ec-nada"><b>Solo se lee</b><small>Enciende a la izquierda lo que hace</small></li>}
        </ol>
        {h.descripcion?.trim() && <p className="tj-texto cortado ec-texto">{h.descripcion}</p>}
        {c?.pendiente?.trim() && <p className="tj-nota pendiente"><b>Para la mesa:</b> {c.pendiente}</p>}
      </article>
      <p className="ec-sello">
        <IconoLinea d={LINEA.check} size={14} />
        {primerNombre(p.nombre)}: {bonos.cd != null ? `CD ${bonos.cd}, ataque ${conSigno(bonos.ataque ?? 0)}. Cambian solos si sube de nivel.` : 'no lanza conjuros: usa CD y bonos fijos, o elige su clase.'}
      </p>
    </aside>
  );
}

/** Elegir un icono: los del compendio, uno propio o ninguno. */
function PanelIconos({ actual, onElegir, onCerrar }: { actual?: string; onElegir: (url: string | undefined) => void; onCerrar: () => void }) {
  const abrirImagen = useAbrirImagen();
  const [lista, setLista] = useState<{ nombre: string; url: string }[] | null>(null);
  const [q, setQ] = useState('');
  const fichero = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let vivo = true;
    void cargarCompendio().then((l) => {
      // El mismo conjuro de 2014 y de 2024 comparte dibujo: uno por imagen, que se encuentra por cualquiera de sus nombres
      const nombres = new Map<string, Set<string>>();
      for (const x of l) if (x.categoria === 'conjuro' && x.iconoUrl) nombres.set(x.iconoUrl, (nombres.get(x.iconoUrl) ?? new Set()).add(x.nombre));
      if (vivo) setLista([...nombres].map(([url, n]) => ({ nombre: [...n].join(' · '), url })));
    }).catch(() => { if (vivo) setLista([]); });
    return () => { vivo = false; };
  }, []);
  const texto = norm(q);
  const visibles = (lista ?? []).filter((x) => !texto || sinAcentos(x.nombre).includes(texto));
  return (
    <div className="ec-iconos" role="dialog" aria-label="Elegir icono">
      <header>
        <label className="ec-buscar"><Icono d={UI.lupa} size={14} /><input autoFocus value={q} placeholder="Buscar icono por conjuro…" aria-label="Buscar icono" onChange={(e) => setQ(e.target.value)} /></label>
        <button type="button" className="ec-mas" onClick={() => fichero.current?.click()}><Icono d={UI.camara} size={13} />Subir imagen</button>
        <input ref={fichero} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; const url = f && await abrirImagen(f, 256); if (url) onElegir(url); }} />
        <button type="button" className="ec-mas" disabled={!actual} onClick={() => onElegir(undefined)}>Sin icono</button>
        <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
      </header>
      <div className="ec-iconos-lista">
        {!lista && <p>Cargando…</p>}
        {visibles.map((x) => (
          <button key={x.url} type="button" title={x.nombre} aria-label={x.nombre} className={actual === x.url ? 'on' : ''} onClick={() => onElegir(x.url)}><img src={x.url} alt="" loading="lazy" /></button>
        ))}
        {lista && !visibles.length && <p>Nada coincide.</p>}
      </div>
    </div>
  );
}

export function EditorConjuro({ p, h, onHecho }: { p: Personaje; h?: HabilidadPj; onHecho: (id?: string) => void }) {
  const { estado, guardarHabilidad, borrarHabilidad } = useCofre();
  const avisar = useAvisar();
  const esNuevo = !h?.id;
  const [b, setB] = useState<HabilidadPj>(() => {
    if (!h) return nuevoConjuro();
    const base = nuevoConjuro();
    return esNuevo ? { ...base, ...h, conjuro: { ...base.conjuro!, ...h.conjuro } } : { ...h, conjuro: h.conjuro ?? { nivel: 1 } };
  });
  const [inicial] = useState(b);
  const [iconos, setIconos] = useState(false);
  const [efectosAbiertos, setEfectosAbiertos] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const [mirado, setMirado] = useState(false);
  const bonos = useMemo(() => bonosDeHoja(hoja(estado, p), h), [estado, p, h]);
  const cerrar = useCerrarSinPerder(b, () => onHecho());
  useEscape(() => { if (iconos) setIconos(false); else cerrar(); });
  const nombre = useRef<HTMLInputElement>(null);
  useEffect(() => { if (esNuevo) nombre.current?.focus(); }, [esNuevo]);

  // Un conjuro del compendio de antes de que tuviera todos sus datos los recupera al editarlo
  useEffect(() => {
    if (!h?.compendioId || (h.conjuro?.tipo && h.conjuro.alcance)) return;
    let vivo = true;
    void cargarCompendio().then((l) => {
      const x = l.find((y) => y.id === h.compendioId) as EntradaConjuro | undefined;
      if (vivo && x) setB((a) => { const r = hechizoResuelto(a, x); return { ...r, conjuro: { ...r.conjuro!, alcance: r.conjuro?.alcance ?? x.alcance } }; });
    }).catch(() => { /* se edita con lo que hay */ });
    return () => { vivo = false; };
  }, [h?.compendioId, h?.conjuro?.tipo, h?.conjuro?.alcance]);

  const c: DatosConjuro = b.conjuro ?? { nivel: 1 };
  const fijarC = (x: Partial<DatosConjuro>) => setB((a) => ({ ...a, conjuro: { nivel: 1, ...a.conjuro, ...x } }));
  const quitarC = (k: keyof DatosConjuro) => setB((a) => { const { [k]: _q, ...r } = a.conjuro ?? { nivel: 1 }; return { ...a, conjuro: r as DatosConjuro }; });
  const fijarS = (x: Partial<SalvacionHab>) => setB((a) => ({ ...a, salvacion: { ...a.salvacion!, ...x } }));
  const objetivos: ObjetivosConjuro = c.objetivos ?? { tipo: 'yo', base: 1 };
  const fijarO = (x: Partial<ObjetivosConjuro>) => fijarC({ objetivos: { ...objetivos, ...x } });

  const tiradas = b.tiradas ?? [];
  const ataque = tiradas.find((t) => t.tipo === 'ataque');
  const cura = tiradas.find((t) => t.tipo === 'curacion');
  const fijarTirada = (t: TiradaHab | undefined, x: Partial<TiradaHab>) => { if (t) setB((a) => ({ ...a, tiradas: (a.tiradas ?? []).map((y) => (y === t ? { ...y, ...x } : y)) })); };
  const dur = duracionDe(c);
  const durEnChips = DURACIONES.find((d) => JSON.stringify(d.duracion) === JSON.stringify(dur));
  const [durLibre, setDurLibre] = useState(false);
  const libre = durLibre || !durEnChips;
  const conDirecto = !ataque && !b.salvacion && danos(b, 'directo').length > 0;
  const escala = escalera(b);
  const tiempo = tiempoDe(b.coste);

  const terminado = useMemo(() => terminarConjuro(b), [b]);
  const motivo = validarHabilidad(terminado);

  const guardar = () => {
    setMirado(true);
    if (motivo) { avisar(motivo, true); return; }
    const id = b.id || `h-${crypto.randomUUID().slice(0, 8)}`;
    // Uno que ya existe guarda solo lo tocado: no pisa los usos ni lo que otro cambie mientras está abierto
    const campos = esNuevo ? undefined : camposHabilidadCambiados(terminarConjuro(inicial), terminado);
    if (campos && !campos.length) { onHecho(id); return; }
    const m = guardarHabilidad(p.id, { ...terminado, id }, campos);
    if (m) { avisar(m, true); return; }
    avisar(esNuevo ? `${terminado.nombre}: en el libro de ${primerNombre(p.nombre)}` : `${terminado.nombre}: guardado`);
    onHecho(id);
  };

  return (
    <Capa>
      <div className="velo" onClick={cerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="ec-t" className="panel ec">
        <Esquinas />
        <header className="ec-cab">
          <button type="button" className={`ec-icono ${b.iconoUrl ? 'con' : ''}`} title="Elegir icono" aria-label="Elegir icono" aria-expanded={iconos} onClick={() => setIconos((x) => !x)}>
            <Imagen src={b.iconoUrl} alt="" siFalla={<><Icono d={UI.camara} size={22} /><small>Icono</small></>} />
          </button>
          <div className="ec-titulo">
            <h2 id="ec-t" className="sr-only">{esNuevo ? 'Crear conjuro' : `Editar ${h?.nombre}`}</h2>
            <input ref={nombre} className="ec-nombre" value={b.nombre} maxLength={80} placeholder="Nombre del conjuro" aria-label="Nombre del conjuro" aria-invalid={mirado && !b.nombre.trim()} onChange={(e) => setB((a) => ({ ...a, nombre: e.target.value }))} />
            <div className="ec-niveles" role="radiogroup" aria-label="Nivel del conjuro">
              {NIVELES.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={c.nivel === n} className={c.nivel === n ? 'on' : ''} title={n ? `Nivel ${n}` : 'Truco'} onClick={() => fijarC({ nivel: n })}>{n || 'T'}</button>
              ))}
              <span>{c.nivel ? `Nivel ${c.nivel}` : 'Truco: no gasta espacios'}</span>
            </div>
          </div>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={cerrar}><Icono d={UI.cruz} /></button>
        </header>
        {iconos && <PanelIconos actual={b.iconoUrl} onCerrar={() => setIconos(false)} onElegir={(iconoUrl) => { setB((a) => { const { iconoUrl: _i, ...r } = a; return iconoUrl ? { ...r, iconoUrl } : r; }); setIconos(false); }} />}

        <div className="ec-cuerpo">
          <div className="ec-form">
            {esNuevo && (
              <div className="ec-plantillas" role="group" aria-label="Plantillas">
                <span className="ec-k">Empieza por</span>
                <div>
                  {PLANTILLAS.map((x) => (
                    <button key={x.id} type="button" title={x.ayuda} onClick={() => setB((a) => x.aplicar(a, bonos))}><b>{x.titulo}</b><small>{x.ayuda}</small></button>
                  ))}
                </div>
              </div>
            )}

            <h3 className="ec-h">¿Qué hace?<small>Enciende lo que necesite, también varias cosas a la vez</small></h3>
            <div className="ec-pasos">
              <Paso
                on={!!ataque} onCambio={(v) => setB((a) => fijarAtaque(a, v, bonos))} color={COLOR_FASE.ataque} icono={<Icono d={DADOS.d20} size={22} />}
                titulo="Tirada de ataque" ayuda="Quien lo lanza tira el d20; luego, un botón de daño (doble si es crítico)"
              >
                <Fila etiqueta="Bono">
                  <Elegir
                    etiqueta="Bono de ataque" opciones={['mio', 'fijo'] as const} valor={ataque?.bonoConjuros ? 'mio' : 'fijo'}
                    texto={(v) => (v === 'mio' ? `Mi ataque de conjuros${bonos.ataque != null ? ` (${conSigno(bonos.ataque)})` : ''}` : 'Fijo')}
                    onCambio={(v) => fijarTirada(ataque, v === 'mio' ? { bonoConjuros: true, formula: '1d20' } : { bonoConjuros: undefined, formula: '1d20+5' })}
                  />
                  {!ataque?.bonoConjuros && (
                    <EntradaNumero
                      className="ec-num" aria-label="Bono fijo" value={Number(ataque?.formula.match(/[+-]\d+$/)?.[0] ?? 0)}
                      onChange={(e) => { const n = Math.floor(Number(e.target.value) || 0); fijarTirada(ataque, { formula: `1d20${n ? (n > 0 ? `+${n}` : n) : ''}` }); }}
                    />
                  )}
                </Fila>
                <Fila etiqueta="Tiradas">
                  <EntradaNumero className="ec-num" min={1} max={20} aria-label="Ataques por lanzamiento" value={c.ataques?.base ?? 1} onChange={(e) => {
                    const base = Math.max(1, Math.floor(Number(e.target.value) || 1));
                    if (base === 1 && !c.ataques?.porTramo && !c.ataques?.escala) quitarC('ataques'); else fijarC({ ataques: { ...c.ataques, base } });
                  }} />
                  <span className="ec-nota">por lanzamiento</span>
                  {c.nivel > 0 ? (
                    <Interruptor on={!!c.ataques?.escala} texto="+1 por nivel de más" onCambio={(v) => { const { escala: _e, ...r } = c.ataques ?? { base: 1 }; fijarC({ ataques: v ? { ...r, escala: { suma: 1 } } : r }); }} />
                  ) : (
                    <Interruptor on={!!c.ataques?.porTramo} texto="Más a nivel 5, 11 y 17" onCambio={(v) => { const { porTramo: _t, ...r } = c.ataques ?? { base: 1 }; fijarC({ ataques: v ? { ...r, porTramo: true } : r }); }} />
                  )}
                </Fila>
                <Fila etiqueta="Crítico">
                  <SelectorRango valor={ataque?.critMin} onCambio={(critMin) => fijarTirada(ataque, { critMin })} />
                </Fila>
                <Fila etiqueta="Se tira">
                  <SelectorModoFijo valor={ataque?.modo} etiqueta="Ataque" onCambio={(modo) => fijarTirada(ataque, { modo })} />
                </Fila>
                <FilasDano h={b} fase="ataque" bonos={bonos} onCambio={setB} />
              </Paso>

              <Paso
                on={!!b.salvacion} onCambio={(v) => setB((a) => fijarSalvacion(a, v, bonos))} color={COLOR_FASE.salvacion} icono={<IconoLinea d={LINEA.escudo} size={22} />}
                titulo="Tirada de salvación" ayuda="El registro enseña la CD y qué pasa; el daño, con un botón"
              >
                {b.salvacion && (
                  <>
                    <div className="ec-cars" role="radiogroup" aria-label="Característica de la salvación">
                      {CARACTERISTICAS_SALV.map((x) => (
                        <button key={x.id} type="button" role="radio" aria-checked={b.salvacion?.car === x.id} title={x.texto} className={b.salvacion?.car === x.id ? 'on' : ''} onClick={() => fijarS({ car: x.id as Caracteristica })}>
                          {x.id.toUpperCase()}
                        </button>
                      ))}
                    </div>
                    <Fila etiqueta="CD">
                      <Elegir
                        etiqueta="CD" opciones={['mia', 'fija'] as const} valor={b.salvacion.cdConjuros ? 'mia' : 'fija'}
                        texto={(v) => (v === 'mia' ? `Mi CD de conjuros${bonos.cd != null ? ` (${bonos.cd})` : ''}` : 'Fija')}
                        onCambio={(v) => fijarS(v === 'mia' ? { cdConjuros: true } : { cdConjuros: undefined, cd: b.salvacion?.cd ?? bonos.cd ?? 13 })}
                      />
                      {!b.salvacion.cdConjuros && <EntradaNumero className="ec-num" min={1} max={40} aria-label="CD fija" value={b.salvacion.cd ?? ''} onChange={(e) => fijarS({ cd: e.target.value === '' ? undefined : Math.floor(Number(e.target.value)) })} />}
                    </Fila>
                    {ataque && (
                      <Fila etiqueta="Cuándo">
                        <Elegir etiqueta="Cuándo se salva" opciones={['siempre', 'impacta'] as const} valor={b.salvacion.soloSiImpacta ? 'impacta' : 'siempre'} texto={(v) => (v === 'siempre' ? 'Siempre, tras el ataque' : 'Solo si el ataque impacta')} onCambio={(v) => fijarS({ soloSiImpacta: v === 'impacta' || undefined })} />
                      </Fila>
                    )}
                    <Fila etiqueta="Si la falla">
                      <input className="ec-texto-in" value={b.salvacion.alFallar ?? ''} maxLength={160} placeholder="Queda apresado 1 minuto, cae derribado…" aria-label="Qué pasa si la falla" onChange={(e) => fijarS({ alFallar: e.target.value })} />
                      <div className="ec-chips peque">
                        {CONDICIONES_FALLO.map((x) => <button key={x} type="button" onClick={() => fijarS({ alFallar: `queda ${x}` })}>{x}</button>)}
                      </div>
                    </Fila>
                    <Fila etiqueta="Si la supera">
                      <Elegir etiqueta="Si la supera" opciones={SUPERA} valor={b.salvacion.exito} onCambio={(exito) => fijarS({ exito })} />
                      <input className="ec-texto-in" value={SUPERA.includes(b.salvacion.exito ?? '') ? '' : b.salvacion.exito ?? ''} maxLength={120} placeholder="Otro: no se aleja, solo 1 ronda…" aria-label="Qué pasa si la supera" onChange={(e) => fijarS({ exito: e.target.value })} />
                    </Fila>
                    <FilasDano h={b} fase="salvacion" bonos={bonos} onCambio={setB} />
                  </>
                )}
              </Paso>

              <Paso
                on={conDirecto} onCambio={(v) => setB((a) => fijarDirecto(a, v))} color={COLOR_FASE.directo} icono={<IconoLinea d={LINEA.rayo} size={22} />}
                titulo="Daño que siempre acierta" ayuda="Sin ataque ni salvación, como Proyectil mágico" bloqueo={ataque || b.salvacion ? 'Solo sin ataque ni salvación: su daño va en esos pasos' : undefined}
              >
                <FilasDano h={b} fase="directo" bonos={bonos} onCambio={setB} />
              </Paso>

              <Paso on={tieneCura(b)} onCambio={(v) => setB((a) => fijarCura(a, v))} color="#9cc95e" icono={<IconoLinea d={LINEA.corazon} size={22} />} titulo="Curación" ayuda="Se tira y se aplica sola a los aliados elegidos">
                <Fila etiqueta="Dados">
                  {cura ? (
                    <>
                      <CampoDados valor={cura.formula} etiqueta="Dados de curación" placeholder="1d8" onCambio={(formula) => fijarTirada(cura, { formula })} />
                      <Interruptor on={!!cura.modConjuros} onCambio={(v) => fijarTirada(cura, { modConjuros: v || undefined })} texto={`+ mod.${bonos.mod != null ? ` (${conSigno(bonos.mod)})` : ''}`} />
                    </>
                  ) : <button type="button" className="ec-mas" onClick={() => setB((a) => conMecanica({ ...a, tiradas: [...(a.tiradas ?? []), { tipo: 'curacion', formula: '1d8', modConjuros: true }] }))}><Icono d={UI.mas} size={13} />Añadir dados</button>}
                </Fila>
                <Fila etiqueta="PV fijos">
                  <EntradaNumero className="ec-num" min={0} aria-label="PV fijos" value={c.curaFija?.base || ''} placeholder="0" onChange={(e) => {
                    const base = Math.floor(Number(e.target.value) || 0);
                    if (base > 0) fijarC({ curaFija: { ...c.curaFija, base } }); else quitarC('curaFija');
                  }} />
                  {c.curaFija && <Interruptor on={!!c.curaFija.soloCaidos} texto="Solo a caídos" onCambio={(v) => fijarC({ curaFija: { ...c.curaFija!, soloCaidos: v || undefined } })} />}
                </Fila>
              </Paso>

              <Paso on={!!c.efecto} onCambio={(v) => setB((a) => fijarEfecto(a, v))} color="#8fc3ff" icono={<IconoLinea d={LINEA.chispas} size={22} />} titulo="Efecto en la hoja" ayuda="CA, resistencias, ventaja, PV temporales… Dura lo que diga y se quita solo">
                {c.efecto && (
                  <>
                    <Fila etiqueta="Nombre"><input className="ec-texto-in" value={c.efecto.nombre} placeholder={b.nombre || 'Nombre del efecto'} aria-label="Nombre del efecto" onChange={(e) => fijarC({ efecto: { ...c.efecto!, nombre: e.target.value } })} /></Fila>
                    <div className="ed-rejilla"><EditorModificadores lista={c.efecto.modificadores} onLista={(modificadores) => fijarC({ efecto: { ...c.efecto!, modificadores } })} ayuda="Qué cambia mientras dura: se aplica solo a los objetivos y, si va a enemigos, a quien lo lanza." /></div>
                    <Fila etiqueta="PV temp.">
                      <CampoDados valor={c.efecto.pvTemporales?.formula ?? ''} etiqueta="Dados de PV temporales" placeholder="1d4" onCambio={(formula) => {
                        const { pvTemporales, ...r } = c.efecto!;
                        const pv = { ...pvTemporales, formula: formula || undefined };
                        fijarC({ efecto: pv.formula || pv.fijo ? { ...r, pvTemporales: pv } : r });
                      }} />
                      <EntradaNumero className="ec-num" min={0} aria-label="PV temporales fijos" value={c.efecto.pvTemporales?.fijo ?? ''} placeholder="+0" onChange={(e) => {
                        const { pvTemporales, ...r } = c.efecto!;
                        const pv = { ...pvTemporales, fijo: Math.floor(Number(e.target.value) || 0) || undefined };
                        fijarC({ efecto: pv.formula || pv.fijo ? { ...r, pvTemporales: pv } : r });
                      }} />
                    </Fila>
                    {c.efecto.modificadores.some((m) => m.objetivo === 'pvMax') && (
                      <Interruptor on={!!c.efecto.subePvActual} texto="También sube los PV actuales" onCambio={(v) => fijarC({ efecto: { ...c.efecto!, subePvActual: v || undefined } })} />
                    )}
                  </>
                )}
              </Paso>

              <Paso
                on={!!c.quita} onCambio={(v) => (v ? fijarC({ quita: { condiciones: [] } }) : quitarC('quita'))} color="#5fc9b8" icono={<IconoLinea d={LINEA.gota} size={22} />}
                titulo="Quita condiciones" ayuda="Al objetivo se le va la primera que tenga"
              >
                <div className="ec-chips peque">
                  {CONDICIONES.filter((x) => x !== 'agotamiento').map((x) => {
                    const on = !!c.quita?.condiciones.includes(x);
                    return <button key={x} type="button" role="checkbox" aria-checked={on} className={on ? 'on' : ''} onClick={() => fijarC({ quita: { ...c.quita, condiciones: on ? c.quita!.condiciones.filter((y) => y !== x) : [...(c.quita?.condiciones ?? []), x] } })}>{x}</button>;
                  })}
                </div>
                <Interruptor on={!!c.quita?.agotamiento} texto="Baja un nivel de agotamiento" onCambio={(v) => fijarC({ quita: { condiciones: c.quita?.condiciones ?? [], agotamiento: v || undefined } })} />
              </Paso>

              <Paso
                on={!!b.efectosAtaque?.length || efectosAbiertos} onCambio={(v) => { setEfectosAbiertos(v); if (!v) setB((a) => { const { efectosAtaque: _e, ...r } = a; return r; }); }}
                color="#e2a14a" icono={<span className="ec-ef-glifo" aria-hidden="true">✦</span>}
                titulo="Efectos adicionales" ayuda={ataque ? 'Veneno al impactar, derribo en un crítico… salen en el mensaje de cada ataque' : 'Salen en la tarjeta del lanzamiento, cada uno con su botón'}
              >
                <EditorEfectos lista={b.efectosAtaque} cdConjuros={bonos.cd} onCambio={(efectosAtaque) => setB((a) => { const { efectosAtaque: _e, ...r } = a; return efectosAtaque ? { ...r, efectosAtaque } : r; })} />
              </Paso>
            </div>

            {c.elige && (
              <div className="ec-bloque">
                <Fila etiqueta="A elegir">
                  <input className="ec-texto-in" value={c.elige.titulo} aria-label="Qué se elige al lanzarlo" onChange={(e) => fijarC({ elige: { ...c.elige!, titulo: e.target.value } })} />
                  <div className="ec-chips peque">
                    {[...new Set([...TIPOS_DANO, ...c.elige.opciones])].map((x) => {
                      const on = c.elige!.opciones.includes(x);
                      return <button key={x} type="button" role="checkbox" aria-checked={on} className={on ? 'on' : ''} onClick={() => fijarC({ elige: { ...c.elige!, opciones: on ? c.elige!.opciones.filter((y) => y !== x) : [...c.elige!.opciones, x] } })}>{x}</button>;
                    })}
                  </div>
                </Fila>
              </div>
            )}

            <h3 className="ec-h">A quién afecta</h3>
            <div className="ec-objetivos" role="radiogroup" aria-label="A quién afecta">
              {OBJETIVOS.map((o) => (
                <button key={o.id} type="button" role="radio" aria-checked={objetivos.tipo === o.id} className={objetivos.tipo === o.id ? 'on' : ''} onClick={() => fijarO({ tipo: o.id })}>
                  {o.linea ? <IconoLinea d={o.d} size={22} /> : <Icono d={o.d} size={22} />}
                  <b>{o.titulo}</b><small>{o.ayuda}</small>
                </button>
              ))}
            </div>
            {(objetivos.tipo === 'aliado' || objetivos.tipo === 'enemigo') && (
              <div className="ec-bloque">
                <Fila etiqueta="Cuántos">
                  <EntradaNumero className="ec-num" min={1} max={20} aria-label="Número de objetivos" value={objetivos.base} onChange={(e) => fijarO({ base: Math.max(1, Math.floor(Number(e.target.value) || 1)) })} />
                  {c.nivel > 0 && <Interruptor on={!!objetivos.escala} texto="+1 por nivel de más" onCambio={(v) => { const { escala: _e, ...r } = objetivos; fijarC({ objetivos: v ? { ...r, escala: { suma: 1 } } : r }); }} />}
                  {objetivos.tipo === 'aliado' && <Interruptor on={!!objetivos.excluyeLanzador} texto="No sobre uno mismo" onCambio={(v) => fijarO({ excluyeLanzador: v || undefined })} />}
                </Fila>
              </div>
            )}

            <h3 className="ec-h">Cómo se lanza</h3>
            <div className="ec-bloque">
              <Fila etiqueta="Tiempo">
                <Elegir
                  etiqueta="Tiempo de lanzamiento" opciones={TIEMPOS} valor={TIEMPOS.includes(tiempo) ? tiempo : undefined}
                  texto={(v) => { const a = tipoAccion(v); return a ? <span className="ec-ta"><IconoAccion tipo={a} tam={18} />{v}</span> : v; }}
                  onCambio={(v) => setB((a) => ({ ...a, coste: v }))}
                />
              </Fila>
              <Fila etiqueta="Alcance">
                <Elegir etiqueta="Alcance" opciones={ALCANCES} valor={ALCANCES.includes(c.alcance ?? '') ? c.alcance : undefined} onCambio={(alcance) => fijarC({ alcance })} />
                <input className="ec-corto" value={ALCANCES.includes(c.alcance ?? '') ? '' : c.alcance ?? ''} placeholder="Otro: 2 millas…" aria-label="Otro alcance" maxLength={40} onChange={(e) => fijarC({ alcance: e.target.value })} />
              </Fila>
              <Fila etiqueta="Dura">
                <Elegir
                  etiqueta="Duración" opciones={[...DURACIONES.map((d) => d.texto), 'Otra']} valor={libre ? 'Otra' : durEnChips?.texto}
                  onCambio={(t) => {
                    if (t === 'Otra') { setDurLibre(true); if (!dur) setB((a) => fijarDuracion(a, { tipo: 'tiempo', segundos: 2 * 3600 })); return; }
                    setDurLibre(false);
                    setB((a) => fijarDuracion(a, DURACIONES.find((d) => d.texto === t)?.duracion));
                  }}
                />
                {libre && dur && <div className="ec-dur-libre ed-rejilla"><CamposDuracion valor={dur} onCambio={(d) => setB((a) => fijarDuracion(a, d))} /></div>}
              </Fila>
              <Fila etiqueta="Componentes">
                <div className="ec-comps">
                  {(['v', 's', 'm'] as const).map((k) => {
                    const on = !!c.componentes?.[k];
                    return <button key={k} type="button" role="checkbox" aria-checked={on} className={on ? 'on' : ''} title={{ v: 'Verbal', s: 'Somático', m: 'Material' }[k]} onClick={() => fijarC({ componentes: { ...c.componentes, [k]: !on } })}>{k.toUpperCase()}</button>;
                  })}
                </div>
                {c.componentes?.m && <input className="ec-texto-in" value={c.componentes.material ?? ''} maxLength={120} placeholder="Polvo de rubí por valor de 50 po…" aria-label="Material" onChange={(e) => fijarC({ componentes: { ...c.componentes, material: e.target.value } })} />}
              </Fila>
              <Fila etiqueta="Además">
                <Interruptor on={!!c.concentracion} texto="Concentración" ayuda="Al lanzarlo acaba la anterior y queda en la ficha" onCambio={(v) => { fijarC({ concentracion: v || undefined, ...(c.efecto ? { efecto: { ...c.efecto, concentracion: v || undefined } } : {}), ...(v && !dur ? { duracion: { tipo: 'tiempo' as const, segundos: 60 } } : {}) }); }} />
                {c.nivel > 0 && <Interruptor on={!!c.ritual} texto="Ritual" ayuda="Al lanzarlo se ofrece hacerlo sin gastar espacio" onCambio={(v) => fijarC({ ritual: v || undefined })} />}
                <Interruptor on={!!c.innato} texto="Innato" ayuda="No gasta espacios: va por usos, o a voluntad si no pones ninguno" onCambio={(v) => fijarC({ innato: v || undefined })} />
                {c.innato && (
                  <>
                    <EntradaNumero className="ec-num" min={1} max={99} placeholder="∞" aria-label="Usos del innato" value={b.usosMax ?? ''} onChange={(e) => setB((a) => {
                      const { usos: _u, usosMax: _m, recarga: _r, ...r } = a;
                      const n = Math.floor(Number(e.target.value) || 0);
                      return n > 0 ? { ...r, usosMax: n, usos: n, recarga: a.recarga ?? 'Descanso largo' } : r;
                    })} />
                    {b.usosMax != null && <Elegir etiqueta="Recarga" opciones={['Descanso corto', 'Descanso largo']} valor={b.recarga} onCambio={(recarga) => setB((a) => ({ ...a, recarga }))} />}
                  </>
                )}
              </Fila>
              <Fila etiqueta="Escuela">
                <Elegir etiqueta="Escuela" opciones={ESCUELAS} valor={c.escuela} onCambio={(e) => (c.escuela === e ? quitarC('escuela') : fijarC({ escuela: e }))} />
              </Fila>
            </div>

            <h3 className="ec-h">A más nivel</h3>
            <div className="ec-bloque">
              {c.nivel === 0 ? (
                <Interruptor on={!!c.escalaTruco} texto="Sube con el nivel del personaje (5, 11 y 17)" onCambio={(v) => fijarC({ escalaTruco: v || undefined })} />
              ) : (
                <Fila etiqueta="Por nivel">
                  <CampoDados valor={c.porNivel ?? ''} etiqueta="Dados por nivel" placeholder="1d6" onCambio={(porNivel) => fijarC({ porNivel })} />
                  <span className="ec-nota">cada</span>
                  <EntradaNumero className="ec-num" min={1} max={9} aria-label="Cada cuántos niveles" value={c.porNivelCada ?? 1} onChange={(e) => { const n = Math.max(1, Math.floor(Number(e.target.value) || 1)); if (n === 1) quitarC('porNivelCada'); else fijarC({ porNivelCada: n }); }} />
                  <span className="ec-nota">nivel(es)</span>
                </Fila>
              )}
              {escala.length > 1 && (
                <ol className="ec-escala" aria-label="Dados por nivel">
                  {escala.map((x) => <li key={x.etiqueta}><small>{x.etiqueta}</small><b>{x.formula}</b></li>)}
                </ol>
              )}
            </div>

            <h3 className="ec-h">Texto</h3>
            <div className="ec-bloque">
              <textarea className="ec-desc" rows={5} value={b.descripcion ?? ''} maxLength={4000} placeholder="La descripción: sale en la tarjeta del registro, para leerla en la mesa." aria-label="Descripción" onChange={(e) => setB((a) => ({ ...a, descripcion: e.target.value }))} />
              <input className="ec-texto-in" value={c.pendiente ?? ''} maxLength={200} placeholder="Para la mesa (opcional): lo que la app no puede hacer sola, como mover al objetivo." aria-label="Nota para la mesa" onChange={(e) => fijarC({ pendiente: e.target.value })} />
            </div>
          </div>

          <VistaPrevia h={b} p={p} bonos={bonos} />
        </div>

        <footer className="ec-pie">
          {!esNuevo && (borrar ? (
            <span className="ec-borrar">
              ¿Borrar {h?.nombre}?
              <button type="button" className="btn sec peligro" onClick={() => { borrarHabilidad(p.id, h!.id); onHecho(); }}>Sí, borrar</button>
              <button type="button" className="btn sec" onClick={() => setBorrar(false)}>No</button>
            </span>
          ) : <button type="button" className="btn sec" onClick={() => setBorrar(true)}><Icono d={UI.papelera} size={15} />Borrar</button>)}
          <span className="ec-falta" role="status">{motivo}</span>
          <button type="button" className="btn sec" onClick={() => onHecho()}>Cancelar</button>
          <button type="button" className="btn pri" aria-disabled={!!motivo} onClick={guardar}>{esNuevo ? 'Crear conjuro' : 'Guardar cambios'}</button>
        </footer>
      </section>
    </Capa>
  );
}
