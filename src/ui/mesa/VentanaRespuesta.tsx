// La ventana de respuesta en el tablero (domain/ventanaRespuesta.ts, P1). Cuando una criatura ataca a un personaje que
// puede cambiar el golpe con una reacción, a su jugador le sale este aviso encima de la barra de mano, sin abrir nada:
// qué le pasa, cada reacción que sirve con lo que haría («CA 21: falla») y una barra con el tiempo que queda. Un clic y
// listo; si no quiere nada, no hace falta pulsar (o «Nada», para no hacer esperar a la mesa).
//
// En el navegador del Máster, además, se aplica el golpe en cuanto todos han respondido o se acaba el tiempo.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { actorDe } from '../../domain/actor';
import type { Atajo } from '../../domain/atajosTirada';
import { armasContra, contestable, contraataquesPendientes, gastoContra, VIGENCIA_CONTRAATAQUE } from '../../domain/contraataque';
import { azar, crearTirada, estiloDe, parsearFormula, total, type Tirada } from '../../domain/dados';
import { modoReaccion } from '../../domain/preferencias';
import { proteccionesDe, valorProteccion, vistaProteccion, type Proteccion } from '../../domain/proteger';
import { recetaDe } from '../../domain/rasgosAuto';
import { hoja } from '../../domain/hoja';
import { rasgoDe } from '../../domain/conjurosObjeto';
import { espacioPara, REACCIONES } from '../../domain/reacciones';
import { crearEntrada } from '../../domain/registro';
import { clasesDeRegla, nuevoId, primerNombre } from '../../domain/reglas';
import type { EntradaRegistro, Estado, HabilidadPj, Personaje } from '../../domain/tipos';
import {
  atajosContraGolpe, automaticaDe, RESTAN, ESPERA_MS, habilidadDeReaccion, NOMBRE_REACCION, recibe, sirve, tiradaDeAtaque, tocaResolver, vistaPrevia, type EsperaRespuesta,
  type ReaccionVentana,
} from '../../domain/ventanaRespuesta';
import { useTirarAtajo } from './AtajosTirada';
import { concentracionFallada } from '../../domain/concentracionFallada';
import { useAtaqueOportunidad } from './apuntarMesa';
import { DialogoLanzar } from '../LanzarConjuro';
import { esperarTirada } from '../../dados/espera';
import { useCofre } from '../../store/cofre';
import { marcarObjetivo } from '../../store/objetivo';
import { useAvisar } from '../avisos';
import { BotonesConcentracion } from '../ConcentracionFallada';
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
  const nivel = clasesDeRegla(p).reduce((n, c) => (MONJE.test(c.clase) ? n + c.nivel : n), 0);
  return azar(10) + h.mod.des + nivel;
}

