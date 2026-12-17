// El trozo de movimiento de la barra de mano (M-3, diseno/Movimiento.dc.html §4): en combate, lo que le queda («15 de 30
// pies») con su tira de latón y con qué velocidad se mueve (Andar, Volar…: la ruta del tablero cuenta con esa). Fuera de
// combate, solo la velocidad, como siempre. Las acciones comunes (correr, retirarse, esquivar…) van como iconos en la
// rejilla de la barra, como en BG3 (Empujar y Agarrar, en los huecos de las armas): useAccionesComunes.

import type { CSSProperties } from 'react';
import { adicionalDe, comunesDe, edicionActor, enCombate, type AccionComun } from '../../domain/accionesComunes';
import { modificador } from '../../domain/reglas';
import type { Actor } from '../../domain/actor';
import { crearTirada, CASEROS, estiloDe, parsearFormula, QUIEN_DM } from '../../domain/dados';
import { economiaDe } from '../../domain/economia';
import { hoja } from '../../domain/hoja';
import { levantarse, NOMBRE_VELOCIDAD, restanteDe, velocidadesDe } from '../../domain/movimiento';
import { primerNombre } from '../../domain/reglas';
import { crearEntrada } from '../../domain/registro';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Glifo } from '../glifos';
import { fichaComun, glifoComun, useInfoHud, type FichaInfo } from './InfoHud';
import { elegirModo, useModoMovimiento } from './Trazos';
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
  const { estado, hacerMesa, tirarYAnotar } = useCofre();
  if (!a) return [];
  const pj = estado.personajes.find((p) => p.id === a.id);
  const eco = economiaDe(estado, a.id);
  const ed = edicionActor(estado, a.id);
  const hj = pj ? hoja(estado, pj) : null;
  // [2024] Empujar y Agarrar: no tira quien lo hace; el otro salva Fuerza o Destreza con CD 8 + FUE + competencia
  const cdAgarre = hj ? 8 + modificador(hj.car.fue.total) + hj.competencia.total : null;
  const hacer = (c: AccionComun, adicional: boolean) => {
    const base = c.texto.charAt(0).toLowerCase() + c.texto.slice(1);
    const verbo = c.ataque && ed === '2024'
      ? `${base.replace(/\.? *Sustituye.*$/, '')}: salvación de Fuerza o Destreza${cdAgarre !== null ? ` CD ${cdAgarre}` : ''} (elige quien la recibe).`
      : base;
    const oculta = !pj && !!estado.instancias?.find((i) => i.id === a.id)?.oculta;
    const entrada = crearEntrada({
      autor: primerNombre(a.nombre), quien: pj ? pj.id : QUIEN_DM, tipo: 'mensaje', emote: true,
      texto: `${verbo}${adicional ? ' (acción adicional)' : ''}`, ...(oculta ? { para: QUIEN_DM } : {}),
    });
    if (hacerMesa({ tipo: 'accion-comun', actorId: a.id, comun: c.id, ...(adicional ? { adicional: true } : {}), entrada })) return;
    // La prueba que toca (Sigilo, Atletismo), con el bono de su hoja
    if (c.tirada && pj && hj && !(c.ataque && ed === '2024')) {
      const bono = hj.habilidades[c.tirada].total;
      const f = parsearFormula(`1d20${bono >= 0 ? '+' : ''}${bono}`, CASEROS);
      if (f) void tirarYAnotar(crearTirada({ quien: pj.id, nombre: primerNombre(pj.nombre), estilo: estiloDe(pj), seleccion: f.seleccion, modificador: f.modificador, motivo: c.nombre }));
    }
  };
  return comunesDe(estado, a.id).map((c) => {
    const conAdicional = adicionalDe(estado, a.id, c.id);
    return {
      c, conAdicional,
      costes: costesComun(estado, a.id, c),
      on: (c.id === 'retirarse' && !!eco.retirado) || (c.id === 'esquivar' && !!eco.esquivando),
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
  const modo = useModoMovimiento(a.id);
  const info = useInfoHud();
  if (!enCombate(estado, a.id)) return null;
  const vels = velocidadesDe(estado, a.id);
  const r = restanteDe(estado, a.id, modo);
  const eco = economiaDe(estado, a.id);
  const base = vels.find((v) => v.modo === modo)?.pies ?? 0;
  const pct = (n: number) => `${r.velocidad ? Math.max(0, Math.min(100, (n / r.velocidad) * 100)) : 0}%`;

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
      {(eco.retirado || eco.esquivando) && (
        <div className="bm-mov-estado">{[eco.retirado && 'Retirado', eco.esquivando && 'Esquivando'].filter(Boolean).join(' · ')}</div>
      )}
    </div>
  );
}
