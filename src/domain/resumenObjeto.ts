// Lo que un objeto aporta, ya ordenado para enseñarlo: su daño con cada tipo, sus números (ataque, alcance, crítico,
// CA), sus propiedades, el daño que solo vale en un caso, lo que hace al atacar, lo que cambia en la hoja agrupado como
// en el editor, sus conjuros, sus habilidades, lo que hace al usarlo y sus cargas. Lo usan todas las vistas de un objeto
// (la vista previa del cofre y de Grupo, «Ver ficha» y el tablero), para que cuenten lo mismo con las mismas palabras.
// Solo trae lo que el objeto tiene: nada de bloques vacíos. Puro.

import { ABREV_CAR, DES_MAX_POR_TIPO, NOMBRE_TIPO_ARMADURA, OBJETIVOS } from './catalogo';
import { describirMod, nombrePropiedad } from './describir';
import { textoEnPies } from './distancias';
import { objetoActivo } from './efectos';
import { textoDisparo } from './efectosAtaque';
import { rangoFormula } from './insignias';
import { conSigno } from './reglas';
import type { AtaqueArma } from './hoja';
import type { ConjuroDeObjeto, EfectoAtaque, HabilidadObjeto, Modificador, Objeto, ObjetivoMod } from './tipos';
import { conPasivas, datosArmadura } from './pasivasObjeto';
import { lineasConsumible } from './consumibles';
import { lineasPocion, pocionDe } from './pociones';
import { textoDuracion } from './uso';

export interface ParteDanoResumen { formula: string; tipo?: string }

/** El daño como en BG3: «25~126 Daño» y una línea por parte con su tipo. */
export interface DanoResumen { etiqueta: string; min: number; max: number; partes: ParteDanoResumen[]; cura?: boolean }

/** Un número destacado: «Ataque +6», «Alcance 5 pies», «CA 16». */
export interface DatoResumen {
  clave: 'ataque' | 'alcance' | 'critico' | 'versatil' | 'ca' | 'magia' | 'fue' | 'sigilo';
  etiqueta: string;
  valor: string;
  detalle?: string;
  /** Algo en contra (desventaja en Sigilo, FUE que no llega). */
  mal?: boolean;
}

/** Un efecto de sus ataques, en una frase: «Al impactar · Veneno: 1d6 veneno, salvación de CON CD 13 (mitad)». */
export interface EfectoResumen { cuando: string; nombre: string; detalle: string; tipo?: string }

export interface GrupoModsResumen { grupo: string; lineas: string[] }

export interface ResumenObjeto {
  dano?: DanoResumen;
  datos: DatoResumen[];
  /** En rojo: desventaja al atacar, mano secundaria que no vale… */
  contras: string[];
  /** En verde: ventaja al atacar. */
  pros: string[];
  /** Notas del ataque que no son ni buenas ni malas («Sin competencia: no suma…»). */
  notas: string[];
  propiedades: string[];
  /** Daño de más que solo vale en un caso: «+2d6 radiante contra no muertos». */
  condicionales: (ParteDanoResumen & { condicion: string })[];
  alAtacar: EfectoResumen[];
  /** Lo que cambia en la hoja de quien lo lleva, por grupos (Defensa y vida, Ataque y daño…). */
  mods: GrupoModsResumen[];
  /** Si ahora mismo hace efecto (si no, `cuandoHace` dice qué falta). */
  activo: boolean;
  cuandoHace?: string;
  conjuros: { nombre: string; detalle: string; c: ConjuroDeObjeto }[];
  espaciosExtra?: string;
  habilidades: HabilidadObjeto[];
  alUsar?: { tirada?: string; efecto?: { nombre: string; duracion: string; lineas: string[] }; /** Lo demás que hace una poción oficial (pociones.ts). */ mas?: string[] };
  cargas?: { n: number; max: number; recarga?: string };
}

