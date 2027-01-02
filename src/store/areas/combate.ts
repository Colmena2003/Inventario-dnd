// Área de combate y vida: PV, efectos, tiempo, descansos, rasgos con receta, conjuros y salvaciones de muerte. Todo
// sigue el patrón preparar/aplicar: los dados se tiran al preparar, la mesa 3D los enseña y, cuando se paran, se manda
// la acción con el plan ya tirado (repetirla da lo mismo). También la iniciativa y los turnos del combate.

import { teletransporteDe } from '../../domain/teletransporte';
import { teletransportar } from '../teletransporte';
import { pedirAccionPagada } from '../accionPagada';
import { useMemo } from 'react';
import { ataqueLanzado, marcarLanzado } from '../ataquesPropios';
import { actorDe, ajustarDano, type Defensa } from '../../domain/actor';
import { motivoAccion } from '../../domain/acciones';
import { prepararInstancias, sinNombresOcultos, type CamposInstancia, type ModoPv } from '../../domain/encuentro';
import { prepararIniciativa, puestoConDados, puestoFijo, type OpcionesTirada } from '../../domain/iniciativa';
import { ajustar, intercambiar, quitarAjuste, repetir, textoDetalle } from '../../domain/iniciativaDetalle';
import { instancia } from '../../domain/actor';
import { tiradaDeValor } from '../../domain/ataques';
import { cdConcentracion, danosConcentracion, prepararSalvacionMuerte } from '../../domain/automatizacion';
import { tirarSalvacion } from '../../domain/salvaciones';
import type { Accion } from '../../domain/acciones';
import { azar, crearTirada, ESTILO_DM, estiloDe, QUIEN_DM, total, type Tirada } from '../../domain/dados';
import { prepararDescanso, type Descanso, type GastoDados, type PlanDescanso } from '../../domain/descanso';
import { edicionPj } from '../../domain/ediciones';
import { remediosConcentracion } from '../../domain/concentracionFallada';
import { concentracionFirme } from '../../domain/pasivasNivel';
import { autorDelDano, rompeConcentracion } from '../../domain/golpesDeClase';
import { hoja, salvacionConcentracion } from '../../domain/hoja';
import { bonosDeHoja, prepararDanoConjuro, prepararLanzamiento, prepararRepeticion, type EleccionLanzamiento } from '../../domain/lanzamiento';
import { CLAVE_FIN, conPies, dentroDeArea, type AreaEnTurno, type Plantilla } from '../../domain/areasMesa';
import { reglasMesaDe } from '../../domain/reglasMesa';
import { cambiarPv, estaMuerto } from '../../domain/personajes';
import { prepararRasgo, type EleccionRasgo } from '../../domain/rasgosAuto';
import { crearEntrada } from '../../domain/registro';
import { nuevoId, primerNombre } from '../../domain/reglas';
import type { DanoPendiente, DetalleCondicion, Duracion, EntradaRegistro, Estado, FormaDeConjuro, FormaSalvaje, Personaje, PlantillaEfecto, PuestoIniciativa } from '../../domain/tipos';
import type { Preferencias } from '../../domain/preferencias';
import type { CanjeForma, ListaFormas } from '../../domain/formasDruida';
import type { ModoLuz } from '../../domain/luzMano';
import { prepararSalvacionCondicion } from '../../domain/turnos';
import { tirarPorTurno, type PendientePorTurno } from '../../domain/porTurno';
import { previa, type PeticionAplicacion } from '../../domain/aplicar';
import { modoAutomatismo } from '../../domain/automatismos';
import { prepararRespuesta, type DatosPedida } from '../../domain/pedidas';
import type { ConArma, Recurso } from '../../domain/economia';
import { caraDeReaccion, prepararContrahechizo, reaccionesCriatura, reaccionesDe } from '../../domain/reacciones';
import { concentracionDe, pasarTiempo } from '../../domain/uso';
import { esperarTirada } from '../../dados/espera';
import { avisarPermiso, type Base, type ExtraTirada } from '../base';
import type { AreaRegistro } from './registro';

export type ResultadoDescanso = Pick<PlanDescanso, 'hechos' | 'bloqueados' | 'textos' | 'terminados'> & { tras?: Promise<void> };

type Fallo = { ok: false; motivo: string };

/** Lo que se elige al tirar la iniciativa (CombateMesa, ventana de tirar). */
export interface OpcionesIniciativa {
  sorprendidos?: string[];
  agrupar?: boolean;
  /** Por actor: ventaja o desventaja, rasgos usados o quitados y lo circunstancial. */
  opciones?: Record<string, OpcionesTirada>;
  /** Solo los que aún no la tienen (el primer «Tirar»): un doble clic o una reconexión no la tiran dos veces. */
  siFalta?: boolean;
  /** Cuando ya han entrado en el orden: los puestos, para confirmarlo en pantalla. */
  alHecho?: (puestos: PuestoIniciativa[]) => void;
}

/** Los que tienen la iniciativa rodando en este navegador (entre todas las pantallas): no se tira dos veces a la vez. */
const tirandoAhora = new Set<string>();

/** La iniciativa de uno con su desglose, en una frase: «Rapunzel: 17 (d20 12 + 3 DES + 2 Alerta)». */
export const textoIniciativa = (nombre: string, p: PuestoIniciativa) => `${nombre}: ${p.iniciativa}${p.detalle ? ` (${textoDetalle(p.detalle).replace(/ = -?\d+$/, '')})` : ''}`;

/** Lo que hace daño sin pasar por `pv` ni por aplicar desde el registro: tras ellas, la salvación de concentración de todos. */
const DANO_DIRECTO = new Set(['dano-conjuro', 'ataque-criatura', 'conjuro-criatura', 'area-en-turno', 'resolver-turno', 'terminar-turno', 'cambiar-turno', 'usar-rasgo']);
/** Las que ya la piden para los personajes (`pv`, `concentracionTras`): tras ellas, solo la de las criaturas. */
const DANO_A_MANO = new Set(['cambiar-pv', 'aplicar-dano']);

