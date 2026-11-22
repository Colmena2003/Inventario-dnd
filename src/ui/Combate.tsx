// Combate (herramienta «combate», docs/vtt/ANALISIS.md A3.1): la party y las criaturas que el DM saca del bestiario,
// cada una con sus PV («Goblin 1», «Goblin 2»). Desde aquí se aplica daño (con su tipo: resistencias e inmunidades
// cuentan solas), curación y condiciones a cualquiera. El DM mete, esconde y saca criaturas; los jugadores no ven los
// PV de las criaturas, solo cómo están (Ilesa, Herida, Ensangrentada, Derrotada), ni las escondidas. A la izquierda,
// la iniciativa y los turnos (Iniciativa.tsx): la carta de quien tiene el turno brilla.

import { useCallback, useRef, useState } from 'react';
import { actorDe, claveCondicion, type Actor, type Defensa } from '../domain/actor';
import { ABREV_CAR } from '../domain/catalogo';
import { condicionDe, DEF_CONDICIONES, defCondicion, type IdCondicion } from '../domain/condiciones';
import { dadosGolpe, INSTANCIAS_MAX, mediaPv, type ModoPv } from '../domain/encuentro';
import type { Caracteristica, DetalleCondicion, Duracion, Estado, Instancia } from '../domain/tipos';
import { RONDA, textoDuracion } from '../domain/uso';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { IconoCondicion } from './IconoCondicion';
import { Iniciativa } from './Iniciativa';
import { PanelMonstruo } from './Monstruo';
import { alternarObjetivo, useObjetivo } from '../store/objetivo';
import { Dificultad } from './Dificultad';
import { ICONOS, UI } from './iconos';
import { useCerrarFuera } from './Menu';
import { Esquinas, Icono, iniciales } from './piezas';

/** [5e] Tipos de daño, con la clave que entiende actor.ts. */
export const TIPOS_DANO: [string, string][] = [
  ['', 'Sin tipo'], ['contundente', 'Contundente'], ['cortante', 'Cortante'], ['perforante', 'Perforante'], ['fuego', 'Fuego'],
  ['frio', 'Frío'], ['acido', 'Ácido'], ['relampago', 'Relámpago'], ['trueno', 'Trueno'], ['veneno', 'Veneno'],
  ['necrotico', 'Necrótico'], ['radiante', 'Radiante'], ['psiquico', 'Psíquico'], ['fuerza', 'Fuerza'],
];

/** Lo que ve un jugador de los PV de una criatura (como la «sangre» de Foundry y Roll20). */
export function estadoVida(pv: number, max: number): { texto: string; clase: string } {
  if (pv <= 0) return { texto: 'Derrotada', clase: 'derrotada' };
  if (pv >= max) return { texto: 'Ilesa', clase: 'ilesa' };
  if (pv * 2 > max) return { texto: 'Herida', clase: 'herida' };
  return { texto: 'Ensangrentada', clase: 'ensangrentada' };
}

const TEXTO_DEFENSA: Record<Exclude<Defensa, null>, string> = { inmune: 'es inmune', resistente: 'resiste', vulnerable: 'es vulnerable' };

