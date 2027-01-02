// El registro de partida, por fuera: el contexto (abierto o no, qué pestaña) y la pestaña del borde derecho con sus
// avisos (mensajes nuevos, tiradas que te pide el DM), que están siempre. Lo de dentro (las tarjetas, la barra, los
// rasgos) se carga al abrirlo por primera vez (Chat.tsx; A5.2, peso de la web).

import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { lineasChat } from '../domain/registro';
import { identidadDe } from '../domain/roles';
import { pendientesDe, textoQue } from '../domain/pedidas';
import { useCofre, useTiradas } from '../store/cofre';
import { useAvisar } from './avisos';
import { CtxChat, useChat, type ApiChat, type PestanaChat, type SeleccionMapa } from './chatCtx';
import { UI } from './iconos';
import { DADOS } from './iconosJuego';
import { BotonMenu, type OpcionMenu } from './Menu';
import { Esquinas, Icono } from './piezas';
import { preguntar } from './preguntar';
import { ventanaDiferida } from './pantallaDiferida';

const CuerpoChat = lazy(() => import('./Chat').then((m) => ({ default: m.CuerpoChat })));
const DialogoPedirTirada = ventanaDiferida('la petición de tiradas', () => import('./Pedidas').then((m) => m.DialogoPedirTirada));

const CLAVE_VISTO = 'cofre:chat-visto';
const leer = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* solo esta sesión */ } };

export function ChatProvider({ children }: { children: ReactNode }) {
  // Al cargar la página empieza cerrado: abierto tapaba los botones de arriba de cada pantalla (decidido por la dueña,
  // 2026-12-26). Ya no se recuerda entre recargas.
  const [abierto, setAbierto] = useState(false);
  const [para, elegirDestino] = useState('');
  const [mapa, verMapa] = useState<SeleccionMapa | null>(null);
  const [pestana, setPestana] = useState<PestanaChat>('registro');
  const [personaje, setPersonaje] = useState<string | null>(null);
  const [foco, setFoco] = useState(0);
  const api = useMemo<ApiChat>(() => ({
    abierto, pestana, personaje, mapa, verMapa, para, elegirDestino,
    abrir: (p, pj) => { setAbierto(true); if (p) setPestana(p); if (pj) setPersonaje(pj); },
    // En la Mesa de un móvil o de una tableta en vertical el registro tapa el mapa: se abre solo cuando alguien lo pide (la clase la pone EsqueletoMesa.tsx)
    ensenar: () => { if (!abierto && !document.querySelector('.mesa-tv:is(.sin-lado, .apaisada)')) { setAbierto(true); setPestana('registro'); } },
    cerrar: () => setAbierto(false),
    alternar: () => setAbierto((x) => !x),
    foco, escribir: () => { setAbierto(true); setPestana((x) => (x === 'habilidades' ? 'registro' : x)); setFoco((n) => n + 1); },
  }), [abierto, foco, pestana, personaje, mapa, para]);
  return <CtxChat.Provider value={api}>{children}</CtxChat.Provider>;
}

export function PanelChat() {
  const { estado, actor, rol, vaciarRegistro, sync } = useCofre();
  const { registroLocal } = useTiradas();
  const chat = useChat();
  const pestanaBorde = useRef<HTMLButtonElement>(null);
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
    // Mi ataque de oportunidad ya sale encima de la barra, con su botón: el aviso solo estorbaría
    if (fueraDeVista && m.quien !== yo && !(m.oportunidad && m.oportunidad.atacante === yo)) avisar(`${m.autor}${m.para ? ' (privado)' : ''}: ${m.texto.slice(0, 120)}`);
  }, [ultimoMensaje, fueraDeVista, yo, avisar]);

  const [pedir, setPedir] = useState(false);
  // Cuando el DM te pide una tirada, se avisa aunque el registro esté cerrado
  const miPj = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const pedidaNueva = miPj ? pendientesDe(estado, miPj)[0] : undefined;
  const pedidaVista = useRef<string | undefined>(pedidaNueva?.id);
  useEffect(() => {
    if (!pedidaNueva || pedidaNueva.id === pedidaVista.current) return;
    pedidaVista.current = pedidaNueva.id;
    avisar(`El DM te pide: ${textoQue(pedidaNueva.que)}. Tírala desde el registro o desde tu hoja.`);
  }, [pedidaNueva, avisar]);

  const menu: OpcionMenu[] = [
    { texto: 'Pedir una tirada a la party', icono: DADOS.d20, onClick: () => setPedir(true) },
    { texto: 'Vaciar el registro para todos', icono: UI.papelera, peligro: true, onClick: async () => { if (await preguntar({ titulo: '¿Vaciar el registro?', texto: 'Los mensajes y las tiradas se borran para toda la party.', confirmar: 'Vaciar el registro', peligro: true })) vaciarRegistro(); } },
  ];

  return (
    <>
      <button
        ref={pestanaBorde} type="button" className={`chat-pestana ${chat.abierto ? 'on' : ''}`} onClick={chat.alternar}
        aria-expanded={chat.abierto} aria-label={chat.abierto ? 'Ocultar el registro de partida' : 'Abrir el registro de partida'} title="Registro de partida"
      >
        <Icono d={chat.abierto ? UI.flecha : DADOS.d20} size={16} />
        <span>Registro</span>
        {nuevas > 0 && <b className="chat-nuevas">{nuevas > 99 ? '99+' : nuevas}</b>}
      </button>
      {chat.abierto && (
        <aside
          className="panel chat" aria-label="Registro de partida"
          // Escape lo cierra si el foco está dentro (también escribiendo), salvo con un menú suyo abierto, que se cierra antes
          onKeyDown={(e) => {
            if (e.key !== 'Escape' || e.currentTarget.querySelector('[role="menu"]')) return;
            chat.cerrar();
            pestanaBorde.current?.focus();
          }}
        >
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
          <Suspense fallback={<p className="chat-cargando">Abriendo el registro…</p>}>
            <CuerpoChat lineas={lineas} todas={todas} yo={yo} soloChat={soloChat} habilidades={chat.pestana === 'habilidades'} />
          </Suspense>
        </aside>
      )}
      {pedir && <Suspense fallback={null}><DialogoPedirTirada onCerrar={() => setPedir(false)} /></Suspense>}
    </>
  );
}

