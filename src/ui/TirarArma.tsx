// El bono de ataque y el daño de un arma equipada se tiran con un clic en la mesa 3D, con el color del
// personaje. Clic derecho: ventaja o desventaja en el ataque; crítico o daños condicionales en el daño.
// Tras un crítico en el ataque, el siguiente clic en el daño de esa arma ya sale doblado. Todo sale en el
// registro de partida: el mensaje del ataque lleva un botón para tirar su daño (Chat.tsx), y el daño que se
// tire poco después con esa arma se cuelga de ese mismo mensaje.

import { conUnaVez } from '../domain/unaVez';
import { conMunicionDe } from '../domain/municion';
import { conArma } from '../domain/costesBarra';
import { ajusteDanoConjuro, conAjuste } from '../domain/pasivasDote';
import { normalizar } from '../domain/actor';
import type { DOMAttributes, MouseEvent, ReactNode } from 'react';
import { extrasCondicionales, notaAjusteD20, tiradaAtaque, tiradaDano, type PreparadaArma } from '../domain/ataques';
import { CASEROS, crearTirada, criticoDe, dadosCriticos, dadosEnMesa, estiloDe, formulaCritica, MAX_DADOS, parsearFormula, QUIEN_DM, textoCritico, totalDados, type AjusteDados, type Modo, type Seleccion } from '../domain/dados';
import { reglasMesaDe } from '../domain/reglasMesa';
import { ID_DESARMADO } from '../domain/desarmado';
import { PREFIJO_NATURAL } from '../domain/mecanicasRasgo';
import { efectosParaTarjeta } from '../domain/efectosAtaque';
import { bonosDeHoja } from '../domain/lanzamiento';
import { ataqueDeObjeto, hoja, idObjetoDeAtaque, type AtaqueArma } from '../domain/hoja';
import { idCargasGolpe } from '../domain/habilidadesObjeto';
import { CONDICION_CARGA } from '../domain/pasivasObjeto';
import { sinModificador } from '../domain/otroAtaque';
import { primerNombre } from '../domain/reglas';
import { edicionPj } from '../domain/ediciones';
import { pasivaActiva } from '../domain/pasivas';
import { marcasDeExtras } from '../domain/furtivo';
import { conMarcas, danoDeMarcas } from '../domain/marcas';
import type { Estado, OtroAtaque, Personaje, RefAtaque, SiguienteDano } from '../domain/tipos';
import { motivoSinPermiso } from '../domain/roles';
import { useCofre, type ExtraTirada } from '../store/cofre';
import { useAvisar } from './avisos';
import { tituloAtaque } from './desglose';
import { DADOS } from './iconosJuego';
import { useMenuContextual, type OpcionMenu } from './Menu';

/** Arma (personaje + objeto) → cuándo sacó crítico en su último ataque. */
const criticos = new Map<string, number>();
/** Un crítico vale para el daño durante este rato. */
const VIGENCIA_CRITICO = 2 * 60_000;
/** Arma → el mensaje de su último ataque en el registro, para colgarle el daño. */
const ultimoAtaque = new Map<string, { id: string; fecha: number }>();
const clave = (p: Personaje, a: AtaqueArma) => `${p.id}:${a.objeto.id}:${a.indice}`;

export const refDe = (p: Personaje, a: AtaqueArma): RefAtaque => ({ personajeId: p.id, objetoId: a.objeto.id, ranura: a.ranura, indice: a.indice, ...(a.municion ? { municion: a.municion } : {}) });

/** El ataque de un arma a partir de lo que guarda el registro (el arma puede haberse desequipado desde entonces). */
export function ataqueDeRef(e0: Estado, r: RefAtaque): { p: Personaje; a: AtaqueArma } | null {
  const e = conMunicionDe(e0, r);
  const p = e.personajes.find((x) => x.id === r.personajeId);
  if (p && r.objetoId === ID_DESARMADO) return { p, a: hoja(e, p).desarmado };
  // Las armas de los rasgos (garras, Cuchilla psíquica) no son objetos: se buscan en la hoja por su id
  if (p && r.objetoId.startsWith(PREFIJO_NATURAL)) {
    const a = hoja(e, p).naturales.find((x) => x.objeto.id === r.objetoId);
    return a ? { p, a } : null;
  }
  const o = e.objetos.find((x) => x.id === idObjetoDeAtaque(r.objetoId));
  if (!p || !o) return null;
  const a = hoja(e, p).ataques.find((x) => x.objeto.id === r.objetoId && x.ranura === r.ranura && x.indice === r.indice) ?? ataqueDeObjeto(e, p, o);
  return a ? { p, a: r.sinMod ? sinModificador(a) : a } : null;
}

