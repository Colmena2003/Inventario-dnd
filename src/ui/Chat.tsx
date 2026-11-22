// Registro de partida: un panel que sale del borde derecho con el chat de la mesa, las tiradas de dados y los
// rasgos que se enseñan con el ojo, cada uno como una tarjeta con el color y el retrato de quien la hace. El mensaje
// de un ataque (de un arma o de un rasgo) lleva su botón de daño, crítico si el d20 lo fue, y el daño sale dentro de
// la misma tarjeta. La pestaña Registro lo tiene todo, la de Chat solo la conversación y la de Rasgos, los rasgos de
// cada personaje a mano. Se escribe en la misma barra: lo que empieza por dados se tira y lo demás es un mensaje.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  CASEROS, crearTirada, critico, criticoDe, dadosCriticos, descartados, esEstandar, ESTILO_DM, estiloDe, formula, formulaCritica, formulaDe, parsearFormula, QUIEN_DM, textoRango, total,
  type DadoEstandar, type Tirada,
} from '../domain/dados';
import { tiradaDano } from '../domain/ataques';
import {
  claveSalvacion, estadoEfecto, resolucionDe, salvacionDeEfecto, supera, textoDisparo, textoTipoEfecto, tiradaDeEfecto, tiradasDeEfecto, type ContextoEfecto, type Resolucion,
} from '../domain/efectosAtaque';
import { cdDe, mecanicaDe, nombreCar, nombreTipo, tiradasDe } from '../domain/habilidades';
import { formulaPlana } from '../domain/lanzamiento';
import { lineasChat, MENSAJE_MAX, parsearComando, respuestas, type LineaChat } from '../domain/registro';
import { personajeDelJugador, primerNombre } from '../domain/reglas';
import { anotarEfimero, REPETIR_ESCRIBIENDO_MS, textoEscribiendo, type Escribiendo } from '../domain/presencia';
import { identidadDe, soloMirar } from '../domain/roles';
import type { Caracteristica, EfectoAtaque, EntradaRegistro, Estado, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { elegirModoSiguiente, useModoSiguiente, type ModoElegido } from '../store/modoSiguiente';
import { useAvisar } from './avisos';
import { CtxChat, useChat, type ApiChat, type PestanaChat } from './chatCtx';
import { bonosDe, estiloTipo, textoBoton, useTirarRasgo } from './Habilidades';
import { ListaRasgos } from './ListaRasgos';
import { UI } from './iconos';
import { DADOS } from './iconosJuego';
import { BotonMenu, type OpcionMenu } from './Menu';
import { CosteConIcono } from './IconoAccion';
import { Esquinas, Icono, iniciales } from './piezas';
import { ataqueDeRef, useTirarArma } from './TirarArma';
import { BotonesAplicar, TarjetaAplicacion } from './Aplicar';
import { contraCa } from '../domain/objetivos';
import { DialogoPedirTirada, TarjetaPedida } from './Pedidas';
import { pendientesDe, textoQue } from '../domain/pedidas';

const CLAVE_ABIERTO = 'cofre:chat-abierto';
const CLAVE_VISTO = 'cofre:chat-visto';
const leer = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* solo esta sesión */ } };

export function ChatProvider({ children }: { children: ReactNode }) {
  const [abierto, setAbierto] = useState(() => leer(CLAVE_ABIERTO) === '1');
  const [pestana, setPestana] = useState<PestanaChat>('registro');
  const [personaje, setPersonaje] = useState<string | null>(null);
  useEffect(() => guardar(CLAVE_ABIERTO, abierto ? '1' : '0'), [abierto]);
  const api = useMemo<ApiChat>(() => ({
    abierto, pestana, personaje,
    abrir: (p, pj) => { setAbierto(true); if (p) setPestana(p); if (pj) setPersonaje(pj); },
    cerrar: () => setAbierto(false),
    alternar: () => setAbierto((x) => !x),
  }), [abierto, pestana, personaje]);
  return <CtxChat.Provider value={api}>{children}</CtxChat.Provider>;
}

