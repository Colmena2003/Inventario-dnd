// Alta, edición y borrado de objetos, y la migración de lo guardado cuando cambia el modelo.

import { cuantos } from './texto';
import { CASEROS, critLimpio, parsearFormula } from './dados';
import { limpiarEfectos, validarEfectos } from './efectosAtaque';
import { eliminarConContenido, repararContenedores, type QueHacerContenido } from './contenedores';
import { separarAgotamiento } from './condiciones';
import { ponerAlDiaHabilidad, rasgosAHabilidades } from './habilidades';
import { limpiarHabilidadesObjeto, validarHabilidadesObjeto } from './habilidadesObjeto';
import { recordsDesdeRegistro } from './records';
import { anotarMovimiento, apilables, atrapado, limiteCargaDe, motivoMaldito, contenidoDe, esBrazal, fmtKg, mismoPropietario, motivoNoCabe, nuevoId, pesoPersonajeKg, primerNombre, SACIEDAD_MAX, saciedadDesde100 } from './reglas';
import { piesDe, textoEnPies } from './distancias';
import { racionesComoComida } from './raciones';
import type { Estado, HabilidadPj, Modificador, Objeto, Personaje, TipoObjeto } from './tipos';

/** Deduce el tipo de formulario de un objeto antiguo que no lo tiene guardado. */
export function inferirTipo(o: Objeto): TipoObjeto {
  if (o.tipo) return o.tipo;
  if (o.categoria === 'Comida') return 'comida';
  if (o.categoria === 'Pociones') return 'pocion';
  if (o.categoria === 'Pergaminos') return 'pergamino';
  if (o.categoria === 'Materiales') return 'material';
  if (o.categoria === 'Llaves/misión') return 'mision';
  if (o.subtipo === 'munición') return 'municion';
  if (o.dado) return 'arma';
  if (o.armadura || o.ranuraEquipo === 'armadura') return 'armadura';
  if (o.icono === 'shield' || (o.bonoCa && o.ranuraEquipo === 'cuerpoACuerpo')) return 'escudo';
  if (o.ranuraEquipo) return 'equipable';
  return 'varios';
}

/** Problemas que impiden guardar: nombre, cantidades y la carga de quien lo recibe. */
export function validarObjeto(e: Estado, o: Objeto): string | null {
  if (!o.nombre.trim()) return 'Ponle un nombre';
  if (o.monedas && o.propietario.tipo !== 'suelo') return 'Las monedas van a una bolsa: cógelas del suelo';
  if (!(o.cantidad >= 1)) return 'La cantidad tiene que ser 1 o más';
  if (!(o.pesoKg >= 0 && Number.isFinite(o.pesoKg)) || !(o.valorPo >= 0 && Number.isFinite(o.valorPo))) return 'El peso y el valor tienen que ser números de 0 o más';
  if (o.categoria === 'Comida' && (o.saciedad == null || o.saciedad < 0)) return 'Indica cuánta saciedad llena';
  if (o.tiradaUso?.formula.trim() && !parsearFormula(o.tiradaUso.formula, CASEROS)) return 'La tirada al usarlo no se entiende: escribe dados como 2d6+2 (también caseros, como 1d15)';
  if (o.critico != null && !(Number.isInteger(o.critico) && o.critico >= 1 && o.critico <= 20)) return 'El crítico tiene que ser un número natural del d20 (1 a 20)';
  if (o.critDano?.modo === 'extra' && !parsearFormula(o.critDano.formula ?? '', CASEROS)) return 'Escribe los dados del crítico (por ejemplo 3d4)';
  const efectos = validarEfectos(o.efectosAtaque);
  if (efectos) return efectos;
  const habilidades = validarHabilidadesObjeto(o.habilidades);
  if (habilidades) return habilidades;
  const antes = e.objetos.find((x) => x.id === o.id);
  // Un objeto maldito equipado no cambia de dueño ni de ranura (eso lo desequiparía)
  if (antes && atrapado(antes) && o.maldito) {
    if (!mismoPropietario(antes.propietario, o.propietario) || o.ranuraEquipo !== antes.ranuraEquipo) return motivoMaldito(antes);
  }
  if (o.contenedor) {
    if (o.dentroDe && antes?.dentroDe === o.dentroDe) return 'Está dentro de una bolsa: sácalo antes de convertirlo en contenedor (una bolsa no puede ir dentro de otra)';
    if (o.contenedor.capacidad != null && !(o.contenedor.capacidad >= 1)) return 'La capacidad tiene que ser 1 o más (o déjala vacía)';
    if (o.contenedor.capacidad && antes && contenidoDe(e, o.id).length > o.contenedor.capacidad) return `Ya lleva ${cuantos(contenidoDe(e, o.id).length, 'objeto', 'objetos')} dentro: la capacidad no puede ser menor`;
    if ((o.contenedor.pesoFijoKg ?? 0) < 0) return 'El peso fijo no puede ser negativo';
  }
  // Creado directamente dentro de una bolsa
  if (o.dentroDe && !antes) {
    const motivo = motivoNoCabe(e, { ...o, dentroDe: undefined }, o.dentroDe);
    if (motivo) return motivo;
  }
  if (o.propietario.tipo === 'personaje') {
    const pid = o.propietario.id;
    const p = e.personajes.find((x) => x.id === pid);
    if (!p) return 'El personaje ya no existe';
    const despues = { ...e, objetos: conObjeto(e, { ...o, id: o.id || '(nuevo)' }) };
    const peso = pesoPersonajeKg(despues, p);
    const max = limiteCargaDe(e, p);
    // Solo se frena si sube: quien ya va sobrecargado puede seguir editando lo suyo
    if (peso > max + 1e-9 && peso > pesoPersonajeKg(e, p) + 1e-9) return `Sobrepeso: ${primerNombre(p.nombre)} llevaría ${fmtKg(peso)} kg de un máximo de ${max} kg`;
  }
  return null;
}

