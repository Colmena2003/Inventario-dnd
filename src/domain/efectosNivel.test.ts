// Lo que hacen al usarlos los rasgos de nivel 7 a 20, con el texto y los números de cada edición (efectosNivel.ts).

import { describe, expect, it } from 'vitest';
import { accion, aplicarAccion } from './acciones';
import { actorDe, ajustarDano } from './actor';
import { contraObjetivo } from './apuntar';
import { atajosPara } from './atajosTirada';
import { crearTirada } from './dados';
import { REGLAS_NIVEL } from './efectosNivel';
import { reglaEfecto } from './efectosRasgo';
import { clases, heroe } from './heroePrueba';
import { hoja } from './hoja';
import { danoDeMarcas } from './marcas';
import { aplicarMejora, mejorasAtaque } from './mejorasAtaque';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import type { Estado, Instancia, Personaje } from './tipos';

const yo = (e: Estado) => e.personajes[0];
const rasgo = (e: Estado, nombre: string) => yo(e).habilidades!.find((h) => h.nombre === nombre)!;
const receta = (e: Estado, nombre: string) => recetaDe(e, yo(e), rasgo(e, nombre))!;
const preparar = (e: Estado, nombre: string, extra = {}, dado = 3) => prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, nombre).id, ...extra }, {}, () => dado);
const usar = (e: Estado, nombre: string, extra = {}, dado = 3) => {
  const r = preparar(e, nombre, extra, dado);
  if (!r.ok) throw new Error(`${nombre}: ${r.motivo}`);
  return aplicarRasgo(e, r.plan);
};
const con = (e: Estado, cambios: Partial<Personaje>): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, ...cambios })) });
const h = (e: Estado) => hoja(e, yo(e));
const con20 = (clase: string, sub?: string, nivel = 20) => { const e = heroe(`clase:${clase}`, nivel, sub && `subclase:${sub}`); return ajustarUsosPorNivel(e, yo(e).id); };
/** Dos criaturas en juego; la app tira sus salvaciones (sin esperar a que cada uno pulse la suya). */
const conBichos = (e0: Estado, desafio = '1/4', cadaUno = false): Estado => {
  const e: Estado = cadaUno ? e0 : { ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, automatismos: { cadaUnoSuSalvacion: false } } } };
  const bicho = (id: string, criaturaId: string) => ({ id, criaturaId, nombre: id, pvActual: 90, pvMax: 90, condiciones: [], ca: 12 }) as unknown as Instancia;
  const ficha = (id: string, tipo: string) => ({ id, nombre: id, tipo, desafio, fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, ca: 12, pv: 90, habilidades: [] });
  return { ...e, bestiario: [ficha('c1', 'Muerto viviente'), ficha('c2', 'Humanoide')] as unknown as Estado['bestiario'], instancias: [bicho('i1', 'c1'), bicho('i2', 'c2')] };
};
const danoA = (e: Estado, tipo: string) => ajustarDano(actorDe(e, yo(e).id)!, 20, tipo).dano;

describe('todas las reglas', () => {
  it('cada una encuentra su rasgo en el compendio y da una receta que se puede preparar', () => {
    const vistas = new Set<unknown>();
    for (const c of clases) {
      for (const s of [undefined, ...(c.subclases ?? [])]) {
        const e0 = heroe(c.id, 20, s?.id), e = conBichos(ajustarUsosPorNivel(e0, yo(e0).id));
        for (const x of yo(e).habilidades ?? []) {
          const regla = reglaEfecto(x.nombre, c.version!);
          if (!regla || !REGLAS_NIVEL.includes(regla)) continue;
          vistas.add(regla);
          const r = recetaDe(e, yo(e), x);
          expect(r, `${c.version} ${x.nombre}`).toBeTruthy();
          for (const op of r!.opciones ?? []) {
            const otro = e.personajes[1].id;
            const p = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: x.id, opcion: op.id, objetivoId: op.objetivos === 'otro' ? otro : undefined, criaturas: ['i2'] }, {}, () => 1);
            if (!p.ok) expect(op.bloqueo ?? r!.bloqueo ?? (/no está muerto|no ha gastado/i.test(p.motivo) ? p.motivo : undefined), `${c.version} ${x.nombre} · ${op.texto}: ${p.motivo}`).toBeTruthy();
          }
        }
      }
    }
    expect(REGLAS_NIVEL.filter((r) => !vistas.has(r)).map((r) => String(r.nombre))).toEqual([]);
  });
});

