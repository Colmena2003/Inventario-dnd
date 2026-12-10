// P3 tercera tanda y P4: la metamagia al lanzar, la respuesta de un rasgo casero (la misma tabla que los oficiales),
// Presagio y Aguante incansable. De punta a punta por las acciones cuando se puede.

import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { actorDe } from './actor';
import { atajosPara, gastarAtajo, leerCantidad } from './atajosTirada';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { recibirDano } from './automatizacion';
import { espaciosMax } from './conjuros';
import { total, type Tirada } from './dados';
import { agotadoRecurso } from './economia';
import { aplicarDescanso, prepararDescanso } from './descanso';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { prepararDanoConjuro, prepararLanzamiento } from './lanzamiento';
import { describirRespuesta } from './mecanicasRasgo';
import { metamagiasPara, potenciar } from './metamagia';
import { migrar } from './objetos';
import { crearEntrada } from './registro';
import type { Criatura, Estado, HabilidadCriatura, HabilidadPj, Personaje, RespuestaRasgo } from './tipos';
import { atajosContraGolpe, ESPERA_MS, quienesPueden } from './ventanaRespuesta';

const garra: HabilidadCriatura = {
  id: 'garra', tipo: 'accion', nombre: 'Garra', gasto: 'accion',
  ataque: { tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: true }, alcancePies: 5, objetivos: 1, danos: [{ cantidad: 2, caras: 6, car: 'fue', tipo: 'cortante' }] },
};
const bestia: Criatura = {
  id: 'c-b', nombre: 'Bestia', actitud: 'agresiva', ca: 15, pv: 60, desafio: '5', velocidad: '30 pies',
  caracteristicas: { fue: 18, des: 12, con: 16, int: 10, sab: 10, car: 8 },
  habilidades: [garra], botin: [], creada: 1, actualizada: 1,
};
const bola: HabilidadPj = {
  id: 'h-bola', nombre: 'Bola de prueba', tipo: 'conjuro', coste: '1 acción', mecanica: 'salvacion',
  conjuro: { nivel: 1, objetivos: { tipo: 'enemigo', base: 1 } },
  salvacion: { car: 'des', cd: 15, exito: 'mitad de daño' }, tiradas: [{ tipo: 'dano', formula: '4d6', etiqueta: 'fuego' }],
};
const puntos: HabilidadPj = { id: 'h-pts', nombre: 'Sorcery Points', tipo: 'clase', usosMax: 5 };
const meta = (nombre: string): HabilidadPj => ({ id: `h-${nombre}`, nombre, tipo: 'clase' });

const base0: Estado = migrar(estadoInicial());
const maga = base0.personajes.find((p) => espaciosMax(p).some((n) => n > 0))!;
const otro = base0.personajes.find((p) => p.id !== maga.id)!;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug = (id: string): Quien => ({ rol: { tipo: 'jugador', personajeId: id }, actor: id });
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));
const pj = (e: Estado, id: string) => e.personajes.find((p) => p.id === id)!;
const dados = (d20: number) => (caras: number) => (caras === 20 ? d20 : 3);

function mesa(cambios: Record<string, Partial<Personaje>> = {}): Estado {
  let e: Estado = { ...base0, bestiario: [bestia] };
  e = { ...e, personajes: e.personajes.map((p) => ({ ...p, pvMax: 60, pvActual: 60, efectos: [], condiciones: [], resistencias: [], ...cambios[p.id] })) };
  const r = prepararInstancias(e, bestia.id, 1, { idBase: 'b', ahora: 1 });
  if (!r.ok) throw new Error(r.motivo);
  return anadirInstancias(e, r.instancias);
}
const hechicera = (extra: HabilidadPj[], pts: HabilidadPj = puntos): Partial<Personaje> => ({
  clases: [...maga.clases, { clase: 'Sorcerer', nivel: 5 }], habilidades: [...(maga.habilidades ?? []), bola, pts, ...extra],
});
const idBestia = (e: Estado) => e.instancias![0].id;

