// El personaje entero en un texto para dárselo a una IA (o leerlo en el bloc de notas): quién es, cómo está ahora, sus
// números ya calculados, sus rasgos y dotes con lo que hacen, sus conjuros y sus objetos. El del Máster lleva a todo el
// grupo y, delante, cuánto puede y las cuentas de dificultad de las dos ediciones, para que diseñe encuentros a su medida.
//
// Lo que se ahorra, decidido por la dueña (2026-12-24): la descripción de los conjuros oficiales (la IA los conoce; van
// con sus números) y la de los objetos que no lleva equipados (salen en la lista). Un conjuro casero, o uno oficial con
// el texto cambiado, sí lleva su descripción. Solo sale lo que ve quien exporta: `e` es su vista de la campaña.
// Texto plano con títulos «#». Puro: el compendio entra ya leído (`indiceTextos`) y, sin él, valen los textos de la ficha.

import { precioDe } from './conjurosPagados';
import { estadoMuerte } from './automatizacion';
import { pxPorDesafio } from './bestiario';
import { ABREV_CAR, CARACTERISTICAS, HABILIDADES, MOVIMIENTOS } from './catalogo';
import { textosCompetencias } from './competenciasEquipo';
import type { EntradaClase, EntradaCompendio } from './compendio';
import { condicionDe, defCondicion, nivelAgotamiento, reglaDe, textoAgotamiento } from './condiciones';
import { lanzaCon, modDeClase } from './carDeClase';
import { espaciosDe, esConjuro, nivelDeConjuro, preparadosMax } from './conjuros';
import { conjurosDeObjetos, espaciosDeObjetos } from './conjurosObjeto';
import { puedeVerContenido } from './contenedores';
import { describirEfecto, describirMod, desglose } from './describir';
import { dadosGolpeDe } from './descanso';
import { calcularEncuentro, multiplicador2014 } from './dificultad';
import { textoEnPies } from './distancias';
import { edicionDe, edicionPj, nombreEdicion } from './ediciones';
import { ataquesPorAccion } from './economia';
import { objetoActivo } from './efectos';
import { textoDisparo } from './efectosAtaque';
import { textoRecarga, TIPOS_HABILIDAD } from './habilidades';
import { habilidadesDeObjetos, lineasUso, usosHabilidad } from './habilidadesObjeto';
import { usa } from './herramientas';
import { ataqueDeObjeto, hoja, type AtaqueArma, type Hoja } from './hoja';
import { idiomasDe } from './idiomas';
import { bonosDeHoja, textoComponentes } from './lanzamiento';
import { cuantas, texto as textoMonedas } from './monedas';
import { maxSintonizados } from './pasivasNivel';
import { mediaGolpe, numerosDe, poderGrupo } from './poderGrupo';
import { idRasgoClase } from './progresion';
import { DESCRIPCION_ANTES, DESCRIPCION_MAX } from './registro';
import { conSigno, NOMBRE_RANURA, nivelTotal, objetosDe, pxNivelActual, sintonizadosDe } from './reglas';
import { beneficioActivo, resistenciaActiva } from './resistenciaVariable';
import { detalleEfecto, resumenObjeto } from './resumenObjeto';
import { idRasgoSubclase } from './subclases';
import { cuantos, sinAcentos } from './texto';
import type { Estado, HabilidadPj, Objeto, Personaje } from './tipos';
import { textoDuracion } from './uso';

// ── Los textos del compendio ───────────────────────────────────────

/** Lo que hace falta del compendio: el texto entero de cada rasgo (la ficha guarda hasta 4000 letras) y cuánto dura cada conjuro. */
export type IndiceTextos = ReadonlyMap<string, { texto: string; duracion?: string }>;

export function indiceTextos(lista: readonly EntradaCompendio[]): IndiceTextos {
  const m = new Map<string, { texto: string; duracion?: string }>();
  for (const x of lista) {
    m.set(x.id, { texto: x.descripcion, ...(x.categoria === 'conjuro' && x.duracionTexto ? { duracion: x.duracionTexto } : {}) });
    if (x.categoria !== 'clase') continue;
    const c = x as EntradaClase;
    for (const r of c.rasgos ?? []) if (r.descripcion) m.set(idRasgoClase(c, r.nombre), { texto: r.descripcion });
    for (const s of c.subclases ?? []) for (const r of s.rasgos) if (r.descripcion) m.set(idRasgoSubclase(s, r.nombre), { texto: r.descripcion });
  }
  return m;
}