describe('formas y estados', () => {
  it('Conquistador invencible (2014): resiste todo el daño y critica con 19', () => {
    const r = usar(con20('paladin', 'paladin-conquest-xge'), 'Invincible Conqueror');
    expect(danoA(r, 'fuerza')).toBe(10);
    expect(h(r).ataques[0].critico ?? 20).toBe(19);
  });
  it('Cuerpo vacío (2014) y Defensa superior (2024): todo menos la fuerza; el de 2014, además invisible', () => {
    const a = usar(con20('monk'), 'Empty Body'), b = usar(con20('monk-2024'), 'Superior Defense');
    for (const r of [a, b]) { expect(danoA(r, 'fuego')).toBe(10); expect(danoA(r, 'fuerza')).toBe(20); }
    expect(yo(a).condiciones).toContain('Invisible');
    expect(yo(b).condiciones).not.toContain('Invisible');
  });
  it('Forma umbría, en las dos: la fuerza y el radiante entran enteros', () => {
    for (const [c, s] of [['sorcerer', 'sorcerer-shadow-xge'], ['sorcerer-2024', 'sorcerer-shadow-2024-rhw']]) {
      const r = usar(con20(c, s), 'Umbral Form');
      expect([danoA(r, 'frío'), danoA(r, 'fuerza'), danoA(r, 'radiante')]).toEqual([10, 20, 20]);
    }
  });
  it('Alas de dragón: su velocidad en 2014, 60 pies en 2024', () => {
    const a = usar(con20('sorcerer', 'sorcerer-draconic'), 'Dragon Wings'), b = usar(con20('sorcerer-2024', 'sorcerer-draconic-2024'), 'Dragon Wings');
    expect(h(a).velocidad.volar?.total).toBe(h(a).velocidad.caminar.total);
    expect(h(b).velocidad.volar?.fuentes[0].valor).toBe(60);
  });
  it('Trance del orden: el d20 no baja de 10 y nadie le ataca con ventaja', () => {
    for (const [c, s] of [['sorcerer', 'sorcerer-clockwork-soul-tce'], ['sorcerer-2024', 'sorcerer-clockwork-2024']]) {
      const e = con20(c, s), r = usar(e, 'Trance of Order');
      const ciego = (x: Estado) => con(x, { condiciones: ['Paralizado'] });
      const contra = (x: Estado) => contraObjetivo(ciego(x), yo(x).id, { cac: true });
      expect(contra(e).vent.length).toBeGreaterThan(0);
      expect(contra(r).vent).toEqual([]);
      expect(contra(r).sinVentaja).toBeTruthy();
    }
  });
  it('Campeón ancestral: 10 PV al empezar cada turno', () => {
    for (const [c, s] of [['paladin', 'paladin-ancients'], ['paladin-2024', 'paladin-ancients-2024']]) {
      expect(yo(usar(con20(c, s), 'Elder Champion')).efectos![0].porTurno).toEqual({ momento: 'inicio', formula: '10', cura: true });
    }
  });
  it('Baluarte de fuerza: +2 a la CA de los elegidos, tantos como su Inteligencia', () => {
    const e = con20('fighter', 'fighter-psi-warrior-tce'), otro = e.personajes[1];
    const r = usar(e, 'Bulwark of Force', { objetivoId: yo(e).id, tambien: [otro.id] });
    expect(h(r).ca.total - h(e).ca.total).toBe(2);
    expect(hoja(r, r.personajes[1]).ca.total - hoja(e, otro).ca.total).toBe(2);
  });
});

