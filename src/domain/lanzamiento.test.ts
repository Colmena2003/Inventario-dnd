// Lanzar conjuros: se comprueban los casos de la mesa con los datos reales del compendio.

import { traeCriaturas } from './invocaciones';
import { describe, expect, it, vi } from 'vitest';

// Estas pruebas son del modo «la app tira todas las salvaciones al momento» (automatismo «Cada uno tira su salvación»
// apagado). El modo por defecto, con cada salvación pendiente de su botón, está en salvacionesPendientes.test.ts.
vi.mock('./salvacionesPendientes', async (original) => ({ ...(await original<typeof import('./salvacionesPendientes')>()), salvacionesPedidas: () => false }));
import { tiradaAtaque } from './ataques';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { total } from './dados';
import { cambiarEdicion } from './ediciones';
import { opcionesDe } from './conjuros';
import { conModo, modosDe } from './modosConjuro';
import { guardarHabilidad, validarHabilidad } from './habilidades';
import { hoja } from './hoja';
import {
  aplicarDanoConjuro, aplicarLanzamiento, ataquesDe, danoRecibido, hechizoResuelto, objetivosPermitidos, prepararDanoConjuro, prepararLanzamiento, vistaLanzamiento, type EleccionLanzamiento, type PlanLanzamiento,
} from './lanzamiento';
import { pasarTiempo, quitarEfecto } from './uso';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import { reglaDeConjuro } from './efectosConjuro';

const fichas = hechizos as unknown as EntradaConjuro[];
const ficha = (nombre: string) => fichas.find((x) => x.nombre === nombre && x.version === '2014')!;
const rasgo = (nombre: string) => rasgoDeEntrada(ficha(nombre), `h-${nombre}`);

const fijo = (n: number) => () => n;
const pj = (e: Estado, id: string) => e.personajes.find((p) => p.id === id)!;

/** Un mago de nivel 9 con todos sus espacios, y el resto de la party a mitad de vida. */
function mesa(): { e: Estado; mago: Personaje; otros: Personaje[] } {
  const e0 = estadoInicial();
  const [a, ...resto] = e0.personajes;
  const mago: Personaje = { ...a, clases: [{ clase: 'Mago', nivel: 9 }], int: 18, caracteristicaConjuros: 'int', caExtra: 0, espaciosMax: undefined, espaciosUsados: [], pvMax: 40, pvActual: 40, pvTemporales: undefined, efectos: [], habilidades: [], condiciones: [], agotamiento: 0 };
  const otros = resto.map((p) => ({ ...p, pvMax: 40, pvActual: 20, pvTemporales: undefined, efectos: [], condiciones: [], resistencias: [] }));
  return { e: { ...e0, personajes: [mago, ...otros], objetos: [] }, mago, otros };
}

function lanzar(e: Estado, lanzadorId: string, h: HabilidadPj, el: Partial<EleccionLanzamiento>, dado = 3) {
  const conRasgo: Estado = { ...e, personajes: e.personajes.map((p) => (p.id === lanzadorId ? { ...p, habilidades: [...(p.habilidades ?? []).filter((x) => x.id !== h.id), h] } : p)) };
  const r = prepararLanzamiento(conRasgo, { lanzadorId, hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], ...el }, fijo(dado));
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, estado: aplicarLanzamiento(conRasgo, r.plan) };
}

/** Pulsa el botón de daño de la tarjeta: tira y aplica a los aliados atrapados. */
function tirarDano(e: Estado, plan: PlanLanzamiento, dado = 3) {
  const d = (plan.tarjetaTras ?? plan.tarjeta)!.danoPendiente!;
  const p = prepararDanoConjuro(e, { quien: plan.lanzadorId, nombre: 'Mago', estilo: {} as never }, d, fijo(dado));
  const respuestas = p.tiradas.map(({ tirada }, i) => ({ id: `r${i}`, fecha: 1, autor: 'Mago', quien: plan.lanzadorId, tipo: 'tirada' as const, tirada, respondeA: 'tarjeta' }));
  return { plan: p, estado: aplicarDanoConjuro(e, 'tarjeta', respuestas, p) };
}