const SIN_INDICE: IndiceTextos = new Map();

export interface OpcionesExportar {
  /** Quién exporta («DM» o su personaje): decide qué bolsas privadas puede abrir. */
  actor: string;
  esDm: boolean;
  textos?: IndiceTextos;
  ahora?: number;
}

// ── Piezas ─────────────────────────────────────────────────────────

const limpio = (t: string | undefined) => (t ?? '').replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const num = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
const junta = (xs: (string | false | 0 | null | undefined)[], con = ' · ') => xs.filter(Boolean).join(con);
const lista = (xs: string[]) => xs.map((x) => `- ${x}`).join('\n');
/** Un apartado con su título, o nada si está vacío. */
const seccion = (titulo: string, cuerpo: string, nivel = 2) => (cuerpo.trim() ? `${'#'.repeat(nivel)} ${titulo}\n${cuerpo.trim()}` : '');
const bloques = (xs: (string | false | null | undefined)[]) => xs.filter(Boolean).join('\n\n');
const conOrigen = (xs: { texto: string; origen: string }[]) => xs.map((x) => (x.origen && x.origen !== 'Personaje' ? `${x.texto} (${x.origen})` : x.texto)).join('; ');

const textoClases = (p: Personaje) => p.clases.map((c) => `${c.clase} ${c.nivel}${c.subclase ? ` (${c.subclase})` : ''}`).join(' / ');

/** El texto de un rasgo: el de la ficha, o el entero del compendio si la ficha no lo guardó o lo guardó cortado. */
function textoDe(h: HabilidadPj, textos: IndiceTextos): string {
  const suyo = limpio(h.descripcion);
  const oficial = h.compendioId ? textos.get(h.compendioId) : undefined;
  if (!oficial) return suyo;
  const cortado = !!h.descripcion && h.descripcion.length >= DESCRIPCION_ANTES && oficial.texto.startsWith(h.descripcion);
  return !suyo || cortado ? limpio(oficial.texto) : suyo;
}

const usosDe = (h: HabilidadPj) => (h.usosMax != null ? `usos ${h.usos ?? h.usosMax}/${h.usosMax}, ${textoRecarga(h.recarga)}` : '');

const efectosDe = (h: Pick<HabilidadPj, 'efectosAtaque'>, cd?: number) =>
  (h.efectosAtaque ?? []).map((ef) => `${textoDisparo(ef.disparo)}: ${junta([ef.nombre, detalleEfecto(ef, cd)], ': ')}`);

// ── Partes de un personaje ─────────────────────────────────────────

function estadoActual(e: Estado, p: Personaje, h: Hoja): string {
  const muerte = estadoMuerte(p);
  const agot = nivelAgotamiento(p);
  const nombreDe = (id: string) => e.personajes.find((x) => x.id === id)?.nombre;
  const condiciones = p.condiciones.map((c) => {
    const id = condicionDe(c);
    if (!id) return c;
    return `${defCondicion(id).nombre}${h.condiciones.activas.includes(id) ? `: ${reglaDe(id, h.edicion).texto.join('; ')}` : ' (es inmune: no le afecta)'}`;
  });
  return lista([
    `PV: ${h.pvActual} de ${h.pvMax.total}${p.pvTemporales ? `, más ${p.pvTemporales} temporales` : ''}`,
    muerte === 'consciente' ? '' : `A 0 PV: ${muerte === 'muerto' ? 'muerto' : muerte === 'estable' ? 'estable' : `cayendo, ${cuantos(p.muerte?.exitos ?? 0, 'éxito', 'éxitos')} y ${cuantos(p.muerte?.fallos ?? 0, 'fallo', 'fallos')} de muerte`}`,
    `Dados de golpe: ${dadosGolpeDe(p).map((d) => `${d.total - d.usados} de ${d.total} d${d.caras}`).join(', ')}`,
    p.forma ? `Transformado ahora en ${p.forma.ficha.nombre} (${p.forma.conjuro?.nombre ?? 'Forma salvaje'}): los números de este documento son los de esa forma, no los suyos de siempre` : '',
    ...condiciones.map((c) => `Condición: ${c}`),
    agot ? `Agotamiento ${agot}: ${textoAgotamiento(agot, h.edicion).join('; ')}` : '',
    ...(p.efectos ?? []).map((ef) => `Efecto activo: ${junta([
      ef.nombre, ef.concentracion && 'con concentración', textoDuracion(ef.duracion, nombreDe), describirEfecto(ef).join(', '),
      ef.invoca && 'trae criaturas al combate',
    ])}`),
    usa(e, 'hambre') && h.saciedad.efectos.length ? `Hambre (${p.saciedad}/7): ${h.saciedad.efectos.join('; ')}` : '',
    ...h.avisos.map((a) => `Aviso: ${a}`),
  ].filter(Boolean));
}

