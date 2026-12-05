// Los tratos de las tiendas (C-7), en directo: la tarjeta de un trato con los botones de quien tiene que responder, y
// una ventanita flotante (abajo a la derecha del cofre) que se abre sola al Máster y al jugador cuando el trato les
// toca o cambia, con un aviso. «Luego» la esconde hasta el siguiente cambio. Pedido por la dueña el 2026-12-02.
import { useEffect, useRef, useState } from 'react';
import { esperaA, NOMBRE_TIPO_TRATO, pcDePo, textoPc, tipoTrato, type Trato } from '../domain/tiendas';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';
import { resumenTrato } from './tiendas/Negociar';
import { useTiendaEnPantalla } from './tiendas/enPantalla';
import '../styles/tiendas.css';

const primero = (n?: string) => n?.split(' ')[0] ?? 'Alguien';

/** En qué está el trato, con el nombre del vendedor. */
function textoEstado(t: Trato, vendedor: string): string {
  switch (t.estado) {
    case 'propuesto': return t.sinPrecio ? `Esperando a que ${vendedor} ponga precio` : `Esperando la respuesta de ${vendedor}`;
    case 'contraoferta': return `${vendedor} ofrece ${t.contraofertaPc != null && t.contraofertaPc < 0 ? 'pagar' : 'un precio'}`;
    case 'cerrado': return 'Trato cerrado';
    case 'rechazado': return `${vendedor} no quiere el trato`;
    case 'cancelado': return 'Oferta retirada';
  }
}

/** Quién paga cuánto, visto por el jugador («pagas 12 po», «te dan 12 po») o por el Máster («Jasmín paga 12 po»). */
const cifraDe = (quien?: string) => (pc: number) => (quien
  ? (pc < 0 ? `${quien} recibe ${textoPc(-pc)}` : `${quien} paga ${textoPc(pc)}`)
  : (pc < 0 ? `te dan ${textoPc(-pc)}` : `pagas ${textoPc(pc)}`));

/** Un trato, con los botones de quien tiene que responder. */
export function TarjetaTrato({ t }: { t: Trato }) {
  const { estado, rol, hacerTiendas } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const [precio, setPrecio] = useState('');
  const tienda = (estado.tiendas ?? []).find((x) => x.id === t.tiendaId);
  const vendedor = primero((estado.conocidos ?? []).find((c) => c.id === tienda?.vendedorId)?.nombre ?? tienda?.nombre);
  const pj = estado.personajes.find((p) => p.id === t.personajeId);
  const cifra = cifraDe(esDm ? primero(pj?.nombre) : undefined);
  const mio = esperaA(t) === (esDm ? 'dm' : 'jugador');
  const responder = (respuesta: 'aceptar' | 'rechazar' | 'contraofertar' | 'cancelar', precioPc?: number) => hacerTiendas({ tipo: 'responder-trato', tratoId: t.id, respuesta, ...(precioPc != null ? { precioPc } : {}) });
  // El precio que se escribe va en po; si el trato es de vender, «me das 30» se guarda como lo que paga la tienda
  const vendiendo = !t.compra.length && !t.extra?.length && !t.servicio && !t.pedido;
  const pcEscrito = () => { const n = pcDePo(Number(precio.replace(',', '.'))); return vendiendo ? -Math.abs(n) : n; };
  const ofrecerOtro = () => hacerTiendas({ tipo: 'proponer-trato', tratoId: t.id, tiendaId: t.tiendaId, personajeId: t.personajeId, pagaCon: t.pagaCon, compra: t.compra, vende: t.vende, ...(t.extra ? { extra: t.extra } : {}), ofertaPc: pcEscrito() });
  const servicio = tipoTrato(t) === 'servicio';
  const verEnTienda = () => {
    sessionStorage.setItem('cofre:ver-trato', `${t.tiendaId}|${t.id}`);
    window.dispatchEvent(new CustomEvent('cofre:ver-trato'));
  };
  const enMesa = t.estado === 'contraoferta' ? t.contraofertaPc ?? t.ofertaPc : t.ofertaPc;
  return (
    <article className={`ti-trato estado-${t.estado}`}>
      <p className="ti-trato-cab"><b>{primero(pj?.nombre)}</b> con {vendedor} en {tienda?.nombre ?? 'una tienda que ya no está'} · <span>{textoEstado(t, vendedor)}</span></p>
      <p className="ti-trato-que"><b>{NOMBRE_TIPO_TRATO[tipoTrato(t)]}</b> · {resumenTrato(t, tienda, estado.objetos)}</p>
      {t.mensaje && <p className="ti-trato-msg">«{t.mensaje}»</p>}
      {t.condiciones && t.estado === 'contraoferta' && <p className="ti-trato-msg">Condiciones: {t.condiciones}</p>}
      <p className="ti-trato-que">
        {[
          t.sinPrecio ? (t.estado === 'propuesto' ? `Sin precio: lo pone ${vendedor}` : '') : `Oferta: ${cifra(t.ofertaPc)}${t.tirada ? ` (tirada ${t.tirada.total})` : t.persuasion != null ? ` (Persuasión ${t.persuasion})` : ''}`,
          t.contraofertaPc != null && t.estado !== 'propuesto' ? `${vendedor}: ${cifra(t.contraofertaPc)}` : '',
          t.precioPc != null ? `Cerrado: ${cifra(t.precioPc)}` : '',
          esDm && !servicio && !t.pedido ? `justo: ${cifra(t.justoPc)}` : '',
          t.pagaCon === 'tesoro' ? 'con el tesoro común' : `con las monedas de ${primero(pj?.nombre)}`,
        ].filter(Boolean).join(' · ')}
      </p>
      {mio && (
        <div className="ti-botones">
          {!servicio && <input type="number" min={0} step="0.1" value={precio} placeholder="po" aria-label={esDm ? 'Tu precio en po' : 'Otra oferta en po'} onChange={(e) => setPrecio(e.target.value)} />}
          {servicio ? null : esDm
            ? <button type="button" className="btn sec" disabled={!precio.trim()} onClick={() => responder('contraofertar', pcEscrito())}>{vendiendo ? 'Ofrecer' : 'Pedir'} este precio</button>
            : <button type="button" className="btn sec" disabled={!precio.trim()} onClick={ofrecerOtro}>Ofrecer otro precio</button>}
          <button type="button" className="btn sec" onClick={() => responder('rechazar')}>No hay trato</button>
          {!(esDm && t.sinPrecio && t.estado === 'propuesto') && <button type="button" className="btn pri" onClick={() => responder('aceptar')}>De acuerdo: {cifra(enMesa)}</button>}
        </div>
      )}
      {(esperaA(t) !== null) && <div className="ti-botones"><button type="button" className="enlace" onClick={verEnTienda}>Abrir en la tienda (Tiendas › Negociar)</button></div>}
      {!esDm && t.estado === 'propuesto' && <div className="ti-botones"><button type="button" className="btn sec" onClick={() => responder('cancelar')}>Retirar la oferta</button></div>}
      {(t.estado === 'cerrado' || t.estado === 'rechazado' || t.estado === 'cancelado') && (esDm || t.personajeId === (rol?.tipo === 'jugador' ? rol.personajeId : '')) && (
        <div className="ti-botones"><button type="button" className="ibtn" aria-label="Quitar de la lista" onClick={() => hacerTiendas({ tipo: 'borrar-trato', tratoId: t.id })}><Icono d={UI.papelera} size={14} /></button></div>
      )}
    </article>
  );
}

