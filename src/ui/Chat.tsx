// Registro de partida: un panel que sale del borde derecho y solo guarda tiradas de dados y los rasgos que se
// enseñan con el ojo, cada uno como una tarjeta con el color y el retrato de quien la hace y el resultado en
// grande. El mensaje de un ataque (de un arma o de un rasgo) lleva su botón de daño, crítico si el d20 lo fue,
// y el daño sale dentro de la misma tarjeta. La segunda pestaña tiene los rasgos de cada personaje a mano.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { CASEROS, crearTirada, criticoDe, descartados, doblar, esEstandar, ESTILO_DM, estiloDe, formulaDe, parsearFormula, QUIEN_DM, total, type DadoEstandar, type Tirada } from '../domain/dados';
import { cdDe, mecanicaDe, nombreCar, nombreTipo, tiradasDe } from '../domain/habilidades';
import { lineasChat, parsearComando, respuestas, type LineaChat } from '../domain/registro';
import { personajeDelJugador, primerNombre } from '../domain/reglas';
import type { EntradaRegistro, Estado, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { CtxChat, useChat, type ApiChat, type PestanaChat } from './chatCtx';
import { bonosDe, estiloTipo, ListaHabilidades, textoBoton, useTirarRasgo } from './Habilidades';
import { UI } from './iconos';
import { DADOS } from './iconosJuego';
import { BotonMenu, type OpcionMenu } from './Menu';
import { CosteConIcono } from './IconoAccion';
import { Esquinas, Icono, iniciales } from './piezas';
import { ataqueDeRef, useTirarArma } from './TirarArma';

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
  const { estado, actor, registroLocal, vaciarRegistro, sync } = useCofre();
  const chat = useChat();
  const claveVisto = `${CLAVE_VISTO}:${sync.activa?.id ?? 'local'}`;
  const [visto, setVisto] = useState(() => Number(leer(claveVisto) ?? 0));

  const todas = useMemo(() => lineasChat(estado, registroLocal), [estado, registroLocal]);
  // Los daños se enseñan dentro de la tarjeta de su ataque, no sueltos
  const colgadas = useMemo(() => new Set(todas.filter((l) => l.tipo === 'tirada' && l.respondeA && todas.some((x) => x.id === l.respondeA)).map((l) => l.id)), [todas]);
  const lineas = todas.filter((l) => !colgadas.has(l.id));
  const ultima = todas[todas.length - 1]?.fecha ?? 0;
  const yo = personajeDelJugador(estado, actor)?.id;
  const nuevas = chat.abierto ? 0 : todas.filter((l) => l.fecha > visto && l.quien !== yo && l.autor !== actor).length;

  // Abierto, lo último cuenta como visto
  useEffect(() => {
    if (chat.abierto && ultima > visto) { setVisto(ultima); guardar(claveVisto, String(ultima)); }
  }, [chat.abierto, ultima, visto, claveVisto]);

  const menu: OpcionMenu[] = [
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
              <button type="button" role="tab" aria-selected={chat.pestana === 'registro'} className={chat.pestana === 'registro' ? 'on' : ''} onClick={() => chat.abrir('registro')}>Tiradas</button>
              <button type="button" role="tab" aria-selected={chat.pestana === 'habilidades'} className={chat.pestana === 'habilidades' ? 'on' : ''} onClick={() => chat.abrir('habilidades')}>Rasgos</button>
            </div>
            {chat.pestana === 'registro' && (
              <BotonMenu className="ibtn" etiqueta="Opciones del registro" opciones={menu} lado="dcha"><Icono d={UI.menu} /></BotonMenu>
            )}
            <button type="button" className="ibtn" aria-label="Ocultar el registro" title="Ocultar" onClick={chat.cerrar}><Icono d={UI.cruz} /></button>
          </header>
          {chat.pestana === 'registro' ? (
            <>
              <ListaLineas lineas={lineas} todas={todas} />
              <BarraTirada />
            </>
          ) : (
            <PestanaHabilidades />
          )}
        </aside>
      )}
    </>
  );
}