export function VentanaRespuesta({ esDm }: { esDm: boolean }) {
  const { estado, rol, hacerMesa, lanzarDados } = useCofre();
  const avisar = useAvisar();
  const tirarAtajo = useTirarAtajo();
  const tirarProteccion = useTirarProteccion();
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

  const responder = (x: Tarjeta, actorId: string, r: ReaccionVentana | 'nada'): string | null => {
    const p = estado.personajes.find((y) => y.id === actorId);
    if (!p) return 'Ese personaje ya no está';
    if (r === 'nada') return hacerMesa({ tipo: 'responder-ventana', entradaId: x.id, actorId, reaccion: 'nada' });
    const habilidadId = habilidadDeReaccion(estado, actorId, r);
    const h = habilidadId ? rasgoDe(estado, p, habilidadId) : undefined;
    const def = REACCIONES.find((d) => d.id === r);
    if (!h || !def) return 'Esa reacción ya no se puede usar';
    const valor = RESTAN.has(r) ? tirarResta(estado, actorId, r) : undefined;
    const texto = `usa ${h.nombre} como reacción${valor !== undefined ? ` y resta ${valor} al daño` : `: ${def.texto}`}`;
    const entrada = crearEntrada({ autor: primerNombre(p.nombre), quien: p.id, tipo: 'mensaje', emote: true, texto });
    return hacerMesa({ tipo: 'responder-ventana', entradaId: x.id, actorId, reaccion: r, entrada, efectoId: nuevoId('ef'), ...(valor !== undefined ? { valor } : {}) });
  };

  const proteger = (x: Tarjeta, actorId: string, pr: Proteccion) => {
    const p = estado.personajes.find((y) => y.id === actorId);
    if (!p) return;
    if (pr.hace === 'desvia') {
      const salva = x.lanzamiento.espera?.detalle.find((d) => d.actorId === pr.sobre)?.desvio?.salva;
      if (!salva) return;
      lanzarDados(salva);
      void esperarTirada(salva.id).then(() => {
        const entrada = crearEntrada({ autor: salva.nombre, quien: p.id, tipo: 'tirada', tirada: salva, nota: `${pr.nombre} de ${primerNombre(p.nombre)}: ${total(salva) >= pr.cd! ? 'supera la salvación y el golpe no se desvía' : 'falla la salvación y el golpe se desvía'}` });
        const m = hacerMesa({ tipo: 'responder-ventana', entradaId: x.id, actorId, reaccion: 'protege', protege: { id: pr.id, sobre: pr.sobre, ...(pr.destino ? { destino: pr.destino } : {}) }, entrada });
        if (m) avisar(m, true);
      });
      return;
    }
    tirarProteccion(p, pr, (valor) => {
      const a = pr.sobre === p.id ? '' : ` para proteger a ${primerNombre(actorDe(estado, pr.sobre)?.nombre ?? '')}`;
      const entrada = crearEntrada({ autor: primerNombre(p.nombre), quien: p.id, tipo: 'mensaje', emote: true, texto: `usa ${pr.nombre}${pr.bastion ? '' : ' como reacción'}${a}${pr.umbral ? ` y saca ${valor}: ${valor >= pr.umbral ? 'el golpe falla' : 'el golpe sigue'}` : valor ? ` y resta ${valor} al daño` : ''}` });
      const m = hacerMesa({ tipo: 'responder-ventana', entradaId: x.id, actorId, reaccion: 'protege', protege: { id: pr.id, sobre: pr.sobre, ...(pr.bastion ? { bastion: pr.bastion } : {}) }, entrada, ...(valor ? { valor } : {}) });
      if (m) avisar(m, true);
    });
  };

  const atajo = (x: Tarjeta, actorId: string, a: Atajo, t: Tirada) => {
    const p = estado.personajes.find((y) => y.id === actorId);
    tirarAtajo(a, (ajuste, _n, uso) => {
      const m = hacerMesa({ tipo: 'ajustar-tirada', entradaId: x.id, tiradaId: t.id, ajuste, origen: a.nombre, autor: p ? primerNombre(p.nombre) : 'DM', atajo: uso });
      if (m) avisar(m);
    });
  };

  // Las que cada uno ha dejado en «sola» (AlGusto.tsx) las usa el navegador del Máster, una vez por golpe y persona. Mientras
  // tanto a nadie le sale el aviso; si ya no se puede usar, sale.
  const [fallidas, setFallidas] = useState<ReadonlySet<string>>(() => new Set());
  const solas = useRef(new Set<string>());
  const automaticas = new Map(lista.flatMap((x) => x.w.quienes.flatMap((q) => {
    const k = `${x.id}:${q.actorId}`, a = fallidas.has(k) ? null : automaticaDe(estado, x.lanzamiento, q.actorId);
    return a ? [[k, { x, id: q.actorId, a }] as const] : [];
  })));
  useEffect(() => {
    if (!esDm) return;
    for (const [k, { x, id, a }] of automaticas) {
      if (solas.current.has(k)) continue;
      solas.current.add(k);
      if (a.con === 'reaccion') { if (responder(x, id, a.r)) setFallidas((s) => new Set(s).add(k)); }
      else if (a.con === 'protege') proteger(x, id, a.pr);
      else atajo(x, id, a.a, a.t);
    }
  });

  const mio = (id: string) => esDm || (rol?.tipo === 'jugador' && rol.personajeId === id);
  const filas = lista.flatMap((x) => x.w.quienes.filter((q) => mio(q.actorId) && !x.w.respuestas[q.actorId] && !automaticas.has(`${x.id}:${q.actorId}`)).map((q) => ({ x, q })));

  // Instinctive Charm de 2014 se decide antes de saber si acierta: primero sale solo eso; al decir que no, lo demás
  const [vistas, setVistas] = useState<ReadonlySet<string>>(() => new Set());

  const contra = useContraataques(esDm, mio);
  const sinConcentrar = estado.personajes.flatMap((p) => { const f = mio(p.id) ? concentracionFallada(estado, p.id) : null; return f ? [{ p, f }] : []; });
  if (!filas.length && !contra.cajas.length && !sinConcentrar.length) return contra.dialogo;

  return (
    <>
    <div className="mesa-ventana" role="alertdialog" aria-label="Puedes reaccionar">
      {filas.map(({ x, q }) => {
        // Puede no ser el atacado: un aliado con Protección, Púas plateadas…
        const d = x.w.detalle.find((y) => y.actorId === q.actorId);
        const quien = actorDe(estado, x.w.atacanteId)?.nombre ?? 'Una criatura';
        const p = estado.personajes.find((y) => y.id === q.actorId);
        const resto = Math.max(0, x.w.hasta - ahora);
        const clave = `${x.id}:${q.actorId}`;
        const todas = p ? x.w.detalle.flatMap((g) => proteccionesDe(estado, p.id, g).filter((pr) => modoReaccion(p, pr.id) !== 'nunca').map((pr) => ({ pr, g }))) : [];
        const aCiegas = !vistas.has(clave) && todas.some(({ pr }) => pr.ciega);
        const protege = todas.filter(({ pr }) => !!pr.ciega === aCiegas);
        const reacciones = d && !aCiegas ? q.reacciones.filter((r) => sirve(estado, d, r)) : [];
        // P3: los atajos que pueden hacer fallar cada golpe (Suerte, Destello protector, Palabras cortantes…)
        const atajos = aCiegas ? [] : x.w.detalle.flatMap((g) => {
          const t = tiradaDeAtaque(x.lanzamiento, g.actorId);
          return t ? atajosContraGolpe(estado, q.actorId, g, t).map((a) => ({ a, g, t })) : [];
        });
        // Lo que le queda por decidir al decir que no a ciegas
        const hayMas = (y: typeof x, z: typeof q, g: typeof d) => (!!g && z.reacciones.some((r) => sirve(estado, g, r))) || todas.some(({ pr }) => !pr.ciega)
          || y.w.detalle.some((k) => { const t = tiradaDeAtaque(y.lanzamiento, k.actorId); return !!t && atajosContraGolpe(estado, z.actorId, k, t).length > 0; });
        const dice = (m: string | null) => { if (m) avisar(m); };
        return (
          <section key={`${x.id}:${q.actorId}`} className="mv-caja" style={{ '--resto': `${(resto / ESPERA_MS) * 100}%` } as CSSProperties}>
            <header>
              <IconoAccion tipo="reaccion" tam={22} />
              <h2>{esDm && p ? `${primerNombre(p.nombre)}: ` : ''}{quien} · {x.lanzamiento.nombre}</h2>
              <span className="mv-seg" aria-label={`${Math.ceil(resto / 1000)} segundos`}>{Math.ceil(resto / 1000)}</span>
            </header>
            {aCiegas ? <p className="mv-que">Te ataca. Decide antes de saber si acierta.</p> : d ? (
              <p className="mv-que">
                {d.ataque && <>{d.ataque.total} contra CA {d.ataque.ca ?? '?'} · </>}
                <b>{recibe(d)}</b> de daño
              </p>
            ) : (
              <p className="mv-que">
                {x.w.detalle.filter((g) => recibe(g) > 0).map((g) => `${primerNombre(actorDe(estado, g.actorId)?.nombre ?? '')}: ${g.ataque ? `${g.ataque.total} contra CA ${g.ataque.ca ?? '?'}, ` : ''}${recibe(g)} de daño`).join(' · ')}
              </p>
            )}
            <div className="mv-botones">
              {atajos.map(({ a, g, t }) => (
                <button key={`${a.id}:${g.actorId}`} type="button" className="mv-r mv-atajo" title={a.titulo} onClick={() => atajo(x, q.actorId, a, t)}>
                  <b>{a.etiqueta}</b><small>{g.actorId === q.actorId ? 'puede fallar' : `por ${primerNombre(actorDe(estado, g.actorId)?.nombre ?? '')}`}</small>
                </button>
              ))}
              {reacciones.map((r) => (
                <button key={r} type="button" className="mv-r" onClick={() => dice(responder(x, q.actorId, r))}>
                  <b>{NOMBRE_REACCION[r]}</b><small>{vistaPrevia(estado, d!, r)}</small>
                </button>
              ))}
              {protege.map(({ pr, g }) => (
                <button key={`${pr.id}:${pr.sobre}:${pr.bastion ?? pr.destino ?? ''}`} type="button" className="mv-r" onClick={() => proteger(x, q.actorId, pr)}>
                  <b>{pr.nombre}</b><small>{vistaProteccion(estado, g, pr)}</small>
                </button>
              ))}
              <button type="button" className="mv-nada" onClick={() => (aCiegas && hayMas(x, q, d) ? setVistas((s) => new Set(s).add(clave)) : dice(responder(x, q.actorId, 'nada')))}>Nada</button>
            </div>
            <div className="mv-tiempo" aria-hidden="true" />
          </section>
        );
      })}
      {sinConcentrar.map(({ p, f }) => (
        <section key={f.entradaId} className="mv-caja mv-contra">
          <header>
            <h2>{esDm ? `${primerNombre(p.nombre)} falla la concentración` : 'Fallas la concentración'} en {f.conjuro} ({total(f.tirada)} contra CD {f.cd})</h2>
          </header>
          <BotonesConcentracion personajeId={p.id} f={f} enMesa />
        </section>
      ))}
      {contra.cajas}
    </div>
    {contra.dialogo}
    </>
  );
}

