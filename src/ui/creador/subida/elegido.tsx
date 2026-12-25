// Lo que se lleva elegido en cada paso de la subida, con su icono: lo enseñan el índice de pasos, la vista de la ficha y el
// resumen. Y el icono de cada paso.

import type { ReactNode } from 'react';
import { ABREV_CAR, NOMBRE_HAB } from '../../../domain/catalogo';
import { CARS, ID_MEJORA, type PasoNivel } from '../../../domain/avanceNivel';
import { HERRAMIENTAS_LADRON } from '../../../domain/decisiones';
import { vaConLosConjuros } from '../../../domain/magiaNivel';
import type { Catalogo, DecisionesNivel, Ganancia, OpcionElegida } from '../../../domain/progresion';
import type { Habilidad } from '../../../domain/tipos';
import { Emblema } from '../../CompendioClases';
import { IconoRasgo } from '../../glifos';
import { iconoBg3Archivo } from '../../iconosBg3';
import { iconoCar, iconoHabilidad, IconoOpcion, urlDeOpcion } from '../../iconosEleccion';

export interface Elegido { id: string; nombre: string; icono: ReactNode; /** Lo que sale por él, en un cambio. */ por?: string }

const img = (url: string | null, tam = 32) => <img src={url ?? ''} alt="" width={tam} height={tam} draggable={false} />;

/** La opción con lo que se eligió para ella: «Agonizing Blast (Chill Touch)», «Boon of Speed (DES +1)». */
const conLoSuyo = (o: OpcionElegida) => {
  const suyo = [o.opcion, ...CARS.filter((c) => o.reparto?.[c]).map((c) => `${ABREV_CAR[c]} +${o.reparto![c]}`)].filter(Boolean);
  return suyo.length ? `${o.nombre} (${suyo.join(', ')})` : o.nombre;
};