/** El daño de un ataque de conjuro o de rasgo con el de las marcas que no piden arma (Maleficio). */
export function siguienteConMarcas(e: Estado, quien: string | undefined, objetivoId: string | undefined, s: SiguienteDano): SiguienteDano {
  const m = danoDeMarcas(e, quien, objetivoId, false);
  return m.length ? { ...s, mas: [...(s.mas ?? []), ...m.map((x) => ({ formula: x.dado, motivo: `${x.origen} · daño${x.tipo ? ` ${x.tipo}` : ''}` }))] } : s;
}

/** El objetivo del mensaje de un ataque, si se marcó. */
export function objetivoDeEntrada(e: Estado, id: string | undefined): string | undefined {
  const x = id ? (e.registro ?? []).find((r) => r.id === id) : undefined;
  return x?.tipo === 'tirada' ? x.objetivos?.[0] : undefined;
}

/** El tipo de daño del motivo de una parte («Rayo de escarcha · daño frío» → «frío»), sin «(crítico)». */
const tipoDeMotivo = (motivo: string) => motivo.match(/·\s*da[ñn]o\s+([^·(]+)/i)?.[1].trim() || undefined;

/** «1d10 fuego», o «2d10 fuego» en un crítico: el daño que sigue a un ataque de conjuro o de rasgo. */
export const formulaSiguiente = (e: Estado, s: SiguienteDano, critico: boolean) => [s, ...(s.mas ?? [])]
  .map((x) => `${critico ? formulaCritica(x.formula, x.crit, reglasMesaDe(e).critico) : x.formula}${tipoDeMotivo(x.motivo) ? ` ${tipoDeMotivo(x.motivo)}` : ''}`).join(' + ');

/** Tirar el daño que sigue a un ataque de conjuro o de rasgo (el de la entrada `l` del registro). False si no hay dados. */
export function useTirarSiguiente() {
  const { estado, tirarYAnotar } = useCofre();
  return (l: { id: string; quien?: string; autor: string; siguiente?: SiguienteDano; objetivos?: string[] }, critico: boolean): boolean => {
    if (!l.siguiente) return false;
    const siguiente = siguienteConMarcas(estado, l.quien, l.objetivos?.[0], conUnaVez(estado, l.id, l.siguiente));
    const pj = estado.personajes.find((x) => x.id === l.quien);
    const quien = { quien: pj?.id ?? QUIEN_DM, nombre: pj ? primerNombre(pj.nombre) : l.autor, estilo: estiloDe(pj) };
    const fuente = normalizar(siguiente.motivo.split(' · ')[0]);
    const esConjuro = !!pj?.habilidades?.some((h) => h.conjuro && normalizar(h.nombre) === fuente);
    // Todos sus tipos a la vez: 1d10 perforante y 1d6 frío, cada uno con su forma de crítico
    const partes = [siguiente, ...(siguiente.mas ?? [])].flatMap((parte) => {
      const f = parsearFormula(parte.formula, CASEROS);
      // Las dotes de quien lo lanza (Elemental Adept, Flames of Phlegethos…): pasivasDote.ts
      const aj = esConjuro ? ajusteDanoConjuro(pj, tipoDeMotivo(parte.motivo)) : undefined;
      return f ? [{ parte, aj, dados: critico ? dadosCriticos(f, parte.crit, reglasMesaDe(estado).critico) : f }] : [];
    });
    if (!partes.length) return false;
    const juntas = partes.reduce<Seleccion>((s, x) => {
      const r = { ...s };
      for (const [k, n] of Object.entries(x.dados.seleccion) as [keyof Seleccion, number][]) r[k] = (r[k] ?? 0) + n;
      return r;
    }, {});
    // Los dados del crítico que no caben en la mesa van como media (dadosCriticos): se dice en el motivo
    const comoMedia = (n?: number) => (n ? ` · ${n} ${n === 1 ? 'dado' : 'dados'} como media` : '');
    // Una sola tirada con un componente por tipo (y su total), si caben en la mesa; si no, una por tipo, como antes
    // Con dados que una dote cambia en un tipo y no en otro, cada tipo se tira aparte
    const mismo = partes.every((x) => x.aj?.origen === partes[0].aj?.origen && x.aj?.minimo === partes[0].aj?.minimo && x.aj?.repetir === partes[0].aj?.repetir);
    if (mismo && partes.length > 1 && dadosEnMesa(juntas) <= MAX_DADOS && totalDados(juntas) > 0) {
      const d = crearTirada({
        ...quien, seleccion: juntas, modificador: partes.reduce((s, x) => s + x.dados.modificador, 0), minimo: 0,
        motivo: conAjuste(`${partes[0].parte.motivo}${critico ? ' (crítico)' : ''}${comoMedia(partes.reduce((s, x) => s + ('fuera' in x.dados ? x.dados.fuera ?? 0 : 0), 0))}`, partes[0].aj).slice(0, 120), ...(partes[0].aj ? { ajusteDados: partes[0].aj } : {}), ...(critico ? { danoCritico: true } : {}),
        partes: partes.map((x) => ({ ...(tipoDeMotivo(x.parte.motivo) ? { tipo: tipoDeMotivo(x.parte.motivo) } : {}), seleccion: x.dados.seleccion, modificador: x.dados.modificador })),
      });
      void tirarYAnotar(d, { respondeA: l.id });
      return true;
    }
    for (const { parte, dados, aj } of partes) {
      const d = crearTirada({
        ...quien, seleccion: dados.seleccion, modificador: dados.modificador, minimo: 0,
        motivo: conAjuste(`${parte.motivo}${critico ? ' (crítico)' : ''}${comoMedia('fuera' in dados ? dados.fuera : 0)}`, aj).slice(0, 120), ...(aj ? { ajusteDados: aj } : {}), ...(critico ? { danoCritico: true } : {}),
      });
      void tirarYAnotar(d, { respondeA: l.id });
    }
    return true;
  };
}

/** «repite los 1 (Lucky)» en el d20; «1-2 → 3» o «repite 1-2» en los dados de daño (Armas a dos manos). */
const notaAjuste = (aj: AjusteDados) => (aj.caras === 20 ? notaAjusteD20(aj) : aj.minimo ? `1-${aj.minimo - 1} → ${aj.minimo}` : `repite 1-${aj.repetir}`);

/** Tirar el ataque o el daño de un arma: dados 3D con el color del personaje y mensaje en el registro. */
export function useTirarArma() {
  const { estado, tirarYAnotar, atacarConArma, gastarRecurso, usarHabilidad, aplicarEfecto } = useCofre();
  const avisar = useAvisar();
  // El ajuste de dados (Armas a dos manos) lo aplica crearTirada al sacar los números; en el motivo queda dicho
  const tirada = (p: Personaje, prep: PreparadaArma) => crearTirada({
    quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), ...prep,
    ...(prep.ajusteDados ? { motivo: `${prep.motivo} · ${notaAjuste(prep.ajusteDados)}`.slice(0, 120) } : {}),
  });
  return {
    /** `extra`: el objetivo y su cobertura cuando se apunta en el tablero (ui/mesa/apuntarMesa.tsx). Devuelve su mensaje. */
    atacar: (p: Personaje, a: AtaqueArma, modo?: Modo | null, extra: Pick<ExtraTirada, 'objetivos' | 'cobertura' | 'nota' | 'criticoSiImpacta' | 'ayuda' | 'noLetal'> = {}, paga?: 'reaccion' | 'libre' | OtroAtaque) => {
      // Con una luz en la otra mano, el arma a dos manos no ataca (hoja.ts, `bloqueo`)
      if (a.bloqueo) { avisar(a.bloqueo, true); return Promise.resolve(null); }
      const t = tirada(p, tiradaAtaque(a, modo));
      const k = clave(p, a);
      criticos.delete(k);
      ultimoAtaque.delete(k);
      // Los efectos van copiados en el mensaje, con la CD de conjuros ya fijada
      const efectos = efectosParaTarjeta(a.efectos, bonosDeHoja(hoja(estado, p)));
      // En combate, el primer ataque del turno gasta la acción de Atacar (los del Ataque extra van dentro); uno de oportunidad, la reacción
      // El segundo golpe de Cleave o de Horde Breaker no gasta nada
      if (paga === 'reaccion') gastarRecurso(p.id, 'reaccion', true);
      else if (paga !== 'libre') atacarConArma(p.id, a.objeto.nombre, paga ? { arma: true, otro: paga } : conArma(a));
      // Golpe no letal (pasivas.ts): solo cuerpo a cuerpo, y se decide aquí para que valga aunque luego cambie el interruptor
      const noLetal = a.ranura !== 'distancia' && (!a.alcancePies || a.alcancePies.cuerpo !== undefined) && pasivaActiva(p, 'no-letal', edicionPj(estado, p));
      return tirarYAnotar(t, { ataque: { ...refDe(p, a), ...(paga === 'cleave' ? { sinMod: true as const } : {}) }, objeto: a.objeto.nombre, ...(efectos ? { efectos } : {}), ...(a.alcance ? { alcance: a.alcance } : {}), ...(noLetal ? { noLetal } : {}), ...extra }).then((x) => {
        if (!x || x.tipo !== 'tirada') return x;
        ultimoAtaque.set(k, { id: x.id, fecha: Date.now() });
        // El crítico se mira en lo que de verdad se tiró (el modo elegido en el registro puede haber cambiado los d20)
        if (criticoDe(x.tirada) === 'exito') criticos.set(k, Date.now());
        return x;
      });
    },
    /** Sin `respondeA`, se cuelga del último ataque de esa arma si es reciente. Devuelve false si no hay dados. */
    danar: (p: Personaje, a: AtaqueArma, opciones: { critico?: boolean; condicionales?: number[]; respondeA?: string } = {}) => {
      const k = clave(p, a);
      const previo = ultimoAtaque.get(k);
      const respondeA = opciones.respondeA ?? (previo && Date.now() - previo.fecha < VIGENCIA_CRITICO ? previo.id : undefined);
      // Lo que suman las marcas que puso al objetivo de ese ataque (Marca del cazador, Maleficio)
      const previa = respondeA ? (estado.registro ?? []).find((x) => x.id === respondeA) : undefined;
      const suya = previa?.tipo === 'tirada' && previa.ataque?.sinMod ? sinModificador(a) : a;
      const marcada = conMarcas(estado, p.id, suya, objetivoDeEntrada(estado, respondeA));
      const prep = tiradaDano(marcada, { ...opciones, mesa: reglasMesaDe(estado).critico });
      if (!prep) { avisar(`${a.objeto.nombre} hace un daño fijo de ${a.dano}`); return false; }
      criticos.delete(k);
      ultimoAtaque.delete(k);
      const extras = extrasCondicionales(a), cargas = (opciones.condicionales ?? []).filter((i) => extras[i]?.condicion === CONDICION_CARGA).length;
      if (cargas) usarHabilidad(p.id, idCargasGolpe(idObjetoDeAtaque(a.objeto.id)), -cargas);
      for (const ef of marcasDeExtras(estado, p.id, marcada, opciones.condicionales ?? [])) aplicarEfecto([p.id], ef);
      // El dibujo del arma sale en el mensaje (el golpe desarmado no tiene)
      void tirarYAnotar(tirada(p, prep), { ...(respondeA ? { respondeA } : {}), ...(a.objeto.id !== ID_DESARMADO && !a.objeto.id.startsWith(PREFIJO_NATURAL) ? { objetoId: idObjetoDeAtaque(a.objeto.id) } : {}) });
      return true;
    },
  };
}

