// Los rasgos de las 187 razas, subrazas y linajes, uno a uno y con su texto: lo que hacen siempre (pasivasRaza.ts), lo que se
// elige (elegirRaza.ts) y lo que se usa. Al final, el trinquete: ningún rasgo de ninguna raza se queda sin clasificar.
import { describe, expect, it } from 'vitest';
import razas from '../data/compendio/razas.json';
import { accion, aplicarAccion } from './acciones';
import { cambiarAutomatismo } from './automatismos';
import type { EntradaRaza } from './compendio';
import { economiaDe, maximoRecurso } from './economia';
import { dragonDe, eleccionesDeRaza, elegirDeRaza } from './elegirRaza';
import { heroe } from './heroePrueba';
import { cambiarHerramientas } from './herramientas';
import { yaCompetente } from './competenciasEquipo';
import { HERRAMIENTAS_CONOCIDAS } from './herramientasManual';
import { aplicarDescanso, prepararDescanso } from './descanso';
import { hoja } from './hoja';
import { contenidoBarra } from './barraMano';
import { modsPasivasRaza, noLeDuermeLaMagia, opcionesVariante } from './pasivasRaza';
import { ajustarUsosPorNivel, prepararRasgo, recetaDe } from './rasgosAuto';
import { cargaMaxDe } from './reglas';
import { ventajaContraCondicion } from './resistenciaMagica';
import type { EntradaRegistro, Estado, HabilidadPj, Objeto } from './tipos';
import { bloquesDeRaza, modsCaDeTexto, rasgosDeRaza } from './usosRaza';

/** La primera elección de ese rasgo (la única, menos en quien elige habilidad y además arma o herramienta). */
const eleccionDeRaza = (...x: Parameters<typeof eleccionesDeRaza>) => eleccionesDeRaza(...x)[0] ?? null;
const RAZAS = razas as unknown as EntradaRaza[];
const DM = { rol: { tipo: 'dm' as const }, actor: 'DM' };

/** Un guerrero de esa raza, en su turno, con un trasgo al lado y otro a 30 pies. */
function de(id: string, nivel = 5): Estado {
  const r = RAZAS.find((x) => x.id === id);
  if (!r) throw new Error(`No está ${id}`);
  const h = heroe(r.version === '2024' ? 'clase:fighter-2024' : 'clase:fighter', nivel, undefined, { raza: r.nombre, edicion: r.version, velocidad: r.velocidad });
  const p = h.personajes[0];
  const e = {
    ...h, objetos: [], personajes: [{ ...p, habilidades: [...p.habilidades!, { id: 'raza', nombre: r.nombre, tipo: 'raza', descripcion: r.descripcion, modificadores: r.modificadores }] }, ...h.personajes.slice(1)],
    escenas: [{ id: 's', nombre: 'S', ancho: 20, alto: 20 }], mesa: { activa: 's' }, registro: [],
    fichas: [[p.id, 5, 5], ['i1', 6, 5], ['i2', 11, 5]].map(([a, x, y]) => ({ id: `f${a}`, escenaId: 's', actorId: a, x, y })),
    bestiario: [{ id: 'c', nombre: 'Trasgo', ca: 12, pv: 60, actitud: 'agresiva', caracteristicas: { fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 }, habilidades: [] }],
    instancias: ['i1', 'i2'].map((x) => ({ id: x, criaturaId: 'c', nombre: `Trasgo ${x}`, ca: 12, pvActual: 60, pvMax: 60, condiciones: [] })),
    encuentro: { activo: true, ronda: 1, turno: p.id, turnoDesde: 1, orden: [{ id: p.id, tipo: 'personaje', iniciativa: 20 }, { id: 'i1', tipo: 'criatura', iniciativa: 5 }] },
  } as unknown as Estado;
  return ajustarUsosPorNivel(cambiarAutomatismo(e, 'cadaUnoSuSalvacion', false), p.id);
}
const ENTRADA = { id: 'r1', creada: 5, tipo: 'accion', texto: 'Usa un rasgo' } as unknown as EntradaRegistro;
const yo = (e: Estado) => e.personajes[0];
const suyo = (e: Estado, nombre: string): HabilidadPj => {
  const h = yo(e).habilidades!.find((x) => x.nombre === nombre);
  if (!h) throw new Error(`${nombre} no está: ${yo(e).habilidades!.filter((x) => x.tipo === 'raza').map((x) => x.nombre).join(', ')}`);
  return h;
};
function usar(e: Estado, nombre: string, extra: object = {}, dado = 1): Estado {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: suyo(e, nombre).id, ...extra }, {}, () => dado);
  if (!r.ok) throw new Error(`${nombre}: ${r.motivo}`);
  return aplicarAccion(e, accion({ tipo: 'usar-rasgo', plan: r.plan, entrada: ENTRADA }, DM, 5));
}
const pasaTurno = (e: Estado, t = 9) => aplicarAccion(e, accion({ tipo: 'cambiar-turno', dir: 1, desde: e.encuentro!.turno }, DM, t));
const contra = (e: Estado, ...c: string[]) => ventajaContraCondicion(e, yo(e).id, c);
const elegir = (e: Estado, h: HabilidadPj, ...nombres: string[]): Estado => {
  let x = h;
  for (const n of nombres) x = elegirDeRaza({ ...yo(e), habilidades: yo(e).habilidades!.map((y) => (y.id === h.id ? x : y)) }, x, n);
  return { ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, habilidades: p.habilidades!.map((y) => (y.id === h.id ? x : y)) })) };
};

