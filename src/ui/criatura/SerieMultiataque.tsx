// El Ataque múltiple de una criatura, como una sola acción: una tira encima de la barra con lo que le queda (dos garras
// y un mordisco) y cada clic en el mapa hace el siguiente. Se puede cambiar cuál toca, y si solo hay uno al alcance (o
// está marcado con T), un botón los hace todos contra él. No hace falta esperar a los dados: lo que se elige mientras
// ruedan queda en cola. Si alguien puede reaccionar a un golpe, espera a su respuesta.

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { actorDe } from '../../domain/actor';
import { apuntarArma, unicoEnemigoAlAlcance } from '../../domain/apuntar';
import { accionResoluble, datosAccionCriatura, type DatosAccionCriatura } from '../../domain/ataqueCriatura';
import { economiaDe, enTurnoDeCombate } from '../../domain/economia';
import { fichaDeActor } from '../../domain/fichas';
import { hechosEnTurno, serieMultiataque } from '../../domain/serieMultiataque';
import type { Criatura, HabilidadCriatura, Instancia } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useObjetivo } from '../../store/objetivo';
import { UI } from '../iconos';
import { useAvisar } from '../avisos';
import { Icono } from '../piezas';
import { useAccionesCriatura } from '../mesa/accionesCriatura';
import { pedirObjetivo, retirarPeticion } from '../mesa/apuntarMesa';
import { DialogoObjetivos, objetivosA5EnTablero } from './BarraCriatura';
import { IconoCriatura } from './piezasCriatura';

const alcanceDe = (d: DatosAccionCriatura) => d.alcance && {
  ...(d.alcance.cuerpo !== undefined ? { cuerpo: d.alcance.cuerpo } : {}), ...(d.alcance.distancia !== undefined ? { normal: d.alcance.distancia } : {}), ...(d.alcance.largo !== undefined ? { largo: d.alcance.largo } : {}),
};

