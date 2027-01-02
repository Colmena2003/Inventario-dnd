// El botón dorado de lo que espera en una tarjeta (domain/salvacionesPendientes.ts): «Tirar salvación de DES» para
// quien tiene que salvar, o, ante el golpe de una criatura, sus reacciones (Escudo…) y «Recibir el golpe». Lo ve su
// jugador y el Máster (las criaturas, solo el Máster); a los demás, la tarjeta les dice «pendiente». Sale en el
// registro (FilasTarjeta.tsx) y encima de la barra de mano del tablero (mesa/CombateMesa.tsx).

import { useEffect, useRef, useState } from 'react';
import { ajustarTirada } from '../domain/ajustesTirada';
import { atajosPara, type Atajo } from '../domain/atajosTirada';
import { total, type Tirada } from '../domain/dados';
import { reaccionesDe } from '../domain/reacciones';
import { crearEntrada } from '../domain/registro';
import { nuevoId } from '../domain/reglas';
import { puedeAbsorberSalvacion, tipoAbsorbibleSalvacion } from '../domain/ventanaRespuesta';
import type { EntradaRegistro } from '../domain/tipos';
import type { SalvacionTirada } from '../domain/tipos';
import { useTirarAtajo } from './mesa/AtajosTirada';
import { mejorasAtaque, mejorasTrasPifia, prepararMejora, type IdMejora } from '../domain/mejorasAtaque';
import { primerNombre } from '../domain/reglas';
import { sinNombresOcultos } from '../domain/encuentro';
import { motivoResolver, prepararSalvacionPendiente, textoBoton, type PendienteObjetivo } from '../domain/salvacionesPendientes';
import { esperarTirada } from '../dados/espera';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { IconoAccion } from './IconoAccion';

/** Resolver lo pendiente de un objetivo: tira su salvación (con los dados en la mesa) o deja que el golpe llegue. */
export function useSalvarPendiente() {
  const { estado, rol, hacerMesa, lanzarDados } = useCofre();
  const avisar = useAvisar();
  const puede = (actorId: string) => !!rol && rol.tipo !== 'espectador' && !motivoResolver(estado, actorId, rol);
  /**
   * `alFallar`: si devuelve true, la salvación fallada no se aplica todavía (quien la ha tirado tiene con qué repetirla:
   * Indomable, Alma de diamante, Suerte; P3, domain/atajosTirada.ts).
   */
  const resolver = async (entradaId: string, actorId: string, p: PendienteObjetivo, alFallar?: (f: Fallo) => boolean, extra?: ExtraSalvar) => {
    if (p.tipo === 'ataque') { const m = hacerMesa({ tipo: 'salvar-pendiente', entradaId, actorId }); if (m) avisar(m, true); return; }
    // Los dados de una criatura que el Máster tiene escondida salen como «Criatura desconocida»
    const r = prepararSalvacionPendiente(sinNombresOcultos(estado), entradaId, actorId);
    if (!r.ok) { avisar(r.motivo, true); return; }
    lanzarDados(r.tirada);
    await esperarTirada(r.tirada.id);
    if (!r.salvacion.supera && alFallar?.({ entradaId, actorId, tirada: r.tirada, salvacion: r.salvacion, ...(extra ? { extra } : {}) })) return;
    const m = hacerMesa({ tipo: 'salvar-pendiente', entradaId, actorId, salvacion: r.salvacion, ...extra });
    if (m) avisar(m, true);
  };
  return { puede, resolver };
}

/** Una salvación fallada que aún no se ha aplicado porque quien la tiró puede repetirla. */
export interface Fallo { entradaId: string; actorId: string; tirada: Tirada; salvacion: SalvacionTirada; extra?: ExtraSalvar }

/** Lo que va con la salvación: Absorber elementos usado antes de tirarla. */
type ExtraSalvar = { absorber?: { entrada: EntradaRegistro; efectoId: string } };

/** Lo que puede usar quien ha fallado esa salvación (solo lo suyo: Indomable, Alma de diamante, Suerte…). */
const atajosFallo = (e: Parameters<typeof atajosPara>[0], f: Fallo): Atajo[] =>
  // Una prueba enfrentada (Agarrar, 2014) no es una salvación: Indomable y compañía no valen
  f.salvacion.prueba ? [] : atajosPara(e, f.actorId, { t: f.tirada, de: f.actorId, salvacion: { cd: f.salvacion.cd, car: f.salvacion.car } }).filter((a) => a.uso.personajeId === f.actorId);

