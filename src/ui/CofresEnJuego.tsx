// Los cofres de botín durante la partida, en las dos webs (cofre y Mesa), encima de cualquier pantalla:
//   · el aviso de los cofres a la vista, con su botón «Abrir» (un clic: la party no tiene que ir a ninguna pestaña);
//   · la app del Máster, que abre los que pide la party en cuanto los ve (solo ella sabe qué hay dentro, R1);
//   · la apertura (BIBLIOTECA-Y-BOTIN.md §6): todos la ven a la vez. Expectación con la luz de la mejor rareza, la tapa,
//     los objetos de menos a más raro (el mejor, el último) y el resumen. Clic o Espacio adelantan, «Saltar» va al
//     resumen; velocidad completa, rápida o al momento (y rápida sola tras varios cofres seguidos); sin temblores con
//     movimiento reducido; cada rareza con color, forma, nombre y muescas; y lo que sale, leído en voz (aria-live).
// Fase 3: los cofres cerrados se abren con la llave (si alguien de la party la lleva) o forzándolos con una tirada
// de la hoja (la app del Máster mira la CD); el que sube de tier se ve cambiar al abrirse; suena (sonidoCofre.ts); y en
// el resumen cada uno dice «Me lo quedo» (el Máster, «Dárselo a…»): lo que nadie coge se queda en el alijo.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  estadoCofre, fichasDeLaParty, mejorRareza, nombrePrueba, prepararCofre, resolverPeticion, tierDe, tieneLaLlave, type Cofre, type IntentoCofre,
} from '../domain/cofres';
import { total as totalTirada } from '../domain/dados';
import { CLAVES } from '../domain/monedas';
import { prepararForzar } from '../domain/pedidas';
import { COLOR_RAREZA, primerNombre, RAREZAS } from '../domain/reglas';
import type { Estado } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { Capa } from './Capa';
import { DibujoCofre } from './DibujoCofre';
import { Dinero } from './Dinero';
import { GemaRareza } from './GemaRareza';
import { UI } from './iconos';
import { Icono, ImagenObjeto } from './piezas';
import { guardarSonido, sonarCarta, sonarMonedas, sonarRemate, sonarTapa, sonidoActivo } from './sonidoCofre';
import '../styles/cofres.css';

type Velocidad = 'completa' | 'rapida' | 'instantanea';
const CLAVE_VELOCIDAD = 'cofre:apertura-velocidad';
const CLAVE_RECIENTES = 'cofre:aperturas-recientes';
/** Cuánto tarda cada paso a velocidad completa (ms). */
const PASO = { brillo: 800, tapa: 650, carta: 480, remate: 1100 };
/** Una apertura de hace más de esto no se repite al entrar (ya pasó). */
const VIGENTE_MS = 2 * 60_000;

/** Lo que se sortea al abrirlo ya (sorpresa, o sin nada preparado), con lo que ya tiene la party y si sube de tier. */
const alAbrir = (e: Estado, c: Cofre) =>
  c.sorpresa || !c.preparado?.length ? prepararCofre(c, e.biblioteca ?? [], Math.random, [], { tiene: fichasDeLaParty(e) }) : {};