export function SerieMultiataque({ i, c, multi, onCerrar }: { i: Instancia; c: Criatura; multi: HabilidadCriatura; onCerrar: () => void }) {
  const { estado } = useCofre();
  const avisar = useAvisar();
  const acc = useAccionesCriatura();
  const marcado = useObjetivo();
  const enCombate = enTurnoDeCombate(estado, i.id);
  const deTurno = economiaDe(estado, i.id).multi;
  // Lo que ya tenía hecho de otro acabado, si tiene más de una acción: el nuevo empieza de cero
  const [previo] = useState(() => (enCombate && !hechosEnTurno(estado, i.id).length ? deTurno?.join() : undefined));
  const [sueltos, setSueltos] = useState<string[]>([]);
  const [elegida, setElegida] = useState<string | null>(null);
  const [lista, setLista] = useState<HabilidadCriatura | null>(null);
  const [contra, setContra] = useState<string | null>(null);
  /** Lo que se está tirando, y a quién van los siguientes ya elegidos. */
  const [enCurso, setEnCurso] = useState<string | null>(null);
  const [cola, setCola] = useState<string[]>([]);
  const montada = useRef(true);
  useEffect(() => { montada.current = true; return () => { montada.current = false; }; }, []);

  const hechos = !enCombate ? sueltos : previo !== undefined && previo === deTurno?.join() ? [] : deTurno ?? [];
  // Con los dados rodando ya se ve lo siguiente
  const s = serieMultiataque(estado, i, enCurso ? [...hechos, enCurso] : hechos);
  const esperando = (estado.registro ?? []).some((x) => x.tipo === 'lanzamiento' && x.lanzamiento.criatura === i.id && !!x.lanzamiento.espera);
  const toca = s?.pasos.find((x) => x.h.id === elegida && !x.motivo)?.h ?? s?.toca;
  const d = toca ? datosAccionCriatura(c, toca) : null;
  const escenaId = estado.mesa?.activa;
  const enMapa = !!escenaId && !!fichaDeActor(estado, escenaId, i.id);
  const alc = d ? alcanceDe(d) : undefined;
  const libre = !enCurso && !esperando;
  const faltan = s ? s.total - s.hechas - cola.length : 0;

  const usar = (h: HabilidadCriatura, objetivos: string[], modo?: 'ventaja' | 'desventaja' | null) => {
    const r = acc.usar({ instanciaId: i.id, habilidadId: h.id, objetivos, objetivosA5: objetivosA5EnTablero(estado, i.id, objetivos), ...(modo ? { modo } : {}) });
    if (!r.ok) { avisar(r.motivo, true); setContra(null); setCola([]); return; }
    setElegida(null); setLista(null); setEnCurso(h.id);
    r.tras.catch((e: unknown) => { avisar((e as Error).message, true); setContra(null); setCola([]); })
      .finally(() => { if (!montada.current) return; if (!enCombate) setSueltos((l) => [...l, h.id]); setEnCurso(null); });
  };
  const elegido = (id: string) => { if (libre && toca) usar(toca, [id]); else setCola((l) => [...l, id]); };
  const vivo = useRef({ usar, onCerrar, elegido });
  vivo.current = { usar, onCerrar, elegido };

  // Se cierra sola al acabar, y si pasa el turno
  const turno = estado.encuentro?.turno;
  const [turnoAlEmpezar] = useState(turno);
  const fin = !s || (libre && s.acabada) || turno !== turnoAlEmpezar || motivoCaido(estado, i.id);
  useEffect(() => { if (fin) vivo.current.onCerrar(); }, [fin]);

  // Cada clic en el mapa hace el que toca. Con varios objetivos o sin mapa, la lista de siempre
  const dueno = `multi:${i.id}`;
  const pide = !fin && faltan > 0 && !contra && !lista && d?.objetivos === 1 && accionResoluble(d) && enMapa;
  useEffect(() => {
    if (!pide || !escenaId || !toca) { retirarPeticion(dueno); return; }
    pedirObjetivo({
      dueno, atacanteId: i.id, escenaId, texto: '', elegir: (id) => vivo.current.elegido(id), alDejar: () => vivo.current.onCerrar(),
      ...(alc ? { llega: (id: string) => !apuntarArma(estado, escenaId, i.id, id, alc)?.motivoNo } : {}),
    });
  }, [pide, escenaId, dueno, toca?.id, estado, cola.length, enCurso]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => retirarPeticion(dueno), [dueno]);

  // Los que se eligieron con los dados rodando, uno detrás de otro
  useEffect(() => {
    if (!cola.length || !libre || fin) return;
    const [id, ...resto] = cola;
    setCola(resto);
    if (toca && d?.objetivos === 1 && (actorDe(estado, id)?.pvActual ?? 0) > 0) vivo.current.usar(toca, [id]);
  }, [cola, libre, fin, toca?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // «Todo contra…»: uno detrás de otro, hasta que caiga o no quede nada
  const caido = contra ? (actorDe(estado, contra)?.pvActual ?? 0) <= 0 : false;
  useEffect(() => {
    if (!contra || !libre || fin) return;
    if (caido || !toca || d?.objetivos !== 1) { setContra(null); return; }
    vivo.current.usar(toca, [contra]);
  }, [contra, libre, fin, caido, toca?.id, hechos.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const mesaTv = document.querySelector('.mesa-tv');
  if (!s || fin || !mesaTv) return null;
  const elegir = (h: HabilidadCriatura) => {
    const x = datosAccionCriatura(c, h);
    setContra(null);
    if (!accionResoluble(x)) { usar(h, []); return; }
    setElegida(h.id);
    if (x.objetivos !== 1 || !enMapa) setLista(h);
  };
  const unico = enMapa && d?.objetivos === 1 && libre && !contra
    ? (marcado && marcado !== i.id && fichaDeActor(estado, escenaId!, marcado) && (actorDe(estado, marcado)?.pvActual ?? 0) > 0 ? marcado : alc ? unicoEnemigoAlAlcance(estado, escenaId!, i.id, alc, () => true) : null) : null;
  const que = esperando ? 'Esperando a que respondan al golpe' : contra ? `Contra ${actorDe(estado, contra)?.nombre ?? ''}` : !enMapa || d?.objetivos !== 1 ? `${toca?.nombre ?? ''}: elige a quién` : `${toca?.nombre ?? ''}: elige a quién en el mapa`;
  return createPortal(
    <>
      <section role="dialog" aria-label={`${i.nombre}: Ataque múltiple`} className="lz-tira sm-tira">
        <div className="lz-tira-que">
          <b>{multi.nombre}<span className="lz-tira-n" aria-label={`${s.hechas} hechos de ${s.total}`}>{s.hechas}/{s.total}</span></b>
          <small>{que}{cola.length ? ` (${cola.length} en cola)` : ''}</small>
          {s.conjuros.length > 0 && <small>{s.conjuros.some((x) => !x) ? 'O uno de sus conjuros' : `O ${s.conjuros.join(' o ')}, desde sus conjuros`}</small>}
        </div>
        <div className="sm-pasos" role="radiogroup" aria-label="Qué hace ahora">
          {s.pasos.map((x) => (
            <button key={x.h.id} type="button" role="radio" aria-checked={toca?.id === x.h.id} disabled={!libre || !!x.motivo || !!cola.length} title={x.motivo ?? `${x.h.nombre}${x.opcional ? ' (si quiere: no hace falta para acabar)' : ''}`} className={`sm-paso ${toca?.id === x.h.id ? 'on' : ''} ${x.opcional ? 'opc' : ''}`} onClick={() => elegir(x.h)}>
              <span className="sm-ic" aria-hidden="true"><IconoCriatura c={c} h={x.h} tam={36} />{x.veces > 1 && <b>×{x.veces}</b>}</span>
              <small>{x.h.nombre}</small>
            </button>
          ))}
        </div>
        <div className="lz-tira-bot">
          {unico && <button type="button" className="btn pri peq" onClick={() => setContra(unico)}>{faltan > 1 ? `Los ${faltan} a` : 'A'} {actorDe(estado, unico)?.nombre}</button>}
          {!unico && toca && libre && (!enMapa || d?.objetivos !== 1) && <button type="button" className="btn pri peq" onClick={() => setLista(toca)}>Elegir</button>}
          <button type="button" className="ibtn" aria-label="Dejarlo" title="Dejarlo: lo que quede se puede hacer luego (Esc)" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </div>
      </section>
      {lista && <DialogoObjetivos c={c} i={i} h={lista} onCerrar={() => { setLista(null); setElegida(null); }} onUsar={(ids, modo) => usar(lista, ids, modo)} />}
    </>, mesaTv);
}

/** Si quien ataca cae a mitad (Reprensión infernal, un ataque de respuesta), no sigue. */
const motivoCaido = (e: Parameters<typeof actorDe>[0], id: string) => { const a = actorDe(e, id); return !a || !!a.caido; };
