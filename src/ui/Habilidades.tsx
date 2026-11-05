// Rasgos y habilidades de un personaje (raza, clase, subclase, dote, origen, conjuros, homebrew) en un solo
// apartado. Cada uno se pliega a una línea con su nombre y su tipo; el ojo lo manda al registro como tarjeta
// (con su salvación o sus botones de tirada) y el dado tira directamente. Lo plegado o desplegado lo recuerda
// cada navegador.

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { esConjuro, formulaLanzada, opcionesDe, type OpcionLanzamiento } from '../domain/conjuros';
import { CASEROS, crearTirada, estiloDe, parsearFormula, QUIEN_DM } from '../domain/dados';
import { describirMod } from '../domain/describir';
import {
  CARACTERISTICAS_SALV, cdDe, COSTES, MECANICAS, mecanicaDe, nombreCar, nombreTipo, nombreTirada, prepararTiradaHab, siguienteAtaque,
  tarjetaDe, TIPOS_HABILIDAD, TIPOS_TIRADA, tiradasDe, validarHabilidad, type BonosConjuro,
} from '../domain/habilidades';
import { usa } from '../domain/herramientas';
import { hoja } from '../domain/hoja';
import { bonosDeHoja, efectoLanzado } from '../domain/lanzamiento';
import { recetaDe } from '../domain/rasgosAuto';
import { DESCRIPCION_MAX } from '../domain/registro';
import { nivelTotal, primerNombre } from '../domain/reglas';
import type { Caracteristica, Estado, HabilidadPj, MecanicaHabilidad, Personaje, TarjetaHabilidad, TiradaHab, TipoHabilidadPj } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { useChat } from './chatCtx';
import { ICONOS, UI } from './iconos';
import { DADOS } from './iconosJuego';
import { CosteConIcono } from './IconoAccion';
import { EditorConjuro } from './EditorConjuro';
import { DialogoLanzar } from './LanzarConjuro';
import { DialogoRasgo } from './UsarRasgo';
import { BotonMenu } from './Menu';
import { Icono } from './piezas';

/** Icono y color de cada tipo: se reconocen de un vistazo en la ficha y en el registro. */
export const ESTILO_TIPO: Record<TipoHabilidadPj, { d: string; c: string }> = {
  raza: { d: UI.persona, c: '#9cc95e' },
  clase: { d: ICONOS.sword, c: '#e2c27a' },
  subclase: { d: UI.estrella, c: '#f0a84a' },
  dote: { d: UI.mano, c: '#8fc3ff' },
  origen: { d: ICONOS.book, c: '#c9b88f' },
  conjuro: { d: UI.rayo, c: '#b874ff' },
  homebrew: { d: UI.engranaje, c: '#d877b0' },
  otro: { d: UI.ojo, c: '#a9adb3' },
};
export const estiloTipo = (t?: string) => ESTILO_TIPO[(t && t in ESTILO_TIPO ? t : 'otro') as TipoHabilidadPj];

/** Ataque y CD de conjuros del personaje, para las tiradas y salvaciones que los usan. */
export function bonosDe(e: Estado, p: Personaje | undefined): BonosConjuro {
  return bonosDeHoja(p ? hoja(e, p) : null);
}

const CLAVE_ABIERTAS = 'cofre:habilidades-abiertas';
function leerAbiertas(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(CLAVE_ABIERTAS) ?? '[]') as string[]); } catch { return new Set(); }
}
function guardarAbiertas(s: Set<string>) {
  try { localStorage.setItem(CLAVE_ABIERTAS, JSON.stringify([...s].slice(-300))); } catch { /* solo se pierde al recargar */ }
}

/** Plegados o desplegados, compartido por todas las listas de este navegador (ficha y panel del registro). */
function useAbiertas() {
  const [abiertas, setAbiertas] = useState(leerAbiertas);
  useEffect(() => {
    const f = () => setAbiertas(leerAbiertas());
    window.addEventListener('cofre:habilidades', f);
    return () => window.removeEventListener('cofre:habilidades', f);
  }, []);
  const fijar = useCallback((ids: string[], abrir: boolean) => {
    const s = leerAbiertas();
    for (const id of ids) { if (abrir) s.add(id); else s.delete(id); }
    guardarAbiertas(s);
    window.dispatchEvent(new Event('cofre:habilidades'));
  }, []);
  return { abiertas, fijar };
}