export interface AreaCombate {
  /**
   * Tras cada acción de este navegador (cofre.tsx): si ha hecho daño a quien se concentra y sigue en pie, su salvación
   * de concentración. Solo en quien la hizo, para que no se tire dos veces.
   */
  trasAccion: (a: Accion, antes: Estado, despues: Estado) => void;
  /** Daño (negativo) o curación (positivo); devuelve los PV (y los temporales) antes y después. */
  cambiarPv: (personajeId: string, delta: number) => { antes: number; despues: number; tempAntes: number; temp: number } | null;
  /** Pone los PV temporales de un personaje; 0 los quita. Devuelve si se ha podido. */
  fijarPvTemporales: (personajeId: string, n: number) => boolean;
  aplicarEfecto: (ids: string[], efecto: PlantillaEfecto) => void;
  editarEfecto: (personajeId: string, efectoId: string, cambios: PlantillaEfecto) => void;
  quitarEfecto: (personajeId: string, efectoId: string) => void;
  /** Pasa el tiempo de juego para toda la party; devuelve los efectos que se acaban. */
  pasarTiempo: (segundos: number) => string[];
  /**
   * Descanso (descanso.ts): PV y dados de golpe, hambre, cargas y usos, espacios de conjuro, agotamiento y fin de
   * los efectos que acaban. En uno corto, cada personaje gasta los dados de golpe de `gastos` (solo los suyos):
   * salen en la mesa 3D y el descanso se aplica cuando se paran (`tras`).
   */
  descansar: (ids: string[], tipo: Descanso, gastos?: Record<string, GastoDados>) => ResultadoDescanso;
  /** Lanza un conjuro: gasta el espacio, tira los dados y aplica lo que hace. `tras` acaba cuando se ha tirado todo. */
  lanzarHechizo: (eleccion: EleccionLanzamiento, opciones?: { sinGasto?: boolean }) => { ok: true; texto: string; tras: Promise<void> } | Fallo;
  /** Tira el daño pendiente de la tarjeta de un conjuro; se anota dentro de ella. */
  tirarDanoConjuro: (entradaId: string, personajeId: string | undefined, d: DanoPendiente) => Promise<void>;
  /** Mueve el área que ha dejado un conjuro en el mapa (la lleva el efecto `efectoId` de quien lo lanzó). */
  moverArea: (actorId: string, efectoId: string, plantilla: Plantilla) => string | null;
  /** Cambia el color de un área que se queda en el mapa. */
  colorArea: (actorId: string, efectoId: string, color: string) => string | null;
  /** Repite el área sobre quien esté dentro ahora: tiran su salvación y sale su tarjeta con el botón del daño. */
  repetirArea: (actorId: string, efectoId: string) => Promise<string | null>;
  /** Usa un rasgo con receta (rasgosAuto.ts): gasta, tira los dados y aplica lo que hace. */
  usarRasgo: (eleccion: EleccionRasgo, opciones?: { sinGasto?: boolean }) => { ok: true; texto: string; tras?: Promise<void> } | Fallo;
  /** Forma salvaje: se transforma en esa forma (copiada del compendio) o, con null, vuelve a la suya. El motivo si no puede. */
  formaSalvaje: (personajeId: string, habilidadId: string, forma: Omit<FormaSalvaje, 'pvPropio' | 'pvMax'> | null, opciones?: { sinGasto?: boolean }) => string | null;
  /** Otra forma con el conjuro que ya mantiene (Cambio de forma, Formas animales): polimorfar.ts. El motivo si no puede. */
  cambiarForma: (lanzadorId: string, formas: Record<string, FormaDeConjuro>, opciones?: { sinGasto?: boolean }) => string | null;
  /** [2014] Combat Wild Shape: se cura con un espacio (1d8 por nivel) estando transformado. El motivo si no puede. */
  formaCurar: (personajeId: string, nivel: number, pacto: boolean, opciones?: { sinGasto?: boolean }) => string | null;
  /** [2024] Canjea usos de Forma salvaje por espacios o al revés (Resurgimiento salvaje, Mago de la naturaleza). El motivo si no puede. */
  formaCanje: (personajeId: string, canje: CanjeForma) => string | null;
  /** La luz de la mano desde el token: ponerla (encendida), encenderla, apagarla o guardarla. El motivo si no puede. */
  luzMano: (personajeId: string, objetoId: string, modo: ModoLuz) => string | null;
  /** Los interruptores de su barra y qué hace la app con cada reacción suya (preferencias.ts). El motivo si no puede. */
  preferencias: (personajeId: string, cambios: Preferencias) => string | null;
  /** [2024] Guarda sus formas conocidas de Forma salvaje. El motivo si no puede. */
  /** Guarda su lista de bestias. `libre`: sin cupo ni límite de nivel; `nuevas`: los nombres de las de fuera de su nivel, para el registro. */
  formasConocidas: (personajeId: string, lista: ListaFormas, opciones?: { libre?: boolean; nuevas?: string[] }) => string | null;
  /** Tira la salvación de muerte y la cuenta cuando se para el dado; devuelve el motivo si no se puede. */
  tirarSalvacionMuerte: (personajeId: string) => Promise<string | null>;
  marcarSalvacionesMuerte: (personajeId: string, cambio: { exitos?: number; fallos?: number }) => void;
  // ── Combate con criaturas (encuentro.ts; A3.1) ──
  /**
   * Daño (negativo) o curación (positivo) a un personaje o a una criatura en combate. Con `tipoDano`, el daño pasa por
   * sus defensas. Devuelve lo que ha entrado y por qué (resistente, inmune…), o el motivo si no se ha hecho.
   */
  cambiarPvActor: (id: string, delta: number, tipoDano?: string) => { ok: true; dano: number; defensa: Defensa } | Fallo;
  /**
   * Añade y quita condiciones a un personaje o a una criatura; las que se añaden, con su duración y la salvación que
   * repiten en cada turno, si las tienen. Devuelve el motivo si no se ha hecho.
   */
  condicionesActor: (id: string, cambio: { anadir?: string[]; quitar?: string[]; duracion?: Duracion; salvacion?: DetalleCondicion['salvacion'] }) => string | null;
  // ── Aplicar desde el registro (aplicar.ts; A3.5) ──
  /** El DM aplica el daño o la curación de una tirada; un jugador se lo propone. Devuelve el motivo si no se ha hecho. */
  aplicarTirada: (p: PeticionAplicacion) => string | null;
  /** El DM confirma (aplica) la propuesta de un jugador. */
  confirmarAplicacion: (entradaId: string) => string | null;
  descartarAplicacion: (entradaId: string) => string | null;
  deshacerAplicacion: (entradaId: string) => string | null;
  // ── Tiradas pedidas por el DM (pedidas.ts; A3.6) ──
  pedirTirada: (datos: DatosPedida) => string | null;
  /** Tira con la hoja de ese personaje lo que pide la petición (la mesa enseña los dados) y la apunta. */
  /** `conLaVista` (por defecto, sí): una Percepción que depende de la vista, para quien es sensible al sol. */
  responderTirada: (entradaId: string, personajeId: string, conLaVista?: boolean) => Promise<string | null>;
  /** Tira la salvación que repite una condición en su turno (turnos.ts); si la supera, se acaba. */
  tirarSalvacionCondicion: (actorId: string, clave: string) => Promise<string | null>;
  /**
   * [Mesa, M-4] Lo que le toca en su turno (porTurno.ts): tira el daño, la curación o el d6 de la recarga y lo resuelve.
   * Con `aplicar` en false (salvo una recarga), lo da por resuelto sin tirar: «sin efecto este turno».
   */
  resolverPendiente: (x: PendientePorTurno, aplicar: boolean) => Promise<string | null>;
  /** Quien empieza su turno dentro de un área: tira su salvación y sale su tarjeta con el daño, o «sin efecto». */
  resolverAreaTurno: (x: AreaEnTurno, aplicar: boolean) => Promise<string | null>;
  /** El DM mete criaturas del bestiario en el combate. */
  meterCriaturas: (criaturaId: string, cantidad: number, o: { modo: ModoPv; oculta: boolean }) => string | null;
  editarInstancia: (id: string, campos: CamposInstancia) => string | null;
  quitarInstancias: (ids: string[]) => string | null;
  /** Saca del combate las que están a 0 PV y las cuenta como abatidas en el bestiario. */
  retirarDerrotadas: () => string | null;
  /** Gasta (1) o devuelve (−1) una acción legendaria de la criatura (monstruo.ts). */
  usarLegendaria: (instanciaId: string, delta: 1 | -1) => string | null;
  /** Economía de acción (economia.ts): marca un recurso como gastado o no, y los pies movidos en el turno. */
  gastarRecurso: (actorId: string, recurso: Recurso, gastado: boolean) => string | null;
  /** En combate, un ataque con arma: el primero del turno gasta la acción de Atacar (economia.ts). */
  atacarConArma: (personajeId: string, nombre: string, con?: ConArma) => string | null;
  moverseActor: (actorId: string, pies: number) => string | null;
  /** Usa una reacción del catálogo (reacciones.ts) de ese personaje: la gasta, con su espacio y su efecto, y lo anota. */
  usarReaccion: (personajeId: string, habilidadId: string) => string | null;
  /** A2.9: Contrahechizo contra el conjuro de esa entrada (con un espacio de ese nivel o el más bajo que le quede). */
  contrahechizo: (personajeId: string, habilidadId: string, entradaId: string, nivelEspacio?: number) => string | null;
  /** El DM usa una reacción del bloque de una criatura en combate. */
  reaccionCriatura: (instanciaId: string, habilidadId: string, ataqueId?: string) => string | null;
  /** El DM anuncia el conjuro que lanza una criatura (sale su tarjeta y, a quien pueda, el Contrahechizo). */
  anunciarConjuro: (instanciaId: string, nombre: string, nivel: number) => string | null;
  /** El DM suma PX a los personajes (dificultad.ts). */
  repartirPx: (porPersonaje: Record<string, number>) => string | null;
  // ── Iniciativa y turnos (iniciativa.ts; A3.2 y A3.3) ──
  /**
   * Tira la iniciativa de esos actores (el jugador, la de sus personajes): la mesa 3D enseña los dados y, cuando se
   * paran, entran en el orden. `sorprendidos`: en 2014 no actúan en la primera ronda; en 2024 tiran con desventaja.
   */
  tirarIniciativa: (ids: string[], o?: OpcionesIniciativa) => Promise<string | null>;
  /** Pone a mano la iniciativa de uno (la tiró con sus dados, o el DM la corrige): solo el total. */
  fijarIniciativa: (id: string, n: number) => string | null;
  /** Pone a mano los d20 tirados fuera de la web; el modificador sale de la hoja con lo elegido. */
  ponerDadosIniciativa: (id: string, d20: number[], o?: { opciones?: OpcionesTirada; otros?: number; sorprendido?: boolean }) => string | null;
  /** [Máster] Suma o resta algo a una iniciativa, con su motivo (0: lo quita). El desglose se conserva. */
  ajustarIniciativa: (id: string, valor: number, motivo: string) => string | null;
  /** [Máster] Quita el ajuste `i` de una iniciativa. */
  quitarAjusteIniciativa: (id: string, i: number) => string | null;
  /** Repite el d20 de una iniciativa (Afortunado, Superviviente, decisión del Máster…); con `d20`, los pone a mano. */
  repetirIniciativa: (id: string, motivo: string, d20?: number[]) => Promise<string | null>;
  /** Dos cambian su iniciativa (Alerta 2024: con un aliado dispuesto). Solo el Máster (toca la de otro). */
  intercambiarIniciativa: (a: string, b: string, motivo: string) => string | null;
  /** [Máster] El orden que ha dejado arrastrando: cada cambio va como ajuste, todo en una sola acción. */
  reordenarIniciativa: (cambios: { id: string; iniciativa: number }[]) => string | null;
  /** Los ids cuya iniciativa se está tirando ahora mismo (los dados aún ruedan). */
  tirandoIniciativa: () => ReadonlySet<string>;
  quitarDeIniciativa: (ids: string[]) => string | null;
  empezarCombate: () => string | null;
  /** El DM pasa al siguiente (1) o vuelve al anterior (-1). */
  pasarTurno: (dir: 1 | -1) => string | null;
  /** Quien juega con ese personaje termina su turno. */
  terminarTurno: (actorId: string) => string | null;
  terminarCombate: () => string | null;
  /** Da por perdida su concentración: el conjuro acaba en todos sus objetivos. */
  perderConcentracion: (personajeId: string) => string | null;
}

