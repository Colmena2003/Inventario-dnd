// Lo que un jugador hace y alcanza a otro: el servidor rechaza entera la acción que toque lo ajeno sin estar en su lista.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { aplicarAccion, secuelasDe, type Accion, type CuerpoAccion } from './acciones';
import { TOCAN_OTROS } from './ajenas';
import { crearTirada } from './dados';
import { heroe } from './heroePrueba';
import type { EfectoTemporal, Estado, Instancia, Objeto, Personaje } from './tipos';

const ALIADO = 'aliado';
function mesa(clase: string, nivel: number, maestria?: string): Estado {
  const e = heroe(`clase:${clase}`, nivel, undefined, { agotamiento: 0 }), yo = e.personajes[0];
  const habilidades = [...yo.habilidades!, ...(maestria ? [{ id: 'm', compendioId: 'maestria:longsword', nombre: `Weapon Mastery: Longsword (${maestria})`, tipo: 'clase', mecanica: 'texto', descripcion: '' } as never] : [])];
  return {
    ...e, registro: [],
    personajes: [{ ...yo, habilidades }, { ...yo, id: ALIADO, nombre: 'Blanca', habilidades: [], efectos: [] } as Personaje],
    objetos: [{ id: 'arma', nombre: 'Longsword', tipo: 'arma', dado: '1d8', tipoDano: 'cortante', cantidad: 1, propietario: { tipo: 'personaje', id: yo.id }, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 } } as unknown as Objeto],
    bestiario: [{ id: 'c', nombre: 'Orco', tipo: 'Humanoide', ca: 15, pv: 90, fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, habilidades: [] }] as unknown as Estado['bestiario'],
    instancias: [{ id: 'orco', nombre: 'Orco', criaturaId: 'c', pvActual: 90, pvMax: 90, condiciones: [] } as unknown as Instancia],
    encuentro: { activo: true, ronda: 1, turno: yo.id, turnoDesde: 100, orden: [{ id: yo.id, iniciativa: 20 }, { id: 'orco', iniciativa: 10 }] } as unknown as Estado['encuentro'],
  };
}
const efecto = (nombre: string, mas: object): EfectoTemporal => ({ id: `ef-${nombre}`, nombre, modificadores: [], duracion: { tipo: 'indefinida' }, ...mas }) as unknown as EfectoTemporal;
const enOrco = (e: Estado, ...efectos: EfectoTemporal[]): Estado => ({ ...e, instancias: e.instancias!.map((i) => ({ ...i, efectos })) });
const lleva = (x?: { efectos?: EfectoTemporal[] }) => (x?.efectos ?? []).map((y) => y.nombre);

let n = 0;
/** Lo hace el jugador: su acción no toca a nadie más, lo que va detrás el servidor se lo deja, y todo queda como si lo hiciera el Máster. */
function juega(e: Estado, c: object): { e: Estado; detras: CuerpoAccion['tipo'][] } {
  const yo = e.personajes[0].id, quien = { rol: { tipo: 'jugador', personajeId: yo }, actor: 'x' } as Accion['quien'];
  const a = { id: `a${++n}`, fecha: 200, quien, ...c } as Accion;
  const detras = secuelasDe(e, a), sola = aplicarAccion(e, a);
  expect(sola.instancias).toEqual(e.instancias);
  expect(sola.personajes.slice(1)).toEqual(e.personajes.slice(1));
  expect(detras.filter((x) => x.tipo !== 'mover-fichas' && !(TOCAN_OTROS as readonly string[]).includes(x.tipo))).toEqual([]);
  const r = detras.reduce((z, x, i) => aplicarAccion(z, { id: `${a.id}-${i}`, fecha: 200, quien, ...x } as Accion), sola);
  const master = aplicarAccion(e, { ...a, quien: { rol: { tipo: 'dm' }, actor: 'x' } });
  expect(r.instancias).toEqual(master.instancias);
  expect(r.personajes).toEqual(master.personajes);
  return { e: r, detras: detras.map((x) => x.tipo) };
}
const ataque = (e: Estado, sale: number) => {
  const quien = e.personajes[0].id, tirada = crearTirada({ quien, nombre: 'P', estilo: {} as never, seleccion: { d20: 1 }, modificador: 5, motivo: 'Longsword · ataque' }, () => sale);
  return { tipo: 'anotar-tirada', tirada, entrada: { id: `t${++n}`, fecha: 200, autor: 'P', quien, tipo: 'tirada', tirada, objetivos: ['orco'], ataque: { personajeId: quien, objetoId: 'arma', ranura: 'cuerpoACuerpo' } } };
};