/**
 * Tira una tirada de un rasgo como ese personaje y la anota en el registro. Un ataque deja en su mensaje el
 * botón del daño del mismo rasgo (doblado si sale crítico).
 */
export function useTirarRasgo() {
  const { estado, tirarYAnotar } = useCofre();
  const avisar = useAvisar();
  return (p: Personaje | undefined, h: Pick<TarjetaHabilidad, 'nombre' | 'mecanica' | 'tiradas' | 'tirada' | 'efectoTirada' | 'salvacion' | 'iconoUrl'>, t: TiradaHab) => {
    const bonos = bonosDe(estado, p);
    const prep = prepararTiradaHab(h, t, bonos);
    if (!prep) { avisar(`${h.nombre}: la tirada «${t.formula}» no se entiende`, true); return; }
    const tirada = crearTirada({ quien: p?.id ?? QUIEN_DM, nombre: p ? primerNombre(p.nombre) : 'DM', estilo: estiloDe(p), ...prep });
    const siguiente = t.tipo === 'ataque' ? siguienteAtaque(h, tiradasDe(h), bonos) : undefined;
    void tirarYAnotar(tirada, { rasgo: h.nombre, ...(h.iconoUrl ? { icono: h.iconoUrl } : {}), ...(siguiente ? { siguiente } : {}) });
  };
}

/** Una forma de lanzar un conjuro, para los menús. */
export const textoOpcion = (o: OpcionLanzamiento) => (o.ritual ? 'Como ritual, sin espacio (+10 min)' : o.innato ? `Innato${Number.isFinite(o.libres) ? ` (${o.libres})` : ', a voluntad'}`
  : o.pacto ? `Magia del pacto, nivel ${o.nivel} (${o.libres})` : `Espacio de nivel ${o.nivel} (${o.libres})`);

/** «Tirar ataque +7», «Tirar 8d6 fuego»: lo que pone el botón de una tirada. */
export function textoBoton(t: TiradaHab, bonos: BonosConjuro) {
  if (t.tipo === 'ataque') {
    const extra = t.bonoConjuros && bonos.ataque != null ? ` (${bonos.ataque >= 0 ? '+' : '−'}${Math.abs(bonos.ataque)})` : '';
    return `Ataque ${t.formula}${extra}`;
  }
  const conMod = t.modConjuros ? `${t.formula}${bonos.mod != null ? `${bonos.mod >= 0 ? '+' : '−'}${Math.abs(bonos.mod)}` : '+mod.'}` : t.formula;
  return `${t.tipo === 'otra' ? '' : `${nombreTirada(t.tipo)} `}${conMod}${t.etiqueta ? ` ${t.etiqueta}` : ''}`;
}

