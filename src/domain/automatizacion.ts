// Reglas que la app aplica sola (herramienta «automatizacion»), sin que nadie tenga que acordarse:
// caer a 0 PV deja inconsciente y acaba con la concentración, curarse lo levanta y reinicia las salvaciones de muerte,
// y recibir daño mientras se mantiene un conjuro pide una salvación de concentración. Son funciones puras:
// `reaccionarPv` se repite igual cuando la sincronización vuelve a aplicar un cambio sobre un estado más nuevo.

import { esCierraHeridas } from './pasivasObjeto';
import { sobraDeForma, volverDeForma } from './formaSalvaje';
import { automatico } from './automatismos';
import { condicionDe, conDerribado, reglaDe } from './condiciones';
import { conDadosDe, modoDeValor } from './ataques';
import { combinarModos, crearTirada, criticoDe, estiloDe, total, type Tirada } from './dados';
import { aplicar, valor } from './efectos';
import { edicionDe, edicionDeActor, edicionPj, type Edicion } from './ediciones';
import { usa } from './herramientas';
import { fijarGuarda, pvGuarda } from './guardas';
import { hoja } from './hoja';
import { concentracionFirme, noCaeCon, noCaeDeEfecto, PROTECTORES, PROTECTORES_USADO } from './pasivasNivel';
import { cambiarPv } from './personajes';
import { suerteMediano } from './pasivasClase';
import { conArmaduraPesada, FURIA, primerNombre } from './reglas';
import type { Estado, Instancia, Personaje } from './tipos';
import { aplicarEfecto, concentracionDe, quitarEfecto, terminarConcentracion } from './uso';
import { conPersonaje as fijar } from './conPersonaje';

const INCONSCIENTE = 'inconsciente';

/**
 * Quien se concentraba y ha recibido daño en este cambio, sigue en pie y sigue concentrado: le toca su salvación de
 * concentración (la tira la app, ui de combate). Personajes y criaturas; `soloCriaturas` para los caminos que ya la
 * piden para los personajes (daño a mano, aplicar desde el registro). El daño cuenta también lo que se llevan los PV
 * temporales: «whenever you take damage».
 */
export function danosConcentracion(antes: Estado, despues: Estado, soloCriaturas = false): { id: string; conjuro: string; dano: number }[] {
  const r: { id: string; conjuro: string; dano: number }[] = [];
  const pares: [{ id: string; pvActual: number; pvTemporales?: number }, { id: string; pvActual: number; pvTemporales?: number } | undefined][] = [
    ...(soloCriaturas ? [] : antes.personajes.map((p) => [p, despues.personajes.find((x) => x.id === p.id)] as const)),
    ...(antes.instancias ?? []).map((i) => [i, (despues.instancias ?? []).find((x) => x.id === i.id)] as const),
  ].map(([a, d]) => [a, d]);
  for (const [a, d] of pares) {
    if (!d || d.pvActual <= 0) continue;
    const dano = (a.pvActual + (a.pvTemporales ?? 0)) - (d.pvActual + (d.pvTemporales ?? 0));
    if (dano <= 0) continue;
    const conjuro = concentracionDe(antes, a.id);
    if (conjuro && concentracionDe(despues, a.id)) r.push({ id: a.id, conjuro, dano });
  }
  return r;
}

/** [5e] Con tres éxitos queda estable; con tres fallos, muere. */
export const SALVACIONES_MUERTE = 3;
const CD_MUERTE = 10;


const sinMuerte = (p: Personaje): Personaje => { const { muerte: _m, ...resto } = p; return resto; };

/**
 * [5.5e] La Furia acaba si se pone armadura pesada. Tras cualquier cambio (equiparla arrastrando, desde el editor…),
 * quien de 2024 esté en Furia con armadura pesada deja de estarlo. En 2014 sigue en Furia, pero sin efecto (hoja.ts).
 */