describe('pasivas de raza', () => {
  it('ventaja contra condiciones: elfos (Hechizado), medianos (Asustado) y enanos (veneno), en las dos ediciones', () => {
    for (const id of ['raza:high-elf', 'raza:elf-drow-lineage-2024']) { expect(contra(de(id), 'Hechizado')).toBeTruthy(); expect(contra(de(id), 'Asustado')).toBeUndefined(); }
    for (const id of ['raza:lightfoot-halfling', 'raza:halfling-2024']) expect(contra(de(id), 'Asustado')).toBeTruthy();
    for (const id of ['raza:gold-dwarf', 'raza:dwarf-2024']) expect(contra(de(id), 'Envenenado')).toBeTruthy();
    expect(contra(de('raza:human'), 'Hechizado', 'Asustado', 'Envenenado')).toBeUndefined();
  });

  it('la magia no duerme a los elfos de 2014; en 2024 el rasgo ya no lo dice', () => {
    expect(noLeDuermeLaMagia(yo(de('raza:high-elf')))).toBe('Fey Ancestry');
    expect(noLeDuermeLaMagia(yo(de('raza:human')))).toBeNull();
  });

  it('harengon: su competencia a la iniciativa, que sube con el nivel', () => {
    const ini = (e: Estado) => hoja(e, yo(e)).iniciativa.total;
    expect([5, 9].map((n) => ini(de('raza:harengon-mpmm', n)) - ini(de('raza:human', n)))).toEqual([3, 4]);
  });

  it('Powerful Build carga el doble', () => {
    for (const id of ['raza:goliath-mpmm', 'raza:bugbear-mpmm', 'raza:centaur-mpmm']) {
      const g = de(id), sin = { ...yo(g), habilidades: [] };
      expect(cargaMaxDe(g, yo(g)), id).toBe(2 * cargaMaxDe(g, sin));
    }
  });

  it('las alas del hada no valen con armadura media o pesada', () => {
    const e = de('raza:fairy-mpmm');
    expect(hoja(e, yo(e)).velocidad.volar.total).toBeGreaterThan(0);
    const cota = { id: 'cota', nombre: 'Cota de malla', tipo: 'armadura', cantidad: 1, peso: 1, propietario: { tipo: 'personaje', id: yo(e).id }, equipadoEn: { ranura: 'armadura', indice: 0 }, armadura: { tipo: 'pesada', ca: 16 } } as unknown as Objeto;
    const con = { ...e, objetos: [cota] };
    expect(hoja(con, yo(con)).velocidad.volar.total).toBe(0);
  });

  it('lo que ya trae el compendio no sale dos veces', () => {
    for (const r of RAZAS) {
      const h: HabilidadPj = { id: 'r', nombre: r.nombre, tipo: 'raza', descripcion: r.descripcion, modificadores: r.modificadores };
      const clave = (m: { objetivo: string; texto?: string; dado?: string }) => `${m.objetivo}|${m.texto ?? ''}|${m.dado ?? ''}`;
      const suyas = new Set((r.modificadores ?? []).map(clave));
      expect(modsPasivasRaza({ clases: [{ clase: 'x', nivel: 5 }] }, h).filter((m) => suyas.has(clave(m))), r.id).toEqual([]);
    }
  });
});