/** El botón (o los botones, ante un golpe) de un objetivo que espera. `alSalir`: ya se ha pulsado «Tirar salvación» en el aviso del área, así que se tira sola (salvo que haya algo que decidir antes). */
export function BotonPendiente({ entradaId, actorId, pendiente, conNombre, alSalir }: { entradaId: string; actorId: string; pendiente: PendienteObjetivo; conNombre?: string; alSalir?: boolean }) {
  const { estado, usarReaccion, hacerMesa } = useCofre();
  const { puede, resolver } = useSalvarPendiente();
  const avisar = useAvisar();
  const tirarAtajo = useTirarAtajo();
  const [tirando, setTirando] = useState(false);
  const [fallo, setFallo] = useState<Fallo | null>(null);
  const primera = useRef<(() => void) | null>(null);
  useEffect(() => { if (alSalir) { primera.current?.(); } }, [alSalir]);
  if (!puede(actorId)) return <small className="pend-txt">pendiente</small>;
  // Solo quien juega el personaje decide si repite (el Máster no gasta sus recursos)
  const suyo = estado.personajes.some((x) => x.id === actorId);
  const ir = (extra?: ExtraSalvar) => {
    setTirando(true);
    void resolver(entradaId, actorId, pendiente, (f) => {
      if (!suyo || !atajosFallo(estado, f).length) return false;
      setFallo(f);
      return true;
    }, extra).finally(() => setTirando(false));
  };
  // Absorber elementos ante un aliento o un área (ventanaRespuesta.ts): un clic, y se tira la salvación ya con ella
  const absorber = suyo && puedeAbsorberSalvacion(estado, actorId, pendiente);
  primera.current = absorber || tirando || fallo || pendiente.tipo !== 'salvacion' ? null : () => { primera.current = null; ir(); };
  const usarAbsorber = () => {
    const p = estado.personajes.find((x) => x.id === actorId)!;
    const entrada = crearEntrada({ autor: primerNombre(p.nombre), quien: p.id, tipo: 'mensaje', emote: true, texto: `usa Absorber elementos como reacción (${tipoAbsorbibleSalvacion(estado, actorId, pendiente)})` });
    ir({ absorber: { entrada, efectoId: nuevoId('ef') } });
  };
  if (fallo) {
    const aceptar = () => { setFallo(null); hacerMesa({ tipo: 'salvar-pendiente', entradaId, actorId, salvacion: fallo.salvacion, ...fallo.extra }); };
    const usar = (a: Atajo) => tirarAtajo(a, (ajuste, _n, uso) => {
      const t = ajustarTirada(fallo.tirada, ajuste);
      const nuevo = total(t);
      const salvacion: SalvacionTirada = { ...fallo.salvacion, total: nuevo, supera: nuevo >= fallo.salvacion.cd, dados: t.dados.filter((d) => d.tipo === 'd20').map((d) => d.valor), mod: t.modificador };
      setFallo(null);
      hacerMesa({ tipo: 'salvar-pendiente', entradaId, actorId, salvacion, atajo: uso, nota: `${a.nombre}: ${fallo.salvacion.total} → ${nuevo}`, ...fallo.extra });
    });
    return (
      <span className="pend-botones pend-fallo">
        <small className="pend-txt">Fallas ({fallo.salvacion.total} contra CD {fallo.salvacion.cd})</small>
        {atajosFallo(estado, fallo).map((a) => (
          <button key={a.id} type="button" className="ajt-atajo" title={a.titulo} onClick={() => usar(a)}>{a.etiqueta}</button>
        ))}
        <button type="button" className="apl-btn" onClick={aceptar}>Aceptar</button>
      </span>
    );
  }
  const reacciones = pendiente.tipo === 'ataque' ? reaccionesDe(estado, actorId, 'te-atacan') : [];
  return (
    <span className="pend-botones">
      {reacciones.map((r) => (
        <button key={r.habilidad.id} type="button" className="apl-btn tj-reaccion" title={r.def.texto} disabled={tirando}
          onClick={() => {
            const m = usarReaccion(actorId, r.habilidad.id);
            if (m) { avisar(m, true); return; }
            avisar(`${primerNombre(estado.personajes.find((x) => x.id === actorId)?.nombre ?? '')} usa ${r.habilidad.nombre}`);
            // Con la reacción puesta (Escudo: +5 a la CA), el golpe se resuelve contra su CA nueva
            ir();
          }}>
          <IconoAccion tipo="reaccion" tam={15} />{r.habilidad.nombre}
        </button>
      ))}
      {absorber && (
        <button type="button" className="apl-btn tj-reaccion" title="Reacción y un espacio: resistencia a ese daño hasta tu próximo turno; luego tira la salvación" disabled={tirando} onClick={usarAbsorber}>
          <IconoAccion tipo="reaccion" tam={15} />Absorber elementos
        </button>
      )}
      <button type="button" className="btn-oro" disabled={tirando} onClick={() => ir()}>
        {tirando ? 'Tirando…' : `${conNombre ? `${conNombre}: ` : ''}${textoBoton(pendiente)}`}
      </button>
    </span>
  );
}

/**
 * Lo que quien ataca puede gastar antes de saber si impacta (domain/mejorasAtaque.ts): Ataque preciso, Inspiración
 * bárdica, Golpe guiado. Tira el dado en la mesa y lo suma al ataque; la tarjeta vuelve a mirar si impacta.
 */
export function BotonesMejora({ entradaId, personajeId, pifia }: { entradaId: string; personajeId: string; pifia?: boolean }) {
  const { estado, hacerMesa, lanzarDados } = useCofre();
  const avisar = useAvisar();
  const [tirando, setTirando] = useState(false);
  const mejoras = pifia ? mejorasTrasPifia(estado, personajeId) : mejorasAtaque(estado, personajeId);
  if (!mejoras.length) return null;
  const usar = async (id: IdMejora) => {
    const r = prepararMejora(estado, personajeId, id);
    if (!r.ok) { avisar(r.motivo, true); return; }
    setTirando(true);
    try {
      lanzarDados(r.tirada);
      await esperarTirada(r.tirada.id);
      const m = hacerMesa({ tipo: 'mejorar-ataque', entradaId, personajeId, mejora: id, tirada: r.tirada });
      if (m) avisar(m, true);
    } finally { setTirando(false); }
  };
  return (
    <div className="tj-reacciones mejoras">
      {mejoras.map((m) => (
        <button key={m.id} type="button" className="btn-oro" title={m.texto} disabled={tirando} onClick={() => void usar(m.id)}>
          {m.rotulo ?? `${m.nombre} +${m.formula}`}
        </button>
      ))}
    </div>
  );
}