/** El último intento de forzarlo, si acaba de fallar (para contarlo en la apertura en vez de cerrarla sin más). */
function falloReciente(c: Cofre | undefined): IntentoCofre | undefined {
  const x = c?.intentos?.at(-1);
  return c && !c.pide && !c.abierto && x && !x.exito && Date.now() - x.fecha < 60_000 ? x : undefined;
}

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
  const { estado, rol, hacerCofres, tirarYAnotar } = useCofre();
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
      // Cerrado: con la llave, si alguien la lleva; forzándolo, si llega a la CD. Si no, se queda cerrado
      const r = resolverPeticion(estado, c);
      if (!r.abre) hacerCofres({ tipo: 'rechazar-cofre', cofreId: c.id, motivo: r.motivo });
      else hacerCofres({ tipo: 'abrir-cofre', cofreId: c.id, ...alAbrir(estado, c) });
    }
  }, [esDm, cofres, estado, hacerCofres]);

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
  // Si el Máster lo deshace mientras se ve, la apertura se va (si no se pudo forzar, lo cuenta antes)
  const fallo = falloReciente(cofreEnCurso);
  useEffect(() => { if (enCurso && (!cofreEnCurso || (!cofreEnCurso.pide && !cofreEnCurso.abierto && !fallo))) setEnCurso(null); }, [enCurso, cofreEnCurso, fallo]);

  // ── El aviso: los cofres a la vista sin abrir ──
  const aLaVista = cofres.filter((c) => !c.abierto && c.visible);
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const abrir = (c: Cofre, metodo?: 'llave' | 'forzar', total?: number) => {
    if (esDm) hacerCofres({ tipo: 'abrir-cofre', cofreId: c.id, ...alAbrir(estado, c) });
    else if (pjId) hacerCofres({ tipo: 'pedir-cofre', cofreId: c.id, personajeId: pjId, ...(metodo ? { metodo } : {}), ...(total !== undefined ? { total } : {}) });
  };
  // Forzarlo: la tirada de la hoja va a la mesa y al registro como cualquier otra; con su total se pide abrirlo
  const [forzando, setForzando] = useState<string | null>(null);
  const forzar = (c: Cofre) => {
    if (!pjId || !c.prueba || forzando) return;
    const t = prepararForzar(estado, pjId, c.prueba, c.nombre);
    if (!t) return;
    setForzando(c.id);
    void tirarYAnotar(t).then((r) => { if (r?.tipo === 'tirada') abrir(c, 'forzar', totalTirada(r.tirada)); }).finally(() => setForzando(null));
  };

  return (
    <>
      {aLaVista.length > 0 && !cofreEnCurso && (
        <AvisoCofres cofres={aLaVista} esDm={esDm} puede={esDm || !!pjId} onAbrir={abrir} onForzar={forzar} forzando={forzando}
          llevaLlave={(c) => tieneLaLlave(estado, c, pjId)} />
      )}
      {cofreEnCurso && <AperturaCofre key={cofreEnCurso.id} c={cofreEnCurso} fallo={fallo} onCerrar={cerrar} />}
    </>
  );
}