/** Color de quien firma: su personaje, el DM o el oro de la interfaz. */
function colorDe(e: Estado, quien?: string) {
  if (quien === QUIEN_DM) return ESTILO_DM.tinta;
  return e.personajes.find((p) => p.id === quien)?.color ?? '#c9a65a';
}

const hora = (f: number) => new Date(f).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

export function PanelChat() {
  const { estado, actor, rol, registroLocal, vaciarRegistro, sync } = useCofre();
  const chat = useChat();
  const avisar = useAvisar();
  const claveVisto = `${CLAVE_VISTO}:${sync.activa?.id ?? 'local'}`;
  const [visto, setVisto] = useState(() => Number(leer(claveVisto) ?? 0));
  const yo = identidadDe(rol);

  // Los privados de otros no llegan ni a contarse como nuevos
  const todas = useMemo(() => lineasChat(estado, registroLocal, yo), [estado, registroLocal, yo]);
  // Los daños se enseñan dentro de la tarjeta de su ataque, no sueltos
  const colgadas = useMemo(() => new Set(todas.filter((l) => l.tipo === 'tirada' && l.respondeA && todas.some((x) => x.id === l.respondeA)).map((l) => l.id)), [todas]);
  const soloChat = chat.pestana === 'chat';
  const lineas = todas.filter((l) => !colgadas.has(l.id) && (!soloChat || l.tipo === 'mensaje'));
  const ultima = todas[todas.length - 1]?.fecha ?? 0;
  const nuevas = chat.abierto ? 0 : todas.filter((l) => l.fecha > visto && l.quien !== yo && l.autor !== actor).length;

  // Abierto, lo último cuenta como visto
  useEffect(() => {
    if (chat.abierto && ultima > visto) { setVisto(ultima); guardar(claveVisto, String(ultima)); }
  }, [chat.abierto, ultima, visto, claveVisto]);

  // Un mensaje de otro con el chat fuera de la vista sale también como aviso, para no perderlo a mitad de partida
  const ultimoMensaje = useMemo(() => [...todas].reverse().find((l) => l.tipo === 'mensaje'), [todas]);
  const mensajeVisto = useRef(ultimoMensaje?.id);
  const fueraDeVista = !chat.abierto || chat.pestana === 'habilidades';
  useEffect(() => {
    const m = ultimoMensaje;
    if (!m || m.tipo !== 'mensaje' || m.id === mensajeVisto.current) return;
    mensajeVisto.current = m.id;
    if (fueraDeVista && m.quien !== yo) avisar(`${m.autor}${m.para ? ' (privado)' : ''}: ${m.texto.slice(0, 120)}`);
  }, [ultimoMensaje, fueraDeVista, yo, avisar]);

  const [pedir, setPedir] = useState(false);
  // Cuando el DM te pide una tirada, se avisa aunque el registro esté cerrado
  const miPj = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const pedidaNueva = miPj ? pendientesDe(estado, miPj)[0] : undefined;
  const pedidaVista = useRef<string | undefined>(pedidaNueva?.id);
  useEffect(() => {
    if (!pedidaNueva || pedidaNueva.id === pedidaVista.current) return;
    pedidaVista.current = pedidaNueva.id;
    avisar(`El DM te pide: ${textoQue(pedidaNueva.que)}. Tírala desde el registro.`);
  }, [pedidaNueva, avisar]);

  const menu: OpcionMenu[] = [
    { texto: 'Pedir una tirada a la party', icono: DADOS.d20, onClick: () => setPedir(true) },
    { texto: 'Vaciar el registro para todos', icono: UI.papelera, peligro: true, onClick: () => { if (window.confirm('¿Vaciar el registro de partida para toda la party?')) vaciarRegistro(); } },
  ];

  return (
    <>
      <button
        type="button" className={`chat-pestana ${chat.abierto ? 'on' : ''}`} onClick={chat.alternar}
        aria-expanded={chat.abierto} aria-label={chat.abierto ? 'Ocultar el registro de partida' : 'Abrir el registro de partida'} title="Registro de partida"
      >
        <Icono d={chat.abierto ? UI.flecha : DADOS.d20} size={16} />
        <span>Registro</span>
        {nuevas > 0 && <b className="chat-nuevas">{nuevas > 99 ? '99+' : nuevas}</b>}
      </button>
      {chat.abierto && (
        <aside className="panel chat" aria-label="Registro de partida">
          <Esquinas />
          <header className="chat-cab">
            <div className="chat-pestanas" role="tablist">
              <button type="button" role="tab" aria-selected={chat.pestana === 'registro'} className={chat.pestana === 'registro' ? 'on' : ''} onClick={() => chat.abrir('registro')}>Registro</button>
              <button type="button" role="tab" aria-selected={soloChat} className={soloChat ? 'on' : ''} onClick={() => chat.abrir('chat')}>Chat</button>
              <button type="button" role="tab" aria-selected={chat.pestana === 'habilidades'} className={chat.pestana === 'habilidades' ? 'on' : ''} onClick={() => chat.abrir('habilidades')}>Rasgos</button>
            </div>
            {chat.pestana !== 'habilidades' && rol?.tipo === 'dm' && (
              <BotonMenu className="ibtn" etiqueta="Opciones del registro" opciones={menu} lado="dcha"><Icono d={UI.menu} /></BotonMenu>
            )}
            <button type="button" className="ibtn" aria-label="Ocultar el registro" title="Ocultar" onClick={chat.cerrar}><Icono d={UI.cruz} /></button>
          </header>
          {chat.pestana !== 'habilidades' ? (
            <>
              <ListaLineas lineas={lineas} todas={todas} yo={yo} soloChat={soloChat} />
              <AvisoEscribiendo />
              <BarraEscribir soloChat={soloChat} />
            </>
          ) : (
            <PestanaHabilidades />
          )}
        </aside>
      )}
      {pedir && <DialogoPedirTirada onCerrar={() => setPedir(false)} />}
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
              {l.tipo === 'tirada' && <TarjetaTirada l={l} p={p} danos={l.ataque || l.siguiente || l.efectos?.length ? respuestasDe(l.id) : []} />}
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
  return <span className="tj-retrato">{p?.imagenUrl ? <img src={p.imagenUrl} alt="" /> : p ? iniciales(p.nombre) : autor === 'DM' ? 'DM' : iniciales(autor) || '?'}</span>;
}

function Cabecera({ l, p, titulo, extra, icono }: { l: LineaChat; p?: Personaje; titulo: ReactNode; extra?: ReactNode; icono?: ReactNode }) {
  return (
    <header className="tj-cab">
      <Retrato p={p} autor={l.autor} />
      <div className="tj-quien">
        <b>{l.autor}</b>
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
 * Los dados de una tirada como fichas con la forma de cada dado y su número; los que no cuentan, apagados. El d20 que
 * vale se marca si es crítico (con el rango del ataque) o pifia; en una salvación, nunca.
 */
function Dados({ t }: { t: Tirada }) {
  const fuera = descartados(t);
  return (
    <div className="tj-dados">
      {t.dados.map((d, i) => {
        const marca = t.sinCritico || fuera.has(i) ? null : critico(d, t.critMin);
        return (
          <span
            key={i} className={`tj-dado ${esEstandar(d.tipo) ? d.tipo : 'casero'} ${fuera.has(i) ? 'fuera' : ''} ${marca === 'exito' ? 'nat20' : marca === 'pifia' ? 'nat1' : ''}`}
            title={`${d.tipo}${esEstandar(d.tipo) ? '' : ' casero'}: ${d.valor}${fuera.has(i) ? ` (descartado por ${t.modo})` : ''}`}
          >
            <i>{d.valor}</i>
          </span>
        );
      })}
      {t.modificador ? <span className="tj-mod">{t.modificador > 0 ? '+' : '−'}{Math.abs(t.modificador)}</span> : null}
    </div>
  );
}

/** Total en grande con sus dados al lado, la ventaja o desventaja y el rango de crítico si no es el de siempre. */
function Resultado({ t, pequeno }: { t: Tirada; pequeno?: boolean }) {
  const crit = t.dados.some((d) => d.tipo === 'd20') ? criticoDe(t) : null;
  return (
    <div className={`tj-res ${pequeno ? 'pequeno' : ''} ${crit ?? ''}`}>
      <b className="tj-total">{total(t)}</b>
      <div className="tj-detalle">
        <Dados t={t} />
        <span className="tj-formula">
          {t.modo && <span className={`tj-modo ${t.modo}`} title={t.modo === 'ventaja' ? 'Dos d20: cuenta el más alto' : 'Dos d20: cuenta el más bajo'}>{t.modo === 'ventaja' ? 'Ventaja' : 'Desventaja'}</span>}
          {formulaDe(t)}{t.critMin && t.critMin < 20 ? ` · crítico ${textoRango(t.critMin)}` : ''}{t.danoCritico ? ' · daño crítico' : ''}
        </span>
      </div>
    </div>
  );
}

/** «Daño 1d6 veneno»: lo que dice una tirada colgada de un ataque, sacado de su motivo. */
const claseDano = (t: Tirada) => t.motivo?.match(/ · daño ?(.*)$/)?.[1] ?? '';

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
  const contra = l.tipo === 'tirada' ? contraCa(estado, l.tirada, l.objetivos) : [];
  const verCa = (id: string) => rol?.tipo === 'dm' || estado.personajes.some((p) => p.id === id);
  const sugerido = contra.length === 1 ? contra[0].impacta : null;
  const lineaContra = contra.length > 0 && (
    <p className="tj-contra">
      Contra {contra.map((c, k) => (
        <span key={c.id}>{k > 0 && ', '}<b>{c.nombre}</b>{c.ca !== undefined && verCa(c.id) && ` (CA ${c.ca})`}{!resol && c.impacta !== null && <em className={c.impacta ? 'si' : 'no'}>{c.impacta ? ': parece que impacta' : ': parece que falla'}</em>}</span>
      ))}
    </p>
  );
  if (resol?.como === 'critico' || resol?.como === 'pifia') return lineaContra || null;
  if (resol) {
    return (
      <>
        {lineaContra}
        <p className={`tj-impacto hecho ${resol.impacta ? 'si' : 'no'}`}>
          <b>{resol.impacta ? 'Impacta' : 'Falla'}</b>
          <span>{resol.como === 'dano' ? 'se ha tirado el daño' : 'confirmado'}</span>
        </p>
      </>
    );
  }
  return (
    <>
      {lineaContra}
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
  const { estado, rol, tirarYAnotar } = useCofre();
  const [pendiente, setPendiente] = useState<string | null>(null);
  const [bonos, setBonos] = useState<Record<string, string>>({});
  const [abierto, setAbierto] = useState(true);
  useEffect(() => { if (!pendiente) return; const x = setTimeout(() => setPendiente(null), 16000); return () => clearTimeout(x); }, [pendiente]);
  const pj = estado.personajes.find((x) => x.id === l.quien);
  const base = { quien: pj?.id ?? QUIEN_DM, nombre: pj ? primerNombre(pj.nombre) : l.autor, estilo: estiloDe(pj) };
  const critico = ctx.esAtaque && ctx.crit === 'exito';
  const tirar = (ef: EfectoAtaque) => {
    const prep = tiradaDeEfecto(ef, { critico });
    if (!prep) return;
    setPendiente(ef.id);
    void tirarYAnotar(crearTirada({ ...base, ...prep }), { respondeA: l.id, efectoId: ef.id }).finally(() => setPendiente(null));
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
        const clase = hecha ? 'hecho' : est.listo ? 'listo' : est.descartado ? 'fuera' : 'espera';
        const etiqueta = hecha ? `${total(hecha.tirada)}${superada && s?.mitad ? ` · mitad ${Math.floor(total(hecha.tirada) / 2)}` : ''}` : est.motivo;
        const formulaVista = ef.formula ? (critico && ef.tipo === 'dano' ? formulaCritica(ef.formula, ef.critDano) : ef.formula) : '';
        return (
          <details key={ef.id} className={`tj-ef ${clase} ${ef.tipo}`} open={est.listo && !hecha && clase !== 'fuera'}>
            <summary>
              <span className="tj-ef-ic" aria-hidden="true">{ICONO_EFECTO[ef.tipo]}</span>
              <span className="tj-ef-nombre"><b>{ef.nombre}</b><small>{textoTipoEfecto(ef.tipo)} · {textoDisparo(ef.disparo)}</small></span>
              <span className="tj-ef-estado">{etiqueta}</span>
            </summary>
            <div className="tj-ef-cuerpo">
              {ef.descripcion && <p className="tj-ef-texto">{ef.descripcion}</p>}
              {ef.condicion && <p className="tj-ef-cond">Causa <b>{ef.condicion}</b>{s ? ' si falla la salvación' : ''}</p>}
              {s && <BloqueSalvacion s={{ ...s, exito: s.exito ?? (s.mitad ? 'mitad de daño' : undefined) }} />}
              {s && (salv ? (
                <div className="tj-dano">
                  <span className="tj-k">Salvación del objetivo{superada != null && <em className={superada ? 'supera' : 'falla'}>{superada ? ' · la supera' : ' · la falla'}</em>}</span>
                  <Resultado t={salv.tirada} pequeno />
                </div>
              ) : puedo && est.listo && (
                <div className="tj-ef-salv">
                  <label>Bono del objetivo
                    <input type="number" min={-20} max={20} value={bonos[ef.id] ?? ''} placeholder="+0" onChange={(e) => setBonos((b) => ({ ...b, [ef.id]: e.target.value }))} />
                  </label>
                  <button type="button" className="tj-boton sec" disabled={pendiente === claveSalvacion(ef.id)} onClick={() => salvar(ef)}>
                    <Icono d={DADOS.d20} size={15} />{pendiente === claveSalvacion(ef.id) ? 'Tirando…' : 'Tirar su salvación'}
                  </button>
                </div>
              ))}
              {hecha && (
                <div className="tj-dano">
                  <span className="tj-k">{ef.tipo === 'curacion' ? 'Curación' : ef.tipo === 'otro' ? 'Tirada' : `Daño ${claseDano(hecha.tirada)}`}</span>
                  <Resultado t={hecha.tirada} pequeno />
                  {s?.mitad && superada === null && <span className="tj-mitad">Si supera la salvación: {Math.floor(total(hecha.tirada) / 2)}</span>}
                  {s && superada === true && !s.mitad && <span className="tj-mitad">Ha superado la salvación: no le afecta</span>}
                  {ef.tipo !== 'otro' && <BotonesAplicar t={hecha.tirada} respondeA={hecha.id} cura={ef.tipo === 'curacion'} />}
                </div>
              )}
              {ef.formula && !hecha && est.listo && puedo && (
                <div className="tj-botones">
                  <button type="button" className={`tj-boton ${critico && ef.tipo === 'dano' ? 'critico' : ef.tipo === 'curacion' ? 'curacion' : ''}`} disabled={pendiente === ef.id} onClick={() => tirar(ef)}>
                    <Icono d={DADOS.d6} size={15} />{pendiente === ef.id ? 'Tirando…' : `${ef.tipo === 'curacion' ? 'Curar' : 'Tirar'} ${formulaVista}${ef.etiqueta ? ` ${ef.etiqueta}` : ''}${critico && ef.tipo === 'dano' ? ' (crítico)' : ''}`}
                  </button>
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
  const { estado, tirarYAnotar } = useCofre();
  const arma = useTirarArma();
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
  const esAtaque = esD20 && (puedeDanar || efectos.length > 0) && !l.local;
  const resol = esAtaque ? resolucionDe(estado.registro ?? [], l.id, crit) : null;
  const falla = !!resol && !resol.impacta;
  // Un daño fijo (golpe desarmado sin dado) no tiene dados que doblar
  const atq = l.ataque ? ataqueDeRef(estado, l.ataque)?.a : undefined;
  const sinDados = !!atq && /^\d+$/.test(atq.dado) && !atq.extras.length;
  // El motivo es «Arma · ataque»: se separa en título y tipo de tirada
  const [titulo, tipo] = (t.motivo ?? (esD20 && t.dados.length <= 2 ? 'Tirada de d20' : 'Tirada')).split(' · ');

  /** «1d8+3», o «2d8+3» en un crítico: lo que pone el botón (con el crítico propio del arma o del rasgo). */
  const formulaBoton = (critico: boolean) => {
    if (atq) { const d = tiradaDano(atq, { critico }); return d ? formula(d.seleccion, d.modificador).replace(/\s+/g, '') : atq.dano; }
    if (!l.siguiente) return '';
    return [l.siguiente, ...(l.siguiente.mas ?? [])].map((x) => (critico ? formulaCritica(x.formula, x.crit) : x.formula)).join(' + ');
  };

  const tirarDano = (critico: boolean) => {
    if (l.ataque) {
      const x = ataqueDeRef(estado, l.ataque);
      if (!x) { avisar('Esa arma ya no está en la party', true); return; }
      if (arma.danar(x.p, x.a, { critico, respondeA: l.id })) setTirando(true);
      return;
    }
    if (!l.siguiente) return;
    const pj = estado.personajes.find((x) => x.id === l.quien);
    // Todos sus tipos a la vez: 1d10 perforante y 1d6 frío, cada uno con su forma de crítico
    for (const parte of [l.siguiente, ...(l.siguiente.mas ?? [])]) {
      const f = parsearFormula(parte.formula, CASEROS);
      if (!f) continue;
      const dados = critico ? dadosCriticos(f, parte.crit) : f;
      const d = crearTirada({
        quien: pj?.id ?? QUIEN_DM, nombre: pj ? primerNombre(pj.nombre) : l.autor, estilo: estiloDe(pj),
        seleccion: dados.seleccion, modificador: dados.modificador, minimo: 0,
        motivo: `${parte.motivo}${critico ? ' (crítico)' : ''}`.slice(0, 120), ...(critico ? { danoCritico: true } : {}),
      });
      setTirando(true);
      void tirarYAnotar(d, { respondeA: l.id });
    }
  };
  useEffect(() => { if (hecho) setTirando(false); }, [hecho]);
  useEffect(() => { if (!tirando) return; const x = setTimeout(() => setTirando(false), 16000); return () => clearTimeout(x); }, [tirando]);

  return (
    <article className={`tj tir ${crit ?? ''} ${l.local ? 'local' : ''}`}>
      <Cabecera
        l={l} p={p} titulo={<>{titulo}{tipo && <small>{tipo}</small>}</>}
        icono={l.icono ? <span className="tj-tir-ic"><img src={l.icono} alt="" /></span> : undefined}
        extra={l.local ? <span className="tj-oculta">Oculta</span> : undefined}
      />
      <Resultado t={t} />
      {!esD20 && t.dados.length > 0 && <BotonesAplicar t={t} respondeA={l.id} />}
      {crit === 'exito' && <div className="tj-sello exito">¡Crítico!</div>}
      {crit === 'pifia' && <div className="tj-sello pifia">Pifia</div>}
      {l.nota && <p className="tj-nota">{l.nota}</p>}
      {esAtaque && <FilaImpacto l={l} resol={resol} puedo={puedo} />}
      {danoAtaque.map((d) => d.tipo === 'tirada' && (
        <div key={d.id} className="tj-dano">
          <span className="tj-k">Daño{claseDano(d.tirada) ? ` ${claseDano(d.tirada)}` : ''}</span>
          <Resultado t={d.tirada} pequeno />
          <BotonesAplicar t={d.tirada} respondeA={d.id} objetivos={l.objetivos} />
        </div>
      ))}
      {puedeDanar && !hecho && (crit === 'pifia' ? (
        <p className="tj-nota">Un 1 natural falla siempre.</p>
      ) : falla ? (
        <p className="tj-nota">Ha fallado: no hay daño que tirar.</p>
      ) : (
        <div className="tj-botones">
          <button type="button" className={`tj-boton ${crit === 'exito' && !sinDados ? 'critico' : ''}`} disabled={tirando} onClick={() => tirarDano(crit === 'exito')}>
            <Icono d={DADOS.d6} size={16} />{tirando ? 'Tirando…' : `${crit === 'exito' && !sinDados ? 'Daño crítico' : 'Tirar daño'} · ${formulaBoton(crit === 'exito' && !sinDados)}`}
          </button>
          {crit !== 'exito' && !tirando && !sinDados && <button type="button" className="tj-boton sec" title={`Daño de crítico: ${formulaBoton(true)}`} onClick={() => tirarDano(true)}>Crítico</button>}
        </div>
      ))}
      {efectos.length > 0 && !l.local && (
        <BloqueEfectos
          l={l} efectos={efectos} colgadas={danos} puedo={puedo}
          ctx={{ esAtaque: true, crit, resolucion: resol, danoHecho: hecho, conDano: puedeDanar }}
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
  const bonos = bonosDe(estado, p);
  const cd = h.salvacion ? cdDe(h, bonos) : undefined;
  return (
    <article className="tj hab" style={{ '--t': est.c } as CSSProperties}>
      <Cabecera l={l} p={p} titulo={<>{nombreTipo(h.tipo)}{h.coste && <small><CosteConIcono coste={h.coste} /></small>}</>} />
      <div className="tj-hab-nombre">
        {h.iconoUrl ? <span className="tj-hab-ic"><img src={h.iconoUrl} alt="" /></span> : h.tipo !== 'conjuro' && <span className="tj-hab-ic"><Icono d={est.d} size={18} /></span>}
        <h3>{h.nombre}</h3>
      </div>
      {mecanica === 'salvacion' && h.salvacion && <BloqueSalvacion s={{ ...h.salvacion, cd }} />}
      {h.descripcion && <p className={`tj-texto ${largo && !entera ? 'cortado' : ''}`}>{h.descripcion}</p>}
      {largo && <button type="button" className="tj-leer" onClick={() => setEntera((x) => !x)}>{entera ? 'Leer menos' : 'Leer todo'}</button>}
      {tiradas.length > 0 && (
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
  const { tirarDanoConjuro } = useCofre();
  const puedo = usePuedo(l.quien);
  const z = l.lanzamiento;
  const est = estiloTipo(z.rasgo ? 'clase' : 'conjuro');
  const colgadas = danos;
  // Su daño, sin las tiradas de sus efectos
  danos = danos.filter((x) => x.tipo === 'tirada' && !x.efectoId);
  const nivel = z.paso ? 'Tras el ataque' : z.rasgo ? 'Rasgo' : z.nivel === 0 ? 'Truco' : z.nivelEspacio !== z.nivel ? `Nivel ${z.nivel}, lanzado a ${z.nivelEspacio}` : `Nivel ${z.nivel}`;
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
      <Cabecera l={l} p={p} titulo={<>{nivel}{z.pacto ? ' · pacto' : ''}{z.coste && <small><CosteConIcono coste={z.coste} /></small>}</>} />
      <div className="tj-hab-nombre">
        {z.iconoUrl ? <span className="tj-hab-ic"><img src={z.iconoUrl} alt="" /></span> : z.rasgo && <span className="tj-hab-ic"><Icono d={est.d} size={18} /></span>}
        <h3>{z.nombre}{z.concentracion && <span className="conc" title="Concentración"> ◆</span>}</h3>
      </div>
      {!!z.detalles?.length && <p className="tj-detalles">{z.detalles.join(' · ')}</p>}
      {z.tiradas.map((t) => (
        <div key={t.tirada.id} className="tj-dano">
          <span className="tj-k">{t.etiqueta && t.tipo === 'otra' ? t.etiqueta : `${NOMBRE_TIRADA[t.tipo]}${t.etiqueta ? ` ${t.etiqueta}` : ''}`}</span>
          <Resultado t={t.tirada} pequeno />
          {(t.tipo === 'dano' || t.tipo === 'curacion') && <BotonesAplicar t={t.tirada} respondeA={l.id} cura={t.tipo === 'curacion'} />}
        </div>
      ))}
      {z.salvacion && <BloqueSalvacion s={z.salvacion} />}
      {z.descripcion && <p className={`tj-texto ${largo && !entera ? 'cortado' : ''}`}>{z.descripcion}</p>}
      {largo && <button type="button" className="tj-leer" onClick={() => setEntera((x) => !x)}>{entera ? 'Leer menos' : 'Leer todo'}</button>}
      {z.objetivos.length > 0 && (
        <ul className="tj-objetivos">
          {z.objetivos.map((o) => (
            <li key={o.personajeId}><b>{o.nombre}</b><span>{o.cambios.join(' · ')}</span></li>
          ))}
        </ul>
      )}
      {z.gasto && <p className="tj-nota">{z.gasto}.</p>}
      {z.enemigos != null && <p className="tj-nota">Hasta {z.enemigos} {z.enemigos === 1 ? 'criatura' : 'criaturas'}: lo aplica la mesa.</p>}
      {z.efecto && !z.objetivos.length && <p className="tj-nota">{z.efecto}</p>}
      {z.terminaConcentracion && <p className="tj-nota">Deja de concentrarse en {z.terminaConcentracion}.</p>}
      {z.pendiente && <p className="tj-nota pendiente"><b>Para la mesa:</b> {z.pendiente}</p>}
      {danos.map((x) => x.tipo === 'tirada' && (
        <div key={x.id} className="tj-dano">
          <span className="tj-k">Daño{x.tirada.motivo?.match(/ · daño ?(.*)$/)?.[1] ? ` ${x.tirada.motivo.match(/ · daño ?(.*)$/)![1]}` : ''}</span>
          <Resultado t={x.tirada} pequeno />
          {d?.alSuperar === 'mitad' && <span className="tj-mitad">Si supera la salvación: {Math.floor(total(x.tirada) / 2)}</span>}
          {x.nota && <p className="tj-nota varias">{x.nota}</p>}
          <BotonesAplicar t={x.tirada} respondeA={x.id} />
        </div>
      ))}
      {d && !hecho && (
        <div className="tj-botones">
          <button type="button" className="tj-boton" disabled={tirando} onClick={tirar}>
            <Icono d={DADOS.d6} size={16} />{tirando ? 'Tirando…' : `Tirar daño · ${formulaPlana(d)}`}
          </button>
        </div>
      )}
      {!!z.efectosAtaque?.length && (
        <BloqueEfectos l={l} efectos={z.efectosAtaque} colgadas={colgadas} puedo={puedo} ctx={{ esAtaque: false, crit: null, resolucion: null, danoHecho: hecho, conDano: !!d }} />
      )}
    </article>
  );
}

const RAPIDOS: DadoEstandar[] = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'];

const normal = (s: string) => s.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');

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
  const [para, setPara] = useState('');
  const pj = rol?.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId) : undefined;
  const firma = pj ? primerNombre(pj.nombre) : actor === 'DM' || !actor ? 'DM' : actor;
  const yo = identidadDe(rol);
  const mirando = soloMirar(rol);
  const destinos = [...(yo !== QUIEN_DM ? [{ id: QUIEN_DM, nombre: 'el DM' }] : []), ...estado.personajes.filter((p) => p.id !== yo).map((p) => ({ id: p.id, nombre: primerNombre(p.nombre) }))];
  // Si el destinatario se ha ido de la party, se vuelve a escribir a todos
  const paraValido = destinos.some((d) => d.id === para) ? para : '';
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
      {!soloChat && <SelectorModo deshabilitado={mirando} />}
      <label className={`chat-para ${paraValido ? 'privado' : ''}`}>
        <span>Para</span>
        <select value={paraValido} disabled={mirando} onChange={(e) => setPara(e.target.value)} aria-label="A quién va el mensaje">
          <option value="">Toda la mesa</option>
          {destinos.map((d) => <option key={d.id} value={d.id}>Solo {d.nombre} (privado)</option>)}
        </select>
      </label>
      <form className="chat-escribir" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        <span className="tj-retrato pequeno" title={`Escribes como ${firma}`}>{pj?.imagenUrl ? <img src={pj.imagenUrl} alt="" /> : pj ? iniciales(pj.nombre) : 'DM'}</span>
        <input
          value={texto} maxLength={MENSAJE_MAX} disabled={mirando} onChange={(e) => cambiarTexto(e.target.value)} aria-label={soloChat ? 'Mensaje' : 'Mensaje o tirada'}
          placeholder={mirando ? 'Modo espectador: solo puedes leer' : soloChat ? 'Escribe un mensaje…' : 'Un mensaje o 1d20+5 Percepción (vt1d20 = ventaja)'}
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
      <ListaRasgos key={elegido.id} p={elegido} />
    </div>
  );
}