function numerosFicha(e: Estado, p: Personaje, h: Hoja): string {
  const comp = textosCompetencias(h.compEquipo);
  const idiomas = idiomasDe(p, h.edicion).conocidos;
  // Las del hambre ya se dicen en «Cómo está ahora»
  const desventajas = h.desventajas.filter((x) => !h.saciedad.efectos.includes(x.texto));
  const modo = (v: { vent?: string[]; desv?: string[] }) => `${v.vent?.length ? ' [ventaja]' : ''}${v.desv?.length ? ' [desventaja]' : ''}`;
  const caracteristicas = CARACTERISTICAS.map(([k, , nombre]) => {
    const s = h.salvaciones[k];
    return `${nombre} ${h.car[k].total} (${conSigno(h.mod[k])}); salvación ${conSigno(s.total)}${s.competente ? ' competente' : ''}${modo(s)}`;
  });
  const habilidades = HABILIDADES.map(([k, nombre]) => {
    const v = h.habilidades[k];
    return `${nombre} ${conSigno(v.total)}${v.pericia ? ' pericia' : v.competente ? ' competente' : ''}${modo(v)}`;
  });
  return bloques([
    seccion('Características y salvaciones', lista(caracteristicas)),
    seccion('Defensa y movimiento', lista([
      `CA ${h.ca.total} (${desglose(h.ca)})`,
      `Iniciativa ${conSigno(h.iniciativa.total)}${modo(h.iniciativa)}`,
      `Bonificador por competencia ${conSigno(h.competencia.total)}`,
      `Velocidad: ${MOVIMIENTOS.filter(([k]) => k === 'caminar' || h.velocidad[k].total > 0).map(([k, n]) => `${n.toLowerCase()} ${num(h.velocidad[k].total)} pies`).join(', ')}`,
      `Tamaño: ${h.tamano}`,
      h.sentidos.length ? `Sentidos: ${h.sentidos.map((s) => `${s.nombre} ${s.pies} pies`).join(', ')}` : 'Sin sentidos especiales (no ve en la oscuridad)',
      `Pasivas: Percepción ${h.pasivas.percepcion.total}, Investigación ${h.pasivas.investigacion.total}, Perspicacia ${h.pasivas.perspicacia.total}`,
      h.resistencias.length ? `Resistencias: ${conOrigen(h.resistencias)}` : '',
      h.inmunidades.length ? `Inmunidades: ${conOrigen(h.inmunidades)}` : '',
      h.vulnerabilidades.length ? `Vulnerabilidades: ${conOrigen(h.vulnerabilidades)}` : '',
      h.inmuneCondiciones.length ? `Inmune a las condiciones: ${conOrigen(h.inmuneCondiciones)}` : '',
      h.ventajas.length ? `Ventaja en: ${conOrigen(h.ventajas)}` : '',
      desventajas.length ? `Desventaja en: ${conOrigen(desventajas.map((x) => ({ ...x, texto: x.texto.replace(/^Desventaja en /, '') })))}` : '',
      h.notas.length ? `Notas: ${conOrigen(h.notas)}` : '',
    ].filter(Boolean))),
    seccion('Habilidades', habilidades.join(', ')),
    seccion('Competencias e idiomas', lista([
      comp.armas && `Armas: ${comp.armas}`, comp.armaduras && `Armaduras: ${comp.armaduras}`, `Herramientas: ${comp.herramientas}`, `Idiomas: ${idiomas.join(', ') || '—'}`,
    ].filter((x): x is string => !!x))),
    seccion('Ataques', textoAtaques(e, p, h)),
  ]);
}