describe('objetivos por nivel', () => {
  it('Bless gana uno por nivel; Aid siempre son 3; Magic Missile y Scorching Ray suben', () => {
    expect(objetivosPermitidos(rasgo('Bless'), 1)).toBe(3);
    expect(objetivosPermitidos(rasgo('Bless'), 2)).toBe(4);
    expect(objetivosPermitidos(rasgo('Aid'), 2)).toBe(3);
    expect(objetivosPermitidos(rasgo('Aid'), 5)).toBe(3);
    expect(objetivosPermitidos(rasgo('Magic Missile'), 3)).toBe(5);
    expect(ataquesDe(rasgo('Scorching Ray').conjuro, 4, 9)).toBe(5);
    expect(ataquesDe(rasgo('Eldritch Blast').conjuro, 0, 11)).toBe(3);
  });
  it('no deja pasarse de objetivos ni lanzar Warding Bond sobre uno mismo', () => {
    const { e, mago, otros } = mesa();
    const h = rasgo('Cure Wounds');
    const c = { ...e, personajes: e.personajes.map((p) => (p.id === mago.id ? { ...p, habilidades: [h] } : p)) };
    expect(prepararLanzamiento(c, { lanzadorId: mago.id, hechizo: h, nivel: 1, objetivos: [otros[0].id, mago.id] }).ok).toBe(false);
    expect(prepararLanzamiento(c, { lanzadorId: mago.id, hechizo: h, nivel: 1, objetivos: [] }).ok).toBe(false);
    expect(prepararLanzamiento(c, { lanzadorId: mago.id, hechizo: rasgo('Warding Bond'), nivel: 2, objetivos: [mago.id] }).ok).toBe(false);
  });
});

describe('curación', () => {
  it('Healing Word tira y cura al objetivo, con el modificador y el espacio', () => {
    const { e, mago, otros } = mesa();
    const { plan, estado } = lanzar(e, mago.id, rasgo('Healing Word'), { nivel: 2, objetivos: [otros[0].id] });
    // 2d4 a 3 cada uno + INT 18 (+4)
    expect(total(plan.dados[0])).toBe(10);
    expect(pj(estado, otros[0].id).pvActual).toBe(30);
    expect(pj(estado, mago.id).espaciosUsados?.[1]).toBe(1);
    expect(plan.tarjeta?.objetivos[0].cambios).toContain('PV 20 → 30');
  });
  it('no cura por encima del máximo; una tirada vale para todos', () => {
    const { e, mago, otros } = mesa();
    const { plan, estado } = lanzar(e, mago.id, rasgo('Mass Cure Wounds'), { nivel: 5, objetivos: [otros[0].id, mago.id] }, 8);
    expect(plan.dados).toHaveLength(1);
    expect(pj(estado, otros[0].id).pvActual).toBe(40);
    expect(pj(estado, mago.id).pvActual).toBe(40);
  });
  it('Revivify solo levanta a quien está caído; Heal cura 70 sin dados y quita ceguera', () => {
    const { e, mago, otros } = mesa();
    const caido = { ...e, personajes: e.personajes.map((p) => (p.id === otros[0].id ? { ...p, pvActual: 0, condiciones: ['cegado'] } : p)) };
    expect(pj(lanzar(caido, mago.id, rasgo('Revivify'), { nivel: 3, objetivos: [otros[0].id] }).estado, otros[0].id).pvActual).toBe(1);
    expect(pj(lanzar(e, mago.id, rasgo('Revivify'), { nivel: 3, objetivos: [otros[0].id] }).estado, otros[0].id).pvActual).toBe(20);
    const mayor = { ...caido, personajes: caido.personajes.map((p) => (p.id === mago.id ? { ...p, clases: [{ clase: 'Mago', nivel: 11 }] } : p)) };
    const heal = lanzar(mayor, mago.id, rasgo('Heal'), { nivel: 6, objetivos: [otros[0].id] }, 1);
    expect(heal.plan.dados).toHaveLength(0);
    expect(pj(heal.estado, otros[0].id).pvActual).toBe(40);
    expect(pj(heal.estado, otros[0].id).condiciones).toEqual([]);
  });
});