export function acabarFuriaConPesada(e: Estado): Estado {
  if (!automatico(e, 'recetas')) return e;
  const acaba = new Set(e.personajes
    .filter((p) => p.efectos?.some((ef) => ef.nombre === FURIA) && edicionPj(e, p) === '2024' && conArmaduraPesada(e, p.id))
    .map((p) => p.id));
  if (!acaba.size) return e;
  return { ...e, personajes: e.personajes.map((p) => (acaba.has(p.id) ? { ...p, efectos: (p.efectos ?? []).filter((ef) => ef.nombre !== FURIA) } : p)) };
}

/** Lo que solo dura mientras lleve otro efecto suyo (`mientras`: la Furia salvaje con la Furia) se va con él. */
export function acabarLoQueDepende(e: Estado): Estado {
  const sobra = (p: Personaje) => (p.efectos ?? []).some((ef) => ef.mientras && !p.efectos!.some((x) => x.nombre === ef.mientras));
  if (!e.personajes.some(sobra)) return e;
  return { ...e, personajes: e.personajes.map((p) => (sobra(p) ? { ...p, efectos: p.efectos!.filter((ef) => !ef.mientras || p.efectos!.some((x) => x.nombre === ef.mientras)) } : p)) };
}

/**
 * Compara el antes y el después de un cambio, venga de donde venga (daño a mano, conjuro, objeto, descanso): solo
 * reacciona al cruzar el 0, así que quitar a mano la condición a quien sigue a 0 PV no la vuelve a poner.
 * `alDeshacer`: las condiciones son las que tenía (quien dormía cuando le pegaron sigue dormido), no se despierta a nadie.
 */
export function reaccionarPv(antes: Estado, despues: Estado, alDeshacer = false): Estado {
  if ((antes.personajes === despues.personajes && antes.instancias === despues.instancias) || !usa(despues, 'automatizacion')) return despues;
  let r = despues;
  const ed = edicionDe(despues);
  // [5e] Quedar incapacitado (paralizado, aturdido, dormido…) acaba con la concentración
  const incapacitado = (p: Pick<Personaje | Instancia, 'condiciones'>) => p.condiciones.some((c) => { const id = condicionDe(c); return !!id && !!reglaDe(id, ed).mecanica?.incapacitado; });
  // [5e] Las criaturas también: a 0 PV (muerta o fuera de combate) o incapacitada, pierde su concentración
  // (2014: «Being incapacitated or killed»; 2024: «Incapacitated or Dead»)
  for (const i of despues.instancias ?? []) {
    const previa = (antes.instancias ?? []).find((x) => x.id === i.id);
    if (!previa || previa === i) continue;
    if ((previa.pvActual > 0 && i.pvActual <= 0) || (!incapacitado(previa) && incapacitado(i))) r = terminarConcentracion(r, i.id);
  }
  for (const p of despues.personajes) {
    const previo = antes.personajes.find((x) => x.id === p.id);
    if (previo && !incapacitado(previo) && incapacitado(p)) r = terminarConcentracion(r, p.id);
    if (!previo || previo.pvActual === p.pvActual || !automatico(despues, 'ceroPv')) continue;
    if (previo.pvActual > 0 && p.pvActual === 0) {
      // [5e] Inconsciente pierde la concentración
      r = terminarConcentracion(r, p.id);
      // Las salvaciones empiezan de cero, salvo si este mismo golpe las ha cambiado (daño masivo: muerte directa)
      r = fijar(r, p.id, (x) => {
        const limpio = p.muerte === previo.muerte ? sinMuerte(x) : x;
        // [5e] Y cae derribado: sigue así al recuperar PV (conDerribado)
        return limpio.condiciones.some((c) => condicionDe(c) === INCONSCIENTE) ? limpio : { ...limpio, condiciones: conDerribado(limpio.condiciones, [...limpio.condiciones, INCONSCIENTE]) };
      });
    } else if (previo.pvActual === 0 && p.pvActual > 0) {
      // [5e] Recuperar PV levanta y reinicia las salvaciones de muerte
      r = fijar(r, p.id, (x) => (alDeshacer ? sinMuerte(x) : { ...sinMuerte(x), condiciones: x.condiciones.filter((c) => condicionDe(c) !== INCONSCIENTE) }));
    }
  }
  return r;
}