/**
 * `eventos`: los de la ficha informativa del tablero (InfoHud), que entonces sustituye al title del navegador.
 * `alAtacar`: en el tablero, atacar pasa por apuntar (elegir objetivo, alcance, cobertura) en vez de tirar sin más.
 */
export function TiroAtaque({ p, a, className = '', children, eventos, alAtacar, onDerecho }: {
  p: Personaje; a: AtaqueArma; className?: string; children: ReactNode; eventos?: DOMAttributes<HTMLButtonElement>; alAtacar?: (modo?: Modo | null) => void;
  /** Otro clic derecho (en el tablero: la ficha del arma, que ya trae atacar con ventaja o desventaja). */
  onDerecho?: (e: MouseEvent<HTMLButtonElement>) => void;
}) {
  const { estado, rol } = useCofre();
  const arma = useTirarArma();
  const menu = useMenuContextual();
  const atacar = (modo?: Modo | null) => { if (alAtacar) alAtacar(modo); else void arma.atacar(p, a, modo); };
  const opciones = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (onDerecho) { onDerecho(e); return; }
    menu(e, [
      { titulo: `Atacar con ${a.objeto.nombre}` },
      { texto: 'Tirada normal', icono: DADOS.d20, onClick: () => atacar(null) },
      { texto: 'Con ventaja', icono: DADOS.d20, onClick: () => atacar('ventaja') },
      { texto: 'Con desventaja', icono: DADOS.d20, onClick: () => atacar('desventaja') },
    ]);
  };
  // En la ficha de otro (o de espectador) el número se lee, pero no se tira
  if (!alAtacar && motivoSinPermiso(estado, rol, { personajeId: p.id })) return <span className={`tiro quieto ${className}`} title={tituloAtaque(a)}>{children}</span>;
  return (
    <button
      type="button" className={`tiro ${className}`} onClick={() => atacar()} onContextMenu={opciones}
      title={eventos ? undefined : `${tituloAtaque(a)}\n\nClic: tirar el ataque · clic derecho: ventaja o desventaja`}
      aria-label={`Tirar ataque con ${a.objeto.nombre}`} {...eventos}
    >
      {children}
    </button>
  );
}