describe('efectos sobre aliados', () => {
  it('Barkskin deja la CA en 16 como mínimo, en el aliado elegido', () => {
    const { e, mago, otros } = mesa();
    const { estado } = lanzar(e, mago.id, rasgo('Barkskin'), { nivel: 2, objetivos: [otros[0].id] });
    const q = pj(estado, otros[0].id);
    expect(hoja(estado, q).ca.total).toBeGreaterThanOrEqual(16);
    expect(q.efectos?.[0].duracion).toEqual({ tipo: 'tiempo', segundos: 3600 });
    expect(q.efectos?.[0].lanzadorId).toBe(mago.id);
  });
  it('Aid a nivel 3 sube 10 el máximo y los actuales, y al acabar no se queda con los de más', () => {
    const { e, mago, otros } = mesa();
    const { estado } = lanzar(e, mago.id, rasgo('Aid'), { nivel: 3, objetivos: [mago.id, otros[0].id] });
    const m = pj(estado, mago.id);
    expect(hoja(estado, m).pvMax.total).toBe(50);
    expect(m.pvActual).toBe(50);
    expect(pj(estado, otros[0].id).pvActual).toBe(30);
    const fin = pasarTiempo(estado, estado.personajes.map((p) => p.id), 9 * 3600).estado;
    expect(hoja(fin, pj(fin, mago.id)).pvMax.total).toBe(40);
    expect(pj(fin, mago.id).pvActual).toBe(40);
    expect(pj(fin, otros[0].id).pvActual).toBe(30);
  });
  it('relanzar Aid no suma dos veces los PV actuales', () => {
    const { e, mago } = mesa();
    const uno = lanzar(e, mago.id, rasgo('Aid'), { nivel: 2, objetivos: [mago.id] }).estado;
    expect(pj(lanzar(uno, mago.id, rasgo('Aid'), { nivel: 2, objetivos: [mago.id] }).estado, mago.id).pvActual).toBe(45);
  });
  it('Bless añade 1d4 de verdad a ataques y salvaciones; Shield suma 5 solo a quien lo lanza', () => {
    const { e, mago, otros } = mesa();
    const { estado } = lanzar(e, mago.id, rasgo('Bless'), { objetivos: [mago.id, otros[0].id] });
    const h = hoja(estado, pj(estado, mago.id));
    expect(h.salvaciones.sab.dados?.[0].dado).toBe('1d4');
    expect(h.conjuros?.ataque.dados?.[0].dado).toBe('1d4');
    expect(tiradaAtaque(h.desarmado).seleccion).toEqual({ d20: 1, d4: 1 });
    const sh = lanzar(e, mago.id, rasgo('Shield'), {});
    expect(hoja(sh.estado, pj(sh.estado, mago.id)).ca.total).toBe(hoja(e, mago).ca.total + 5);
  });
  it('Mage Armour cambia la CA base; False Life da PV temporales que no se suman', () => {
    const { e, mago } = mesa();
    const ma = lanzar(e, mago.id, rasgo('Mage Armor'), { objetivos: [mago.id] });
    expect(hoja(ma.estado, pj(ma.estado, mago.id)).ca.total).toBe(13 + hoja(e, mago).mod.des);
    const fl = lanzar(e, mago.id, rasgo('False Life'), { nivel: 2 }, 2);
    expect(pj(fl.estado, mago.id).pvTemporales).toBe(2 + 4 + 5);
    const conTemp = { ...e, personajes: e.personajes.map((p) => (p.id === mago.id ? { ...p, pvTemporales: 30 } : p)) };
    expect(pj(lanzar(conTemp, mago.id, rasgo('False Life'), {}, 2).estado, mago.id).pvTemporales).toBe(30);
  });
  it('lo elegido llega al efecto: Protection from Energy contra fuego', () => {
    const { e, mago, otros } = mesa();
    const { estado } = lanzar(e, mago.id, rasgo('Protection from Energy'), { nivel: 3, objetivos: [otros[0].id], elegido: 'fuego' });
    expect(hoja(estado, pj(estado, otros[0].id)).resistencias.map((x) => x.texto)).toContain('fuego');
  });
});

