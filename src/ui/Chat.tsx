// Registro de partida: un panel que sale del borde derecho con el chat de la mesa, las tiradas de dados y los
// rasgos que se enseñan con el ojo, cada uno como una tarjeta con el color y el retrato de quien la hace. El mensaje
// de un ataque (de un arma o de un rasgo) lleva su botón de daño, crítico si el d20 lo fue, y el daño sale dentro de
// la misma tarjeta. La pestaña Registro lo tiene todo, la de Chat solo la conversación y la de Rasgos, los rasgos de
// cada personaje a mano. Se escribe en la misma barra: lo que empieza por dados se tira y lo demás es un mensaje.

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { recetaDe } from '../domain/rasgosAuto';

const DialogoRasgo = ventanaDiferida('el rasgo', () => import('./UsarRasgo').then((m) => m.DialogoRasgo));
import { createPortal } from 'react-dom';
import {
  carasDe, CASEROS, crearTirada, critico, criticoDe, descartados, ESTILO_DM, estiloDe, formula, formulaCritica, formulaDe, parsearFormula, partesDe, QUIEN_DM, textoRango, total,
  type DadoEstandar, type ParteResuelta, type Seleccion, type TipoDado, type Tirada,
} from '../domain/dados';
import { tiradaDano, tiradaDeValor } from '../domain/ataques';
import { alternarExtra, extrasOfrecidos } from '../domain/furtivo';
import { conMarcas } from '../domain/marcas';
import { HABILIDADES, NOMBRE_HAB } from '../domain/catalogo';
import { hoja } from '../domain/hoja';
import {
  ataqueTirado, claveSalvacion, estadoEfecto, resolucionDe, salvacionDeEfecto, supera, textoDisparo, textoTipoEfecto, tiradasDeEfecto, tirarEfecto, type ContextoEfecto, type Resolucion,
} from '../domain/efectosAtaque';
import { cdDe, mecanicaDe, nombreCar, nombreTipo, tiradasDe } from '../domain/habilidades';
import { formulaPlana } from '../domain/lanzamiento';
import { MENSAJE_MAX, parsearComando, respuestas, type LineaChat } from '../domain/registro';
import { conSigno, personajeDelJugador, primerNombre } from '../domain/reglas';
import { anotarEfimero, REPETIR_ESCRIBIENDO_MS, textoEscribiendo, type Escribiendo } from '../domain/presencia';
import { identidadDe, soloMirar } from '../domain/roles';
import type { Caracteristica, EfectoAtaque, EntradaRegistro, Estado, Habilidad, Personaje, TarjetaLanzamiento } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { reglasMesaDe } from '../domain/reglasMesa';
import { elegirModoSiguiente, useModoSiguiente, type ModoElegido } from '../store/modoSiguiente';
import { useAvisar } from './avisos';
import { conUnaVez } from '../domain/unaVez';
import { formulaSiguiente, siguienteConMarcas, useTirarSiguiente } from './TirarArma';
import { useChat } from './chatCtx';
import { bonosDe, conjuroDe, estiloTipo, textoBoton, useTirarRasgo } from './Habilidades';
import { TiradasCriaturaPublicada } from './HabilidadCriatura';
import { PruebaCriatura } from './PruebaCriatura';
import { ListaRasgos } from './ListaRasgos';
import { UI } from './iconos';
import { DADOS } from './iconosJuego';
import { CosteConIcono } from './IconoAccion';
import { Icono, ImagenObjeto, iniciales } from './piezas';
import { esIlustracion, IconoRasgo } from './glifos';
import { estiloTipoDano, IconoLinea } from './iconosFicha';
import { ataqueDeRef, useTirarArma } from './TirarArma';
import { BotonesAplicar, TarjetaAplicacion } from './Aplicar';
import { FilasGolpes, FilasPendientes, FilasSalvacion } from './FilasTarjeta';
import { BotonesMejora, useSalvarPendiente } from './SalvarPendiente';
import { faltanParaDano } from '../domain/salvacionesPendientes';
import { motivoSalvarEfecto, salvacionPedida } from '../domain/trasGolpe';
import { contraCa } from '../domain/objetivos';
import { Contrahechizos, Reacciones, ReaccionesCriaturas } from './Reacciones';
import { TarjetaPedida } from './Pedidas';
import { BotonCambioSitio } from './BotonCambioSitio';
import { BotonEmpuje } from './BotonEmpuje';
import { BotonTeletransporte } from './BotonTeletransporte';
import { ConLaVista } from './ConLaVista';
import { conSol, percepcionAlSol } from '../domain/sol';
import { sinAcentos as normal } from '../domain/texto';
import { golpesDe, type EsperaRespuesta } from '../domain/ventanaRespuesta';
import { AtajosTirada } from './mesa/AtajosTirada';
import { instancia } from '../domain/actor';
import { puedeResistir, resistenciaLegendaria } from '../domain/resistenciaLegendaria';
import { ConcentracionEnEspera } from './ConcentracionFallada';
import { Imagen } from './Imagen';
import { ventanaDiferida } from './pantallaDiferida';
import { EntradaNumero } from './EntradaNumero';

/** Color de quien firma: su personaje, el DM o el oro de la interfaz. */
function colorDe(e: Estado, quien?: string) {
  if (quien === QUIEN_DM) return ESTILO_DM.tinta;
  return e.personajes.find((p) => p.id === quien)?.color ?? '#c9a65a';
}

const hora = (f: number) => new Date(f).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

/** El cuerpo del registro (la lista, quién escribe y la barra, o los rasgos): se carga al abrir el registro (PanelChat.tsx). */
export function CuerpoChat({ lineas, todas, yo, soloChat, habilidades }: { lineas: LineaChat[]; todas: LineaChat[]; yo?: string; soloChat: boolean; habilidades: boolean }) {
  if (habilidades) return <PestanaHabilidades />;
  return (
    <>
      <ListaLineas lineas={lineas} todas={todas} yo={yo} soloChat={soloChat} />
      <AvisoEscribiendo />
      <BarraEscribir soloChat={soloChat} />
    </>
  );
}

/** La lista, pegada abajo mientras se está abajo; si se ha subido a leer, avisa de lo nuevo sin moverla. */
function ListaLineas({ lineas, todas, yo, soloChat }: { lineas: LineaChat[]; todas: LineaChat[]; yo?: string; soloChat: boolean }) {
  const { estado } = useCofre();
  const caja = useRef<HTMLOListElement>(null);
  const abajo = useRef(true);
  const [pendientes, setPendientes] = useState(0);
  const respuestasDe = useCallback((id: string) => respuestas(todas, id), [todas]);

  // Con el registro lleno cada línea nueva saca la más vieja y la longitud no cambia: se mira la última
  const ultimaLinea = todas[todas.length - 1];
  const ultimaId = ultimaLinea?.id;
  const esMia = !!yo && ultimaLinea?.quien === yo;
  useLayoutEffect(() => {
    const c = caja.current;
    if (!c) return;
    // Lo que escribe uno mismo siempre se ve, aunque hubiera subido a leer
    if (abajo.current || esMia) { c.scrollTop = c.scrollHeight; abajo.current = true; setPendientes(0); } else setPendientes((x) => x + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ultimaId, soloChat]);
  const alDesplazar = () => {
    const c = caja.current!;
    abajo.current = c.scrollHeight - c.scrollTop - c.clientHeight < 40;
    if (abajo.current) setPendientes(0);
  };
  const bajar = () => { const c = caja.current!; c.scrollTop = c.scrollHeight; abajo.current = true; setPendientes(0); };

  return (
    <div className="chat-cuerpo">
      <ol ref={caja} className="chat-lista" onScroll={alDesplazar} aria-live="polite">
        {!lineas.length && (
          <li className="chat-vacio">
            <Icono d={DADOS.d20} size={40} />
            {soloChat ? 'Todavía no hay mensajes. Escribe abajo para hablar con la mesa o manda un privado.' : 'Aquí saldrán los mensajes, las tiradas de la party y los rasgos que enseñéis con el ojo.'}
          </li>
        )}
        {lineas.map((l) => {
          const p = estado.personajes.find((x) => x.id === l.quien);
          const estilo = { '--c': colorDe(estado, l.quien) } as CSSProperties;
          return (
            <li key={l.id} style={estilo}>
              {l.tipo === 'mensaje' && <TarjetaMensaje l={l} p={p} mio={!!yo && l.quien === yo} />}
              {l.tipo === 'tirada' && <TarjetaTirada l={l} p={p} danos={ataqueTirado(l) || l.siguiente || l.efectos?.length ? respuestasDe(l.id) : []} />}
              {l.tipo === 'habilidad' && <TarjetaHab l={l} p={p} colgadas={l.habilidad.efectosAtaque?.length ? respuestasDe(l.id) : []} />}
              {l.tipo === 'aplicacion' && <TarjetaAplicacion l={l} />}
              {l.tipo === 'pedida' && <TarjetaPedida l={l} />}
              {l.tipo === 'lanzamiento' && <TarjetaLanz l={l} p={p} danos={l.lanzamiento.danoPendiente || l.lanzamiento.efectosAtaque?.length ? respuestasDe(l.id) : []} />}
            </li>
          );
        })}
      </ol>
      {pendientes > 0 && <button type="button" className="chat-bajar" onClick={bajar}>↓ {pendientes} nueva{pendientes > 1 ? 's' : ''}</button>}
    </div>
  );
}

/** Retrato redondo con el color del personaje (o sus iniciales, o «DM»). */
function Retrato({ p, autor }: { p?: Personaje; autor: string }) {
  return <span className="tj-retrato"><Imagen src={p?.imagenUrl} alt="" siFalla={p ? iniciales(p.nombre) : autor === 'DM' ? 'DM' : iniciales(autor) || '?'} /></span>;
}

function Cabecera({ l, p, nombre, titulo, extra, icono }: { l: LineaChat; p?: Personaje; /** Quién lo hace, si no es quien firma (una criatura del Máster). */ nombre?: string; titulo: ReactNode; extra?: ReactNode; icono?: ReactNode }) {
  return (
    <header className="tj-cab">
      <Retrato p={p} autor={l.autor} />
      <div className="tj-quien">
        <b>{nombre ?? l.autor}</b>
        <span className="tj-titulo">{titulo}</span>
      </div>
      {icono}
      <div className="tj-hora">
        {extra}
        <time>{hora(l.fecha)}</time>
      </div>
    </header>
  );
}

/**
 * Algo con su ayuda flotante al pasar el ratón (o al llegar con el teclado): la cuenta de los dados, a lo Roll20. La
 * ayuda sale fuera del registro (en el body) para que el panel, que tiene scroll, no la corte.
 */
function ConAyuda({ ayuda, className, style, children }: { ayuda: ReactNode; className?: string; style?: CSSProperties; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const globo = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number; abajo: boolean } | null>(null);
  const abrir = () => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const abajo = r.top < 160;
    setPos({ x: r.left + r.width / 2, y: abajo ? r.bottom + 10 : r.top - 10, abajo });
  };
  // Que no se salga por los lados de la ventana
  useLayoutEffect(() => {
    const g = globo.current;
    if (!g || !pos) return;
    const ancho = g.offsetWidth;
    const x = Math.min(Math.max(pos.x, ancho / 2 + 8), window.innerWidth - ancho / 2 - 8);
    g.style.left = `${x}px`;
  }, [pos]);
  return (
    <div
      ref={ref} className={`tj-con-ayuda ${className ?? ''}`} style={style} tabIndex={0}
      onMouseEnter={abrir} onMouseLeave={() => setPos(null)} onFocus={abrir} onBlur={() => setPos(null)}
    >
      {children}
      {pos && createPortal(
        <div ref={globo} role="tooltip" className={`tj-ayuda ${pos.abajo ? 'abajo' : ''}`} style={{ left: pos.x, top: pos.y }}>{ayuda}</div>,
        document.body,
      )}
    </div>
  );
}