describe('metamagia al lanzar', () => {
  it('solo ofrece las que valen para ese conjuro', () => {
    const e = mesa({ [maga.id]: hechicera([meta('Heightened Spell'), meta('Extended Spell'), meta('Transmuted Spell'), meta('Quickened Spell')]) });
    const ids = metamagiasPara(e, pj(e, maga.id), bola, 1).map((m) => m.id);
    expect(ids).toEqual(['intensificado', 'transmutado', 'acelerado']);
  });

  it('Intensificado: el primer objetivo tira con desventaja y se gastan los puntos al lanzar', () => {
    const e = mesa({ [maga.id]: hechicera([meta('Heightened Spell')]) });
    const r = prepararLanzamiento(e, { lanzadorId: maga.id, hechizo: bola, nivel: 1, objetivos: [], criaturas: [idBestia(e)], metamagia: ['intensificado'] }, dados(15));
    if (!r.ok) throw new Error(r.motivo);
    // Al momento, o pendiente si cada uno tira su salvación: con desventaja igual
    const salv = r.plan.dados.find((t) => /Salvación/.test(t.motivo ?? ''));
    const pend = r.plan.tarjeta!.objetivos.find((o) => o.personajeId === idBestia(e))?.pendiente;
    if (salv) expect(salv.modo).toBe('desventaja');
    else expect(pend?.tipo === 'salvacion' && pend.desventaja).toBe('Hechizo intensificado');
    expect(r.plan.tarjeta!.pasivas?.[0]).toMatch(/^Metamagia: Intensificado \(3 puntos/);
    const fin = hacer(e, { tipo: 'lanzar-hechizo', plan: r.plan }, jug(maga.id));
    expect(pj(fin, maga.id).habilidades!.find((h) => h.id === puntos.id)!.usos).toBe(2);
  });

  it('sin puntos suficientes, no se lanza', () => {
    const e = mesa({ [maga.id]: hechicera([meta('Heightened Spell')], { ...puntos, usos: 2 }) });
    const r = prepararLanzamiento(e, { lanzadorId: maga.id, hechizo: bola, nivel: 1, objetivos: [], criaturas: [idBestia(e)], metamagia: ['intensificado'] }, dados(15));
    expect(r.ok).toBe(false);
  });

  it('Transmutado cambia el tipo del daño; Cuidadoso hace que la party la supere sola', () => {
    const e = mesa({ [maga.id]: hechicera([meta('Transmuted Spell'), meta('Careful Spell')]) });
    const t = prepararLanzamiento(e, { lanzadorId: maga.id, hechizo: bola, nivel: 1, objetivos: [], criaturas: [idBestia(e)], metamagia: ['transmutado'], transmutarA: 'frío' }, dados(5));
    if (!t.ok) throw new Error(t.motivo);
    expect(t.plan.tarjeta!.danoPendiente!.partes[0].etiqueta).toBe('frío');
    const area: HabilidadPj = { ...bola, conjuro: { nivel: 1, objetivos: { tipo: 'enemigo', base: 3 } } };
    const c = prepararLanzamiento(e, { lanzadorId: maga.id, hechizo: area, nivel: 1, objetivos: [], criaturas: [idBestia(e), otro.id], metamagia: ['cuidadoso'] }, dados(2));
    if (!c.ok) throw new Error(c.motivo);
    const suyo = c.plan.tarjeta!.objetivos.find((o) => o.personajeId === otro.id)!;
    expect(suyo.salvacion?.supera).toBe(true);
    expect(suyo.cambios).toContain('Hechizo cuidadoso: la supera sola');
  });

  it('Potenciado repite los dados bajos al tirar el daño', () => {
    const t = { dados: [{ tipo: 'd6', valor: 1 }, { tipo: 'd6', valor: 5 }, { tipo: 'd6', valor: 2 }] };
    const r = potenciar([t], 2, () => 6);
    expect(r.tiradas[0].dados.map((d) => d.valor)).toEqual([6, 5, 6]);
    expect(r.nota).toBe('Potenciado: 1, 2 → 6, 6');
    const e = mesa();
    const plan = prepararDanoConjuro(e, { quien: maga.id, nombre: 'Maga', estilo: {} as never }, { partes: [{ formula: '2d6', etiqueta: 'fuego', motivo: 'x' }], potenciado: 1, atrapados: [] }, () => 1);
    expect(plan.nota).toMatch(/^Potenciado: 1 → 1/);
  });

  it('Hechizo buscador: solo en tu ataque de conjuro', () => {
    const e = mesa({ [maga.id]: hechicera([meta('Seeking Spell'), { ...bola, id: 'h-rayo', nombre: 'Rayo' }]) });
    const t: Tirada = { id: 'a', fecha: 1, quien: maga.id, nombre: 'Maga', estilo: {} as Tirada['estilo'], dados: [{ tipo: 'd20', valor: 3 }], modificador: 5, motivo: 'Rayo · ataque' };
    expect(atajosPara(e, maga.id, { t, de: maga.id }).map((a) => a.id)).toContain('buscador');
    expect(atajosPara(e, maga.id, { t: { ...t, motivo: 'Espada · ataque' }, de: maga.id }).map((a) => a.id)).not.toContain('buscador');
  });
});

describe('P4: la respuesta de un rasgo casero', () => {
  const escudo: RespuestaRasgo = { tipo: 'respuesta', tirada: 'ataque', de: 'enemigo', contra: 'aliado', soloSiCambia: true, pieza: 'restar', cantidad: '1d6', reaccion: true };
  const casero: HabilidadPj = { id: 'h-casero', nombre: 'Escudo de espinas', tipo: 'homebrew', coste: 'Reacción', usosMax: 2, mecanicas: [escudo] };

  it('se lee en una frase y entiende sus cantidades', () => {
    expect(describirRespuesta(escudo)).toBe('Tras ver un ataque de un enemigo contra ti o un aliado, si acierta: resta 1d6 (reacción)');
    const e = mesa();
    const p = pj(e, maga.id);
    const prof = leerCantidad(e, p, '1d4+prof')!;
    expect(prof.dados).toBe('1d4');
    expect(prof.fijo).toBeGreaterThan(1);
    expect(leerCantidad(e, p, 'patata')).toBeNull();
  });

  it('abre la ventana del golpe a un aliado, gasta su uso y su reacción', () => {
    const e0 = mesa({ [maga.id]: { habilidades: [...(maga.habilidades ?? []), casero] } });
    const ca = actorDe(e0, otro.id)!.ca!;
    const prueba = prepararAtaqueCriatura(e0, { instanciaId: idBestia(e0), habilidadId: 'garra', objetivos: [otro.id] }, dados(10));
    if (!prueba.ok) throw new Error(prueba.motivo);
    const bono = total(prueba.plan.tarjeta.tiradas.find((t) => t.tipo === 'ataque')!.tirada) - 10;
    const r = prepararAtaqueCriatura(e0, { instanciaId: idBestia(e0), habilidadId: 'garra', objetivos: [otro.id] }, dados(Math.min(19, Math.max(2, ca + 1 - bono))));
    if (!r.ok) throw new Error(r.motivo);
    const quienes = quienesPueden(e0, r.plan.detalle);
    expect(quienes).toEqual([{ actorId: maga.id, reacciones: [] }]);
    const entrada = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta });
    const e = hacer(e0, { tipo: 'ataque-criatura', plan: r.plan, entrada, espera: { hasta: 1000 + ESPERA_MS, quienes } });
    const [a] = atajosContraGolpe(e, maga.id, r.plan.detalle[0]);
    expect(a.id).toBe('casero-h-casero');
    const gastado = gastarAtajo(e, a.uso);
    expect(pj(gastado, maga.id).habilidades!.find((h) => h.id === casero.id)!.usos).toBe(1);
    expect(agotadoRecurso(gastado, maga.id, 'reaccion')).toBe(true);
  });

  it('a lo tuyo: solo en tu salvación fallada si se marca', () => {
    const estrella: HabilidadPj = { id: 'h-s', nombre: 'Buena estrella', tipo: 'homebrew', mecanicas: [{ tipo: 'respuesta', tirada: 'salvacion', de: 'mia', soloSiCambia: true, pieza: 'repetir-mejor' }] };
    const e = mesa({ [otro.id]: { habilidades: [estrella] } });
    const t: Tirada = { id: 's', fecha: 1, quien: otro.id, nombre: 'X', estilo: {} as Tirada['estilo'], dados: [{ tipo: 'd20', valor: 4 }], modificador: 2, motivo: 'Salvación de DES' };
    expect(atajosPara(e, otro.id, { t, de: otro.id, salvacion: { cd: 15 } }).map((a) => a.etiqueta)).toEqual(['Buena estrella ↻']);
    expect(atajosPara(e, otro.id, { t, de: otro.id, salvacion: { cd: 5 } })).toEqual([]);
  });
});

