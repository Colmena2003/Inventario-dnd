// La animación del final de un trato de tienda (2026-12-25): al cerrarse un trueque, una compra del escaparate o un
// servicio (o al rechazarse, cancelarse o no poder cerrarse), sale lo entregado a un lado y lo recibido al otro, con su
// sello. Es SOLO de mirar: se monta después de que la acción ya se haya aplicado (o haya fallado) y no mueve nada, así
// que saltarla (clic, Escape) o que falle no duplica ni pierde nada. Los datos salen de domain/resumenTrato.ts.
//
// `VigiaResumenes` (montado con el aviso del trueque, en las dos webs) mira cómo cambian los tratos: al jugador le
// enseña los suyos, esté donde esté; al Máster, los de la tienda que tenga abierta. Nunca al cargar ni los viejos.
// Los fallos al aceptar o comprar los manda la propia ventana con `mostrarResumen`.
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { resumenesConfirmados, tratosTerminados, type PiezaResumen, type ResumenTrato } from '../../domain/resumenTrato';
import { vendedorDe } from '../../domain/tiendas';
import type { Estado } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { UI } from '../iconos';
import { Esquinas, Icono, Ranura } from '../piezas';
import { Precio } from './Escaparate';
import { EtiquetaRareza, rarezaVisible } from './RarezaTienda';

// ── La cola de resúmenes por enseñar ──
let cola: { n: number; r: ResumenTrato }[] = [];
let siguiente = 0;
const oyentes = new Set<() => void>();
const avisarCola = () => oyentes.forEach((f) => f());
/** Los tratos ya enseñados (para no repetirlos si la ventana se monta otra vez o llegan dos veces). */
const vistos = new Set<string>();

/** Enseña el resumen de un trato (lo que ya ha pasado). Los cierres se enseñan una vez; los fallos, cada vez. */
export function mostrarResumen(r: ResumenTrato) {
  if (r.fin !== 'fallido') { if (vistos.has(r.tratoId)) return; vistos.add(r.tratoId); }
  cola = [...cola, { n: siguiente++, r }];
  avisarCola();
}
const quitarPrimero = () => { cola = cola.slice(1); avisarCola(); };
const useCola = () => useSyncExternalStore((f) => { oyentes.add(f); return () => { oyentes.delete(f); }; }, () => cola);

// ── Las tiendas que el Máster tiene abiertas en pantalla (sus resúmenes, sí; los de otras tiendas, no) ──
const enPantalla = new Map<string, number>();
export function useTiendaEnPantalla(ids: (string | undefined)[]) {
  const clave = ids.filter(Boolean).join('|');
  useEffect(() => {
    const l = clave.split('|').filter(Boolean);
    l.forEach((id) => enPantalla.set(id, (enPantalla.get(id) ?? 0) + 1));
    return () => l.forEach((id) => { const n = (enPantalla.get(id) ?? 1) - 1; if (n > 0) enPantalla.set(id, n); else enPantalla.delete(id); });
  }, [clave]);
}

/** Mira los tratos y pone en la cola los que acaban de terminar; pinta el primero de la cola. */
export function VigiaResumenes() {
  const { estado, rol, sync } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const antes = useRef<Estado>(estado);
  // Lo que acaba de terminar mientras este navegador aún tiene cambios sin guardar espera a que el servidor conteste:
  // si lo rechaza (otra jugadora se llevó lo último a la vez), se deshace y no se enseña como hecho.
  const espera = useRef<ResumenTrato[]>([]);
  // Lo que nace ya cerrado (las compras) cuenta si es de después de montarse (con un margen por los relojes)
  const desde = useRef(Date.now() - 5000);
  useEffect(() => {
    const previo = antes.current;
    antes.current = estado;
    if (!rol) return;
    const vale = esDm ? (x: { tiendaId: string }) => enPantalla.has(x.tiendaId) : (x: { personajeId: string }) => x.personajeId === pjId;
    espera.current.push(...tratosTerminados(previo, estado, desde.current, vale));
    if (sync.porEnviar > 0 && sync.conexion !== 'local') return;
    const listos = resumenesConfirmados(espera.current, estado);
    espera.current = [];
    for (const r of listos) mostrarResumen(r);
  }, [estado, rol, esDm, pjId, sync.porEnviar, sync.conexion]);
  const primero = useCola()[0];
  return primero ? <AnimacionResumen key={primero.n} r={primero.r} onFin={quitarPrimero} /> : null;
}

const TIEMPO_ANIMACION = 1700;
const TIEMPO_SOLO = 9000;
const SELLO: Record<ResumenTrato['fin'], string> = { cerrado: 'Trato cerrado', rechazado: 'Sin trato', cancelado: 'Sin trato', fallido: 'No se ha cerrado' };

/** La animación: las dos ofertas entran desde los lados, se cruzan y cae el sello. Clic o Escape: primero salta al
 *  final; luego, cierra. Sin movimiento (prefers-reduced-motion), sale ya terminada. */