/** «Conjuro de conjuración nv. 3 · 1 vez por descanso largo», como el pie de los conjuros que da un objeto en BG3. */
export function detalleConjuroObjeto(c: ConjuroDeObjeto): string {
  const d = c.hechizo.conjuro;
  const escuela = d?.escuela ? ` de ${d.escuela.toLowerCase()}` : '';
  const base = !d ? 'Rasgo' : d.nivel ? `Conjuro${escuela} nv. ${d.nivel}` : `Truco${escuela}`;
  const gratis = c.gratis ? ` · ${c.gratis.usos} ${c.gratis.usos === 1 ? 'vez' : 'veces'} gratis por descanso ${c.gratis.descanso}` : '';
  return `${base}${c.modo === 'lista' ? ' · se suma a tu lista' : ' · lo aprendes mientras hace efecto'}${gratis}`;
}

/** «1d8+3» → «1d8 + 3». */
const espaciada = (f: string) => f.replace(/\s+/g, '').replace(/([+−-])/g, ' $1 ').replace(/^\s*\+\s*/, '').trim();

/** El grupo del editor de modificadores al que pertenece cada objetivo («Defensa y vida»…). */
const GRUPO_DE: Partial<Record<ObjetivoMod, string>> = Object.fromEntries(OBJETIVOS.flatMap((g) => g.items.map((i) => [i.id, g.grupo])));

/** Los modificadores, agrupados en el orden del editor. */
export function modsAgrupados(mods: Modificador[]): GrupoModsResumen[] {
  const r: GrupoModsResumen[] = [];
  for (const m of mods) {
    const linea = describirMod(m);
    if (!linea) continue;
    const grupo = GRUPO_DE[m.objetivo] ?? 'Otros efectos';
    const g = r.find((x) => x.grupo === grupo);
    if (g) g.lineas.push(linea); else r.push({ grupo, lineas: [linea] });
  }
  const orden = OBJETIVOS.map((g) => g.grupo);
  return r.sort((a, b) => orden.indexOf(a.grupo) - orden.indexOf(b.grupo));
}

const HASTA = { inicioSuyo: 'hasta el inicio de su próximo turno', finSuyo: 'hasta el final de su próximo turno', inicioTuyo: 'hasta el inicio de tu próximo turno', finTuyo: 'hasta el final de tu próximo turno' };

/** Lo que hace un efecto de ataque, en una frase corta. */
export function detalleEfecto(ef: EfectoAtaque, cdConjuros?: number): string {
  const s = ef.salvacion;
  const cd = s?.cdConjuros ? cdConjuros : s?.cd;
  return [
    ef.formula ? `${ef.formula}${ef.etiqueta ? ` ${ef.etiqueta}` : ''}${ef.tipo === 'curacion' ? ' de curación' : ''}` : '',
    s ? `salvación de ${ABREV_CAR[s.car]}${cd != null ? ` CD ${cd}` : s.cdConjuros ? ' (CD de conjuros)' : ''}${s.mitad ? ' (mitad si la supera)' : ''}` : '',
    ef.condicion ? `queda ${ef.condicion.toLowerCase()}${ef.dura ? ` ${typeof ef.dura === 'number' ? (ef.dura >= 3600 ? `${ef.dura / 3600} h` : `${ef.dura / 60} min`) : HASTA[ef.dura]}` : ''}` : '',
    ef.repite ? 'repite al acabar cada turno' : '',
    s?.alFallar ? `si falla: ${s.alFallar}` : '',
    ef.descripcion ?? '',
  ].filter(Boolean).join(' · ');
}

/** Qué falta para que haga efecto: sintonizarlo, equiparlo o que lo lleve un personaje. */
export function cuandoHaceEfecto(o: Partial<Objeto>): string {
  if (o.requiereSintonizacion && !o.sintonizado) return 'No hace efecto hasta sintonizarlo';
  if (o.ranuraEquipo && !o.funcionaSinEquipar) return 'Hace efecto al equiparlo';
  return 'Hace efecto al llevarlo un personaje';
}

