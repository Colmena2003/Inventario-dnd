// Las filas de la tarjeta de un conjuro o un área en el registro (Chat.tsx, TarjetaLanz): la salvación de cada objetivo
// con su token y su d20 contra la CD, y el daño que ya le ha llegado con su vida antes y después. Se ve de un vistazo
// quién supera y quién falla, en vez de una lista de texto.

import { actorDe } from '../domain/actor';
import { NOMBRE_CAR } from '../domain/catalogo';
import type { GolpeObjetivo, ResultadoObjetivo, SalvacionTirada } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { Token } from './Token';
import type { ReactNode } from 'react';
import { BotonPendiente } from './SalvarPendiente';
import { textoPendiente } from '../domain/salvacionesPendientes';

/** El token pequeño de quien sale en una fila. */
function MiniToken({ id, nombre }: { id: string; nombre: string }) {
  const { estado } = useCofre();
  const a = actorDe(estado, id);
  const color = estado.personajes.find((x) => x.id === id)?.color;
  return <Token nombre={a?.nombre ?? nombre} token={a?.tokenUrl ?? a?.imagenUrl} color={color} tam={30} pv={0} max={0} modoVida="oculta" bando={a?.tipo === 'personaje' ? 'aliado' : 'enemigo'} />;
}

/** Un d20 con el total de la salvación; al pasar el ratón, lo que salió en el dado y el bono. */
function DadoSalvacion({ s }: { s: SalvacionTirada }) {
  const nat = s.dados?.length ? s.total - (s.mod ?? 0) : undefined;
  const bono = s.mod ? ` ${s.mod > 0 ? '+' : '−'} ${Math.abs(s.mod)}` : '';
  const ayuda = s.falla ? 'Falla sin tirar' : `d20${s.modo ? ` con ${s.modo}` : ''}: ${s.dados?.join(' y ') ?? '?'}${bono} = ${s.total}`;
  return (
    <span className={`tj-salv-dado ${nat === 20 ? 'nat20' : nat === 1 ? 'nat1' : ''}`} title={ayuda}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <path d="M20 2 37 11.5v17L20 38 3 28.5v-17Z" />
        <path className="aristas" d="M20 2 9 25h22Z M3 11.5 9 25 M37 11.5 31 25 M9 25l11 13 11-13" />
      </svg>
      <b>{s.falla ? '—' : s.total}</b>
    </span>
  );
}