describe('lo que se elige', () => {
  it('Simic Hybrid: una mejora a nivel 1 y otra a nivel 5, y cada una hace lo suyo', () => {
    const uno = de('raza:simic-hybrid-ggr', 4);
    expect(eleccionDeRaza(yo(uno), suyo(uno, 'Animal Enhancement'))).toMatchObject({ cuantas: 1, elegidas: [], opciones: [{ nombre: 'Manta Glide' }, { nombre: 'Nimble Climber' }, { nombre: 'Underwater Adaptation' }] });
    const e = de('raza:simic-hybrid-ggr', 5), h = suyo(e, 'Animal Enhancement');
    expect(recetaDe(e, yo(e), h)!.bloqueo).toBe('Elige antes tu mejora');
    const ca = hoja(e, yo(e)).ca.total;
    const c = elegir(e, h, 'Nimble Climber', 'Carapace');
    expect(hoja(c, yo(c)).velocidad.trepar.total).toBe(30);
    expect(hoja(c, yo(c)).ca.total).toBe(ca + 1);
    expect(contenidoBarra(yo(c).habilidades!, [], [], yo(c).id, () => true).acciones.map((x) => x.nombre)).not.toContain('Animal Enhancement');
    // Acid Spit: 2d10 si falla DES, nada si la supera
    const a = elegir(e, h, 'Nimble Climber', 'Acid Spit');
    expect(usar(a, 'Animal Enhancement', { criaturas: ['i1'] }).instancias![0].pvActual).toBe(58);
    expect(usar(a, 'Animal Enhancement', { criaturas: ['i1'] }, 20).instancias![0].pvActual).toBe(60);
    const g = elegir(e, h, 'Nimble Climber', 'Grappling Appendage');
    expect(hoja(g, yo(g)).naturales.find((x) => x.objeto.nombre === 'Apéndice')).toMatchObject({ dado: '1d6', tipo: 'contundente' });
    // La primera es siempre de las de nivel 1
    expect(eleccionDeRaza(yo(e), h)!.opciones).toHaveLength(3);
  });

  it('Draconblood y Ravenite: su dragón decide el tipo, la forma y la salvación del aliento', () => {
    for (const id of ['raza:dragonborn-draconblood-egw', 'raza:dragonborn-ravenite-egw']) {
      const e = de(id), h = suyo(e, 'Breath Weapon');
      expect(recetaDe(e, yo(e), h)!.bloqueo).toBe('Elige antes tu dragón');
      const v = elegir(e, h, 'Green');
      expect(recetaDe(v, yo(v), suyo(v, 'Breath Weapon'))!.opciones).toMatchObject([{ etiqueta: 'veneno', area: { forma: 'cono', pies: 15 }, salvacion: { car: 'con' } }]);
    }
    expect(eleccionDeRaza(yo(de('raza:black-dragonborn')), suyo(de('raza:black-dragonborn'), 'Breath Weapon'))).toBeNull();
    expect(dragonDe(yo(de('raza:brass-dragonborn')))).toMatchObject({ tipo: 'fuego', area: { forma: 'linea' } });
  });

  it('las armas o herramientas que cambian tras cada descanso largo: una (githyanki, elfo astral) o dos (eladrin, elfo marino, shadar-kai)', () => {
    const cuantas: Record<string, number> = { 'raza:githyanki': 1, 'raza:astral-elf-aag': 1, 'raza:eladrin-mpmm': 2, 'raza:sea-elf-mpmm': 2, 'raza:shadar-kai-mpmm': 2 };
    const conArma = RAZAS.filter((r) => /with one weapon or tool of your choice|each one with a weapon or a tool/.test(r.descripcion)).map((r) => r.id).sort();
    expect(conArma).toEqual(Object.keys(cuantas).sort());
    for (const [id, n] of Object.entries(cuantas)) {
      const e0 = de(id), mago = { ...e0, personajes: e0.personajes.map((p, i) => (i ? p : { ...p, clases: [{ clase: 'Mago', nivel: 5 }] })) };
      const h = yo(mago).habilidades!.find((x) => x.id === 'raza')!, x = eleccionesDeRaza(yo(mago), h).at(-1)!;
      expect([x.cuantas, x.elegidas], id).toEqual([n, []]);
      const suyo2 = (s: Estado) => hoja(s, yo(s)).compEquipo;
      expect(yaCompetente(suyo2(mago), 'Tridente'), id).toBe(false);
      // Conviven con la habilidad elegida, y al cambiarla las armas siguen
      const con = elegir(mago, h, ...(n === 1 ? ['Religión'] : []), 'Tridente', ...(n === 2 ? ['Útiles de pintor'] : []));
      expect(yaCompetente(suyo2(con), 'Tridente'), id).toBe(true);
      expect(yaCompetente(suyo2(con), 'Útiles de pintor'), id).toBe(n === 2);
      if (n === 1) expect(hoja(con, yo(con)).habilidades.religion.competente, id).toBe(true);
      // Tras otro descanso: la nueva sustituye a la de antes
      const h2 = yo(con).habilidades!.find((y) => y.id === 'raza')!;
      const otra = elegir(con, h2, 'Látigo');
      expect([yaCompetente(suyo2(otra), 'Látigo'), yaCompetente(suyo2(otra), n === 1 ? 'Tridente' : 'Útiles de pintor')], id).toEqual([true, false]);
    }
  });

  it('githyanki: la herramienta del creador vale hasta que vuelve a elegir', () => {
    const e = de('raza:githyanki'), r = { ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, habilidades: p.habilidades!.map((h) => (h.id === 'raza' ? { ...h, modificadores: [...h.modificadores!, { objetivo: 'nota' as const, texto: 'Competencia con útiles de pintor' }] } : h)) })) };
    const h = yo(r).habilidades!.find((x) => x.id === 'raza')!;
    expect(eleccionesDeRaza(yo(r), h)[1].elegidas).toEqual(['Útiles de pintor']);
    const c = elegir(r, h, 'Útiles de alquimista');
    expect(hoja(c, yo(c)).compEquipo.herramientas).toContain('útiles de alquimista');
    expect(hoja(c, yo(c)).compEquipo.herramientas).not.toContain('útiles de pintor');
  });

  it('todas las armas y herramientas de la lista se entienden al elegirlas', () => {
    const e = de('raza:eladrin-mpmm'), m = { ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, clases: [{ clase: 'Mago', nivel: 5 }] })) }, h = yo(m).habilidades!.find((x) => x.id === 'raza')!;
    const { opciones } = eleccionesDeRaza(yo(m), h)[0];
    expect(opciones.length).toBeGreaterThan(70);
    expect(opciones.filter((o) => { const c = elegir(m, h, o.nombre); return !yaCompetente(hoja(c, yo(c)).compEquipo, o.nombre); }).map((o) => o.nombre)).toEqual([]);
  });

  it('khoravar: una herramienta en vez de la habilidad', () => {
    const e = de('raza:khoravar-2024-efa'), h = yo(e).habilidades!.find((x) => x.id === 'raza')!;
    const c = elegir(e, h, 'Herramientas de ladrón');
    expect(hoja(c, yo(c)).compEquipo.herramientas).toContain('herramientas de ladrón');
  });

  it('la habilidad que cambia tras cada descanso largo: githyanki, elfo astral, kalashtar y khoravar', () => {
    for (const id of ['raza:githyanki', 'raza:astral-elf-aag', 'raza:kalashtar-2024-efa', 'raza:khoravar-2024-efa']) {
      const e = de(id), h = yo(e).habilidades!.find((x) => x.id === 'raza')!, antes = hoja(e, yo(e));
      expect(eleccionDeRaza(yo(e), h)!.opciones.length, id).toBe(id.includes('khoravar') ? 18 + HERRAMIENTAS_CONOCIDAS.length : 18);
      const c = elegir(e, h, 'Religión'), d = elegir(c, yo(c).habilidades!.find((x) => x.id === 'raza')!, 'Arcanos');
      const rel = (x: Estado) => hoja(x, yo(x)).habilidades.religion.total, arc = (x: Estado) => hoja(x, yo(x)).habilidades.arcanos.total;
      expect([rel(c) - antes.habilidades.religion.total, rel(d) - antes.habilidades.religion.total, arc(d) - antes.habilidades.arcanos.total], id).toEqual([3, 0, 3]);
    }
    // El githyanki que ya eligió en el creador la cambia, no la suma; las demás razas no eligen nada así
    const g = de('raza:githyanki'), h = { ...yo(g).habilidades!.find((x) => x.id === 'raza')!, modificadores: [{ objetivo: 'compHab' as const, texto: 'historia' }] };
    expect(eleccionDeRaza(yo(g), h)!.elegidas).toEqual(['Historia']);
    expect(RAZAS.filter((r) => /hasta el próximo descanso/.test(eleccionDeRaza(yo(g), { id: 'r', nombre: r.nombre, tipo: 'raza', descripcion: r.descripcion })?.titulo ?? '')).map((r) => r.id).sort()).toEqual(['raza:astral-elf-aag', 'raza:eladrin-mpmm', 'raza:githyanki', 'raza:kalashtar-2024-efa', 'raza:khoravar-2024-efa', 'raza:sea-elf-mpmm', 'raza:shadar-kai-mpmm']);
  });

  it('semielfos con sangre de un linaje: Swim y Fleet of Foot, en lugar de las dos habilidades', () => {
    const a = de('raza:half-elf-variant-aquatic-elf-descent-scag');
    const n = elegir(a, suyo(a, 'Half-Elf (Variant; Aquatic Elf Descent)'), 'Swim');
    expect([a, n].map((e) => hoja(e, yo(e)).velocidad.nadar.total)).toEqual([0, 30]);
    const w = de('raza:half-elf-variant-wood-elf-descent-scag'), h = yo(w).habilidades!.find((x) => x.id === 'raza')!;
    const f = elegir(w, h, 'Fleet of Foot');
    expect(hoja(f, yo(f)).velocidad.caminar.total).toBe(35);
  });
});

