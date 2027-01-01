// Pantalla 4 del diseño: vista individual con ficha, equipo e inventario filtrable.

import { cuantos } from '../domain/texto';
import { conjurosDeObjetos } from '../domain/conjurosObjeto';
import { habilidadesDeObjetos } from '../domain/habilidadesObjeto';
import { automatico } from '../domain/automatismos';
import { lazy, Suspense, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import {
  AGOTAMIENTO_MAX, alternarCondicion, condicionDe, defCondicion, IDS_CONDICION, nivelAgotamiento, reglaDe, textoAgotamiento,
  type IdCondicion,
} from '../domain/condiciones';
import { estadoMuerte, SALVACIONES_MUERTE } from '../domain/automatizacion';
import { lanzaCon } from '../domain/carDeClase';
import { esConjuro } from '../domain/conjuros';
import { nombreEdicion } from '../domain/ediciones';
import { usa } from '../domain/herramientas';
import { monedasActivas } from '../domain/monedas';
import { hoja, type Hoja } from '../domain/hoja';
import {
  capital, CLASE_RAREZA, conSigno, equipadoEn, fmtKg, inventarioDe, nivelTotal, objetosDe, ordenesDe, primerNombre, pxNivelActual, pxSiguienteNivel, sintonizadosDe,
} from '../domain/reglas';
import { maxSintonizados } from '../domain/pasivasNivel';
import type { Caracteristica, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { BotonBolsaMonedas } from './BolsaMonedas';
import { useDobleClic, useSintonia } from './Dialogos';
import { claseCambio, desglose } from './desglose';
import { ClasesConIcono, EmblemasClases } from './clases';
import { BloqueEfectos } from './Efectos';
import { DadosGolpe } from './DadosGolpe';
import { useDescanso } from './descansoCtx';
import { PestanaConjuros } from './FichaConjuros';
import { PestanaRasgos } from './FichaRasgos';
import { BotonMenu } from './Menu';
import { useEditor } from './editorCtx';
import { useEditorPersonaje } from './editorPersonajeCtx';
import { DOCUMENTO, useExportarIA } from './exportarIACtx';
import { UI, type ClaveIcono } from './iconos';
import { iconoDano, IconoDanoTexto, IconoLinea, LINEA } from './iconosFicha';
import { IconoCondicion } from './IconoCondicion';
import { ChipCondicion } from './PopCondicion';
import { baseDe } from './arrastre';
import { DCHA, IZQ, RanuraEquipo, RejillaObjetos, Silueta, SILUETA_ARMA, useInteraccion } from './interaccion';
import { motivoRehacer } from '../domain/reglasMesa';
import { motivoSinPermiso, soloMirar } from '../domain/roles';
import { iconoBg3Archivo } from './iconosBg3';
import { Esquinas, fmtNum, Icono, ImagenObjeto, Moneda, MONEDAS } from './piezas';
import { TiroAtaque, TiroDano } from './TirarArma';
import { BarraVida } from './Vida';
import { AyudaAgotamiento } from './Agotamiento';
import { Imagen } from './Imagen';
import { SinPersonajes } from './SinPersonajes';
import { EntradaNumero } from './EntradaNumero';
import { useAbrirImagen } from './archivoImagen';

// Pone la ficha al día con el compendio (rasgos de subclase separados, conjuros siempre preparados): va con el creador
const FichaAlDia = lazy(() => import('./creador/FichaAlDia').then((m) => ({ default: m.FichaAlDia })));

type Avisar = (texto: string, error?: boolean) => void;

export function Individual({ personajeId, busqueda, avisar, onCompendio, onInvitar }: { personajeId: string | null; busqueda: string; avisar: Avisar; onCompendio: () => void; onInvitar?: () => void }) {
  const { estado } = useCofre();
  const p = estado.personajes.find((x) => x.id === personajeId) ?? estado.personajes[0];
  if (!p) return <main className="estadisticas"><SinPersonajes onInvitar={onInvitar} /></main>;
  const h = hoja(estado, p);
  return (
    <>
      <Ficha p={p} h={h} avisar={avisar} onCompendio={onCompendio} />
      <Equipo p={p} h={h} busqueda={busqueda} />
      <Inventario p={p} h={h} busqueda={busqueda} />
    </>
  );
}

// ── Ficha ──────────────────────────────────────────────────────────

const CARACTERISTICAS: [Caracteristica, string][] = [['fue', 'FUE'], ['des', 'DES'], ['con', 'CON'], ['int', 'INT'], ['sab', 'SAB'], ['car', 'CAR']];

const ESTRELLA = UI.estrella;

/** [5e] Condiciones que perjudican; el resto se muestran como efectos favorables. */
const CONDICION_MALA = /agotamiento|envenenad|asustad|cegad|aturdid|paralizad|derribad|apresad|incapacitad|petrificad|ensordecid|hechizad|inconsciente|restringid|maldit/i;

export type PestanaFicha = 'datos' | 'conjuros' | 'rasgos';
const PESTANAS_FICHA: { id: PestanaFicha; texto: string; d: string }[] = [
  { id: 'datos', texto: 'Datos', d: LINEA.corazon },
  { id: 'conjuros', texto: 'Conjuros', d: LINEA.chispas },
  { id: 'rasgos', texto: 'Rasgos', d: LINEA.estrella },
];
const CLAVE_PESTANA = 'cofre:ficha-pestana';

/** La próxima ficha que se abra sale por esta pestaña (los accesos de la hoja del tablero). */
export function ponerPestanaFicha(t: PestanaFicha) {
  try { localStorage.setItem(CLAVE_PESTANA, t); } catch { /* sale por la de siempre */ }
}

function leerPestana(): PestanaFicha {
  try {
    const v = localStorage.getItem(CLAVE_PESTANA);
    return PESTANAS_FICHA.some((t) => t.id === v) ? v as PestanaFicha : 'datos';
  } catch { return 'datos'; }
}

/** El panel izquierdo: se alterna entre los datos, los conjuros y los rasgos; cada navegador recuerda el último. */
function Ficha({ p, h, avisar, onCompendio }: { p: Personaje; h: Hoja; avisar: Avisar; onCompendio: () => void }) {
  const { estado } = useCofre();
  const [pestana, setPestana] = useState(leerPestana);
  const elegir = (t: PestanaFicha) => {
    setPestana(t);
    try { localStorage.setItem(CLAVE_PESTANA, t); } catch { /* solo se pierde al recargar */ }
  };
  const lista = p.habilidades ?? [];
  const cuenta: Record<PestanaFicha, number | null> = { datos: null, conjuros: lista.filter(esConjuro).length + conjurosDeObjetos(estado, p).length + habilidadesDeObjetos(estado, p).filter((x) => x.conjuro).length, rasgos: lista.filter((x) => !esConjuro(x)).length + habilidadesDeObjetos(estado, p).filter((x) => !x.conjuro).length };
  const moverCon = (e: KeyboardEvent<HTMLDivElement>) => {
    const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!paso) return;
    e.preventDefault();
    const i = PESTANAS_FICHA.findIndex((t) => t.id === pestana);
    const sig = PESTANAS_FICHA[(i + paso + PESTANAS_FICHA.length) % PESTANAS_FICHA.length];
    elegir(sig.id);
    e.currentTarget.querySelector<HTMLButtonElement>(`#fx-tab-${sig.id}`)?.focus();
  };

  return (
    <section className="panel ficha" aria-label={`Ficha de ${p.nombre}`}>
      <Esquinas />
      <div className="fx-tabs" role="tablist" aria-label="Apartados de la ficha" onKeyDown={moverCon}>
        {PESTANAS_FICHA.map((t) => (
          <button
            key={t.id} id={`fx-tab-${t.id}`} type="button" role="tab" aria-selected={pestana === t.id} aria-controls="fx-tab-panel" tabIndex={pestana === t.id ? 0 : -1}
            className={pestana === t.id ? 'on' : ''} onClick={() => elegir(t.id)}
          >
            <IconoLinea d={t.d} size={16} />{t.texto}{cuenta[t.id] != null && <small>{cuenta[t.id]}</small>}
          </button>
        ))}
      </div>
      <div className="fx-tab-panel" id="fx-tab-panel" role="tabpanel" aria-labelledby={`fx-tab-${pestana}`}>
        {/* Con su key: una cantidad de daño a medio escribir no pasa al siguiente personaje */}
        {pestana === 'datos' && <DatosFicha key={p.id} p={p} h={h} avisar={avisar} />}
        {pestana === 'conjuros' && <PestanaConjuros key={p.id} p={p} h={h} onCompendio={onCompendio} />}
        {pestana === 'rasgos' && <PestanaRasgos key={p.id} p={p} h={h} />}
      </div>
      {/* Rasgos de subclase y conjuros siempre preparados al día con el compendio, sea cual sea la pestaña */}
      <Suspense fallback={null}><FichaAlDia key={p.id} p={p} /></Suspense>
    </section>
  );
}

function DatosFicha({ p, h, avisar }: { p: Personaje; h: Hoja; avisar: Avisar }) {
  const lanza = lanzaCon(h);
  const { estado, rol } = useCofre();
  const editorPj = useEditorPersonaje();
  const paraIA = useExportarIA();
  const nivel = nivelTotal(p);
  const pxSig = pxSiguienteNivel(nivel);
  const pxIni = pxNivelActual(nivel);
  const px = p.px ?? pxIni;
  const progreso = pxSig ? Math.max(0, Math.min(1, (px - pxIni) / (pxSig - pxIni))) : 1;

  // La ficha de otro se mira: editarla y subirla de nivel es de su jugador (y del DM)
  const ajena = !!motivoSinPermiso(estado, rol, { personajeId: p.id });
  const sinRehacer = !!motivoRehacer(estado, rol?.tipo === 'dm');
  const puedeSubir = !!pxSig && px >= pxSig && automatico(estado, 'avisoNivel');

  return (
    <>
      <div className="ficha-scroll">
        {paraIA.puede({ personajeId: p.id }) && (
          <button type="button" className="fx-editar fx-exportar" aria-label={`Exportar a ${p.nombre} en texto`} title="Exportar el personaje entero en texto, para una IA" onClick={() => paraIA.abrir({ personajeId: p.id })}>
            <IconoLinea d={DOCUMENTO} />
          </button>
        )}
        {!ajena && (
          <button type="button" className="fx-editar" aria-label={`Editar la ficha de ${p.nombre}`} title="Editar ficha" onClick={() => editorPj.editar(p)}>
            <IconoLinea d={LINEA.lapiz} />
          </button>
        )}
        <header className="fx-cabecera">
          <div className="fx-escudo" data-inicial={p.nombre.charAt(0)}><EmblemasClases p={p} /></div>
          <div className="fx-identidad">
            <h1>{p.nombre}</h1>
            <p className="fx-origen">{p.raza}{p.trasfondo && <> · Trasfondo: <span>{p.trasfondo}</span></>}</p>
            <p className="fx-nivel"><span>Nivel {nivel}</span><i>·</i><ClasesConIcono p={p} tam={14} /></p>
            <div className="fx-px" title={pxSig ? `Siguiente nivel con ${fmtNum(pxSig)} PX` : 'Nivel máximo'}>
              <div><span>PX</span><span>{fmtNum(px)}{pxSig ? ` / ${fmtNum(pxSig)}` : ''}</span></div>
              <div className="fx-px-barra"><div style={{ width: `${progreso * 100}%` }} /></div>
            </div>
          </div>
        </header>
        {!ajena && (puedeSubir || (usa(estado, 'creador') && !(nivel >= 20 && sinRehacer))) && (
          // Las mesas que suben por hitos, sin PX, también suben desde aquí
          <button type="button" className={`fx-subir ${puedeSubir ? 'listo' : ''}`} onClick={() => editorPj.subir(p)}>
            <img src={iconoBg3Archivo('level-up') ?? ''} alt="" />
            <span><b>{nivel < 20 ? (puedeSubir ? `¡Puede subir a nivel ${nivel + 1}!` : 'Subir de nivel') : 'Cambiar niveles'}</b><small>{puedeSubir ? 'Ya tiene los PX' : sinRehacer ? 'Rasgos, conjuros y mejoras de su clase' : nivel < 20 ? 'O cambiar lo elegido en otro nivel' : 'Lo elegido en cada uno'}</small></span>
            <i aria-hidden>{nivel < 20 ? nivel + 1 : 20}</i>
          </button>
        )}

        <div className="fx-principal">
          <PuntosDeGolpe p={p} h={h} avisar={avisar} />
          <div className="fx-lateral">
            <div className="fx-derivados">
              <div title={desglose(h.iniciativa)}><span>Iniciativa</span><b className={`verde ${h.iniciativa.desv?.length ? 'desv' : ''}`}>{conSigno(h.iniciativa.total)}</b></div>
              <div title={desglose(h.velocidad.caminar)}><span>Velocidad</span><b className={`vel ${claseVel(h)}`}>{fmtKg(h.velocidad.caminar.total).replace(',0', '')}<small>pies</small></b></div>
              <div title={lanza.map((x) => (lanza.length > 1 ? `${x.clases.join(' y ')}: ${desglose(x.cd)}` : desglose(x.cd))).join('\n') || 'No lanza conjuros'}><span>CD Salv.</span><b>{lanza.map((x) => x.cd.total).join('/') || '—'}</b></div>
              <div title={desglose(h.competencia)}><span>Competencia</span><b className="ambar">{conSigno(h.competencia.total)}</b></div>
            </div>
            <DadosGolpe p={p} avisar={avisar} />
          </div>
        </div>

        <div className="fx-seccion">
          <h3 className="fx-titulo">Atributos</h3>
          <div className="fx-atributos">
            {CARACTERISTICAS.map(([k, t]) => {
              const v = h.car[k].total, m = h.mod[k];
              return (
                <div key={k} aria-label={`${t} ${v}, modificador ${conSigno(m)}`} title={desglose(h.car[k])}>
                  <EscudeteAtributo />
                  <span>{t}</span>
                  <b className={claseCambio(h.car[k])}>{v}</b>
                  <em className={m < 0 ? 'neg' : ''}>{conSigno(m)}</em>
                </div>
              );
            })}
          </div>
        </div>

        <div className="fx-estados">
          <BloqueCondiciones p={p} h={h} />
          <BloqueEfectos p={p} avisar={avisar} />
        </div>
        <div className="fx-seccion">
          <h3 className="fx-titulo">Resistencias</h3>
          <div className="fx-chips">
            {h.resistencias.length === 0 && !h.inmunidades.length && <span className="vacio">Ninguna</span>}
            {h.resistencias.map((r) => <EtiquetaDano key={r.texto} texto={capital(r.texto)} clave={r.texto} origen={r.origen} />)}
            {h.inmunidades.map((r) => <EtiquetaDano key={r.texto} texto={`Inmune: ${r.texto}`} clave={r.texto} origen={r.origen} clase="inmune" />)}
            {h.vulnerabilidades.map((r) => <EtiquetaDano key={r.texto} texto={`Vulnerable: ${r.texto}`} clave={r.texto} origen={r.origen} clase="vulnerable" />)}
          </div>
        </div>
      </div>
    </>
  );
}

/** El escudo de fondo de un atributo: se estira con su caja y el filo no engorda (ficha.css). */
function EscudeteAtributo() {
  return (
    <svg className="fx-escudete" viewBox="0 0 100 130" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="fx-relleno-escudo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--fx-cuero-alto)" />
          <stop offset="1" stopColor="var(--fx-foso)" />
        </linearGradient>
      </defs>
      <path d="M2 4 Q26 9 50 2 Q74 9 98 4 L98 82 Q98 108 50 128 Q2 108 2 82 Z" />
      <path d="M7 9 Q28 13 50 7 Q72 13 93 9 L93 81 Q93 103 50 122 Q7 103 7 81 Z" />
    </svg>
  );
}

/** Etiqueta de una resistencia, inmunidad o vulnerabilidad, con el icono y el color de su tipo de daño. */
function EtiquetaDano({ texto, clave, origen, clase }: { texto: string; clave: string; origen?: string; clase?: string }) {
  const { d, tipo } = iconoDano(clave);
  return <span className={`fx-chip fx-dano ${clase ?? `dano-${tipo}`}`} title={origen}><IconoDanoTexto texto={clave} d={d} className="fx-chip-ic" />{texto}</span>;
}

/**
 * Condiciones de la ficha: el hambre, el agotamiento, las condiciones de D&D (con su regla según la edición de
 * la party al pasar el ratón) y las escritas a mano. El lápiz abre la lista para ponerlas o quitarlas.
 */
function BloqueCondiciones({ p, h }: { p: Personaje; h: Hoja }) {
  const { estado, rol, cambiarCondiciones } = useCofre();
  const mira = !!motivoSinPermiso(estado, rol, { personajeId: p.id });
  const [editando, setEditando] = useState(false);
  const c = h.condiciones;
  const nivel = nivelAgotamiento(p);
  const tieneDnd = new Set(p.condiciones.map(condicionDe));
  const otras = p.condiciones.filter((x) => !condicionDe(x));
  const regla = (id: IdCondicion) => `${defCondicion(id).nombre} (${h.edicion}):\n· ${reglaDe(id, h.edicion).texto.join('\n· ')}`;
  const vacio = !p.condiciones.length && !nivel && !h.saciedad.efectos.length;
  return (
    <div className="fx-seccion">
      <div className="fx-cab">
        <i />
        <h3>
          Condiciones
          <span className="etq-edicion" title={`Reglas de ${nombreEdicion(h.edicion)}: se cambian en Ajustes`}>{h.edicion}</span>
        </h3>
        <div>
          <i />
          {!mira && <button type="button" className="fx-anadir" aria-pressed={editando} title="Poner o quitar condiciones" onClick={() => setEditando((x) => !x)}>
            <IconoLinea d={editando ? LINEA.check : LINEA.mas} />{editando ? 'Listo' : 'Añadir'}
          </button>}
        </div>
      </div>
      <div className="fx-chips">
        {vacio && <span className="vacio">Ninguna</span>}
        {h.saciedad.efectos.length > 0 && (
          <span className="fx-chip fx-cond" title={h.saciedad.efectos.join(' · ')}><IconoLinea d={LINEA.alerta} className="fx-chip-ic" />{h.saciedad.texto} ({p.saciedad}/7)</span>
        )}
        {nivel > 0 && (
          <AyudaAgotamiento nivel={nivel} edicion={h.edicion} className="fx-chip fx-cond">
            <IconoCondicion id="agotamiento" tam={26} className="fx-chip-ic" />Agotamiento {nivel}{c.inmunes.some((x) => x.startsWith('Agotamiento')) ? ' (inmune)' : ''}
          </AyudaAgotamiento>
        )}
        {IDS_CONDICION.filter((id) => tieneDnd.has(id)).map((id) => (
          <ChipCondicion key={id} id={id} edicion={h.edicion} inmune={!c.activas.includes(id)} onQuitar={mira ? undefined : () => cambiarCondiciones(p.id, { condiciones: alternarCondicion(p, id) })} />
        ))}
        {otras.map((x) => {
          const mala = CONDICION_MALA.test(x);
          return (
            <span key={x} className={`fx-chip ${mala ? 'fx-cond' : 'fx-efecto'}`}>
              <IconoLinea d={mala ? LINEA.alerta : LINEA.estrella} className="fx-chip-ic" />{x}
              {!mira && <button type="button" className="fx-chip-btn" aria-label={`Quitar ${x}`} onClick={() => cambiarCondiciones(p.id, { condiciones: p.condiciones.filter((c2) => c2 !== x) })}><IconoLinea d={LINEA.cruz} size={12} /></button>}
            </span>
          );
        })}
      </div>
      {editando && (
        <div className="cond-editor">
          <div className="cond-agot">
            <AyudaAgotamiento nivel={nivel} edicion={h.edicion} className="k">Agotamiento</AyudaAgotamiento>
            <button type="button" className="ibtn" aria-label="Bajar un nivel de agotamiento" disabled={!nivel} onClick={() => cambiarCondiciones(p.id, { agotamiento: nivel - 1 })}><Icono d={UI.menos} /></button>
            <output aria-live="polite">{nivel}<small>/{AGOTAMIENTO_MAX}</small></output>
            <button type="button" className="ibtn" aria-label="Subir un nivel de agotamiento" disabled={nivel >= AGOTAMIENTO_MAX} onClick={() => cambiarCondiciones(p.id, { agotamiento: nivel + 1 })}><Icono d={UI.mas} /></button>
            <span className="cond-agot-texto">{nivel ? textoAgotamiento(nivel, h.edicion).join(' · ') : 'Sin agotamiento'}</span>
          </div>
          <div className="chips" role="group" aria-label="Condiciones de D&D">
            {IDS_CONDICION.map((id) => (
              <button
                key={id} type="button" role="checkbox" aria-checked={tieneDnd.has(id)} title={regla(id)}
                className={`chip chip-cond ${tieneDnd.has(id) ? 'on' : ''}`} onClick={() => cambiarCondiciones(p.id, { condiciones: alternarCondicion(p, id) })}
              >
                <IconoCondicion id={id} />{defCondicion(id).nombre}
              </button>
            ))}
          </div>
          <span className="ayuda">Pasa el ratón por encima para ver qué hace cada una con las reglas de {h.edicion}. Un descanso largo quita un nivel de agotamiento.</span>
        </div>
      )}
    </div>
  );
}

/**
 * A 0 PV: los éxitos y fallos, que se tiran desde aquí o se marcan a mano (un crítico son dos fallos, un conjuro puede
 * estabilizar). Se reinician al curarse (automatizacion.ts).
 */
function SalvacionesMuerte({ p, avisar }: { p: Personaje; avisar: Avisar }) {
  const { estado, rol, tirarSalvacionMuerte, marcarSalvacionesMuerte } = useCofre();
  const mira = !!motivoSinPermiso(estado, rol, { personajeId: p.id });
  const [tirando, setTirando] = useState(false);
  const situacion = estadoMuerte(p);
  const tirar = async () => {
    setTirando(true);
    const motivo = await tirarSalvacionMuerte(p.id);
    setTirando(false);
    if (motivo) avisar(motivo, true);
  };
  const fila = (texto: string, campo: 'exitos' | 'fallos') => {
    const n = p.muerte?.[campo] ?? 0;
    return (
      <div className={`fx-muerte-fila ${campo}`} role="group" aria-label={`${texto}: ${n} de ${SALVACIONES_MUERTE}`}>
        <span>{texto}</span>
        {Array.from({ length: SALVACIONES_MUERTE }, (_, i) => (
          <button
            key={i} type="button" disabled={mira} className={i < n ? 'on' : ''} aria-label={`${texto}: marcar ${i + 1}`} aria-pressed={i < n} title="Marcar a mano"
            onClick={() => marcarSalvacionesMuerte(p.id, { [campo]: n === i + 1 ? i : i + 1 })}
          />
        ))}
      </div>
    );
  };
  return (
    <div className={`fx-muerte ${situacion}`} role="group" aria-label="Salvaciones de muerte">
      <div className="fx-muerte-filas">
        {fila('Éxitos', 'exitos')}
        {fila('Fallos', 'fallos')}
      </div>
      {situacion === 'cayendo' && !mira && <button type="button" className="fx-muerte-tirar" disabled={tirando} title="Un d20 contra CD 10: con un 20 natural se levanta con 1 PV y un 1 natural son dos fallos" onClick={tirar}>Tirar salvación</button>}
      {situacion === 'estable' && <b role="status">Estable</b>}
      {situacion === 'muerto' && <b role="status">Sin vida</b>}
    </div>
  );
}

/** PV con barra y daño o curación rápidos: se escribe la cantidad y se pulsa Daño o Curar (Intro = daño). */
function PuntosDeGolpe({ p, h, avisar }: { p: Personaje; h: Hoja; avisar: Avisar }) {
  const { estado, rol, cambiarPv, fijarPvTemporales } = useCofre();
  const mira = soloMirar(rol);
  const descanso = useDescanso();
  const [cantidad, setCantidad] = useState('');
  const max = h.pvMax.total;
  const temp = p.pvTemporales ?? 0;
  const n = Math.max(0, Math.floor(Number(cantidad) || 0));
  const aplicar = (signo: 1 | -1, valor = n) => {
    if (!valor) return;
    // Curar a un muerto: lo avisa el almacén (no hace nada y devuelve null), igual que desde el panel de vida o la Mesa
    const r = cambiarPv(p.id, signo * valor);
    if (!r) return;
    const quien = primerNombre(p.nombre);
    const gastaTemp = r.tempAntes - r.temp;
    avisar(signo < 0
      ? `${quien} recibe ${valor} de daño${gastaTemp ? ` (${gastaTemp} a los temporales)` : ''}: PV ${r.antes} → ${r.despues}${r.despues === 0 ? ' · ¡inconsciente!' : ''}`
      : `${quien} se cura ${r.despues - r.antes}: PV ${r.antes} → ${r.despues}`, signo < 0 && r.despues === 0);
    setCantidad('');
  };
  const ponerTemp = () => {
    if (!n || !fijarPvTemporales(p.id, n)) return;
    avisar(`${primerNombre(p.nombre)} tiene ${n} PV temporales`);
    setCantidad('');
  };
  const pct = Math.max(0, Math.min(100, (h.pvActual / max) * 100));
  // El selector solo cambia el número escrito: el daño o la curación los siguen aplicando los botones
  const pasoCantidad = (d: 1 | -1) => { const v = n + d; setCantidad(v > 0 ? String(v) : ''); };
  return (
    <div className="fx-pv" title={desglose(h.pvMax)}>
      <h3 className="fx-titulo">Puntos de golpe</h3>
      <div className="fx-pv-cifras">
        <b className={h.pvActual === 0 ? 'cero' : pct <= 25 ? 'bajo' : ''}>{h.pvActual}<small><span>/</span>{max}</small></b>
        {temp > 0 && <span className="fx-pv-temp" title={`${temp} PV temporales: el daño los gasta primero`}><IconoLinea d={LINEA.escudo} size={20} />+{temp}</span>}
      </div>
      <div className="fx-pv-barra">
        {!mira && <button type="button" className="fx-pv-rapido menos" aria-label="Quitar 1 PV" title="Restar 1 PV" onClick={() => aplicar(-1, 1)}><IconoLinea d={LINEA.menos} /></button>}
        <BarraVida actual={h.pvActual} max={max} temp={temp} alto={14} etiqueta={`PV de ${p.nombre}`} />
        {!mira && <button type="button" className="fx-pv-rapido mas" aria-label="Sumar 1 PV" title="Sumar 1 PV" onClick={() => aplicar(1, 1)}><IconoLinea d={LINEA.mas} /></button>}
      </div>
      {p.pvActual === 0 && automatico(estado, 'ceroPv') && <SalvacionesMuerte p={p} avisar={avisar} />}
      {!mira && <form className="fx-pv-accion" onSubmit={(e) => { e.preventDefault(); aplicar(-1); }}>
        <div className="fx-cantidad">
          <button type="button" aria-label="Bajar la cantidad" onClick={() => pasoCantidad(-1)}><IconoLinea d={LINEA.menos} size={16} /></button>
          <EntradaNumero min={0} inputMode="numeric" placeholder="0" aria-label="Cantidad de daño o curación" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
          <button type="button" aria-label="Subir la cantidad" onClick={() => pasoCantidad(1)}><IconoLinea d={LINEA.mas} size={16} /></button>
        </div>
        <div className="fx-pv-botones">
          <button type="button" className="dano" disabled={!n} onClick={() => aplicar(-1)}>Daño</button>
          <button type="button" className="cura" disabled={!n} onClick={() => aplicar(1)}>Curar</button>
          <button type="button" className="temp" disabled={!n} title="Poner PV temporales (no se suman: se quedan los nuevos)" onClick={ponerTemp}>Temp.</button>
        </div>
      </form>}
      {!mira && <div className="fx-descansos">
        <button type="button" onClick={() => descanso({ tipo: 'corto', ids: [p.id] })} title="Una hora: gasta dados de golpe para curarte">
          <IconoLinea d={LINEA.tienda} />Descanso Corto
        </button>
        <button type="button" onClick={() => descanso({ tipo: 'largo', ids: [p.id] })} title="Ocho horas: PV, dados de golpe, espacios y usos">
          <IconoLinea d={LINEA.chispas} />Descanso Largo
        </button>
      </div>}
    </div>
  );
}

// ── Equipo ─────────────────────────────────────────────────────────

const claseVel = (h: Hoja) => (h.velocidad.caminar.total < h.velocidad.caminar.base ? 'baja' : h.velocidad.caminar.total > h.velocidad.caminar.base ? 'sube' : '');

export function Equipo({ p, h, busqueda }: { p: Personaje; h: Hoja; busqueda: string }) {
  const { estado, rol, cambiarImagen } = useCofre();
  const abrirImagen = useAbrirImagen();
  const sintonia = useSintonia();
  const doble = useDobleClic();
  const { props } = useInteraccion(busqueda, sintonia);
  const fichero = useRef<HTMLInputElement>(null);
  const eq = (r: 'cuerpoACuerpo' | 'distancia') => equipadoEn(estado, p.id, r, 0);
  const armaCaC = eq('cuerpoACuerpo'), armaDist = eq('distancia');
  const atqM = h.ataques.find((a) => a.ranura === 'cuerpoACuerpo' && a.indice === 0);
  const atqR = h.ataques.find((a) => a.ranura === 'distancia' && a.indice === 0);
  const sint = sintonizadosDe(estado, p.id), maxSint = maxSintonizados(estado, p.id);
  const silueta = SILUETA_ARMA[(armaCaC ?? armaDist)?.icono as ClaveIcono];

  const ranura = (r: Parameters<typeof RanuraEquipo>[0]['ranura'], i: number, ic: ClaveIcono, etiqueta?: string) => (
    <RanuraEquipo key={r + i} p={p} ranura={r} indice={i} fantasma={ic} etiqueta={etiqueta} busqueda={busqueda} extra="big" onDoble={doble} />
  );

  return (
    <section className={`equipo ${p.imagenUrl ? 'con-fondo' : ''}`} aria-label="Equipo" style={{ '--tinte': p.color } as CSSProperties}>
      <div className="equipo-aura" aria-hidden="true" />
      {p.imagenUrl ? (
        <img className="fondo-pj" src={p.imagenUrl} alt={`Imagen de ${p.nombre}`} />
      ) : (
        <Silueta className="equipo-fig" tinte={p.color} id={`ind-${p.id}`} arma={silueta} aura={false} />
      )}

      <div className="sintonia">
        <span>Sintonización <b>{sint.length} / {maxSint}</b></span>
        <div>
          {Array.from({ length: maxSint }, (_, i) => {
            const o = sint[i];
            return o ? (
              <div key={o.id} role="button" className={`slot has rombo-s ${CLASE_RAREZA[o.rareza]}`} aria-label={`Sintonizado: ${o.nombre}. Doble clic para desintonizar`} {...props(o)} onPointerDown={undefined}>
                <ImagenObjeto o={o} />
              </div>
            ) : (
              <div key={`l${i}`} className="slot ghost rombo-s" role="img" aria-label="Ranura de sintonización libre"><Icono d={ESTRELLA} /></div>
            );
          })}
        </div>
      </div>

      {p.forma && (
        <div className="equipo-forma" role="status">
          <span><Imagen src={p.forma.ficha.tokenUrl} alt="" draggable={false} siFalla={<Icono d={UI.garra} />} /></span>
          <div>
            <b>{p.forma.ficha.nombre}</b>
            <small>{p.forma.conjuro?.nombre ?? 'Forma salvaje'}{p.pvTemporales ? ` · ${p.pvTemporales} PV temporales` : ''}{p.forma.pvPropio != null ? ` · al volver, ${p.forma.pvPropio} PV` : ''}</small>
          </div>
        </div>
      )}

      {!motivoSinPermiso(estado, rol, { personajeId: p.id }) && (
        <button type="button" className="pbtn equipo-cam" title="Cambiar la imagen del personaje" onClick={() => fichero.current?.click()}>
          <Icono d={UI.camara} />Cambiar imagen
        </button>
      )}
      <input
        ref={fichero} type="file" accept="image/*" hidden
        onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; const url = f && await abrirImagen(f); if (url) cambiarImagen(p.id, url); }}
      />

      <div className="equipo-izq">{IZQ.map(([r, ic]) => ranura(r, 0, ic))}</div>
      <div className="equipo-dcha">{DCHA.map(([r, i, ic]) => ranura(r, i, ic))}</div>

      <div className="equipo-armas">
        <div>
          <span className="lbl">Cuerpo a cuerpo</span>
          <div className="par">{ranura('cuerpoACuerpo', 0, 'sword', 'Mano principal')}{ranura('cuerpoACuerpo', 1, 'shield', 'Mano secundaria')}</div>
          {atqM && <div className="atq"><TiroAtaque p={p} a={atqM}><b className={atqM.bono.desv?.length ? 'desv' : ''}>{conSigno(atqM.bono.total)}</b></TiroAtaque><TiroDano p={p} a={atqM}><span>{`${atqM.dano} ${atqM.tipo ?? ''}`}</span></TiroDano></div>}
          <div className="atq-desarmado">
            <span className="lbl">Desarmado</span>
            <div className="atq"><TiroAtaque p={p} a={h.desarmado}><b className={h.desarmado.bono.desv?.length ? 'desv' : ''}>{conSigno(h.desarmado.bono.total)}</b></TiroAtaque><TiroDano p={p} a={h.desarmado}><span>{`${h.desarmado.dano} ${h.desarmado.tipo ?? ''}`}</span></TiroDano></div>
          </div>
          {h.naturales.length > 0 && (
            <div className="atq-naturales" aria-label="Armas de sus rasgos">
              {h.naturales.map((a) => (
                <div key={a.objeto.id} className="atq-natural" title={a.notas.join(' · ')}>
                  <span className="lbl">{a.objeto.nombre}</span>
                  <div className="atq"><TiroAtaque p={p} a={a}><b className={a.bono.desv?.length ? 'desv' : ''}>{conSigno(a.bono.total)}</b></TiroAtaque><TiroDano p={p} a={a}><span>{`${a.dano} ${a.tipo ?? ''}`}</span></TiroDano></div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="ca grande" aria-label={`Clase de armadura ${h.ca.total}`} title={desglose(h.ca)}>
          <svg viewBox="0 0 76 84" width="96" height="106" aria-hidden="true">
            <path d="M38 3l32 10v26c0 20-14 34-32 42C20 73 6 59 6 39V13z" fill="#0f0c0a" stroke="#b89a55" strokeWidth="1.4" />
            <path d="M38 9l26 8v22c0 16-11 28-26 35C23 67 12 55 12 39V17z" fill="none" stroke="#4d3e25" />
            <path d="M30 6l8-5 8 5" fill="none" stroke="#e2c27a" strokeWidth="1.2" />
          </svg>
          <span>CA</span>
          <span>{h.ca.total}</span>
        </div>
        <div>
          <span className="lbl">A distancia</span>
          <div className="par">{ranura('distancia', 0, 'bow')}{ranura('distancia', 1, 'dagger', 'Mano secundaria')}</div>
          <div className="atq">{atqR ? <><TiroDano p={p} a={atqR}><span>{`${atqR.dano} ${atqR.tipo ?? ''}`}</span></TiroDano><TiroAtaque p={p} a={atqR}><b className={atqR.bono.desv?.length ? 'desv' : ''}>{conSigno(atqR.bono.total)}</b></TiroAtaque></> : <><span>Sin arma</span><b>—</b></>}</div>
        </div>
      </div>
    </section>
  );
}

// ── Inventario ─────────────────────────────────────────────────────

/** Lo que lleva encima y en qué tramo está. Solo con la herramienta «Peso y carga». */
export function BarraCarga({ h }: { h: Hoja }) {
  const peso = h.carga, max = h.cargaMax, tramo = h.tramo;
  return (
    <div className="carga-tramos" title={`${fmtKg(peso)} / ${max} kg`}>
      <Icono d={UI.peso} />
      <div>
        <div className="tramos">
          <div style={{ background: 'rgb(from var(--t-c9a65a) r g b / .14)', borderColor: 'var(--t-4d3e25)' }} />
          <div style={{ background: 'rgba(224,136,58,.12)', borderColor: '#5a3a1f' }} />
          <div style={{ background: 'rgba(224,83,77,.12)', borderColor: '#5a2321' }} />
          <div className="relleno" style={{ width: `${Math.min(100, (peso / max) * 100)}%`, background: `linear-gradient(90deg, ${tramo.color}aa, ${tramo.color})`, boxShadow: `0 0 8px ${tramo.color}80` }} />
        </div>
        <div className="umbrales-carga" aria-label="Pesos en los que cambia la carga">
          <span style={{ left: '33.3%' }}>{fmtKg(max / 3)}</span>
          <span style={{ left: '66.6%' }}>{fmtKg((max * 2) / 3)}</span>
        </div>
      </div>
      <span className="estado-carga" style={{ color: tramo.color }}>{tramo.nombre}<small>{fmtKg(peso)} / {fmtKg(max)} kg</small></span>
    </div>
  );
}

export function Inventario({ p, h, busqueda }: { p: Personaje; h: Hoja; busqueda: string }) {
  const { estado, validar, rol } = useCofre();
  const editor = useEditor();
  const { ordenar } = useCofre();
  const doble = useDobleClic();
  const { arrastre } = useInteraccion(busqueda, doble);
  const dueno = { tipo: 'personaje' as const, id: p.id };

  // Lo de dentro de las bolsas va en la ventana de cada bolsa
  const inventario = inventarioDe(estado, { tipo: 'personaje', id: p.id });
  const enBolsas = objetosDe(estado, { tipo: 'personaje', id: p.id }).filter((o) => o.dentroDe).length;

  const esOrigen = arrastre?.objeto.propietario.tipo === 'personaje' && arrastre.objeto.propietario.id === p.id;
  // Apunta al inventario (no a una ranura de equipo) desde fuera: si no cabe, se dice por qué
  const apunta = !!arrastre?.objetivo && baseDe(arrastre.objetivo.clave) === `pj:${p.id}` && !esOrigen;
  const v = arrastre ? validar(arrastre.objeto.id, { propietario: dueno }) : null;

  return (
    <section className="panel inventario" aria-label={`Inventario de ${p.nombre}`}>
      <Esquinas />
      <header>
        <h2>Inventario <span>· {cuantos(inventario.length, 'objeto', 'objetos')}{enBolsas ? ` · ${enBolsas} en bolsas` : ''}</span></h2>
        {!motivoSinPermiso(estado, rol, { personajeId: p.id }) && <BotonMenu className="chip chip-i" etiqueta="Ordenar inventario" lado="dcha" opciones={[{ titulo: 'Ordenar por' }, ...ordenesDe(estado).map((o) => ({ texto: o.texto, icono: UI.ordenar, onClick: () => ordenar(dueno, o.id) }))]}>
          <Icono d={UI.ordenar} />Ordenar
        </BotonMenu>}
        {rol?.tipo !== 'espectador' && (
          <button type="button" className="chip on chip-i" onClick={() => editor.nuevo({ propietario: { tipo: 'personaje', id: p.id } })}>
            <Icono d={UI.mas} />Añadir objeto
          </button>
        )}
      </header>
      <RejillaObjetos
        className="rejilla ind" aria-label={`Objetos de ${p.nombre}`} objetos={inventario} dueno={dueno} minimo={84} porFila={6}
        busqueda={busqueda} onDoble={doble} porCelda valido={!!v?.ok}
      />
      {apunta && v && !v.ok && <div className="aviso error inv-aviso" role="alert">{v.motivo}</div>}

      <footer>
        {usa(estado, 'peso') && <BarraCarga h={h} />}
        {/* La bolsa de monedas: siempre la lleva, no se puede soltar ni vender; al pulsarla se abre */}
        <BotonBolsaMonedas bolsa={{ personajeId: p.id }} className="monedas-p">
          <span className="monedas-p-txt">
            <span>Bolsa de monedas</span>
            <span className="monedas-p-cifras">
              {MONEDAS.filter((m) => monedasActivas(estado).includes(m.k)).map((m) => (
                <span key={m.k} className="moneda-v"><Moneda {...m} />{fmtNum(p.monedas[m.k])}</span>
              ))}
            </span>
          </span>
        </BotonBolsaMonedas>
      </footer>
    </section>
  );
}