function lineaAtaque(a: AtaqueArma, cd?: number): string {
  return junta([
    `${a.objeto.nombre}: ${conSigno(a.bono.total)} al ataque`,
    `${a.dano}${a.tipo ? ` ${a.tipo}` : ''}${a.extras.filter((x) => !x.condicion).map((x) => ` + ${x.dado}${x.tipo ? ` ${x.tipo}` : ''}`).join('')} (media ${num(mediaGolpe(a))} por golpe)`,
    a.alcance && `alcance ${a.alcance}`,
    a.critico < 20 && `crítico con ${a.critico}–20`,
    ...a.extras.filter((x) => x.condicion).map((x) => `+${x.dado}${x.tipo ? ` ${x.tipo}` : ''} solo ${x.condicion}`),
    a.bono.vent?.length && `ventaja: ${a.bono.vent.join(', ')}`,
    a.bono.desv?.length && `desventaja: ${a.bono.desv.join(', ')}`,
    ...efectosDe({ efectosAtaque: a.efectos }, cd),
    ...a.notas,
    !a.valido && (a.bloqueo ?? 'en la mano secundaria no vale: hacen falta dos armas ligeras'),
  ]);
}

const textoAtaques = (e: Estado, p: Personaje, h: Hoja) => {
  const n = ataquesPorAccion(e, p.id);
  return `Con la acción de Atacar hace ${n} ${n === 1 ? 'ataque' : 'ataques'}.\n${lista([...h.ataques, ...h.naturales, h.desarmado].map((a) => lineaAtaque(a, h.conjuros?.cd.total)))}`;
};

/** Un rasgo o una dote, con su texto entero y lo que tira. */
function textoRasgo(x: HabilidadPj, h: Hoja, nivel: number, textos: IndiceTextos): string {
  const b = beneficioActivo(x);
  const elegido = junta([x.opcionElegida, resistenciaActiva(x), b?.nombre], ', ');
  const datos = junta([
    x.coste, usosDe(x), elegido && `elegido: ${elegido}`, ...numerosDe(x, h, nivel), ...efectosDe(x, h.conjuros?.cd.total),
    x.dadosGuardados?.length && `dados guardados: ${x.dadosGuardados.join(', ')}`,
  ]);
  const mods = (x.modificadores ?? []).map(describirMod).filter(Boolean);
  const texto = textoDe(x, textos);
  return [
    `### ${x.nombre}`, datos && `(${datos})`, mods.length ? `Ya sumado en los números de arriba: ${mods.join('; ')}` : '', texto || 'La ficha no guarda su texto: si es oficial, usa el del manual de su edición.',
  ].filter(Boolean).join('\n');
}

function textoRasgos(p: Personaje, h: Hoja, textos: IndiceTextos): string {
  const rasgos = (p.habilidades ?? []).filter((x) => !esConjuro(x));
  const nivel = nivelTotal(p);
  const TITULO: Record<string, string> = { raza: 'Rasgos de raza', clase: 'Rasgos de clase', subclase: 'Rasgos de subclase', dote: 'Dotes', origen: 'Trasfondo y origen', homebrew: 'Rasgos caseros (homebrew)', otro: 'Otros rasgos' };
  return bloques(TIPOS_HABILIDAD.map((t) => {
    const suyos = rasgos.filter((x) => (x.tipo ?? 'otro') === t.id);
    return suyos.length > 0 && seccion(TITULO[t.id] ?? t.texto, suyos.map((x) => textoRasgo(x, h, nivel, textos)).join('\n\n'));
  }));
}

/** El texto de un conjuro solo si la IA no lo puede conocer: es casero, o es uno oficial con el texto cambiado en esta mesa. */
function textoConjuroPropio(x: HabilidadPj, textos: IndiceTextos): string {
  const suyo = limpio(x.descripcion);
  if (!suyo || !x.compendioId) return suyo;
  const oficial = textos.get(x.compendioId);
  return oficial && ![DESCRIPCION_ANTES, DESCRIPCION_MAX].some((n) => limpio(oficial.texto.slice(0, n)) === suyo) ? `Texto cambiado en esta campaña: ${suyo}` : '';
}

function lineaConjuro(x: HabilidadPj, h: Hoja, nivel: number, prepara: boolean, textos: IndiceTextos): string {
  const c = x.conjuro;
  const dura = c?.efecto?.duracion ?? c?.duracion;
  const duracion = (x.compendioId && textos.get(x.compendioId)?.duracion) || (dura ? textoDuracion(dura) : '');
  const comp = textoComponentes(c?.componentes);
  // El coste de los del compendio ya dice «concentración»
  const conc = c?.concentracion && !/concentraci/i.test(x.coste ?? '');
  const propio = textoConjuroPropio(x, textos);
  const datos = junta([
    prepara && nivelDeConjuro(x) > 0 && !c?.innato && (x.preparado ? 'PREPARADO' : 'sin preparar'),
    c?.escuela, x.coste, conc && 'concentración', c?.ritual && 'ritual', c?.alcance && `alcance ${textoEnPies(c.alcance)}`, comp, duracion && `duración: ${duracion}`,
    c?.innato && !x.usosMax && !precioDe(x) && 'a voluntad', usosDe(x), x.usosGratis && 'esos usos no gastan espacio', x.fuente && `lo da: ${x.fuente.nombre}`,
    ...numerosDe(x, h, nivel), ...efectosDe(x, c ? bonosDeHoja(h, x).cd : h.conjuros?.cd.total),
  ]);
  return `- ${x.nombre}${datos ? `: ${datos}` : ''}${propio ? `\n  ${propio.replace(/\n+/g, '\n  ')}` : ''}`;
}

