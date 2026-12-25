// El trozo de movimiento de la barra de mano (M-3, diseno/Movimiento.dc.html §4): en combate, lo que le queda («15 de 30
// pies») con su tira de latón y con qué velocidad se mueve (Andar, Volar…: la ruta del tablero cuenta con esa). Fuera de
// combate, solo la velocidad, como siempre. Las acciones comunes (correr, retirarse, esquivar…) van como iconos en la
// rejilla de la barra, como en BG3 (Empujar y Agarrar, en los huecos de las armas): useAccionesComunes.

import { useEffect, useRef, type CSSProperties } from 'react';
import { accionComun, piesAyuda, adicionalDe, comunesDe, edicionActor, enCombate, type AccionComun, type ExtraComun } from '../../domain/accionesComunes';
import { agarradoPor, agarrados, apresadoPor, cdForcejeo, esForcejeo, motivoForcejeo, prepararForcejeo } from '../../domain/forcejeo';
import { esperarTirada } from '../../dados/espera';
import { actorDe, type Actor } from '../../domain/actor';
import { tiradaDeValor } from '../../domain/ataques';
import { azar, crearTirada, estiloDe, QUIEN_DM, total } from '../../domain/dados';
import { agotadoRecurso, economiaDe, escondido } from '../../domain/economia';
import { aLaVistaDe, valeSigilo } from '../../domain/esconderse';
import { NOMBRE_PRUEBA, tirarPrueba } from '../../domain/pruebasActor';
import { conSol, percepcionAlSol } from '../../domain/sol';
import { hoja } from '../../domain/hoja';
import { levantarse, NOMBRE_VELOCIDAD, restanteDe, velocidadesDe } from '../../domain/movimiento';
import { primerNombre } from '../../domain/reglas';
import { crearEntrada } from '../../domain/registro';
import type { AccionPagada } from '../../domain/tipos';
import { ponerAccionPagada } from '../../store/accionPagada';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Glifo } from '../glifos';
import { fichaComun, glifoComun, useInfoHud, type FichaInfo } from './InfoHud';
import { elegirModo, useModoMovimiento } from './Trazos';
import { useElegirCerca } from './apuntarMesa';
import { costesComun, type CosteBarra } from '../../domain/costesBarra';

/** Una acción común lista para la barra: su icono, sus costes y hacerla (con la adicional si un rasgo lo deja). */
export interface ComunBarra {
  c: AccionComun;
  costes: CosteBarra[];
  /** Ya activa este turno (Retirarse, Esquivar). */
  on: boolean;
  conAdicional: boolean;
  hacer: (adicional: boolean) => void;
  ficha: () => FichaInfo;
}

