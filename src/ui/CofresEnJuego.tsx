// Los cofres de botín durante la partida, en las dos webs (cofre y Mesa), encima de cualquier pantalla:
//   · el aviso de los cofres a la vista, con su botón «Abrir» (un clic: la party no tiene que ir a ninguna pestaña);
//   · la app del Máster, que abre los que pide la party en cuanto los ve (solo ella sabe qué hay dentro, R1);
//   · la apertura (BIBLIOTECA-Y-BOTIN.md §6): todos la ven a la vez. Expectación con la luz de la mejor rareza, la tapa,
//     los objetos de menos a más raro (el mejor, el último) y el resumen. Clic o Espacio adelantan, «Saltar» va al
//     resumen; velocidad completa, rápida o al momento (y rápida sola tras varios cofres seguidos); sin temblores con
//     movimiento reducido; cada rareza con color, forma, nombre y muescas; y lo que sale, leído en voz (aria-live).
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { estadoCofre, mejorRareza, sortearCofre, tierDe, type Cofre } from '../domain/cofres';
import { CLAVES } from '../domain/monedas';
import { COLOR_RAREZA, RAREZAS } from '../domain/reglas';
import { useCofre } from '../store/cofre';
import { Capa } from './Capa';
import { DibujoCofre } from './DibujoCofre';
import { Dinero } from './Dinero';
import { GemaRareza } from './GemaRareza';
import { UI } from './iconos';
import { Icono, ImagenObjeto } from './piezas';
import '../styles/cofres.css';

type Velocidad = 'completa' | 'rapida' | 'instantanea';
const CLAVE_VELOCIDAD = 'cofre:apertura-velocidad';
const CLAVE_RECIENTES = 'cofre:aperturas-recientes';
/** Cuánto tarda cada paso a velocidad completa (ms). */
const PASO = { brillo: 800, tapa: 650, carta: 480, remate: 1100 };
/** Una apertura de hace más de esto no se repite al entrar (ya pasó). */
const VIGENTE_MS = 2 * 60_000;

const leerVelocidad = (): Velocidad => (localStorage.getItem(CLAVE_VELOCIDAD) as Velocidad | null) ?? 'completa';

/** Fatiga (R8): a partir del tercer cofre en cinco minutos, la apertura completa pasa sola a rápida. */
function conFatiga(v: Velocidad): { v: Velocidad; cansado: boolean } {
  const ahora = Date.now();
  let l: number[] = [];
  try { l = (JSON.parse(sessionStorage.getItem(CLAVE_RECIENTES) ?? '[]') as number[]).filter((t) => ahora - t < 5 * 60_000); } catch { /* nada */ }
  sessionStorage.setItem(CLAVE_RECIENTES, JSON.stringify([...l, ahora]));
  return v === 'completa' && l.length >= 2 ? { v: 'rapida', cansado: true } : { v, cansado: false };
}