describe('lo que un jugador le hace a otro', () => {
  it('la lista es la del servidor', () => {
    const sql = readdirSync('supabase').filter((f) => /^\d+-.*\.sql$/.test(f)).sort().map((f) => readFileSync(`supabase/${f}`, 'utf8'))
      .filter((t) => t.includes('function public.tablas_tocan_otros()\nreturns')).at(-1)!;
    const cuerpo = sql.split('function public.tablas_tocan_otros()\nreturns')[1].match(/array\[([^\]]+)\]/)![1];
    expect([...cuerpo.matchAll(/'([^']+)'/g)].map((x) => x[1]).sort()).toEqual([...TOCAN_OTROS].sort());
  });

  it('atacar a quien lleva Vex o Guiding Bolt gasta la marca sin perder el ataque', () => {
    for (const contra of [{ ventaja: true, unaVez: true }, { ventaja: true, unaVez: true, deTodos: true }]) {
      const e0 = mesa('fighter-2024', 5), e = enOrco(e0, efecto('Marca', { lanzadorId: e0.personajes[0].id, contra }));
      const r = juega(e, ataque(e, 12));
      expect(r.detras).toEqual(['quitar-efecto']);
      expect(lleva(r.e.instancias![0])).toEqual([]);
      expect(r.e.registro!.some((x) => x.tipo === 'tirada')).toBe(true);
    }
  });

  it('un crítico con Vex, Sap o Slow lo deja puesto; también si ya llevaba uno', () => {
    for (const m of ['Vex', 'Sap', 'Slow']) {
      const e = mesa('fighter-2024', 5, m), r = juega(e, ataque(e, 20));
      expect(lleva(r.e.instancias![0])).toEqual([m]);
      expect(r.detras).toEqual(['aplicar-efecto']);
      expect(lleva(juega(r.e, ataque(r.e, 20)).e.instancias![0])).toEqual([m]);
    }
  });

  it('Studied Attacks [2024] con un 1', () => {
    const e = mesa('fighter-2024', 13);
    expect(lleva(juega(e, ataque(e, 1)).e.instancias![0])).toEqual(['Studied Attacks']);
  });

  it('un ataque normal no lleva nada detrás', () => {
    const e = mesa('fighter', 5);
    expect(juega(e, ataque(e, 12)).detras).toEqual([]);
  });

  it('Protection [2024] deja lo suyo en el aliado: «until the start of your next turn»', () => {
    const e0 = mesa('fighter-2024', 5), yo = e0.personajes[0].id;
    const tirada = crearTirada({ quien: 'dm', nombre: 'Orco', estilo: {} as never, seleccion: { d20: 1 }, modificador: 5, motivo: 'Hacha · ataque' }, () => 12);
    const e = { ...e0, registro: [{ id: 'g', fecha: 1, autor: 'Orco', quien: 'dm', tipo: 'tirada', tirada, objetivos: [ALIADO] }] } as unknown as Estado;
    const ajuste = { ajuste: { tipo: 'sumar', n: -1 }, origen: 'Protección', autor: 'P', id: 'aj' };
    const r = juega(e, { tipo: 'ajustar-tirada', entradaId: 'g', ...ajuste, atajo: { personajeId: yo, gastos: [], deja: { id: ALIADO, efecto: efecto('Protección', { lanzadorId: yo }) } } });
    expect(lleva(r.e.personajes[1])).toEqual(['Protección']);
  });

  it('caerse al moverse y quedar a 0 acaba lo que mantenía en una criatura, y su ficha se mueve', () => {
    const e0 = mesa('wizard-2024', 5), yo = e0.personajes[0].id;
    const e = { ...enOrco(e0, efecto('Hold Person', { lanzadorId: yo, lanzamientoId: 'l1', concentracion: true })), escenas: [{ id: 's', nombre: 'S', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }], mesa: { activa: 's' },
      fichas: [{ id: 'f1', escenaId: 's', actorId: yo, x: 2, y: 2, altura: 100, creada: 1, actualizada: 1 }] } as unknown as Estado;
    const plan = { fichaId: 'f1', actorId: yo, pies: 100, opcion: 'caer', dano: 200, tarjeta: {} };
    const r = juega(e, { tipo: 'mover-fichas', movs: [{ fichaId: 'f1', x: 2, y: 2, altura: null }], caida: { plan, entrada: { id: 'c', fecha: 200, autor: 'P', tipo: 'mensaje', texto: 'cae' } } });
    expect(r.e.personajes[0].pvActual).toBe(0);
    expect(r.e.fichas![0].altura).toBeUndefined();
    expect(r.detras).toEqual(['quitar-efecto']);
  });

  it('caer por una salvación acaba lo que mantenía en una criatura', () => {
    const e0 = mesa('wizard', 5), yo = e0.personajes[0].id;
    const sujeto = efecto('Hold Person', { lanzadorId: yo, lanzamientoId: 'l1', concentracion: true });
    const e = { ...enOrco(e0, sujeto), registro: [{ id: 'f', fecha: 1, autor: 'Orco', quien: 'dm', tipo: 'lanzamiento', lanzamiento: { habilidadId: 'x', nombre: 'Fireball', tipo: 'ataque', nivel: 3, nivelEspacio: 3, tiradas: [],
      objetivos: [{ personajeId: yo, nombre: 'P', cambios: [], pendiente: { tipo: 'salvacion', car: 'des', cd: 15, falla: { dano: 200 }, supera: { dano: 100 } } }] } }] } as unknown as Estado;
    const r = juega(e, { tipo: 'salvar-pendiente', entradaId: 'f', actorId: yo, salvacion: { total: 3, supera: false } });
    expect(lleva(r.e.instancias![0])).toEqual([]);
  });

  it('si falla y algo lo levanta, su ficha va detrás con `mover-fichas`', () => {
    const e0 = mesa('wizard', 5), yo = e0.personajes[0].id;
    const e = { ...e0, escenas: [{ id: 's', nombre: 'S', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }], mesa: { activa: 's' }, fichas: [{ id: 'f1', escenaId: 's', actorId: yo, x: 2, y: 2, creada: 1, actualizada: 1 }],
      registro: [{ id: 'f', fecha: 1, autor: 'Orco', quien: 'dm', tipo: 'lanzamiento', lanzamiento: { habilidadId: 'x', nombre: 'Pilar', tipo: 'control', nivel: 3, nivelEspacio: 3, tiradas: [],
        objetivos: [{ personajeId: yo, nombre: 'P', cambios: [], pendiente: { tipo: 'salvacion', car: 'des', cd: 15, falla: { altura: 30 } } }] } }] } as unknown as Estado;
    const quien = { rol: { tipo: 'jugador', personajeId: yo }, actor: 'x' } as Accion['quien'];
    const r = juega(e, { tipo: 'salvar-pendiente', entradaId: 'f', actorId: yo, salvacion: { total: 3, supera: false } });
    expect(r.detras).toEqual(['mover-fichas']);
    expect(r.e.fichas![0]).toMatchObject({ x: 2, y: 2, altura: 30 });
    expect(aplicarAccion(e, { tipo: 'salvar-pendiente', entradaId: 'f', actorId: yo, salvacion: { total: 3, supera: false }, id: 'z', fecha: 200, quien } as unknown as Accion).fichas).toEqual(e.fichas);
  });
});
