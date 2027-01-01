// Los costes de cada icono de la barra y cuándo se oscurece (como en BG3).
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { costesArma, costesComun, costesHabilidad, costesObjeto, sinPagar } from './costesBarra';
import { migrar } from './objetos';
import type { Estado, PuestoIniciativa } from './tipos';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));
const puesto = (id: string, n: number): PuestoIniciativa => ({ id, tipo: 'personaje', iniciativa: n, desempate: 0 });
const combate = () => hacer(hacer(e0, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 20), puesto(pj2.id, 10)] }), { tipo: 'empezar-combate' });
const gastar = (e: Estado, recurso: 'accion' | 'adicional' | 'reaccion') => hacer(e, { tipo: 'gastar', actorId: pj1.id, recurso, gastado: true });

describe('costes de la barra', () => {
  it('cada icono dice lo que cuesta', () => {
    expect(costesHabilidad(e0, pj1.id, { coste: 'Acción adicional' }).map((c) => c.tipo)).toEqual(['adicional']);
    expect(costesHabilidad(e0, pj1.id, { coste: '1 reacción' }).map((c) => c.tipo)).toEqual(['reaccion']);
    expect(costesHabilidad(e0, pj1.id, { coste: 'Pasivo' })).toEqual([]);
    expect(costesObjeto(e0, pj1.id, { descripcion: 'As a Bonus Action, you can drink it.' }).map((c) => c.tipo)).toEqual(['adicional']);
  });

  it('fuera de combate nunca se oscurece por la economía', () => {
    expect(sinPagar(costesComun(gastar(e0, 'accion'), pj1.id))).toBe(false);
  });

  it('en combate se oscurece lo que cuesta un recurso gastado, y solo eso', () => {
    const e = gastar(combate(), 'adicional');
    expect(sinPagar(costesHabilidad(e, pj1.id, { coste: 'Acción adicional' }))).toBe(true);
    expect(sinPagar(costesHabilidad(e, pj1.id, { coste: 'Acción' }))).toBe(false);
    expect(sinPagar(costesComun(e, pj1.id))).toBe(false);
  });

  it('con dos acciones (Oleada) no se oscurece hasta gastar la segunda', () => {
    let e = combate();
    e = { ...e, personajes: e.personajes.map((p) => (p.id === pj1.id ? { ...p, economia: { extra: { accion: 1 } } } : p)) };
    e = gastar(e, 'accion');
    expect(sinPagar(costesComun(e, pj1.id))).toBe(false);
    e = gastar(e, 'accion');
    expect(sinPagar(costesComun(e, pj1.id))).toBe(true);
  });

  it('las armas no se oscurecen mientras dura la acción de Atacar (Ataque extra)', () => {
    let e = combate();
    e = hacer(e, { tipo: 'atacar-arma', personajeId: pj1.id, nombre: 'Espada' });
    expect(sinPagar(costesArma(e, pj1.id))).toBe(false);
    // Si gasta la acción en otra cosa sin atacar, el arma sí se oscurece
    const otra = gastar(combate(), 'accion');
    expect(sinPagar(costesArma(otra, pj1.id))).toBe(true);
  });
});

describe('incapacitado', () => {
  // Paralyzed 2024: «You have the Incapacitated condition»; Incapacitated 2024: «You can't take any action, Bonus Action,
  // or Reaction»; 2014: «An incapacitated creature can't take actions or reactions»
  const con = (e: Estado, condicion: string) => ({ ...e, personajes: e.personajes.map((p) => (p.id === pj1.id ? { ...p, condiciones: [condicion] } : p)) });
  it('paralizada (Hold Person) o aturdida, en combate se le oscurece todo; derribada, no', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = { ...combate(), party: { ...e0.party, reglas: { ...e0.party.reglas, edicion: ed } } } as Estado;
      expect(sinPagar(costesArma(con(e, 'paralizado'), pj1.id))).toBe(true);
      expect(sinPagar(costesHabilidad(con(e, 'aturdido'), pj1.id, { coste: 'Acción adicional' }))).toBe(true);
      expect(sinPagar(costesHabilidad(con(e, 'paralizado'), pj1.id, { coste: '1 reacción' }))).toBe(true);
      expect(sinPagar(costesArma(con(e, 'derribado'), pj1.id))).toBe(false);
      expect(sinPagar(costesHabilidad(con(e, 'inconsciente'), pj1.id, { coste: 'Acción' }))).toBe(true);
      expect(sinPagar(costesArma(con(e, 'paralizado'), pj2.id))).toBe(false);
    }
  });
  it('fuera de combate no se oscurece', () => {
    expect(sinPagar(costesArma(con(e0, 'paralizado'), pj1.id))).toBe(false);
  });
});