export function AnimacionResumen({ r, onFin }: { r: ResumenTrato; onFin: () => void }) {
  const { estado, rol } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const quieto = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [acabada, setAcabada] = useState(quieto);
  const saltar = () => { if (acabada) onFin(); else setAcabada(true); };
  useEscape(saltar);
  useEffect(() => {
    const t = window.setTimeout(() => setAcabada(true), quieto ? 0 : TIEMPO_ANIMACION);
    return () => window.clearTimeout(t);
  }, [quieto]);
  // Cuando ya se ve entera, se va sola al rato
  useEffect(() => {
    if (!acabada) return;
    const t = window.setTimeout(onFin, TIEMPO_SOLO);
    return () => window.clearTimeout(t);
  }, [acabada, onFin]);

  const t = (estado.tiendas ?? []).find((y) => y.id === r.tiendaId);
  const madre = t?.de ? (estado.tiendas ?? []).find((y) => y.id === t.de) ?? t : t;
  // El vendedor, con su nombre entero: «Madre Gothel» se quedaba en «Madre» (auditoría 2026-12-31)
  const vendedor = (madre && vendedorDe(estado, madre)?.nombre) || madre?.nombre || 'La tienda';
  const pj = estado.personajes.find((p) => p.id === r.personajeId)?.nombre.split(' ')[0] ?? 'Alguien';
  const yo = !esDm && rol?.tipo === 'jugador' && rol.personajeId === r.personajeId;
  const hecho = r.fin === 'cerrado';
  const lado = (quien: 'pj' | 'tienda') => quien === 'pj'
    ? (yo ? (hecho ? 'Entregas' : 'Ofrecías') : `${pj} ${hecho ? 'entrega' : 'ofrecía'}`)
    : (yo ? (hecho ? 'Recibes' : 'Te ofrecían') : `${vendedor} ${hecho ? 'entrega' : 'ofrecía'}`);
  const nombre = (id: string) => estado.personajes.find((p) => p.id === id)?.nombre.split(' ')[0];

  const pieza = (p: PiezaResumen, i: number) => (
    <li key={i} className="ti-res-pieza" style={{ '--i': i } as CSSProperties}>
      {p.objeto ? <Ranura objeto={p.objeto} aria-hidden="true" /> : <span className="slot ti-res-hueco" aria-hidden="true"><Icono d={UI.cofre} size={22} /></span>}
      <span className="ti-res-txt">
        <b>{p.cantidad > 1 ? `${p.cantidad} × ` : ''}{p.nombre}</b>
        <span>{p.objeto && <EtiquetaRareza rareza={rarezaVisible(p.objeto, esDm)} />}{p.de && <small>de {nombre(p.de) ?? 'un compañero'}</small>}</span>
      </span>
    </li>
  );
  const columna = (quien: 'pj' | 'tienda') => {
    const piezas = quien === 'pj' ? r.entrega : r.recibe;
    const pc = quien === 'pj' ? r.pcEntrega : r.pcRecibe;
    const servicio = quien === 'tienda' && r.servicio;
    const nada = !piezas.length && !pc && !servicio;
    return (
      <section className={`ti-res-col ${quien === 'pj' ? 'izq' : 'der'}`} aria-label={lado(quien)}>
        <h3>{lado(quien)}</h3>
        <ul>
          {piezas.map(pieza)}
          {servicio && (
            <li className="ti-res-pieza" style={{ '--i': piezas.length } as CSSProperties}>
              <span className="slot ti-res-hueco" aria-hidden="true"><Icono d={UI.mano} size={22} /></span>
              <span className="ti-res-txt"><b>{servicio}</b><span><small>Servicio</small></span></span>
            </li>
          )}
          {pc > 0 && (
            <li className="ti-res-pieza ti-res-monedas" style={{ '--i': piezas.length + (servicio ? 1 : 0) } as CSSProperties}>
              <Precio pc={pc} tam={18} />
            </li>
          )}
          {nada && <li className="ti-res-nada">Nada</li>}
        </ul>
      </section>
    );
  };

  return (
    <Capa>
      <div className="velo ti-res-velo" onClick={saltar} />
      <section role="dialog" aria-modal="true" aria-labelledby="ti-res-t" className={`panel dialogo ti-res f-${r.fin} ${acabada ? 'acabada' : ''}`} onClick={saltar}>
        <Esquinas />
        <header>
          <small>{madre?.nombre ?? 'La tienda'}{r.tipo === 'trueque' ? ' · trueque' : r.tipo === 'compra' ? ' · compra' : r.tipo === 'servicio' ? ' · servicio' : ''}</small>
          <h2 id="ti-res-t">{r.titulo}</h2>
        </header>
        <div className="ti-res-cuerpo">
          {columna('pj')}
          <div className={`ti-res-cruce ${hecho ? '' : 'roto'}`} aria-hidden="true">
            <Icono d={UI.flecha} size={26} style={{ transform: 'rotate(-90deg)' }} />
            <Icono d={UI.flecha} size={26} style={{ transform: 'rotate(90deg)' }} />
          </div>
          {columna('tienda')}
        </div>
        <p className="ti-res-frase" role="status">{r.frase}</p>
        <div className="ti-res-sello" aria-hidden="true">{SELLO[r.fin]}</div>
        <footer>
          <small>{acabada ? 'Clic o Esc para seguir' : 'Clic o Esc para saltar'}</small>
          <button type="button" className="btn pri" onClick={(e) => { e.stopPropagation(); onFin(); }}>Seguir</button>
        </footer>
      </section>
    </Capa>
  );
}