export function ListaHabilidades({ p, compacta = false }: { p: Personaje; compacta?: boolean }) {
  const { estado } = useCofre();
  // La hoja se calcula una vez por lista: con muchos conjuros, hacerlo en cada fila se nota
  const bonos = useMemo(() => bonosDe(estado, p), [estado, p]);
  const lista = p.habilidades ?? [];
  const { abiertas, fijar } = useAbiertas();
  const [editando, setEditando] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [tipo, setTipo] = useState<TipoHabilidadPj | null>(null);
  const texto = q.trim().toLocaleLowerCase('es');
  const visibles = lista
    .filter((h) => !tipo || (h.tipo ?? 'otro') === tipo)
    .filter((h) => !texto || `${h.nombre} ${h.descripcion ?? ''} ${h.coste ?? ''}`.toLocaleLowerCase('es').includes(texto));
  const todasAbiertas = lista.length > 0 && lista.every((h) => abiertas.has(h.id));
  const tipos = TIPOS_HABILIDAD.filter((t) => lista.some((h) => (h.tipo ?? 'otro') === t.id));
  const enEdicion = lista.find((h) => h.id === editando);
  const enEdicionConjuro = enEdicion && esConjuro(enEdicion) ? enEdicion : undefined;

  return (
    <div className={`habilidades ${compacta ? 'compacta' : ''}`}>
      <div className="hab-cab">
        {!compacta && <h3 className="titulo-sec">Rasgos y habilidades</h3>}
        <div className="hab-herr">
          {lista.length > 4 && (
            <label className="hab-buscar">
              <Icono d={UI.lupa} size={13} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar" aria-label="Buscar rasgo o habilidad" />
            </label>
          )}
          {lista.length > 1 && (
            <button type="button" className="hab-mini" onClick={() => fijar(lista.map((h) => h.id), !todasAbiertas)}>
              {todasAbiertas ? 'Plegar todo' : 'Desplegar todo'}
            </button>
          )}
          <button type="button" className="hab-mini on" onClick={() => setEditando('nueva')}><Icono d={UI.mas} size={12} />Añadir</button>
        </div>
        {tipos.length > 1 && (
          <div className="hab-tipos" role="group" aria-label="Filtrar por tipo">
            <button type="button" className={`hab-tipo ${!tipo ? 'on' : ''}`} onClick={() => setTipo(null)}>Todos</button>
            {tipos.map((t) => (
              <button key={t.id} type="button" className={`hab-tipo ${tipo === t.id ? 'on' : ''}`} style={{ '--t': ESTILO_TIPO[t.id].c } as CSSProperties} onClick={() => setTipo(tipo === t.id ? null : t.id)}>
                {t.texto}
              </button>
            ))}
          </div>
        )}
      </div>
      {editando === 'nueva' && <EditorHabilidad p={p} onHecho={(id) => { setEditando(null); if (id) fijar([id], true); }} />}
      {enEdicionConjuro && <EditorConjuro p={p} h={enEdicionConjuro} onHecho={() => setEditando(null)} />}
      <ul className="hab-lista">
        {visibles.map((h) => (editando === h.id && !esConjuro(h)
          ? <li key={h.id}><EditorHabilidad p={p} h={h} onHecho={() => setEditando(null)} primera={lista[0]?.id === h.id} ultima={lista[lista.length - 1]?.id === h.id} /></li>
          : <FilaHabilidad key={h.id} p={p} h={h} bonos={bonos} abierta={abiertas.has(h.id)} onAbrir={(x) => fijar([h.id], x)} onEditar={() => { setEditando(h.id); fijar([h.id], true); }} />))}
        {!lista.length && editando !== 'nueva' && (
          <li className="hab-vacia">Sin rasgos ni habilidades. Añade los de raza, clase, dotes o conjuros con su texto completo; con el ojo se enseñan en el registro.</li>
        )}
        {lista.length > 0 && !visibles.length && <li className="hab-vacia">Nada coincide</li>}
      </ul>
    </div>
  );
}

