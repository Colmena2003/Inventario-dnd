// La ventana de respuesta en el tablero (domain/ventanaRespuesta.ts, P1). Cuando una criatura ataca a un personaje que
// puede cambiar el golpe con una reacción, a su jugador le sale este aviso encima de la barra de mano, sin abrir nada:
// qué le pasa, cada reacción que sirve con lo que haría («CA 21: falla») y una barra con el tiempo que queda. Un clic y
// listo; si no quiere nada, no hace falta pulsar (o «Nada», para no hacer esperar a la mesa).
//
// En el navegador del Máster, además, se aplica el golpe en cuanto todos han respondido o se acaba el tiempo.

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { actorDe } from '../../domain/actor';
import { azar } from '../../domain/dados';
import { hoja } from '../../domain/hoja';
import { rasgoDe } from '../../domain/conjurosObjeto';
import { espacioPara, REACCIONES } from '../../domain/reacciones';
import { crearEntrada } from '../../domain/registro';
import { nuevoId, primerNombre } from '../../domain/reglas';
import type { EntradaRegistro, Estado } from '../../domain/tipos';
import {
  atajosContraGolpe, RESTAN, ESPERA_MS, habilidadDeReaccion, NOMBRE_REACCION, recibe, sirve, tiradaDeAtaque, tocaResolver, vistaPrevia, type EsperaRespuesta,
  type ReaccionVentana,
} from '../../domain/ventanaRespuesta';
import { useTirarAtajo } from './AjustarTirada';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { IconoAccion } from '../IconoAccion';

type Tarjeta = Extract<EntradaRegistro, { tipo: 'lanzamiento' }>;

/** Las tarjetas que esperan respuesta. */
const esperando = (e: Estado): (Tarjeta & { w: EsperaRespuesta })[] =>
  (e.registro ?? []).flatMap((x) => (x.tipo === 'lanzamiento' && x.lanzamiento.espera ? [{ ...x, w: x.lanzamiento.espera }] : []));

/** La hora, cada cuarto de segundo mientras haga falta. */
function useAhora(activo: boolean): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    if (!activo) return;
    setAhora(Date.now());
    const t = setInterval(() => setAhora(Date.now()), 250);
    return () => clearInterval(t);
  }, [activo]);
  return ahora;
}

const MONJE = /monje|monk/i;

/**
 * Lo que resta al daño una reacción que tira (ventanaRespuesta.ts, RESTAN), tirado aquí:
 *   · [5e] Desviar proyectiles / ataques: 1d10 + DES + nivel de monje;
 *   · Aguante de piedra (goliat): 1d12 + CON; Esquiva hadozee: 1d6 + competencia;
 *   · Contragolpe (Backlash): 4d6 + su característica de conjuros, 1d6 más por nivel de espacio por encima de 4.
 */
function tirarResta(e: Estado, id: string, r: ReaccionVentana): number {
  const p = e.personajes.find((x) => x.id === id);
  if (!p) return 0;
  const h = hoja(e, p);
  if (r === 'aguante') return azar(12) + h.mod.con;
  if (r === 'hadozee') return azar(6) + h.competencia.total;
  if (r === 'contragolpe') {
    const extra = Math.max(0, (espacioPara(p, 4)?.nivel ?? 4) - 4);
    return Array.from({ length: 4 + extra }, () => azar(6)).reduce((a, b) => a + b, 0) + (h.conjuros ? h.mod[h.conjuros.car] : 0);
  }
  const nivel = p.clases.reduce((n, c) => (MONJE.test(c.clase) ? n + c.nivel : n), 0);
  return azar(10) + h.mod.des + nivel;
}