/** Las acciones comunes de un actor (por su edición), con lo que cuestan y cómo se hacen: gastan la acción y van al registro. */
export function useAccionesComunes(a: Actor | undefined): ComunBarra[] {
  const { estado, hacerMesa, condicionesActor, tirarYAnotar, lanzarDados, rol } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const avisar = useAvisar();
  const elegirCerca = useElegirCerca();
  const vivo = useRef(estado);
  vivo.current = estado;
  // Mientras ruedan sus dados, otro clic no empuja dos veces
  const rodando = useRef(false);
  // La que paga un rasgo suyo se abre sola al usarlo (store/accionPagada.ts)
  const pagada = useRef<(p: AccionPagada) => void>(() => {});
  const deQuien = a?.id;
  useEffect(() => (deQuien ? ponerAccionPagada(deQuien, (p) => pagada.current(p)) : undefined), [deQuien]);
  if (!a) return [];
  const pj = estado.personajes.find((p) => p.id === a.id);
  const eco = economiaDe(estado, a.id);
  const ed = edicionActor(estado, a.id);
  const hj = pj ? hoja(estado, pj) : null;
  // [2024] Empujar y Agarrar: no tira quien lo hace; el otro salva Fuerza o Destreza con CD 8 + FUE + competencia
  const cdAgarre = hj ? cdForcejeo(estado, a.id) : null;
  const oculta = !pj && !!estado.instancias?.find((i) => i.id === a.id)?.oculta;
  /** Empujar, Derribar, Agarrar y Soltarse: sus dados, y quien pierde queda como toca (forcejeo.ts). */
  const forcejear = async (c: AccionComun, objetivoId?: string, pies?: number) => {
    if (!esForcejeo(c.id) || rodando.current) return;
    const r = prepararForcejeo(vivo.current, a.id, c.id, objetivoId, esDm, azar, pies);
    if (!r.ok) { avisar(r.motivo, true); return; }
    const entrada = crearEntrada({ autor: pj ? primerNombre(a.nombre) : 'DM', quien: pj ? pj.id : QUIEN_DM, tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta } as Parameters<typeof crearEntrada>[0]);
    rodando.current = true;
    try {
      r.plan.dados.forEach(lanzarDados);
      await Promise.all(r.plan.dados.map((t) => esperarTirada(t.id)));
      const error = hacerMesa({ tipo: 'accion-comun', actorId: a.id, comun: c.id, entrada, extra: { forcejeo: r.plan } });
      const o = r.plan.tarjeta.objetivos[0];
      avisar(error ?? (o?.pendiente ? `${r.plan.tarjeta.nombre}: le toca resistirse` : `${r.plan.tarjeta.nombre}: ${o?.cambios.join(' · ').toLowerCase()}`), !!error);
    } finally { rodando.current = false; }
  };
  /** Soltar no cuesta nada. Un jugador no puede escribir en la criatura con la acción, pero sí quitarle la condición. */
  const soltar = () => {
    const error = agarrados(vivo.current, a.id).map((id) => condicionesActor(id, { quitar: [agarradoPor(vivo.current, id)!.condicion] })).find(Boolean);
    if (error) avisar(error, true);
  };
  /** Esconderse en combate: su Sigilo y, si vale, escondido (esconderse.ts). */
  const esconder = async (c: AccionComun, adicional: boolean, pagado?: true) => {
    if (rodando.current) return;
    rodando.current = true;
    try {
      const t = tirarPrueba(vivo.current, a.id, 'sigilo', c.nombre, azar);
      if (pj) { if (!(await tirarYAnotar(t))) return; } else { lanzarDados(t); await esperarTirada(t.id); }
      const n = total(t), vale = valeSigilo(vivo.current, a.id, n);
      const entrada = crearEntrada({ autor: pj ? primerNombre(a.nombre) : a.nombre, quien: pj ? pj.id : QUIEN_DM, tipo: 'mensaje', emote: true,
        texto: `${vale ? 'se esconde' : 'intenta esconderse y le ven'}${adicional ? ' (acción adicional)' : ''}`, ...(oculta ? { para: QUIEN_DM } : {}) });
      const error = hacerMesa({ tipo: 'accion-comun', actorId: a.id, comun: c.id, ...(adicional ? { adicional: true } : {}), entrada, ...(vale || pagado ? { extra: { ...(vale ? { escondido: { total: n, desde: Date.now() } } : {}), ...(pagado ? { pagado } : {}) } } : {}) });
      // Con la visión encendida, quién le tiene a la vista: la mesa decide si de verdad puede esconderse
      const vistos = vale && !error ? aLaVistaDe(vivo.current, a.id, { esDm }).map((id) => actorDe(vivo.current, id)?.nombre ?? '').filter(Boolean) : [];
      const aviso = vistos.length ? ` · ${vistos.length === 1 ? 'le ve' : 'le ven'} ${vistos.join(', ')}: lo decide la mesa` : '';
      avisar(error ?? (vale ? `${primerNombre(a.nombre)} se esconde (Sigilo ${n})${aviso}` : `${primerNombre(a.nombre)} no lo consigue (Sigilo ${n}, hacía falta 15)`), !!error);
    } finally { rodando.current = false; }
  };
  /** Contra quién va; las de una criatura escondida se quedan en el texto para el Máster, como siempre. */
  const hacer = (c: AccionComun, adicional: boolean, pagada?: AccionPagada) => {
    if (c.id === 'soltarse') { void forcejear(c); return; }
    if (c.id === 'esconderse' && enCombate(estado, a.id)) { void esconder(c, adicional, pagada && true); return; }
    if (c.id === 'soltar' && !esDm) { soltar(); return; }
    if (!oculta && (c.ataque || (c.id === 'ayudar' && enCombate(estado, a.id)))) {
      const r = elegirCerca(a.id, c.ataque ? `${c.nombre}: ¿a quién?` : '¿Contra quién ayudas?', (id) => {
        if (c.ataque) void forcejear(c, id, pagada?.pies);
        else anunciar(c, adicional, { ayuda: { id: crypto.randomUUID().slice(0, 8), objetivo: id } });
      }, (id) => c.id === 'ayudar' || !esForcejeo(c.id) || !motivoForcejeo(vivo.current, a.id, id, c.id), c.id === 'ayudar' ? piesAyuda(estado, a.id) : undefined);
      if (r === 'elegido') return;
      if (r === 'nadie' && c.ataque) { avisar('No hay ningún enemigo a 5 pies', true); return; }
    }
    anunciar(c, adicional);
  };
  const anunciar = (c: AccionComun, adicional: boolean, extra?: ExtraComun) => {
    const base = c.texto.charAt(0).toLowerCase() + c.texto.slice(1);
    const contra = extra?.ayuda && actorDe(vivo.current, extra.ayuda.objetivo)?.nombre;
    const verbo = contra ? `ayuda contra ${contra}: el próximo ataque de un aliado contra él tiene ventaja.` : c.ataque && ed === '2024'
      ? `${base.replace(/\.? *Sustituye.*$/, '')}: salvación de Fuerza o Destreza${cdAgarre !== null ? ` CD ${cdAgarre}` : ''} (elige quien la recibe).`
      : base;
    const entrada = crearEntrada({
      autor: primerNombre(a.nombre), quien: pj ? pj.id : QUIEN_DM, tipo: 'mensaje', emote: true,
      texto: `${verbo}${adicional ? ' (acción adicional)' : ''}`, ...(oculta ? { para: QUIEN_DM } : {}),
    });
    if (hacerMesa({ tipo: 'accion-comun', actorId: a.id, comun: c.id, ...(adicional ? { adicional: true } : {}), entrada, ...(extra ? { extra } : {}) })) return;
    // La prueba que toca (Sigilo, Atletismo), con el bono de su hoja
    if (c.tirada && pj && hj && !(c.ataque && ed === '2024')) {
      // Con su ventaja, sus dados y, al buscar a pleno sol, la desventaja de quien es sensible (sol.ts)
      const v = conSol(hj.habilidades[c.tirada], c.tirada === 'percepcion' ? percepcionAlSol(vivo.current, pj.id) : null);
      void tirarYAnotar(crearTirada({ quien: pj.id, nombre: primerNombre(pj.nombre), estilo: estiloDe(pj), ...tiradaDeValor(v, c.nombre), sinCritico: true }));
    }
  };
  pagada.current = (p) => hacer(accionComun(p.comun)!, false, p);
  const presa = agarradoPor(estado, a.id), tiene = agarrados(estado, a.id);
  const sueltas = [...(presa || apresadoPor(estado, a.id) ? ['soltarse'] : []), ...(tiene.length ? ['soltar'] : []), ...(escondido(estado, a.id) ? ['dejarse-ver'] : []), ...(eco.preparada && !agotadoRecurso(estado, a.id, 'reaccion') ? ['hacer-preparada'] : [])].map((id) => accionComun(id)!);
  return [...comunesDe(estado, a.id), ...sueltas].map((c) => {
    const conAdicional = adicionalDe(estado, a.id, c.id);
    return {
      c, conAdicional,
      costes: costesComun(estado, a.id, c),
      on: (c.id === 'retirarse' && !!eco.retirado) || (c.id === 'esquivar' && !!eco.esquivando) || (c.id === 'ayudar' && !!eco.ayuda) || (c.id === 'esconderse' && escondido(estado, a.id)) || (c.id === 'preparar' && !!eco.preparada),
      hacer: (adicional) => hacer(c, adicional),
      ficha: () => fichaComun(c, { adicional: conAdicional, edicion: ed }),
    };
  });
}