/**
 * La lista de objetos con este ya guardado: si es una bolsa que cambia de dueño, lo de dentro se va con ella;
 * si deja de ser una bolsa, lo de dentro queda suelto en la rejilla de su dueño.
 */
function conObjeto(e: Estado, o: Objeto): Objeto[] {
  const antes = e.objetos.find((x) => x.id === o.id);
  let objetos = antes ? e.objetos.map((x) => (x.id === o.id ? o : x)) : [...e.objetos, o];
  if (antes?.contenedor) {
    const sigue = !!o.contenedor;
    const cambiaDueno = !mismoPropietario(antes.propietario, o.propietario);
    objetos = objetos.map((x) => {
      if (x.dentroDe !== o.id) return x;
      if (!sigue) return { ...x, dentroDe: undefined, posicion: undefined };
      return cambiaDueno ? { ...x, propietario: o.propietario, equipadoEn: null, sintonizado: false } : x;
    });
  }
  return objetos;
}

/** Lo que cambia de un objeto a otro: los campos con valor nuevo y los que se quitan. */
export type CambiosObjeto = { campos: Partial<Objeto>; quitar?: (keyof Objeto)[] };

/**
 * Lo que se ha tocado al editar un objeto (`antes`: como estaba al abrir el editor). Guardar solo eso no pisa lo que
 * otro haya hecho mientras con lo demás (llevarse unas cuantas de la pila, cambiarlo de dueño…).
 */
export function cambiosObjeto(antes: Objeto, despues: Objeto): CambiosObjeto {
  const campos: Record<string, unknown> = {};
  const quitar: (keyof Objeto)[] = [];
  const a = antes as unknown as Record<string, unknown>;
  const d = despues as unknown as Record<string, unknown>;
  for (const k of new Set([...Object.keys(a), ...Object.keys(d)])) {
    if (k === 'id' || JSON.stringify(a[k]) === JSON.stringify(d[k])) continue;
    if (d[k] === undefined) quitar.push(k as keyof Objeto);
    else campos[k] = d[k];
  }
  return { campos: campos as Partial<Objeto>, ...(quitar.length ? { quitar } : {}) };
}

/** El objeto como está ahora con esos cambios encima. */
export function conCambiosObjeto(o: Objeto, c: CambiosObjeto): Objeto {
  const r = { ...o, ...c.campos, id: o.id } as Record<string, unknown>;
  for (const k of c.quitar ?? []) delete r[k];
  return r as unknown as Objeto;
}