/** La CA de una armadura o un escudo: «16», con «+ DES (máx. 2)» de detalle. */
function datoCa(o: Partial<Objeto>): DatoResumen | null {
  const arm = o.armadura;
  if (arm && arm.tipo !== 'ropa') {
    const tope = arm.desMax !== undefined ? arm.desMax : DES_MAX_POR_TIPO[arm.tipo];
    return {
      clave: 'ca', etiqueta: 'Clase de armadura', valor: String(arm.caBase + (o.bonoMagico ?? 0) - (o.corrosion?.ca ?? 0)),
      detalle: `${NOMBRE_TIPO_ARMADURA[arm.tipo]}${tope == null ? ' + DES' : tope ? ` + DES (máx. ${tope})` : ''}`,
    };
  }
  if (o.bonoCa) return { clave: 'ca', etiqueta: 'Clase de armadura', valor: `+${o.bonoCa + (o.bonoMagico ?? 0) - (o.corrosion?.ca ?? 0)}`, detalle: o.ranuraEquipo === 'cuerpoACuerpo' ? 'Escudo' : 'Se suma a tu CA' };
  return null;
}

/**
 * El resumen de un objeto. `atq`: su ataque calculado con la hoja de quien lo lleva (hoja.ts, ataqueDeObjeto): con él,
 * el daño y el bono son los de verdad; sin él (en el alijo o en la biblioteca), los del arma sola.
 * `fue`: la Fuerza de quien lo lleva, para avisar si no llega a la que pide la armadura.
 */
