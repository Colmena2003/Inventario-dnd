// Reglas que la app aplica sola (herramienta «automatizacion»), sin que nadie tenga que acordarse:
// caer a 0 PV deja inconsciente y acaba con la concentración, curarse lo levanta y reinicia las salvaciones de muerte,
// y recibir daño mientras se mantiene un conjuro pide una salvación de concentración. Son funciones puras:
// `reaccionarPv` se repite igual cuando la sincronización vuelve a aplicar un cambio sobre un estado más nuevo.

import { automatico } from './automatismos';
import { condicionDe, reglaDe } from './condiciones';
import { conDadosDe, modoDeValor } from './ataques';
import { combinarModos, crearTirada, criticoDe, estiloDe, total, type Tirada } from './dados';
import { aplicar, valor } from './efectos';
import { edicionDe, edicionPj, type Edicion } from './ediciones';
import { usa } from './herramientas';
import { hoja } from './hoja';
import { cambiarPv } from './personajes';
import { conArmaduraPesada, FURIA, nuevoId, primerNombre } from './reglas';
import { AGUANTE_GASTADO, aguanteDisponible } from './rasgosRaza';
import { anotar } from './registro';
import { ajustarD20 } from './tiradasPj';
import type { EfectoTemporal, EntradaRegistro, Estado, Personaje } from './tipos';
import { terminarConcentracion } from './uso';
import { conPersonaje as fijar } from './conPersonaje';

const INCONSCIENTE = 'inconsciente';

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

/**
 * Compara el antes y el después de un cambio, venga de donde venga (daño a mano, conjuro, objeto, descanso): solo
 * reacciona al cruzar el 0, así que quitar a mano la condición a quien sigue a 0 PV no la vuelve a poner.
 */
export function reaccionarPv(antes: Estado, despues: Estado): Estado {
  if (antes.personajes === despues.personajes || !usa(despues, 'automatizacion')) return despues;
  let r = despues;
  const ed = edicionDe(despues);
  // [5e] Quedar incapacitado (paralizado, aturdido, dormido…) acaba con la concentración
  const incapacitado = (p: Personaje) => p.condiciones.some((c) => { const id = condicionDe(c); return !!id && !!reglaDe(id, ed).mecanica?.incapacitado; });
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
        return limpio.condiciones.some((c) => condicionDe(c) === INCONSCIENTE) ? limpio : { ...limpio, condiciones: [...limpio.condiciones, INCONSCIENTE] };
      });
    } else if (previo.pvActual === 0 && p.pvActual > 0) {
      // [5e] Recuperar PV levanta y reinicia las salvaciones de muerte
      r = fijar(r, p.id, (x) => ({ ...sinMuerte(x), condiciones: x.condiciones.filter((c) => condicionDe(c) !== INCONSCIENTE) }));
    }
  }
  return r;
}