describe('lo que se usa', () => {
  it('tortle: se mete en el caparazón con su acción, no puede hacer nada más y sale con la adicional', () => {
    const e = de('raza:tortle-mpmm'), antes = hoja(e, yo(e));
    const d = usar(e, 'Shell Defense'), h = hoja(d, yo(d));
    expect(h.ca.total).toBe(antes.ca.total + 4);
    expect(h.velocidad.caminar.total).toBe(0);
    expect(yo(d).condiciones).toEqual(['Derribado']);
    expect([maximoRecurso(d, yo(d).id, 'accion'), maximoRecurso(d, yo(d).id, 'reaccion'), maximoRecurso(d, yo(d).id, 'adicional')]).toEqual([0, 0, 1]);
    expect([h.salvaciones.fue.vent?.length, h.salvaciones.con.vent?.length, h.salvaciones.des.desv?.length].every(Boolean)).toBe(true);
    const f = usar(d, 'Shell Defense');
    expect(yo(f).condiciones).toEqual([]);
    expect(hoja(f, yo(f)).ca.total).toBe(antes.ca.total);
    expect(economiaDe(f, yo(f).id)).toMatchObject({ accion: true, adicional: true });
  });

  it('dracónidos: cada aliento con la forma de su libro, para apuntarlo en el mapa', () => {
    const formas = (id: string) => { const e = de(id); return recetaDe(e, yo(e), suyo(e, 'Breath Weapon'))!.opciones!.map((o) => `${o.area?.forma} ${o.area?.pies} ${o.salvacion?.car} ${o.dados}`); };
    expect(formas('raza:dragonborn-black-2024')).toEqual(['cono 15 des 2d10', 'linea 30 des 2d10']);
    expect(formas('raza:dragonborn-chromatic-white-ftd')).toEqual(['linea 30 des 2d10']);
    expect(formas('raza:dragonborn-gem-topaz-ftd')).toEqual(['cono 15 des 2d10']);
    expect(formas('raza:black-dragonborn')).toEqual(['linea 30 des 2d6']);
    expect(formas('raza:silver-dragonborn')).toEqual(['cono 15 con 2d6']);
    for (const r of RAZAS.filter((x) => /Breath Weapon\./.test(x.descripcion) && !/draconblood|ravenite/.test(x.id))) expect(formas(r.id).every((f) => /^(cono 15|linea 30)/.test(f)), r.id).toBe(true);
  });

  it('kobold: el grito marca a todos los enemigos que elija, no a uno', () => {
    const e = usar(de('raza:kobold-craftiness-mpmm'), 'Draconic Cry', { criaturas: ['i1', 'i2'] });
    expect(e.instancias!.map((i) => i.efectos?.map((x) => x.nombre))).toEqual([['Grito dracónico'], ['Grito dracónico']]);
  });

  it('eladrin: Verano quema a todos los que elija y Otoño hechiza como mucho a dos', () => {
    const e = de('raza:eladrin-mpmm');
    expect(usar(e, 'Fey Step', { opcion: 'verano', criaturas: ['i1', 'i2'] }).instancias!.map((i) => i.pvActual)).toEqual([57, 57]);
    expect(prepararRasgo(e, { personajeId: yo(e).id, habilidadId: suyo(e, 'Fey Step').id, opcion: 'otono', criaturas: ['i1', 'i2', yo(e).id] })).toMatchObject({ ok: false });
  });

  it('centauro y minotauro: su carga da un ataque con la acción adicional', () => {
    for (const [id, n] of [['raza:centaur-mpmm', 'Charge'], ['raza:minotaur-mpmm', 'Goring Rush']]) {
      const e = usar(de(id), n);
      expect(economiaDe(e, yo(e).id)).toMatchObject({ adicional: true, sueltos: 1 });
    }
  });

  it('tabaxi: dobla su velocidad un turno y no vuelve hasta pasar otro sin moverse', () => {
    let e = usar(de('raza:tabaxi-mpmm'), 'Feline Agility');
    expect(hoja(e, yo(e)).velocidad.caminar.total).toBe(60);
    e = aplicarAccion(e, accion({ tipo: 'moverse', actorId: yo(e).id, pies: 60 }, DM, 6));
    e = pasaTurno(pasaTurno(e, 7), 8);
    expect(hoja(e, yo(e)).velocidad.caminar.total).toBe(30);
    expect(recetaDe(e, yo(e), suyo(e, 'Feline Agility'))!.bloqueo).toBeTruthy();
    e = pasaTurno(pasaTurno(e, 9), 10);
    expect(recetaDe(e, yo(e), suyo(e, 'Feline Agility'))!.bloqueo).toBeUndefined();
  });

  it('cambiantes: Longtooth tiene sus colmillos solo transformado, y todos pueden volver a su aspecto', () => {
    for (const id of ['raza:shifter-longtooth-mpmm', 'raza:shifter-longtooth-2024-efa']) {
      const e = de(id), n = 'Shifting (Longtooth)', colmillos = (x: Estado) => hoja(x, yo(x)).naturales.filter((a) => a.objeto.nombre === 'Colmillos').length;
      const t = usar(e, n);
      expect([colmillos(e), colmillos(t)]).toEqual([0, 1]);
      expect(yo(usar(t, n, { opcion: 'terminar' })).efectos).toEqual([]);
    }
    const s = usar(de('raza:shifter-swiftstride-mpmm'), 'Shifting (Swiftstride)');
    expect(economiaDe(usar(s, 'Shifting (Swiftstride)', { opcion: 'zancada' }), yo(s).id).reaccion).toBeTruthy();
  });

  it('gnomo de las rocas: hasta tres aparatos a la vez', () => {
    let e = de('raza:rock-gnome');
    for (const o of ['juguete', 'juguete', 'musica']) e = usar(e, 'Tinker', { opcion: o });
    expect(yo(e).efectos!.map((x) => x.nombre)).toEqual(['Tinker: Clockwork Toy', 'Tinker: Clockwork Toy (2)', 'Tinker: Music Box']);
    expect(recetaDe(e, yo(e), suyo(e, 'Tinker'))!.bloqueo).toBe('Ya tienes tres aparatos funcionando');
    let n = de('raza:gnome-rock-gnome-lineage-2024');
    const linaje = 'Gnomish Lineage (Rock Gnome)';
    for (const o of ['fuego', 'marca', 'limpiar']) n = usar(n, linaje, { opcion: o });
    expect([yo(n).efectos!.length, recetaDe(n, yo(n), suyo(n, linaje))!.bloqueo]).toEqual([3, 'Ya tienes tres aparatos funcionando']);
  });
});

