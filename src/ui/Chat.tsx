// Registro de partida: un panel que sale del borde derecho con todo lo que pasa en la mesa (tiradas, mensajes,
// habilidades enseñadas y acciones), cada línea con el nombre y el color de quien la hace. El mensaje de un
// ataque lleva su botón de daño (crítico si el ataque lo fue) y el daño sale debajo, en el mismo mensaje.
// La segunda pestaña tiene las habilidades del personaje para enseñarlas o tirarlas sin ir a su ficha.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { crearTirada, criticoDe, descartados, ESTILO_DM, estiloDe, formulaDe, parsearFormula, QUIEN_DM, total, type Tirada } from '../domain/dados';
import { TIPOS_HABILIDAD } from '../domain/habilidades';
import { lineasChat, parsearComando, respuestas, type LineaChat } from '../domain/registro';
import { personajeDelJugador, primerNombre } from '../domain/reglas';
import type { EntradaRegistro, Estado } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { CtxChat, useChat, type ApiChat, type PestanaChat } from './chatCtx';
import { ICONO_HABILIDAD, ListaHabilidades, useTirarHabilidad } from './Habilidades';
import { UI } from './iconos';
import { DADOS } from './iconosJuego';
import { BotonMenu, type OpcionMenu } from './Menu';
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
  return e.personajes.find((p) => p.id === quien)?.color ?? 'var(--oro-claro)';
}

const hora = (f: number) => new Date(f).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });

type Filtro = 'todo' | 'tiradas' | 'mensajes' | 'acciones';
const FILTROS: { id: Filtro; texto: string }[] = [
  { id: 'todo', texto: 'Todo' }, { id: 'tiradas', texto: 'Tiradas' }, { id: 'mensajes', texto: 'Mensajes' }, { id: 'acciones', texto: 'Acciones' },
];
const pasa = (f: Filtro, l: LineaChat) =>
  f === 'todo' || (f === 'tiradas' && l.tipo === 'tirada') || (f === 'mensajes' && (l.tipo === 'mensaje' || l.tipo === 'habilidad')) || (f === 'acciones' && l.tipo === 'accion');

