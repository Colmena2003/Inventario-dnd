// Los tratos de las tiendas (C-7), en directo: la tarjeta de un trato con los botones de quien tiene que responder, y
// una ventanita flotante (abajo a la derecha del cofre) que se abre sola al Máster y al jugador cuando el trato les
// toca o cambia, con un aviso. «Luego» la esconde hasta el siguiente cambio. Pedido por la dueña el 2026-12-02.
import { useEffect, useRef, useState } from 'react';
import { esperaA, esTrato, pcDePo, textoPc, vendedorDe, type Trato } from '../domain/tiendas';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';
import '../styles/tiendas.css';
import { Imagen } from './Imagen';
import { EntradaNumero } from './EntradaNumero';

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
  const vendedor = primero((tienda && vendedorDe(estado, tienda)?.nombre) ?? tienda?.nombre);
  const pj = estado.personajes.find((p) => p.id === t.personajeId);
  const cifra = cifraDe(esDm ? primero(pj?.nombre) : undefined);
  const mio = esperaA(t) === (esDm ? 'dm' : 'jugador');
  const nombre = (id: string) => tienda?.articulos.find((a) => a.id === id)?.datos.nombre ?? '¿?';
  const compra = t.compra.map((c) => `${c.cantidad > 1 ? `${c.cantidad} × ` : ''}${nombre(c.articuloId)}`).join(', ');
  const vende = t.vendido?.join(', ') ?? t.vende.map((v) => { const o = estado.objetos.find((y) => y.id === v.objetoId); return `${v.cantidad > 1 ? `${v.cantidad} × ` : ''}${o?.nombre ?? 'un objeto que ya no está'}`; }).join(', ');
  // Un servicio: su nombre y, para identificar, qué objeto (lo que el jugador ve de él)
  const objetoServicio = t.servicio?.objetoId ? estado.objetos.find((y) => y.id === t.servicio!.objetoId) : undefined;
  const servicio = t.servicio ? `${t.servicio.nombre}${objetoServicio ? ` (${esDm ? objetoServicio.nombre : objetoServicio.aspecto?.nombre ?? objetoServicio.nombre})` : ''}` : '';
  const responder = (respuesta: 'aceptar' | 'rechazar' | 'contraofertar' | 'cancelar', precioPc?: number) => hacerTiendas({ tipo: 'responder-trato', tratoId: t.id, respuesta, ...(precioPc != null ? { precioPc } : {}) });
  // El precio que se escribe va en po; si el trato es de vender, «me das 30» se guarda como lo que paga la tienda
  const vendiendo = !t.compra.length && !t.servicio;
  const pcEscrito = () => { const n = pcDePo(Number(precio.replace(',', '.'))); return vendiendo ? -Math.abs(n) : n; };
  const ofrecerOtro = () => hacerTiendas({ tipo: 'proponer-trato', tratoId: t.id, tiendaId: t.tiendaId, personajeId: t.personajeId, pagaCon: t.pagaCon, compra: t.compra, vende: t.vende, ofertaPc: pcEscrito() });
  const enMesa = t.estado === 'contraoferta' ? t.contraofertaPc ?? t.ofertaPc : t.ofertaPc;
  return (
    <article className={`ti-trato estado-${t.estado}`}>
      <p className="ti-trato-cab"><b>{primero(pj?.nombre)}</b> con {vendedor} en {tienda?.nombre ?? 'una tienda que ya no está'} · <span>{textoEstado(t, vendedor)}</span></p>
      <p className="ti-trato-que">{[compra && `Compra ${compra}`, vende && `${compra ? 'vende' : 'Vende'} ${vende}`, servicio && `Contrata ${servicio}`].filter(Boolean).join(' y ')}</p>
      <p className="ti-trato-que">
        {[
          t.sinPrecio ? (t.estado === 'propuesto' ? `Sin precio: lo pone ${vendedor}` : '') : `Oferta: ${cifra(t.ofertaPc)}${t.persuasion != null ? ` (Persuasión ${t.persuasion})` : ''}`,
          t.contraofertaPc != null && t.estado !== 'propuesto' ? `${vendedor}: ${cifra(t.contraofertaPc)}` : '',
          t.precioPc != null ? `Cerrado: ${cifra(t.precioPc)}` : '',
          esDm ? `justo: ${cifra(t.justoPc)}` : '',
          t.pagaCon === 'tesoro' ? 'con la bolsa común' : `con las monedas de ${primero(pj?.nombre)}`,
        ].filter(Boolean).join(' · ')}
      </p>
      {mio && (
        <div className="ti-botones">
          {(esDm || !t.servicio) && <EntradaNumero min={0} step="0.1" value={precio} placeholder="po" aria-label={esDm ? 'Tu precio en po' : 'Otra oferta en po'} onChange={(e) => setPrecio(e.target.value)} />}
          {esDm
            ? <button type="button" className="btn sec" disabled={!precio.trim()} onClick={() => responder('contraofertar', pcEscrito())}>{vendiendo ? 'Ofrecer' : 'Pedir'} este precio</button>
            : !t.servicio && <button type="button" className="btn sec" disabled={!precio.trim()} onClick={ofrecerOtro}>Ofrecer otro precio</button>}
          <button type="button" className="btn sec" onClick={() => responder('rechazar')}>No hay trato</button>
          {!(esDm && t.sinPrecio && t.estado === 'propuesto') && <button type="button" className="btn pri" onClick={() => responder('aceptar')}>De acuerdo: {cifra(enMesa)}</button>}
        </div>
      )}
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
  // Las llamadas a la puerta de la trastienda van aparte (tiendas/PuertaTrastienda.tsx)
  const mios = (estado.tratos ?? []).filter((t) => esTrato(t) && (esDm || (pjId && t.personajeId === pjId)));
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
      const vendedor = primero((tienda && vendedorDe(estado, tienda)?.nombre) ?? tienda?.nombre);
      const pj = primero(estado.personajes.find((p) => p.id === t.personajeId)?.nombre);
      // Comprado al precio marcado: quien compra ya lo ve al comprar; al Máster le llega quién y dónde
      if (t.alPrecio) { if (esDm) avisar(`${pj} ha comprado en ${tienda?.nombre ?? 'una tienda'}`); continue; }
      if (esperaA(t) === yo) avisar(esDm ? `${pj} quiere tratar con ${vendedor}` : `${vendedor} te responde`);
      else if (t.estado === 'cerrado') avisar(`Trato cerrado con ${vendedor}`);
    }
  });

  if (!rol || rol.tipo === 'espectador') return null;
  const visibles = mios
    // Lo comprado al precio marcado (escaparate) ya se avisa al comprar: no abre la ventanita del trato
    .filter((t) => !t.alPrecio && luego[t.id] !== t.actualizada && (esperaA(t) !== null || nuevo(t)))
    .sort((a, b) => (esperaA(b) === yo ? 1 : 0) - (esperaA(a) === yo ? 1 : 0) || b.actualizada - a.actualizada);
  const t = visibles[0];
  if (!t) return null;
  const tienda = (estado.tiendas ?? []).find((x) => x.id === t.tiendaId);
  const v = tienda ? vendedorDe(estado, tienda) : undefined;
  const otros = visibles.filter((x) => esperaA(x) === yo).length - (esperaA(t) === yo ? 1 : 0);
  const terminado = esperaA(t) === null;
  return (
    <Capa>
      <aside className="panel ti-directo" role="status" aria-label="Trato en curso">
        <Esquinas />
        <header>
          <span className="ti-directo-cara"><Imagen src={v?.imagenUrl} alt="" siFalla={<Icono d={UI.cofre} />} /></span>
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