describe('concentración', () => {
  it('una nueva acaba con la anterior en todos sus objetivos', () => {
    const { e, mago, otros } = mesa();
    const uno = lanzar(e, mago.id, rasgo('Bless'), { objetivos: [otros[0].id, otros[1].id] }).estado;
    // Quien lanza Bless sobre otros también lleva la cuenta de que se concentra
    expect(pj(uno, mago.id).efectos?.[0].concentracion).toBe(true);
    const dos = lanzar(uno, mago.id, rasgo('Barkskin'), { nivel: 2, objetivos: [otros[1].id] }).estado;
    expect(pj(dos, otros[0].id).efectos).toEqual([]);
    expect(pj(dos, otros[1].id).efectos?.map((x) => x.nombre)).toEqual(['Barkskin']);
  });
  it('quitársela a quien la lanza la acaba en todos; quitársela a un objetivo solo a él', () => {
    const { e, mago, otros } = mesa();
    const uno = lanzar(e, mago.id, rasgo('Bless'), { objetivos: [mago.id, otros[0].id, otros[1].id] }).estado;
    const delObjetivo = quitarEfecto(uno, otros[0].id, pj(uno, otros[0].id).efectos![0].id);
    expect(pj(delObjetivo, otros[1].id).efectos).toHaveLength(1);
    const delMago = quitarEfecto(uno, mago.id, pj(uno, mago.id).efectos![0].id);
    expect(delMago.personajes.flatMap((p) => p.efectos ?? [])).toEqual([]);
  });
  it('un conjuro sobre enemigos también concentra, y el aviso lo dice antes de lanzar', () => {
    const { e, mago } = mesa();
    const { estado, plan } = lanzar(e, mago.id, rasgo('Hold Person'), { nivel: 2 });
    expect(plan.tarjeta?.enemigos).toBe(1);
    expect(plan.tarjeta?.salvacion?.car).toBe('sab');
    expect(pj(estado, mago.id).efectos?.[0].concentracion).toBe(true);
    expect(vistaLanzamiento(estado, pj(estado, mago.id), rasgo('Barkskin'), 2).termina).toBe('Hold Person');
  });
});

describe('daño', () => {
  it('Fireball a nivel 5: 10d6; a los enemigos los aplica la mesa, a los aliados marcados sí', () => {
    const { e, mago, otros } = mesa();
    const q = otros[0];
    const solo = lanzar(e, mago.id, rasgo('Fireball'), { nivel: 5 });
    // Al lanzarlo solo sale la CD: el daño espera a su botón
    expect(solo.plan.dados).toHaveLength(0);
    expect(solo.plan.tarjeta?.danoPendiente?.partes[0].formula).toBe('10d6');
    expect(solo.plan.tarjeta?.salvacion?.exito).toBe('mitad de daño');
    expect(tirarDano(solo.estado, solo.plan).plan.tiradas[0].tirada.dados).toHaveLength(10);
    expect(pj(solo.estado, q.id).pvActual).toBe(20);
    // Con dados a 3: 24 de daño a nivel 3; la salvación (ya tirada al lanzar) se queda lejos de la CD 16
    const conAliado = lanzar(e, mago.id, rasgo('Fireball'), { nivel: 3, objetivos: [q.id] });
    expect(conAliado.plan.dados).toHaveLength(1);
    expect(pj(conAliado.estado, q.id).pvActual).toBe(20);
    const tirado = tirarDano(conAliado.estado, conAliado.plan);
    expect(total(tirado.plan.tiradas[0].tirada)).toBe(24);
    expect(pj(tirado.estado, q.id).pvActual).toBe(0);
    expect(tirado.plan.nota).toMatch(/24 de daño/);
  });
  it('el daño de la tarjeta no se aplica dos veces aunque lo pulsen dos personas', () => {
    const { e, mago, otros } = mesa();
    const q = otros[0];
    const { plan, estado } = lanzar(e, mago.id, rasgo('Fireball'), { nivel: 3, objetivos: [q.id] }, 1);
    const una = tirarDano(estado, plan, 1);
    const antes = pj(una.estado, q.id).pvActual;
    expect(antes).toBeLessThan(20);
    expect(pj(tirarDano(una.estado, plan, 1).estado, q.id).pvActual).toBe(antes);
  });
  it('la salvación superada hace la mitad; las resistencias se aplican por tipo', () => {
    const { e, mago, otros } = mesa();
    const q = otros[0];
    const fuerte = { ...e, personajes: e.personajes.map((p) => (p.id === q.id ? { ...p, des: 30, resistencias: ['fuego'] } : p)) };
    // 48 de daño; 6 + 10 o más supera la CD 16: mitad 24, resistencia 12
    const r = lanzar(fuerte, mago.id, rasgo('Fireball'), { nivel: 3, objetivos: [q.id] }, 6);
    expect(pj(tirarDano(r.estado, r.plan, 6).estado, q.id).pvActual).toBe(8);
    expect(danoRecibido({ resistencias: [], inmunidades: [{ texto: 'fuego', origen: '' }], vulnerabilidades: [] }, 'fuego', 10)).toBe(0);
    expect(danoRecibido({ resistencias: [], inmunidades: [], vulnerabilidades: [{ texto: 'fuego', origen: '' }] }, 'fuego', 10)).toBe(20);
    expect(danoRecibido({ resistencias: [{ texto: 'todo el daño', origen: '' }], inmunidades: [], vulnerabilidades: [] }, 'trueno', 11)).toBe(5);
  });
  it('Scorching Ray a nivel 3 son 4 ataques con su botón de daño; el daño no se tira antes de impactar', () => {
    const { e, mago } = mesa();
    const { plan } = lanzar(e, mago.id, rasgo('Scorching Ray'), { nivel: 3 });
    expect(plan.dados).toHaveLength(0);
    expect(plan.ataques).toHaveLength(4);
    expect(plan.ataques[0].siguiente?.formula).toBe('2d6');
  });
  it('Magic Missile a nivel 2 son 4 dardos: 4d4+4', () => {
    const { e, mago } = mesa();
    const { plan, estado } = lanzar(e, mago.id, rasgo('Magic Missile'), { nivel: 2 });
    expect(plan.dados).toHaveLength(0);
    const { tirada } = tirarDano(estado, plan).plan.tiradas[0];
    expect(tirada.dados).toHaveLength(4);
    expect(tirada.modificador).toBe(4);
    expect(plan.tarjeta?.enemigos).toBe(4);
  });
  it('Fire Bolt escala por nivel de personaje y un truco no gasta nada', () => {
    const { e, mago } = mesa();
    const { plan, estado } = lanzar(e, mago.id, rasgo('Fire Bolt'), { nivel: 0 });
    expect(plan.tarjeta).toBeNull();
    expect(plan.ataques[0].siguiente?.formula).toBe('2d10');
    expect(pj(estado, mago.id).espaciosUsados).toEqual([]);
  });
  it('Spiritual Weapon suma el modificador al daño y sube cada 2 niveles', () => {
    const { e, mago } = mesa();
    const { plan } = lanzar(e, mago.id, rasgo('Spiritual Weapon'), { nivel: 4 });
    expect(plan.ataques[0].siguiente?.formula).toBe('2d8+4');
  });
});