function textoConjuros(e: Estado, p: Personaje, h: Hoja, textos: IndiceTextos): string {
  const conjuros = [...(p.habilidades ?? []).filter(esConjuro), ...conjurosDeObjetos(e, p), ...habilidadesDeObjetos(e, p).filter((x) => x.conjuro)];
  const { niveles, pacto } = espaciosDe(p, espaciosDeObjetos(e, p), h.edicion);
  if (!conjuros.length && !niveles.length && !pacto) return '';
  const limite = preparadosMax(p, h.edicion, modDeClase(h));
  const nivel = nivelTotal(p);
  const porNivel = [...new Set(conjuros.map(nivelDeConjuro))].sort((a, b) => a - b);
  return seccion('Conjuros', bloques([
    lista([
      ...lanzaCon(h).map((x, _, l) => `Lanza ${l.length > 1 ? `los de ${x.clases.join(' y ')} ` : ''}con ${ABREV_CAR[x.car]}: CD ${x.cd.total}, ataque de conjuro ${conSigno(x.ataque.total)}`),
      niveles.length ? `Espacios que le quedan: ${niveles.map((s) => `nivel ${s.nivel}: ${s.max - s.usados} de ${s.max}`).join(', ')}` : '',
      pacto ? `Magia del pacto: ${pacto.max - pacto.usados} de ${pacto.max} espacios de nivel ${pacto.nivel} (vuelven con un descanso corto)` : '',
      limite != null ? `Puede preparar ${cuantos(limite, 'conjuro', 'conjuros')}` : '',
      'Los daños son lanzándolo a su nivel más bajo. Los conjuros oficiales van sin su texto: usa el del manual de su edición',
    ].filter(Boolean)),
    ...porNivel.map((n) => seccion(n ? `Nivel ${n}` : 'Trucos', conjuros.filter((x) => nivelDeConjuro(x) === n).map((x) => lineaConjuro(x, h, nivel, limite != null, textos)).join('\n'), 3)),
  ]));
}

// ── Objetos ────────────────────────────────────────────────────────

/** Lo que un objeto es, en una línea: cuántos, qué tipo y su rareza. */
function cabeceraObjeto(o: Objeto, esDm: boolean): string {
  if (!esDm && o.acceso === 'limitado') return `${o.nombre} (sin identificar)`;
  return `${o.cantidad > 1 ? `${o.cantidad} × ` : ''}${o.nombre} (${junta([
    o.subtipo || o.categoria, o.rareza, o.requiereSintonizacion && (o.sintonizado ? 'sintonizado' : 'pide sintonización, sin sintonizar'), o.maldito && 'maldito',
    o.cargasMax && `cargas ${o.cargas ?? o.cargasMax}/${o.cargasMax}`,
    esDm && o.acceso === 'limitado' && 'los jugadores lo ven sin identificar', esDm && o.acceso === 'ninguno' && 'oculto para los jugadores',
  ], ', ')})`;
}