/**
 * «(10+1+8) + (2+3) + 6»: lo que ha sacado cada dado, agrupado por tipo de dado. El máximo de un dado sale en verde y
 * el 1 en rojo; los d20 que no cuentan por ventaja o desventaja, tachados.
 */
function Cuenta({ dados, modificador, fuera }: { dados: { tipo: TipoDado; valor: number }[]; modificador: number; fuera?: Set<number> }) {
  const grupos: { tipo: TipoDado; menos: boolean; xs: { valor: number; i: number }[] }[] = [];
  dados.forEach((d, i) => {
    // Los que restan (Perdición), aparte y con su signo
    const menos = d.valor < 0, valor = Math.abs(d.valor);
    const g = grupos.find((x) => x.tipo === d.tipo && x.menos === menos);
    if (g) g.xs.push({ valor, i }); else grupos.push({ tipo: d.tipo, menos, xs: [{ valor, i }] });
  });
  return (
    <span className="tj-cuenta">
      {grupos.map((g, k) => (
        <span key={`${g.tipo}${g.menos}`}>
          {(k > 0 || g.menos) && <i> {g.menos ? '−' : '+'} </i>}
          {g.xs.length > 1 && <i>(</i>}
          {g.xs.map((x, j) => (
            <span key={x.i}>
              {j > 0 && <i>{fuera?.has(x.i) || fuera?.has(g.xs[j - 1].i) ? ' · ' : '+'}</i>}
              <b className={`${fuera?.has(x.i) ? 'fuera' : ''} ${x.valor === carasDe(g.tipo) ? 'max' : x.valor === 1 ? 'min' : ''}`}>{x.valor}</b>
            </span>
          ))}
          {g.xs.length > 1 && <i>)</i>}
        </span>
      ))}
      {modificador ? <i> {modificador > 0 ? '+' : '−'} {Math.abs(modificador)}</i> : null}
    </span>
  );
}

/** La ayuda de una tirada o de uno de sus tipos de daño: qué es, su fórmula y la cuenta con el resultado. */
function AyudaTirada({ titulo, icono, formulaTxt, dados, modificador, resultado, fuera, nota }: {
  titulo: string; icono?: string | null; formulaTxt: string; dados: { tipo: TipoDado; valor: number }[]; modificador: number; resultado: number; fuera?: Set<number>; nota?: string;
}) {
  return (
    <>
      <span className="tj-ayuda-cab">{icono && <IconoLinea d={icono} size={13} />}{titulo}<small>{formulaTxt}</small></span>
      <span className="tj-ayuda-linea"><Cuenta dados={dados} modificador={modificador} fuera={fuera} /><i> = </i><b>{resultado}</b></span>
      {nota && <small className="tj-ayuda-nota">{nota}</small>}
    </>
  );
}

/** Los dados de un componente como una selección, para escribir su fórmula («2d6»). */
const seleccionDe = (dados: ParteResuelta['dados']): Seleccion => dados.reduce<Seleccion>((s, d) => ({ ...s, [d.tipo]: (s[d.tipo] ?? 0) + 1 }), {});

/** ¿Es una tirada de un d20 (o dos, con ventaja o desventaja)? Entonces se enseña cada d20 con su total, a lo Roll20. */
const indicesD20 = (t: Tirada) => t.dados.flatMap((d, i) => (d.tipo === 'd20' ? [i] : []));
const esDeD20 = (t: Tirada) => { const n = indicesD20(t).length; return n === 1 || (!!t.modo && n === 2); };

/** Una flecha de un lado a otro: el alcance del ataque. */
const LINEA_ALCANCE = 'M3 12h18 M6 8l-3 4 3 4 M18 8l3 4-3 4';

/**
 * Una tirada de d20 en números grandes, a lo Roll20: con ventaja o desventaja salen los dos, el que cuenta brillante y
 * el otro apagado. Un 20 natural (o desde el rango del arma) sale en verde y un 1 en rojo, aunque sea el d20 que no
 * cuenta. Debajo, la fórmula y, en pequeño, el alcance del ataque. Al pasar el ratón, la cuenta.
 */
function ResultadoD20({ t, pequeno, alcance }: { t: Tirada; pequeno?: boolean; alcance?: string }) {
  const fuera = descartados(t);
  const d20 = indicesD20(t);
  // Lo que suma todo lo que no es el d20: el modificador y otros dados (Bendición)
  const resto = t.dados.reduce((s, d) => s + (d.tipo === 'd20' ? 0 : d.valor), 0) + t.modificador;
  const crit = criticoDe(t);
  return (
    <div className={`tj-d20 ${pequeno ? 'pequeno' : ''} ${crit ?? ''} ${d20.length > 1 ? 'doble' : ''}`}>
      <div className="tj-tiros">
        {d20.map((i) => {
          const d = t.dados[i];
          const marca = t.sinCritico ? null : critico(d, t.critMin);
          const suyos = t.dados.filter((x, j) => x.tipo !== 'd20' || j === i);
          const valor = t.minimo == null ? d.valor + resto : Math.max(t.minimo, d.valor + resto);
          return (
            <ConAyuda
              key={i} className={`tj-tiro ${fuera.has(i) ? 'fuera' : 'cuenta'} ${marca ?? ''}`}
              ayuda={<AyudaTirada
                titulo={fuera.has(i) ? `No cuenta (${t.modo})` : 'Tirada'} formulaTxt={formula(seleccionDe(suyos), t.modificador)}
                dados={suyos} modificador={t.modificador} resultado={valor}
                nota={marca === 'exito' ? `${d.valor} natural: ¡crítico!` : marca === 'pifia' ? '1 natural: pifia' : undefined}
              />}
            >
              <b>{valor}</b>
              <small>{marca === 'exito' ? `${d.valor} natural` : marca === 'pifia' ? '1 natural' : `d20 · ${d.valor}`}</small>
            </ConAyuda>
          );
        })}
      </div>
      <div className="tj-d20-pie">
        {t.modo && <span className={`tj-modo ${t.modo}`} title={t.modo === 'ventaja' ? 'Dos d20: cuenta el más alto' : 'Dos d20: cuenta el más bajo'}>{t.modo === 'ventaja' ? 'Ventaja' : 'Desventaja'}</span>}
        <span className="tj-formula">{formulaDe(t)}{t.critMin && t.critMin < 20 ? ` · crítico ${textoRango(t.critMin)}` : ''}</span>
        {alcance && <span className="tj-alcance" title="Alcance"><IconoLinea d={LINEA_ALCANCE} size={12} />{alcance}</span>}
      </div>
    </div>
  );
}

/**
 * Una suma de dados (el daño, la curación o una tirada cualquiera): el total en grande y, si es un daño, cada tipo en
 * su fila con su número y una barra con lo que pesa en el total. Los dados no salen: con muchos se satura. Su cuenta
 * sale al pasar el ratón por el total o por cada tipo.
 */