/** Lo que se puede hacer con un rasgo de ese personaje: lo comparten la lista, los conjuros y los rasgos de la ficha. */
export function useAccionesRasgo(p: Personaje, bonos: BonosConjuro) {
  const { estado, escribir, usarHabilidad, lanzarConjuro, aplicarEfecto } = useCofre();
  const avisar = useAvisar();
  const chat = useChat();
  const nivelPj = nivelTotal(p);
  const enviar = (h: HabilidadPj) => {
    escribir({ tipo: 'habilidad', habilidad: tarjetaDe(h, bonos), autor: primerNombre(p.nombre), quien: p.id });
    if (!chat.abierto) chat.abrir('registro');
    avisar(`${h.nombre}: enviado al registro`);
  };
  const gastar = (h: HabilidadPj, delta: number) => {
    const m = usarHabilidad(p.id, h.id, delta);
    if (m) avisar(`${m}${h.recarga ? ` (vuelve con un ${h.recarga.toLowerCase()})` : ''}`, true);
    return !m;
  };
  /** Gasta el espacio y deja la tarjeta en el registro, con los dados del nivel al que se ha lanzado. */
  const lanzar = (h: HabilidadPj, o: OpcionLanzamiento) => {
    const m = lanzarConjuro(p.id, h.id, { nivel: o.nivel, pacto: o.pacto, ritual: o.ritual });
    if (m) { avisar(m, true); return; }
    const conNivel: HabilidadPj = {
      ...h,
      tiradas: tiradasDe(h).map((t) => ({ ...t, formula: formulaLanzada(h, t, o.nivel, nivelPj) })),
      coste: [h.coste, o.nivel && o.nivel !== h.conjuro?.nivel ? `lanzado a nivel ${o.nivel}` : '', o.pacto ? 'magia del pacto' : '', o.ritual ? 'como ritual' : ''].filter(Boolean).join(' · '),
    };
    escribir({ tipo: 'habilidad', habilidad: tarjetaDe(conNivel, bonos), autor: primerNombre(p.nombre), quien: p.id });
    if (!chat.abierto) chat.abrir('registro');
    avisar(o.nivel && !o.ritual && !o.innato ? `${h.nombre}: gastado un espacio ${o.pacto ? 'de pacto' : `de nivel ${o.nivel}`}` : `${h.nombre}: lanzado`);
  };
  const ponerEfecto = (h: HabilidadPj) => {
    const { id: _id, ...plantilla } = efectoLanzado(h.conjuro!, { id: '', nombre: h.nombre, nivelEspacio: h.conjuro!.nivel, origen: primerNombre(p.nombre) })!;
    aplicarEfecto([p.id], plantilla);
    avisar(`${h.nombre}: efecto puesto a ${primerNombre(p.nombre)}`);
  };
  /** Con la herramienta, lanzar abre el diálogo y la app aplica lo que hace; sin ella, solo gasta el espacio y deja la tarjeta. */
  return { enviar, gastar, lanzar, ponerEfecto, automatico: usa(estado, 'lanzamientos') };
}