/** Las salvaciones de los objetivos: una fila por cada uno, con su token, su dado contra la CD y si la supera o la falla. */
export function FilasSalvacion({ objetivos, extra }: { objetivos: ResultadoObjetivo[]; extra?: (o: ResultadoObjetivo) => ReactNode }) {
  const con = objetivos.filter((o) => o.salvacion);
  if (!con.length) return null;
  const s0 = con[0].salvacion!;
  const superan = con.filter((o) => o.salvacion!.supera).length;
  return (
    <section className="tj-salvs" aria-label={s0.prueba ?? `Salvaciones de ${NOMBRE_CAR[s0.car]}`}>
      <header>
        <span className="tj-salvs-t">{s0.prueba ?? `Salvación de ${NOMBRE_CAR[s0.car]}`}</span>
        <span className="tj-salvs-cd">CD <b>{s0.cd}</b></span>
        <span className="tj-salvs-cuenta"><i className="ok">{superan}</i> superan · <i className="ko">{con.length - superan}</i> fallan</span>
      </header>
      <ul>
        {con.map((o) => {
          const s = o.salvacion!;
          return (
            <li key={o.personajeId} className={`tj-salv ${s.supera ? 'supera' : 'falla'}`}>
              <span className="tj-fila-token"><MiniToken id={o.personajeId} nombre={o.nombre} /></span>
              <span className="tj-salv-nombre">
                <b>{o.nombre}</b>
                {o.cambios.length > 0 && <small>{o.cambios.map((c) => <em key={c}>{c}</em>)}</small>}
              </span>
              <DadoSalvacion s={s} />
              <span className="tj-salv-sello">
                <svg viewBox="0 0 24 24" aria-hidden="true">{s.supera ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <path d="M6 6l12 12M18 6 6 18" />}</svg>
                {s.supera ? 'Supera' : 'Falla'}
              </span>
              {extra?.(o)}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Los que aún no han tirado su salvación (o deciden si reaccionan a un golpe): su token, lo que se les pide y el botón
 * dorado para quien lo lleva; a los demás, «pendiente». Al tirarla, pasan a las filas de siempre con su resultado.
 */
export function FilasPendientes({ objetivos, entradaId }: { objetivos: ResultadoObjetivo[]; entradaId: string }) {
  const { rol } = useCofre();
  const con = objetivos.filter((o) => o.pendiente);
  if (!con.length) return null;
  return (
    <ul className="tj-pendientes" aria-label="Pendientes">
      {con.map((o) => (
        <li key={o.personajeId} className="tj-pend">
          <span className="tj-fila-token"><MiniToken id={o.personajeId} nombre={o.nombre} /></span>
          <span className="tj-salv-nombre">
            <b>{o.nombre}</b>
            <small><em>{textoPendiente(o.pendiente!, rol?.tipo === 'dm' || o.pendiente!.tipo === 'salvacion')}</em></small>
          </span>
          <BotonPendiente entradaId={entradaId} actorId={o.personajeId} pendiente={o.pendiente!} />
        </li>
      ))}
    </ul>
  );
}

/** El daño que ya le ha llegado a cada uno: cuánto, si fue la mitad por superar la salvación, y su vida antes y después. */
export function FilasGolpes({ golpes }: { golpes: GolpeObjetivo[] }) {
  const { estado, rol } = useCofre();
  const esDm = rol?.tipo === 'dm';
  return (
    <ul className="tj-golpes" aria-label="Daño aplicado">
      {golpes.map((g) => {
        // La vida de una criatura solo la ve el Máster
        const pj = estado.personajes.some((x) => x.id === g.personajeId);
        const verPv = (pj || esDm) && g.pvMax != null && g.pvAntes != null && g.pvDespues != null;
        const pct = (n: number) => (g.pvMax ? Math.max(0, Math.min(100, (n / g.pvMax) * 100)) : 0);
        const cae = !!g.n && g.pvDespues === 0;
        return (
          <li key={g.personajeId} className={`tj-golpe ${g.n ? '' : 'nada'} ${cae ? 'cae' : ''}`}>
            <span className="tj-fila-token"><MiniToken id={g.personajeId} nombre={g.nombre} /></span>
            <span className="tj-golpe-nombre">
              <b>{g.nombre}</b>
              {verPv ? (
                <span className="tj-golpe-pv" title={`PV ${g.pvAntes} → ${g.pvDespues} de ${g.pvMax}`}>
                  <i className="barra">
                    <i className="queda" style={{ width: `${pct(g.pvDespues!)}%` }} />
                    <i className="perdido" style={{ left: `${pct(g.pvDespues!)}%`, width: `${pct(g.pvAntes!) - pct(g.pvDespues!)}%` }} />
                  </i>
                  <small>{g.pvAntes} → <b>{g.pvDespues}</b></small>
                </span>
              ) : cae ? <small className="tj-golpe-cae">Cae</small> : null}
            </span>
            {g.concentracion != null && (
              <span className="tj-golpe-conc" title={`Tira Constitución (CD ${g.concentracion}) para no perder la concentración`}>◆ CD {g.concentracion}</span>
            )}
            <span className="tj-golpe-n">
              <b className={g.n ? '' : 'cero'}>{g.n ? `−${g.n}` : '0'}</b>
              {g.supera && <small>{g.n ? 'mitad' : 'salvó'}</small>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