/** [5e] CD de la salvación de concentración: 10 o la mitad del daño, lo que sea mayor (en 2024, hasta 30). */
export function cdConcentracion(dano: number, edicion: Edicion): number {
  const cd = Math.max(10, Math.floor(dano / 2));
  return edicion === '2024' ? Math.min(30, cd) : cd;
}

/** La CD que tiene que superar ese actor para no perder la concentración con ese daño; undefined si no se concentra o si el daño no se la quita (Relentless Hunter). */
export function cdPorDano(e: Estado, id: string, dano: number): number | undefined {
  const conjuro = dano > 0 ? concentracionDe(e, id) : null;
  if (!conjuro) return undefined;
  const p = e.personajes.find((x) => x.id === id);
  return p && concentracionFirme(p, conjuro) ? undefined : cdConcentracion(dano, edicionDeActor(e, id));
}

// ── Salvaciones de muerte ──────────────────────────────────────────

export type EstadoMuerte = 'consciente' | 'cayendo' | 'estable' | 'muerto';

export function estadoMuerte(p: Pick<Personaje, 'pvActual' | 'muerte'>): EstadoMuerte {
  if ((p.muerte?.fallos ?? 0) >= SALVACIONES_MUERTE) return 'muerto';
  if (p.pvActual > 0) return 'consciente';
  return (p.muerte?.exitos ?? 0) >= SALVACIONES_MUERTE ? 'estable' : 'cayendo';
}

/**
 * Daño a un personaje con lo que implica estar a 0 PV. [5e] A 0 PV, cada golpe es un fallo y acaba con la estabilidad;
 * si lo que sobra del golpe llega a sus PV máximos, muere en el acto. Un crítico son dos fallos («If the damage is from a
 * critical hit, you suffer two failures instead», PHB 2014 y 2024): `critico` lo dice quien aplica el golpe.
 */