function ResultadoSuma({ t, pequeno }: { t: Tirada; pequeno?: boolean }) {
  const tot = total(t);
  const partes = partesDe(t);
  // Un daño de un solo tipo lo dice su motivo («Espada larga · daño cortante»)
  const tipoUnico = !partes && /·\s*da[ñn]o\b/i.test(t.motivo ?? '') ? tipoDeMotivo(t.motivo ?? '') : undefined;
  const filas: ParteResuelta[] = partes ?? (tipoUnico ? [{ tipo: tipoUnico, dados: t.dados, modificador: t.modificador, total: tot }] : []);
  return (
    <div className={`tj-suma ${pequeno ? 'pequeno' : ''} ${t.danoCritico ? 'critico' : ''}`}>
      <ConAyuda
        className="tj-suma-total"
        ayuda={<AyudaTirada titulo={filas.length > 1 ? 'Daño total' : 'Tirada'} formulaTxt={formulaDe(t)} dados={t.dados} modificador={t.modificador} resultado={tot} nota={t.danoCritico ? 'Daño de un golpe crítico' : undefined} />}
      >
        <b>{tot}</b>
        <small>{t.danoCritico ? 'crítico' : filas.length > 1 ? 'total' : formulaDe(t).replace(/\s+/g, '')}</small>
      </ConAyuda>
      {filas.length > 0 && (
        <ul className="tj-tipos">
          {filas.map((x, i) => {
            const e = estiloTipoDano(x.tipo);
            const f = formula(seleccionDe(x.dados), x.modificador);
            return (
              <li key={i} className={e.color ? `tjd tjd-${e.color}` : 'tjd-fisico'} style={{ '--peso': `${tot > 0 ? Math.round((x.total / tot) * 100) : 0}%` } as CSSProperties}>
                <ConAyuda
                  className="tj-tipo"
                  ayuda={<AyudaTirada titulo={e.nombre} icono={e.d} formulaTxt={f} dados={x.dados} modificador={x.modificador} resultado={x.total} nota={x.origen ? `De ${x.origen}` : undefined} />}
                >
                  <span className="tj-tipo-k"><Imagen className="ic-dano" src={e.icono} alt="" width={18} height={18} draggable={false} siFalla={e.d && <IconoLinea d={e.d} size={14} />} />{e.nombre}</span>
                  <b className="tj-tipo-n">{x.total}</b>
                </ConAyuda>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Una tirada en el registro: la de d20 a lo Roll20 y las demás como una suma con sus tipos de daño. */
function Resultado({ t, pequeno, alcance }: { t: Tirada; pequeno?: boolean; alcance?: string }) {
  return esDeD20(t) ? <ResultadoD20 t={t} pequeno={pequeno} alcance={alcance} /> : <ResultadoSuma t={t} pequeno={pequeno} />;
}

/** El botón que tira el daño de un ataque o de un conjuro: el nombre del arma, del conjuro o del rasgo; la fórmula, al pasar el ratón. */
function BotonDano({ nombre, formulaTxt, critico: esCritico, tirando, onClick, que = 'Daño', clase = '' }: {
  nombre: string; formulaTxt: string; critico?: boolean; tirando?: boolean; onClick: () => void; que?: string; clase?: string;
}) {
  return (
    <button
      type="button" className={`tj-boton tj-boton-dano ${esCritico ? 'critico' : clase}`} disabled={tirando} onClick={onClick}
      title={formulaTxt ? `${esCritico ? 'Daño crítico' : que}: ${formulaTxt}` : undefined}
    >
      <Icono d={DADOS.d6} size={16} />
      {tirando ? 'Tirando…' : <><span className="tj-boton-nombre">{nombre}</span><small>{esCritico ? 'daño crítico' : que.toLowerCase()}</small></>}
    </button>
  );
}


/** El tipo de daño del motivo de una parte («Rayo de escarcha · daño frío» → «frío»), sin «(crítico)». */
const tipoDeMotivo = (motivo: string) => motivo.match(/·\s*da[ñn]o\s+([^·(]+)/i)?.[1].trim() || undefined;

/** Quien puede decidir sobre un mensaje: su jugador o el DM; un espectador, nunca. */
function usePuedo(quien?: string) {
  const { rol, sinPermiso } = useCofre();
  if (soloMirar(rol)) return false;
  if (!quien || quien === QUIEN_DM) return rol?.tipo === 'dm';
  return !sinPermiso({ personajeId: quien });
}

/** ¿Impacta? Lo confirma quien ataca (o el DM); un crítico impacta y una pifia falla sin preguntar. */
function FilaImpacto({ l, resol, puedo }: { l: LineaChat; resol: Resolucion; puedo: boolean }) {
  const { estado, rol, confirmarImpacto } = useCofre();
  // Contra quién (A2.8): la CA de una criatura solo la ve el DM; la de un personaje, todos
  const contra = l.tipo === 'tirada' ? contraCa(estado, l.tirada, l.objetivos, l.cobertura, l.masCa) : [];
  const verCa = (id: string) => rol?.tipo === 'dm' || estado.personajes.some((p) => p.id === id);
  const sugerido = contra.length === 1 ? contra[0].impacta : null;
  const lineaContra = contra.length > 0 && (
    <p className="tj-contra">
      Contra {contra.map((c, k) => (
        <span key={c.id}>{k > 0 && ', '}<b>{c.nombre}</b>{c.ca !== undefined && verCa(c.id) && ` (CA ${c.ca}${c.cobertura ? `, con +${c.cobertura} por cobertura` : ''}${c.masCa ? `, con +${c.masCa} de su reacción` : ''})`}{c.cobertura && !verCa(c.id) ? ` (con ${c.cobertura === 5 ? 'tres cuartos de' : 'media'} cobertura)` : ''}{!resol && c.impacta !== null && <em className={c.impacta ? 'si' : 'no'}>{c.impacta ? ': parece que impacta' : ': parece que falla'}</em>}</span>
      ))}
    </p>
  );
  const aunReacciona = contra.length > 0 && <ReaccionesCriaturas ids={contra.map((c) => c.id)} disparo="te-atacan" ataque={l} impactado />;
  if (resol?.como === 'critico') return <>{lineaContra}{aunReacciona}</>;
  if (resol?.como === 'pifia') {
    return <>{lineaContra}{puedo && l.quien && estado.personajes.some((p) => p.id === l.quien) && <BotonesMejora entradaId={l.id} personajeId={l.quien} pifia />}</>;
  }
  if (resol) {
    return (
      <>
        {lineaContra}
        <p className={`tj-impacto hecho ${resol.impacta ? 'si' : 'no'}`}>
          <b>{resol.impacta ? 'Impacta' : 'Falla'}</b>
          <span>{resol.como === 'dano' ? 'se ha tirado el daño' : 'confirmado'}</span>
        </p>
        {resol.impacta && aunReacciona}
      </>
    );
  }
  return (
    <>
      {lineaContra}
      {contra.length > 0 && <Reacciones ids={contra.map((c) => c.id)} disparo="te-atacan" ataque={l} />}
      {/* Quien ataca puede gastar algo para acertar (Ataque preciso, Inspiración bárdica…) si no parece que impacte */}
      {puedo && sugerido !== true && l.quien && estado.personajes.some((p) => p.id === l.quien) && <BotonesMejora entradaId={l.id} personajeId={l.quien} />}
      <div className="tj-impacto">
        <span>¿Impacta?</span>
        {puedo ? (
          <>
            <button type="button" className={`si ${sugerido === true ? 'sugerido' : ''}`} onClick={() => confirmarImpacto(l.id, true)}>Impacta</button>
            <button type="button" className={`no ${sugerido === false ? 'sugerido' : ''}`} onClick={() => confirmarImpacto(l.id, false)}>Falla</button>
          </>
        ) : <em>Lo confirma {l.autor} o el DM</em>}
      </div>
    </>
  );
}

const ICONO_EFECTO: Record<EfectoAtaque['tipo'], string> = { dano: '✦', curacion: '✚', salvacion: '⛨', condicion: '◈', otro: '✧' };

/**
 * Los efectos de un ataque, un rasgo o un conjuro: cada uno en su bloque desplegable, con su disparo y su estado
 * (espera, listo, ya no pasa o hecho), sus dados y la salvación del objetivo. Las tiradas cuelgan del mensaje.
 */
function BloqueEfectos({ l, efectos, ctx, colgadas, puedo }: {
  l: LineaChat; efectos: EfectoAtaque[]; ctx: ContextoEfecto; colgadas: EntradaRegistro[]; puedo: boolean;
}) {
  const { estado, rol, tirarYAnotar, pedirSalvacion } = useCofre();
  const [pendiente, setPendiente] = useState<string | null>(null);
  const [bonos, setBonos] = useState<Record<string, string>>({});
  const [abierto, setAbierto] = useState(true);
  useEffect(() => { if (!pendiente) return; const x = setTimeout(() => setPendiente(null), 16000); return () => clearTimeout(x); }, [pendiente]);
  const pj = estado.personajes.find((x) => x.id === l.quien);
  const base = { quien: pj?.id ?? QUIEN_DM, nombre: pj ? primerNombre(pj.nombre) : l.autor, estilo: estiloDe(pj) };
  const critico = ctx.esAtaque && ctx.crit === 'exito';
  const tirar = (ef: EfectoAtaque) => {
    const t = tirarEfecto(base, ef, { critico, mesa: reglasMesaDe(estado).critico });
    if (!t) return;
    setPendiente(ef.id);
    void tirarYAnotar(t, { respondeA: l.id, efectoId: ef.id }).finally(() => setPendiente(null));
  };
  // La salvación del objetivo la suele tirar el DM: sale con sus dados y sin críticos
  const salvar = (ef: EfectoAtaque) => {
    const prep = salvacionDeEfecto(ef, Number(bonos[ef.id] ?? 0));
    if (!prep) return;
    const quien = rol?.tipo === 'dm' ? { quien: QUIEN_DM, nombre: 'DM', estilo: ESTILO_DM } : base;
    setPendiente(claveSalvacion(ef.id));
    void tirarYAnotar(crearTirada({ ...quien, ...prep }), { respondeA: l.id, efectoId: claveSalvacion(ef.id) }).finally(() => setPendiente(null));
  };
  const hechos = efectos.filter((ef) => tiradasDeEfecto(colgadas, l.id, ef.id).length).length;

  return (
    <section className="tj-efectos" aria-label="Efectos">
      <button type="button" className="tj-efectos-cab" aria-expanded={abierto} onClick={() => setAbierto((x) => !x)}>
        <span>Efectos</span><b>{efectos.length}</b>{hechos > 0 && <small>{hechos} tirado{hechos > 1 ? 's' : ''}</small>}<i>{abierto ? '▾' : '▸'}</i>
      </button>
      {abierto && efectos.map((ef) => {
        const est = estadoEfecto(ef, ctx);
        const [hecha] = tiradasDeEfecto(colgadas, l.id, ef.id);
        const [salv] = tiradasDeEfecto(colgadas, l.id, claveSalvacion(ef.id));
        const s = ef.salvacion;
        const superada = salv && s ? supera(salv.tirada, s.cd) : null;
        // Con un objetivo elegido, se le pide a él: la tira quien lo lleva, con sus bonos, y si la falla queda como dice
        const noPide = s ? motivoSalvarEfecto(estado, l.id, ef.id) : 'No pide salvar', pedida = salvacionPedida(estado, l.id, ef.id);
        const clase = hecha || pedida ? 'hecho' : est.listo ? 'listo' : est.descartado ? 'fuera' : 'espera';
        const etiqueta = hecha ? `${total(hecha.tirada)}${superada && s?.mitad ? ` · mitad ${Math.floor(total(hecha.tirada) / 2)}` : ''}` : est.motivo;
        const formulaVista = ef.formula ? (critico && ef.tipo === 'dano' ? formulaCritica(ef.formula, ef.critDano, reglasMesaDe(estado).critico) : ef.formula) : '';
        return (
          <details key={ef.id} className={`tj-ef ${clase} ${ef.tipo}`} open={est.listo && !hecha && clase !== 'fuera'}>
            <summary>
              <span className="tj-ef-ic" aria-hidden="true">{ICONO_EFECTO[ef.tipo]}</span>
              <span className="tj-ef-nombre"><b>{ef.nombre}</b><small>{textoTipoEfecto(ef.tipo)} · {textoDisparo(ef.disparo)}</small></span>
              <span className="tj-ef-estado">{etiqueta}</span>
            </summary>
            <div className="tj-ef-cuerpo">
              {ef.descripcion && <p className="tj-ef-texto">{ef.descripcion}</p>}
              {ef.empuje && est.listo && <BotonEmpuje emp={ef.empuje} actorId={l.quien ?? undefined} objetivoId={l.tipo === 'tirada' ? l.objetivos?.[0] : undefined} />}
              {ef.condicion && <p className="tj-ef-cond">Causa <b>{ef.condicion}</b>{s ? ' si falla la salvación' : ''}</p>}
              {s && <BloqueSalvacion s={{ ...s, exito: s.exito ?? (s.mitad ? 'mitad de daño' : undefined) }} />}
              {s && (salv ? (
                <div className="tj-dano">
                  <span className="tj-k">Salvación del objetivo{superada != null && <em className={superada ? 'supera' : 'falla'}>{superada ? ' · la supera' : ' · la falla'}</em>}</span>
                  <Resultado t={salv.tirada} pequeno />
                </div>
              ) : pedida ? <p className="tj-ef-motivo">Salvación pedida: está en su propia tarjeta.</p> : puedo && est.listo && (noPide === null ? (
                <div className="tj-botones">
                  <button type="button" className="tj-boton sec" disabled={pendiente === ef.id} onClick={() => { setPendiente(ef.id); void pedirSalvacion(l.id, ef.id).finally(() => setPendiente(null)); }}>
                    <Icono d={DADOS.d20} size={15} />{pendiente === ef.id ? 'Tirando…' : `Que salve${formulaVista ? ` · ${formulaVista}${ef.etiqueta ? ` ${ef.etiqueta}` : ''}` : ''}`}
                  </button>
                </div>
              ) : (
                <div className="tj-ef-salv">
                  <label>Bono del objetivo
                    <EntradaNumero min={-20} max={20} value={bonos[ef.id] ?? ''} placeholder="+0" onChange={(e) => setBonos((b) => ({ ...b, [ef.id]: e.target.value }))} />
                  </label>
                  <button type="button" className="tj-boton sec" disabled={pendiente === claveSalvacion(ef.id)} onClick={() => salvar(ef)}>
                    <Icono d={DADOS.d20} size={15} />{pendiente === claveSalvacion(ef.id) ? 'Tirando…' : 'Tirar su salvación'}
                  </button>
                </div>
              )))}
              {hecha && (
                <div className="tj-dano">
                  <span className="tj-k">{ef.tipo === 'curacion' ? 'Curación' : ef.tipo === 'otro' ? 'Tirada' : 'Daño'}</span>
                  <Resultado t={hecha.tirada} pequeno />
                  {s?.mitad && superada === null && <span className="tj-mitad">Si supera la salvación: {Math.floor(total(hecha.tirada) / 2)}</span>}
                  {s && superada === true && !s.mitad && <span className="tj-mitad">Ha superado la salvación: no le afecta</span>}
                  {ef.tipo !== 'otro' && <BotonesAplicar t={hecha.tirada} respondeA={hecha.id} cura={ef.tipo === 'curacion'} />}
                </div>
              )}
              {ef.formula && !hecha && est.listo && puedo && noPide !== null && !pedida && (
                <div className="tj-botones">
                  <BotonDano
                    nombre={ef.nombre} formulaTxt={`${formulaVista}${ef.etiqueta ? ` ${ef.etiqueta}` : ''}`} critico={critico && ef.tipo === 'dano'} tirando={pendiente === ef.id}
                    onClick={() => tirar(ef)} que={ef.tipo === 'curacion' ? 'Curación' : ef.tipo === 'otro' ? 'Tirada' : 'Daño'} clase={ef.tipo === 'curacion' ? 'curacion' : ''}
                  />
                </div>
              )}
              {!est.listo && <p className="tj-ef-motivo">{est.motivo}</p>}
            </div>
          </details>
        );
      })}
    </section>
  );
}

function TarjetaTirada({ l, p, danos }: { l: Extract<LineaChat, { tipo: 'tirada' }>; p?: Personaje; danos: EntradaRegistro[] }) {
  const { estado } = useCofre();
  const arma = useTirarArma();
  const tirarSiguiente = useTirarSiguiente();
  const avisar = useAvisar();
  const [tirando, setTirando] = useState(false);
  const puedo = usePuedo(l.quien);
  const t = l.tirada;
  const esD20 = t.dados.some((d) => d.tipo === 'd20');
  const crit = esD20 ? criticoDe(t) : null;
  const puedeDanar = !!(l.ataque || l.siguiente);
  const efectos = l.efectos ?? [];
  // Lo que cuelga del mensaje: su daño y, aparte, las tiradas de sus efectos
  const danoAtaque = danos.filter((d) => d.tipo === 'tirada' && !d.efectoId);
  const hecho = danoAtaque.length > 0;
  // Un ataque (con d20 y daño o efectos) se resuelve: impacta o falla. Las tiradas ocultas no se pueden confirmar
  const esAtaque = esD20 && (puedeDanar || efectos.length > 0 || ataqueTirado(l)) && !l.local;
  const resol = esAtaque ? resolucionDe(estado.registro ?? [], l.id, crit) : null;
  const falla = !!resol && !resol.impacta;
  // Crítico por el dado o porque el objetivo está paralizado o inconsciente a 5 pies (entonces, en cuanto impacta)
  const esCrit = crit === 'exito' || (!!l.criticoSiImpacta && crit !== 'pifia' && !falla);
  // Un daño fijo (golpe desarmado sin dado) no tiene dados que doblar
  const atq = l.ataque ? ataqueDeRef(estado, l.ataque)?.a : undefined;
  const sinDados = !!atq && /^\d+$/.test(atq.dado) && !atq.extras.length;
  // Ataque furtivo (furtivo.ts): si el arma lo admite y se cumple la condición, un botón más con sus dados
  const ofrecidos = atq ? extrasOfrecidos(estado, atq, { atacanteId: l.quien, objetivoId: l.objetivos?.[0], modo: t.modo }) : [];
  const furtivo = ofrecidos.find((x) => x.furtivo), otros = ofrecidos.filter((x) => !x.furtivo);
  // Los demás daños que solo cuentan si toca (una vez por turno, contra no muertos…): se marcan antes de tirar
  const [suma, setSuma] = useState<readonly number[]>([]);
  const van = otros.filter((x) => suma.includes(x.i)).map((x) => x.i);
  // Castigo divino: tras un golpe cuerpo a cuerpo, su ventana (gasta el espacio) sale desde la tarjeta, con el crítico ya puesto
  const pjAtaque = l.ataque ? ataqueDeRef(estado, l.ataque)?.p : undefined;
  // El de Eldritch Smite vale también a distancia, si es el arma del pacto
  const castigos = atq && pjAtaque ? (pjAtaque.habilidades ?? []).flatMap((h) => { const r = recetaDe(estado, pjAtaque, h); return r?.id === 'castigo' && (r.castigo?.pacto || atq.ranura === 'cuerpoACuerpo') ? [{ h, r }] : []; }) : [];
  const [castigando, setCastigando] = useState<string | null>(null);
  const castigo = castigos.find((x) => x.h.id === castigando);
  // El motivo es «Arma · ataque»: se separa en título y tipo de tirada
  const [titulo, tipo] = (t.motivo ?? (esD20 && t.dados.length <= 2 ? 'Tirada de d20' : 'Tirada')).split(' · ');
  // Con varios tipos, cada uno va en su fila: el título dice solo «daño»
  const tipoVisto = t.partes && tipo ? tipo.replace(/^daño\s+[^(]*/i, 'daño ').replace(/\s+/g, ' ').trim() : tipo;
  // El dibujo del arma u objeto con el que se tira
  const objeto = (l.objetoId ?? l.ataque?.objetoId) ? estado.objetos.find((o) => o.id === (l.objetoId ?? l.ataque?.objetoId)) : undefined;

  /** «1d8+3», o «2d8+3» en un crítico: lo que pone el botón (con el crítico propio del arma o del rasgo). */
  const formulaBoton = (critico: boolean, conds?: number[]) => {
    if (atq) {
      const x = l.ataque ? ataqueDeRef(estado, l.ataque) : null;
      const d = tiradaDano(x ? conMarcas(estado, x.p.id, atq, l.objetivos?.[0]) : atq, { critico, mesa: reglasMesaDe(estado).critico, ...(conds ? { condicionales: conds } : {}) });
      if (!d) return atq.dano;
      // Con varios tipos, cada uno con lo suyo: «1d8+5 perforante + 2d6 relámpago»
      if (d.partes) return d.partes.map((x) => `${formula(x.seleccion, x.modificador).replace(/\s+/g, '')}${x.tipo ? ` ${x.tipo}` : ''}`).join(' + ');
      return formula(d.seleccion, d.modificador).replace(/\s+/g, '');
    }
    if (!l.siguiente) return '';
    return formulaSiguiente(estado, siguienteConMarcas(estado, l.quien, l.objetivos?.[0], conUnaVez(estado, l.id, l.siguiente)), critico);
  };

  const tirarDano = (critico: boolean, conds?: number[]) => {
    if (l.ataque) {
      const x = ataqueDeRef(estado, l.ataque);
      if (!x) { avisar('Esa arma ya no está en la party', true); return; }
      if (arma.danar(x.p, x.a, { critico, respondeA: l.id, ...(conds ? { condicionales: conds } : {}) })) setTirando(true);
      return;
    }
    if (tirarSiguiente(l, critico)) setTirando(true);
  };
  useEffect(() => { if (hecho) setTirando(false); }, [hecho]);
  useEffect(() => { if (!tirando) return; const x = setTimeout(() => setTirando(false), 16000); return () => clearTimeout(x); }, [tirando]);

  return (
    <article className={`tj tir ${crit ?? ''} ${l.local ? 'local' : ''}`}>
      <Cabecera
        l={l} p={p} titulo={<>{titulo}{tipoVisto && <small>{tipoVisto}</small>}{t.por === 'dm' && <em className="tj-por">Tirada por el Máster</em>}</>}
        icono={l.icono ? <span className="tj-tir-ic"><img src={l.icono} alt="" /></span> : objeto ? <span className="tj-tir-ic obj" title={objeto.nombre}><ImagenObjeto o={objeto} /></span> : undefined}
        extra={l.local ? <span className="tj-oculta">Oculta</span> : undefined}
      />
      <Resultado t={t} alcance={l.alcance} />
      {l.concentracion && l.quien ? <ConcentracionEnEspera entradaId={l.id} personajeId={l.quien} /> : !l.local && <AtajosTirada entradaId={l.id} t={t} de={l.quien ?? QUIEN_DM} />}
      {!esD20 && t.dados.length > 0 && <BotonesAplicar t={t} respondeA={l.id} />}
      {(crit === 'exito' || (esCrit && resol?.impacta)) && <div className="tj-sello exito">¡Crítico!</div>}
      {crit === 'pifia' && <div className="tj-sello pifia">Pifia</div>}
      {l.nota && <p className="tj-nota">{l.nota}</p>}
      {esAtaque && <FilaImpacto l={l} resol={resol} puedo={puedo} />}
      {danoAtaque.map((d) => d.tipo === 'tirada' && (
        <div key={d.id} className="tj-dano">
          <span className="tj-k">Daño{d.tirada.danoCritico ? ' crítico' : ''}</span>
          <Resultado t={d.tirada} pequeno />
          <AtajosTirada entradaId={d.id} t={d.tirada} de={d.quien ?? QUIEN_DM} />
          <BotonesAplicar t={d.tirada} respondeA={d.id} objetivos={l.objetivos} />
        </div>
      ))}
      {puedeDanar && !hecho && (crit === 'pifia' ? (
        <p className="tj-nota">Un 1 natural falla siempre.</p>
      ) : falla ? (
        <p className="tj-nota">Ha fallado: no hay daño que tirar.</p>
      ) : (
        <div className="tj-botones">
          <BotonDano nombre={titulo} formulaTxt={formulaBoton(esCrit && !sinDados, van)} critico={esCrit && !sinDados} tirando={tirando} onClick={() => tirarDano(esCrit, van)} />
          {!esCrit && !tirando && !sinDados && <button type="button" className="tj-boton sec" title={`Daño de crítico: ${formulaBoton(true, van)}`} onClick={() => tirarDano(true, van)}>Crítico</button>}
          {puedo && !tirando && castigos.map(({ h, r }) => (
            <button key={h.id} type="button" className="tj-boton sec castigo" title={`Gasta un espacio de ${r.castigo?.pacto ? 'pacto' : 'conjuro'}: daño ${r.castigo?.pacto ? 'de fuerza' : 'radiante'} de más`} onClick={() => setCastigando(h.id)}>+ {h.nombre}</button>
          ))}
          {!tirando && otros.map((x) => (
            <button key={x.i} type="button" className={`tj-boton sec tj-extra ${suma.includes(x.i) ? 'on' : ''}`} aria-pressed={suma.includes(x.i)} title={`${x.origen}: ${x.cuando}`}
              onClick={() => setSuma((y) => alternarExtra(y, otros, x.i))}>+ {x.texto}</button>
          ))}
          {furtivo && !tirando && (
            <BotonDano
              nombre="+ Ataque furtivo" que={`Daño (${furtivo.cuando})`} clase="furtivo" formulaTxt={formulaBoton(esCrit && !sinDados, alternarExtra(van, ofrecidos, furtivo.i))}
              onClick={() => tirarDano(esCrit, alternarExtra(van, ofrecidos, furtivo.i))}
            />
          )}
        </div>
      ))}
      {castigo && pjAtaque && (
        <Suspense fallback={null}><DialogoRasgo p={pjAtaque} h={castigo.h} receta={castigo.r} inicial={{ objetivoId: l.objetivos?.[0], critico: esCrit }} onCerrar={() => setCastigando(null)} /></Suspense>
      )}
      {efectos.length > 0 && !l.local && (
        <BloqueEfectos
          l={l} efectos={efectos} colgadas={danos} puedo={puedo}
          ctx={{ esAtaque: true, crit: esCrit ? 'exito' : crit, resolucion: resol, danoHecho: hecho, conDano: puedeDanar }}
        />
      )}
    </article>
  );
}

/** A quién va un privado, para enseñarlo. */
const nombreDe = (e: Estado, id: string) => (id === QUIEN_DM ? 'DM' : primerNombre(e.personajes.find((p) => p.id === id)?.nombre ?? '?'));

/** Un mensaje de la mesa: compacto, para que una conversación no ocupe como una tirada. */
function TarjetaMensaje({ l, p, mio }: { l: Extract<LineaChat, { tipo: 'mensaje' }>; p?: Personaje; mio: boolean }) {
  const { estado } = useCofre();
  return (
    <article className={`tj-msg ${mio ? 'mio' : ''} ${l.para ? 'privado' : ''} ${l.emote ? 'emote' : ''}`}>
      <Retrato p={p} autor={l.autor} />
      <div className="tj-msg-cuerpo">
        <header>
          <b>{l.autor}</b>
          {l.para && <span className="tj-msg-para">{mio ? `para ${nombreDe(estado, l.para)}` : 'te lo dice en privado'}</span>}
          <time>{hora(l.fecha)}</time>
        </header>
        <p>{l.emote ? `${l.autor} ${l.texto}` : l.texto}</p>
      </div>
    </article>
  );
}

const LARGO = 380;

/** La salvación que pide un rasgo o un conjuro: contra qué, qué CD y qué pasa según salga. */
function BloqueSalvacion({ s }: { s: { car: Caracteristica; cd?: number; exito?: string; alFallar?: string; soloSiImpacta?: boolean } }) {
  return (
    <div className="tj-salv">
      <span className="tj-salv-car">{nombreCar(s.car).slice(0, 3).toUpperCase()}</span>
      <div>
        <b>Salvación de {nombreCar(s.car)}</b>
        {s.soloSiImpacta && <span className="cuando">Solo si el ataque impacta</span>}
        {s.alFallar && <span className="falla">Si la falla: {s.alFallar}</span>}
        {s.exito && <span>Si la supera: {s.exito}</span>}
        {!s.alFallar && !s.exito && !s.soloSiImpacta && <span>El objetivo tira su salvación</span>}
      </div>
      <span className="tj-salv-cd"><small>CD</small>{s.cd ?? '?'}</span>
    </div>
  );
}

/** La tarjeta de un rasgo enseñado con el ojo: se adapta a lo que hace (texto, salvación o tiradas). */
function TarjetaHab({ l, p, colgadas }: { l: Extract<LineaChat, { tipo: 'habilidad' }>; p?: Personaje; colgadas: EntradaRegistro[] }) {
  const { estado } = useCofre();
  const tirar = useTirarRasgo();
  const puedo = usePuedo(l.quien);
  const h = l.habilidad;
  const est = estiloTipo(h.tipo);
  const largo = (h.descripcion?.length ?? 0) > LARGO;
  const [entera, setEntera] = useState(false);
  const mecanica = mecanicaDe(h);
  const tiradas = tiradasDe(h);
  const bonos = bonosDe(estado, p, conjuroDe(p, h));
  const cd = h.salvacion ? cdDe(h, bonos) : undefined;
  return (
    <article className="tj hab" style={{ '--t': est.c } as CSSProperties}>
      <Cabecera l={l} p={p} titulo={<>{nombreTipo(h.tipo)}{h.coste && <small><CosteConIcono coste={h.coste} /></small>}</>} />
      <div className="tj-hab-nombre">
        {(h.tipo === 'conjuro' ? h.iconoUrl : !esIlustracion(h)) && <span className="tj-hab-ic"><IconoRasgo h={h} tam={h.iconoUrl ? undefined : 20} /></span>}
        <h3>{h.nombre}</h3>
      </div>
      {l.destinatario && <small className="tj-msg-para">Privado para {nombreDe(estado, l.destinatario)}</small>}
      {esIlustracion(h) && <img className="ilustracion-rasgo" src={h.iconoUrl} alt={h.nombre} />}
      {mecanica === 'salvacion' && h.salvacion && <BloqueSalvacion s={{ ...h.salvacion, cd }} />}
      {h.descripcion && <p className={`tj-texto ${largo && !entera ? 'cortado' : ''}`}>{h.descripcion}</p>}
      {largo && <button type="button" className="tj-leer" onClick={() => setEntera((x) => !x)}>{entera ? 'Leer menos' : 'Leer todo'}</button>}
      {l.soloMostrar && l.quien && <TiradasCriaturaPublicada quien={l.quien} habilidad={h} />}
      {!l.soloMostrar && tiradas.length > 0 && (
        <div className="tj-botones">
          {tiradas.map((t, i) => (
            <button key={i} type="button" className={`tj-boton ${t.tipo}`} onClick={() => tirar(p, h, t)}>
              <Icono d={t.tipo === 'ataque' ? DADOS.d20 : DADOS.d6} size={15} />{textoBoton(t, bonos)}
            </button>
          ))}
        </div>
      )}
      {/* Con ataque, los efectos salen en el mensaje de cada ataque */}
      {!!h.efectosAtaque?.length && !tiradas.some((t) => t.tipo === 'ataque') && (
        <BloqueEfectos l={l} efectos={h.efectosAtaque} colgadas={colgadas} puedo={puedo} ctx={{ esAtaque: false, crit: null, resolucion: null, danoHecho: false, conDano: false }} />
      )}
    </article>
  );
}

const NOMBRE_TIRADA: Record<string, string> = { curacion: 'Curación', dano: 'Daño', otra: 'Tirada', ataque: 'Ataque' };

/** Lo que ha hecho un conjuro: sus dados, qué le ha pasado a cada objetivo y lo que queda para la mesa. */
function TarjetaLanz({ l, p, danos }: { l: Extract<LineaChat, { tipo: 'lanzamiento' }>; p?: Personaje; danos: EntradaRegistro[] }) {
  const { estado, tirarDanoConjuro, rol } = useCofre();
  const salvar = useSalvarPendiente();
  // Quienes aún no han tirado su salvación: el daño del conjuro les espera
  const faltan = faltanParaDano(l.lanzamiento);
  const puedo = usePuedo(l.quien);
  const z = l.lanzamiento;
  // De quién es: la mesa ve el nombre de la criatura, salvo si está escondida (solo el Máster)
  const cri = z.criatura ? instancia(estado, z.criatura) : undefined;
  const bicho = cri && (!cri.oculta || rol?.tipo === 'dm') ? cri.nombre : undefined;
  const est = estiloTipo(z.rasgo ? 'clase' : z.equipo ? 'otro' : 'conjuro');
  const colgadas = danos;
  // Su daño, sin las tiradas de sus efectos
  danos = danos.filter((x) => x.tipo === 'tirada' && !x.efectoId);
  const nivel = l.id.endsWith('-impacto') ? 'Al impactar' : z.repeticion ? (z.habilidadId.startsWith('activa:') ? 'Sigue activo' : 'Se repite en su área') : z.paso ? 'Tras el ataque' : z.rasgo ? (!z.criatura ? 'Rasgo' : z.coste ? '' : 'Acción') : z.equipo ? 'Equipo' : z.nivel === 0 ? 'Truco' : z.nivelEspacio !== z.nivel ? `Nivel ${z.nivel}, lanzado a ${z.nivelEspacio}` : `Nivel ${z.nivel}`;
  const [entera, setEntera] = useState(false);
  const [tirando, setTirando] = useState(false);
  const largo = (z.descripcion?.length ?? 0) > LARGO;
  const d = z.danoPendiente;
  const hecho = danos.length > 0;
  const tirar = () => {
    if (!d) return;
    setTirando(true);
    void tirarDanoConjuro(l.id, l.quien, d).finally(() => setTirando(false));
  };
  return (
    <article className="tj hab lanz" style={{ '--t': est.c } as CSSProperties}>
      <Cabecera l={l} p={p} nombre={bicho} titulo={<>{nivel}{z.pacto ? ' · pacto' : ''}{z.coste && <small><CosteConIcono coste={z.coste} /></small>}</>} />
      <div className="tj-hab-nombre">
        {(z.iconoUrl || z.rasgo) && <span className="tj-hab-ic"><IconoRasgo h={{ nombre: z.nombre, iconoUrl: z.iconoUrl, tipo: !z.rasgo ? 'conjuro' : z.criatura ? 'criatura' : 'clase' }} tam={z.iconoUrl ? undefined : 20} /></span>}
        <h3>{z.nombre}{z.concentracion && <span className="conc" title="Concentración"> ◆</span>}</h3>
      </div>
      {!!z.detalles?.length && <p className="tj-detalles">{z.detalles.join(' · ')}</p>}
      {z.tiradas.map((t) => (
        <div key={t.tirada.id} className="tj-dano">
          <span className="tj-k">{t.etiqueta && t.tipo === 'otra' ? t.etiqueta : `${NOMBRE_TIRADA[t.tipo]}${t.etiqueta ? ` ${t.etiqueta}` : ''}`}</span>
          <Resultado t={t.tirada} pequeno />
          {z.espera && t.tipo === 'ataque' && <AtajosTirada entradaId={l.id} tiradaId={t.tirada.id} t={t.tirada} de={QUIEN_DM} contra={contraDe(z, t.tirada.id)} />}
          {(t.tipo === 'dano' || t.tipo === 'curacion') && !z.golpes?.length && !z.objetivos.some((o) => o.pendiente) && <BotonesAplicar t={t.tirada} respondeA={l.id} cura={t.tipo === 'curacion'} />}
        </div>
      ))}
      {z.salvacion && <BloqueSalvacion s={z.salvacion} />}
      <Contrahechizos l={l} />
      {z.descripcion && <p className={`tj-texto ${largo && !entera ? 'cortado' : ''}`}>{z.descripcion}</p>}
      {largo && <button type="button" className="tj-leer" onClick={() => setEntera((x) => !x)}>{entera ? 'Leer menos' : 'Leer todo'}</button>}
      <FilasSalvacion objetivos={z.objetivos} extra={(o) => <>
        <BotonResistencia id={l.id} z={z} actorId={o.personajeId} />
        {z.empujeAlFallar && o.salvacion && !o.salvacion.supera && <BotonEmpuje emp={z.empujeAlFallar} actorId={l.quien ?? undefined} objetivoId={o.personajeId} />}
        {o.salvacion && !o.salvacion.supera && <BotonTeletransporte nombre={z.nombre} descripcion={z.descripcion} objetivoId={o.personajeId} fecha={l.fecha} />}
      </>} />
      <BotonTeletransporte nombre={z.nombre} descripcion={z.descripcion} mueve={z.mueve} quien={l.quien} fecha={l.fecha} />
      <FilasPendientes objetivos={z.objetivos} entradaId={l.id} />
      {z.objetivos.some((o) => !o.salvacion && !o.pendiente) && (
        <ul className="tj-objetivos">
          {z.objetivos.filter((o) => !o.salvacion && !o.pendiente).map((o) => (
            <li key={o.personajeId}>
              <b>{o.nombre}</b><span>{o.cambios.join(' · ')}</span>
              {z.empuje && <BotonEmpuje emp={z.empuje} actorId={l.quien ?? undefined} objetivoId={o.personajeId} />}
              {z.teleporta && <BotonTeletransporte nombre={z.nombre} teleporta={z.teleporta} objetivoId={o.personajeId} fecha={l.fecha} />}
              {z.cambiaSitio === o.personajeId && <BotonCambioSitio actorId={l.quien ?? undefined} otroId={o.personajeId} />}
            </li>
          ))}
        </ul>
      )}
      {z.espera && <EsperaGolpe id={l.id} w={z.espera} />}
      {!!z.golpes?.length && <FilasGolpes golpes={z.golpes} />}
      {z.gasto && <p className="tj-nota">{z.gasto}.</p>}
      {z.enemigos != null && <p className="tj-nota">Hasta {z.enemigos} {z.enemigos === 1 ? 'criatura' : 'criaturas'}: lo aplica la mesa.</p>}
      {z.efecto && !z.objetivos.length && <p className="tj-nota">{z.efecto}</p>}
      {z.pasivas?.map((x) => <p key={x} className="tj-nota pasiva">{x}</p>)}
      {z.terminaConcentracion && <p className="tj-nota">Deja de concentrarse en {z.terminaConcentracion}.</p>}
      {z.pendiente && <p className="tj-nota pendiente"><b>Para la mesa:</b> {z.pendiente}</p>}
      {danos.map((x) => x.tipo === 'tirada' && (
        <div key={x.id} className="tj-dano">
          <span className="tj-k">Daño</span>
          <Resultado t={x.tirada} pequeno />
          {d?.alSuperar === 'mitad' && !x.golpes?.length && <span className="tj-mitad">Si supera la salvación: {Math.floor(total(x.tirada) / 2)}</span>}
          {/* Con objetivos, el daño ya les ha llegado: sus filas, sin botones de aplicar (lo aplicarían dos veces) */}
          {x.golpes?.length ? <FilasGolpes golpes={x.golpes} /> : (
            <>
              {x.nota && <p className="tj-nota varias">{x.nota}</p>}
              {!d?.atrapados?.length && <BotonesAplicar t={x.tirada} respondeA={x.id} />}
            </>
          )}
        </div>
      ))}
      {d && !hecho && (faltan > 0 ? (
        <div className="tj-botones">
          <p className="tj-nota pendiente">El daño espera a las salvaciones: {faltan === 1 ? 'falta 1' : `faltan ${faltan}`}.</p>
          {rol?.tipo === 'dm' && <button type="button" className="btn-oro" onClick={() => z.objetivos.forEach((o) => { if (o.pendiente) void salvar.resolver(l.id, o.personajeId, o.pendiente); })}>Tirar las que faltan</button>}
        </div>
      ) : (
        <div className="tj-botones">
          <BotonDano nombre={z.nombre} formulaTxt={formulaPlana(d)} tirando={tirando} onClick={tirar} />
        </div>
      ))}
      {!!z.efectosAtaque?.length && (
        <BloqueEfectos l={l} efectos={z.efectosAtaque} colgadas={colgadas} puedo={puedo} ctx={{ esAtaque: false, crit: null, resolucion: null, danoHecho: hecho, conDano: !!d }} />
      )}
    </article>
  );
}

/** En el golpe de una criatura que espera: a quién va esa tirada de ataque (la n-ésima, al n-ésimo atacado). */
function contraDe(z: TarjetaLanzamiento, tiradaId: string): string[] {
  const n = z.tiradas.filter((y) => y.tipo === 'ataque').findIndex((y) => y.tirada.id === tiradaId);
  const d = z.espera?.detalle.filter((y) => y.ataque)[n];
  return d ? [d.actorId] : [];
}

/** Al Máster, en la salvación que ha fallado una criatura con Resistencia legendaria: un clic y la supera. */
function BotonResistencia({ id, z, actorId }: { id: string; z: TarjetaLanzamiento; actorId: string }) {
  const { estado, rol, hacerMesa } = useCofre();
  const avisar = useAvisar();
  if (rol?.tipo !== 'dm' || !puedeResistir(estado, z, actorId)) return null;
  const quedan = resistenciaLegendaria(estado, actorId)!.quedan;
  return (
    <button type="button" className="apl-btn tj-rl" title={`Resistencia legendaria: la supera (le quedan ${quedan})`}
      onClick={() => { const m = hacerMesa({ tipo: 'resistencia-legendaria', entradaId: id, actorId }); if (m) avisar(m, true); }}>
      Resistencia legendaria ({quedan})
    </button>
  );
}

/**
 * El golpe de una criatura que espera reacciones (ventanaRespuesta.ts): quién falta por responder y, al Máster, «Aplicar
 * ya» para no esperar al tiempo. Las filas de daño de debajo son lo que pasará si nadie hace nada.
 */
function EsperaGolpe({ id, w }: { id: string; w: EsperaRespuesta }) {
  const { estado, rol, hacerMesa } = useCofre();
  const faltan = w.quienes.filter((q) => !w.respuestas[q.actorId]).map((q) => primerNombre(estado.personajes.find((p) => p.id === q.actorId)?.nombre ?? '?'));
  const previstos = golpesDe(estado, w.atacanteId, w.detalle);
  return (
    <>
      <p className="tj-nota pendiente tj-espera">
        <b>Aún sin aplicar.</b> {faltan.length ? `Esperando la reacción de ${faltan.join(', ')}.` : w.alMaster ? 'Espera al Máster.' : 'Aplicando…'}
        {rol?.tipo === 'dm' && (faltan.length > 0 || w.alMaster) && (
          <button type="button" className="apl-btn" onClick={() => hacerMesa({ tipo: 'resolver-ventana', entradaId: id })}>Aplicar ya</button>
        )}
      </p>
      {previstos.length > 0 && <FilasGolpes golpes={previstos} />}
    </>
  );
}

const RAPIDOS: DadoEstandar[] = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'];


/**
 * La barra del registro: un dado con un clic, una fórmula con su motivo («2d6+3 Fuego») o un mensaje, para toda la
 * mesa o privado. Lo que no son dados se manda como mensaje, sin tener que elegir nada antes.
 */
/** «Nerys está escribiendo…»: lo que llega por el canal efímero (A1.6) y caduca solo a los pocos segundos. */
function AvisoEscribiendo() {
  const { sync } = useCofre();
  const [lista, setLista] = useState<Escribiendo[]>([]);
  const [ahora, setAhora] = useState(() => Date.now());
  const { escucharEfimero } = sync;
  useEffect(() => escucharEfimero((e) => setLista((l) => anotarEfimero(l, e, Date.now()))), [escucharEfimero]);
  useEffect(() => {
    if (!lista.length) return;
    const t = setInterval(() => {
      const n = Date.now();
      setAhora(n);
      setLista((l) => (l.some((x) => x.hasta <= n) ? l.filter((x) => x.hasta > n) : l));
    }, 1000);
    return () => clearInterval(t);
  }, [lista.length]);
  return <div className="chat-escribiendo" aria-live="polite">{textoEscribiendo(lista, ahora)}</div>;
}

function DestinoRegistro({ etiqueta }: { etiqueta: string }) {
  const { estado, rol } = useCofre();
  const { para, elegirDestino } = useChat();
  const yo = identidadDe(rol);
  return (
    <label className={`chat-para ${para ? 'privado' : ''}`}>
      <span>Para</span>
      <select value={para} disabled={soloMirar(rol)} onChange={(e) => elegirDestino(e.target.value)} aria-label={etiqueta}>
        <option value="">Toda la mesa</option>
        {yo !== QUIEN_DM && <option value={QUIEN_DM}>Solo el DM (privado)</option>}
        {estado.personajes.filter((p) => p.id !== yo).map((p) => <option key={p.id} value={p.id}>Solo {primerNombre(p.nombre)} (privado)</option>)}
      </select>
    </label>
  );
}

/** Lo último que se ha escrito en esta sesión, lo más nuevo al final: ↑ y ↓ lo recuperan, como en una consola. */
const escrito: string[] = [];
/** El último «escribir» (tecla E) atendido: abrir el registro de otra manera no se lleva el cursor. */
let focoAtendido = 0;

function BarraEscribir({ soloChat }: { soloChat: boolean }) {
  const { estado, actor, rol, tirarYAnotar, escribir, sync } = useCofre();
  const avisar = useAvisar();
  const [texto, setTexto] = useState('');
  // Avisa a los demás de que se está escribiendo (no si el mensaje es privado: eso ya diría demasiado)
  const avisado = useRef(0);
  const cambiarTexto = (t: string) => {
    setTexto(t);
    const quien = rol?.tipo === 'jugador' ? rol.personajeId : QUIEN_DM;
    if (!t.trim()) {
      if (avisado.current) { sync.efimero({ tipo: 'dejo-de-escribir', quien }); avisado.current = 0; }
      return;
    }
    if (paraValido || Date.now() - avisado.current < REPETIR_ESCRIBIENDO_MS) return;
    avisado.current = Date.now();
    sync.efimero({ tipo: 'escribiendo', quien, nombre: firma });
  };
  const [oculta, setOculta] = useState(false);
  const { para, foco } = useChat();
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (foco === focoAtendido) return;
    focoAtendido = foco;
    campo.current?.focus();
  }, [foco]);
  // Dónde se está al recuperar lo escrito (null: escribiendo algo nuevo, que se guarda en `borrador`)
  const enHistoria = useRef<number | null>(null);
  const borrador = useRef('');
  const recuperar = (paso: -1 | 1) => {
    const i = (enHistoria.current ?? escrito.length) + paso;
    if (i < 0 || i > escrito.length || (paso > 0 && enHistoria.current === null)) return;
    if (enHistoria.current === null) borrador.current = texto;
    enHistoria.current = i === escrito.length ? null : i;
    cambiarTexto(i === escrito.length ? borrador.current : escrito[i]);
  };
  const pj = rol?.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId) : undefined;
  const firma = pj ? primerNombre(pj.nombre) : actor === 'DM' || !actor ? 'DM' : actor;
  const yo = identidadDe(rol);
  const mirando = soloMirar(rol);
  const paraValido = para === QUIEN_DM || estado.personajes.some((p) => p.id === para && p.id !== yo) ? para : '';
  const buscarDestino = (nombre: string) => {
    const n = normal(nombre);
    if (n === 'dm' || n === 'master') return QUIEN_DM;
    return estado.personajes.find((p) => normal(primerNombre(p.nombre)) === n)?.id;
  };

  // «vt1d20+5» y «dt1d20+5» traen su ventaja; el selector de modo de abajo manda sobre ellas (cofre.tsx, tirarYAnotar)
  const lanzar = (texto: string, motivo?: string, esOculta = oculta) => {
    const f = parsearFormula(texto, CASEROS);
    if (!f) return;
    const t = crearTirada({
      quien: pj?.id ?? QUIEN_DM, nombre: firma, estilo: estiloDe(pj), seleccion: f.seleccion, modificador: f.modificador,
      ...(f.modo ? { modo: f.modo } : {}), ...(motivo ? { motivo } : {}), ...(esOculta ? { privada: true } : {}),
    });
    void tirarYAnotar(t);
  };
  const enviar = () => {
    const c = parsearComando(texto, oculta, soloChat);
    if (c.tipo === 'nada') return;
    if (c.tipo === 'error') { avisar(c.motivo, true); return; }
    if (c.tipo === 'tirada') {
      lanzar(c.formula, c.motivo, c.oculta);
    } else {
      const destino = c.a ? buscarDestino(c.a) : paraValido;
      if (c.a && !destino) { avisar(`No hay nadie llamado ${c.a} en la party`, true); return; }
      escribir({ tipo: 'mensaje', texto: c.texto, ...(c.emote ? { emote: true } : {}), ...(destino ? { para: destino } : {}) });
    }
    if (escrito[escrito.length - 1] !== texto.trim()) { escrito.push(texto.trim()); if (escrito.length > 50) escrito.shift(); }
    enHistoria.current = null;
    cambiarTexto('');
  };

  return (
    <div className="chat-barra" style={{ '--c': colorDe(estado, pj?.id ?? QUIEN_DM) } as CSSProperties}>
      {!soloChat && (
        <div className="chat-rapidos" role="group" aria-label="Tirar un dado">
          {RAPIDOS.map((d) => (
            <button key={d} type="button" title={`Tirar 1${d}`} disabled={mirando} onClick={() => lanzar(`1${d}`)}>
              <Icono d={DADOS[d === 'd100' ? 'd10' : d]} size={18} /><small>{d}</small>
            </button>
          ))}
        </div>
      )}
      {!soloChat && rol?.tipo === 'dm' && <PruebaCriatura oculta={oculta} />}
      {!soloChat && pj && <PruebaHabilidad key={pj.id} p={pj} oculta={oculta} />}
      {!soloChat && <SelectorModo deshabilitado={mirando} />}
      <DestinoRegistro etiqueta="A quién va el mensaje" />
      <form className="chat-escribir" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        <span className="tj-retrato pequeno" title={`Escribes como ${firma}`}><Imagen src={pj?.imagenUrl} alt="" siFalla={pj ? iniciales(pj.nombre) : 'DM'} /></span>
        <input
          ref={campo} value={texto} maxLength={MENSAJE_MAX} disabled={mirando} onChange={(e) => { enHistoria.current = null; cambiarTexto(e.target.value); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); recuperar(e.key === 'ArrowUp' ? -1 : 1); }
            // Esc devuelve el teclado a los atajos del mapa
            if (e.key === 'Escape') { e.preventDefault(); e.currentTarget.blur(); }
          }} aria-label={soloChat ? 'Mensaje' : 'Mensaje o tirada'}
          placeholder={mirando ? 'Modo espectador: solo puedes leer' : soloChat ? 'Escribe un mensaje…' : 'Mensaje o tirada: 1d20+5'}
          title="Comandos: /r 1d20 tirar · /ro tirada oculta · /w Nombre texto privado · /me acción · vt1d20+5 con ventaja · dt1d20+5 con desventaja"
        />
        {!soloChat && (
          <button type="button" className={`ibtn ${oculta ? 'on' : ''}`} aria-pressed={oculta} title={oculta ? 'Tiradas ocultas: solo las ves tú' : 'Tiradas visibles para toda la party'} onClick={() => setOculta((x) => !x)}>
            <Icono d={UI.ojo} />
          </button>
        )}
        <button type="submit" className="ibtn" aria-label="Enviar" title="Enviar" disabled={!texto.trim() || mirando}><Icono d={UI.flecha} /></button>
      </form>
    </div>
  );
}

function PruebaHabilidad({ p, oculta }: { p: Personaje; oculta: boolean }) {
  const { estado, tirarYAnotar } = useCofre();
  const habilidades = useMemo(() => hoja(estado, p).habilidades, [estado, p]);
  const [elegida, setElegida] = useState<Habilidad | ''>('');
  const [tirando, setTirando] = useState(false);
  const [conVista, setConVista] = useState(true);
  const sol = elegida === 'percepcion' ? percepcionAlSol(estado, p.id) : null;

  const tirar = async () => {
    if (!elegida || tirando) return;
    setTirando(true);
    try {
      await tirarYAnotar(crearTirada({
        quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p),
        ...tiradaDeValor(conSol(habilidades[elegida], conVista ? sol : null), NOMBRE_HAB[elegida]),
        sinCritico: true, privada: oculta,
      }));
    } finally { setTirando(false); }
  };

  return (
    <>
    <form className="chat-prueba" onSubmit={(e) => { e.preventDefault(); void tirar(); }}>
      <label className="chat-para">
        <span>Prueba de habilidad</span>
        <select value={elegida} onChange={(e) => setElegida(e.target.value as Habilidad | '')}>
          <option value="">Elige habilidad</option>
          {HABILIDADES.map(([id, nombre]) => (
            <option key={id} value={id}>{nombre} ({conSigno(habilidades[id].total)})</option>
          ))}
        </select>
      </label>
      <button type="submit" className="hab-mini" disabled={!elegida || tirando}>{tirando ? 'Tirando…' : 'Tirar'}</button>
    </form>
      {sol && <ConLaVista si={conVista} onCambio={setConVista} />}
    </>
  );
}

const MODOS: { id: Exclude<ModoElegido, null>; texto: string; ayuda: string }[] = [
  { id: 'normal', texto: 'Normal', ayuda: 'Un d20, aunque el arma, el rasgo o la hoja digan otra cosa' },
  { id: 'ventaja', texto: 'Ventaja', ayuda: 'Dos d20: cuenta el más alto' },
  { id: 'desventaja', texto: 'Desventaja', ayuda: 'Dos d20: cuenta el más bajo' },
];

/**
 * El modo de la siguiente tirada de d20 de este jugador (ataque, conjuro, salvación, prueba o fórmula): manda sobre lo
 * que tenga configurado y solo vale una vez. Sin elegir, cada tirada usa el suyo.
 */
function SelectorModo({ deshabilitado }: { deshabilitado: boolean }) {
  const modo = useModoSiguiente();
  return (
    <div className="chat-modo" role="radiogroup" aria-label="Modo de la siguiente tirada de d20">
      <span title="Solo para la siguiente tirada de d20; después vuelve a lo que diga cada ataque">Siguiente d20</span>
      {MODOS.map((m) => (
        <button
          key={m.id} type="button" role="radio" aria-checked={modo === m.id} className={`${m.id} ${modo === m.id ? 'on' : ''}`} disabled={deshabilitado}
          title={m.ayuda} onClick={() => elegirModoSiguiente(modo === m.id ? null : m.id)}
        >
          {m.texto}
        </button>
      ))}
    </div>
  );
}

function PestanaHabilidades() {
  const { estado, actor } = useCofre();
  const chat = useChat();
  const elegido = estado.personajes.find((p) => p.id === chat.personaje) ?? personajeDelJugador(estado, actor) ?? estado.personajes[0];
  if (!elegido) return <p className="chat-vacio">Todavía no hay personajes.</p>;
  return (
    <div className="chat-habilidades">
      <div className="chat-quien" role="radiogroup" aria-label="Personaje">
        {estado.personajes.map((p) => (
          <button
            key={p.id} type="button" role="radio" aria-checked={p.id === elegido.id} title={p.nombre}
            className={p.id === elegido.id ? 'on' : ''} style={{ '--c': p.color } as CSSProperties} onClick={() => chat.abrir('habilidades', p.id)}
          >
            {p.imagenUrl && <img src={p.imagenUrl} alt="" />}
            <span>{primerNombre(p.nombre)}</span>
          </button>
        ))}
      </div>
      <DestinoRegistro etiqueta="A quién se muestra el rasgo" />
      <ListaRasgos key={elegido.id} p={elegido} />
    </div>
  );
}