// ── El trinquete ─────────────────────────────────────────────────────

/** Datos de la raza, no rasgos. */
const DATOS = /^(?:Age|Size|Speed|Alignment|Languages?|Creature Type|Ability Score Increase|Type)$/i;
/** Lo que no cambia ningún número ni ninguna tirada: se lee en su descripción. Con el motivo; la lista no crece sin mirarlo. */
const SOLO_TEXTO: Record<string, string> = {
  'Appearance': 'aspecto', 'Becoming a Hag': 'historia', "Tip: AC Calculations Don't Stack": 'aclaración de la regla',
  'Emissary of the Sea': 'hablar con animales', 'Friend of the Sea': 'hablar con animales', 'Speak with Small Beasts': 'hablar con animales',
  'The Bigger They Are': 'a quién puede apuntar un conjuro', 'Spells of the Mark': 'conjuros que se añaden a la lista de su clase (creador)',
  'Clockwork Toy': 'lo hace Tinker', 'Fire Starter': 'lo hace Tinker', 'Music Box': 'lo hace Tinker', 'Draconic Ancestry': 'lo hacen el aliento y la resistencia',
  "Sentry's Rest": 'descansa sin dormir', 'Extra Language': 'idioma, en el creador', 'Versatile': 'dote, en el creador', 'Feat': 'dote, en el creador',
  'Savage Attacks': 'pasivasClase.ts: un dado más al hacer un crítico', 'Variant Feature (Choose 1)': 'elegirRaza.ts', 'Trance': 'nota del compendio: descanso de 4 horas',
  'Ancestral Legacy': 'dos habilidades, en el creador (datos de la raza)',
  'Severed from Dreams': '2024: elegirRaza.ts; 2014: inmune a los sueños',
};