/** Quita lo que no aplica al tipo para no guardar restos de otro formulario. */
export function limpiar(o: Objeto): Objeto {
  const r: Objeto = { ...o, nombre: o.nombre.trim() };
  if (!r.requiereSintonizacion) r.sintonizado = false;
  if (r.categoria !== 'Comida') delete r.saciedad;
  if (r.tipo !== 'arma') {
    for (const k of ['tipoArma', 'dado', 'dadoVersatil', 'tipoDano', 'bonoAtaque', 'bonoDano', 'propiedades', 'otrasPropiedades', 'rango', 'critico', 'critDano', 'modoAtaque', 'danosExtra', 'efectosAtaque'] as const) delete r[k];
  } else {
    const crit = critLimpio(r.critDano);
    if (crit) r.critDano = crit; else delete r.critDano;
    if (!r.modoAtaque) delete r.modoAtaque;
    if (r.critico === 20) delete r.critico;
    const efectos = limpiarEfectos(r.efectosAtaque);
    if (efectos) r.efectosAtaque = efectos; else delete r.efectosAtaque;
  }
  // Una armadura en el cuerpo sustituye la CA; un casco, guantes o botas solo suman (bonoCa), como un escudo
  const pieza = r.tipo === 'armadura' && r.ranuraEquipo !== 'armadura';
  if (r.tipo !== 'armadura' || pieza) delete r.armadura;
  if (r.tipo !== 'escudo' && !pieza) delete r.bonoCa;
  if (!r.modificadores?.length) delete r.modificadores;
  const habilidades = limpiarHabilidadesObjeto(r.habilidades);
  if (habilidades) r.habilidades = habilidades; else delete r.habilidades;
  if (r.efectos !== undefined && !r.efectos.trim()) delete r.efectos;
  if (r.tiradaUso && !r.tiradaUso.formula.trim()) delete r.tiradaUso;
  if (r.alUsar && !r.alUsar.nombre.trim()) delete r.alUsar;
  if (r.otrasPropiedades) r.otrasPropiedades = r.otrasPropiedades.map((x) => x.trim()).filter(Boolean);
  if (r.contenedor) {
    // Una bolsa es siempre una sola: no se apila ni se divide
    r.cantidad = 1;
    const c = { ...r.contenedor };
    if (!c.capacidad) delete c.capacidad;
    if (!c.magica) delete c.pesoFijoKg;
    if (!c.magica) delete c.magica;
    if (!c.color) delete c.color;
    r.contenedor = c;
  } else {
    delete r.contenedor;
    delete r.privadaPara;
  }
  if (!r.privadaPara) delete r.privadaPara;
  if (!r.ocultoPara) delete r.ocultoPara;
  if (!r.dentroDe) delete r.dentroDe;
  return r;
}

export function crearObjeto(e: Estado, datos: Objeto, actor: string, id = nuevoId('o')): Estado {
  const o = limpiar({ ...datos, id, equipadoEn: null, sintonizado: false, creadoPor: actor });
  return repararContenedores({ ...e, objetos: [...e.objetos, o] });
}

/**
 * Lo que acaba de llegar (comprado, recuperado de la biblioteca) se junta con la pila igual que ya tuviera su dueño, como al
 * moverlo o al «Ordenar». Sin pila igual, el mismo estado.
 */
export function juntarConSuPila(e: Estado, id: string): Estado {
  const o = e.objetos.find((x) => x.id === id);
  const pila = o && e.objetos.find((x) => mismoPropietario(x.propietario, o.propietario) && apilables(x, o));
  if (!o || !pila) return e;
  return { ...e, objetos: e.objetos.filter((x) => x.id !== id).map((x) => (x.id === pila.id ? { ...x, cantidad: x.cantidad + o.cantidad } : x)) };
}

/**
 * Guarda los cambios. Si cambia de dueño se desequipa, pierde la sintonización y queda en el historial;
 * si cambia la ranura en la que se equipa, vuelve al inventario.
 */