describe('ataque y salvación en el mismo hechizo', () => {
  const cuchillo: HabilidadPj = {
    id: 'cuchillo', nombre: 'Cuchillo de hielo', tipo: 'conjuro', mecanica: 'salvacion', iconoUrl: 'https://x/hielo.webp', descripcion: 'Un fragmento de hielo que estalla.',
    conjuro: { nivel: 1, tipo: 'dano', objetivos: { tipo: 'enemigo', base: 1 }, porNivel: '1d6', alcance: '18 m', componentes: { s: true, m: true, material: 'gota de agua' } },
    salvacion: { car: 'des', cdConjuros: true, exito: 'no le afecta', alFallar: 'queda derribado', soloSiImpacta: true },
    tiradas: [
      { tipo: 'ataque', formula: '1d20', bonoConjuros: true }, { tipo: 'dano', formula: '1d10', etiqueta: 'perforante', fase: 'ataque', sinEscala: true }, { tipo: 'dano', formula: '1d4', etiqueta: 'frío', fase: 'ataque', sinEscala: true },
      { tipo: 'dano', formula: '2d6', etiqueta: 'frío', fase: 'salvacion' },
    ],
  };
  it('primero el ataque con su daño y luego otra tarjeta con la CD y el suyo', () => {
    const { e, mago } = mesa();
    expect(validarHabilidad(cuchillo)).toBeNull();
    const { plan } = lanzar(e, mago.id, cuchillo, { nivel: 2 });
    expect(plan.ataques).toHaveLength(1);
    // El daño del ataque, con sus dos tipos: solo el de la salvación se queda para la otra tarjeta
    expect(plan.ataques[0].siguiente).toMatchObject({ formula: '1d10', mas: [{ formula: '1d4' }] });
    expect(plan.tarjeta?.salvacion).toBeUndefined();
    expect(plan.tarjeta?.danoPendiente).toBeUndefined();
    expect(plan.tarjeta?.iconoUrl).toBe('https://x/hielo.webp');
    expect(plan.tarjeta?.detalles).toEqual(['60 pies', 'S, M (gota de agua)']);
    expect(plan.tarjetaTras).toMatchObject({ paso: 'salvacion', salvacion: { car: 'des', alFallar: 'queda derribado', soloSiImpacta: true } });
    expect(plan.tarjetaTras?.salvacion?.cd).toBeGreaterThan(8);
    expect(plan.tarjetaTras?.danoPendiente?.partes.map((x) => x.formula)).toEqual(['3d6']);
  });
  it('sin ataque, la CD y el botón de daño van en la misma tarjeta, y sin icono no se inventa uno', () => {
    const { e, mago } = mesa();
    const h: HabilidadPj = { ...cuchillo, iconoUrl: undefined, tiradas: cuchillo.tiradas!.filter((t) => t.tipo !== 'ataque' && t.fase === 'salvacion') };
    const { plan } = lanzar(e, mago.id, h, { nivel: 1 });
    expect(plan.tarjetaTras).toBeUndefined();
    expect(plan.dados).toHaveLength(0);
    expect(plan.tarjeta?.salvacion?.alFallar).toBe('queda derribado');
    expect(plan.tarjeta?.danoPendiente?.partes[0].formula).toBe('2d6');
    expect(plan.tarjeta?.descripcion).toBe('Un fragmento de hielo que estalla.');
    expect(plan.tarjeta?.iconoUrl).toBeUndefined();
  });
  it('guardarlo conserva el ataque, la salvación y de qué paso sale cada daño', () => {
    const { e, mago } = mesa();
    const guardado = guardarHabilidad(e, mago.id, cuchillo);
    const h = pj(guardado, mago.id).habilidades!.find((x) => x.id === 'cuchillo')!;
    expect(h.tiradas?.map((t) => t.fase)).toEqual([undefined, 'ataque', 'ataque', 'salvacion']);
    expect(h.salvacion).toMatchObject({ alFallar: 'queda derribado', soloSiImpacta: true });
  });
  it('un truco de ataque sin nada más no lleva tarjeta, pero su ataque sí lleva el icono', () => {
    const { e, mago } = mesa();
    const r = lanzar(e, mago.id, rasgo('Fire Bolt'), { nivel: 0 });
    expect(r.plan.tarjeta).toBeNull();
    expect(r.plan.iconoUrl).toBeTruthy();
  });
});