/** Dónde está hecho ese rasgo, mirando los datos de su raza; null si en ninguna parte. */
function donde(r: (typeof RAZAS)[number], nombre: string, texto: string): string | null {
  const mods = r.modificadores ?? [];
  const hay = (o: string, t?: RegExp) => mods.some((m) => m.objetivo === o && (!t || t.test(m.texto ?? '')));
  const h: HabilidadPj = { id: 'r', nombre: r.nombre, tipo: 'raza', descripcion: r.descripcion, modificadores: r.modificadores };
  if (rasgosDeRaza(r.descripcion).some((u) => u.nombre === nombre)) return 'botón';
  if (modsPasivasRaza({ clases: [{ clase: 'x', nivel: 5 }] }, h).some((m) => m.origen === nombre)) return 'pasiva';
  if (opcionesVariante(r.descripcion).some((v) => v.nombre === nombre)) return 'se elige';
  if (/^luck/i.test(nombre)) return suerteDe(r) ? 'suerte' : null;
  if (/\bcast\b|\bcantrips?\b/i.test(texto)) return r.conjuros ? 'conjuros' : null;
  if (/unarmed strikes?|natural weapon/i.test(texto) && ataquePropio(r)) return 'arma';
  if (/advantage on|avoid or end/i.test(texto)) return hay('ventaja') ? 'ventaja' : null;
  if (/resistance (?:to|against)|following damage types/i.test(texto)) return hay('resistencia') || r.eligeResistencia ? 'resistencia' : null;
  if (/proficien\w+/i.test(texto) && !/check/i.test(texto) && !/Armor Class/.test(texto)) return hay('compHab') || r.eligeHabilidades || hay('nota', /ompetencia/) || eleccionDeRaza({ clases: [], raza: r.nombre }, h) ? 'competencia' : null;
  if (/dim light|darkvision/i.test(texto)) return hay('sentido:oscuridad') ? 'visión' : null;
  if (/hit point maximum/i.test(texto)) return hay('pvNivel') ? 'PV' : null;
  if (/Armor Class|\bAC\b/.test(texto) && modsCaDeTexto(texto).length) return 'CA';
  if (/walking speed increases to 35/i.test(texto)) return r.velocidad === 35 ? 'velocidad' : null;
  if (/flying speed|swimming speed/i.test(texto)) return hay('vel:volar') || hay('vel:nadar') ? 'velocidad' : null;
  if (/larger than|Hide action|to hide|roll a 1|Heroic Inspiration|History|sleep/i.test(texto) && hay('nota')) return 'nota';
  if (/count as one size larger/i.test(texto)) return 'carga';
  return SOLO_TEXTO[nombre] ? 'texto' : null;
}
/** ¿Repite los 1 del d20? */
const suerteDe = (r: (typeof RAZAS)[number]): boolean => { const e = de(r.id); return !!hoja(e, yo(e)).salvaciones.sab.ajusteD20; };
/** ¿Pega con sus garras, cuernos o colmillos en vez de con el puño? */
function ataquePropio(r: (typeof RAZAS)[number]): boolean {
  const e = de(r.id), h = hoja(e, yo(e));
  return h.desarmado.dado !== '1' || h.naturales.length > 0;
}