export function recibirDano(e: Estado, id: string, n: number, critico = false): Estado {
  const p = e.personajes.find((x) => x.id === id);
  // El Arcane Ward recibe el golpe en su lugar; a quien lo lleva solo le llega lo que sobra (guardas.ts)
  const guarda = pvGuarda(p);
  if (guarda > 0) {
    const sin = fijarGuarda(e, id, guarda - Math.min(guarda, n));
    return n > guarda ? recibirDano(sin, id, n - guarda, critico) : sin;
  }
  // [2014] Forma salvaje: si el golpe deja a la bestia a 0, vuelve a su forma y le llega lo que sobra («any excess
  // damage carries over to your normal form»). Lo que sigue (caer, salvaciones de muerte) ya es con sus PV de siempre
  const sobra = p ? sobraDeForma(p, n) : null;
  if (p && sobra != null) {
    const vuelto = volverDeForma(cambiarPv(e, id, -n).estado, id);
    return sobra > 0 ? recibirDano(vuelto, id, sobra, critico) : vuelto;
  }
  const r = cambiarPv(e, id, -n);
  if (!p || r.despues > 0 || !automatico(e, 'ceroPv')) return r.estado;
  const pasa = n - (r.tempAntes - r.temp);
  if (pasa <= 0) return r.estado;
  if (pasa - r.antes >= hoja(e, p).pvMax.total) return fijar(r.estado, id, (x) => ({ ...x, muerte: { exitos: x.muerte?.exitos ?? 0, fallos: SALVACIONES_MUERTE } }));
  // [5e] Aguante incansable (semiorco, orco 2024): «you can drop to 1 hit point instead», una vez por descanso largo.
  // Siempre conviene: se aplica solo y gasta su uso
  if (r.antes > 0) {
    // Primero lo que lleva puesto y salta sin elegir: Death Ward, el Don de los protectores
    const lleva = noCaeDeEfecto(e, p);
    if (lleva) {
      const x = fijar(quitarEfecto(r.estado, id, lleva.efecto.id), id, (y) => ({ ...y, pvActual: lleva.pv }));
      // [TCE y 2024] «Once this magic is triggered, no creature can benefit from it until you finish a long rest»: su nombre sigue escrito
      return lleva.efecto.nombre === PROTECTORES && lleva.efecto.lanzadorId
        ? aplicarEfecto(fijar(r.estado, id, (y) => ({ ...y, pvActual: lleva.pv })), [lleva.efecto.lanzadorId], { id: `${lleva.efecto.id}-usado`, nombre: PROTECTORES_USADO, duracion: { tipo: 'descanso', descanso: 'largo' }, modificadores: [] })
        : x;
    }
    // Y los de clase: Undying Sentinel, Ancient Might, Mastery of Death (pasivasNivel.ts)
    const aguante = noCaeCon(p, hoja(e, p).pvMax.total);
    if (aguante) {
      const { habilidadId, max, recarga } = aguante.pagaDe;
      return fijar(aguante.deja ? aplicarEfecto(r.estado, [id], { ...aguante.deja, id: `ef-${habilidadId}` }) : r.estado, id, (x) => ({
        ...x, pvActual: aguante.pv,
        habilidades: (x.habilidades ?? []).map((h) => (h.id === habilidadId ? { ...h, usosMax: h.usosMax ?? max, recarga: h.recarga ?? recarga, usos: (h.usos ?? h.usosMax ?? max) - 1 } : h)),
      }));
    }
    return r.estado;
  }
  return fijar(r.estado, id, (x) => {
    const estable = estadoMuerte(x) === 'estable';
    return { ...x, muerte: { exitos: estable ? 0 : x.muerte?.exitos ?? 0, fallos: Math.min(SALVACIONES_MUERTE, (x.muerte?.fallos ?? 0) + (critico ? 2 : 1)) } };
  });
}

export interface PlanMuerte {
  personajeId: string;
  tirada: Tirada;
  resultado: 'levanta' | 'exito' | 'fallo' | 'dos-fallos';
  /** Lo que cuenta el registro. */
  nota: string;
}

/**
 * Tira la salvación. [5e] Es un d20 sin modificadores contra CD 10: un 20 natural levanta con 1 PV y un 1 natural son
 * dos fallos. Le afecta lo que afecta a cualquier salvación: el agotamiento según la edición y la ventaja de Faro de
 * esperanza.
 */