/** Un objeto que lleva puesto o que le hace efecto: sus números, lo que cambia, sus habilidades y su descripción. */
function objetoEntero(e: Estado, p: Personaje, h: Hoja, o: Objeto, esDm: boolean): string {
  const donde = o.equipadoEn ? NOMBRE_RANURA[o.equipadoEn.ranura] : 'Hace efecto sin equiparlo';
  const titulo = `### ${cabeceraObjeto(o, esDm)} — ${donde}`;
  if (!esDm && o.acceso === 'limitado') return junta([titulo, limpio(o.descripcion)], '\n');
  const cd = h.conjuros?.cd.total;
  const r = resumenObjeto(o, ataqueDeObjeto(e, p, o), { fue: h.car.fue.total, cdConjuros: cd });
  return [
    titulo,
    junta([r.dano && `Daño ${r.dano.partes.map((x) => `${x.formula}${x.tipo ? ` ${x.tipo}` : ''}`).join(' + ')}`, ...r.datos.map((d) => `${d.etiqueta} ${d.valor}${d.detalle ? ` (${d.detalle})` : ''}`), ...r.propiedades]),
    !r.activo && r.cuandoHace ? `Ahora no hace efecto: ${r.cuandoHace.charAt(0).toLowerCase()}${r.cuandoHace.slice(1)}` : '',
    ...r.condicionales.map((x) => `+${x.formula}${x.tipo ? ` ${x.tipo}` : ''} solo ${x.condicion}`),
    ...r.alAtacar.map((x) => `${x.cuando}: ${junta([x.nombre, x.detalle], ': ')}`),
    ...r.mods.map((g) => `${g.grupo}: ${g.lineas.join('; ')}`),
    r.espaciosExtra ?? '',
    ...r.conjuros.map((c) => `Conjuro que da: ${c.nombre} (${c.detalle})`),
    ...(o.habilidades ?? []).map((x) => {
      const u = usosHabilidad(o, x);
      return `Habilidad «${x.nombre}»: ${junta([x.coste, u && `usos ${u.usos}/${u.usosMax}`, ...numerosDe(x, h, nivelTotal(p)), ...efectosDe(x, cd), ...lineasUso(x), limpio(x.descripcion)])}`;
    }),
    limpio(o.efectos) && `Efecto: ${limpio(o.efectos)}`,
    // El efecto y la descripción se escriben a veces iguales: con una basta
    limpio(o.descripcion) !== limpio(o.efectos) ? limpio(o.descripcion) : '',
    limpio(o.notas) && `Notas: ${limpio(o.notas)}`,
  ].filter(Boolean).join('\n');
}

function listaObjetos(e: Estado, objetos: Objeto[], op: OpcionesExportar): string {
  const ids = new Set(objetos.map((o) => o.id));
  const sueltos = objetos.filter((o) => !o.dentroDe || !ids.has(o.dentroDe));
  return sueltos.map((o) => {
    const linea = `- ${cabeceraObjeto(o, op.esDm)}`;
    if (!o.contenedor) return linea;
    if (!puedeVerContenido(e, op.actor, o)) return `${linea}: bolsa privada, no se ve lo que hay dentro`;
    const dentro = objetos.filter((x) => x.dentroDe === o.id);
    return dentro.length ? `${linea}, dentro:\n${dentro.map((x) => `  - ${cabeceraObjeto(x, op.esDm)}`).join('\n')}` : `${linea}, vacía`;
  }).join('\n');
}

function textoObjetos(e: Estado, p: Personaje, h: Hoja, op: OpcionesExportar): string {
  const suyos = objetosDe(e, { tipo: 'personaje', id: p.id });
  // Los que hacen efecto sin ponérselos (una piedra ioun) cuentan como puestos: si no, no se sabría qué hacen
  const cerrada = (o: Objeto) => { const b = o.dentroDe && suyos.find((x) => x.id === o.dentroDe); return !!b && !puedeVerContenido(e, op.actor, b); };
  const puestos = suyos.filter((o) => o.equipadoEn || (o.funcionaSinEquipar && objetoActivo(o) && !cerrada(o)));
  const resto = suyos.filter((o) => !puestos.includes(o));
  return bloques([
    seccion(`Objetos equipados (sintonizados ${sintonizadosDe(e, p.id).length} de ${maxSintonizados(e, p.id)})`, puestos.map((o) => objetoEntero(e, p, h, o, op.esDm)).join('\n\n')),
    seccion('Lo demás que lleva (sin describir)', listaObjetos(e, resto, op)),
    cuantas(p.monedas) > 0 && seccion('Monedas', textoMonedas(p.monedas)),
  ]);
}

// ── Un personaje ───────────────────────────────────────────────────

function cuerpoPersonaje(e: Estado, p: Personaje, op: OpcionesExportar): string {
  const h = hoja(e, p);
  const nivel = nivelTotal(p);
  const textos = op.textos ?? SIN_INDICE;
  return bloques([
    `# ${p.nombre}\n${lista([
      `Raza: ${p.raza || '—'}`, `Clase: ${textoClases(p)}`, `Nivel ${nivel} (${p.px ?? pxNivelActual(nivel)} PX)`,
      p.trasfondo ? `Trasfondo: ${p.trasfondo}` : '', `Reglas: ${nombreEdicion(edicionPj(e, p))}${p.tasha ? ', con el origen personalizado de Tasha' : ''}`,
    ].filter(Boolean))}`,
    seccion('Descripción', limpio(p.descripcion)),
    seccion('Cómo está ahora', estadoActual(e, p, h)),
    numerosFicha(e, p, h),
    textoRasgos(p, h, textos),
    textoConjuros(e, p, h, textos),
    textoObjetos(e, p, h, op),
  ]);
}