/** Tira los dados de una protección en la mesa, con el estilo de quien protege, y dice lo que resta; sin dados, al momento. */
function useTirarProteccion() {
  const { lanzarDados } = useCofre();
  return (p: Personaje, pr: Proteccion, enviar: (valor: number) => void) => {
    const dados = pr.dados ? parsearFormula(pr.dados) : null;
    if (!dados) { enviar(pr.hace === 'resta' ? valorProteccion(pr, 0) : 0); return; }
    const t = crearTirada({ quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), seleccion: dados.seleccion, modificador: pr.fijo ?? 0, motivo: pr.nombre, sinCritico: true });
    lanzarDados(t);
    void esperarTirada(t.id).then(() => enviar(valorProteccion(pr, total(t) - (pr.fijo ?? 0))));
  };
}

/**
 * Lo que se le puede devolver a quien acaba de atacar (domain/contraataque.ts), con el golpe ya resuelto: Riposte, Sentinel,
 * Wrath of the Storm, Hellish Rebuke… Un clic ataca o usa el rasgo contra él; el conjuro abre su ventana, para elegir el espacio.
 */
function useContraataques(esDm: boolean, mio: (id: string) => boolean): { cajas: ReactNode[]; dialogo: ReactNode } {
  const { estado, usarRasgo, usarHabilidad } = useCofre();
  const avisar = useAvisar();
  const golpear = useAtaqueOportunidad();
  const [vistos, setVistos] = useState<ReadonlySet<string>>(() => new Set());
  const [conjuro, setConjuro] = useState<{ p: Personaje; h: HabilidadPj } | null>(null);
  const reciente = (estado.registro ?? []).find((x) => contestable(x));
  const ahora = useAhora(!!reciente && Date.now() - reciente.fecha < VIGENCIA_CONTRAATAQUE);
  const quitar = (k: string) => setVistos((s) => new Set(s).add(k));
  const cajas = estado.personajes.filter((p) => mio(p.id)).flatMap((p) => {
    const l = contraataquesPendientes(estado, p.id, ahora);
    const k = l.length ? `${l[0].entradaId}:${p.id}` : '';
    return l.length && !vistos.has(k) ? [{ p, l, k }] : [];
  });
  return {
    cajas: cajas.flatMap(({ p, l, k }) => {
      const malo = actorDe(estado, l[0].atacanteId);
      const con = (f: () => void) => () => { quitar(k); f(); };
      const botones = l.flatMap((c) => {
        if (c.clase === 'conjuro') return [{ id: c.id, nombre: c.habilidad.nombre, lema: c.lema, dar: () => { marcarObjetivo(c.atacanteId); setConjuro({ p, h: c.habilidad }); } }];
        if (c.clase === 'arma') {
          return armasContra(estado, p, c).slice(0, 2).map((a) => ({
            id: `${c.id}:${a.objeto.id}`, nombre: c.habilidad.nombre === a.objeto.nombre ? a.objeto.nombre : `${c.habilidad.nombre} · ${a.objeto.nombre}`, lema: c.lema,
            dar: () => { const g = gastoContra(estado, p, c); if (g) usarHabilidad(p.id, g.habilidadId, -g.n); golpear(p, a, c.atacanteId); },
          }));
        }
        const op = recetaDe(estado, p, c.habilidad)?.opciones ?? [];
        return op.filter((o) => o.objetivos === 'enemigo').map((o) => ({
          id: `${c.id}:${o.id}`, nombre: op.length > 1 ? `${c.habilidad.nombre} · ${o.texto}` : c.habilidad.nombre, lema: c.lema,
          dar: () => { const r = usarRasgo({ personajeId: p.id, habilidadId: c.habilidad.id, criaturas: [c.atacanteId], opcion: o.id }); avisar(r.ok ? r.texto : r.motivo, !r.ok); },
        }));
      });
      if (!botones.length) return [];
      return (
        <section key={k} className="mv-caja mv-contra">
          <header>
            <IconoAccion tipo="reaccion" tam={22} />
            <h2>{esDm ? `${primerNombre(p.nombre)} puede contraatacar` : 'Puedes contraatacar'}{malo ? ` a ${malo.nombre}` : ''}</h2>
          </header>
          <div className="mv-botones">
            {botones.map((b) => <button key={b.id} type="button" className="mv-r" onClick={con(b.dar)}><b>{b.nombre}</b><small>{b.lema}</small></button>)}
            <button type="button" className="mv-nada" onClick={() => quitar(k)}>Nada</button>
          </div>
        </section>
      );
    }),
    dialogo: conjuro && <DialogoLanzar p={conjuro.p} h={conjuro.h} onCerrar={() => setConjuro(null)} />,
  };
}