describe('ritual e innato', () => {
  const ritual: HabilidadPj = { id: 'r', nombre: 'Detectar', tipo: 'conjuro', mecanica: 'texto', conjuro: { nivel: 1, tipo: 'utilidad', objetivos: { tipo: 'yo', base: 1 }, ritual: true } };
  it('como ritual no gasta espacio, aunque no quede ninguno', () => {
    const { e, mago } = mesa();
    const sin = { ...e, personajes: e.personajes.map((p) => (p.id === mago.id ? { ...p, espaciosUsados: [4, 3, 3, 3, 1] } : p)) };
    const { estado } = lanzar(sin, mago.id, ritual, { nivel: 1, ritual: true });
    expect(pj(estado, mago.id).espaciosUsados).toEqual([4, 3, 3, 3, 1]);
    expect(opcionesDe(pj(estado, mago.id), ritual)).toEqual([{ nivel: 1, pacto: false, libres: Infinity, ritual: true }]);
  });
  it('innato gasta sus usos y no sus espacios; sin usos, no se puede', () => {
    const { e, mago } = mesa();
    const innato: HabilidadPj = { ...ritual, id: 'i', conjuro: { ...ritual.conjuro!, ritual: undefined, innato: true }, usosMax: 1, usos: 1, recarga: 'Descanso largo' };
    const { estado } = lanzar(e, mago.id, innato, { nivel: 1 });
    expect(pj(estado, mago.id).espaciosUsados).toEqual([]);
    const gastado = pj(estado, mago.id).habilidades!.find((x) => x.id === 'i')!;
    expect(gastado.usos).toBe(0);
    expect(opcionesDe(pj(estado, mago.id), gastado)).toEqual([]);
    expect(prepararLanzamiento(estado, { lanzadorId: mago.id, hechizo: gastado, nivel: 1, objetivos: [] }).ok).toBe(false);
    const aVoluntad: HabilidadPj = { ...innato, usosMax: undefined, usos: undefined };
    expect(opcionesDe(pj(estado, mago.id), aVoluntad)[0].libres).toBe(Infinity);
  });
});