export function CofresEnJuego() {
  const { estado, rol, hacerCofres } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const cofres = estado.cofres ?? [];

  // ── La app del Máster abre lo que pide la party (una vez por petición) ──
  const resueltas = useRef(new Set<string>());
  useEffect(() => {
    if (!esDm) return;
    for (const c of cofres) {
      if (!c.pide || c.abierto) continue;
      const k = `${c.id}:${c.pide.fecha}`;
      if (resueltas.current.has(k)) continue;
      resueltas.current.add(k);
      hacerCofres({ tipo: 'abrir-cofre', cofreId: c.id, ...(c.sorpresa || !c.preparado?.length ? { preparado: sortearCofre(c, estado.biblioteca ?? []) } : {}) });
    }
  }, [esDm, cofres, estado.biblioteca, hacerCofres]);

  // ── Qué apertura se enseña: la que se está pidiendo o la que acaba de abrirse ──
  const vistas = useRef<Set<string> | null>(null);
  if (!vistas.current) vistas.current = new Set(cofres.filter((c) => c.abierto && Date.now() - c.abierto.fecha > VIGENTE_MS).map((c) => `${c.id}:${c.abierto!.fecha}`));
  const [enCurso, setEnCurso] = useState<string | null>(null);
  useEffect(() => {
    if (enCurso) return;
    const pedido = cofres.find((c) => c.pide && !c.abierto);
    const recien = cofres.find((c) => c.abierto && !vistas.current!.has(`${c.id}:${c.abierto.fecha}`) && Date.now() - c.abierto.fecha < VIGENTE_MS);
    const c = pedido ?? recien;
    if (c) setEnCurso(c.id);
  }, [cofres, enCurso]);
  const cofreEnCurso = cofres.find((c) => c.id === enCurso);
  const cerrar = () => {
    if (cofreEnCurso?.abierto) vistas.current!.add(`${cofreEnCurso.id}:${cofreEnCurso.abierto.fecha}`);
    setEnCurso(null);
  };
  // Si el Máster lo deshace mientras se ve, la apertura se va
  useEffect(() => { if (enCurso && (!cofreEnCurso || (!cofreEnCurso.pide && !cofreEnCurso.abierto))) setEnCurso(null); }, [enCurso, cofreEnCurso]);

  // ── El aviso: los cofres a la vista sin abrir ──
  const aLaVista = cofres.filter((c) => !c.abierto && c.visible);
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const abrir = (c: Cofre) => {
    if (esDm) hacerCofres({ tipo: 'abrir-cofre', cofreId: c.id, ...(c.sorpresa || !c.preparado?.length ? { preparado: sortearCofre(c, estado.biblioteca ?? []) } : {}) });
    else if (pjId) hacerCofres({ tipo: 'pedir-cofre', cofreId: c.id, personajeId: pjId });
  };

  return (
    <>
      {aLaVista.length > 0 && !cofreEnCurso && <AvisoCofres cofres={aLaVista} esDm={esDm} puede={esDm || !!pjId} onAbrir={abrir} />}
      {cofreEnCurso && <AperturaCofre key={cofreEnCurso.id} c={cofreEnCurso} onCerrar={cerrar} />}
    </>
  );
}

function AvisoCofres({ cofres, esDm, puede, onAbrir }: { cofres: Cofre[]; esDm: boolean; puede: boolean; onAbrir: (c: Cofre) => void }) {
  const [plegado, setPlegado] = useState(false);
  if (plegado) {
    return (
      <button type="button" className="co-aviso-chip" onClick={() => setPlegado(false)} aria-label={`${cofres.length} cofres a la vista: desplegar`}>
        <DibujoCofre tier={cofres[0].tier} color={cofres[0].color} size={34} />
        {cofres.length > 1 && <b>{cofres.length}</b>}
      </button>
    );
  }
  return (
    <aside className="co-avisos" aria-label="Cofres a la vista">
      <button type="button" className="ibtn co-avisos-plegar" aria-label="Plegar" title="Plegar" onClick={() => setPlegado(true)}><Icono d={UI.menos} size={14} /></button>
      {cofres.slice(0, 3).map((c) => {
        const est = estadoCofre(c);
        const t = tierDe(c.tier);
        return (
          <div key={c.id} className="co-avisa">
            <DibujoCofre tier={c.tier} color={c.color} size={72} className={est === 'abriendo' ? 'tiembla' : ''} titulo={`${t.nombre}, tier ${t.romano}`} />
            <div className="co-avisa-txt">
              <b>{c.nombre}</b>
              <span>{t.nombre} · {t.romano}</span>
              {est === 'cerrado' ? (
                <span className="co-avisa-llave">Cerrado con llave{esDm ? '' : ': pídeselo al Máster'}</span>
              ) : est === 'abriendo' ? (
                <span className="co-avisa-llave">{c.pide?.actor} lo está abriendo…</span>
              ) : puede ? (
                <button type="button" className="btn pri co-abrir" onClick={() => onAbrir(c)}>{esDm ? 'Abrir para todos' : 'Abrir'}</button>
              ) : null}
              {est === 'cerrado' && esDm && <button type="button" className="btn sec co-abrir" onClick={() => onAbrir(c)}>Abrir para todos</button>}
            </div>
          </div>
        );
      })}
      {cofres.length > 3 && <span className="co-avisos-mas">y {cofres.length - 3} más</span>}
    </aside>
  );
}