export function resumenObjeto(o0: Partial<Objeto>, atq?: AtaqueArma | null, opciones: { fue?: number; cdConjuros?: number } = {}): ResumenObjeto {
  const o = conPasivas(o0);
  const datos: DatoResumen[] = [];
  const contras: string[] = [];
  const pros: string[] = [];
  const notas: string[] = [];
  let dano: DanoResumen | undefined;
  const condicionales: ResumenObjeto['condicionales'] = [];

  // ── El arma ──
  if (o.dado) {
    const suyo = (o.bonoMagico ?? 0) + (o.bonoDano ?? 0) - (o.corrosion?.dano ?? 0);
    const principal = atq ? atq.dano : `${o.dado}${suyo ? conSigno(suyo) : ''}`;
    const tipo = atq?.tipo ?? o.tipoDano;
    const partes: ParteDanoResumen[] = [{ formula: espaciada(principal), ...(tipo ? { tipo } : {}) }];
    const r0 = rangoFormula(principal);
    let min = r0?.min ?? 0, max = r0?.max ?? 0;
    for (const x of atq?.extras ?? o.danosExtra ?? []) {
      if (x.condicion) { condicionales.push({ formula: x.dado, ...(x.tipo ? { tipo: x.tipo } : {}), condicion: x.condicion }); continue; }
      const rx = rangoFormula(x.dado);
      if (!rx) continue;
      min += rx.min; max += rx.max;
      partes.push({ formula: x.dado, ...(x.tipo ? { tipo: x.tipo } : {}) });
    }
    dano = { etiqueta: 'Daño', min, max, partes };
    if (atq) datos.push({ clave: 'ataque', etiqueta: 'Ataque', valor: conSigno(atq.bono.total), detalle: `con ${ABREV_CAR[atq.car]}` });
    else if (o.bonoMagico || o.bonoAtaque) datos.push({ clave: 'ataque', etiqueta: 'Ataque', valor: conSigno((o.bonoMagico ?? 0) + (o.bonoAtaque ?? 0)), detalle: 'más tu bono' });
    const alcance = atq?.alcance ?? (o.rango ? textoEnPies(o.rango) : o.propiedades?.includes('alcance') ? '10 pies' : o.ranuraEquipo === 'distancia' ? undefined : '5 pies');
    if (alcance) datos.push({ clave: 'alcance', etiqueta: 'Alcance', valor: alcance });
    const critico = atq?.critico ?? o.critico ?? 20;
    if (critico < 20) datos.push({ clave: 'critico', etiqueta: 'Crítico', valor: `${critico}–20` });
    if (o.dadoVersatil && o.propiedades?.includes('versatil')) datos.push({ clave: 'versatil', etiqueta: 'A dos manos', valor: o.dadoVersatil });
    if (atq?.bono.desv?.length) contras.push(`Desventaja al atacar: ${atq.bono.desv.join(', ')}`);
    else if (!atq && o.modoAtaque === 'desventaja') contras.push('Ataca siempre con desventaja');
    if (atq?.bono.vent?.length) pros.push(`Ventaja al atacar: ${atq.bono.vent.join(', ')}`);
    else if (!atq && o.modoAtaque === 'ventaja') pros.push('Ataca siempre con ventaja');
    if (atq && !atq.valido) contras.push(atq.bloqueo ?? 'Mano secundaria: solo vale con dos armas ligeras');
    for (const n of atq?.notas ?? []) notas.push(n);
  }

  // ── Armadura y escudo ──
  const ca = datoCa(o);
  if (ca) datos.push(ca);
  const arm = datosArmadura(o);
  if (arm?.fueMin) {
    const falta = opciones.fue != null && opciones.fue < arm.fueMin;
    datos.push({ clave: 'fue', etiqueta: 'Requiere', valor: `FUE ${arm.fueMin}`, ...(falta ? { detalle: '−10 pies de velocidad', mal: true } : {}) });
  }
  if (arm?.sigiloDesventaja) datos.push({ clave: 'sigilo', etiqueta: 'Sigilo', valor: 'Desventaja', mal: true });
  if (o.bonoMagico && !o.dado && !ca) datos.push({ clave: 'magia', etiqueta: 'Bono mágico', valor: `+${o.bonoMagico}` });

  const propiedades = [...(o.propiedades ?? []).filter((p) => !(p === 'versatil' && o.dadoVersatil)).map((p) => nombrePropiedad(o as Objeto, p)), ...(o.otrasPropiedades ?? [])];
  if (o.tipoArma) propiedades.unshift(o.tipoArma === 'marcial' ? 'Marcial' : 'Sencilla');

  const alAtacar = (atq?.efectos ?? o.efectosAtaque ?? []).map((ef) => ({
    cuando: textoDisparo(ef.disparo), nombre: ef.nombre, detalle: detalleEfecto(ef, opciones.cdConjuros), ...(ef.etiqueta ? { tipo: ef.etiqueta } : {}),
  }));

  // ── Al usarlo ──
  const t = o.tiradaUso;
  const pocion = pocionDe({ ...o, nombre: o.nombre ?? '' });
  const ef = o.alUsar ?? pocion?.efecto, mas = pocion ? lineasPocion(pocion) : lineasConsumible(o);
  const alUsar = t || ef || mas.length ? {
    ...(t ? { tirada: `${t.formula}${t.efecto === 'curacion' ? ' PV de curación' : t.efecto === 'dano' ? ' de daño' : ''}` } : {}),
    ...(ef ? { efecto: { nombre: ef.nombre, duracion: pocion?.horas ? `${pocion.horas} horas` : textoDuracion(ef.duracion), lineas: ef.modificadores.map(describirMod).filter(Boolean) } } : {}),
    ...(mas.length ? { mas } : {}),
  } : undefined;

  const extra = (o.espaciosExtra ?? []).map((n, i) => (n > 0 ? `${n} de nivel ${i + 1}` : '')).filter(Boolean);
  const activo = o.propietario ? objetoActivo(o as Objeto) : false;

  return {
    ...(dano ? { dano } : {}), datos, contras, pros, notas, propiedades, condicionales, alAtacar,
    mods: modsAgrupados(o.modificadores ?? []),
    activo, ...(activo ? {} : { cuandoHace: cuandoHaceEfecto(o) }),
    conjuros: (o.conjuros ?? []).filter((c) => c.hechizo).map((c) => ({ nombre: c.hechizo.nombre, detalle: detalleConjuroObjeto(c), c })),
    ...(extra.length ? { espaciosExtra: `Espacios de conjuro de más: ${extra.join(', ')}` } : {}),
    habilidades: o.habilidades ?? [],
    ...(alUsar ? { alUsar } : {}),
    ...(o.cargasMax ? { cargas: { n: o.cargas ?? o.cargasMax, max: o.cargasMax, ...(o.recarga ? { recarga: o.recarga } : {}) } } : {}),
  };
}

