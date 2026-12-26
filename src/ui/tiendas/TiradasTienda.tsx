// Las tiradas de habilidad de una tienda, del lado del jugador (domain/tiradasTienda.ts): la zona con las tiradas que el
// Máster le ha habilitado (cuántos intentos le quedan, lo último que sacó y lo que lleva ganado o perdido aquí) y la
// ventana del resultado: el dado (animación corta que se salta con un clic; quieta con «reducir movimiento»), la cuenta,
// y el veredicto con lo que puso el Máster, o «esperando al Máster» si su app aún no la ha resuelto.
import { useEffect, useMemo, useState } from 'react';
import { primerNombre } from '../../domain/reglas';
import type { Tienda, Trato } from '../../domain/tiendas';
import {
  dadoQueCuenta, descuentoTiradas, intentosQuedan, motivoTirar, nombreHabilidad, prepararTiradaTienda, textoDescuento, tiradasPara, type TiradaHecha, type TiradaTienda,
} from '../../domain/tiradasTienda';
import { useCofre } from '../../store/cofre';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { UI } from '../iconos';
import { Esquinas, Icono } from '../piezas';
import '../../styles/tiradasTienda.css';

/** Los tratos de tirada que tiene abierta una ventana (para que el aviso global no repita lo que ya se ve). */
export const ventanasAbiertas = new Set<string>();

const signo = (n: number) => (n >= 0 ? `+ ${n}` : `− ${-n}`);
const quieto = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const criterioCorto = (x: Pick<TiradaTienda, 'criterio' | 'habilidad'>) => (x.criterio === 'pct' ? 'd100 contra un porcentaje' : `d20 + ${nombreHabilidad(x.habilidad)}`);

/** Lo último de una tirada, en pocas palabras. */
function ultimo(x: Trato | undefined): string | null {
  const th = x?.tiradaTienda;
  if (!th) return null;
  const r = th.resultado;
  if (!r) return `Sacaste ${th.criterio === 'pct' ? dadoQueCuenta(th) : th.total}: esperando al Máster`;
  if (r.rechazo) return `No contó: ${r.rechazo.charAt(0).toLowerCase()}${r.rechazo.slice(1)}`;
  const efecto = textoDescuento(r.descuento);
  return `${r.exito ? 'Lo conseguiste' : 'No lo conseguiste'}${efecto ? ` · ${efecto}` : ''}`;
}

/**
 * La zona de tiradas para el escaparate o el trueque. No pinta nada si el que mira no es un jugador o no tiene ninguna
 * tirada habilitada en esta tienda (ni una pendiente). Ella misma tira y abre la ventana del resultado.
 */
export function TiradasTienda({ t }: { t: Tienda }) {
  const { estado, rol, hacerTiendas } = useCofre();
  const [abierta, setAbierta] = useState<string | null>(null);
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const tratos = estado.tratos ?? [];
  const mias = useMemo(() => (pjId ? tratos.filter((x) => x.tiradaTienda && x.tiendaId === t.id && x.personajeId === pjId) : []), [tratos, t.id, pjId]);
  if (!pjId) return null;
  const lista = tiradasPara(t, pjId);
  const pendiente = mias.find((x) => x.estado === 'propuesto');
  if (!lista.length && !pendiente && !abierta) return null;
  const efecto = descuentoTiradas(t, pjId);

  const tirarYa = (x: TiradaTienda) => {
    const tratoId = crypto.randomUUID();
    const cuerpo = prepararTiradaTienda(estado, t, x.id, pjId, tratoId);
    if (!cuerpo) return;
    // Si no se puede, el store ya avisa con el motivo
    if (!hacerTiendas(cuerpo)) setAbierta(tratoId);
  };

  return (
    <section className="tdh-zona" aria-label="Tiradas en la tienda">
      <header>
        <h3>Tiradas</h3>
        {efecto !== 0 && <span className="tdh-efecto">Tus tiradas aquí: <b className={efecto > 0 ? 'mas' : 'menos'}>{textoDescuento(efecto)}</b></span>}
      </header>
      {lista.map((x) => {
        const quedan = intentosQuedan(tratos, t.id, x, pjId);
        const motivo = motivoTirar(estado, { tratoId: '', tiendaId: t.id, tiradaId: x.id, personajeId: pjId });
        const suyas = mias.filter((y) => y.tiradaTienda!.tiradaId === x.id);
        const ult = suyas[suyas.length - 1];
        const u = ultimo(ult);
        return (
          <div key={x.id} className="tdh-carta">
            <Icono d={UI.dado} />
            <div>
              <strong>{x.nombre}</strong>
              <small>{criterioCorto(x)}{x.modo ? ` · con ${x.modo}` : ''} · {quedan === 1 ? 'te queda 1 intento' : quedan ? `te quedan ${quedan} intentos` : 'sin intentos'}</small>
              {u && <small className="tdh-ultimo">{u} <button type="button" className="tdh-ver" onClick={() => setAbierta(ult!.id)}>Ver</button></small>}
            </div>
            <button type="button" className="btn pri" disabled={!!motivo} title={motivo ?? undefined} onClick={() => tirarYa(x)}>Tirar</button>
          </div>
        );
      })}
      {pendiente && !lista.some((x) => x.id === pendiente.tiradaTienda!.tiradaId) && (
        <div className="tdh-carta">
          <Icono d={UI.dado} />
          <div><strong>{pendiente.tiradaTienda!.nombre}</strong><small className="tdh-ultimo">{ultimo(pendiente)}</small></div>
          <button type="button" className="btn sec" onClick={() => setAbierta(pendiente.id)}>Ver</button>
        </div>
      )}
      {abierta && <VentanaTirada tratoId={abierta} onCerrar={() => setAbierta(null)} />}
    </section>
  );
}