type Fase = 'espera' | 'brillo' | 'tapa' | 'cartas' | 'resumen';

function AperturaCofre({ c, onCerrar }: { c: Cofre; onCerrar: () => void }) {
  const [inicio] = useState(() => conFatiga(leerVelocidad()));
  const [vel, setVel] = useState<Velocidad>(inicio.v);
  const [tocada, setTocada] = useState(false);
  const factor = vel === 'completa' ? 1 : vel === 'rapida' ? 0.45 : 0;
  const salio = c.abierto?.salio;
  const objetos = salio?.objetos ?? [];
  const hayMonedas = !!salio && CLAVES.some((k) => salio.monedas[k] > 0);
  const mejor = salio ? mejorRareza(salio) : null;
  const luz = mejor ? COLOR_RAREZA[mejor] : undefined;
  const t = tierDe(c.tier);

  const [fase, setFase] = useState<Fase>(salio ? (factor === 0 ? 'resumen' : 'brillo') : 'espera');
  const [vistos, setVistos] = useState(0);
  const [esperaLarga, setEsperaLarga] = useState(false);

  // Llega lo que salió (lo abre la app del Máster): empieza la apertura
  useEffect(() => { if (salio && fase === 'espera') setFase(factor === 0 ? 'resumen' : 'brillo'); }, [salio, fase, factor]);
  useEffect(() => {
    if (fase !== 'espera') return;
    const id = setTimeout(() => setEsperaLarga(true), 4000);
    return () => clearTimeout(id);
  }, [fase]);

  // El reloj de la secuencia
  const total = objetos.length + (hayMonedas ? 1 : 0);
  useEffect(() => {
    if (fase === 'espera' || fase === 'resumen') return;
    if (factor === 0) { setFase('resumen'); return; }
    const ms = fase === 'brillo' ? PASO.brillo : fase === 'tapa' ? PASO.tapa : vistos === total - 1 ? PASO.remate : PASO.carta;
    const id = setTimeout(() => avanzar(), ms * factor);
    return () => clearTimeout(id);
  });

  function avanzar() {
    if (fase === 'brillo') setFase('tapa');
    else if (fase === 'tapa') setFase(total ? 'cartas' : 'resumen');
    else if (fase === 'cartas') { if (vistos + 1 >= total) { setVistos(total); setFase('resumen'); } else setVistos(vistos + 1); }
  }
  const saltar = () => { setVistos(total); setFase('resumen'); };

  // Clic o Espacio adelantan; Escape cierra el resumen (o salta hasta él)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') { if (fase !== 'resumen' && fase !== 'espera') { e.preventDefault(); avanzar(); } }
      else if (e.key === 'Escape') { e.preventDefault(); if (fase === 'resumen' || fase === 'espera') onCerrar(); else saltar(); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const cambiarVelocidad = (v: Velocidad) => { localStorage.setItem(CLAVE_VELOCIDAD, v); setVel(v); setTocada(true); if (v === 'instantanea') saltar(); };
  const enCartas = fase === 'cartas' || fase === 'resumen';
  const mostradas = fase === 'resumen' ? objetos.length : Math.min(vistos + (fase === 'cartas' ? 1 : 0), objetos.length);
  const monedasVisibles = fase === 'resumen' || (fase === 'cartas' && vistos + 1 > objetos.length);
  const ultimo = objetos[mostradas - 1];
  const quien = c.abierto?.actor ?? c.pide?.actor;

  return (
    <Capa>
      <div className="velo ap-velo" />
      <section role="dialog" aria-modal="true" aria-labelledby="ap-t" className={`apertura fase-${fase} vel-${vel}`}
        onClick={(e) => { if ((e.target as HTMLElement).closest('button,select,a')) return; if (fase !== 'resumen' && fase !== 'espera') avanzar(); }}>
        <header className="ap-cab">
          <h2 id="ap-t">{c.nombre}</h2>
          <span>{t.nombre} · {t.romano}{quien ? ` · ${fase === 'espera' ? `${quien} lo abre` : `lo abrió ${quien}`}` : ''}</span>
        </header>

        <div className={`ap-escena ${enCartas ? 'arriba' : ''}`}>
          <div className="ap-haz" style={{ background: `radial-gradient(ellipse at 50% 70%, ${luz ?? '#ffd98a'}66, transparent 65%)` }} aria-hidden="true" />
          <DibujoCofre tier={c.tier} color={c.color} luz={luz} abierto={fase === 'tapa' || enCartas} size={enCartas ? 150 : 300}
            className={fase === 'espera' || fase === 'brillo' ? 'tiembla' : ''} titulo={`${t.nombre}, tier ${t.romano}`} />
        </div>

        {fase === 'espera' && <p className="ap-espera">{esperaLarga ? 'Esperando a que el Máster lo abra…' : 'Se está abriendo…'}</p>}

        {enCartas && (
          <ul className="ap-cartas" aria-label="Lo que había dentro">
            {objetos.slice(0, mostradas).map((o, i) => {
              const n = RAREZAS.indexOf(o.rareza) + 1;
              const remate = fase === 'cartas' && i === objetos.length - 1 && i === mostradas - 1;
              return (
                <li key={o.objetoId} className={`ap-carta r${n} ${remate ? 'remate' : ''}`} style={{ '--rc': COLOR_RAREZA[o.rareza] } as CSSProperties}>
                  <span className="ap-muescas" aria-hidden="true">{Array.from({ length: n }, (_, k) => <i key={k} />)}</span>
                  <span className="ap-arte"><ImagenObjeto o={o} /></span>
                  <b className="ap-nombre">{o.nombre}</b>
                  <GemaRareza rareza={o.rareza} size={18} texto />
                  {o.cantidad > 1 && <span className="ap-cantidad">× {o.cantidad}</span>}
                </li>
              );
            })}
            {hayMonedas && monedasVisibles && (
              <li className="ap-carta ap-monedas">
                <span className="ap-arte ap-monedas">{CLAVES.filter((k) => salio!.monedas[k] > 0).map((k) => <Dinero key={k} k={k} cantidad={salio!.monedas[k]} tam={26} />)}</span>
                <b className="ap-nombre">Monedas</b>
                <span className="ap-sub">al tesoro común</span>
              </li>
            )}
            {fase === 'resumen' && !objetos.length && !hayMonedas && <li className="ap-vacio">Estaba vacío.</li>}
          </ul>
        )}
        {/* Lo que sale, leído en voz alta */}
        <p className="sr-only" aria-live="polite">{fase === 'cartas' && ultimo ? `${ultimo.cantidad > 1 ? `${ultimo.cantidad} ` : ''}${ultimo.nombre}, ${ultimo.rareza}` : fase === 'resumen' && salio ? `Todo va al alijo de la party` : ''}</p>

        <footer className="ap-pie">
          <div className="ap-velocidad" role="radiogroup" aria-label="Velocidad de la apertura">
            {(['completa', 'rapida', 'instantanea'] as Velocidad[]).map((v) => (
              <button key={v} type="button" role="radio" aria-checked={vel === v} className={vel === v ? 'on' : ''} onClick={() => cambiarVelocidad(v)}>
                {v === 'completa' ? 'Completa' : v === 'rapida' ? 'Rápida' : 'Al momento'}
              </button>
            ))}
            {inicio.cansado && !tocada && <small>Rápida: varios cofres seguidos</small>}
          </div>
          {fase === 'resumen' ? (
            <>
              {(objetos.length > 0 || hayMonedas) && <span className="ap-alijo">Todo va al alijo de la party</span>}
              <button type="button" className="btn pri" onClick={onCerrar} autoFocus>Cerrar</button>
            </>
          ) : fase === 'espera' ? (
            <button type="button" className="btn sec" onClick={onCerrar}>{esperaLarga ? 'Seguir sin verlo' : 'Cerrar'}</button>
          ) : (
            <>
              <span className="ap-ayuda">Clic o Espacio para seguir</span>
              <button type="button" className="btn sec" onClick={saltar}>Saltar</button>
            </>
          )}
        </footer>
      </section>
    </Capa>
  );
}