describe('Presagio y Aguante incansable', () => {
  it('Presagio: guarda dos d20 al descansar y cada uno se usa una vez', () => {
    const presagio: HabilidadPj = { id: 'h-pre', nombre: 'Portent', tipo: 'clase' };
    const e = mesa({ [maga.id]: { pvActual: 30, habilidades: [...(maga.habilidades ?? []), presagio] } });
    const plan = prepararDescanso(e, [maga.id], 'largo', {}, undefined, () => 17);
    const d = aplicarDescanso(e, plan);
    expect(pj(d, maga.id).habilidades!.find((h) => h.id === presagio.id)!.dadosGuardados).toEqual([17, 17]);
    const t: Tirada = { id: 'c', fecha: 1, quien: 'dm', nombre: 'DM', estilo: {} as Tirada['estilo'], dados: [{ tipo: 'd20', valor: 4 }], modificador: 2 };
    const [a] = atajosPara(d, maga.id, { t, de: 'dm' }).filter((x) => x.id === 'presagio');
    expect(a.etiqueta).toBe('Presagio 17');
    const usado = gastarAtajo(d, a.uso);
    expect(pj(usado, maga.id).habilidades!.find((h) => h.id === presagio.id)!.dadosGuardados).toEqual([17]);
  });

  it('Aguante incansable: se queda a 1 PV una vez', () => {
    const aguante: HabilidadPj = { id: 'h-ai', nombre: 'Relentless Endurance', tipo: 'raza' };
    const e = mesa({ [otro.id]: { pvActual: 10, habilidades: [aguante] } });
    const una = recibirDano(e, otro.id, 15);
    expect(pj(una, otro.id).pvActual).toBe(1);
    expect(pj(una, otro.id).habilidades![0].usos).toBe(0);
    expect(pj(recibirDano(una, otro.id, 5), otro.id).pvActual).toBe(0);
    // Si el golpe mata en el acto (lo que sobra llega a los PV máximos), no sirve
    expect(pj(recibirDano(e, otro.id, 900), otro.id).pvActual).toBe(0);
  });
});
