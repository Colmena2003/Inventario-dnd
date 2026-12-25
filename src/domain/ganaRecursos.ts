// Los recursos caseros que se llenan jugando: al empezar tu turno, al recibir daño, al caer un enemigo en tu turno o al
// empezar el combate; y los que empiezan vacíos, que vuelven a 0 al acabar el combate o descansar. Mira qué ha cambiado
// cada acción, venga de donde venga, así que no hace falta que nadie pulse nada. Puro y repetible.

import type { Accion } from './acciones';
import { modsHabilidades } from './efectos';
import { numero } from './formulaCasera';
import { contextoCasero, modsDeCar } from './rasgosCaseros';
import { anotar } from './registro';
import { primerNombre } from './reglas';
import type { Estado, HabilidadPj, Instancia, Personaje } from './tipos';
import type { CuandoGana } from './tiposCasero';

/** Corregir la ficha, deshacer o crear algo no es jugar: con eso no se gana nada. */
const NO_CUENTAN = /ficha|deshacer|rehacer|personaje|importar|retroceder/;

const vida = (p: Personaje) => p.pvActual + (p.pvTemporales ?? 0);

/** Lo que ha invocado alguien de la party no es un enemigo caído, salvo que se le haya vuelto en contra. */
const enemiga = (i: Instancia) => !i.invocada || !!i.invocada.hostil || !!i.invocada.enemiga;

/** Qué le ha pasado a ese personaje con la acción. */
function loQuePasa(antes: Estado, despues: Estado, a: Personaje, d: Personaje): Set<CuandoGana> {
  const r = new Set<CuandoGana>(), x = antes.encuentro, y = despues.encuentro;
  const empieza = !x?.activo && !!y?.activo;
  if (empieza && y.orden.some((o) => o.id === d.id)) r.add('combate');
  // Volver atrás en los turnos y rehacerlos no cuenta: su `turnoDesde` es el que ya tenía
  if (y?.activo && y.turno === d.id && (empieza || (y.turnoDesde !== x?.turnoDesde && y.turnoDesde !== x?.inicios?.[d.id]))) r.add('turno');
  if (vida(d) < vida(a) && a.pvMax === d.pvMax && !a.forma === !d.forma) r.add('dano');
  if (x?.activo && x.turno === d.id && (antes.instancias ?? []).some((i) => i.pvActual > 0 && enemiga(i) && despues.instancias?.find((j) => j.id === i.id)?.pvActual === 0)) r.add('caida');
  return r;
}

export function ganarRecursos(antes: Estado, despues: Estado, a: Accion): Estado {
  if (NO_CUENTAN.test(a.tipo)) return despues;
  let r = despues;
  const rol = a.quien.rol, descansa = a.tipo === 'descansar', acaba = !!antes.encuentro?.activo && !despues.encuentro?.activo;
  for (const d of despues.personajes) {
    if (!d.habilidades?.some((h) => h.casero?.gana?.length || h.casero?.vacio)) continue;
    const p = antes.personajes.find((x) => x.id === d.id);
    if (!p) continue;
    // Un jugador solo cambia lo de otro con lo que ya se lo cambia (el daño) o al pasar el turno: es lo que deja el servidor
    if (rol?.tipo !== 'dm' && !(rol?.tipo === 'jugador' && rol.personajeId === d.id) && p === d && a.tipo !== 'terminar-turno') continue;
    const pasa = loQuePasa(antes, despues, p, d), textos: string[] = [];
    let mod: ReturnType<typeof modsDeCar> | null = null;
    const habilidades = d.habilidades!.map((h): HabilidadPj => {
      const k = h.casero, max = h.usosMax ?? 0;
      if (!k?.esRecurso || !max) return h;
      const hay = h.usos ?? max;
      if (k.vacio && (acaba || (descansa && p !== d))) return hay ? { ...h, usos: 0 } : h;
      const n = (k.gana ?? []).filter((g) => pasa.has(g.cuando)).reduce((s, g) => s + Math.max(0, numero(g.cuanto, contextoCasero(d, k.dueno, mod ??= modsDeCar(d, modsHabilidades(d))))), 0);
      const van = Math.min(max, hay + n);
      if (van <= hay) return h;
      textos.push(`${van - hay} ${h.nombre} (${van} de ${max})`);
      return { ...h, usos: van };
    });
    if (habilidades.every((h, i) => h === d.habilidades![i])) continue;
    r = { ...r, personajes: r.personajes.map((x) => (x.id === d.id ? { ...x, habilidades } : x)) };
    if (textos.length) r = anotar(r, { id: `gana-${a.id}-${d.id}`, fecha: a.fecha, autor: primerNombre(d.nombre), quien: d.id, tipo: 'mensaje', emote: true, texto: `gana ${textos.join(', ')}` });
  }
  return r;
}
