// Las dotes que cambian una tirada de daño ya hecha: repetir un dado (Piercer), repetir los del arma (Savage Attacker), tirar uno
// de más (Orcish Fury) o contar el máximo (Boon of Exquisite Radiance). Salen como botón en la tirada, igual que los demás
// atajos (atajosTirada.ts), mientras el daño no se haya aplicado. Lo de una vez por turno deja su marca (`marcaUsado`).

import { tipoDano } from './actor';
import { conPuntos, nivelClase, PUNTOS_KI, type Atajo, type ContextoTirada, type GastoAtajo } from './atajosTirada';
import { usosCanalizar } from './conjurosPagados';
import { carasDe, parteDeCadaDado, total, type Seleccion, type TipoDado } from './dados';
import { dadoMonje } from './desarmado';
import { conTurno } from './duracionTurno';
import { edicionPj } from './ediciones';
import { enTurnoDeCombate } from './economia';
import { hoja } from './hoja';
import { ESTE_TURNO, marcaUsado } from './piezasRasgo';
import { bonoCompetencia, nivelTotal } from './reglas';
import { sobrecanalizar } from './sobrecanalizar';
import { norm } from './texto';
import type { Estado, HabilidadPj, Personaje } from './tipos';

/** Una tirada de daño leída: de qué sale y qué dados tiene cada parte. */
interface Dano {
  /** El arma con la que lo hizo. */
  arma?: { cac: boolean; natural: boolean };
  conjuro?: HabilidadPj;
  /** Sus partes, cada una con su tipo; la primera es la del arma o la del conjuro. */
  partes: { i: number; tipo?: string; dados: { tipo: TipoDado; valor: number }[] }[];
}