function FilaHabilidad({ p, h, bonos, abierta, onAbrir, onEditar }: {
  p: Personaje; h: HabilidadPj; bonos: BonosConjuro; abierta: boolean; onAbrir: (abrir: boolean) => void; onEditar: () => void;
}) {
  const { estado } = useCofre();
  const [lanzando, setLanzando] = useState(false);
  const [usando, setUsando] = useState(false);
  const receta = recetaDe(estado, p, h);
  const acciones = useAccionesRasgo(p, bonos);
  const automatico = acciones.automatico;
  const avisar = useAvisar();
  const tirar = useTirarRasgo();
  const quedan = h.usos ?? h.usosMax;
  const est = estiloTipo(h.tipo);
  // Un truco tira los dados que le tocan por el nivel del personaje, también desde la fila
  const nivelPj = nivelTotal(p);
  const tiradas = tiradasDe(h).map((t) => (h.conjuro ? { ...t, formula: formulaLanzada(h, t, h.conjuro.nivel, nivelPj) } : t));
  const mecanica = mecanicaDe(h);
  const cd = cdDe(h, bonos);

  const enviar = () => acciones.enviar(h);
  const gastar = (delta: number) => { acciones.gastar(h, delta); };
  const lanzar = (o: OpcionLanzamiento) => acciones.lanzar(h, o);
  const opciones = h.conjuro ? opcionesDe(p, h) : [];

  return (
    <li className={`hab ${abierta ? 'abierta' : ''}`} style={{ '--t': est.c } as CSSProperties}>
      <div className="hab-fila">
        <button type="button" className="hab-plegar" aria-expanded={abierta} aria-label={abierta ? `Plegar ${h.nombre}` : `Desplegar ${h.nombre}`} title={abierta ? 'Plegar' : 'Desplegar'} onClick={() => onAbrir(!abierta)}>
          <Icono d={UI.flecha} size={12} />
        </button>
        <span className="hab-ic" aria-hidden="true">{h.iconoUrl ? <img src={h.iconoUrl} alt="" loading="lazy" /> : <Icono d={est.d} size={13} />}</span>
        <button type="button" className="hab-nombre" onClick={() => onAbrir(!abierta)} title={h.descripcion ? h.descripcion.slice(0, 300) : h.nombre}>
          <span>{h.nombre}</span>
          <small className="hab-etiqueta">{nombreTipo(h.tipo)}</small>
        </button>
        {h.usosMax != null && (
          <button
            type="button" className={`hab-usos ${quedan === 0 ? 'agotado' : ''}`} onClick={() => gastar(-1)} onContextMenu={(e) => { e.preventDefault(); gastar(1); }}
            title={`Clic: gasta un uso · clic derecho: lo devuelve${h.recarga ? ` · vuelve con un ${h.recarga.toLowerCase()}` : ''}`}
            aria-label={`${h.nombre}: ${quedan} de ${h.usosMax} usos`}
          >
            {quedan}/{h.usosMax}
          </button>
        )}
        {h.conjuro && (h.conjuro.nivel === 0 && opciones.length > 0 ? (
          <button type="button" className="hab-btn" title="Lanzar (un truco no gasta espacios)" aria-label={`Lanzar ${h.nombre}`} onClick={() => (automatico ? setLanzando(true) : lanzar(opciones[0]))}>
            <Icono d={UI.rayo} size={15} />
          </button>
        ) : opciones.length > 0 && automatico ? (
          <button type="button" className="hab-btn" title="Lanzar: elige espacio y objetivos" aria-label={`Lanzar ${h.nombre}`} onClick={() => setLanzando(true)}>
            <Icono d={UI.rayo} size={15} />
          </button>
        ) : !opciones.length ? (
          <button type="button" className="hab-btn" aria-disabled="true" title={h.conjuro.innato ? 'Sin usos' : `Sin espacios libres de nivel ${h.conjuro.nivel} o superior`} aria-label={`Lanzar ${h.nombre}: sin espacios`} onClick={() => avisar(h.conjuro!.innato ? `${h.nombre}: sin usos` : `${h.nombre}: no quedan espacios de nivel ${h.conjuro!.nivel} o superior`, true)}>
            <Icono d={UI.rayo} size={15} style={{ opacity: 0.35 }} />
          </button>
        ) : (
          <BotonMenu
            className="hab-btn" etiqueta={`Lanzar ${h.nombre}`} lado="dcha"
            opciones={[{ titulo: 'Lanzar con' }, ...opciones.map((o) => ({
              texto: textoOpcion(o), icono: UI.rayo, onClick: () => lanzar(o),
            }))]}
          >
            <Icono d={UI.rayo} size={15} />
          </BotonMenu>
        ))}
        {receta && (
          <button type="button" className="hab-btn" title={`Usar: ${receta.lema}`} aria-label={`Usar ${h.nombre}`} onClick={() => setUsando(true)}>
            <Icono d={UI.rayo} size={15} />
          </button>
        )}
        {usando && receta && <DialogoRasgo p={p} h={h} receta={receta} onCerrar={() => setUsando(false)} />}
        {tiradas.length > 0 && (
          <button type="button" className="hab-btn" title={`Tirar: ${textoBoton(tiradas[0], bonos)}`} aria-label={`Tirar ${h.nombre}`} onClick={() => tirar(p, h, tiradas[0])}>
            <Icono d={DADOS.d20} size={15} />
          </button>
        )}
        <button type="button" className="hab-btn ojo" title="Enseñarlo en el registro de partida" aria-label={`Enviar ${h.nombre} al registro`} onClick={enviar}>
          <Icono d={UI.ojo} size={15} />
        </button>
      </div>
      {abierta && (
        <div className="hab-cuerpo">
          {(h.coste || mecanica === 'salvacion') && (
            <div className="hab-meta">
              {h.coste && <span><CosteConIcono coste={h.coste} /></span>}
              {mecanica === 'salvacion' && h.salvacion && <span className="salv">Salvación de {nombreCar(h.salvacion.car)} · CD {cd ?? '?'}{h.salvacion.exito ? ` · si la supera: ${h.salvacion.exito}` : ''}</span>}
            </div>
          )}
          {h.descripcion ? <p className="hab-texto">{h.descripcion}</p> : <p className="hab-texto vacio">Sin descripción.</p>}
          {!!h.modificadores?.length && (
            <div className="hab-mods" aria-label="Lo que cambia en la hoja">
              {h.modificadores.map((m, i) => <span key={i} className="cond buena">{describirMod(m)}</span>)}
            </div>
          )}
          <div className="hab-pie">
            {h.conjuro?.efecto && !automatico && (
              <button
                type="button" className="hab-mini" title="Pone su efecto temporal sobre este personaje"
                onClick={() => acciones.ponerEfecto(h)}
              >
                <Icono d={UI.estrella} size={12} />Ponerme el efecto
              </button>
            )}
            {tiradas.map((t, i) => (
              <button key={i} type="button" className="hab-mini dado" onClick={() => tirar(p, h, t)}><Icono d={DADOS.d20} size={12} />{textoBoton(t, bonos)}</button>
            ))}
            {h.recarga && <span>Vuelve con un {h.recarga.toLowerCase()}</span>}
            <span style={{ flex: 1 }} />
            <button type="button" className="hab-mini" onClick={onEditar}><Icono d={UI.lapiz} size={12} />Editar</button>
          </div>
        </div>
      )}
      {lanzando && <DialogoLanzar p={p} h={h} onCerrar={() => setLanzando(false)} />}
    </li>
  );
}