describe('repetible (sincronización)', () => {
  it('aplicar el mismo plan dos veces desde el mismo estado da lo mismo', () => {
    const { e, mago, otros } = mesa();
    const h = rasgo('Aid');
    const c = { ...e, personajes: e.personajes.map((p) => (p.id === mago.id ? { ...p, habilidades: [h] } : p)) };
    const r = prepararLanzamiento(c, { lanzadorId: mago.id, hechizo: h, nivel: 2, objetivos: [otros[0].id] });
    if (!r.ok) throw new Error(r.motivo);
    expect(aplicarLanzamiento(c, r.plan)).toEqual(aplicarLanzamiento(c, r.plan));
  });
  it('sin espacio al aplicar, falla y el cambio se descarta', () => {
    const { e, mago } = mesa();
    const h = rasgo('Shield');
    const c = { ...e, personajes: e.personajes.map((p) => (p.id === mago.id ? { ...p, habilidades: [h] } : p)) };
    const r = prepararLanzamiento(c, { lanzadorId: mago.id, hechizo: h, nivel: 1, objetivos: [] });
    if (!r.ok) throw new Error(r.motivo);
    const sinEspacios = { ...c, personajes: c.personajes.map((p) => (p.id === mago.id ? { ...p, espaciosUsados: [4] } : p)) };
    expect(() => aplicarLanzamiento(sinEspacios, r.plan)).toThrow();
  });
  it('un rasgo de antes de la automatización toma los datos del compendio', () => {
    const f = ficha('Healing Word');
    const viejo: HabilidadPj = { id: 'v', nombre: 'Healing Word', tipo: 'conjuro', compendioId: f.id, mecanica: 'tirada', tiradas: [{ tipo: 'curacion', formula: '1d4' }], conjuro: { nivel: 1 } };
    expect(hechizoResuelto(viejo, f).conjuro?.tipo).toBe('curacion');
    const nuevo = rasgo('Healing Word');
    expect(hechizoResuelto(nuevo, f)).toBe(nuevo);
  });
});

describe('todo el compendio se puede lanzar', () => {
  it('cada conjuro está clasificado y dice lo que queda para la mesa si no lo hace todo', () => {
    // Un conjuro con formas (Agrandar o Reducir…) se mira en cada una
    type Mirar = Pick<HabilidadPj, 'nombre' | 'tiradas' | 'salvacion'> & { conjuro: NonNullable<HabilidadPj['conjuro']> };
    const aMirar = fichas.flatMap((f): Mirar[] => (f.conjuro.modos?.length ? f.conjuro.modos.map((m) => conModo(rasgoDeEntrada(f, 'h'), m.nombre) as Mirar) : [f]));
    for (const x of aMirar) {
      expect(x.conjuro.tipo, x.nombre).toBeTruthy();
      expect(x.conjuro.objetivos, x.nombre).toBeTruthy();
      const hace = x.tiradas?.length || x.salvacion || x.conjuro.efecto?.modificadores.length || x.conjuro.efecto?.pvTemporales || x.conjuro.curaFija || x.conjuro.quita || x.conjuro.estabiliza;
      const deja = 'nombre' in x && 'version' in x ? reglaDeConjuro((x as EntradaConjuro).nombre, (x as EntradaConjuro).version as '2014') : null;
      if (!hace && !deja) expect(x.conjuro.pendiente, `${x.nombre}: ni hace nada ni dice qué`).toBeTruthy();
    }
  });
  it('cada conjuro se lanza a su nivel y al máximo, y da una tarjeta o un ataque', () => {
    const { e, mago, otros } = mesa();
    for (const x of fichas) {
      const h = rasgoDeEntrada(x, 'h');
      expect(validarHabilidad(h), x.nombre).toBeNull();
      const c = x.conjuro;
      const conEspacios = { ...e, personajes: e.personajes.map((p) => (p.id === mago.id ? { ...p, habilidades: [h], clases: [{ clase: 'Mago', nivel: 20 }], espaciosUsados: [] } : p)) };
      // Con formas, cada una (modosConjuro.ts)
      for (const modo of modosDe(h).length ? modosDe(h).map((m) => m.nombre) : [undefined]) for (const nivel of c.nivel ? [c.nivel, 9] : [0]) {
        const cm = conModo(h, modo).conjuro!;
        const tipo = cm.objetivos!.tipo;
        const objetivos = tipo === 'aliado' ? [cm.objetivos!.excluyeLanzador ? otros[0].id : mago.id] : tipo === 'punto' ? [otros[0].id] : [];
        // Los que transforman, en un lobo (polimorfar.ts)
        const lobo = cm.transforma && { id: cm.transforma.id, clave: 'wolf|mm', edicion: cm.transforma.edicion, ficha: { nombre: 'Wolf', tipo: 'Bestia', tamano: 'Mediano', desafio: '1/4', ca: 13, pv: 11, actitud: 'agresiva' as const, habilidades: [] } };
        const r = prepararLanzamiento(conEspacios, { lanzadorId: mago.id, hechizo: h, nivel, objetivos, elegido: cm.elige?.opciones[0], ...((traeCriaturas(x.nombre, '2014') || traeCriaturas(x.nombre, '2024')) ? { invoca: { clave: 'wolf|mm', cuantas: 1, ficha: { nombre: 'Wolf', actitud: 'no agresiva' as const, habilidades: [], botin: [] } } } : {}), ...(modo ? { modo } : {}), ...(lobo ? { formas: { [mago.id]: lobo } } : {}) }, fijo(1));
        if (!r.ok) throw new Error(`${x.nombre}${modo ? ` (${modo})` : ''} a nivel ${nivel}: ${r.motivo}`);
        expect(r.plan.tarjeta || r.plan.ataques.length, x.nombre).toBeTruthy();
        // Todos los dados caben en la mesa; solo pasan de 20 estos dos a nivel 9, y la tarjeta dice que se tiren a mano
        if (!(nivel === 9 && ['Color Spray', 'Sleep'].includes(x.nombre) && x.version === '2014')) expect(r.plan.tarjeta?.pendiente ?? '', x.nombre).not.toMatch(/no cabe en la mesa/);
        const fin = aplicarLanzamiento(conEspacios, r.plan);
        const hj = hoja(fin, pj(fin, mago.id));
        expect(Number.isFinite(hj.ca.total) && Number.isFinite(hj.pvMax.total), x.nombre).toBe(true);
        // Lo elegido siempre se sustituye (menos en los botones que lo preguntan cada vez que se usan)
        const efectos = (pj(fin, mago.id).efectos ?? []).map((y) => ({ ...y, acciones: y.acciones?.filter((z) => !z.conjuro?.elige) }));
        expect(JSON.stringify(efectos), x.nombre).not.toMatch(/\{elegido\}/);
      }
    }
  });
});