/** La ventanita del trato en curso: se abre sola al que le toca responder y enseña cómo acaba. */
export function TratoEnDirecto() {
  const { estado, rol } = useCofre();
  const avisar = useAvisar();
  const esDm = rol?.tipo === 'dm';
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const yo = esDm ? 'dm' : 'jugador';
  const enPantalla = useTiendaEnPantalla();
  // Las compras y ventas directas se hacen en el acto: no hay nada que responder
  const mios = (estado.tratos ?? []).filter((t) => (esDm || (pjId && t.personajeId === pjId)) && tipoTrato(t) !== 'compra' && tipoTrato(t) !== 'venta');
  // Lo que ya estaba al abrir la campaña no salta (salvo lo que espera respuesta); lo que se esconde, hasta que cambie
  const alAbrir = useRef<Map<string, number> | null>(null);
  if (!alAbrir.current) alAbrir.current = new Map((estado.tratos ?? []).map((t) => [t.id, t.actualizada]));
  const [luego, setLuego] = useState<Record<string, number>>({});
  const avisados = useRef(new Map<string, number>());
  const nuevo = (t: Trato) => alAbrir.current!.get(t.id) !== t.actualizada;

  useEffect(() => {
    for (const t of mios) {
      if (!nuevo(t) || avisados.current.get(t.id) === t.actualizada) continue;
      avisados.current.set(t.id, t.actualizada);
      const tienda = (estado.tiendas ?? []).find((x) => x.id === t.tiendaId);
      const vendedor = primero((estado.conocidos ?? []).find((c) => c.id === tienda?.vendedorId)?.nombre ?? tienda?.nombre);
      const pj = primero(estado.personajes.find((p) => p.id === t.personajeId)?.nombre);
      if (esperaA(t) === yo) avisar(esDm ? `${pj} quiere tratar con ${vendedor}` : `${vendedor} te responde`);
      else if (t.estado === 'cerrado') avisar(`Trato cerrado con ${vendedor}`);
    }
  });

  if (!rol || rol.tipo === 'espectador') return null;
  const visibles = mios
    .filter((t) => t.tiendaId !== enPantalla && luego[t.id] !== t.actualizada && (esperaA(t) !== null || nuevo(t)))
    .sort((a, b) => (esperaA(b) === yo ? 1 : 0) - (esperaA(a) === yo ? 1 : 0) || b.actualizada - a.actualizada);
  const t = visibles[0];
  if (!t) return null;
  const tienda = (estado.tiendas ?? []).find((x) => x.id === t.tiendaId);
  const v = (estado.conocidos ?? []).find((c) => c.id === tienda?.vendedorId);
  const otros = visibles.filter((x) => esperaA(x) === yo).length - (esperaA(t) === yo ? 1 : 0);
  const terminado = esperaA(t) === null;
  return (
    <Capa>
      <aside className="panel ti-directo" role="status" aria-label="Trato en curso">
        <Esquinas />
        <header>
          <span className="ti-directo-cara">{v?.imagenUrl ? <img src={v.imagenUrl} alt="" /> : <Icono d={UI.cofre} />}</span>
          <div>
            <h2>Trato con {v?.nombre ?? tienda?.nombre ?? 'la tienda'}</h2>
            {otros > 0 && <small>{otros === 1 ? 'Otro trato espera tu respuesta' : `Otros ${otros} tratos esperan tu respuesta`}</small>}
          </div>
          <button type="button" className="btn sec" onClick={() => setLuego((l) => ({ ...l, [t.id]: t.actualizada }))}>{terminado ? 'Cerrar' : 'Luego'}</button>
        </header>
        <TarjetaTrato key={`${t.id}:${t.actualizada}`} t={t} />
      </aside>
    </Capa>
  );
}
