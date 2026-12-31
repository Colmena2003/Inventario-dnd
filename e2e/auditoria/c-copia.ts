// Auditoría de combate (2ª vuelta, 2026-12-31): campaña «Prueba Jasmine» para probar reglas en la Mesa. Cuatro
// personajes de nivel 5 con los rasgos reales del compendio y conjuros preparados, mezclando ediciones:
// Mulán guerrera 2014, Rapunzel maga 2024, Tiana clériga 2014 y Mérida pícara 2024. Una escena «Patio» con cuadrícula,
// una puerta, una puerta cerrada con llave, una secreta y una luz. Las criaturas las trae el Máster desde la pantalla.
//   npx tsx e2e/auditoria/c-copia.ts > copia.json

import clasesJson from '../../src/data/compendio/clases.json';
import hechizosJson from '../../src/data/compendio/hechizos.json';
import { estadoInicial } from '../../src/data/semilla';
import type { EntradaClase, EntradaConjuro } from '../../src/domain/compendio';
import { rasgoDeEntrada } from '../../src/domain/compendio';
import { exportarCampana } from '../../src/domain/copia';
import { migrar } from '../../src/domain/objetos';
import { idRasgoClase } from '../../src/domain/progresion';
import type { Estado, HabilidadPj, Personaje } from '../../src/domain/tipos';

const clases = clasesJson as unknown as EntradaClase[];
const hechizos = hechizosJson as unknown as EntradaConjuro[];
let n = 0;
const ids = () => `h${n++}`;

function rasgos(claseId: string, nivel: number): HabilidadPj[] {
  const c = clases.find((x) => x.id === claseId)!;
  return c.rasgos!.filter((r) => r.nivel <= nivel && !r.deSubclase).map((r) => ({ id: ids(), nombre: r.nombre, tipo: 'clase', compendioId: idRasgoClase(c, r.nombre), mecanica: 'texto', descripcion: r.descripcion }));
}
function conjuros(nombres: string[], ed: '2014' | '2024'): HabilidadPj[] {
  return nombres.map((nm) => {
    const x = hechizos.find((h) => h.nombre === nm && h.version === ed);
    if (!x) throw new Error(`Falta ${nm} ${ed}`);
    return { ...rasgoDeEntrada(x, ids()), ...(x.conjuro.nivel > 0 ? { preparado: true } : {}) };
  });
}

export function campanaCombate(): Estado {
  const e = migrar(estadoInicial()) as Estado & Record<string, unknown>;
  const def: Record<string, { nombre: string; ed: '2014' | '2024'; clase: string; claseId: string; conj: string[]; car: Partial<Personaje> }> = {
    aldric: { nombre: 'Mulán', ed: '2014', clase: 'Guerrero', claseId: 'clase:fighter', conj: [], car: { fue: 16, des: 12, con: 16, int: 10, sab: 12, car: 10, pvMax: 49, pvActual: 49 } },
    nerys: { nombre: 'Rapunzel', ed: '2024', clase: 'Mago', claseId: 'clase:wizard-2024', car: { fue: 8, des: 14, con: 14, int: 18, sab: 12, car: 10, pvMax: 32, pvActual: 32 },
      conj: ['Fire Bolt', 'Ray of Frost', 'Shield', 'Magic Missile', 'Burning Hands', 'Mage Armor', 'Thunderwave', 'Misty Step', 'Hold Person', 'Fireball', 'Counterspell', 'Haste'] },
    brom: { nombre: 'Tiana', ed: '2014', clase: 'Clérigo', claseId: 'clase:cleric', car: { fue: 14, des: 10, con: 14, int: 10, sab: 18, car: 12, pvMax: 38, pvActual: 38 },
      conj: ['Sacred Flame', 'Spare the Dying', 'Bless', 'Cure Wounds', 'Healing Word', 'Guiding Bolt', 'Spiritual Weapon', 'Hold Person', 'Spirit Guardians', 'Mass Healing Word', 'Command'] },
    ysolde: { nombre: 'Mérida', ed: '2024', clase: 'Pícaro', claseId: 'clase:rogue-2024', conj: [], car: { fue: 10, des: 18, con: 14, int: 12, sab: 12, car: 14, pvMax: 38, pvActual: 38 } },
  };
  e.personajes = e.personajes.map((p) => {
    const d = def[p.id];
    if (!d) return p;
    return { ...p, ...d.car, saciedad: 7, nombre: d.nombre, edicion: d.ed, clases: [{ clase: d.clase, nivel: 5 }], pvTemporales: 0, efectos: [], condiciones: [], espaciosUsados: undefined,
      habilidades: [...rasgos(d.claseId, 5), ...conjuros(d.conj, d.ed)] } as Personaje;
  });
  // Sin el peso de la casa (la carga quita velocidad) para que las pruebas de movimiento midan solo las reglas
  e.party = { ...e.party, nombre: 'Prueba Jasmine', reglas: { ...e.party.reglas, edicion: '2014', herramientas: { ...e.party.reglas?.herramientas, peso: false } } } as Estado['party'];
  // La clériga de 2014 no lleva armadura pesada sin dominio que la dé: una de escamas (media) para que pueda lanzar
  e.objetos = e.objetos.map((o) => o.nombre === 'Cota de mallas rúnica' ? { ...o, nombre: 'Cota de escamas rúnica', armadura: { tipo: 'media', caBase: 14, sigiloDesventaja: true } } : o) as Estado['objetos'];
  e.escenas = [{
    id: 'esc-patio', nombre: 'Patio', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1,
    muros: [
      { id: 'm1', p: [10, 4, 10, 8] }, { id: 'p-normal', p: [10, 8, 10, 9], puerta: 'puerta' }, { id: 'm2', p: [10, 9, 10, 12] },
      { id: 'p-llave', p: [10, 12, 10, 13], puerta: 'llave' }, { id: 'p-secreta', p: [10, 13, 10, 14], puerta: 'puerta', secreta: true },
    ],
    luces: [{ id: 'l1', x: 6, y: 6, brillante: 20, tenue: 40 }],
  }] as unknown as Estado['escenas'];
  (e as Record<string, unknown>).mesa = { activa: 'esc-patio' };
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-patio', actorId, x, y, creada: 1, actualizada: 1 });
  e.fichas = e.personajes.map((p, i) => f(`f-${p.id}`, p.id, 4 + i * 2, 10)) as unknown as Estado['fichas'];
  e.instancias = []; e.bestiario = [];
  return e;
}

if (process.argv[1]?.endsWith('c-copia.ts')) process.stdout.write(exportarCampana(campanaCombate()));