describe('contra enemigos', () => {
  it('Palma temblorosa: 2014 deja a 0 PV a quien falla; 2024, 10d12 de fuerza', () => {
    const a = usar(conBichos(con20('monk', 'monk-open-hand'), '20'), 'Quivering Palm', { opcion: 'acabar', criaturas: ['i2'] }, 1);
    expect(actorDe(a, 'i2')!.pvActual).toBe(0);
    const b = usar(conBichos(con20('monk-2024', 'monk-open-hand-2024'), '20'), 'Quivering Palm', { opcion: 'acabar', criaturas: ['i2'] }, 1);
    expect(actorDe(b, 'i2')!.pvActual).toBe(80);
  });
  it('Expulsar muertos vivientes de 2014 destruye a los de poco desafío; al de VD alto solo lo expulsa', () => {
    const opcion = (e: Estado) => receta(e, 'Channel Divinity').opciones!.find((o) => o.id === 'expulsar')!;
    const e = con20('cleric', undefined, 8);
    expect(opcion(e).destruye).toBe(1);
    const flojo = usar(conBichos(e, '1'), 'Channel Divinity', { opcion: 'expulsar', criaturas: ['i1'] }, 1);
    const duro = usar(conBichos(e, '5'), 'Channel Divinity', { opcion: 'expulsar', criaturas: ['i1'] }, 1);
    expect(actorDe(flojo, 'i1')!.pvActual).toBe(0);
    expect(actorDe(duro, 'i1')!.pvActual).toBe(90);
    expect(opcion(con20('cleric-2024', undefined, 8)).destruye).toBeUndefined();
  });
  it('Asesino de enemigos (2024): el dado de su Marca del cazador es 1d10', () => {
    const marcado = (e: Estado): Estado => ({ ...e, instancias: e.instancias!.map((i) => ({ ...i, efectos: [{ id: 'm', nombre: "Hunter's Mark", modificadores: [], duracion: { tipo: 'indefinida' as const }, lanzadorId: yo(e).id }] })) });
    const dado = (nivel: number) => { const e = marcado(conBichos(con20('ranger-2024', undefined, nivel))); return danoDeMarcas(e, yo(e).id, 'i2', true)[0].dado; };
    expect([dado(19), dado(20)]).toEqual(['1d6', '1d10']);
  });
});

describe('curarse y recuperar', () => {
  it('Recuperación sobrenatural: la mitad de sus PV, solo por debajo de la mitad', () => {
    const e = con20('sorcerer', 'sorcerer-divine-soul-xge'), max = h(e).pvMax.total;
    expect(yo(usar(con(e, { pvActual: 10 }), 'Unearthly Recovery')).pvActual).toBe(10 + Math.floor(max / 2));
    expect(preparar(con(e, { pvActual: max }), 'Unearthly Recovery').ok).toBe(false);
  });
  it('Mano de la misericordia suprema: solo a un muerto, y vuelve sin sus condiciones', () => {
    for (const [c, s] of [['monk', 'monk-mercy-tce'], ['monk-2024', 'monk-mercy-2024']]) {
      const e = con20(c, s), id = e.personajes[1].id;
      expect(preparar(e, 'Hand of Ultimate Mercy', { objetivoId: id }).ok).toBe(false);
      const muerto: Estado = { ...e, personajes: e.personajes.map((p) => (p.id === id ? { ...p, pvActual: 0, pvMax: 60, muerte: { exitos: 0, fallos: 3 }, condiciones: ['Envenenado'] } : p)) };
      const pl = preparar(muerto, 'Hand of Ultimate Mercy', { objetivoId: id });
      if (!pl.ok) throw new Error(pl.motivo);
      const q = aplicarAccion(muerto, accion({ tipo: 'usar-rasgo', plan: pl.plan, entrada: { id: 'x', fecha: 1, autor: 'Bruno', tipo: 'accion', texto: '' } }, { rol: { tipo: 'jugador', personajeId: yo(e).id }, actor: 'X' })).personajes[1];
      expect(q.pvActual).toBe(12 + h(e).mod.sab);
      expect(q.muerte?.fallos ?? 0).toBe(0);
      expect(q.condiciones).not.toContain('Envenenado');
    }
  });
  it('Maestro sobrenatural: todos los espacios de pacto, con su botón (2014) o con Astucia mágica (2024)', () => {
    expect(yo(usar(con(con20('warlock'), { pactoUsados: 4 }), 'Eldritch Master')).pactoUsados ?? 0).toBe(0);
    expect(yo(usar(con(con20('warlock-2024'), { pactoUsados: 4 }), 'Magical Cunning')).pactoUsados ?? 0).toBe(0);
    expect(yo(usar(con(con20('warlock-2024', undefined, 19), { pactoUsados: 4 }), 'Magical Cunning')).pactoUsados).toBe(2);
  });
  it('Furia implacable: solo a 0 PV, 1 PV en 2014 y el doble del nivel en 2024', () => {
    for (const [c, pv] of [['barbarian', 1], ['barbarian-2024', 40]] as const) {
      const e = con20(c);
      expect(preparar(e, 'Relentless Rage', { opcion: 'levantarse' }).ok).toBe(false);
      expect(yo(usar(con(e, { pvActual: 0 }), 'Relentless Rage', { opcion: 'levantarse' })).pvActual).toBe(pv);
    }
  });
});

