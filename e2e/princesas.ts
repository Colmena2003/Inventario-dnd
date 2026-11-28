// Campaña de prueba con nombres de princesas Disney y secretos sembrados, para las pruebas de punta a punta.
// Cada secreto lleva una marca «SECRETO-…»: si alguna llega al navegador de quien no debe, la prueba lo encuentra en la
// red, venga en una respuesta del servidor o por el canal de tiempo real.

import { estadoInicial } from '../src/data/semilla';
import { exportarCampana } from '../src/domain/copia';
import { repararContenedores } from '../src/domain/contenedores';
import { migrar } from '../src/domain/objetos';
import type { Estado, Objeto } from '../src/domain/tipos';

import { ANILLO, NOMBRE_CAMPANA, PARA_BLANCANIEVES, SECRETOS } from './marcas';

const PRINCESAS = ['Blancanieves', 'Cenicienta', 'Aurora', 'Ariel'];

export function campanaPrincesas(): Estado {
  const base = estadoInicial();
  const personajes = base.personajes.map((p, i) => ({ ...p, nombre: PRINCESAS[i] ?? `Princesa ${i + 1}` }));
  const [blanca, ceni] = personajes;
  const deCeni = base.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === ceni.id && !o.dentroDe);
  const [bolsa, dentro] = deCeni;
  const ahora = Date.now();
  const alijo = (id: string, nombre: string, extra: Partial<Objeto>): Objeto => ({
    id, nombre, icono: 'scroll', categoria: 'Varios', rareza: 'común', cantidad: 1, pesoKg: 0, valorPo: 0,
    propietario: { tipo: 'alijo' }, equipadoEn: null, ...extra,
  });
  const e: Estado = {
    ...base,
    party: { ...base.party, nombre: NOMBRE_CAMPANA },
    personajes,
    // A1.3: en el alijo, un botín oculto, un anillo sin identificar y una carta solo para Cenicienta
    objetos: [
      ...base.objetos.map((o) => (o.id === bolsa.id ? { ...o, nombre: 'Bolsita de Cenicienta', contenedor: {}, equipadoEn: null, privadaPara: ceni.id }
        : o.id === dentro.id ? { ...o, nombre: SECRETOS.bolsaPrivada, dentroDe: bolsa.id, equipadoEn: null } : o)),
      alijo('o-botin', SECRETOS.botinOculto, { acceso: 'ninguno' }),
      alijo('o-anillo', ANILLO.verdadero, { acceso: 'limitado', aspecto: { nombre: ANILLO.aspecto, icono: 'ring' }, descripcion: ANILLO.descripcion, icono: 'ring', rareza: 'raro', valorPo: 500 }),
      alijo('o-carta', SECRETOS.cartaDeCenicienta, { loVen: [ceni.id] }),
    ],
    bestiario: [
      { id: 'c-madrastra', nombre: SECRETOS.criaturaOculta, actitud: 'agresiva', habilidades: [], botin: [], acceso: 'ninguno', creada: 1, actualizada: 1 },
      { id: 'c-lobo', nombre: 'Lobo del bosque', actitud: 'agresiva', habilidades: [], botin: [], ca: 13, pv: 11, pvDados: '2d8+2', notasDm: SECRETOS.notaCriatura, creada: 1, actualizada: 1 },
    ],
    instancias: [
      { id: 'i-lobo-1', criaturaId: 'c-lobo', nombre: 'Lobo del bosque 1', numero: 1, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 },
      { id: 'i-lobo-2', criaturaId: 'c-lobo', nombre: SECRETOS.instanciaOculta, numero: 2, pvActual: 11, pvMax: 11, condiciones: [], oculta: true, notasDm: SECRETOS.notaInstancia, creada: 1 },
    ],
    documentos: [
      { id: 'd-blanca', titulo: 'Carta del espejo', texto: PARA_BLANCANIEVES, compartido: [blanca.id], creado: 1, actualizado: 1 },
      { id: 'd-dm', titulo: 'Planes de la reina', texto: SECRETOS.documentoDm, compartido: 'nadie', creado: 1, actualizado: 1 },
      { id: 'd-ceni', titulo: 'Invitación al baile', texto: SECRETOS.documentoAjeno, compartido: [ceni.id], creado: 1, actualizado: 1 },
    ],
    registro: [
      { id: 'r-msg', fecha: ahora, autor: ceni.nombre, quien: ceni.id, tipo: 'mensaje', texto: SECRETOS.mensajeAlDm, para: 'dm' },
      { id: 'r-pedida', fecha: ahora, autor: 'DM', quien: 'dm', tipo: 'pedida', que: { tipo: 'salvacion', car: 'sab' }, a: [blanca.id], oculta: true, motivo: SECRETOS.tiradaParaDm },
    ],
  } as Estado;
  return repararContenedores(migrar(e));
}

/** El archivo de copia (A4.7) que abre el Máster. Se genera con tsx (la semilla importa JSON a la manera de Vite). */
export const copiaPrincesas = () => exportarCampana(campanaPrincesas());

if (typeof process !== 'undefined' && process.argv?.includes('--copia')) process.stdout.write(copiaPrincesas());