/** El veredicto de una tirada ya resuelta (o la espera). */
function Veredicto({ th, vendedor }: { th: TiradaHecha; vendedor: string }) {
  const r = th.resultado;
  if (!r) return <div className="tdh-espera" role="status"><i><span /></i>Esperando al Máster… Se completa sola en cuanto su app la vea.</div>;
  if (r.rechazo) return <div className="tdh-veredicto rechazo" role="status"><h3>No cuenta</h3><p>{r.rechazo}</p></div>;
  const efecto = textoDescuento(r.descuento);
  const objetivo = th.criterio === 'pct' ? `necesitabas ${r.objetivo} o menos` : `CD ${r.objetivo}`;
  return (
    <div className={`tdh-veredicto ${r.exito ? 'exito' : 'fallo'}`} role="status">
      <h3>{r.exito ? 'Éxito' : 'Fallo'}</h3>
      <small>{objetivo}</small>
      {r.texto && <blockquote>{r.texto}</blockquote>}
      <span className="tdh-cambio">{efecto ? `${efecto} en ${vendedor === 'esta tienda' ? vendedor : `la tienda de ${vendedor}`}` : 'El precio no cambia'}</span>
    </div>
  );
}

/** La ventana del resultado de una tirada (un trato del jugador). Se completa sola cuando llega lo del Máster. */
export function VentanaTirada({ tratoId, onCerrar }: { tratoId: string; onCerrar: () => void }) {
  const { estado } = useCofre();
  useEscape(onCerrar);
  const x = (estado.tratos ?? []).find((y) => y.id === tratoId);
  const th = x?.tiradaTienda;
  const [rodando, setRodando] = useState(() => !quieto());
  const [cara, setCara] = useState(1);
  useEffect(() => {
    ventanasAbiertas.add(tratoId);
    return () => { ventanasAbiertas.delete(tratoId); };
  }, [tratoId]);
  // El dado gira un momento (números al azar solo para la vista: la tirada ya está hecha)
  useEffect(() => {
    if (!rodando || !th) return;
    const caras = th.criterio === 'pct' ? 100 : 20;
    const giro = window.setInterval(() => setCara(1 + Math.floor(Math.random() * caras)), 60);
    const fin = window.setTimeout(() => setRodando(false), 700);
    return () => { window.clearInterval(giro); window.clearTimeout(fin); };
  }, [rodando, th]);
  const t = (estado.tiendas ?? []).find((y) => y.id === x?.tiendaId);
  const vendedor = t?.vendedor?.nombre ? primerNombre(t.vendedor.nombre) : 'esta tienda';
  const principales = th ? th.dados.filter((d) => d.tipo === (th.criterio === 'pct' ? 'd100' : 'd20')) : [];

  return (
    <Capa>
      <div className="velo tdh-velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="tdh-t" className="panel dialogo tdh-ventana">
        <Esquinas />
        {!th ? (
          <div className="tdh-espera" role="status"><i><span /></i>Enviando la tirada…</div>
        ) : (
          <>
            <header>
              <h2 id="tdh-t">{th.nombre}</h2>
              <small>{t?.nombre ?? 'La tienda'} · {criterioCorto(th)}{th.modo ? ` · con ${th.modo}` : ''}</small>
            </header>
            <button type="button" className="tdh-mesa" onClick={() => setRodando(false)} aria-label={rodando ? 'Ver el resultado ya' : 'Dados'}>
              {principales.map((d, i) => {
                const cuenta = i === principales.findIndex((z) => z.valor === dadoQueCuenta(th));
                return (
                  <span key={i} className={`tdh-dado ${rodando ? 'gira' : ''} ${!rodando && th.modo && !cuenta ? 'otro' : ''}`}>
                    <svg viewBox="0 0 512 512" aria-hidden="true"><path d={UI.dado} /></svg>
                    <span>{rodando ? cara : d.valor}</span>
                  </span>
                );
              })}
            </button>
            {!rodando && (
              <>
                <p className="tdh-cuenta">
                  {th.criterio === 'pct'
                    ? <>d100: <b>{dadoQueCuenta(th)}</b></>
                    : <>{dadoQueCuenta(th)}{th.dados.filter((d) => d.tipo !== 'd20').map((d, i) => <span key={i}> {signo(d.valor)}</span>)} {signo(th.modificador)} = <b>{th.total}</b></>}
                </p>
                <Veredicto th={th} vendedor={vendedor} />
              </>
            )}
          </>
        )}
        <div className="acciones"><button type="button" className="btn pri" onClick={onCerrar}>{th?.resultado ? 'Hecho' : 'Cerrar'}</button></div>
      </section>
    </Capa>
  );
}