export function editarObjeto(e: Estado, datos: Objeto, actor: string): Estado {
  const antes = e.objetos.find((x) => x.id === datos.id);
  if (!antes) return e;
  let o = limpiar(datos);
  const cambiaDueno = !mismoPropietario(antes.propietario, o.propietario);
  if (cambiaDueno || (o.equipadoEn && o.equipadoEn.ranura !== o.ranuraEquipo)) o = { ...o, equipadoEn: null };
  // Como al moverla: una bolsa privada que cambia de manos deja de serlo (si no, su nuevo dueño no vería lo de dentro)
  if (cambiaDueno) { o = { ...o, sintonizado: false }; delete o.privadaPara; }
  return repararContenedores({
    ...e,
    objetos: conObjeto(e, o),
    movimientos: cambiaDueno ? anotarMovimiento(e, o, o.cantidad, antes.propietario, o.propietario, actor) : e.movimientos,
  });
}

/** Borra un objeto; si es una bolsa, lo de dentro se saca a la rejilla de su dueño o se borra con ella. */
export const eliminarObjeto = (e: Estado, id: string, contenido: QueHacerContenido = 'vaciar'): Estado => eliminarConContenido(e, id, contenido);

/** Hasta la versión 5 la velocidad iba en metros; 1,5 m son 5 pies. */
const pies = (metros: number) => Math.round(metros / 0.3);
const modsEnPies = (ms: Modificador[]) => ms.map((m) => (m.objetivo.startsWith('vel:') && m.valor ? { ...m, valor: pies(m.valor) } : m));
const conModsEnPies = <T extends { modificadores?: Modificador[]; alUsar?: Objeto['alUsar'] }>(o: T): T => ({
  ...o,
  ...(o.modificadores ? { modificadores: modsEnPies(o.modificadores) } : {}),
  ...(o.alUsar ? { alUsar: { ...o.alUsar, modificadores: modsEnPies(o.alUsar.modificadores) } } : {}),
});
const velocidadEnPies = (e: Estado): Estado => ({
  ...e,
  personajes: e.personajes.map((p) => ({
    ...p,
    ...(p.velocidad != null ? { velocidad: pies(p.velocidad) } : {}),
    ...(p.efectos ? { efectos: p.efectos.map((ef) => ({ ...ef, modificadores: modsEnPies(ef.modificadores) })) } : {}),
  })),
  objetos: e.objetos.map(conModsEnPies),
  ...(e.biblioteca ? { biblioteca: e.biblioteca.map(conModsEnPies) } : {}),
});

/** Hasta la versión 9 los sentidos, los alcances de conjuros y las distancias de armas iban en metros. */
const sentidosEnPies = (ms: Modificador[]) => ms.map((m) => (m.objetivo.startsWith('sentido:') && m.valor ? { ...m, valor: piesDe(m.valor) } : m));
const objetoEnPies = <T extends { modificadores?: Modificador[]; alUsar?: Objeto['alUsar']; rango?: string }>(o: T): T => ({
  ...o,
  ...(o.rango ? { rango: textoEnPies(o.rango) } : {}),
  ...(o.modificadores ? { modificadores: sentidosEnPies(o.modificadores) } : {}),
  ...(o.alUsar ? { alUsar: { ...o.alUsar, modificadores: sentidosEnPies(o.alUsar.modificadores) } } : {}),
});
const habilidadEnPies = (h: HabilidadPj): HabilidadPj => ({
  ...h,
  ...(h.modificadores ? { modificadores: sentidosEnPies(h.modificadores) } : {}),
  ...(h.conjuro ? {
    conjuro: {
      ...h.conjuro,
      ...(h.conjuro.alcance ? { alcance: textoEnPies(h.conjuro.alcance) } : {}),
      ...(h.conjuro.efecto ? { efecto: { ...h.conjuro.efecto, modificadores: sentidosEnPies(h.conjuro.efecto.modificadores) } } : {}),
    },
  } : {}),
});
const distanciasEnPies = (e: Estado): Estado => ({
  ...e,
  personajes: e.personajes.map((p) => ({
    ...p,
    ...(p.efectos ? { efectos: p.efectos.map((ef) => ({ ...ef, modificadores: sentidosEnPies(ef.modificadores) })) } : {}),
    ...(p.habilidades ? { habilidades: p.habilidades.map(habilidadEnPies) } : {}),
  })),
  objetos: e.objetos.map(objetoEnPies),
  ...(e.biblioteca ? { biblioteca: e.biblioteca.map(objetoEnPies) } : {}),
});