/** [5e] CD de la salvación de concentración: 10 o la mitad del daño, lo que sea mayor (en 2024, hasta 30). */
export function cdConcentracion(dano: number, edicion: Edicion): number {
  const cd = Math.max(10, Math.floor(dano / 2));
  return edicion === '2024' ? Math.min(30, cd) : cd;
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
 * si lo que sobra del golpe llega a sus PV máximos, muere en el acto. Un crítico son dos fallos: esos, en la ficha.
 */
export function recibirDano(e: Estado, id: string, n: number): Estado {
  const p = e.personajes.find((x) => x.id === id);
  const r = cambiarPv(e, id, -n);
  if (!p || r.despues > 0) return r.estado;
  const pasa = n - (r.tempAntes - r.temp);
  if (pasa <= 0) return r.estado;
  const masivo = pasa - r.antes >= hoja(e, p).pvMax.total;
  // [5e] Aguante incansable: cae a 0 sin morir en el acto y se queda a 1 (antes de que cuente como caído)
  if (r.antes > 0 && !masivo) {
    const aguanta = aguantar(r.estado, p);
    if (aguanta) return aguanta;
  }
  if (!automatico(e, 'ceroPv')) return r.estado;
  if (masivo) return fijar(r.estado, id, (x) => ({ ...x, muerte: { exitos: x.muerte?.exitos ?? 0, fallos: SALVACIONES_MUERTE } }));
  if (r.antes > 0) return r.estado;
  return fijar(r.estado, id, (x) => {
    const estable = estadoMuerte(x) === 'estable';
    return { ...x, muerte: { exitos: estable ? 0 : x.muerte?.exitos ?? 0, fallos: Math.min(SALVACIONES_MUERTE, (x.muerte?.fallos ?? 0) + 1) } };
  });
}

/**
 * [5e] Aguante incansable (semiorco, orco): a 0 PV se queda con 1, gasta su uso y lo cuenta en el registro. null si no
 * lo tiene, ya lo gastó o la campaña lo lleva a mano. Dentro del reductor, el id y la hora salen de la acción.
 */
function aguantar(e: Estado, p: Personaje): Estado | null {
  if (!automatico(e, 'aguante')) return null;
  const a = aguanteDisponible(p);
  if (!a) return null;
  const max = a.h.usosMax ?? 1;
  const marca: EfectoTemporal = {
    id: nuevoId('ef'), nombre: AGUANTE_GASTADO, origen: primerNombre(p.nombre), duracion: { tipo: 'descanso', descanso: 'largo' },
    modificadores: [{ objetivo: 'nota', texto: 'Ya ha usado Aguante incansable: vuelve con un descanso largo' }],
  };
  const r = fijar(e, p.id, (x) => ({
    ...x, pvActual: 1,
    ...(a.contador
      ? { habilidades: (x.habilidades ?? []).map((y) => (y.id !== a.h.id ? y : { ...y, usosMax: max, usos: Math.max(0, (y.usos ?? max) - 1), recarga: y.recarga ?? 'Descanso largo' })) }
      : { efectos: [...(x.efectos ?? []), marca] }),
  }));
  const quien = primerNombre(p.nombre);
  return anotar(r, { id: nuevoId('aguante'), fecha: Date.now(), autor: quien, quien: p.id, tipo: 'mensaje', emote: true, texto: 'cae a 0 PV, pero aguanta en pie con 1 PV (Aguante incansable)' } as EntradaRegistro);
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
  // Es una salvación: cuentan los bonos a todas las salvaciones (Bendecir, Capa de protección, Aura de protección)
  const bonos = aplicar(valor(0, ''), h.mods, ['salv:todas']);
  const desv = cond.desvSalv.length > 0;
  const vent = !!p.efectos?.some((ef) => ef.modificadores.some((m) => /ventaja en salvaciones de muerte/i.test(m.texto ?? '')));
  const modo = combinarModos(vent ? 'ventaja' : undefined, desv ? 'desventaja' : undefined, modoDeValor(bonos));
  const { seleccion, modificador } = conDadosDe({ d20: modo ? 2 : 1 }, bonos);
  const tirada = ajustarD20(e, crearTirada({
    quien: p.id, nombre: quien, estilo: estiloDe(p), seleccion, modificador: bonos.total + modificador - (cond.penD20 ?? 0),
    motivo: 'Salvación de muerte', ...(modo ? { modo } : {}),
  }, generar), generar);

  const natural = criticoDe(tirada);
  const resultado: PlanMuerte['resultado'] = natural === 'exito' ? 'levanta' : natural === 'pifia' ? 'dos-fallos' : total(tirada) >= CD_MUERTE ? 'exito' : 'fallo';
  const exitos = (p.muerte?.exitos ?? 0) + 1;
  const fallos = (p.muerte?.fallos ?? 0) + (resultado === 'dos-fallos' ? 2 : 1);
  const textoFallo = resultado === 'dos-fallos' ? '1 natural, dos fallos' : 'Fallo';
  const nota = resultado === 'levanta' ? `¡20 natural! ${quien} se levanta con 1 PV.`
    : resultado === 'exito' ? (exitos >= SALVACIONES_MUERTE ? `Éxito ${exitos}/3: ${quien} queda estable.` : `Éxito ${exitos}/3.`)
    : fallos >= SALVACIONES_MUERTE ? `${textoFallo}: ${quien} ha muerto.`
    : `${textoFallo} (${fallos}/3).`;
  return { ok: true, plan: { personajeId: p.id, tirada, resultado, nota } };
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