/** El icono de BG3 de una acción común (el dibujo propio si el juego no la tiene, como Esquivar). */
export const IconoComun = ({ c, tam }: { c: AccionComun; tam: number }) => <Glifo id={glifoComun(c.id).glifo} color={glifoComun(c.id).color} tam={tam} />;

export function MovimientoBarra({ a }: { a: Actor }) {
  const { estado, moverseActor, condicionesActor } = useCofre();
  const avisar = useAvisar();
  const modo = useModoMovimiento(estado, a.id);
  const info = useInfoHud();
  const comunes = useAccionesComunes(a);
  if (!enCombate(estado, a.id)) return null;
  const vels = velocidadesDe(estado, a.id);
  const r = restanteDe(estado, a.id, modo);
  const eco = economiaDe(estado, a.id);
  const base = vels.find((v) => v.modo === modo)?.pies ?? 0;
  const pct = (n: number) => `${r.velocidad ? Math.max(0, Math.min(100, (n / r.velocidad) * 100)) : 0}%`;

  const preso = apresadoPor(estado, a.id);
  const presa = agarradoPor(estado, a.id), tiene = agarrados(estado, a.id);
  const pulsar = (id: string) => comunes.find((x) => x.c.id === id)?.hacer(false);
  const suelo = levantarse(estado, a.id, modo);
  const enPie = () => {
    if (!suelo || suelo.motivo) return;
    const error = moverseActor(a.id, r.gastado + suelo.pies) ?? condicionesActor(a.id, { quitar: suelo.quitar });
    if (error) avisar(error, true);
  };

  return (
    <div className="bm-mov">
      <div className="bm-mov-cab">
        <span className="bm-mov-tit">Movimiento</span>
        <span className="bm-mov-num" aria-label={`Le quedan ${r.queda} de ${r.velocidad} pies`}
          {...info(() => ({ nombre: 'Movimiento', categoria: 'Este turno', tono: 'neutro', titular: `${r.queda} de ${r.velocidad} pies`, lineas: [`Velocidad ${base} pies`, ...(eco.carreras ? [`Ha corrido ${eco.carreras === 1 ? 'una vez' : `${eco.carreras} veces`}`] : []), `Lleva ${r.gastado} pies`] }), 'arriba')}>
          <b>{r.queda}</b> de {r.velocidad} pies
        </span>
      </div>
      <div className="bm-tira" role="meter" aria-label="Movimiento que le queda" aria-valuemin={0} aria-valuemax={r.velocidad} aria-valuenow={r.queda}>
        <i className="gastado" style={{ width: pct(Math.min(r.gastado, r.velocidad)) } as CSSProperties} />
        <i className="queda" style={{ left: pct(Math.min(r.gastado, base)), width: pct(Math.max(0, base - r.gastado)) } as CSSProperties} />
        {r.velocidad > base && <i className="doble" style={{ left: pct(Math.max(base, r.gastado)), width: pct(Math.max(0, r.velocidad - Math.max(base, r.gastado))) } as CSSProperties} />}
      </div>
      {vels.length > 1 && (
        <div className="bm-velos" role="radiogroup" aria-label="Con qué se mueve">
          {vels.map((v) => (
            <button key={v.modo} type="button" role="radio" aria-checked={modo === v.modo} className={modo === v.modo ? 'on' : ''} onClick={() => elegirModo(a.id, v.modo)}>
              {NOMBRE_VELOCIDAD[v.modo]} {v.pies}
            </button>
          ))}
        </div>
      )}
      {suelo && (
        <button type="button" className="bm-levanta" disabled={!!suelo.motivo} onClick={enPie}
          title={suelo.motivo ?? 'Dejar de estar derribado. Sin levantarse, moverse cuesta el doble'}>Levantarse · {suelo.pies} pies</button>
      )}
      {presa && (
        <button type="button" className="bm-levanta" onClick={() => pulsar('soltarse')}
          title={`Gasta la acción y tira contra ${presa.origen ? actorDe(estado, presa.origen)?.nombre : 'quien le agarra'}`}>Soltarse · acción</button>
      )}
      {!presa && preso && (
        <button type="button" className="bm-levanta" onClick={() => pulsar('soltarse')}
          title={preso.zafar.pruebas.length ? `Gasta la acción y tira ${preso.zafar.pruebas.map((x) => NOMBRE_PRUEBA[x]).join(' o ')} contra CD ${preso.zafar.cd}` : 'Gasta la acción, sin tirar'}>Librarse{preso.fuente ? ` de ${preso.fuente}` : ''} · acción</button>
      )}
      {tiene.length > 0 && (
        <button type="button" className="bm-levanta" onClick={() => pulsar('soltar')} title="No cuesta nada">Soltar a {tiene.map((id) => actorDe(estado, id)?.nombre).join(' y ')}</button>
      )}
      {eco.preparada && !agotadoRecurso(estado, a.id, 'reaccion') && (
        <button type="button" className="bm-levanta" onClick={() => pulsar('hacer-preparada')} title="Ha pasado lo que esperaba. Si es atacar, un conjuro o un objeto, úsalo directamente: gasta la reacción solo">Hacer lo preparado · reacción</button>
      )}
      {escondido(estado, a.id) && (
        <button type="button" className="bm-levanta" onClick={() => pulsar('dejarse-ver')} title="Ataca con ventaja y le atacan con desventaja, hasta que ataque o lance un conjuro. Si le ven, púlsalo">Escondido · dejarse ver</button>
      )}
      {(eco.retirado || eco.esquivando || eco.ayuda) && (
        <div className="bm-mov-estado">{[eco.retirado && 'Retirado', eco.esquivando && 'Esquivando', eco.ayuda && `Ayuda contra ${actorDe(estado, eco.ayuda.objetivo)?.nombre ?? '…'}`].filter(Boolean).join(' · ')}</div>
      )}
    </div>
  );
}