const fecha = (ahora: number) => { const d = new Date(ahora), dos = (n: number) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`; };

const COMO_LEERLO = [
  'Los números (CA, ataques, salvaciones, CD, daño) ya llevan sumado todo: características, competencia, objetos, rasgos y efectos activos. No los vuelvas a sumar.',
  'Los textos de las reglas están en inglés, como en los libros; responde en español. Las distancias van en pies.',
  'Si algo no está en este documento, dilo en vez de inventarlo.',
];

/** El personaje entero, para quien lo juega (o el Máster, de uno en uno). */
export function exportarPersonaje(e: Estado, p: Personaje, op: OpcionesExportar): string {
  return `${bloques([
    `FICHA COMPLETA DE ${p.nombre.toLocaleUpperCase('es')} (Dungeons & Dragons)\nSacada del Cofre de la Compañía el ${fecha(op.ahora ?? Date.now())}.`,
    `CÓMO LEER ESTE DOCUMENTO\n${lista([`Es la ficha de un personaje de D&D con las reglas de ${nombreEdicion(edicionPj(e, p))}, tal como está ahora mismo en la partida.`, ...COMO_LEERLO])}`,
    cuerpoPersonaje(e, p, op),
  ])}\n`;
}

// ── El grupo, para el Máster ───────────────────────────────────────

const DESAFIOS = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))];

function textoPoder(e: Estado, personajes: Personaje[]): string {
  const g = poderGrupo(e, personajes);
  const niveles = g.cada.map((x) => x.nivel);
  const [u14, u24] = (['2014', '2024'] as const).map((ed) => calcularEncuentro(niveles, [], ed).umbrales.map((u) => `${u.nombre.toLowerCase()} ${u.px}`).join(', '));
  const n = personajes.length;
  const tramos: [string, number][] = [['1', 1], ['2', 2], ['3 a 6', 3], ['7 a 10', 7], ['11 a 14', 11], ['15 o más', 15]];
  const con = (f: (x: (typeof g.cada)[number]) => string) => g.cada.flatMap((x) => { const t = f(x); return t ? [`${x.p.nombre} (${t})`] : []; }).join('; ') || 'nadie';
  return bloques([
    seccion('De un vistazo', lista([
      `${n} ${n === 1 ? 'personaje' : 'personajes'}, nivel medio ${num(g.nivelMedio)} (${niveles.join(', ')})`,
      `PV del grupo: ${g.pv} de ${g.pvMax} (${g.pvMax ? Math.round((g.pv / g.pvMax) * 100) : 0} %)`,
      `CA media ${num(g.caMedia)} (de ${Math.min(...g.cada.map((x) => x.ca))} a ${Math.max(...g.cada.map((x) => x.ca))})`,
      `Daño medio por ronda solo con armas, si impacta todo: ${num(g.porTurno)}. No cuenta conjuros, acciones adicionales, críticos ni daño que dependa de algo (Ataque furtivo, castigos…)`,
      g.espacios.length ? `Espacios de conjuro que quedan entre todos: ${g.espacios.map((s) => `nivel ${s.nivel}: ${s.quedan} de ${s.max}`).join(', ')}` : 'Nadie tiene espacios de conjuro',
      `Salvación media, de la más floja a la más fuerte: ${g.salvaciones.map((s) => `${ABREV_CAR[s.car]} ${s.media < 0 ? '−' : '+'}${num(Math.abs(s.media))}`).join(', ')}`,
      `Pueden curar: ${con((x) => x.cura.join(', '))}`,
      `Ven en la oscuridad: ${con((x) => x.h.sentidos.filter((s) => s.nombre !== 'Sentido de la vibración').map((s) => `${s.pies} pies`).join(', '))}`,
      `Vuelan: ${con((x) => (x.h.velocidad.volar.total > 0 ? `${num(x.h.velocidad.volar.total)} pies` : ''))}`,
      `Resisten o son inmunes a: ${con((x) => [...x.h.resistencias, ...x.h.inmunidades].map((r) => r.texto).join(', '))}`,
    ])),
    seccion('Cada uno', g.cada.map((x) => `- ${x.p.nombre}, ${textoClases(x.p)}: ${junta([
      `PV ${x.pv}/${x.pvMax}${x.temp ? ` +${x.temp} temporales` : ''}`, `CA ${x.ca}`, `iniciativa ${conSigno(x.h.iniciativa.total)}`, `Percepción pasiva ${x.h.pasivas.percepcion.total}`,
      `${x.ataques} ${x.ataques === 1 ? 'ataque' : 'ataques'} con ${x.arma.nombre} ${conSigno(x.arma.bono)}, media ${num(x.arma.media)} por golpe`,
      x.h.conjuros && x.espacios.length + (x.pacto ? 1 : 0) > 0 && `CD de conjuros ${x.h.conjuros.cd.total}, ataque ${conSigno(x.h.conjuros.ataque.total)}`,
      x.pacto && `pacto ${x.pacto.max - x.pacto.usados}/${x.pacto.max} de nivel ${x.pacto.nivel}`,
      `dados de golpe ${x.dadosGolpe.quedan}/${x.dadosGolpe.total}`, `${x.magicos} ${x.magicos === 1 ? 'objeto mágico' : 'objetos mágicos'} en uso`,
      x.p.condiciones.length > 0 && x.p.condiciones.join(', '),
    ])}`).join('\n')),
    seccion('Cuentas de dificultad para este grupo', lista([
      `Reglas de 2014, PX a partir de los que un combate es: ${u14}. Se suman los PX de las criaturas y se multiplican según cuántas son: ${tramos.map(([t, k]) => `${t}: ×${num(multiplicador2014(k, n))}`).join(', ')} (ya ajustado a ${n} ${n === 1 ? 'personaje' : 'personajes'})`,
      `Reglas de 2024, presupuesto de PX: ${u24}. Se suman los PX de las criaturas, sin multiplicar`,
      `PX por valor de desafío (VD): ${DESAFIOS.map((d) => `${d}: ${pxPorDesafio(d)}`).join(', ')}`,
    ])),
  ]);
}

/** Los personajes elegidos enteros y, delante, su poder: para que una IA diseñe encuentros a su medida. Solo el Máster. */
export function exportarGrupo(e: Estado, personajes: Personaje[], op: OpcionesExportar): string {
  const ed = edicionDe(e);
  return `${bloques([
    `EL GRUPO COMPLETO DE «${e.party.nombre}» (Dungeons & Dragons)\nSacado del Cofre de la Compañía el ${fecha(op.ahora ?? Date.now())}, para el Máster.`,
    `QUÉ TIENES QUE HACER\n${lista([
      `Eres el ayudante de un Máster de D&D. La campaña usa las reglas de ${nombreEdicion(ed)}. Este documento es el estado real del grupo ahora mismo: primero su poder y después la ficha entera de cada uno.`,
      'Cuando te pida un encuentro, diseña uno equilibrado para este grupo y di su dificultad con las cuentas de la edición de la campaña. Las tienes hechas más abajo.',
      'No te fíes solo de los PX: compara los ataques y las CD de los enemigos con la CA, los PV y las salvaciones del grupo, y cuenta sus objetos mágicos, sus resistencias, a cuántos enemigos ganan en acciones y los recursos que les quedan.',
      'Haz que cada personaje tenga ocasión de lucirse, y di qué puede salir mal y cómo subir o bajar la dificultad sobre la marcha.',
      'Para cada encuentro da: criaturas con su VD, sus PX y cuántas son, táctica, terreno y botín.',
      ...COMO_LEERLO,
    ])}`,
    seccion('LA CAMPAÑA', junta([e.party.ambientacion && `Ambientación: ${e.party.ambientacion}`, limpio(e.party.premisa)], '\n'), 1),
    `# PODER DEL GRUPO\n${textoPoder(e, personajes)}`,
    ...personajes.map((p) => cuerpoPersonaje(e, p, op)),
    seccion('COSAS COMUNES DEL GRUPO', bloques([
      seccion('En el alijo (sin describir)', listaObjetos(e, objetosDe(e, { tipo: 'alijo' }), op)),
      cuantas(e.party.tesoro) > 0 && seccion('Bolsa común', textoMonedas(e.party.tesoro)),
    ]), 1),
  ])}\n`;
}

/** «cofre-lyra-2026-12-24.txt». */
export function nombreArchivoIA(nombre: string, ahora = Date.now()): string {
  const base = sinAcentos(nombre).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40).replace(/-$/, '') || 'personaje';
  return `cofre-${base}-${fecha(ahora)}.txt`;
}