/** La lista, pegada abajo mientras se está abajo; si se ha subido a leer, avisa de lo nuevo sin moverla. */
function ListaLineas({ lineas, todas }: { lineas: LineaChat[]; todas: LineaChat[] }) {
  const { estado } = useCofre();
  const caja = useRef<HTMLOListElement>(null);
  const abajo = useRef(true);
  const [pendientes, setPendientes] = useState(0);
  const respuestasDe = useCallback((id: string) => respuestas(todas, id), [todas]);

  // Con el registro lleno cada línea nueva saca la más vieja y la longitud no cambia: se mira la última
  const ultimaId = todas[todas.length - 1]?.id;
  useLayoutEffect(() => {
    const c = caja.current;
    if (!c) return;
    if (abajo.current) { c.scrollTop = c.scrollHeight; setPendientes(0); } else setPendientes((x) => x + 1);
  }, [ultimaId]);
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
            Aquí saldrán las tiradas de la party y los rasgos que enseñéis con el ojo.
          </li>
        )}
        {lineas.map((l) => {
          const p = estado.personajes.find((x) => x.id === l.quien);
          const estilo = { '--c': colorDe(estado, l.quien) } as CSSProperties;
          return (
            <li key={l.id} style={estilo}>
              {l.tipo === 'tirada' && <TarjetaTirada l={l} p={p} danos={l.ataque || l.siguiente ? respuestasDe(l.id) : []} />}
              {l.tipo === 'habilidad' && <TarjetaHab l={l} p={p} />}
              {l.tipo === 'lanzamiento' && <TarjetaLanz l={l} p={p} />}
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

function Cabecera({ l, p, titulo, extra }: { l: LineaChat; p?: Personaje; titulo: ReactNode; extra?: ReactNode }) {
  return (
    <header className="tj-cab">
      <Retrato p={p} autor={l.autor} />
      <div className="tj-quien">
        <b>{l.autor}</b>
        <span className="tj-titulo">{titulo}</span>
      </div>
      <div className="tj-hora">
        {extra}
        <time>{hora(l.fecha)}</time>
      </div>
    </header>
  );
}

/** Los dados de una tirada como fichas con la forma de cada dado y su número; los que no cuentan, apagados. */
function Dados({ t }: { t: Tirada }) {
  const fuera = descartados(t);
  return (
    <div className="tj-dados">
      {t.dados.map((d, i) => (
        <span
          key={i} className={`tj-dado ${esEstandar(d.tipo) ? d.tipo : 'casero'} ${fuera.has(i) ? 'fuera' : ''} ${d.tipo === 'd20' && d.valor === 20 ? 'nat20' : d.tipo === 'd20' && d.valor === 1 ? 'nat1' : ''}`}
          title={`${d.tipo}${esEstandar(d.tipo) ? '' : ' casero'}: ${d.valor}${fuera.has(i) ? ' (no cuenta)' : ''}`}
        >
          <i>{d.valor}</i>
        </span>
      ))}
      {t.modificador ? <span className="tj-mod">{t.modificador > 0 ? '+' : '−'}{Math.abs(t.modificador)}</span> : null}
    </div>
  );
}

/** Total en grande con sus dados al lado. */
function Resultado({ t, pequeno }: { t: Tirada; pequeno?: boolean }) {
  const crit = t.dados.some((d) => d.tipo === 'd20') ? criticoDe(t) : null;
  return (
    <div className={`tj-res ${pequeno ? 'pequeno' : ''} ${crit ?? ''}`}>
      <b className="tj-total">{total(t)}</b>
      <div className="tj-detalle">
        <Dados t={t} />
        <span className="tj-formula">{formulaDe(t)}{t.modo ? ` · con ${t.modo}` : ''}{t.danoCritico ? ' · dados doblados' : ''}</span>
      </div>
    </div>
  );
}

function TarjetaTirada({ l, p, danos }: { l: Extract<LineaChat, { tipo: 'tirada' }>; p?: Personaje; danos: EntradaRegistro[] }) {
  const { estado, tirarYAnotar } = useCofre();
  const arma = useTirarArma();
  const avisar = useAvisar();
  const [tirando, setTirando] = useState(false);
  const t = l.tirada;
  const esD20 = t.dados.some((d) => d.tipo === 'd20');
  const crit = esD20 ? criticoDe(t) : null;
  const puedeDanar = !!(l.ataque || l.siguiente);
  const hecho = danos.length > 0;
  // Un daño fijo (golpe desarmado sin dado) no tiene dados que doblar
  const atq = l.ataque ? ataqueDeRef(estado, l.ataque)?.a : undefined;
  const sinDados = !!atq && /^\d+$/.test(atq.dado) && !atq.extras.length;
  // El motivo es «Arma · ataque»: se separa en título y tipo de tirada
  const [titulo, tipo] = (t.motivo ?? (esD20 && t.dados.length <= 2 ? 'Tirada de d20' : 'Tirada')).split(' · ');

  const tirarDano = (critico: boolean) => {
    if (l.ataque) {
      const x = ataqueDeRef(estado, l.ataque);
      if (!x) { avisar('Esa arma ya no está en la party', true); return; }
      if (arma.danar(x.p, x.a, { critico, respondeA: l.id })) setTirando(true);
      return;
    }
    if (!l.siguiente) return;
    const f = parsearFormula(l.siguiente.formula, CASEROS);
    if (!f) return;
    const pj = estado.personajes.find((x) => x.id === l.quien);
    const d = crearTirada({
      quien: pj?.id ?? QUIEN_DM, nombre: pj ? primerNombre(pj.nombre) : l.autor, estilo: estiloDe(pj),
      seleccion: critico ? doblar(f.seleccion) : f.seleccion, modificador: f.modificador,
      motivo: `${l.siguiente.motivo}${critico ? ' (crítico)' : ''}`.slice(0, 120), ...(critico ? { danoCritico: true } : {}),
    });
    setTirando(true);
    void tirarYAnotar(d, { respondeA: l.id });
  };
  useEffect(() => { if (hecho) setTirando(false); }, [hecho]);
  useEffect(() => { if (!tirando) return; const x = setTimeout(() => setTirando(false), 16000); return () => clearTimeout(x); }, [tirando]);

  return (
    <article className={`tj tir ${crit ?? ''} ${l.local ? 'local' : ''}`}>
      <Cabecera l={l} p={p} titulo={<>{titulo}{tipo && <small>{tipo}</small>}</>} extra={l.local ? <span className="tj-oculta">Oculta</span> : undefined} />
      <Resultado t={t} />
      {crit === 'exito' && <div className="tj-sello exito">¡Crítico!</div>}
      {crit === 'pifia' && <div className="tj-sello pifia">Pifia</div>}
      {l.nota && <p className="tj-nota">{l.nota}</p>}
      {danos.map((d) => d.tipo === 'tirada' && (
        <div key={d.id} className="tj-dano">
          <span className="tj-k">Daño{d.tirada.motivo?.match(/ · daño ?(.*)$/)?.[1] ? ` ${d.tirada.motivo.match(/ · daño ?(.*)$/)![1]}` : ''}</span>
          <Resultado t={d.tirada} pequeno />
        </div>
      ))}
      {puedeDanar && !hecho && (crit === 'pifia' ? (
        <p className="tj-nota">Un 1 natural falla siempre.</p>
      ) : (
        <div className="tj-botones">
          <button type="button" className={`tj-boton ${crit === 'exito' && !sinDados ? 'critico' : ''}`} disabled={tirando} onClick={() => tirarDano(crit === 'exito')}>
            <Icono d={DADOS.d6} size={16} />{tirando ? 'Tirando…' : crit === 'exito' && !sinDados ? 'Tirar daño crítico' : 'Tirar daño'}
          </button>
          {crit !== 'exito' && !tirando && !sinDados && <button type="button" className="tj-boton sec" title="Daño con los dados doblados" onClick={() => tirarDano(true)}>Crítico</button>}
        </div>
      ))}
    </article>
  );
}

const LARGO = 380;

/** La tarjeta de un rasgo enseñado con el ojo: se adapta a lo que hace (texto, salvación o tiradas). */
function TarjetaHab({ l, p }: { l: Extract<LineaChat, { tipo: 'habilidad' }>; p?: Personaje }) {
  const { estado } = useCofre();
  const tirar = useTirarRasgo();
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
        <span className="tj-hab-ic"><Icono d={est.d} size={18} /></span>
        <h3>{h.nombre}</h3>
      </div>
      {mecanica === 'salvacion' && h.salvacion && (
        <div className="tj-salv">
          <span className="tj-salv-car">{nombreCar(h.salvacion.car).slice(0, 3).toUpperCase()}</span>
          <div>
            <b>Salvación de {nombreCar(h.salvacion.car)}</b>
            <span>{h.salvacion.exito ? `Si la supera: ${h.salvacion.exito}` : 'El objetivo tira su salvación'}</span>
          </div>
          <span className="tj-salv-cd"><small>CD</small>{cd ?? '?'}</span>
        </div>
      )}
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
    </article>
  );
}

const NOMBRE_TIRADA: Record<string, string> = { curacion: 'Curación', dano: 'Daño', otra: 'Tirada', ataque: 'Ataque' };

/** Lo que ha hecho un conjuro: sus dados, qué le ha pasado a cada objetivo y lo que queda para la mesa. */
function TarjetaLanz({ l, p }: { l: Extract<LineaChat, { tipo: 'lanzamiento' }>; p?: Personaje }) {
  const z = l.lanzamiento;
  const est = estiloTipo('conjuro');
  const nivel = z.nivel === 0 ? 'Truco' : z.nivelEspacio !== z.nivel ? `Nivel ${z.nivel}, lanzado a ${z.nivelEspacio}` : `Nivel ${z.nivel}`;
  return (
    <article className="tj hab lanz" style={{ '--t': est.c } as CSSProperties}>
      <Cabecera l={l} p={p} titulo={<>{nivel}{z.pacto ? ' · pacto' : ''}{z.coste && <small><CosteConIcono coste={z.coste} /></small>}</>} />
      <div className="tj-hab-nombre">
        <span className="tj-hab-ic">{z.iconoUrl ? <img src={z.iconoUrl} alt="" /> : <Icono d={est.d} size={18} />}</span>
        <h3>{z.nombre}{z.concentracion && <span className="conc" title="Concentración"> ◆</span>}</h3>
      </div>
      {z.tiradas.map((t) => (
        <div key={t.tirada.id} className="tj-dano">
          <span className="tj-k">{t.etiqueta && t.tipo === 'otra' ? t.etiqueta : `${NOMBRE_TIRADA[t.tipo]}${t.etiqueta ? ` ${t.etiqueta}` : ''}`}</span>
          <Resultado t={t.tirada} pequeno />
        </div>
      ))}
      {z.salvacion && (
        <div className="tj-salv">
          <span className="tj-salv-car">{nombreCar(z.salvacion.car).slice(0, 3).toUpperCase()}</span>
          <div>
            <b>Salvación de {nombreCar(z.salvacion.car)}</b>
            <span>{z.salvacion.exito ? `Si la supera: ${z.salvacion.exito}` : 'El objetivo tira su salvación'}</span>
          </div>
          <span className="tj-salv-cd"><small>CD</small>{z.salvacion.cd ?? '?'}</span>
        </div>
      )}
      {z.objetivos.length > 0 && (
        <ul className="tj-objetivos">
          {z.objetivos.map((o) => (
            <li key={o.personajeId}><b>{o.nombre}</b><span>{o.cambios.join(' · ')}</span></li>
          ))}
        </ul>
      )}
      {z.enemigos != null && <p className="tj-nota">Hasta {z.enemigos} {z.enemigos === 1 ? 'criatura' : 'criaturas'}: lo aplica la mesa.</p>}
      {z.efecto && !z.objetivos.length && <p className="tj-nota">{z.efecto}</p>}
      {z.terminaConcentracion && <p className="tj-nota">Deja de concentrarse en {z.terminaConcentracion}.</p>}
      {z.pendiente && <p className="tj-nota pendiente"><b>Para la mesa:</b> {z.pendiente}</p>}
    </article>
  );
}

const RAPIDOS: DadoEstandar[] = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100'];

/** Barra de tiradas: un dado con un clic o una fórmula con su motivo («2d6+3 Fuego»). */
function BarraTirada() {
  const { estado, actor, tirarYAnotar } = useCofre();
  const avisar = useAvisar();
  const [texto, setTexto] = useState('');
  const [oculta, setOculta] = useState(false);
  const pj = personajeDelJugador(estado, actor);
  const firma = pj ? primerNombre(pj.nombre) : actor === 'DM' || !actor ? 'DM' : actor;

  const lanzar = (formula: string, motivo?: string, esOculta = oculta) => {
    const f = parsearFormula(formula, CASEROS);
    if (!f) return;
    const t = crearTirada({
      quien: pj?.id ?? QUIEN_DM, nombre: firma, estilo: estiloDe(pj), seleccion: f.seleccion, modificador: f.modificador,
      ...(motivo ? { motivo } : {}), ...(esOculta ? { privada: true } : {}),
    });
    void tirarYAnotar(t);
  };
  const enviar = () => {
    const c = parsearComando(texto, oculta);
    if (c.tipo === 'nada') return;
    if (c.tipo === 'error') { avisar(c.motivo, true); return; }
    lanzar(c.formula, c.motivo, c.oculta);
    setTexto('');
  };

  return (
    <div className="chat-barra" style={{ '--c': colorDe(estado, pj?.id ?? QUIEN_DM) } as CSSProperties}>
      <div className="chat-rapidos" role="group" aria-label="Tirar un dado">
        {RAPIDOS.map((d) => (
          <button key={d} type="button" title={`Tirar 1${d}`} onClick={() => lanzar(`1${d}`)}>
            <Icono d={DADOS[d === 'd100' ? 'd10' : d]} size={18} /><small>{d}</small>
          </button>
        ))}
      </div>
      <form className="chat-escribir" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
        <span className="tj-retrato pequeno" title={`Tiras como ${firma}`}>{pj?.imagenUrl ? <img src={pj.imagenUrl} alt="" /> : pj ? iniciales(pj.nombre) : 'DM'}</span>
        <input value={texto} maxLength={120} onChange={(e) => setTexto(e.target.value)} aria-label="Tirada" placeholder="1d20+5 Percepción" />
        <button type="button" className={`ibtn ${oculta ? 'on' : ''}`} aria-pressed={oculta} title={oculta ? 'Oculta: solo la ves tú' : 'Visible para toda la party'} onClick={() => setOculta((x) => !x)}>
          <Icono d={UI.ojo} />
        </button>
        <button type="submit" className="ibtn" aria-label="Tirar" disabled={!texto.trim()}><Icono d={DADOS.d20} /></button>
      </form>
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
      <ListaHabilidades p={elegido} compacta />
    </div>
  );
}