export function Combate() {
  const { estado, rol, retirarDerrotadas } = useCofre();
  const esDm = rol?.tipo === 'dm';
  const [meter, setMeter] = useState(false);
  const party = estado.personajes.map((p) => actorDe(estado, p.id)!).filter(Boolean);
  // Con tablas, el servidor ya no le manda las escondidas a un jugador; sin él, se quitan aquí
  const instancias = (estado.instancias ?? []).filter((i) => esDm || !i.oculta);
  const criaturas = instancias.map((i) => ({ i, a: actorDe(estado, i.id)! })).filter((x) => x.a);
  const derrotadas = instancias.filter((i) => i.pvActual <= 0).length;
  const turno = estado.encuentro?.activo ? estado.encuentro.turno : null;

  return (
    <main className="encuentro">
      <header className="panel bib-cab">
        <Esquinas />
        <div className="bib-titulo">
          <Icono d={ICONOS.sword} />
          <div>
            <h1>Combate</h1>
            <span>{party.length} {party.length === 1 ? 'personaje' : 'personajes'} · {criaturas.length} {criaturas.length === 1 ? 'criatura' : 'criaturas'}{derrotadas ? ` · ${derrotadas} derrotadas` : ''}</span>
          </div>
        </div>
        {esDm && (
          <div className="bib-filtros">
            <Dificultad />
            {derrotadas > 0 && (
              <button type="button" className="btn sec en-btn" onClick={() => retirarDerrotadas()}>
                <Icono d={UI.calavera} />Retirar derrotadas ({derrotadas})
              </button>
            )}
            <button type="button" className="btn pri en-btn" onClick={() => setMeter(true)} disabled={!(estado.bestiario ?? []).length}
              title={(estado.bestiario ?? []).length ? undefined : 'Apunta antes alguna criatura en el bestiario'}>
              <Icono d={UI.mas} />Meter criaturas
            </button>
          </div>
        )}
      </header>

      <div className="en-cuerpo">
        <Iniciativa />
        <section className="en-grupo" aria-label="La party">
          <h2>La party</h2>
          {party.length ? (
            <ul className="en-lista">{party.map((a) => <li key={a.id}><Combatiente a={a} turno={turno === a.id} /></li>)}</ul>
          ) : <p className="en-vacio">Aún no hay personajes.</p>}
        </section>
        <section className="en-grupo" aria-label="Criaturas">
          <h2>Criaturas</h2>
          {criaturas.length ? (
            <ul className="en-lista">{criaturas.map(({ i, a }) => <li key={i.id}><Combatiente a={a} instancia={i} turno={turno === a.id} /></li>)}</ul>
          ) : (
            <p className="en-vacio">
              {esDm ? 'No hay ninguna criatura en el combate. Pulsa «Meter criaturas» para sacarlas del bestiario.' : 'No hay criaturas a la vista.'}
            </p>
          )}
        </section>
      </div>

      {meter && <MeterCriaturas onCerrar={() => setMeter(false)} />}
    </main>
  );
}