export function prepararSalvacionMuerte(e: Estado, id: string, generar?: (caras: number) => number): { ok: true; plan: PlanMuerte } | { ok: false; motivo: string } {
  const p = e.personajes.find((x) => x.id === id);
  if (!p) return { ok: false, motivo: 'Ese personaje ya no está' };
  const quien = primerNombre(p.nombre);
  const situacion = estadoMuerte(p);
  if (situacion === 'consciente') return { ok: false, motivo: `${quien} no está a 0 PV` };
  if (situacion === 'estable') return { ok: false, motivo: `${quien} está estable: no hace falta tirar` };
  if (situacion === 'muerto') return { ok: false, motivo: `${quien} ha muerto` };

  const h = hoja(e, p);
  const cond = h.condiciones;
  // Es una salvación: cuentan los bonos a todas las salvaciones (Bendecir, Capa de protección, Aura de protección) y
  // los de las de muerte; la ventaja de Durable o Faro de esperanza llega marcada (`aplicaA: ['salv:muerte']`)
  const bonos = aplicar(valor(0, ''), h.mods, ['salv:todas', 'salv:muerte']);
  const desv = cond.desvSalv.length > 0;
  const modo = combinarModos(desv ? 'desventaja' : undefined, modoDeValor(bonos));
  const { seleccion, modificador } = conDadosDe({ d20: modo ? 2 : 1 }, bonos);
  // Suerte del mediano: [2014] «When you roll a 1 on … saving throw, you can reroll»; [2024] «on the d20 of a D20 Test»
  const suerte = suerteMediano(p);
  const tirada = crearTirada({
    quien: p.id, nombre: quien, estilo: estiloDe(p), seleccion, modificador: bonos.total + modificador - (cond.penD20 ?? 0),
    motivo: 'Salvación de muerte', ...(modo ? { modo } : {}), ...(suerte ? { ajusteDados: { ...suerte, caras: 20 } } : {}),
  }, generar);

  const natural = criticoDe(tirada);
  // [2024] Periapt of Wound Closure: «you can change a roll of 9 or lower to a 10, turning a failed save into a successful one»
  const cierra = natural !== 'exito' && (natural === 'pifia' || total(tirada) < CD_MUERTE) && h.activos.some((o) => esCierraHeridas(o) && (o.edicion ?? h.edicion) === '2024');
  const resultado: PlanMuerte['resultado'] = cierra ? 'exito' : natural === 'exito' ? 'levanta' : natural === 'pifia' ? 'dos-fallos' : total(tirada) >= CD_MUERTE ? 'exito' : 'fallo';
  const exitos = (p.muerte?.exitos ?? 0) + 1;
  const fallos = (p.muerte?.fallos ?? 0) + (resultado === 'dos-fallos' ? 2 : 1);
  const textoFallo = resultado === 'dos-fallos' ? '1 natural, dos fallos' : 'Fallo';
  const nota = resultado === 'levanta' ? `¡20 natural! ${quien} se levanta con 1 PV.`
    : resultado === 'exito' ? (exitos >= SALVACIONES_MUERTE ? `Éxito ${exitos}/3: ${quien} queda estable.` : `Éxito ${exitos}/3.`)
    : fallos >= SALVACIONES_MUERTE ? `${textoFallo}: ${quien} ha muerto.`
    : `${textoFallo} (${fallos}/3).`;
  return { ok: true, plan: { personajeId: p.id, tirada, resultado, nota: cierra ? `Periapt of Wound Closure lo convierte en un 10. ${nota}` : nota } };
}

/** Cuenta el resultado sobre el estado que haya al guardar; si entretanto le han curado, ya no cuenta. */
export function aplicarSalvacionMuerte(e: Estado, plan: PlanMuerte): Estado {
  const p = e.personajes.find((x) => x.id === plan.personajeId);
  if (!p || estadoMuerte(p) !== 'cayendo') return e;
  if (plan.resultado === 'levanta') return fijar(e, p.id, (x) => ({ ...sinMuerte(x), pvActual: 1 }));
  const exitos = p.muerte?.exitos ?? 0, fallos = p.muerte?.fallos ?? 0;
  // En combate se apunta en qué turno la tiró: no se le vuelve a pedir en ese turno (turnos.ts)
  const turno = e.encuentro?.activo && e.encuentro.turnoDesde !== undefined ? { enTurno: e.encuentro.turnoDesde } : {};
  const muerte = plan.resultado === 'exito'
    ? { exitos: exitos + 1, fallos, ...turno }
    : { exitos, fallos: Math.min(SALVACIONES_MUERTE, fallos + (plan.resultado === 'dos-fallos' ? 2 : 1)), ...turno };
  return fijar(e, p.id, (x) => ({ ...x, muerte }));
}

/** Los marcados a mano: un crítico a 0 PV, un conjuro que estabiliza, una decisión del DM. */
export function fijarSalvacionesMuerte(e: Estado, id: string, cambio: { exitos?: number; fallos?: number }): Estado {
  const acotar = (n: number) => Math.max(0, Math.min(SALVACIONES_MUERTE, Math.floor(n)));
  return fijar(e, id, (x) => {
    const exitos = acotar(cambio.exitos ?? x.muerte?.exitos ?? 0), fallos = acotar(cambio.fallos ?? x.muerte?.fallos ?? 0);
    return exitos || fallos ? { ...x, muerte: { exitos, fallos } } : sinMuerte(x);
  });
}