describe('cambiar una tirada', () => {
  const tirada = (e: Estado, valor: number, motivo: string) => ({ ...crearTirada({ quien: yo(e).id, nombre: 'X', estilo: 'hueso' as never, seleccion: { d20: 1 } as never, modificador: 0, motivo }, () => valor) });
  it('Destello de genio: su Inteligencia a una salvación fallada, suya o de otro, con la reacción', () => {
    for (const c of ['artificer', 'artificer-2024']) {
      const e = con20(c), s = e.personajes[1];
      for (const de of [yo(e).id, s.id]) {
        const l = atajosPara(e, yo(e).id, { t: tirada(e, 5, 'Salvación de DES'), de, salvacion: { cd: 15, car: 'des' } });
        expect(l.find((a) => a.nombre === 'Flash of Genius')?.etiqueta, `${c} ${de}`).toContain(`+${h(e).mod.int}`);
      }
    }
  });
  it('Golpe de suerte: en 2014 el fallo se vuelve acierto; en 2024 el d20 pasa a ser un 20', () => {
    for (const [c, nat, mas] of [['rogue', 5, 30], ['rogue-2024', 20, 0]] as const) {
      const e0 = con20(c), t = tirada(e0, 5, 'Ataque: daga');
      const e: Estado = { ...e0, registro: [{ id: 'r1', tipo: 'tirada', quien: yo(e0).id, fecha: '2026-01-01T00:00:00Z', tirada: t } as never] };
      const m = mejorasAtaque(e, yo(e).id).find((x) => x.id === 'suerte')!;
      const r = aplicarMejora(e, 'r1', yo(e).id, 'suerte', crearTirada({ quien: yo(e).id, nombre: 'X', estilo: 'hueso' as never, seleccion: {}, modificador: m.max, motivo: '' }, () => 1));
      const x = (r.registro![0] as { tirada: typeof t }).tirada;
      expect([x.dados[0].valor, x.modificador]).toEqual([nat, mas]);
      expect(mejorasAtaque(r, yo(r).id).some((y) => y.id === 'suerte')).toBe(false);
    }
  });
});

describe('los que sacan del mapa', () => {
  it.each([['warlock', 'warlock-the-fiend'], ['warlock-2024', 'warlock-fiend-patron-2024']])('Hurl Through Hell (%s): su ficha no está hasta que vuelve', (clase, sub) => {
    const s = clases.find((c) => c.id === `clase:${clase}`)!.subclases!.find((x) => /fiend/i.test(x.nombre))!;
    expect(s, sub).toBeTruthy();
    const e = conBichos(con20(clase, s.id.replace('subclase:', '')));
    const r = usar(e, 'Hurl Through Hell', { criaturas: ['i2'] }, 1);
    expect(actorDe(r, 'i2')!.efectos.some((x) => x.fuera)).toBe(true);
  });
});