function AvisoCofres({ cofres, esDm, puede, onAbrir, onForzar, forzando, llevaLlave }: {
  cofres: Cofre[]; esDm: boolean; puede: boolean; onAbrir: (c: Cofre, metodo?: 'llave') => void; onForzar: (c: Cofre) => void;
  forzando: string | null; llevaLlave: (c: Cofre) => boolean;
}) {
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
        const conLlave = !esDm && puede && !!c.llave && llevaLlave(c);
        const ult = c.intentos?.at(-1);
        return (
          <div key={c.id} className="co-avisa">
            <DibujoCofre tier={c.tier} color={c.color} size={72} className={est === 'abriendo' ? 'tiembla' : ''} titulo={`${t.nombre}, tier ${t.romano}`} />
            <div className="co-avisa-txt">
              <b>{c.nombre}</b>
              <span>{t.nombre} · {t.romano}</span>
              {est === 'cerrado' ? (
                <>
                  <span className="co-avisa-llave">Cerrado con llave{esDm || conLlave || c.prueba ? '' : ': pídeselo al Máster'}</span>
                  {conLlave && <button type="button" className="btn pri co-abrir" onClick={() => onAbrir(c, 'llave')}>Abrir con la llave</button>}
                  {!esDm && puede && c.prueba && (
                    <button type="button" className="btn sec co-abrir" disabled={!!forzando} onClick={() => onForzar(c)} title="Tira con tu hoja; el Máster sabe la CD">
                      {forzando === c.id ? 'Tirando…' : `Forzar · ${nombrePrueba(c.prueba)}`}
                    </button>
                  )}
                  {ult && <span className="co-avisa-intento">{ult.actor} lo intentó: <b>{ult.total}</b>{ult.exito ? '' : ', no pudo'}</span>}
                </>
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

function AperturaCofre({ c, fallo, onCerrar }: { c: Cofre; fallo?: IntentoCofre; onCerrar: () => void }) {
  const [inicio] = useState(() => conFatiga(leerVelocidad()));
  const [vel, setVel] = useState<Velocidad>(inicio.v);
  const [tocada, setTocada] = useState(false);
  const factor = vel === 'completa' ? 1 : vel === 'rapida' ? 0.45 : 0;
  const salio = c.abierto?.salio;
  const objetos = salio?.objetos ?? [];
  const hayMonedas = !!salio && CLAVES.some((k) => salio.monedas[k] > 0);
  const mejor = salio ? mejorRareza(salio) : null;
  const luz = mejor ? COLOR_RAREZA[mejor] : undefined;
  // Sube de tier: se ve el de antes hasta que se abre la tapa
  const subio = c.abierto?.tier;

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
  const quien = c.abierto?.actor ?? c.pide?.actor ?? fallo?.actor;
  const yaSubio = !!subio && fase !== 'espera' && fase !== 'brillo';
  const t = tierDe(yaSubio ? subio : c.tier);

  // El sonido: la tapa, cada carta (la última, con remate) y las monedas; una vez por paso
  const [sonido, setSonido] = useState(sonidoActivo);
  const sonado = useRef('');
  useEffect(() => {
    const k = `${fase}:${vistos}`;
    if (sonado.current === k) return;
    sonado.current = k;
    if (fase === 'tapa') sonarTapa();
    else if (fase === 'cartas') {
      const o = objetos[vistos];
      if (!o) sonarMonedas();
      else if (vistos === objetos.length - 1) sonarRemate(o.rareza);
      else sonarCarta(o.rareza);
    }
  });
  const cambiarSonido = () => { guardarSonido(!sonido); setSonido(!sonido); };

  return (
    <Capa>
      <div className="velo ap-velo" />
      <section role="dialog" aria-modal="true" aria-labelledby="ap-t" className={`apertura fase-${fase} vel-${vel}`}
        onClick={(e) => { if ((e.target as HTMLElement).closest('button,select,a')) return; if (fase !== 'resumen' && fase !== 'espera') avanzar(); }}>
        <header className="ap-cab">
          <h2 id="ap-t">{c.nombre}</h2>
          {yaSubio && <strong className="ap-sube">¡Era un {t.nombre.toLocaleLowerCase('es')}!</strong>}
          <span>{t.nombre} · {t.romano}{quien ? ` · ${fallo || (fase === 'espera' && c.pide?.metodo === 'forzar') ? `${quien} intenta forzarlo` : fase === 'espera' ? `${quien} lo abre` : `lo abrió ${quien}`}` : ''}</span>
        </header>

        <div className={`ap-escena ${enCartas ? 'arriba' : ''} ${yaSubio && fase === 'tapa' ? 'sube' : ''}`}>
          <div className="ap-haz" style={{ background: `radial-gradient(ellipse at 50% 70%, ${luz ?? '#ffd98a'}66, transparent 65%)` }} aria-hidden="true" />
          <DibujoCofre tier={yaSubio ? subio : c.tier} color={c.color} luz={luz} abierto={fase === 'tapa' || enCartas} size={enCartas ? 150 : 300}
            className={(fase === 'espera' && !fallo) || fase === 'brillo' ? 'tiembla' : ''} titulo={`${t.nombre}, tier ${t.romano}`} />
        </div>

        {fase === 'espera' && (fallo
          ? <p className="ap-espera ap-fallo" role="status">{fallo.actor} saca un <b>{fallo.total}</b>: la cerradura resiste.</p>
          : <p className="ap-espera">{esperaLarga ? 'Esperando a que el Máster lo abra…' : c.pide?.metodo === 'forzar' ? <>Saca un <b>{c.pide.total}</b>… ¿cederá la cerradura?</> : 'Se está abriendo…'}</p>)}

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
                  {fase === 'resumen' && <Reparto objetoId={o.objetoId} />}
                </li>
              );
            })}
            {hayMonedas && monedasVisibles && (
              <li className="ap-carta ap-monedas">
                <span className="ap-arte ap-monedas">{CLAVES.filter((k) => salio!.monedas[k] > 0).map((k) => <Dinero key={k} k={k} cantidad={salio!.monedas[k]} tam={26} />)}</span>
                <b className="ap-nombre">Monedas</b>
                <span className="ap-sub">a la bolsa común</span>
              </li>
            )}
            {fase === 'resumen' && !objetos.length && !hayMonedas && <li className="ap-vacio">Estaba vacío.</li>}
          </ul>
        )}
        {/* Lo que sale, leído en voz alta */}
        <p className="sr-only" aria-live="polite">{fase === 'cartas' && ultimo ? `${ultimo.cantidad > 1 ? `${ultimo.cantidad} ` : ''}${ultimo.nombre}, ${ultimo.rareza}` : fase === 'resumen' && salio ? (objetos.length ? 'Lo que nadie coja se queda en el alijo' : 'Todo va a la bolsa común de la party') : ''}</p>

        <footer className="ap-pie">
          <div className="ap-velocidad" role="radiogroup" aria-label="Velocidad de la apertura">
            {(['completa', 'rapida', 'instantanea'] as Velocidad[]).map((v) => (
              <button key={v} type="button" role="radio" aria-checked={vel === v} className={vel === v ? 'on' : ''} onClick={() => cambiarVelocidad(v)}>
                {v === 'completa' ? 'Completa' : v === 'rapida' ? 'Rápida' : 'Al momento'}
              </button>
            ))}
            {inicio.cansado && !tocada && <small>Rápida: varios cofres seguidos</small>}
            <button type="button" className={`ap-sonido ${sonido ? 'on' : ''}`} aria-pressed={sonido} onClick={cambiarSonido} title={sonido ? 'Quitar el sonido' : 'Poner el sonido'}>
              {sonido ? 'Con sonido' : 'Sin sonido'}
            </button>
          </div>
          {fase === 'resumen' ? (
            <>
              {(objetos.length > 0 || hayMonedas) && <span className="ap-alijo">{objetos.length ? 'Lo que nadie coja se queda en el alijo' : 'Todo va a la bolsa común de la party'}</span>}
              <button type="button" className="btn pri" onClick={onCerrar} autoFocus>Cerrar</button>
            </>
          ) : fase === 'espera' ? (
            <button type="button" className={`btn ${fallo ? 'pri' : 'sec'}`} onClick={onCerrar} autoFocus={!!fallo}>{esperaLarga && !fallo ? 'Seguir sin verlo' : 'Cerrar'}</button>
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

/** En el resumen: «Me lo quedo» (el jugador), «Dárselo a…» (el Máster) o para quién es ya. Mientras, está en el alijo. */
function Reparto({ objetoId }: { objetoId: string }) {
  const { estado, rol, mover } = useCofre();
  // Al dárselo a quien ya tenía uno igual, se junta con el suyo y este deja de existir: se recuerda a quién fue
  const [dadoA, setDadoA] = useState<string | null>(null);
  const ob = estado.objetos.find((x) => x.id === objetoId);
  if (!ob) return <span className="ap-para">{dadoA ? `Para ${dadoA}` : 'Ya no está en el alijo'}</span>;
  if (ob.propietario.tipo === 'personaje') {
    const id = ob.propietario.id;
    const p = estado.personajes.find((x) => x.id === id);
    return <span className="ap-para">Para {p ? primerNombre(p.nombre) : 'otro'}</span>;
  }
  if (ob.propietario.tipo !== 'alijo') return null;
  const dar = (id: string) => {
    const p = estado.personajes.find((x) => x.id === id);
    if (mover(objetoId, { propietario: { tipo: 'personaje', id } }).ok && p) setDadoA(primerNombre(p.nombre));
  };
  if (rol?.tipo === 'jugador') return <button type="button" className="btn sec ap-quedo" onClick={() => dar(rol.personajeId)}>Me lo quedo</button>;
  if (rol?.tipo !== 'dm') return null;
  return (
    <select className="ap-dar" value="" aria-label={`Dar ${ob.nombre} a…`} onChange={(e) => { if (e.target.value) dar(e.target.value); }}>
      <option value="">Dárselo a…</option>
      {estado.personajes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
    </select>
  );
}