describe('khoravar: Lethargy Resilience', () => {
  it('vuelve tras 1d4 descansos largos, y los cortos no cuentan', () => {
    const e0 = de('raza:khoravar-2024-efa'), h = suyo(e0, 'Lethargy Resilience');
    const gastado: Estado = { ...cambiarHerramientas(e0, { hambre: false }), encuentro: undefined, personajes: e0.personajes.map((p, i) => (i ? p : { ...p, habilidades: p.habilidades!.map((x) => (x.id === h.id ? { ...x, usos: 0 } : x)) })) };
    const dormir = (e: Estado, tipo: 'corto' | 'largo', dado: number) => aplicarDescanso(e, prepararDescanso(e, [yo(e).id], tipo, {}, () => (dado - 1) / 4 + 0.01));
    const usos = (e: Estado) => suyo(e, 'Lethargy Resilience').usos;
    expect(usos(dormir(gastado, 'largo', 1))).toBe(1);
    let e = dormir(gastado, 'largo', 3);
    expect([usos(e), suyo(e, 'Lethargy Resilience').descansosFaltan]).toEqual([0, 2]);
    e = dormir(e, 'corto', 1);
    expect(suyo(e, 'Lethargy Resilience').descansosFaltan).toBe(2);
    e = dormir(dormir(e, 'largo', 1), 'largo', 1);
    expect([usos(e), suyo(e, 'Lethargy Resilience').descansosFaltan]).toEqual([1, undefined]);
  });
});