/** Lo decidido en ese paso, en el orden en que se eligió. */
export function elegidoEn(paso: PasoNivel, cat: Catalogo, g: Ganancia, d: DecisionesNivel): Elegido[] {
  const conjuro = (id: string): Elegido[] => {
    const x = cat.conjuros.find((y) => y.id === id);
    return x ? [{ id, nombre: x.nombre, icono: x.iconoUrl ? img(x.iconoUrl) : <IconoRasgo h={{ nombre: x.nombre, tipo: 'conjuro' }} /> }] : [];
  };
  switch (paso.tipo) {
    case 'clase': return [
      ...(d.habilidades ?? []).map((h) => ({ id: h, nombre: NOMBRE_HAB[h], icono: img(iconoHabilidad(h)) })),
      ...(d.herramientas ?? []).map((h) => ({ id: h, nombre: h.charAt(0).toLocaleUpperCase('es') + h.slice(1), icono: <IconoOpcion o={{ nombre: h }} /> })),
    ];
    case 'subclase': return g.subclase ? [{ id: g.subclase.id, nombre: g.subclase.nombre, icono: <IconoRasgo h={{ nombre: g.subclase.nombre, tipo: 'subclase', esSubclase: true }} /> }] : [];
    case 'origen': return paso.origen!.flatMap((x) => [
      ...(x.elige ? (d.deRaza ?? []).map((nombre) => ({ id: `${x.id}:elige:${nombre}`, nombre, icono: <IconoRasgo h={{ nombre, tipo: 'raza' }} /> })) : []),
      ...x.conjuros.flatMap((c) => conjuro(c.x.id)),
      ...x.rasgos.map((r) => ({ id: `${x.id}:${r.nombre}`, nombre: r.nombre, icono: <IconoRasgo h={{ nombre: r.nombre, tipo: 'raza' }} /> })),
      ...x.dados.map((r) => ({ id: `${x.id}:dados:${r.nombre}`, nombre: `${r.nombre} ${r.ahora}`, icono: <IconoRasgo h={{ nombre: r.nombre, tipo: 'raza' }} /> })),
    ]);
    case 'conjuros': return [
      ...(d.conjuros ?? []).flatMap(conjuro), ...g.conjurosRasgo.filter(vaConLosConjuros).flatMap((x) => Object.values(d.conjurosRasgo?.[x.id]?.elegidos ?? {}).flat().flatMap(conjuro)),
      ...Object.values(d.cambios ?? {}).flatMap((c) => (c.conjuro ? conjuro(c.conjuro).map((x) => ({ ...x, por: c.fuera.split('|')[1] })) : [])),
    ];
    case 'rasgo-conjuros': return Object.values(d.conjurosRasgo?.[paso.conjurosRasgo!.id]?.elegidos ?? {}).flat().flatMap(conjuro);
    case 'eleccion': return (d.elecciones?.[paso.eleccion!.eleccion.nombre] ?? []).map((o) => ({ id: o.nombre, nombre: conLoSuyo(o), icono: <IconoOpcion o={paso.eleccion!.eleccion.opciones?.find((x) => x.nombre === o.nombre) ?? o} /> }));
    case 'experto': return (d.experto ?? []).map((k) => ({ id: k, nombre: k === HERRAMIENTAS_LADRON ? 'Herramientas de ladrón' : NOMBRE_HAB[k as Habilidad] ?? k, icono: img(k === HERRAMIENTAS_LADRON ? iconoBg3Archivo('sleight-of-hand') : iconoHabilidad(k)) }));
    case 'mejora': {
      if (d.rasgoPropio) return d.rasgoPropio.nombre ? [{ id: 'propio', nombre: d.rasgoPropio.nombre, icono: <IconoRasgo h={d.rasgoPropio} /> }] : [];
      const suben = CARS.filter((c) => d.mejora?.reparto?.[c]).map((c) => ({ id: c, nombre: `${ABREV_CAR[c]} +${d.mejora!.reparto![c]}`, icono: img(iconoCar(c)) }));
      const dote = d.mejora && d.mejora.doteId !== ID_MEJORA[cat.edicion] ? cat.dotes.find((x) => x.id === d.mejora!.doteId) : undefined;
      return [...(dote ? [{ id: dote.id, nombre: dote.nombre, icono: <IconoRasgo h={{ nombre: dote.nombre, tipo: 'dote', iconoUrl: dote.iconoUrl }} /> }] : []), ...suben];
    }
    case 'cambios': return Object.entries(d.cambios ?? {}).flatMap(([id, c]) => {
      const por = c.fuera.split('|')[1];
      if (c.opcion) return [{ id, nombre: conLoSuyo(c.opcion), icono: <IconoOpcion o={opcionDe(cat, c.opcion.nombre) ?? c.opcion} />, por }];
      if (c.pericia) return [{ id, nombre: NOMBRE_HAB[c.pericia], icono: img(iconoHabilidad(c.pericia)), por }];
      return []; // los conjuros van en su paso
    });
    default: return [];
  }
}

/** La carta de una opción de clase o subclase, por su nombre: la que entra por otra trae el mismo dibujo que en su menú. */
const opcionDe = (cat: Catalogo, nombre: string) => cat.clases.flatMap((c) => [c, ...(c.subclases ?? [])]).flatMap((x) => x.elecciones ?? []).flatMap((x) => x.opciones ?? []).find((o) => o.nombre === nombre);

/** El dibujo de cada paso: la elección lleva el de su primera opción, para que la metamagia no se parezca a las invocaciones. */
export function IconoPaso({ paso, g }: { paso: PasoNivel; g: Ganancia }) {
  if (paso.tipo === 'clase') return <Emblema x={g.clase} tam={30} />;
  if (paso.tipo === 'origen') { const o = paso.origen!.find((x) => x.deRaza) ?? paso.origen![0]; return <IconoRasgo h={{ nombre: o.nombre, tipo: o.deRaza ? 'raza' : 'dote' }} tam={30} />; }
  const fijo: Partial<Record<PasoNivel['tipo'], string>> = { vida: 'hp', subclase: 'generic-feature', conjuros: 'spellbook', 'rasgo-conjuros': 'ritual-spell', experto: 'proficiency', mejora: 'abilities', cambios: 'wild-magic-swap', resumen: 'level-up' };
  const opcion = paso.eleccion?.eleccion.opciones?.map(urlDeOpcion).find(Boolean);
  return img(opcion ?? iconoBg3Archivo(fijo[paso.tipo] ?? 'feat-cc'), 30);
}