function Combatiente({ a, instancia, turno }: { a: Actor; instancia?: Instancia; turno?: boolean }) {
  const { estado, rol, cambiarPvActor, condicionesActor, editarInstancia, quitarInstancias } = useCofre();
  const avisar = useAvisar();
  const esDm = rol?.tipo === 'dm';
  const puede = !!rol && rol.tipo !== 'espectador';
  const [n, setN] = useState('');
  const [tipo, setTipo] = useState('');
  const [bloque, setBloque] = useState(false);
  const objetivo = useObjetivo();
  const verPv = !instancia || esDm;
  const vida = estadoVida(a.pvActual, a.pvMax);
  const pct = Math.max(0, Math.min(100, Math.round((a.pvActual / Math.max(1, a.pvMax)) * 100)));
  const ids = [...new Set(a.condiciones.map(condicionDe).filter((x): x is IdCondicion => !!x))];
  const otras = a.condiciones.filter((c) => !condicionDe(c));

  const aplicar = (signo: -1 | 1) => {
    const v = Math.floor(Number(n));
    if (!(v > 0)) { avisar('Escribe cuántos PV', true); return; }
    const r = cambiarPvActor(a.id, signo * v, signo < 0 ? tipo || undefined : undefined);
    if (!r.ok) return;
    setN('');
    if (signo > 0) avisar(`${a.nombre} recupera ${v} PV`);
    else if (r.defensa) avisar(`${a.nombre} ${TEXTO_DEFENSA[r.defensa]}: recibe ${r.dano} de daño`);
    else avisar(`${a.nombre} recibe ${r.dano} de daño`);
  };

  return (
    <article className={`en-carta ${a.tipo} ${a.caido ? 'caido' : ''} ${instancia?.oculta ? 'oculta' : ''} ${turno ? 'turno' : ''} ${objetivo === a.id ? 'objetivo' : ''}`} aria-current={turno ? 'true' : undefined}>
      <div className="en-cab">
        <span className="en-retrato" aria-hidden="true">
          {a.imagenUrl ? <img src={a.imagenUrl} alt="" /> : a.tipo === 'criatura' ? <Icono d={UI.calavera} /> : <b>{iniciales(a.nombre)}</b>}
        </span>
        <div className="en-nombre">
          {esDm && instancia ? (
            <button type="button" className="en-nombre-btn" title="Ver su bloque de estadísticas" onClick={() => setBloque(true)}>{a.nombre}</button>
          ) : <b title={a.nombre}>{a.nombre}</b>}
          <span>
            {a.tipo === 'criatura' ? [a.plantilla?.tipo, a.plantilla?.desafio && `VD ${a.plantilla.desafio}`].filter(Boolean).join(' · ') || 'Criatura' : 'Personaje'}
            {instancia?.oculta && <i className="en-oculta"><Icono d={UI.ojo} size={13} />Escondida</i>}
          </span>
        </div>
        {puede && (
          <button type="button" className={`en-diana ${objetivo === a.id ? 'on' : ''}`} aria-pressed={objetivo === a.id}
            aria-label={objetivo === a.id ? `Dejar de apuntar a ${a.nombre}` : `Apuntar a ${a.nombre}`} title={objetivo === a.id ? 'Tu objetivo: tus ataques van contra él' : 'Marcar como tu objetivo'}
            onClick={() => alternarObjetivo(a.id)}>
            <Icono d={UI.radar} size={16} />
          </button>
        )}
        <span className="en-ca" title="Clase de armadura"><Icono d={UI.escudoCa} size={16} /><b>{a.ca ?? '?'}</b></span>
      </div>

      <div className={`en-vida ${vida.clase}`}>
        {verPv ? (
          <>
            <div className="en-barra" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>
            <span className="en-pv"><b>{a.pvActual}</b>/{a.pvMax}{a.pvTemporales ? <i> +{a.pvTemporales} temp.</i> : null}</span>
          </>
        ) : (
          <span className="en-estado">{vida.texto}</span>
        )}
      </div>

      <div className="en-conds">
        {ids.map((id) => (
          <button key={id} type="button" className="en-cond" disabled={!puede}
            title={`${defCondicion(id).nombre}${textoDetalle(estado, a.detalleCondiciones[claveCondicion(a.condiciones.find((c) => condicionDe(c) === id) ?? '')])}${puede ? ' · clic: quitar' : ''}`}
            onClick={() => condicionesActor(a.id, { quitar: a.condiciones.filter((c) => condicionDe(c) === id) })}>
            <IconoCondicion id={id} tam={22} />
          </button>
        ))}
        {otras.map((c) => (
          <button key={c} type="button" className="chip en-cond-txt" disabled={!puede} title={puede ? 'Clic: quitar' : undefined} onClick={() => condicionesActor(a.id, { quitar: [c] })}>{c}</button>
        ))}
        {puede && <ElegirCondicion actor={a} />}
      </div>

      {puede && (
        <div className="en-acc">
          <input type="number" min={1} inputMode="numeric" placeholder="PV" aria-label={`PV para ${a.nombre}`} value={n}
            onChange={(e) => setN(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') aplicar(-1); }} />
          <select aria-label="Tipo de daño" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            {TIPOS_DANO.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
          <button type="button" className="pbtn en-dano" onClick={() => aplicar(-1)}>Daño</button>
          <button type="button" className="pbtn en-cura" onClick={() => aplicar(1)}>Curar</button>
          {esDm && instancia && (
            <>
              <button type="button" className="ibtn" aria-label={`Bloque de ${a.nombre}`} title="Su bloque: atacar, salvaciones, legendarias" onClick={() => setBloque(true)}>
                <Icono d={UI.lupa} />
              </button>
              <button type="button" className="ibtn" aria-label={instancia.oculta ? 'Mostrar a la party' : 'Esconder de la party'} title={instancia.oculta ? 'Mostrar a la party' : 'Esconder de la party'}
                aria-pressed={!!instancia.oculta} onClick={() => editarInstancia(instancia.id, { oculta: !instancia.oculta })}>
                <Icono d={UI.ojo} />
              </button>
              <button type="button" className="ibtn" aria-label={`Sacar a ${a.nombre} del combate`} title="Sacar del combate" onClick={() => quitarInstancias([instancia.id])}>
                <Icono d={UI.papelera} />
              </button>
            </>
          )}
        </div>
      )}
      {bloque && instancia && <PanelMonstruo instancia={instancia} onCerrar={() => setBloque(false)} />}
    </article>
  );
}

type DuracionCond = 'sin' | 'rondas' | 'inicio' | 'fin' | 'finDe';

function ElegirCondicion({ actor }: { actor: Actor }) {
  const { estado, condicionesActor } = useCofre();
  const [abierto, setAbierto] = useState(false);
  const [dur, setDur] = useState<DuracionCond>('sin');
  const [rondas, setRondas] = useState(10);
  const [salva, setSalva] = useState(false);
  const [car, setCar] = useState<Caracteristica>('sab');
  const [cd, setCd] = useState(13);
  const [cuando, setCuando] = useState<'inicio' | 'fin'>('fin');
  const ancla = useRef<HTMLSpanElement>(null);
  const cerrar = useCallback(() => setAbierto(false), []);
  useCerrarFuera(ancla, abierto, cerrar);
  const tiene = (id: IdCondicion) => actor.condiciones.some((c) => condicionDe(c) === id);
  // «Hasta el final del próximo turno de» quien tiene el turno (Golpe aturdidor: el del monje)
  const enTurno = estado.encuentro?.activo && estado.encuentro.turno !== actor.id ? estado.encuentro.turno : null;
  const nombreTurno = enTurno ? actorDe(estado, enTurno)?.nombre : undefined;
  const duracion = (): Duracion | undefined => {
    if (dur === 'rondas') return { tipo: 'tiempo', segundos: Math.max(1, rondas) * RONDA };
    if (dur === 'inicio' || dur === 'fin') return { tipo: 'turno', momento: dur };
    if (dur === 'finDe' && enTurno) return { tipo: 'turno', momento: 'fin', de: enTurno };
    return undefined;
  };
  const poner = (nombre: string) => {
    const d = duracion();
    condicionesActor(actor.id, { anadir: [nombre], ...(d ? { duracion: d } : {}), ...(salva ? { salvacion: { car, cd: Math.max(1, cd), cuando } } : {}) });
  };
  return (
    <span ref={ancla} className="en-cond-ancla">
      <button type="button" className="ibtn" aria-label={`Condiciones de ${actor.nombre}`} title="Poner o quitar condiciones" aria-expanded={abierto} onClick={() => setAbierto((x) => !x)}>
        <Icono d={UI.mas} />
      </button>
      {abierto && (
        <div className="panel en-cond-panel" role="dialog" aria-label={`Condiciones de ${actor.nombre}`}>
          {DEF_CONDICIONES.map((c) => (
            <button key={c.id} type="button" className={`chip chip-cond ${tiene(c.id) ? 'on' : ''}`} aria-pressed={tiene(c.id)}
              onClick={() => (tiene(c.id) ? condicionesActor(actor.id, { quitar: actor.condiciones.filter((x) => condicionDe(x) === c.id) }) : poner(c.nombre))}>
              <IconoCondicion id={c.id} tam={18} />{c.nombre}
            </button>
          ))}
          <div className="en-cond-opc">
            <label>
              <span>Dura</span>
              <select value={dur} onChange={(e) => setDur(e.target.value as DuracionCond)}>
                <option value="sin">hasta quitarla</option>
                <option value="rondas">unas rondas</option>
                <option value="inicio">hasta el inicio de su próximo turno</option>
                <option value="fin">hasta el final de su próximo turno</option>
                {nombreTurno && <option value="finDe">hasta el final del próximo turno de {nombreTurno}</option>}
              </select>
              {dur === 'rondas' && (
                <input type="number" min={1} max={600} value={rondas} aria-label="Rondas" onChange={(e) => setRondas(Math.floor(Number(e.target.value)) || 1)} />
              )}
            </label>
            <label className="en-check">
              <input type="checkbox" checked={salva} onChange={(e) => setSalva(e.target.checked)} />
              Repite la salvación
            </label>
            {salva && (
              <label>
                <select value={car} aria-label="Característica" onChange={(e) => setCar(e.target.value as Caracteristica)}>
                  {(Object.keys(ABREV_CAR) as Caracteristica[]).map((k) => <option key={k} value={k}>{ABREV_CAR[k]}</option>)}
                </select>
                <span>CD</span>
                <input type="number" min={1} max={40} value={cd} aria-label="CD" onChange={(e) => setCd(Math.floor(Number(e.target.value)) || 10)} />
                <select value={cuando} aria-label="Cuándo" onChange={(e) => setCuando(e.target.value as 'inicio' | 'fin')}>
                  <option value="fin">al final de su turno</option>
                  <option value="inicio">al inicio de su turno</option>
                </select>
              </label>
            )}
            <small>Se aplica a las condiciones que pongas ahora.</small>
          </div>
        </div>
      )}
    </span>
  );
}

/** Lo que se sabe de una condición puesta: cuánto dura y qué salvación repite. */
function textoDetalle(estado: Estado, d: DetalleCondicion | undefined): string {
  if (!d) return '';
  const partes = [
    d.duracion && textoDuracion(d.duracion, (id) => actorDe(estado, id)?.nombre),
    d.salvacion && `salvación de ${ABREV_CAR[d.salvacion.car]} CD ${d.salvacion.cd} ${d.salvacion.cuando === 'inicio' ? 'al empezar' : 'al acabar'} su turno`,
  ].filter(Boolean);
  return partes.length ? ` (${partes.join('; ')})` : '';
}

function MeterCriaturas({ onCerrar }: { onCerrar: () => void }) {
  const { estado, meterCriaturas } = useCofre();
  const avisar = useAvisar();
  useEscape(onCerrar);
  const lista = [...(estado.bestiario ?? [])].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const [id, setId] = useState(lista[0]?.id ?? '');
  const [cantidad, setCantidad] = useState(1);
  const [modo, setModo] = useState<ModoPv>('media');
  const [oculta, setOculta] = useState(false);
  const c = lista.find((x) => x.id === id);
  const dados = dadosGolpe(c?.pvDados);
  const fijos = c?.pv ?? (c?.pvDados ? mediaPv(c.pvDados) : null);

  const meter = () => {
    const m = meterCriaturas(id, cantidad, { modo, oculta });
    if (m) return;
    avisar(`${cantidad === 1 ? 'Entra' : 'Entran'} ${cantidad} × ${c?.nombre} en el combate`);
    onCerrar();
  };

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="en-meter-t" className="panel dialogo en-meter">
        <Esquinas />
        <header><h2 id="en-meter-t">Meter criaturas</h2><p>Cada una entra con sus propios PV.</p></header>
        <label className="en-campo">
          <span>Criatura del bestiario</span>
          <select value={id} onChange={(e) => setId(e.target.value)}>
            {lista.map((x) => <option key={x.id} value={x.id}>{x.nombre}{x.desafio ? ` (VD ${x.desafio})` : ''}</option>)}
          </select>
        </label>
        <label className="en-campo">
          <span>Cuántas</span>
          <span className="en-cuantas">
            <button type="button" className="ibtn" aria-label="Una menos" disabled={cantidad <= 1} onClick={() => setCantidad((x) => Math.max(1, x - 1))}><Icono d={UI.menos} /></button>
            <b>{cantidad}</b>
            <button type="button" className="ibtn" aria-label="Una más" disabled={cantidad >= INSTANCIAS_MAX} onClick={() => setCantidad((x) => Math.min(INSTANCIAS_MAX, x + 1))}><Icono d={UI.mas} /></button>
          </span>
        </label>
        <div className="en-campo">
          <span>Puntos de golpe</span>
          <div className="chips" role="radiogroup" aria-label="Puntos de golpe">
            <button type="button" role="radio" aria-checked={modo === 'media'} className={`chip ${modo === 'media' ? 'on' : ''}`} onClick={() => setModo('media')}>
              Fijos{fijos ? ` (${fijos})` : ''}
            </button>
            <button type="button" role="radio" aria-checked={modo === 'tirada'} className={`chip ${modo === 'tirada' ? 'on' : ''}`} disabled={!dados} onClick={() => setModo('tirada')}
              title={dados ? undefined : 'La criatura no tiene dados de golpe apuntados'}>
              Tirados{dados ? ` (${dados.n}d${dados.caras}${dados.mod ? (dados.mod > 0 ? `+${dados.mod}` : dados.mod) : ''})` : ''}
            </button>
          </div>
        </div>
        <label className="en-check">
          <input type="checkbox" checked={oculta} onChange={(e) => setOculta(e.target.checked)} />
          Escondidas: la party no las ve hasta que las muestres
        </label>
        <div className="acciones">
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!c} onClick={meter}>Meter {cantidad}</button>
        </div>
      </section>
    </Capa>
  );
}