/** Hasta la versión 3 la saciedad iba de 0 a 100. */
const saciedadDe0a7 = (e: Estado): Estado => ({
  ...e,
  personajes: e.personajes.map((p) => ({ ...p, saciedad: saciedadDesde100(p.saciedad) })),
  objetos: e.objetos.map((o) => (o.saciedad ? { ...o, saciedad: Math.max(1, Math.round(o.saciedad / 10)) } : o)),
});

/** Versión del modelo de datos; al subirla, `migrar` pone al día lo guardado. */
export const VERSION_MODELO = 10;

/** Pone al día un estado guardado con un modelo anterior; solo cambia el formato, nunca el contenido. */
export function migrar(guardado: Estado): Estado {
  const original = normalizar(guardado);
  const version = original.version ?? 2;
  if (version >= VERSION_MODELO) return escudoEnLaOtraMano(racionesComoComida(brazalesAparte(original)));
  let e = original;
  if (version < 3) e = saciedadDe0a7(e);
  if (version < 5) e = velocidadEnPies(e);
  // La 7 junta los rasgos cortos con las habilidades en un solo sistema, con tipos y tiradas nuevos
  // La 8 estrena los récords con las tiradas que ya hay en el registro
  if (version < 8 && !original.records) e = { ...e, records: recordsDesdeRegistro(e.registro) };
  if (version < 7) e = { ...e, personajes: e.personajes.map((p) => { const x = rasgosAHabilidades(p); return x.habilidades ? { ...x, habilidades: x.habilidades.map(ponerAlDiaHabilidad) } : x; }) };
  // La 9 saca el agotamiento de las condiciones de texto a un nivel de 0 a 6
  if (version < 9) e = { ...e, personajes: e.personajes.map(separarAgotamiento) };
  // La 10 pasa a pies todas las distancias: sentidos, alcances de conjuros y distancias de armas
  if (version < 10) e = distanciasEnPies(e);
  // La 6 añade bolsas (contenedor, dentroDe, privadaPara, ocultoPara): todo es opcional y lo anterior vale tal cual
  return escudoEnLaOtraMano(racionesComoComida(brazalesAparte(repararContenedores({ ...e, version: VERSION_MODELO, objetos: e.objetos.map((o) => ({ ...o, tipo: inferirTipo(o) })) }))));
}

/**
 * Desde el 2026-12-26 los brazales tienen su hueco, aparte del de los guantes (reglas.ts, `RANURAS`). Los guardados de antes
 * van a «guantes»: pasan al suyo, también si estaban puestos (en ese hueco no podía haber otra cosa). Sin versión nueva: es
 * barato, no pierde nada y lo mismo vale para lo que llegue de otro cliente. El mismo estado si no hay nada que mover.
 */
function brazalesAparte(e: Estado): Estado {
  const mover = (o: Objeto) => o.ranuraEquipo === 'guantes' && esBrazal(o.nombre);
  if (!e.objetos.some(mover)) return e;
  return { ...e, objetos: e.objetos.map((o) => (!mover(o) ? o : {
    ...o, ranuraEquipo: 'brazales', ...(o.equipadoEn?.ranura === 'guantes' ? { equipadoEn: { ranura: 'brazales', indice: 0 } } : {}),
  })) };
}

/**
 * Hasta el 2026-12-31 el creador ponía el escudo del clérigo o el paladín de 2024 («Shield, Mace») en la mano del arma
 * (el primer hueco de «Cuerpo a cuerpo») y el arma en la otra: la ficha se quedaba sin ataque cuerpo a cuerpo. Se cambian
 * de mano solo cuando es exactamente eso (escudo en la mano del arma y un arma en la otra, del mismo personaje); con una
 * antorcha u otra cosa en la otra mano no se toca. Decidido por la dueña el 2027-01-01. Sin versión nueva, como los brazales.
 */