describe('ningún rasgo de ninguna raza sin clasificar', () => {
  it('las 187 razas: cada rasgo tiene botón, cambia la ficha, da conjuros o es solo texto, con su motivo', () => {
    const sueltos = new Map<string, string>();
    const cuenta: Record<string, number> = {};
    for (const r of RAZAS) for (const b of bloquesDeRaza(r.descripcion)) {
      if (DATOS.test(b.nombre)) continue;
      const d = donde(r, b.nombre, b.texto) ?? (SOLO_TEXTO[b.nombre] ? 'texto' : null);
      if (d) cuenta[d] = (cuenta[d] ?? 0) + 1;
      else sueltos.set(`${r.version} ${b.nombre}`, r.id);
    }
    expect(RAZAS).toHaveLength(187);
    expect([...sueltos].sort()).toEqual([]);
    // Los que de verdad son solo texto siguen siendo pocos
    expect(cuenta['botón']).toBeGreaterThanOrEqual(150);
    expect(cuenta.texto).toBeLessThanOrEqual(38);
  });

  it('todo lo que se usa hace algo más que gastar su acción: ninguna raza deja un botón vacío', () => {
    const vacios = new Set<string>();
    for (const r of RAZAS) {
      const e = de(r.id);
      for (const h of yo(e).habilidades!.filter((x) => x.tipo === 'raza' && x.id.includes('~'))) if (!recetaDe(e, yo(e), h)) vacios.add(`${r.version} ${h.nombre}`);
    }
    expect([...vacios].sort()).toMatchInlineSnapshot(`
      [
        "2024 Lethargy Resilience",
      ]
    `);
  });
});

describe('lo que dice la tarjeta', () => {
  it('cada opción, con lo que gasta: el ácido es una acción; salir del caparazón, la adicional', () => {
    const coste = (e: Estado, n: string, extra: object = {}) => { const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: suyo(e, n).id, ...extra }, {}, () => 1); return r.ok ? r.plan.tarjeta.coste : r.motivo; };
    const t = de('raza:tortle-mpmm');
    expect([coste(t, 'Shell Defense'), coste(usar(t, 'Shell Defense'), 'Shell Defense')]).toEqual(['Acción', 'Acción adicional']);
    const s = de('raza:simic-hybrid-ggr'), a = elegir(s, suyo(s, 'Animal Enhancement'), 'Manta Glide', 'Acid Spit');
    expect(coste(a, 'Animal Enhancement', { criaturas: ['i1'] })).toBe('Acción');
    expect(economiaDe(usar(a, 'Animal Enhancement', { criaturas: ['i1'] }), yo(a).id)).toMatchObject({ accion: true });
  });
});