describe('estabilizar (Spare the Dying)', () => {
  it('deja estable a quien está cayendo y no hace nada a quien sigue en pie', () => {
    const { e, mago, otros } = mesa();
    const [caido, enPie] = otros;
    const e1: Estado = { ...e, personajes: e.personajes.map((p) => (p.id === caido.id ? { ...p, pvActual: 0, muerte: { exitos: 1, fallos: 2 } } : p)) };
    const { plan, estado } = lanzar(e1, mago.id, rasgo('Spare the Dying'), { objetivos: [caido.id] });
    expect(plan.estabilizar).toEqual([caido.id]);
    expect(pj(estado, caido.id).muerte).toEqual({ exitos: 3, fallos: 2 });
    const otra = lanzar(e1, mago.id, rasgo('Spare the Dying'), { objetivos: [enPie.id] });
    expect(otra.plan.estabilizar).toBeUndefined();
    expect(pj(otra.estado, enPie.id).pvActual).toBe(20);
  });
});

describe('daño a aliados atrapados: mínimo 0 y CD de concentración por edición', () => {
  const dano = (e: Estado, objetivo: string, formula: string, dado: number) =>
    prepararDanoConjuro(e, { quien: 'x', nombre: 'Mago', estilo: {} as never }, { partes: [{ formula, motivo: 'Daño' }], atrapados: [{ personajeId: objetivo, supera: false }] } as never, fijo(dado));

  it('una tirada negativa no cura ni resta a otras partes: el daño mínimo es 0', () => {
    const { e, otros } = mesa();
    const p = dano(e, otros[0].id, '1d4-3', 1);
    expect(p.danos).toEqual([]);
    expect(p.nota).toContain('sin daño');
  });

  it('2024: la CD de concentración de la nota tiene tope 30', () => {
    const { e, otros } = mesa();
    const concentrado = { ...e, personajes: e.personajes.map((q) => (q.id === otros[0].id ? { ...q, efectos: [{ id: 'c', nombre: 'Bendecir', concentracion: true, modificadores: [], duracion: { tipo: 'indefinida' as const } }] } : q)) };
    expect(dano(concentrado, otros[0].id, '10d10', 7).nota).toContain('CD 35');
    expect(dano(cambiarEdicion(concentrado, '2024'), otros[0].id, '10d10', 7).nota).toContain('CD 30');
  });
});