const ESPECTADOR = 'Modo espectador: solo puedes mirar';

export function useCombate(b: Base, reg: AreaRegistro): AreaCombate {
  const { lanzarDados, anotarTirada, tirarYAnotar } = reg;
  return useMemo<AreaCombate>(() => {
    const { estado } = b;
    const mirando = () => (b.rol ? ESPECTADOR : 'Elige quién eres para poder cambiar cosas');

    /**
     * Salvación de concentración al recibir daño. La tira la app, también si el daño lo apunta otro: no es una
     * acción de quien pulsa, sino una regla. Si la falla, el conjuro acaba en todos sus objetivos, salvo que tenga con
     * qué evitarlo (Mind Sharpener, Suerte, Inspiración…): entonces espera a que lo decida (concentracionFallada.ts).
     */
    const salvarConcentracion = (p: Personaje, conjuro: string, dano: number, desv?: string) => {
      const cd = cdConcentracion(dano, edicionPj(estado, p));
      const v = salvacionConcentracion(p, hoja(estado, p), concentracionDe(estado, p.id));
      const t = crearTirada({ quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), ...tiradaDeValor(desv ? { ...v, desv: [...(v.desv ?? []), desv] } : v, `Concentración en ${conjuro} · salvación de CON`, { salvacion: true }) });
      const falla = total(t) < cd, espera = falla && remediosConcentracion(estado, p.id, t, cd).length > 0;
      const nota = !falla ? `Supera la CD ${cd}: mantiene ${conjuro}.` : espera ? `Falla la CD ${cd}: puede evitar perder ${conjuro}.` : `Falla la CD ${cd}: pierde la concentración en ${conjuro}.`;
      void anotarTirada(t, { nota, ...(espera ? { concentracion: { conjuro, cd } } : {}) }, { regla: true })
        .then(() => { if (falla && !espera) b.hacer({ tipo: 'terminar-concentracion', personajeId: p.id }); });
    };
    /** La de una criatura: con su salvación de CON (y sus ventajas, efectos y condiciones); oculta si ella lo está. */
    const salvarConcentracionCriatura = (e: Estado, id: string, conjuro: string, dano: number, desv?: string) => {
      const cd = cdConcentracion(dano, edicionPj(e, e.personajes.find((q) => q.id === id)));
      const s = tirarSalvacion(e, id, 'con', cd, `Concentración en ${conjuro} · salvación de CON`, undefined, desv);
      if (!s) return;
      void anotarTirada(s.tirada, { nota: s.supera ? `Supera la CD ${cd}: mantiene ${conjuro}.` : `Falla la CD ${cd}: pierde la concentración en ${conjuro}.` }, { regla: true })
        .then(() => { if (!s.supera) b.hacer({ tipo: 'terminar-concentracion', personajeId: id }); });
    };
    /**
     * Tras un daño a quien se concentra: la tira la app o, con «pedir confirmación» (A5.7), se le pide en el registro
     * para que la tire su jugador (si quien aplica el daño no puede pedirla, la tira la app como siempre).
     */
    const concentracionPorDano = (p: Personaje, conjuro: string, dano: number, desv?: string) => {
      const modo = modoAutomatismo(estado, 'concentracion');
      if (modo === 'apagado' || concentracionFirme(p, conjuro)) return;
      if (modo === 'confirmar') {
        const datos: DatosPedida = { que: { tipo: 'salvacion', car: 'con' }, cd: cdConcentracion(dano, edicionPj(estado, p)), a: [p.id], motivo: `Concentración en ${conjuro}`, concentracion: conjuro };
        const cuerpo = { tipo: 'pedir-tirada' as const, entradaId: crypto.randomUUID(), datos };
        if (!motivoAccion(estado, { ...cuerpo, quien: b.nueva(cuerpo).quien }) && !b.hacer(cuerpo)) return;
      }
      salvarConcentracion(p, conjuro, dano, desv);
    };

    /** [5e] Con tres fallos de muerte una curación normal no hace nada (cambiarPv): se dice, en vez de no hacer nada callado
     *  (auditoría, «curar a un muerto»: desde el panel de vida o la Mesa no se avisaba). */
    const curaAMuerto = (p: Personaje, delta: number) => (delta > 0 && estaMuerto(p)
      ? `${primerNombre(p.nombre)} ha muerto: una curación normal no le hace efecto. Si fue un error, quítale los fallos de muerte en su ficha`
      : null);
    const pv = (personajeId: string, delta: number) => {
      const p = estado.personajes.find((x) => x.id === personajeId);
      if (!p) return null;
      const muerto = curaAMuerto(p, delta);
      if (muerto) { avisarPermiso(muerto); return null; }
      // Sin esto, un espectador veía «recibe 5 de daño» de un golpe que no se había aplicado
      if (b.hacer({ tipo: 'cambiar-pv', personajeId, delta }, { avisar: true })) return null;
      const r = cambiarPv(estado, personajeId, delta);
      // A 0 PV la concentración ya se ha perdido (reaccionarPv)
      if (delta < 0 && r.despues > 0) {
        const conjuro = concentracionDe(estado, personajeId);
        if (conjuro) concentracionPorDano(p, conjuro, -delta);
      }
      return { antes: r.antes, despues: r.despues, tempAntes: r.tempAntes, temp: r.temp };
    };

    const pvTemp = (personajeId: string, n: number) => !b.hacer({ tipo: 'pv-temporales', personajeId, n }, { avisar: true });

    // El id se decide una vez, para que repetir la acción dé siempre lo mismo
    const efecto = (ids: string[], ef: PlantillaEfecto) => { b.hacer({ tipo: 'aplicar-efecto', ids, efecto: { ...ef, id: nuevoId('ef') } }, { avisar: true }); };
    const editarEf = (personajeId: string, efectoId: string, cambios: PlantillaEfecto) => { b.hacer({ tipo: 'editar-efecto', personajeId, efectoId, cambios }, { avisar: true }); };
    const quitar = (personajeId: string, efectoId: string) => { b.hacer({ tipo: 'quitar-efecto', personajeId, efectoId }, { avisar: true }); };

    const tiempo = (segundos: number) => {
      if (b.hacer({ tipo: 'pasar-tiempo', segundos }, { avisar: true })) return [];
      return pasarTiempo(estado, estado.personajes.map((p) => p.id), segundos).terminados;
    };

    /** Lo que hace la acción al pararse los dados: si el motivo dice que no se hizo, la promesa falla (el aviso ya salió). */
    const exigir = (motivo: string | null | undefined) => { if (motivo) throw new AccionNoHecha(motivo); };

    const descansar = (ids: string[], tipo: Descanso, gastos: Record<string, GastoDados> = {}): ResultadoDescanso => {
      if (b.mirar) { avisarPermiso(mirando()); return { hechos: [], bloqueados: [], textos: [], terminados: [] }; }
      // Cada uno gasta solo los dados de golpe de los personajes que maneja
      const propios = Object.fromEntries(Object.entries(gastos).filter(([id]) => !b.sinPermiso({ personajeId: id })));
      const plan = prepararDescanso(estado, ids, tipo, propios);
      const resumen = { hechos: plan.hechos, bloqueados: plan.bloqueados, textos: plan.textos, terminados: plan.terminados };
      if (!plan.curas.length) { b.hacer({ tipo: 'descansar', plan }, { avisar: true }); return resumen; }
      // Los dados de golpe ya están tirados en el plan: la mesa los enseña y, al pararse, se aplica todo
      const tiradas = plan.curas.map((c) => {
        const p = estado.personajes.find((x) => x.id === c.personajeId)!;
        const t: Tirada = {
          id: crypto.randomUUID(), fecha: Date.now(), quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p),
          dados: c.dados, modificador: c.modificador, motivo: 'Dados de golpe · descanso corto',
        };
        lanzarDados(t);
        return { tirada: t, entrada: crearEntrada({ autor: t.nombre, quien: t.quien, tipo: 'tirada', tirada: t, nota: `Recupera ${c.cura} PV` }) };
      });
      // Si al pararse los dados ya no vale (otro descanso gastó esos dados), la promesa falla: la pantalla no dice «hecho»
      const tras = Promise.all(tiradas.map(({ tirada }) => esperarTirada(tirada.id))).then(() => exigir(b.hacer({ tipo: 'descansar', plan, tiradas }, { avisar: true })));
      return { ...resumen, tras };
    };

    /** Lo que teletransporta a quien lo usa: su casilla se elige en el mapa. */
    const pedirDestino = (actorId: string, z: { nombre: string; descripcion?: string; mueve?: number }) => {
      const t = teletransporteDe(z.nombre, z.descripcion, z.mueve);
      if (t && !t.objetivo) teletransportar({ actorId, nombre: z.nombre, pies: t.pies, andando: t.andando });
    };

    const usarRasgo = (el: EleccionRasgo, op: { sinGasto?: boolean } = {}) => {
      const sinGasto = op.sinGasto ? { sinGasto: true as const } : {};
      const sin = b.mirar ? mirando() : b.sinPermiso({ personajeId: el.personajeId });
      if (sin) return { ok: false as const, motivo: sin };
      const p = estado.personajes.find((x) => x.id === el.personajeId);
      if (!p) return { ok: false as const, motivo: 'Ese personaje ya no está' };
      const r = prepararRasgo(estado, el, bonosDeHoja(hoja(estado, p)));
      if (!r.ok) return r;
      const { plan } = r;
      const entrada = marcarLanzado(crearEntrada({ autor: primerNombre(p.nombre), quien: p.id, tipo: 'lanzamiento', lanzamiento: plan.tarjeta }));
      // Los dados del rasgo y las salvaciones de las criaturas
      const dados = [...(plan.tirada ? [plan.tirada] : []), ...(plan.dados ?? [])];
      if (!dados.length) {
        const m = b.hacer({ tipo: 'usar-rasgo', plan, entrada, ...sinGasto });
        if (!m) { pedirDestino(p.id, plan.tarjeta); pedirAccionPagada(p.id, plan.tarjeta.pide); }
        return m ? { ok: false as const, motivo: m } : { ok: true as const, texto: plan.texto };
      }
      // Los números ya están en el plan: la mesa los enseña y, al pararse, se aplica todo de una vez
      dados.forEach(lanzarDados);
      const tras = Promise.all(dados.map((t) => esperarTirada(t.id))).then(() => { exigir(b.hacer({ tipo: 'usar-rasgo', plan, entrada, ...sinGasto }, { avisar: true })); pedirDestino(p.id, plan.tarjeta); });
      return { ok: true as const, texto: plan.texto, tras };
    };

    const formaSalvaje = (personajeId: string, habilidadId: string, forma: Omit<FormaSalvaje, 'pvPropio' | 'pvMax'> | null, op: { sinGasto?: boolean } = {}) => {
      const sin = b.mirar ? mirando() : b.sinPermiso({ personajeId });
      if (sin) return sin;
      const p = estado.personajes.find((x) => x.id === personajeId);
      if (!p) return 'Ese personaje ya no está';
      const quien = primerNombre(p.nombre);
      const texto = forma ? `se transforma en ${forma.ficha.nombre}` : `vuelve a su forma${p.forma ? ` (deja de ser ${p.forma.ficha.nombre})` : ''}`;
      const entrada = crearEntrada({ autor: quien, quien: p.id, tipo: 'mensaje', emote: true, texto });
      return b.hacer({ tipo: 'forma-salvaje', personajeId, habilidadId, forma, entrada, ...(op.sinGasto ? { sinGasto: true as const } : {}) }) || null;
    };
    /** Otra forma con el conjuro que ya mantiene (Cambio de forma, Formas animales), sin gastar otro espacio. */
    const cambiarForma = (lanzadorId: string, formas: Record<string, FormaDeConjuro>, op: { sinGasto?: boolean } = {}) => {
      const sin = b.mirar ? mirando() : b.sinPermiso({ personajeId: lanzadorId });
      if (sin) return sin;
      const p = estado.personajes.find((x) => x.id === lanzadorId);
      if (!p) return 'Ese personaje ya no está';
      const quien = primerNombre(p.nombre);
      const cuales = Object.entries(formas).map(([id, f]) => `${id === p.id ? quien : primerNombre(actorDe(estado, id)?.nombre ?? '')}, ${f.ficha.nombre}`).join('; ');
      const entrada = crearEntrada({ autor: quien, quien: p.id, tipo: 'mensaje', emote: true, texto: `cambia de forma: ${cuales}` });
      return b.hacer({ tipo: 'cambiar-forma', lanzadorId, formas, entrada, ...(op.sinGasto ? { sinGasto: true as const } : {}) }) || null;
    };
    const formaCurar = (personajeId: string, nivel: number, pacto: boolean, op: { sinGasto?: boolean } = {}) => {
      const sin = b.mirar ? mirando() : b.sinPermiso({ personajeId });
      if (sin) return sin;
      const p = estado.personajes.find((x) => x.id === personajeId);
      if (!p) return 'Ese personaje ya no está';
      const quien = primerNombre(p.nombre);
      const tirada = crearTirada({ quien: p.id, nombre: quien, estilo: estiloDe(p), seleccion: { d8: nivel }, modificador: 0, motivo: 'Forma salvaje de combate · curación', minimo: 0 });
      const entrada = crearEntrada({ autor: quien, quien: p.id, tipo: 'tirada', tirada, nota: `Gasta un espacio de nivel ${nivel}${pacto ? ' (pacto)' : ''} y recupera ${total(tirada)} PV` });
      const cuerpo = { tipo: 'forma-curar' as const, personajeId, nivel, ...(pacto ? { pacto: true as const } : {}), tirada, entrada, ...(op.sinGasto ? { sinGasto: true as const } : {}) };
      const m = motivoAccion(estado, { ...cuerpo, quien: b.nueva(cuerpo).quien });
      if (m) return m;
      lanzarDados(tirada);
      void esperarTirada(tirada.id).then(() => exigir(b.hacer(cuerpo, { avisar: true }))).catch(() => undefined);
      return null;
    };
    const formaCanje = (personajeId: string, canje: CanjeForma) => {
      const sin = b.mirar ? mirando() : b.sinPermiso({ personajeId });
      if (sin) return sin;
      const p = estado.personajes.find((x) => x.id === personajeId);
      if (!p) return 'Ese personaje ya no está';
      const quien = primerNombre(p.nombre);
      const texto = canje.tipo === 'uso' ? `gasta un espacio de nivel ${canje.nivel}${canje.pacto ? ' (pacto)' : ''} y recupera un uso de Forma salvaje (Resurgimiento salvaje)`
        : canje.tipo === 'espacio' ? `gasta un uso de Forma salvaje y gana un espacio de nivel 1 (Resurgimiento salvaje)`
        : `gasta ${canje.usos} ${canje.usos === 1 ? 'uso' : 'usos'} de Forma salvaje y gana un espacio de nivel ${2 * canje.usos} (Mago de la naturaleza)`;
      const entrada = crearEntrada({ autor: quien, quien: p.id, tipo: 'mensaje', emote: true, texto });
      return b.hacer({ tipo: 'forma-canje', personajeId, canje, entrada }) || null;
    };
    const luzMano = (personajeId: string, objetoId: string, modo: ModoLuz) => {
      const sin = b.mirar ? mirando() : b.sinPermiso({ personajeId });
      if (sin) return sin;
      const p = estado.personajes.find((x) => x.id === personajeId);
      const o = estado.objetos.find((x) => x.id === objetoId);
      if (!p || !o) return 'Ya no está';
      const quien = primerNombre(p.nombre);
      const cosa = o.nombre;
      const texto = modo === 'poner' ? `${quien} coge ${cosa} en la mano y la enciende`
        : modo === 'encender' ? `${quien} enciende ${cosa}` : modo === 'apagar' ? `${quien} apaga ${cosa}` : `${quien} guarda ${cosa} en la mochila`;
      const entrada = crearEntrada({ autor: quien, quien: p.id, tipo: 'accion', texto, icono: 'efecto' });
      return b.hacer({ tipo: 'luz-mano', personajeId, objetoId, modo, entrada }) || null;
    };
    const preferencias = (personajeId: string, cambios: Preferencias) => b.hacer({ tipo: 'preferencias-pj', personajeId, ...cambios }) || null;

    const formasConocidas = (personajeId: string, l: ListaFormas, op: { libre?: boolean; nuevas?: string[] } = {}) => {
      const sin = b.mirar ? mirando() : b.sinPermiso({ personajeId });
      if (sin) return sin;
      const p = estado.personajes.find((x) => x.id === personajeId);
      if (!p) return 'Ese personaje ya no está';
      // Lo que se salta su nivel queda en el registro, para que el Máster lo vea
      const quien = primerNombre(p.nombre);
      const entrada = op.nuevas?.length ? crearEntrada({ autor: quien, quien: p.id, tipo: 'mensaje', emote: true, texto: `añade a su Forma salvaje, fuera de su nivel: ${op.nuevas.join(', ')}`.slice(0, 400) }) : undefined;
      return b.hacer({ tipo: 'formas-conocidas', personajeId, ...l, ...(op.libre ? { libre: true as const } : {}), ...(entrada ? { entrada } : {}) }) || null;
    };

    const tirarSalvacionMuerte = async (personajeId: string) => {
      const sin = b.mirar ? mirando() : b.sinPermiso({ personajeId });
      if (sin) return sin;
      const r = prepararSalvacionMuerte(estado, personajeId);
      if (!r.ok) return r.motivo;
      await anotarTirada(r.plan.tirada, { nota: r.plan.nota });
      return b.hacer({ tipo: 'salvacion-muerte', plan: r.plan });
    };

    const marcarSalvacionesMuerte = (personajeId: string, cambio: { exitos?: number; fallos?: number }) => {
      b.hacer({ tipo: 'marcar-muerte', personajeId, cambio }, { avisar: true });
    };

    const lanzarHechizo = (el: EleccionLanzamiento, op: { sinGasto?: boolean } = {}) => {
      // Basta con poder manejar a quien lanza: el conjuro sí cambia a sus objetivos, aunque sean de otro jugador
      const sin = b.mirar ? mirando() : b.sinPermiso({ personajeId: el.lanzadorId });
      if (sin) return { ok: false as const, motivo: sin };
      // Lo que el Máster tiene escondido sale en el registro como «Criatura desconocida»
      const r = prepararLanzamiento(sinNombresOcultos(estado), el);
      if (!r.ok) return r;
      const { plan } = r;
      const p = estado.personajes.find((x) => x.id === plan.lanzadorId)!;
      const autor = primerNombre(p.nombre);
      const entrada = plan.tarjeta ? marcarLanzado(crearEntrada({ autor, quien: p.id, tipo: 'lanzamiento', lanzamiento: plan.tarjeta })) : undefined;
      // Si al pararse los dados ya no se puede (sin espacios: se lanzó dos veces seguidas), no salen sus ataques
      const aplicar = () => exigir(b.hacer({ tipo: 'lanzar-hechizo', plan, ...(entrada ? { entrada } : {}), ...(op.sinGasto ? { sinGasto: true as const } : {}) }, { avisar: true }));
      // Los números ya están en el plan: la mesa los enseña y, al pararse, se aplica todo de una vez
      plan.dados.forEach(lanzarDados);
      const hecho = plan.dados.length ? Promise.all(plan.dados.map((t) => esperarTirada(t.id))).then(aplicar) : Promise.resolve(aplicar());
      const tras = hecho.then(async () => {
        if (plan.tarjeta && !plan.tarjeta.espera) pedirDestino(p.id, plan.tarjeta);
        for (const a of plan.ataques) {
          const extra: ExtraTirada = { rasgo: plan.nombre, ...(plan.iconoUrl ? { icono: plan.iconoUrl } : {}), ...(a.siguiente ? { siguiente: a.siguiente } : {}), ...(a.efectos ? { efectos: a.efectos } : {}), ...(a.objetivos ? { objetivos: a.objetivos } : {}), ...(a.alImpactar ? { alImpactar: a.alImpactar } : {}), ...(a.cobertura ? { cobertura: a.cobertura } : {}), ...(a.nota ? { nota: a.nota } : {}), ...(a.criticoSiImpacta ? { criticoSiImpacta: a.criticoSiImpacta } : {}), ...(a.ayuda ? { ayuda: a.ayuda } : {}), ...(a.alcance ? { alcance: a.alcance } : {}) };
          const tirado = await tirarYAnotar(a.tirada, extra);
          if (tirado?.tipo === 'tirada') ataqueLanzado(tirado.id, !!tirado.objetivos?.length);
        }
        // Con ataque y salvación, la salvación sale después del ataque
        if (plan.tarjetaTras) {
          const trasAtaque: EntradaRegistro = marcarLanzado(crearEntrada({ autor, quien: p.id, tipo: 'lanzamiento', lanzamiento: plan.tarjetaTras }));
          b.hacer({ tipo: 'anotar', entrada: trasAtaque });
        }
      });
      return { ok: true as const, texto: plan.texto, tras };
    };

    const tirarDanoConjuro = async (entradaId: string, personajeId: string | undefined, d: DanoPendiente) => {
      const m = b.mirar ? mirando() : b.sinPermiso(personajeId ? { personajeId } : {});
      if (m) { avisarPermiso(m); return; }
      const p = estado.personajes.find((x) => x.id === personajeId);
      const plan = prepararDanoConjuro(sinNombresOcultos(estado), { quien: p?.id ?? QUIEN_DM, nombre: p ? primerNombre(p.nombre) : 'DM', estilo: estiloDe(p) }, d);
      const entradas = plan.tiradas.map(({ tirada }, i) => crearEntrada({
        autor: tirada.nombre, quien: tirada.quien, tipo: 'tirada', tirada, respondeA: entradaId,
        ...(i === plan.tiradas.length - 1 && plan.nota ? { nota: plan.nota } : {}), ...(i === plan.tiradas.length - 1 && plan.golpes.length ? { golpes: plan.golpes } : {}),
      }));
      plan.tiradas.forEach(({ tirada }) => lanzarDados(tirada));
      await Promise.all(plan.tiradas.map(({ tirada }) => esperarTirada(tirada.id)));
      b.hacer({ tipo: 'dano-conjuro', entradaId, ...(personajeId ? { personajeId } : {}), entradas, plan }, { avisar: true });
    };

    const moverArea = (actorId: string, efectoId: string, plantilla: Plantilla) => {
      if (b.mirar) return mirando();
      return b.hacer({ tipo: 'mover-area', actorId, efectoId, plantilla }, { avisar: true }) ?? null;
    };
    const colorArea = (actorId: string, efectoId: string, color: string) => {
      if (b.mirar) return mirando();
      return b.hacer({ tipo: 'color-area', actorId, efectoId, color }, { avisar: true }) ?? null;
    };
    const repetirArea = async (actorId: string, efectoId: string) => {
      const p = estado.personajes.find((x) => x.id === actorId);
      const m = b.mirar ? mirando() : p ? b.sinPermiso({ personajeId: p.id }) : b.rol?.tipo === 'dm' ? null : 'Las criaturas las lleva el DM';
      if (m) { avisarPermiso(m); return m; }
      const a = actorDe(estado, actorId);
      const ef = a?.efectos.find((x) => x.id === efectoId);
      if (!a || !ef?.area) return 'Esa área ya no está';
      const ids = dentroDeArea(estado, actorId, ef.area, reglasMesaDe(estado).plantillas);
      const r = prepararRepeticion(sinNombresOcultos(estado), ef, ids);
      if (!r) return 'Esa área ya no está';
      r.dados.forEach(lanzarDados);
      await Promise.all(r.dados.map((t) => esperarTirada(t.id)));
      const entrada = marcarLanzado(crearEntrada({ autor: p ? primerNombre(p.nombre) : a.nombre, quien: p?.id ?? QUIEN_DM, tipo: 'lanzamiento', lanzamiento: r.tarjeta }));
      // La tabla (Nathair's Mischief) puede cambiar el suelo, y cuenta como la de este turno
      if (r.suelo !== undefined) return b.hacer({ tipo: 'area-en-turno', actorId, clave: `area:${efectoId}`, entrada, suelo: r.suelo }, { avisar: true });
      b.hacer({ tipo: 'anotar', entrada });
      return null;
    };

    const cambiarPvActor = (id: string, delta: number, tipoDano?: string) => {
      const a = actorDe(estado, id);
      if (!a) return { ok: false as const, motivo: 'Ya no está en la campaña' };
      if (delta >= 0 || !tipoDano) {
        if (a.tipo === 'personaje') {
          const p = estado.personajes.find((x) => x.id === id);
          const muerto = p && curaAMuerto(p, delta);
          if (muerto) return { ok: false as const, motivo: muerto };
          if (!pv(id, delta)) return { ok: false as const, motivo: 'No se ha podido' };
        } else { const m = b.hacer({ tipo: 'cambiar-pv', personajeId: id, delta }, { avisar: true }); if (m) return { ok: false as const, motivo: m }; }
        return { ok: true as const, dano: Math.max(0, -delta), defensa: null };
      }
      const { dano, defensa } = ajustarDano(a, -delta, tipoDano);
      // En un personaje, el daño ya ajustado pasa por lo de siempre (concentración, 0 PV)
      if (a.tipo === 'personaje') { if (dano > 0 && !pv(id, -dano)) return { ok: false as const, motivo: 'No se ha podido' }; }
      else { const m = b.hacer({ tipo: 'cambiar-pv', personajeId: id, delta, tipoDano }, { avisar: true }); if (m) return { ok: false as const, motivo: m }; }
      return { ok: true as const, dano, defensa };
    };
    const condicionesActor = (id: string, c: { anadir?: string[]; quitar?: string[]; duracion?: Duracion; salvacion?: DetalleCondicion['salvacion'] }) => {
      const { duracion, salvacion, ...cambio } = c;
      const detalle = { desde: Date.now(), ...(b.rol?.tipo === 'jugador' ? { origen: b.rol.personajeId } : {}), ...(duracion ? { duracion } : {}), ...(salvacion ? { salvacion } : {}) };
      return b.hacer({ tipo: 'condiciones', personajeId: id, ...cambio, ...(c.anadir?.length ? { detalle } : {}) }, { avisar: true });
    };
    /** Tras aplicar daño a personajes que se concentran y siguen en pie, su salvación de concentración (como siempre). */
    const concentracionTras = (p: PeticionAplicacion) => {
      if (p.cura) return;
      for (const o of p.objetivos) {
        const pj = estado.personajes.find((x) => x.id === o.id);
        const conjuro = pj && concentracionDe(estado, pj.id);
        const dano = pj ? previa(estado, pj.id, o.cantidad, p)?.hecho ?? 0 : 0;
        if (pj && conjuro && dano > 0 && pj.pvActual - Math.max(0, dano - (pj.pvTemporales ?? 0)) > 0) concentracionPorDano(pj, conjuro, dano);
      }
    };
    const aplicarTirada = (p: PeticionAplicacion) => {
      const entradaId = crypto.randomUUID();
      if (b.rol?.tipo !== 'dm') return b.hacer({ tipo: 'proponer-aplicacion', entradaId, peticion: p }, { avisar: true });
      const m = b.hacer({ tipo: 'aplicar-dano', entradaId, peticion: p }, { avisar: true });
      if (!m) concentracionTras(p);
      return m;
    };
    const confirmarAplicacion = (entradaId: string) => {
      const ap = (estado.registro ?? []).find((x) => x.id === entradaId);
      const m = b.hacer({ tipo: 'aplicar-dano', entradaId }, { avisar: true });
      if (!m && ap?.tipo === 'aplicacion') concentracionTras({ ...ap, objetivos: ap.objetivos.map((o) => ({ id: o.id, cantidad: o.cantidad })) });
      return m;
    };
    const descartarAplicacion = (entradaId: string) => b.hacer({ tipo: 'descartar-aplicacion', entradaId }, { avisar: true });
    const deshacerAplicacion = (entradaId: string) => b.hacer({ tipo: 'deshacer-aplicacion', entradaId }, { avisar: true });

    const pedirTirada = (datos: DatosPedida) => b.hacer({ tipo: 'pedir-tirada', entradaId: crypto.randomUUID(), datos }, { avisar: true });
    const perderConcentracion = (personajeId: string) => b.hacer({ tipo: 'terminar-concentracion', personajeId }, { avisar: true });
    const responderTirada = async (entradaId: string, personajeId: string, conLaVista = true) => {
      const x = (estado.registro ?? []).find((y) => y.id === entradaId);
      if (x?.tipo !== 'pedida') return 'Esa petición ya no está';
      const suya = prepararRespuesta(estado, x, personajeId, undefined, conLaVista);
      if (!suya) return 'Ese personaje ya no está';
      // La que tira el Máster por un jugador lo dice (las ocultas, siempre son suyas)
      const tirada = b.rol?.tipo === 'dm' && !x.oculta ? { ...suya, por: 'dm' as const } : suya;
      const cuerpo = { tipo: 'responder-tirada' as const, entradaId, personajeId, tirada };
      const m = motivoAccion(estado, { ...cuerpo, quien: b.nueva(cuerpo).quien });
      if (m) { avisarPermiso(m); return m; }
      lanzarDados(tirada);
      await esperarTirada(tirada.id);
      const r = b.hacer(cuerpo, { avisar: true });
      // La de concentración (A5.7), fallada: el conjuro acaba, como cuando la tira la app (o espera, si puede evitarlo)
      if (!r && x.concentracion && x.cd !== undefined && total(tirada) < x.cd && !remediosConcentracion(estado, personajeId, tirada, x.cd).length) perderConcentracion(personajeId);
      return r;
    };

    const tirarSalvacionCondicion = async (actorId: string, clave: string) => {
      if (b.mirar) { avisarPermiso(mirando()); return mirando(); }
      const r = prepararSalvacionCondicion(estado, actorId, clave);
      if (!r.ok) { avisarPermiso(r.motivo); return r.motivo; }
      const { tirada, exito, nota, dano } = r;
      const cuerpo = { tipo: 'salvar-condicion' as const, actorId, clave, exito, ...(dano ? { dano } : {}), ...(estado.encuentro?.turnoDesde !== undefined ? { turno: estado.encuentro.turnoDesde } : {}) };
      const m = motivoAccion(estado, { ...cuerpo, quien: b.nueva(cuerpo).quien });
      if (m) { avisarPermiso(m); return m; }
      // La de una criatura escondida solo la ve el DM: se anota en su navegador, no en el registro de todos
      if (tirada.privada) { await anotarTirada(tirada, { nota }); return b.hacer(cuerpo, { avisar: true }); }
      lanzarDados(tirada);
      await esperarTirada(tirada.id);
      if (dano) { lanzarDados(dano); await esperarTirada(dano.id); }
      const entrada = crearEntrada({ autor: tirada.nombre, quien: tirada.quien, tipo: 'tirada', tirada, nota });
      return b.hacer({ ...cuerpo, entrada, tirada }, { avisar: true });
    };
    const resolverPendiente = async (x: PendientePorTurno, aplicar: boolean) => {
      if (b.mirar) { avisarPermiso(mirando()); return mirando(); }
      const tirada = aplicar || x.tipo === 'recarga' ? tirarPorTurno(estado, x) : null;
      const cuerpo = { tipo: 'resolver-turno' as const, actorId: x.actorId, clave: x.clave, tirada, aplicar };
      const m = motivoAccion(estado, { ...cuerpo, quien: b.nueva(cuerpo).quien });
      if (m) { avisarPermiso(m); return m; }
      // La acción ya apunta la tirada en el registro: aquí solo ruedan los dados (los de una escondida, ni eso)
      if (tirada && !tirada.privada) { lanzarDados(tirada); await esperarTirada(tirada.id); }
      return b.hacer(cuerpo, { avisar: true });
    };
    const resolverAreaTurno = async (x: AreaEnTurno, aplicar: boolean) => {
      if (b.mirar) { avisarPermiso(mirando()); return mirando(); }
      const base = { tipo: 'area-en-turno' as const, actorId: x.actorId, clave: x.clave };
      const m = motivoAccion(estado, { ...base, quien: b.nueva(base).quien });
      if (m) { avisarPermiso(m); return m; }
      if (!aplicar) return b.hacer(base, { avisar: true });
      const ef = actorDe(estado, x.lanzadorId)?.efectos.find((y) => y.id === x.efectoId);
      const r = ef && prepararRepeticion(sinNombresOcultos(estado), x.pies ? conPies(ef, x.pies) : ef, x.tabla && ef.area ? dentroDeArea(estado, x.actorId, ef.area, reglasMesaDe(estado).plantillas) : [x.actorId], undefined, x.clave.endsWith(CLAVE_FIN));
      if (!r) return 'Esa área ya no está';
      r.dados.forEach(lanzarDados);
      await Promise.all(r.dados.map((t) => esperarTirada(t.id)));
      const p = estado.personajes.find((y) => y.id === x.actorId);
      const entrada = marcarLanzado(crearEntrada({ autor: p ? primerNombre(p.nombre) : 'DM', quien: p?.id ?? QUIEN_DM, tipo: 'lanzamiento', lanzamiento: r.tarjeta }));
      return b.hacer({ ...base, entrada, ...(r.suelo !== undefined ? { suelo: r.suelo } : {}) }, { avisar: true });
    };
    const meterCriaturas = (criaturaId: string, cantidad: number, o: { modo: ModoPv; oculta: boolean }) => {
      const r = prepararInstancias(estado, criaturaId, cantidad, { ...o, idBase: crypto.randomUUID() });
      if (!r.ok) return r.motivo;
      return b.hacer({ tipo: 'crear-instancias', instancias: r.instancias }, { avisar: true });
    };
    const editarInstancia = (instanciaId: string, campos: CamposInstancia) => b.hacer({ tipo: 'editar-instancia', instanciaId, campos }, { avisar: true });
    const quitarInstancias = (ids: string[]) => b.hacer({ tipo: 'quitar-instancias', ids }, { avisar: true });
    const retirarDerrotadas = () => b.hacer({ tipo: 'retirar-derrotadas' }, { avisar: true });
    const usarLegendaria = (instanciaId: string, delta: 1 | -1) => b.hacer({ tipo: 'legendaria', instanciaId, delta }, { avisar: true });
    const gastarRecurso = (actorId: string, recurso: Recurso, gastado: boolean) => b.hacer({ tipo: 'gastar', actorId, recurso, gastado }, { avisar: true });
    const atacarConArma = (personajeId: string, nombre: string, con?: ConArma) => b.hacer({ tipo: 'atacar-arma', personajeId, nombre, ...(con ? { con } : {}) });
    const moverseActor = (actorId: string, pies: number) => b.hacer({ tipo: 'moverse', actorId, pies }, { avisar: true });
    const usarReaccion = (personajeId: string, habilidadId: string) => {
      const p = estado.personajes.find((x) => x.id === personajeId);
      const r = reaccionesDe(estado, personajeId, 'te-atacan').concat(reaccionesDe(estado, personajeId, 'te-danan')).find((x) => x.habilidad.id === habilidadId);
      if (!p || !r) return 'Esa reacción ya no se puede usar';
      // Como un «/me» en el registro: «usa Escudo como reacción: +5 a la CA…»
      const entrada = crearEntrada({ autor: primerNombre(p.nombre), quien: p.id, tipo: 'mensaje', emote: true, texto: `usa ${r.habilidad.nombre} como reacción: ${r.def.texto}` });
      return b.hacer({ tipo: 'usar-reaccion', personajeId, habilidadId, entrada, efectoId: nuevoId('ef') }, { avisar: true });
    };
    const contrahechizo = (personajeId: string, habilidadId: string, entradaId: string, nivelEspacio?: number) => {
      const r = prepararContrahechizo(estado, personajeId, habilidadId, entradaId, { nivelEspacio });
      if (!r.ok) { avisarPermiso(r.motivo); return r.motivo; }
      return b.hacer({ tipo: 'contrahechizo', personajeId, habilidadId, entradaId, plan: r.plan }, { avisar: true });
    };
    const reaccionCriatura = (instanciaId: string, habilidadId: string, ataqueId?: string) => {
      // El dado que pide (el d20 de la desventaja, lo que resta) viaja en la acción
      const h = ataqueId ? reaccionesCriatura(estado, instanciaId).find((x) => x.habilidad.id === habilidadId)?.habilidad : undefined;
      const caras = h && caraDeReaccion(h);
      return b.hacer({ tipo: 'reaccion-criatura', instanciaId, habilidadId, ...(ataqueId ? { ataqueId } : {}), ...(caras ? { dado: azar(caras) } : {}) }, { avisar: true });
    };
    const anunciarConjuro = (instanciaId: string, nombre: string, nivel: number) => b.hacer({ tipo: 'anunciar-conjuro', instanciaId, nombre, nivel }, { avisar: true });
    const repartirPx = (porPersonaje: Record<string, number>) => b.hacer({ tipo: 'repartir-px', porPersonaje }, { avisar: true });

    const por = (): 'dm' | 'jugador' => (b.rol?.tipo === 'dm' ? 'dm' : 'jugador');
    const fallar = (m: string) => { avisarPermiso(m); return m; };
    const puestoDe = (id: string) => b.estado.encuentro?.orden.find((p) => p.id === id);
    const nombreDe = (id: string) => actorDe(b.estado, id)?.nombre ?? '';

    const tirarIniciativa = async (ids: string[], o: OpcionesIniciativa = {}) => {
      if (b.mirar) return fallar(mirando());
      // Un doble clic, o dos botones a la vez: la de quien ya está rodando no se vuelve a tirar
      const rodando = ids.filter((id) => tirandoAhora.has(id));
      if (rodando.length) return fallar(`Ya se está tirando la iniciativa de ${rodando.map(nombreDe).join(', ')}`);
      const pedidos = o.siFalta ? ids.filter((id) => !puestoDe(id)) : ids;
      if (o.siFalta && !pedidos.length) return fallar('Ya tenía iniciativa: ábrela para cambiarla');
      const plan = prepararIniciativa(estado, pedidos, { ...o, por: por() });
      if (!plan.puestos.length) return fallar('No hay a quién tirarle la iniciativa');
      // El permiso se mira antes de tirar; los puestos ya van tirados en la acción y entran cuando se paran los dados
      const a = b.nueva({ tipo: 'iniciativa', puestos: plan.puestos, ...(o.siFalta ? { siFalta: true } : {}) });
      const m = motivoAccion(estado, a);
      if (m) return fallar(m);
      for (const p of plan.puestos) tirandoAhora.add(p.id);
      try {
        await Promise.all(plan.tiradas.map((t) => anotarTirada(t)));
        const error = b.hacerAccion(a, { avisar: true });
        if (!error) o.alHecho?.(plan.puestos);
        return error;
      } finally {
        for (const p of plan.puestos) tirandoAhora.delete(p.id);
      }
    };
    const fijarIniciativa = (id: string, n: number) => {
      if (!Number.isInteger(n) || n < -20 || n > 99) return fallar('La iniciativa tiene que ser un número entero entre −20 y 99');
      const p = puestoFijo(estado, id, n, undefined, por());
      if (!p) return fallar('Ya no está en el combate');
      return b.hacer({ tipo: 'iniciativa', puestos: [p] }, { avisar: true });
    };
    const ponerDadosIniciativa = (id: string, d20: number[], o: { opciones?: OpcionesTirada; otros?: number; sorprendido?: boolean } = {}) => {
      if (!d20.length || d20.some((x) => !Number.isInteger(x) || x < 1 || x > 20)) return fallar('Cada d20 va del 1 al 20');
      const p = puestoConDados(estado, id, d20, { ...o, por: por() });
      if (!p) return fallar(d20.length === 2 ? 'Dos d20 solo con ventaja o desventaja' : 'Ya no está en el combate');
      // Lo que ya sumó el Máster se queda
      const ya = puestoDe(id)?.detalle?.ajustes ?? [];
      const conAjustes = ya.reduce((x, a) => ajustar(x, a.valor, a.motivo), p);
      return b.hacer({ tipo: 'iniciativa', puestos: [conAjustes] }, { avisar: true });
    };
    const ajustarIniciativa = (id: string, valor: number, motivo: string) => {
      const p = puestoDe(id);
      if (!p) return fallar('No tiene iniciativa todavía');
      if (!Number.isInteger(valor) || Math.abs(valor) > 40) return fallar('El ajuste tiene que ser un número entero');
      return b.hacer({ tipo: 'iniciativa', puestos: [ajustar(p, valor, motivo)] }, { avisar: true });
    };
    const quitarAjusteIniciativa = (id: string, i: number) => {
      const p = puestoDe(id);
      if (!p) return fallar('No tiene iniciativa todavía');
      return b.hacer({ tipo: 'iniciativa', puestos: [quitarAjuste(p, i)] }, { avisar: true });
    };
    const repetirIniciativa = async (id: string, motivo: string, d20?: number[]) => {
      if (b.mirar) return fallar(mirando());
      const p = puestoDe(id);
      if (!p) return fallar('No tiene iniciativa todavía');
      if (p.detalle?.como === 'total' || !p.detalle) return fallar('Esta iniciativa se puso a mano: corrígela a mano');
      if (tirandoAhora.has(id)) return fallar(`Ya se está tirando la iniciativa de ${nombreDe(id)}`);
      const n = p.detalle.d20?.length ?? 1;
      if (d20) {
        if (d20.length !== n || d20.some((x) => !Number.isInteger(x) || x < 1 || x > 20)) return fallar('Cada d20 va del 1 al 20');
        return b.hacer({ tipo: 'iniciativa', puestos: [repetir(p, d20, motivo, por())] }, { avisar: true });
      }
      // Otra tirada con la web: los d20 (dos con ventaja o desventaja) y el mismo modificador
      const pj = b.estado.personajes.find((x) => x.id === id);
      const i = pj ? undefined : instancia(b.estado, id);
      const t = crearTirada({
        quien: pj ? pj.id : QUIEN_DM, nombre: pj ? primerNombre(pj.nombre) : i?.nombre ?? '', estilo: pj ? estiloDe(pj) : ESTILO_DM,
        seleccion: { d20: n }, modificador: 0, motivo: `Iniciativa · repetida (${motivo})`.slice(0, 120),
        ...(n > 1 && p.detalle.modo ? { modo: p.detalle.modo } : {}), sinCritico: true, ...(i?.oculta ? { privada: true } : {}),
      });
      const nuevo = repetir(p, t.dados.map((d) => d.valor), motivo, por());
      const a = b.nueva({ tipo: 'iniciativa', puestos: [nuevo] });
      const m = motivoAccion(estado, a);
      if (m) return fallar(m);
      tirandoAhora.add(id);
      try {
        await anotarTirada(t);
        return b.hacerAccion(a, { avisar: true });
      } finally { tirandoAhora.delete(id); }
    };
    const intercambiarIniciativa = (ida: string, idb: string, motivo: string) => {
      const pa = puestoDe(ida), pb = puestoDe(idb);
      if (!pa || !pb || ida === idb) return fallar('Los dos tienen que tener iniciativa');
      // El nombre de una criatura oculta no va en el desglose del otro (lo ven todos)
      const visible = (id: string) => (instancia(b.estado, id)?.oculta ? undefined : primerNombre(nombreDe(id)));
      const [na, nb] = intercambiar(pa, pb, motivo, { a: visible(ida), b: visible(idb) });
      return b.hacer({ tipo: 'iniciativa', puestos: [na, nb] }, { avisar: true });
    };
    const reordenarIniciativa = (cambios: { id: string; iniciativa: number }[]) => {
      const puestos = cambios.flatMap((c) => {
        const p = puestoDe(c.id);
        if (!p) return [];
        const previo = (p.detalle?.ajustes ?? []).find((x) => x.motivo === 'Orden cambiado por el Máster')?.valor ?? 0;
        return [ajustar(p, c.iniciativa - p.iniciativa + previo, 'Orden cambiado por el Máster')];
      });
      if (!puestos.length) return null;
      return b.hacer({ tipo: 'iniciativa', puestos }, { avisar: true });
    };
    const tirandoIniciativa = () => tirandoAhora as ReadonlySet<string>;
    const quitarDeIniciativa = (ids: string[]) => b.hacer({ tipo: 'quitar-de-iniciativa', ids }, { avisar: true });
    const empezarCombate = () => b.hacer({ tipo: 'empezar-combate' }, { avisar: true });
    const pasarTurno = (dir: 1 | -1) => b.hacer({ tipo: 'cambiar-turno', dir, desde: estado.encuentro?.turno ?? null }, { avisar: true });
    const terminarTurno = (actorId: string) => b.hacer({ tipo: 'terminar-turno', actorId }, { avisar: true });
    const terminarCombate = () => b.hacer({ tipo: 'terminar-combate' }, { avisar: true });

    const trasAccion = (a: Accion, antes: Estado, despues: Estado) => {
      const directo = DANO_DIRECTO.has(a.tipo);
      if (!directo && !DANO_A_MANO.has(a.tipo)) return;
      if (modoAutomatismo(despues, 'concentracion') === 'apagado') return;
      const autor = autorDelDano(despues, a);
      for (const d of danosConcentracion(antes, despues, !directo)) {
        const p = despues.personajes.find((x) => x.id === d.id);
        const desv = rompeConcentracion(despues, autor, d.id);
        if (p) concentracionPorDano(p, d.conjuro, d.dano, desv);
        else salvarConcentracionCriatura(despues, d.id, d.conjuro, d.dano, desv);
      }
    };

    return {
      trasAccion,
      cambiarPvActor, condicionesActor, usarLegendaria, repartirPx, usarReaccion, contrahechizo, reaccionCriatura, anunciarConjuro, gastarRecurso, atacarConArma, moverseActor, tirarSalvacionCondicion, resolverPendiente, resolverAreaTurno, pedirTirada, responderTirada, perderConcentracion, meterCriaturas, aplicarTirada, confirmarAplicacion, descartarAplicacion, deshacerAplicacion, editarInstancia, quitarInstancias, retirarDerrotadas,
      tirarIniciativa, fijarIniciativa, ponerDadosIniciativa, ajustarIniciativa, quitarAjusteIniciativa, repetirIniciativa, intercambiarIniciativa, reordenarIniciativa, tirandoIniciativa,
      quitarDeIniciativa, empezarCombate, pasarTurno, terminarTurno, terminarCombate,
      cambiarPv: pv, fijarPvTemporales: pvTemp, aplicarEfecto: efecto, editarEfecto: editarEf, quitarEfecto: quitar, pasarTiempo: tiempo, descansar,
      lanzarHechizo, tirarDanoConjuro, moverArea, colorArea, repetirArea, usarRasgo, formaSalvaje, cambiarForma, formaCurar, formaCanje, luzMano, preferencias, formasConocidas, tirarSalvacionMuerte, marcarSalvacionesMuerte,
    };
  }, [b, lanzarDados, anotarTirada, tirarYAnotar]);
}

/** Una acción que no se hizo al pararse los dados; su aviso ya ha salido, así que quien espera solo deja de seguir. */
export class AccionNoHecha extends Error {}