export function TiroDano({ p, a, className = '', children }: { p: Personaje; a: AtaqueArma; className?: string; children: ReactNode }) {
  const { estado, rol } = useCofre();
  const arma = useTirarArma();
  const menu = useMenuContextual();
  const condicionales = extrasCondicionales(a), quedanCargas = (estado.objetos.find((o) => o.id === idObjetoDeAtaque(a.objeto.id))?.cargas ?? 0) > 0;

  const danar = (opciones: { critico?: boolean; condicionales?: number[] }) => { arma.danar(p, a, opciones); };
  // Si el último ataque con esta arma fue crítico, el daño sale doblado sin pedirlo
  const clic = () => {
    const cuando = criticos.get(clave(p, a));
    danar({ critico: !!cuando && Date.now() - cuando < VIGENCIA_CRITICO });
  };
  const opciones = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const lista: OpcionMenu[] = [
      { titulo: `Daño de ${a.objeto.nombre}` },
      { texto: 'Daño normal', icono: DADOS.d6, onClick: () => danar({}) },
      // Un daño fijo no tiene dados que doblar
      ...(/^\d+$/.test(a.dado) && !a.extras.length ? [] : [{ texto: `Crítico (${textoCritico(a.critDano, reglasMesaDe(estado).critico)})`, icono: DADOS.d6, onClick: () => danar({ critico: true }) }]),
    ];
    condicionales.forEach((x, i) => {
      // Varios iguales (uno por carga): aquí, uno; los demás se suman desde la tarjeta del golpe
      if (condicionales.findIndex((y) => y.dado === x.dado && y.condicion === x.condicion) !== i || (x.condicion === CONDICION_CARGA && !quedanCargas)) return;
      lista.push({ texto: `+ ${x.dado}${x.tipo ? ` ${x.tipo}` : ''} (${x.condicion})`, icono: DADOS.d6, onClick: () => danar({ condicionales: [i] }) });
    });
    menu(e, lista);
  };
  if (motivoSinPermiso(estado, rol, { personajeId: p.id })) return <span className={`tiro quieto ${className}`} title={tituloAtaque(a)}>{children}</span>;
  return (
    <button
      type="button" className={`tiro ${className}`} onClick={clic} onContextMenu={opciones}
      title={`${tituloAtaque(a)}\n\nClic: tirar el daño · clic derecho: crítico${condicionales.length ? ' o daño extra' : ''}`}
      aria-label={`Tirar daño de ${a.objeto.nombre}`}
    >
      {children}
    </button>
  );
}
