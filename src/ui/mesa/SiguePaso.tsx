// Lo que sigue a lo que acabas de tirar, encima de la barra de mano (domain/siguePaso.ts): ¿impacta?, tirar el daño,
// aplicarlo, y al Máster lo que le proponen los jugadores. Cada paso es un clic, sin abrir el registro; hace lo mismo
// que los botones de su tarjeta allí (Chat.tsx), así que da igual dónde se pulse. La × solo lo quita de aquí.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { porRecoger } from '../../domain/municion';
import { actorDe, plantillaDe } from '../../domain/actor';
import { avisoReaccion, type Aplicacion } from '../../domain/aplicar';
import { danoConResta, tiradaDano } from '../../domain/ataques';
import { estiloDe, formula, QUIEN_DM, total } from '../../domain/dados';
import { tirarEfecto } from '../../domain/efectosAtaque';
import { alternarExtra, extrasOfrecidos } from '../../domain/furtivo';
import { conMarcas } from '../../domain/marcas';
import { primerNombre } from '../../domain/reglas';
import { pasosPendientes, propuestasPendientes, VIGENCIA_PASO, type Paso } from '../../domain/siguePaso';
import { divisionesPendientes, type DivisionPendiente } from '../../domain/divide';
import { replicasDe, replicasPendientes, type Replica, type ReplicaPendiente } from '../../domain/replica';
import { golpesParaReaccionar, lemaReaccion, sumaCaDe, type GolpeParaReaccionar } from '../../domain/reacciones';
import type { AtaqueArma } from '../../domain/hoja';
import type { EntradaRegistro, Estado, Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { BotonesAplicar } from '../Aplicar';
import { useChat } from '../chatCtx';
import { conUnaVez } from '../../domain/unaVez';
import { ataqueDeRef, formulaSiguiente, useTirarArma, useTirarSiguiente } from '../TirarArma';
import { vigilante } from '../../domain/pasivasNivel';
import { armasOportunidad, ataquesOportunidad, oportunidadesPendientes, type Oportunidad } from '../../domain/oportunidad';
import { useAvisar } from '../avisos';
import { motivoSalvarEfecto } from '../../domain/trasGolpe';
import { useAccionesCriatura } from './accionesCriatura';
import { lanzadoAqui } from '../../store/ataquesPropios';
import { useAtaqueMesa, useAtaqueOportunidad } from './apuntarMesa';

const nombres = (e: Estado, ids: readonly string[] | undefined) =>
  (ids ?? []).map((id) => { const n = actorDe(e, id)?.nombre; return n && e.personajes.some((p) => p.id === id) ? primerNombre(n) : n; }).filter(Boolean).join(', ');

/** Los pasos de quien mira, sin los que ha quitado con la ×. Se repasan cada poco para que caduquen solos. */
export function useSiguePaso(esDm: boolean) {
  const { estado, rol } = useCofre();
  const [quitados, setQuitados] = useState<readonly string[]>([]);
  const [, repasar] = useState(0);
  const propio = rol?.tipo === 'jugador' ? rol.personajeId : null;
  const mio = (x: EntradaRegistro) => (propio ? x.quien === propio : esDm && (lanzadoAqui(x.id) || (x.tipo === 'lanzamiento' && x.quien === QUIEN_DM)));
  const pasos = propio || esDm ? pasosPendientes(estado, mio, Date.now()).filter((x) => !quitados.includes(`${x.id}:${x.paso}`)) : [];
  const propuestas = esDm ? propuestasPendientes(estado).filter((x) => !quitados.includes(x.id)) : [];
  const oportunidades = propio || esDm ? oportunidadesPendientes(estado, { esDm, personajes: propio ? [propio] : [] }, Date.now()).filter((x) => !quitados.includes(x.id)) : [];
  const reacciones = esDm ? golpesParaReaccionar(estado, Date.now(), VIGENCIA_PASO).map((x) => {
    // Las que devuelven el golpe tienen su propia tarjeta, que además lo da
    const i = estado.instancias?.find((y) => y.id === x.instanciaId), c = i && plantillaDe(estado, i);
    return { ...x, habilidades: x.habilidades.filter((h) => sumaCaDe(h) || !c || !replicasDe(c, h).length) };
  }).filter((x) => x.habilidades.length && !quitados.includes(`${x.ataqueId}:reaccion:${x.instanciaId}`)) : [];
  const replicas = esDm ? replicasPendientes(estado, Date.now(), VIGENCIA_PASO).filter((x) => !quitados.includes(`${x.entradaId}:replica:${x.instanciaId}`)) : [];
  const divisiones = esDm ? divisionesPendientes(estado, Date.now(), VIGENCIA_PASO).filter((x) => !quitados.includes(`${x.entradaId}:se-parte:${x.instanciaId}`)) : [];
  const hay = pasos.length > 0 || oportunidades.length > 0 || reacciones.length > 0 || divisiones.length > 0 || replicas.length > 0;
  useEffect(() => {
    if (!hay) return;
    const t = setInterval(() => repasar((n) => n + 1), 15_000);
    return () => clearInterval(t);
  }, [hay]);
  return { pasos, propuestas, oportunidades, reacciones, divisiones, replicas, quitar: (clave: string) => setQuitados((l) => [...l.slice(-40), clave]) };
}

function Tarjeta({ titulo, que, onQuitar, children }: { titulo: ReactNode; que: ReactNode; onQuitar: () => void; children: ReactNode }) {
  return (
    <div className="mesa-tv-pend sigue">
      <button type="button" className="sigue-x" aria-label="Quitar de aquí (sigue en el registro)" title="Quitar de aquí (sigue en el registro)" onClick={onQuitar}>×</button>
      <b>{titulo}</b>
      <span>{que}</span>
      <div className="sigue-btns">{children}</div>
    </div>
  );
}

/** `alSalir`: ya se ha pulsado «Tirar daño» en el aviso del área, así que el del conjuro se tira solo. */
export function TarjetaPaso({ x, onQuitar, alSalir }: { x: Paso; onQuitar: (clave: string) => void; alSalir?: boolean }) {
  const { estado, confirmarImpacto, pedirSalvacion, tirarDanoConjuro, tirarYAnotar } = useCofre();
  const arma = useTirarArma();
  const tirarSiguiente = useTirarSiguiente();
  const chat = useChat();
  const [tirando, setTirando] = useState(false);
  const [pidiendo, setPidiendo] = useState(false);
  // Los daños que solo cuentan si toca (una vez por turno, Ataque furtivo…), marcados para este golpe
  const [suma, setSuma] = useState<readonly number[]>([]);
  // Si los dados no llegan al registro (sin red), el botón vuelve
  useEffect(() => { if (!tirando) return; const t = setTimeout(() => setTirando(false), 16_000); return () => clearTimeout(t); }, [tirando]);
  const quitar = () => onQuitar(`${x.id}:${x.paso}`);
  const yaSolo = useRef(false);
  const tirarConjuro = () => {
    if (x.paso !== 'conjuro' || tirando) return;
    setTirando(true);
    void tirarDanoConjuro(x.id, x.lanzamiento.quien, x.lanzamiento.lanzamiento.danoPendiente!).finally(() => setTirando(false));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- una sola vez, al salir
  useEffect(() => { if (alSalir && !yaSolo.current) { yaSolo.current = true; tirarConjuro(); } }, [alSalir]);

  if (x.paso === 'conjuro') {
    return (
      <Tarjeta titulo={x.lanzamiento.lanzamiento.nombre} que="Falta tirar su daño" onQuitar={quitar}>
        <button type="button" className="btn-oro" disabled={tirando} onClick={tirarConjuro}>
          {tirando ? 'Tirando…' : 'Tirar el daño'}
        </button>
      </Tarjeta>
    );
  }

  const quien = nombres(estado, x.ataque.objetivos);
  const nombre = (x.ataque.tirada.motivo ?? 'Ataque').split(' · ')[0];
  if (x.paso === 'impacto') {
    return (
      <Tarjeta titulo={<>¿Impacta un {total(x.ataque.tirada)}?</>} que={`${nombre}${quien ? ` · contra ${quien}` : ''}`} onQuitar={quitar}>
        <button type="button" className="btn-oro" onClick={() => confirmarImpacto(x.id, true)}>Impacta</button>
        <button type="button" className="btn sec peq" onClick={() => confirmarImpacto(x.id, false)}>Falla</button>
        {/* Lo que puede cambiar la tirada (reacciones, Ataque preciso, Inspiración…) está en su tarjeta */}
        <button type="button" className="btn sec peq" title="Ver su tarjeta en el registro, con lo que puede cambiar la tirada" onClick={() => chat.abrir('registro')}>Más…</button>
      </Tarjeta>
    );
  }
  if (x.paso === 'fallo') {
    const p = estado.personajes.find((y) => y.id === x.ataque.quien);
    const tirar = () => {
      const t = tirarEfecto({ quien: x.ataque.tirada.quien, nombre: x.ataque.tirada.nombre, estilo: p ? estiloDe(p) : x.ataque.tirada.estilo }, x.efecto);
      if (!t) return;
      setTirando(true);
      void tirarYAnotar(t, { respondeA: x.id, efectoId: x.efecto.id }).finally(() => setTirando(false));
    };
    return (
      <Tarjeta titulo={quien ? `Fallas contra ${quien}` : 'Fallas'} que={`${nombre} · ${x.efecto.nombre}`} onQuitar={quitar}>
        <button type="button" className="btn-oro" disabled={tirando} title={x.efecto.descripcion} onClick={tirar}>
          {tirando ? 'Tirando…' : `Aun así, daño · ${x.efecto.mitad ? `mitad de ${x.efecto.formula}` : x.efecto.formula}`}
        </button>
      </Tarjeta>
    );
  }
  if (x.paso === 'dano') {
    const ref = x.ataque.ataque && ataqueDeRef(estado, x.ataque.ataque);
    const sig = x.ataque.siguiente;
    if (!ref && !sig) return null;
    const extras = ref ? extrasOfrecidos(estado, ref.a, { atacanteId: ref.p.id, objetivoId: x.ataque.objetivos?.[0], modo: x.ataque.tirada.modo }) : [];
    const van = extras.filter((y) => suma.includes(y.i)).map((y) => y.i);
    const conExtras = ref && van.length ? tiradaDano(conMarcas(estado, ref.p.id, ref.a, x.ataque.objetivos?.[0]), { condicionales: van }) : null;
    const dados = conExtras ? formula(conExtras.seleccion, conExtras.modificador).replace(/\s+/g, '') : ref ? danoConResta(ref.a) : formulaSiguiente(estado, conUnaVez(estado, x.id, sig!), false);
    const tirar = () => { if (ref ? arma.danar(ref.p, ref.a, { critico: x.critico, respondeA: x.id, ...(van.length ? { condicionales: van } : {}) }) : tirarSiguiente(x.ataque, x.critico)) setTirando(true); };
    return (
      <Tarjeta titulo={x.critico ? '¡Crítico!' : quien ? `Das a ${quien}` : 'Impacta'} que={nombre} onQuitar={quitar}>
        <button type="button" className="btn-oro" disabled={tirando} onClick={tirar}>
          {tirando ? 'Tirando…' : x.critico ? 'Tirar daño crítico' : `Tirar daño · ${dados}`}
        </button>
        {!tirando && extras.map((y) => (
          <button key={y.i} type="button" className={`btn sec peq sigue-extra ${suma.includes(y.i) ? 'on' : ''}`} aria-pressed={suma.includes(y.i)} title={`${y.origen}: ${y.cuando}`}
            onClick={() => setSuma((l) => alternarExtra(l, extras, y.i))}>+ {y.texto}{y.origen !== nombre && <small>{y.origen}</small>}</button>
        ))}
        {/* Topple y los demás efectos que le hacen salvar si quieres: uno por golpe, sin abrir el registro */}
        {(x.ataque.efectos ?? []).filter((ef) => motivoSalvarEfecto(estado, x.id, ef.id) === null).map((ef) => (
          <button key={ef.id} type="button" className="btn sec peq" disabled={pidiendo} title={ef.descripcion ?? ef.nombre}
            onClick={() => { setPidiendo(true); void pedirSalvacion(x.id, ef.id).finally(() => setPidiendo(false)); }}>{ef.nombre.replace(/^Maestría: |: salvación$/g, '')}: que salve</button>
        ))}
      </Tarjeta>
    );
  }
  if (x.paso === 'otro') return <TarjetaOtro x={x} onQuitar={quitar} />;
  return (
    <Tarjeta titulo={`${total(x.dano.tirada)} de daño${quien ? ` a ${quien}` : ''}`} que={nombre} onQuitar={quitar}>
      <BotonesAplicar t={x.dano.tirada} respondeA={x.dano.id} objetivos={x.ataque.objetivos} />
    </Tarjeta>
  );
}

/** El segundo golpe que regala el que acaba de dar (Cleave, Horde Breaker): un botón por cada uno que tenga al lado. */
function TarjetaOtro({ x, onQuitar }: { x: Extract<Paso, { paso: 'otro' }>; onQuitar: () => void }) {
  const { estado } = useCofre();
  // El arma entera, aunque el primero fuera ya el golpe sin modificador de Cleave
  const ref = x.ataque.ataque && ataqueDeRef(estado, { ...x.ataque.ataque, sinMod: undefined });
  return ref ? <BotonesOtro x={x} p={ref.p} a={ref.a} onQuitar={onQuitar} /> : null;
}

function BotonesOtro({ x, p, a, onQuitar }: { x: Extract<Paso, { paso: 'otro' }>; p: Personaje; a: AtaqueArma; onQuitar: () => void }) {
  const { estado } = useCofre();
  const { otro } = useAtaqueMesa(p);
  return (
    <Tarjeta titulo={x.otros.map((o) => o.nombre).join(' o ')} que={`Otro ataque con ${a.objeto.nombre}, sin gastar nada`} onQuitar={onQuitar}>
      {x.otros.flatMap((o) => o.objetivos.slice(0, 4).map((id, i) => {
        const nombre = nombres(estado, [id]);
        return (
          <button key={`${o.cual}:${id}`} type="button" className={i ? 'btn sec peq' : 'btn-oro'} title={`${o.nombre}: atacar también a ${nombre}`} onClick={() => { onQuitar(); otro(a, o.cual, id); }}>
            {x.otros.length > 1 ? `${o.nombre}: ${nombre}` : `Atacar a ${nombre}`}
          </button>
        );
      }))}
    </Tarjeta>
  );
}

/** Alguien se marcha del alcance de otro: su ataque de oportunidad, con el arma ya puesta (hasta dos para elegir). */
export function TarjetaOportunidad({ x, onQuitar }: { x: Oportunidad; onQuitar: (clave: string) => void }) {
  const { estado } = useCofre();
  const avisar = useAvisar();
  const acc = useAccionesCriatura();
  const atacar = useAtaqueOportunidad();
  const objetivo = nombres(estado, [x.objetivo]), atacante = nombres(estado, [x.atacante]);
  const p = estado.personajes.find((y) => y.id === x.atacante);
  const libre = !!p && vigilante(estado, p.id);
  const golpes = p
    ? armasOportunidad(estado, p).map((a) => ({ nombre: a.objeto.nombre, dar: () => atacar(p, a, x.objetivo, libre) }))
    : ataquesOportunidad(estado, x.atacante).map((h) => ({
      nombre: h.nombre ?? 'Ataque',
      dar: () => {
        const r = acc.usar({ instanciaId: x.atacante, habilidadId: h.id, objetivos: [x.objetivo], reaccion: true });
        if (!r.ok) { avisar(r.motivo, true); return; }
        avisar(r.texto);
        r.tras.catch((e: unknown) => avisar((e as Error).message, true));
      },
    }));
  if (!golpes.length) return null;
  return (
    <Tarjeta titulo={`${objetivo} se te escapa`} que={p ? `Ataque de oportunidad · ${libre ? 'sin gastar tu reacción' : 'gasta tu reacción'}` : `Ataque de oportunidad de ${atacante} · gasta su reacción`} onQuitar={() => onQuitar(x.id)}>
      {golpes.slice(0, 2).map((g, i) => (
        <button key={i} type="button" className={i ? 'btn sec peq' : 'btn-oro'} title={`Atacar a ${objetivo} con ${g.nombre}`} onClick={() => { onQuitar(x.id); g.dar(); }}>{g.nombre}</button>
      ))}
    </Tarjeta>
  );
}

/** Al Máster: una criatura a la que acaban de dar puede usar su reacción contra ese golpe (Parry, Uncanny Dodge…). Sin botón dorado: la tecla D no la gasta. */
export function TarjetaReaccion({ x, onQuitar }: { x: GolpeParaReaccionar; onQuitar: (clave: string) => void }) {
  const { estado, reaccionCriatura } = useCofre();
  const a = (estado.registro ?? []).find((y) => y.id === x.ataqueId);
  if (a?.tipo !== 'tirada') return null;
  const quitar = () => onQuitar(`${x.ataqueId}:reaccion:${x.instanciaId}`);
  return (
    <Tarjeta titulo={`${nombres(estado, [x.instanciaId])} puede reaccionar`} que={`${a.autor} le da con un ${total(a.tirada)} · gasta su reacción`} onQuitar={quitar}>
      {x.habilidades.slice(0, 2).map((h) => (
        <button key={h.id} type="button" className="btn sec peq" title={h.descripcion} onClick={() => reaccionCriatura(x.instanciaId, h.id, x.ataqueId)}>{h.nombre}{lemaReaccion(h)}</button>
      ))}
      <button type="button" className="btn sec peq" onClick={quitar}>Nada</button>
    </Tarjeta>
  );
}

/** Al Máster: una criatura a la que acaban de herir devuelve el golpe (Hellish Rebuke, Unbridled Fury, el ataque que regala Riposte). Lo tira todo. */
export function TarjetaReplica({ x, onQuitar }: { x: ReplicaPendiente; onQuitar: (clave: string) => void }) {
  const { estado } = useCofre();
  const avisar = useAvisar();
  const acc = useAccionesCriatura();
  const quitar = () => onQuitar(`${x.entradaId}:replica:${x.instanciaId}`);
  const quien = nombres(estado, [x.instanciaId]), libre = !!x.replicas[0].libre;
  const dar = (y: Replica) => {
    const r = acc.usar({
      instanciaId: x.instanciaId, habilidadId: y.habilidad.id, objetivos: [x.contra[Math.floor(Math.random() * x.contra.length)]],
      ...(y.reaccion ? { reaccion: true } : {}), ...(y.libre ? { libre: true as const } : {}), ...(y.modo ? { modo: y.modo } : {}),
    });
    if (!r.ok) { avisar(r.motivo, true); return; }
    quitar();
    avisar(r.texto);
    r.tras.catch((e: unknown) => avisar((e as Error).message, true));
  };
  return (
    <Tarjeta titulo={`${quien} puede devolver el golpe`} onQuitar={quitar}
      que={`${x.reaccion.nombre} · contra ${x.replicas[0].alAzar ? `uno al azar a ${x.replicas[0].alAzar} pies` : nombres(estado, x.contra)} · ${libre ? 'sin gastar nada más' : 'gasta su reacción'}`}>
      {x.replicas.slice(0, 3).map((y) => <button key={y.habilidad.id} type="button" className="btn sec peq" title={x.reaccion.descripcion} onClick={() => dar(y)}>{y.habilidad.nombre}</button>)}
      <button type="button" className="btn sec peq" onClick={quitar}>Nada</button>
    </Tarjeta>
  );
}

/** Al Máster: un Ochre Jelly o un Black Pudding que acaba de recibir daño cortante o de relámpago se puede partir en dos. */
export function TarjetaDivision({ x, onQuitar }: { x: DivisionPendiente; onQuitar: (clave: string) => void }) {
  const { estado, reaccionCriatura } = useCofre();
  const quitar = () => onQuitar(`${x.entradaId}:se-parte:${x.instanciaId}`);
  return (
    <Tarjeta titulo={`${nombres(estado, [x.instanciaId])} se puede partir en dos`} que="Cada una, con la mitad de sus PV y un tamaño menos · gasta su reacción" onQuitar={quitar}>
      <button type="button" className="btn sec peq" title={x.habilidad.descripcion} onClick={() => reaccionCriatura(x.instanciaId, x.habilidad.id)}>{x.habilidad.nombre}</button>
      <button type="button" className="btn sec peq" onClick={quitar}>Nada</button>
    </Tarjeta>
  );
}

/** Al acabar el combate: la mitad de las flechas que ha disparado se pueden recoger. */
export function TarjetaMunicion({ personajeId }: { personajeId: string }) {
  const { estado, recogerMunicion } = useCofre();
  const avisar = useAvisar();
  const l = porRecoger(estado, personajeId), texto = l.map((x) => `${x.n} de ${x.de} ${x.objeto.nombre}`).join(', ');
  const hacer = (dejar?: true) => { const m = recogerMunicion(personajeId, dejar); if (m || !dejar) avisar(m ?? `Recuperas ${l.map((x) => `${x.n} ${x.objeto.nombre}`).join(', ')}`, !!m); };
  return (
    <Tarjeta titulo="Recoger la munición" que={`${texto} · tardas 1 minuto en buscarla`} onQuitar={() => hacer(true)}>
      <button type="button" className="btn-oro" onClick={() => hacer()}>Recoger</button>
      <button type="button" className="btn sec peq" onClick={() => hacer(true)}>Dejarla</button>
    </Tarjeta>
  );
}

/** Lo que propone un jugador, para que el Máster lo confirme sin abrir el registro. */
export function TarjetaPropuesta({ x, onQuitar }: { x: Aplicacion; onQuitar: (clave: string) => void }) {
  const { estado, confirmarAplicacion, descartarAplicacion } = useCofre();
  const reaccion = x.cura ? '' : avisoReaccion(estado, x.objetivos.map((o) => o.id), x.respondeA);
  const cuanto = [...new Set(x.objetivos.map((o) => o.cantidad))];
  return (
    <Tarjeta titulo={`${x.autor}: ${cuanto.join(' / ')} de ${x.cura ? 'curación' : 'daño'}`} onQuitar={() => onQuitar(x.id)}
      que={`A ${nombres(estado, x.objetivos.map((o) => o.id)) || x.objetivos.map((o) => o.nombre).join(', ')}${reaccion ? ` · ${reaccion}` : ''}`}>
      <button type="button" className="btn-oro" onClick={() => confirmarAplicacion(x.id)}>Aplicar</button>
      <button type="button" className="btn sec peq" onClick={() => descartarAplicacion(x.id)}>Descartar</button>
    </Tarjeta>
  );
}