function escudoEnLaOtraMano(e: Estado): Estado {
  const en = (o: Objeto, i: number) => o.equipadoEn?.ranura === 'cuerpoACuerpo' && o.equipadoEn.indice === i && o.propietario.tipo === 'personaje';
  const cambiar = new Set<string>();
  for (const escudo of e.objetos.filter((o) => o.tipo === 'escudo' && en(o, 0))) {
    const arma = e.objetos.find((o) => o.tipo === 'arma' && en(o, 1) && mismoPropietario(o.propietario, escudo.propietario));
    if (arma) { cambiar.add(escudo.id); cambiar.add(arma.id); }
  }
  if (!cambiar.size) return e;
  return { ...e, objetos: e.objetos.map((o) => (cambiar.has(o.id) ? { ...o, equipadoEn: { ...o.equipadoEn!, indice: o.tipo === 'escudo' ? 1 : 0 } } : o)) };
}

const SIN_MONEDAS = { ppt: 0, po: 0, pe: 0, pp: 0, pc: 0 };

/**
 * Lo guardado puede venir de cualquier versión o de otro cliente: rellena las listas y números que falten para
 * que nada sea undefined (las pantallas y las reglas dan por hecho que están). Si no falta nada, lo deja igual.
 */
export function normalizar(e: Estado): Estado {
  const pjMal = (p: Personaje) => !Array.isArray(p.clases) || !Array.isArray(p.condiciones) || !Array.isArray(p.resistencias) || !p.monedas || !Number.isFinite(p.saciedad);
  const personajes = Array.isArray(e.personajes) ? e.personajes : [];
  if (Array.isArray(e.objetos) && Array.isArray(e.movimientos) && e.party?.tesoro && Array.isArray(e.personajes) && !personajes.some(pjMal)) return e;
  return {
    ...e,
    party: { ...(e.party ?? { id: 'party-1', nombre: 'La Compañía' }), tesoro: { ...SIN_MONEDAS, ...e.party?.tesoro } },
    personajes: personajes.map((p) => (pjMal(p) ? {
      ...p, clases: p.clases ?? [], condiciones: p.condiciones ?? [], resistencias: p.resistencias ?? [],
      monedas: { ...SIN_MONEDAS, ...p.monedas }, saciedad: Number.isFinite(p.saciedad) ? p.saciedad : SACIEDAD_MAX,
    } : p)),
    objetos: Array.isArray(e.objetos) ? e.objetos : [],
    movimientos: Array.isArray(e.movimientos) ? e.movimientos : [],
  };
}

/** Una party sin nadie: así empieza un navegador nuevo. */
export function estadoVacio(): Estado {
  return {
    version: VERSION_MODELO,
    party: { id: 'party-1', nombre: 'La Compañía', tesoro: { ppt: 0, po: 0, pe: 0, pp: 0, pc: 0 } },
    personajes: [], objetos: [], movimientos: [],
  };
}

/** Más unidades de las que tiene sentido teclear de una vez. */
export const CANTIDAD_MAX = 9999;

/**
 * Cambia cuántas unidades hay de un objeto (mínimo 1: para quitarlo del todo se elimina). Una bolsa es siempre
 * una sola; si sube el peso de un personaje, no puede pasarse de su carga máxima.
 */
export function cambiarCantidad(e: Estado, id: string, cantidad: number): Estado {
  const o = e.objetos.find((x) => x.id === id);
  if (!o) throw new Error('El objeto ya no existe');
  if (o.contenedor) throw new Error('Una bolsa es siempre una sola');
  const n = Math.max(1, Math.min(CANTIDAD_MAX, Math.floor(cantidad)));
  if (!Number.isFinite(n)) throw new Error('Cantidad no válida');
  if (n === o.cantidad) return e;
  if (n > o.cantidad) {
    const motivo = validarObjeto(e, { ...o, cantidad: n });
    if (motivo) throw new Error(motivo);
  }
  return { ...e, objetos: e.objetos.map((x) => (x.id === id ? { ...x, cantidad: n } : x)) };
}