export function VentanaRespuesta({ esDm }: { esDm: boolean }) {
  const { estado, rol, hacerMesa } = useCofre();
  const avisar = useAvisar();
  const tirarAtajo = useTirarAtajo();
  const lista = esperando(estado);
  const ahora = useAhora(lista.length > 0);

  // El Máster aplica cada golpe en cuanto toca (una vez por tarjeta, aunque el reloj siga dando vueltas)
  const enviadas = useRef(new Set<string>());
  useEffect(() => {
    if (!esDm) return;
    for (const x of lista) {
      if (enviadas.current.has(x.id) || !tocaResolver(x.w, ahora)) continue;
      enviadas.current.add(x.id);
      const error = hacerMesa({ tipo: 'resolver-ventana', entradaId: x.id });
      if (error) enviadas.current.delete(x.id);
    }
  });

  const mio = (id: string) => esDm || (rol?.tipo === 'jugador' && rol.personajeId === id);
  const filas = lista.flatMap((x) => x.w.quienes.filter((q) => mio(q.actorId) && !x.w.respuestas[q.actorId]).map((q) => ({ x, q })));
  if (!filas.length) return null;

  const responder = (x: Tarjeta, actorId: string, r: ReaccionVentana | 'nada') => {
    const p = estado.personajes.find((y) => y.id === actorId);
    if (!p) return;
    let error: string | null;
    if (r === 'nada') {
      error = hacerMesa({ tipo: 'responder-ventana', entradaId: x.id, actorId, reaccion: 'nada' });
    } else {
      const habilidadId = habilidadDeReaccion(estado, actorId, r);
      const h = habilidadId ? rasgoDe(estado, p, habilidadId) : undefined;
      const def = REACCIONES.find((d) => d.id === r);
      if (!h || !def) { avisar('Esa reacción ya no se puede usar'); return; }
      const valor = RESTAN.has(r) ? tirarResta(estado, actorId, r) : undefined;
      const texto = `usa ${h.nombre} como reacción${valor !== undefined ? ` y resta ${valor} al daño` : `: ${def.texto}`}`;
      const entrada = crearEntrada({ autor: primerNombre(p.nombre), quien: p.id, tipo: 'mensaje', emote: true, texto });
      error = hacerMesa({ tipo: 'responder-ventana', entradaId: x.id, actorId, reaccion: r, entrada, efectoId: nuevoId('ef'), ...(valor !== undefined ? { valor } : {}) });
    }
    if (error) avisar(error);
  };

  return (
    <div className="mesa-ventana" role="alertdialog" aria-label="Puedes reaccionar">
      {filas.map(({ x, q }) => {
        // Puede no ser el atacado: un aliado con Protección, Púas plateadas…
        const d = x.w.detalle.find((y) => y.actorId === q.actorId);
        const quien = actorDe(estado, x.w.atacanteId)?.nombre ?? 'Una criatura';
        const p = estado.personajes.find((y) => y.id === q.actorId);
        const resto = Math.max(0, x.w.hasta - ahora);
        const reacciones = d ? q.reacciones.filter((r) => sirve(estado, d, r)) : [];
        // P3: los atajos que pueden hacer fallar cada golpe (Suerte, Destello protector, Palabras cortantes…)
        const atajos = x.w.detalle.flatMap((g) => {
          const t = tiradaDeAtaque(x.lanzamiento, g.actorId);
          return t ? atajosContraGolpe(estado, q.actorId, g, t).map((a) => ({ a, g, t })) : [];
        });
        const autor = p ? primerNombre(p.nombre) : 'DM';
        return (
          <section key={`${x.id}:${q.actorId}`} className="mv-caja" style={{ '--resto': `${(resto / ESPERA_MS) * 100}%` } as CSSProperties}>
            <header>
              <IconoAccion tipo="reaccion" tam={22} />
              <h2>{esDm && p ? `${primerNombre(p.nombre)}: ` : ''}{quien} · {x.lanzamiento.nombre}</h2>
              <span className="mv-seg" aria-label={`${Math.ceil(resto / 1000)} segundos`}>{Math.ceil(resto / 1000)}</span>
            </header>
            {d ? (
              <p className="mv-que">
                {d.ataque && <>{d.ataque.total} contra CA {d.ataque.ca ?? '?'} · </>}
                <b>{recibe(d)}</b> de daño
              </p>
            ) : (
              <p className="mv-que">
                {x.w.detalle.filter((g) => g.ataque && g.impacta).map((g) => `${primerNombre(actorDe(estado, g.actorId)?.nombre ?? '')}: ${g.ataque!.total} contra CA ${g.ataque!.ca ?? '?'}, ${recibe(g)} de daño`).join(' · ')}
              </p>
            )}
            <div className="mv-botones">
              {atajos.map(({ a, g, t }) => (
                <button key={`${a.id}:${g.actorId}`} type="button" className="mv-r mv-atajo" title={a.titulo}
                  onClick={() => tirarAtajo(a, (ajuste) => {
                    const m = hacerMesa({ tipo: 'ajustar-tirada', entradaId: x.id, tiradaId: t.id, ajuste, origen: a.nombre, autor, atajo: a.uso });
                    if (m) avisar(m);
                  })}>
                  <b>{a.etiqueta}</b><small>{g.actorId === q.actorId ? 'puede fallar' : `por ${primerNombre(actorDe(estado, g.actorId)?.nombre ?? '')}`}</small>
                </button>
              ))}
              {reacciones.map((r) => (
                <button key={r} type="button" className="mv-r" onClick={() => responder(x, q.actorId, r)}>
                  <b>{NOMBRE_REACCION[r]}</b><small>{vistaPrevia(estado, d!, r)}</small>
                </button>
              ))}
              <button type="button" className="mv-nada" onClick={() => responder(x, q.actorId, 'nada')}>Nada</button>
            </div>
            <div className="mv-tiempo" aria-hidden="true" />
          </section>
        );
      })}
    </div>
  );
}