const RECARGAS = ['', 'Descanso corto', 'Descanso largo'];

export function EditorHabilidad({ p, h, onHecho, primera, ultima }: { p: Personaje; h?: HabilidadPj; onHecho: (id?: string) => void; primera?: boolean; ultima?: boolean }) {
  const { estado, guardarHabilidad, borrarHabilidad, moverHabilidad } = useCofre();
  const [b, setB] = useState<HabilidadPj>(() => (h ? { ...h, mecanica: mecanicaDe(h), tiradas: tiradasDe(h) } : { id: '', nombre: '', tipo: 'clase', mecanica: 'texto' }));
  const [error, setError] = useState<string | null>(null);
  const [borrar, setBorrar] = useState(false);
  const nombre = useRef<HTMLInputElement>(null);
  useEffect(() => { nombre.current?.focus(); }, []);
  const cambiar = (c: Partial<HabilidadPj>) => { setError(null); setB((x) => ({ ...x, ...c })); };
  const bonos = bonosDe(estado, p);
  const mecanica = b.mecanica ?? 'texto';
  const tiradas = b.tiradas ?? [];
  const fijarTirada = (i: number, c: Partial<TiradaHab>) => cambiar({ tiradas: tiradas.map((t, j) => (j === i ? { ...t, ...c } : t)) });

  const elegirMecanica = (m: MecanicaHabilidad) => {
    // Al pasar a una que tira, se propone la tirada más habitual
    if (m === 'tirada' && !tiradas.length) cambiar({ mecanica: m, tiradas: [{ tipo: 'dano', formula: '' }] });
    else if (m === 'salvacion') cambiar({ mecanica: m, salvacion: b.salvacion ?? { car: 'des', cdConjuros: bonos.cd != null, cd: bonos.cd ?? 13 } });
    else cambiar({ mecanica: m });
  };

  const guardar = () => {
    const limpia: HabilidadPj = { ...b, tiradas: mecanica === 'texto' ? undefined : tiradas };
    delete limpia.conjuro;
    delete limpia.preparado;
    const motivo = validarHabilidad(limpia);
    if (motivo) { setError(motivo); return; }
    // Uno nuevo lleva su id desde aquí para poder desplegarlo al crearlo
    const id = b.id || `h-${crypto.randomUUID().slice(0, 8)}`;
    const m = guardarHabilidad(p.id, { ...limpia, id });
    if (m) { setError(m); return; }
    onHecho(id);
  };
  const campo = (label: string, hijo: ReactNode, ancho = 1) => (
    <label className="hab-campo" style={{ gridColumn: `span ${ancho}` }}><span>{label}</span>{hijo}</label>
  );

  // Un conjuro tiene su propio creador: elegir ese tipo lo abre con lo ya escrito
  if (b.tipo === 'conjuro') {
    return <EditorConjuro p={p} h={b.id ? b : { ...b, conjuro: b.conjuro ?? { nivel: 1 } }} onHecho={onHecho} />;
  }

  return (
    <form className="hab-editor" onSubmit={(e) => { e.preventDefault(); guardar(); }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onHecho(); } }}>
      {campo('Nombre', <input ref={nombre} value={b.nombre} maxLength={80} placeholder="Visión en la oscuridad, Bola de fuego…" onChange={(e) => cambiar({ nombre: e.target.value })} />, 2)}
      <div className="hab-campo" style={{ gridColumn: 'span 2' }}>
        <span>Tipo</span>
        <div className="hab-chips">
          {TIPOS_HABILIDAD.map((t) => (
            <button key={t.id} type="button" className={`chip ${b.tipo === t.id ? 'on' : ''}`} style={{ '--t': ESTILO_TIPO[t.id].c } as CSSProperties} aria-pressed={b.tipo === t.id} onClick={() => cambiar({ tipo: t.id })}>
              <Icono d={ESTILO_TIPO[t.id].d} size={12} />{t.texto}
            </button>
          ))}
        </div>
      </div>
      {campo('Coste o uso', <><input list="hab-costes" value={b.coste ?? ''} placeholder="Acción adicional, Nivel 3…" onChange={(e) => cambiar({ coste: e.target.value })} /><datalist id="hab-costes">{COSTES.map((c) => <option key={c} value={c} />)}</datalist></>, 2)}
      {campo('Qué hace', (
        <textarea
          rows={5} value={b.descripcion ?? ''} maxLength={DESCRIPCION_MAX} placeholder="El texto completo: alcance, duración, qué pasa al subir de nivel…"
          onChange={(e) => cambiar({ descripcion: e.target.value })}
        />
      ), 2)}

      <div className="hab-campo" style={{ gridColumn: 'span 2' }}>
        <span>Al usarlo</span>
        <div className="hab-mecanica" role="radiogroup">
          {MECANICAS.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={mecanica === m.id} className={mecanica === m.id ? 'on' : ''} onClick={() => elegirMecanica(m.id)}>
              <b>{m.texto}</b><small>{m.ayuda}</small>
            </button>
          ))}
        </div>
      </div>

      {mecanica === 'salvacion' && (
        <div className="hab-bloque" style={{ gridColumn: 'span 2' }}>
          {campo('Salvación de', (
            <select value={b.salvacion?.car ?? 'des'} onChange={(e) => cambiar({ salvacion: { ...b.salvacion!, car: e.target.value as Caracteristica } })}>
              {CARACTERISTICAS_SALV.map((c) => <option key={c.id} value={c.id}>{c.texto}</option>)}
            </select>
          ))}
          <div className="hab-campo">
            <span>CD</span>
            <div className="hab-cd">
              <input type="number" min={1} max={40} disabled={!!b.salvacion?.cdConjuros} value={b.salvacion?.cdConjuros ? bonos.cd ?? '' : b.salvacion?.cd ?? ''} onChange={(e) => cambiar({ salvacion: { ...b.salvacion!, cd: e.target.value === '' ? undefined : Math.floor(Number(e.target.value)) } })} />
              <label className="hab-check" title={bonos.cd == null ? `${primerNombre(p.nombre)} no lanza conjuros` : undefined}>
                <input type="checkbox" checked={!!b.salvacion?.cdConjuros} disabled={bonos.cd == null} onChange={(e) => cambiar({ salvacion: { ...b.salvacion!, cdConjuros: e.target.checked || undefined } })} />
                Mi CD de conjuros{bonos.cd != null ? ` (${bonos.cd})` : ''}
              </label>
            </div>
          </div>
          {campo('Si la supera', <input value={b.salvacion?.exito ?? ''} placeholder="Mitad de daño, no le afecta…" onChange={(e) => cambiar({ salvacion: { ...b.salvacion!, exito: e.target.value } })} />, 2)}
        </div>
      )}

      {mecanica !== 'texto' && (
        <div className="hab-bloque" style={{ gridColumn: 'span 2' }}>
          <span className="hab-sub">{mecanica === 'salvacion' ? 'Daño o efecto que se tira (opcional)' : 'Tiradas'}</span>
          {tiradas.map((t, i) => (
            <div key={i} className="hab-tirada">
              <select aria-label="Tipo de tirada" value={t.tipo} onChange={(e) => fijarTirada(i, { tipo: e.target.value as TiradaHab['tipo'] })}>
                {TIPOS_TIRADA.map((x) => <option key={x.id} value={x.id}>{x.texto}</option>)}
              </select>
              <input
                aria-label="Dados" value={t.formula} placeholder={t.tipo === 'ataque' ? '1d20+5' : t.tipo === 'curacion' ? '2d4+2' : '8d6'}
                title="Dados de D&D o caseros con las caras que quieras: 1d15, 2d14…" aria-invalid={!!t.formula.trim() && !parsearFormula(t.formula, CASEROS)}
                onChange={(e) => fijarTirada(i, { formula: e.target.value })}
              />
              {t.tipo === 'ataque' ? (
                <label className="hab-check" title={bonos.ataque == null ? `${primerNombre(p.nombre)} no lanza conjuros` : undefined}>
                  <input type="checkbox" checked={!!t.bonoConjuros} disabled={bonos.ataque == null} onChange={(e) => fijarTirada(i, { bonoConjuros: e.target.checked || undefined })} />
                  + ataque de conjuros{bonos.ataque != null ? ` (${bonos.ataque >= 0 ? '+' : ''}${bonos.ataque})` : ''}
                </label>
              ) : (
                <input aria-label="Tipo de daño o nota" value={t.etiqueta ?? ''} placeholder={t.tipo === 'dano' ? 'fuego, radiante…' : 'nota'} onChange={(e) => fijarTirada(i, { etiqueta: e.target.value })} />
              )}
              <button type="button" className="ibtn" aria-label="Quitar tirada" onClick={() => cambiar({ tiradas: tiradas.filter((_, j) => j !== i) })}><Icono d={UI.cruz} /></button>
            </div>
          ))}
          <button type="button" className="hab-mini" onClick={() => cambiar({ tiradas: [...tiradas, { tipo: tiradas.some((t) => t.tipo === 'dano') || mecanica === 'salvacion' ? 'dano' : 'ataque', formula: '' }] })}>
            <Icono d={UI.mas} size={12} />Añadir tirada
          </button>
          {mecanica === 'tirada' && tiradas.some((t) => t.tipo === 'ataque') && tiradas.some((t) => t.tipo === 'dano') && (
            <p className="hab-nota">El mensaje del ataque tendrá un botón para tirar el daño (doblado si sale crítico).</p>
          )}
        </div>
      )}

      {campo('Usos (opcional)', <input type="number" min={1} max={99} value={b.usosMax ?? ''} placeholder="Sin límite" onChange={(e) => cambiar({ usosMax: e.target.value === '' ? undefined : Math.floor(Number(e.target.value)) })} />)}
      {campo('Vuelven con', (
        <select value={b.recarga ?? ''} disabled={b.usosMax == null} onChange={(e) => cambiar({ recarga: e.target.value || undefined })}>
          {RECARGAS.map((r) => <option key={r} value={r}>{r || 'No vuelven solos'}</option>)}
        </select>
      ))}
      {error && <p className="ed-error" role="alert" style={{ gridColumn: 'span 2' }}>{error}</p>}
      <div className="hab-acciones">
        {h && (borrar ? (
          <>
            <span>¿Borrar {h.nombre}?</span>
            <button type="button" className="hab-mini peligro" onClick={() => { borrarHabilidad(p.id, h.id); onHecho(); }}>Sí, borrar</button>
            <button type="button" className="hab-mini" onClick={() => setBorrar(false)}>No</button>
          </>
        ) : (
          <>
            <button type="button" className="hab-mini peligro" onClick={() => setBorrar(true)}><Icono d={UI.papelera} size={12} />Borrar</button>
            <button type="button" className="hab-mini" disabled={primera} title="Subir" onClick={() => moverHabilidad(p.id, h.id, -1)}>↑</button>
            <button type="button" className="hab-mini" disabled={ultima} title="Bajar" onClick={() => moverHabilidad(p.id, h.id, 1)}>↓</button>
          </>
        ))}
        <span style={{ flex: 1 }} />
        <button type="button" className="hab-mini" onClick={() => onHecho()}>Cancelar</button>
        <button type="submit" className="hab-mini on">{h ? 'Guardar' : 'Añadir'}</button>
      </div>
    </form>
  );
}