const DANO = /·\s*da[nñ]o\b\s*([^·(]*)/i;
/** Lo que vale de media un dado más que lo que ha salido: si no gana nada, no se ofrece repetirlo. */
const gana = (d: { tipo: TipoDado; valor: number }) => (carasDe(d.tipo) + 1) / 2 - d.valor;

function leerDano(e: Estado, p: Personaje, c: ContextoTirada): Dano | null {
  const motivo = c.t.motivo ?? '', m = DANO.exec(motivo);
  if (!m || c.t.dados.some((d) => d.tipo === 'd20') || !c.t.dados.length) return null;
  const fuente = norm(motivo.split(' · ')[0]);
  const conjuro = p.habilidades?.find((h) => h.conjuro && norm(h.nombre) === fuente);
  const hj = hoja(e, p);
  const arma = conjuro ? undefined : hj.ataques.find((a) => norm(a.objeto.nombre) === fuente);
  const natural = !conjuro && !arma ? [hj.desarmado, ...(hj.naturales ?? [])].find((a) => a && norm(a.objeto.nombre) === fuente) : undefined;
  const de = parteDeCadaDado(c.t);
  const partes = c.t.partes?.length
    ? c.t.partes.map((x, i) => ({ i, tipo: tipoDano(x.tipo), dados: c.t.dados.filter((_, j) => de[j] === i) }))
    : [{ i: 0, tipo: tipoDano(m[1].trim()), dados: c.t.dados }];
  return { partes, ...(conjuro ? { conjuro } : {}), ...(arma ?? natural ? { arma: { cac: (arma ?? natural)!.ranura === 'cuerpoACuerpo', natural: !arma } } : {}) };
}

/** Las dotes que cambian una tirada de daño, para la auditoría y la cobertura. */
export const cambiaDano = (h: Pick<HabilidadPj, 'nombre' | 'tipo'>): boolean =>
  h.tipo === 'dote' && /^(?:piercer|savage attacker|orcish fury|zhentarim ruffian|arcane overload|boon of (?:exquisite radiance|poison mastery|erupting spellpower))$/.test(norm(h.nombre));

/** Overchannel en un conjuro de ataque, ya tirado su daño. Si le cuesta daño, ese lo tira quien juega. */
function sobrecanaliza(e: Estado, p: Personaje, c: ContextoTirada, h: HabilidadPj, partes: Dano['partes']): Atajo[] {
  const fuente = norm((c.t.motivo ?? '').split(' · ')[0]);
  const x = e.registro?.find((y) => y.tipo === 'lanzamiento' && y.quien === p.id && norm(y.lanzamiento.nombre) === fuente);
  const nivel = x?.tipo === 'lanzamiento' ? x.lanzamiento.nivel : 0;
  const paga = x && sobrecanalizar(p, nivel, (x.tipo === 'lanzamiento' && x.lanzamiento.lanzamientoId) || x.id);
  if (!paga) return [];
  const cada = partes.filter((y) => y.dados.length).map((y) => ({ i: y.i, n: y.dados.reduce((n, z) => n + carasDe(z.tipo) - z.valor, 0) }));
  const n = cada.reduce((t, y) => t + y.n, 0);
  if (!n || cada.length > 1) return [];
  const { coste, marca } = paga;
  return [{
    id: `casero-${h.id}`, nombre: h.nombre, etiqueta: `${h.nombre} al máximo${coste ? ` (te cuesta ${coste})` : ''}`,
    titulo: `Los dados del conjuro cuentan su máximo: +${n}. ${coste ? `Después recibes ${coste} necrótico, sin resistencia ni inmunidad: tíralo tú` : 'Gratis la primera vez entre descansos largos'}`,
    ajuste: () => ({ tipo: 'sumar', n, parte: cada[0].i, dados: `al máximo${coste ? `; recibe ${coste} necrótico` : ''}` }),
    uso: { personajeId: p.id, gastos: [], ...(marca ? { deja: { id: p.id, efecto: marca } } : {}) },
  }];
}

/** Los botones que sus dotes le dan a ese personaje en su propia tirada de daño. */
export function atajosDano(e: Estado, p: Personaje, c: ContextoTirada): Atajo[] {
  if (c.de !== p.id) return [];
  const suyo = (re: RegExp) => (p.habilidades ?? []).find((h) => !h.conjuro && re.test(norm(h.nombre)));
  const canaliza = suyo(/^overchannel$/), kensei = suyo(/^one with the blade$/), ira = suyo(/^(?:channel divinity: )?destructive wrath$/), bombardeo = suyo(/^spell bombardment$/);
  // Al que golpea sorprendido (2014) o con el Ataque furtivo (2024): solo en la primera ronda
  const mortal = !e.encuentro?.activo || e.encuentro.ronda === 1 ? suyo(/^death strike$/) : undefined;
  const dotes = (p.habilidades ?? []).filter((h) => cambiaDano(h));
  if (!dotes.length && !canaliza && !kensei && !ira && !bombardeo && !mortal) return [];
  const d = leerDano(e, p, c);
  if (!d) return [];
  const ed = edicionPj(e, p), enCombate = enTurnoDeCombate(e, p.id);
  const r: Atajo[] = [];
  const parteDe = (tipo: string) => d.partes.filter((x) => x.tipo === tipoDano(tipo) && x.dados.length);
  const usos = (h: HabilidadPj, max: number): GastoAtajo[] | null => ((h.usos ?? h.usosMax ?? max) > 0 ? [{ tipo: 'usos', habilidadId: h.id, max: h.usosMax ?? max }] : null);
  const poner = (h: HabilidadPj, etiqueta: string, titulo: string, ajuste: Atajo['ajuste'], mas: { id?: Atajo['id']; seleccion?: Seleccion; gastos?: GastoAtajo[] | null; porTurno?: true } = {}) => {
    if (mas.gastos === null) return;
    const usado = marcaUsado(h.nombre, h.nombre);
    if (mas.porTurno && p.efectos?.some((x) => x.nombre === usado)) return;
    r.push({
      id: mas.id ?? `casero-${h.id}`, nombre: h.nombre, etiqueta: `${h.nombre} ${etiqueta}`, titulo, ajuste, ...(mas.seleccion ? { seleccion: mas.seleccion } : {}),
      uso: {
        personajeId: p.id, gastos: mas.gastos ?? [],
        ...(mas.porTurno && enCombate ? { deja: { id: p.id, efecto: { id: `ef-usado-${h.id}-${c.t.id}`, nombre: usado, modificadores: [], duracion: conTurno(ESTE_TURNO, e) } } } : {}),
      },
    });
  };
  const suma = (l: { valor: number }[]) => l.reduce((n, x) => n + x.valor, 0);
  const cuenta = (l: { tipo: TipoDado }[]) => l.reduce<Seleccion>((s, x) => ({ ...s, [x.tipo]: (s[x.tipo] ?? 0) + 1 }), {});
  /** Cambia los dados de esas partes por otro valor (el máximo, un 3): todas a la vez, sin tirar nada. */
  const cambiar = (h: HabilidadPj, partes: Dano['partes'], valor: (x: { tipo: TipoDado; valor: number }) => number, etiqueta: string, titulo: string, mas: Parameters<typeof poner>[4]) => {
    const [una] = partes;
    const n = partes.reduce((t, x) => t + x.dados.reduce((s, y) => s + valor(y) - y.valor, 0), 0);
    if (una && n > 0) poner(h, etiqueta, `${titulo}: +${n}`, () => ({ tipo: 'sumar', n, parte: una.i, dados: etiqueta }), mas);
  };
  // [XGE] Deft Strike: «When you hit a target with a kensei weapon, you can spend 1 ki point… equal to your Martial Arts die… only once on each of your turns»
  if (kensei && d.arma && !d.arma.natural) {
    const pago = conPuntos(p, PUNTOS_KI, nivelClase(p, /^(?:monje|monk)$/), 1), dado = dadoMonje(nivelClase(p, /^(?:monje|monk)$/), ed).replace(/^1/, '') as TipoDado;
    if (pago) poner(kensei, `+1${dado} (1 ki)`, `Una vez por turno, con un arma de kensei: +1${dado} de daño (te quedan ${pago.q} de ki)`, (n) => ({ tipo: 'sumar', n, parte: 0, dados: `1${dado}` }), { seleccion: { [dado]: 1 }, gastos: [pago.gasto], porTurno: true });
  }
  // [PHB 2014 y 2024] Death Strike: «On a failed save, double the damage of your attack against the creature». Un botón por tipo de daño
  if (mortal && d.arma) {
    const suelto = total(c.t) - d.partes.reduce((t, x) => t + suma(x.dados), 0);
    d.partes.forEach((x, k) => {
      const n = suma(x.dados) + (c.t.partes ? c.t.partes[x.i].modificador ?? 0 : suelto);
      if (n > 0) poner(mortal, `×2${d.partes.length > 1 && x.tipo ? ` (${x.tipo})` : ''}`, `Solo si ha fallado la salvación de CON de Death Strike: +${n}`, () => ({ tipo: 'sumar', n, parte: x.i, dados: 'el doble' }), { id: `casero-${mortal.id}${k ? `-${k}` : ''}` });
    });
  }
  // [PHB 2014] Destructive Wrath: «When you roll lightning or thunder damage, you can use your Channel Divinity to deal maximum damage, instead of rolling»
  if (ira) {
    const canal = p.habilidades!.find((h) => /^(?:canalizar divinidad|channel divinity)(?!:)/.test(norm(h.nombre)));
    const max = canal?.usosMax ?? usosCanalizar(nivelClase(p, /^(?:clerig|cleric)/), nivelClase(p, /^paladin/), ed);
    if (canal && (canal.usos ?? max) > 0) {
      const partes = d.partes.filter((x) => (x.tipo === 'relampago' || x.tipo === 'trueno') && x.dados.length);
      cambiar(ira, partes, (x) => carasDe(x.tipo), 'al máximo', 'Gasta un uso de Canalizar divinidad: los dados de relámpago y trueno cuentan su máximo', { gastos: [{ tipo: 'usos', habilidadId: canal.id, max }] });
    }
  }
  // [PHB 2014] Spell Bombardment: «When you roll damage for a spell and roll the highest number possible on any of the dice, choose one of those dice, roll it again and add that roll… once per turn»
  if (bombardeo && d.conjuro) {
    const lleno = d.partes.flatMap((x) => x.dados.map((y) => ({ ...y, i: x.i }))).filter((y) => y.valor === carasDe(y.tipo)).sort((a, b) => b.valor - a.valor)[0];
    if (lleno) poner(bombardeo, `+1${lleno.tipo}`, `Un ${lleno.tipo} ha sacado su máximo: tira otro y súmalo (una vez por turno)`, (n) => ({ tipo: 'sumar', n, parte: lleno.i, dados: `1${lleno.tipo}` }), { seleccion: { [lleno.tipo]: 1 }, porTurno: true });
  }
  if (canaliza && d.conjuro) r.push(...sobrecanaliza(e, p, c, canaliza, d.partes));
  for (const h of dotes) {
    switch (norm(h.nombre)) {
      // «Once per turn, when you hit a creature with an attack that deals piercing damage, you can reroll one of the attack's damage dice, and you must use the new roll»
      case 'piercer': {
        if ((!d.arma && !d.conjuro) || !parteDe('perforante').length) break;
        const peor = d.partes.flatMap((x) => x.dados.map((y) => ({ ...y, i: x.i }))).sort((a, b) => gana(b) - gana(a))[0];
        if (gana(peor) <= 0) break;
        poner(h, `↻ ${peor.tipo}`, `Una vez por turno: repite el ${peor.tipo} que ha sacado ${peor.valor} y cuenta el nuevo`, (n) => ({ tipo: 'sumar', n: n - peor.valor, parte: peor.i, dados: `${peor.tipo}: ${peor.valor} pasa a ${n}` }), { seleccion: { [peor.tipo]: 1 }, porTurno: true });
        break;
      }
      // [2014] «reroll the weapon's damage dice and use either total», solo cuerpo a cuerpo; [2024] con cualquier arma. Un golpe sin armas no es un arma
      case 'savage attacker': {
        const [x] = d.partes;
        if (!d.arma || d.arma.natural || (ed === '2014' && !d.arma.cac) || !x.dados.length) break;
        const antes = suma(x.dados);
        poner(h, '↻', 'Una vez por turno: repite los dados del arma y se queda la mejor de las dos', (n) => ({ tipo: 'sumar', n: Math.max(0, n - antes), parte: x.i, dados: `repite los dados del arma: ${n}, tenía ${antes}` }), { seleccion: cuenta(x.dados), porTurno: true });
        break;
      }
      // «you can roll one of the weapon's damage dice an additional time and add it as extra damage»
      case 'orcish fury': {
        const dado = d.partes[0].dados[0];
        if (!d.arma || d.arma.natural || !dado) break;
        poner(h, `+1${dado.tipo}`, 'Un dado más del arma (una vez por descanso corto o largo)', (n) => ({ tipo: 'sumar', n, parte: 0, dados: `1${dado.tipo}` }), { seleccion: { [dado.tipo]: 1 }, gastos: usos(h, 1) });
        break;
      }
      // «When you roll damage for an Opportunity Attack, you can roll the damage dice twice and use either roll»: en combate, fuera de su turno
      case 'zhentarim ruffian': {
        if (!d.arma || !enCombate || e.encuentro!.turno === p.id) break;
        const antes = suma(c.t.dados);
        poner(h, '↻', 'Ataque de oportunidad: repite los dados de daño y se queda la mejor de las dos', (n) => ({ tipo: 'sumar', n: Math.max(0, n - antes), parte: 0, dados: `repite los dados: ${n}, tenía ${antes}` }), { seleccion: cuenta(c.t.dados) });
        break;
      }
      // «you can add your Proficiency Bonus to that spell's damage roll»: su evocación
      case 'arcane overload': {
        if (!d.conjuro || !/evoc/.test(norm(d.conjuro.conjuro?.escuela ?? ''))) break;
        const n = bonoCompetencia(nivelTotal(p));
        poner(h, `+${n}`, 'Suma tu bonificador por competencia (una vez por descanso largo)', () => ({ tipo: 'sumar', n, parte: 0 }), { gastos: usos(h, 1) });
        break;
      }
      case 'boon of exquisite radiance':
        cambiar(h, parteDe('radiante'), (x) => carasDe(x.tipo), 'al máximo', 'Los dados radiantes cuentan su máximo (una vez por descanso largo)', { gastos: usos(h, 1) });
        break;
      case 'boon of poison mastery':
        cambiar(h, parteDe('veneno'), (x) => carasDe(x.tipo), 'al máximo', 'Una vez por turno, los dados de veneno cuentan su máximo', { porTurno: true });
        break;
      // «You can treat any 1 or 2 on a damage die rolled for the spell as a 3»: solo con un espacio, no los trucos
      case 'boon of erupting spellpower':
        if (d.conjuro && (d.conjuro.conjuro?.nivel ?? 0) > 0) cambiar(h, d.partes, (x) => Math.max(3, x.valor), '1-2 → 3', 'Los 1 y los 2 cuentan como 3 (vuelve al tirar iniciativa o descansar)', { gastos: usos(h, 1) });
        break;
    }
  }
  return r;
}