export function PanelChat() {
  const { estado, actor, registroLocal, vaciarRegistro, sync } = useCofre();
  const chat = useChat();
  const [filtro, setFiltro] = useState<Filtro>('todo');
  const claveVisto = `${CLAVE_VISTO}:${sync.codigo ?? 'local'}`;
  const [visto, setVisto] = useState(() => Number(leer(claveVisto) ?? 0));

  const todas = useMemo(() => lineasChat(estado, registroLocal), [estado, registroLocal]);
  // Los daños se enseñan dentro del mensaje de su ataque, no sueltos
  const colgadas = useMemo(() => new Set(todas.filter((l) => l.tipo === 'tirada' && l.respondeA && todas.some((x) => x.id === l.respondeA)).map((l) => l.id)), [todas]);
  const lineas = todas.filter((l) => !colgadas.has(l.id) && pasa(filtro, l));
  const ultima = todas[todas.length - 1]?.fecha ?? 0;
  const yo = personajeDelJugador(estado, actor)?.id;
  const nuevas = chat.abierto ? 0 : todas.filter((l) => l.fecha > visto && l.quien !== yo && l.autor !== actor).length;

  // Abierto, lo último cuenta como visto
  useEffect(() => {
    if (chat.abierto && ultima > visto) { setVisto(ultima); guardar(claveVisto, String(ultima)); }
  }, [chat.abierto, ultima, visto, claveVisto]);

  const menu: OpcionMenu[] = [
    { titulo: 'Enseñar' },
    ...FILTROS.map((f) => ({ texto: `${f.texto}${filtro === f.id ? ' ✓' : ''}`, icono: UI.filtro, onClick: () => setFiltro(f.id) })),
    'separador',
    { texto: 'Vaciar el registro para todos', icono: UI.papelera, peligro: true, onClick: () => { if (window.confirm('¿Vaciar el registro de partida para toda la party? Los movimientos de objetos y monedas siguen en su historial.')) vaciarRegistro(); } },
  ];

  return (
    <>
      <button
        type="button" className={`chat-pestana ${chat.abierto ? 'on' : ''}`} onClick={chat.alternar}
        aria-expanded={chat.abierto} aria-label={chat.abierto ? 'Ocultar el registro de partida' : 'Abrir el registro de partida'} title="Registro de partida"
      >
        <Icono d={chat.abierto ? UI.flecha : UI.biblioteca} size={16} />
        <span>Registro</span>
        {nuevas > 0 && <b className="chat-nuevas">{nuevas > 99 ? '99+' : nuevas}</b>}
      </button>
      {chat.abierto && (
        <aside className="panel chat" aria-label="Registro de partida">
          <Esquinas />
          <header className="chat-cab">
            <div className="chat-pestanas" role="tablist">
              <button type="button" role="tab" aria-selected={chat.pestana === 'registro'} className={chat.pestana === 'registro' ? 'on' : ''} onClick={() => chat.abrir('registro')}>Registro</button>
              <button type="button" role="tab" aria-selected={chat.pestana === 'habilidades'} className={chat.pestana === 'habilidades' ? 'on' : ''} onClick={() => chat.abrir('habilidades')}>Habilidades</button>
            </div>
            {chat.pestana === 'registro' && (
              <BotonMenu className={`ibtn ${filtro !== 'todo' ? 'on' : ''}`} etiqueta="Opciones del registro" opciones={menu} lado="dcha"><Icono d={UI.filtro} /></BotonMenu>
            )}
            <button type="button" className="ibtn" aria-label="Ocultar el registro" title="Ocultar" onClick={chat.cerrar}><Icono d={UI.cruz} /></button>
          </header>
          {chat.pestana === 'registro' ? (
            <>
              {filtro !== 'todo' && (
                <button type="button" className="chat-filtro" onClick={() => setFiltro('todo')}>Solo {FILTROS.find((f) => f.id === filtro)!.texto.toLowerCase()} · ver todo</button>
              )}
              <ListaLineas lineas={lineas} todas={todas} />
              <Escribir />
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
  const n = lineas.length;
  const ultimaId = lineas[n - 1]?.id;
  const respuestasDe = useCallback((id: string) => respuestas(todas, id), [todas]);

  useLayoutEffect(() => {
    const c = caja.current;
    if (!c) return;
    if (abajo.current) { c.scrollTop = c.scrollHeight; setPendientes(0); } else setPendientes((x) => x + 1);
  }, [ultimaId, todas.length]);
  const alDesplazar = () => {
    const c = caja.current!;
    abajo.current = c.scrollHeight - c.scrollTop - c.clientHeight < 40;
    if (abajo.current) setPendientes(0);
  };
  const bajar = () => { const c = caja.current!; c.scrollTop = c.scrollHeight; abajo.current = true; setPendientes(0); };

  return (
    <div className="chat-cuerpo">
      <ol ref={caja} className="chat-lista" onScroll={alDesplazar} aria-live="polite">
        {!n && <li className="chat-vacio">Aquí saldrán las tiradas, los mensajes y lo que vaya pasando en la partida.</li>}
        {lineas.map((l, i) => {
          const previa = lineas[i - 1];
          // Líneas seguidas de la misma persona en poco rato van juntas, sin repetir el nombre
          const seguida = !!previa && previa.autor === l.autor && previa.quien === l.quien && l.fecha - previa.fecha < 3 * 60_000 && l.tipo !== 'accion' && previa.tipo !== 'accion';
          return <Linea key={l.id} l={l} seguida={seguida} color={colorDe(estado, l.quien)} danos={l.tipo === 'tirada' && l.ataque ? respuestasDe(l.id) : []} />;
        })}
      </ol>
      {pendientes > 0 && <button type="button" className="chat-bajar" onClick={bajar}>↓ {pendientes} nuevo{pendientes > 1 ? 's' : ''}</button>}
    </div>
  );
}

function Linea({ l, seguida, color, danos }: { l: LineaChat; seguida: boolean; color: string; danos: EntradaRegistro[] }) {
  const estilo = { '--c': color } as CSSProperties;
  if (l.tipo === 'accion') {
    return (
      <li className={`chat-accion ${l.icono ?? ''}`} style={estilo} title={hora(l.fecha)}>
        <i aria-hidden="true" /><span><b>{l.autor}</b> · {l.texto}</span>
      </li>
    );
  }
  return (
    <li className={`chat-linea ${seguida ? 'seguida' : ''} ${l.local ? 'local' : ''}`} style={estilo}>
      {!seguida && (
        <div className="chat-autor">
          <b>{l.autor}</b>
          <time>{hora(l.fecha)}</time>
          {l.local && <span className="chat-oculta">Oculta · solo tú</span>}
        </div>
      )}
      {l.tipo === 'mensaje' && <p className={`chat-texto ${l.emote ? 'emote' : ''}`}>{l.emote ? `${l.autor} ${l.texto}` : l.texto}</p>}
      {l.tipo === 'tirada' && <TarjetaTirada l={l} danos={danos} />}
      {l.tipo === 'habilidad' && <TarjetaHab l={l} />}
    </li>
  );
}

/** El resultado de una tirada: total grande, de dónde sale, crítico o pifia y, si es un ataque, su daño. */
function Resultado({ t, pequeno }: { t: Tirada; pequeno?: boolean }) {
  const fuera = descartados(t);
  const crit = criticoDe(t);
  const esD20 = t.dados.some((d) => d.tipo === 'd20');
  return (
    <div className={`chat-resultado ${pequeno ? 'pequeno' : ''} ${esD20 && crit ? crit : ''}`}>
      <b className="chat-total">{total(t)}</b>
      <div className="chat-detalle">
        {/* Dentro del mensaje del ataque, el daño no repite el nombre del arma */}
        <span className="chat-motivo">{(pequeno ? t.motivo?.replace(/^.*? · daño ?/, '').replace(/^\((crítico)\)$/, '$1') || 'Daño' : t.motivo) ?? 'Tirada'}{t.modo ? ` · con ${t.modo}` : ''}{t.danoCritico ? ' · ×2 dados' : ''}</span>
        <span className="chat-dados">
          {formulaDe(t)} ·{' '}
          {t.dados.map((d, i) => <span key={i} className={fuera.has(i) ? 'fuera' : d.tipo === 'd20' && (d.valor === 20 || d.valor === 1) ? (d.valor === 20 ? 'nat20' : 'nat1') : ''}>{i > 0 ? ' ' : ''}{d.valor}</span>)}
          {t.modificador ? ` ${t.modificador > 0 ? '+' : '−'} ${Math.abs(t.modificador)}` : ''}
        </span>
      </div>
      {esD20 && crit === 'exito' && <span className="chat-sello exito">¡Crítico!</span>}
      {esD20 && crit === 'pifia' && <span className="chat-sello pifia">Pifia</span>}
    </div>
  );
}

function TarjetaTirada({ l, danos }: { l: Extract<LineaChat, { tipo: 'tirada' }>; danos: EntradaRegistro[] }) {
  const { estado } = useCofre();
  const arma = useTirarArma();
  const avisar = useAvisar();
  const [tirando, setTirando] = useState(false);
  const crit = criticoDe(l.tirada);
  const ref = l.ataque;
  const hecho = danos.length > 0;

  const tirarDano = (critico: boolean) => {
    if (!ref) return;
    const x = ataqueDeRef(estado, ref);
    if (!x) { avisar('Esa arma ya no está en la party', true); return; }
    if (arma.danar(x.p, x.a, { critico, respondeA: l.id })) setTirando(true);
  };
  useEffect(() => { if (hecho) setTirando(false); }, [hecho]);
  useEffect(() => { if (!tirando) return; const t = setTimeout(() => setTirando(false), 16000); return () => clearTimeout(t); }, [tirando]);

  return (
    <div className="chat-tarjeta tirada">
      <Resultado t={l.tirada} />
      {l.nota && <p className="chat-nota">{l.nota}</p>}
      {danos.map((d) => d.tipo === 'tirada' && (
        <div key={d.id} className="chat-dano">
          <span className="k">Daño</span>
          <Resultado t={d.tirada} pequeno />
        </div>
      ))}
      {ref && !hecho && (crit === 'pifia' ? (
        <p className="chat-nota">Un 1 natural falla siempre.</p>
      ) : (
        <div className="chat-botones">
          <button type="button" className={`chat-boton ${crit === 'exito' ? 'critico' : ''}`} disabled={tirando} onClick={() => tirarDano(crit === 'exito')}>
            <Icono d={DADOS.d6} size={15} />{tirando ? 'Tirando…' : crit === 'exito' ? 'Tirar daño crítico' : 'Tirar daño'}
          </button>
          {crit !== 'exito' && !tirando && (
            <button type="button" className="chat-boton sec" title="Daño con los dados doblados" onClick={() => tirarDano(true)}>Crítico</button>
          )}
        </div>
      ))}
    </div>
  );
}

const LARGO = 420;

function TarjetaHab({ l }: { l: Extract<LineaChat, { tipo: 'habilidad' }> }) {
  const { estado } = useCofre();
  const tirar = useTirarHabilidad();
  const h = l.habilidad;
  const largo = (h.descripcion?.length ?? 0) > LARGO;
  const [entera, setEntera] = useState(false);
  const p = estado.personajes.find((x) => x.id === l.quien);
  return (
    <div className="chat-tarjeta hab">
      <div className="chat-hab-cab">
        <span className="hab-ic"><Icono d={ICONO_HABILIDAD[h.tipo ?? 'rasgo']} size={14} /></span>
        <b>{h.nombre}</b>
      </div>
      <div className="chat-hab-chips">
        {h.tipo && <span>{TIPOS_HABILIDAD.find((t) => t.id === h.tipo)?.texto}</span>}
        {h.coste && <span>{h.coste}</span>}
        {h.tirada && <span>{h.tirada}{h.efectoTirada === 'curacion' ? ' curación' : h.efectoTirada === 'dano' ? ' daño' : ''}</span>}
      </div>
      {h.descripcion && <p className={`chat-hab-texto ${largo && !entera ? 'cortado' : ''}`}>{h.descripcion}</p>}
      {(largo || (h.tirada && parsearFormula(h.tirada))) && (
        <div className="chat-botones">
          {largo && <button type="button" className="chat-boton sec" onClick={() => setEntera((x) => !x)}>{entera ? 'Leer menos' : 'Leer todo'}</button>}
          {h.tirada && parsearFormula(h.tirada) && (
            <button type="button" className="chat-boton" onClick={() => tirar(p, h)}><Icono d={DADOS.d20} size={15} />Tirar {h.tirada}</button>
          )}
        </div>
      )}
    </div>
  );
}

/** Escribir en el registro: mensajes, «/me …», «/r 1d20+5 motivo» y «/ro …» (oculta). */
function Escribir() {
  const { estado, actor, escribir, tirarYAnotar } = useCofre();
  const avisar = useAvisar();
  const [texto, setTexto] = useState('');
  const pj = personajeDelJugador(estado, actor);
  const firma = pj ? primerNombre(pj.nombre) : actor || 'Alguien';

  const enviar = () => {
    const c = parsearComando(texto);
    if (c.tipo === 'nada') return;
    if (c.tipo === 'error') { avisar(c.motivo, true); return; }
    if (c.tipo === 'mensaje') escribir({ tipo: 'mensaje', texto: c.texto, ...(c.emote ? { emote: true } : {}) });
    else {
      const f = parsearFormula(c.formula)!;
      const t = crearTirada({
        quien: pj?.id ?? QUIEN_DM, nombre: pj ? primerNombre(pj.nombre) : actor === 'DM' ? 'DM' : actor || 'DM', estilo: estiloDe(pj),
        seleccion: f.seleccion, modificador: f.modificador, ...(c.motivo ? { motivo: c.motivo } : {}), ...(c.oculta ? { privada: true } : {}),
      });
      void tirarYAnotar(t);
    }
    setTexto('');
  };

  return (
    <form className="chat-escribir" onSubmit={(e) => { e.preventDefault(); enviar(); }}>
      <span className="chat-firma" style={{ '--c': colorDe(estado, pj?.id ?? (actor === 'DM' ? QUIEN_DM : undefined)) } as CSSProperties} title={`Escribes como ${firma}`}>
        {pj?.imagenUrl ? <img src={pj.imagenUrl} alt="" /> : iniciales(firma) || '?'}
      </span>
      <input
        value={texto} maxLength={1000} onChange={(e) => setTexto(e.target.value)} aria-label="Escribir en el registro"
        placeholder="Escribe…  /r 1d20+5 · /ro oculta · /me"
      />
      <button type="submit" className="ibtn" aria-label="Enviar" disabled={!texto.trim()}><Icono d={UI.flecha} /></button>
    </form>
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
            {p.imagenUrl ? <img src={p.imagenUrl} alt="" /> : iniciales(p.nombre)}
            <span>{primerNombre(p.nombre)}</span>
          </button>
        ))}
      </div>
      <ListaHabilidades p={elegido} compacta />
    </div>
  );
}