describe('Ataque extra y acciones comunes por edición (paso 3)', () => {
  const conRasgo = (e: Estado, nombre: string): Estado =>
    ({ ...e, personajes: e.personajes.map((p) => (p.id === pj1.id ? { ...p, habilidades: [...(p.habilidades ?? []), { id: `h-${nombre}`, nombre }] } : p)) });

  it('cuenta los ataques por acción de Atacar según sus rasgos', async () => {
    const { ataquesPorAccion } = await import('./economia');
    const sin = { ...e0, personajes: e0.personajes.map((p) => ({ ...p, habilidades: [] })) };
    expect(ataquesPorAccion(sin, pj1.id)).toBe(1);
    expect(ataquesPorAccion(conRasgo(sin, 'Extra Attack'), pj1.id)).toBe(2);
    expect(ataquesPorAccion(conRasgo(sin, 'Ataque adicional'), pj1.id)).toBe(2);
    expect(ataquesPorAccion(conRasgo(sin, 'Extra Attack (2)'), pj1.id)).toBe(3);
    expect(ataquesPorAccion(conRasgo(sin, 'Three Extra Attacks'), pj1.id)).toBe(4);
  });

  it('con Ataque extra, el tercer ataque es otra acción de Atacar', () => {
    let e = conRasgo(combate(), 'Extra Attack');
    for (let k = 0; k < 2; k++) e = hacer(e, { tipo: 'atacar-arma', personajeId: pj1.id, nombre: 'Espada' });
    expect(sinPagar(costesArma(e, pj1.id))).toBe(true);
    e = hacer(e, { tipo: 'atacar-arma', personajeId: pj1.id, nombre: 'Espada' });
    expect(e.personajes.find((p) => p.id === pj1.id)?.economia?.accion).toBe(2);
  });

  it('Empujar y Agarrar sustituyen a un ataque de la acción de Atacar', async () => {
    const { hacerAccionComun } = await import('./accionesComunes');
    const { crearEntrada } = await import('./registro');
    const ent = () => crearEntrada({ autor: 'x', quien: pj1.id, tipo: 'mensaje', texto: 'empuja' } as never);
    let e = conRasgo(combate(), 'Extra Attack');
    e = hacer(e, { tipo: 'atacar-arma', personajeId: pj1.id, nombre: 'Espada' });
    e = hacerAccionComun(e, pj1.id, 'empujar', false, ent());
    const eco = e.personajes.find((p) => p.id === pj1.id)?.economia;
    expect(eco).toMatchObject({ accion: true, ataques: 2 });
  });

  it('cada edición tiene sus acciones comunes', async () => {
    const { comunesDe } = await import('./accionesComunes');
    const ids = (ed: '2014' | '2024') => comunesDe({ ...e0, personajes: e0.personajes.map((p) => (p.id === pj1.id ? { ...p, edicion: ed } : p)) }, pj1.id).map((c) => c.nombre);
    expect(ids('2014')).toContain('Usar un objeto');
    expect(ids('2014')).not.toContain('Estudiar');
    expect(ids('2024')).toEqual(expect.arrayContaining(['Utilizar', 'Estudiar', 'Influir']));
    expect(ids('2024')).not.toContain('Usar un objeto');
  });
});

describe('medallón de clase (paso 4)', () => {
  it('la clase principal es la de más nivel', async () => {
    const { clasePrincipal } = await import('../ui/mesa/MedallonClase');
    expect(clasePrincipal({ clases: [{ clase: 'Pícara', nivel: 2 }, { clase: 'Guerrera', nivel: 5 }] } as never)?.clase).toBe('Guerrera');
    expect(clasePrincipal({ clases: [{ clase: 'Inventada', nivel: 9 }] } as never)).toBeNull();
    // Importa la interfaz (los emblemas y los iconos de clase): con el PC cargado tarda más que los 5 s de serie
  }, 20000);
});
