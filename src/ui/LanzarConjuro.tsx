// En la Mesa, con la ficha en el mapa y sin nada más que elegir que el espacio y a quién, no se abre: es una tira encima
// de la barra y se lanza con un clic en el objetivo (o al colocar el área). «Más» la convierte en el diálogo.
//
// Diálogo para lanzar un conjuro: el espacio (con los que quedan de cada nivel), lo que hace a ese nivel y a quién.
// Todo lo calcula el dominio (lanzamiento.ts); aquí solo se elige. Si el rasgo es de antes de la automatización,
// sus datos se toman de su ficha del compendio al abrir el diálogo.

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { nivelEfectivo } from '../domain/nivelEfectivo';
import { actorDe } from '../domain/actor';
import { textoPrecio } from '../domain/conjurosPagados';
import { candidatosObjetivo, NOMBRE_AFILIACION, type Afiliacion, type Candidato } from '../domain/hudMesa';
import { reglasMesaDe } from '../domain/reglasMesa';
import { modoVida } from '../domain/vidaToken';
import { Token } from './Token';
import { tipoDano } from '../domain/actor';
import { colorPropioConjuro, DANO } from './glifos';
import { usePedirArea } from './mesa/AreaMesa';
import { pedirObjetivo, retirarPeticion } from './mesa/apuntarMesa';
import { mandoMesa } from './mesa/mandoMesa';
import { probabilidadConjuro } from '../domain/probabilidadConjuro';
import { designaInafectados, saleDeQuienLanza, sinLosSuyos, type Plantilla } from '../domain/areasMesa';
import { cargarCompendio } from '../data/compendio';
import { espaciosDe, opcionesDe, type OpcionLanzamiento } from '../domain/conjuros';
import { espaciosDeObjetos } from '../domain/conjurosObjeto';
import { CasillaEspacios } from './EspaciosConjuro';
import type { EntradaConjuro } from '../domain/compendio';
import { hoja } from '../domain/hoja';
import { areaApunta, bonosDeHoja, contraConjuro, hechizoResuelto, motivoNoLanzar, rayosDeConjuro, reglaAlLanzar, repartirRayos, vistaLanzamiento, type EleccionLanzamiento } from '../domain/lanzamiento';
import { nivelTotal, primerNombre } from '../domain/reglas';
import { costeMetamagias, cuantasMetamagias, metamagiaGratis, metamagiasPara, puntosHechiceria, TIPOS_TRANSMUTABLES, type IdMetamagia } from '../domain/metamagia';
import type { Estado, FormaDeConjuro, HabilidadPj, InvocaDe, Personaje } from '../domain/tipos';
import { piesEntre, textoContra, textoProbabilidad } from '../domain/apuntar';
import { escenaDe } from '../domain/escenas';
import { fichaDeActor } from '../domain/fichas';
import { useCofre } from '../store/cofre';
import { objetivosActuales } from '../store/objetivo';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useChat } from './chatCtx';
import { useEscape } from './Dialogos';
import { UI } from './iconos';
import { CosteConIcono, PreguntaGasto } from './IconoAccion';
import { alcanceDe, textoArea } from '../domain/alcances';
import { conAreaDeEspacio } from '../domain/espacioMayor';
import { textoEnPies } from '../domain/distancias';
import { gastoAPreguntar } from '../domain/economia';
import { Esquinas, Icono } from './piezas';
import { inspiracionAlLanzar } from '../domain/inspiracionMagica';
import { gratisDeDote } from '../domain/conjurosDeDote';
import { alcanceConDotes } from '../domain/pasivasDote';
import { edicionPj } from '../domain/ediciones';
import { conReglaConjuro } from '../domain/efectosConjuro';
import { deIdHabilidadObjeto } from '../domain/habilidadesObjeto';
import { conModo, modosDe } from '../domain/modosConjuro';
import { puedeCambiar, transformadosPor } from '../domain/polimorfar';
import { transformacionDe } from '../domain/transformaciones';
import { rasgosDeInvocador } from '../domain/companeros';
import { invocadaDe, traeCriaturas } from '../domain/invocaciones';
import { ElegirInvocacion } from './ElegirInvocacion';
import { ElegirForma } from './ElegirForma';
import { CartasEleccion, useUltimaEleccion } from './CartasEleccion';
import { Imagen } from './Imagen';

const clave = (o: OpcionLanzamiento) => `${o.dote ? o.dote : o.pacto ? 'p' : o.ritual ? 'r' : o.gratis ? 'g' : o.innato ? 'i' : 'e'}${o.nivel}`;
/** Con tantos, es que vale para toda la party. */
const SIN_LIMITE = 20;

/**
 * Lanzar un conjuro. Con `criatura`, quien lanza es una criatura de la mesa puesta como sombra (lanzadorCriatura.ts):
 * el mismo diálogo y el mismo lanzamiento, con la mesa que la incluye y su propio `lanzar`.
 */
export function DialogoLanzar({ p, h, onCerrar, criatura }: {
  p: Personaje; h: HabilidadPj; onCerrar: () => void;
  criatura?: { estado: Estado; lanzar: (el: EleccionLanzamiento) => { ok: true; texto: string } | { ok: false; motivo: string } };
}) {
  const cofre = useCofre();
  const { rol, lanzarHechizo, cambiarForma } = cofre;
  const estado = criatura?.estado ?? cofre.estado;
  const esDm = rol?.tipo === 'dm';
  const avisar = useAvisar();
  const chat = useChat();
  useEscape(onCerrar);

  // El que lanza un objeto no guarda el texto del conjuro (solo lo que gasta): se lee del compendio
  const deObjeto = !!deIdHabilidadObjeto(h.id);
  const [entrada, setEntrada] = useState<EntradaConjuro | undefined>();
  useEffect(() => {
    if ((h.conjuro?.tipo && !deObjeto) || !h.compendioId) return;
    let vivo = true;
    void cargarCompendio().then((l) => { if (vivo) setEntrada(l.find((x) => x.id === h.compendioId) as EntradaConjuro | undefined); }).catch(() => { /* se lanza con lo que hay en la ficha */ });
    return () => { vivo = false; };
  }, [h.conjuro?.tipo, h.compendioId, deObjeto]);
  const base = useMemo(() => {
    const x = deObjeto && entrada ? { ...h, descripcion: entrada.descripcion } : hechizoResuelto(h, entrada);
    // Los que ya estaban en la ficha, con lo que la app sabe ahora de ellos (efectosConjuro.ts)
    return conReglaConjuro(x, reglaAlLanzar(estado, p, x));
  }, [h, entrada, deObjeto, estado, p]);
  // La forma de lanzarlo, si tiene varias (Agrandar o Reducir…): todo lo demás ya es el de esa forma (modosConjuro.ts).
  // Lo elegido la última vez sale ya marcado
  const claveEl = base.compendioId ?? base.nombre;
  const modos = modosDe(base);
  const [modo, setModo] = useUltimaEleccion(modos.length ? `${claveEl}:forma` : undefined, modos.map((m) => m.nombre));
  const hechizo = useMemo(() => conModo(base, modo), [base, modo]);
  const sinForma = modos.length > 0 && !modo;
  // Otra forma puede ir a otra gente (Agrandar a un aliado, Reducir a un enemigo): los objetivos vuelven a empezar
  const elegirModo = (m: string) => { if (m === modo) return; setModo(m); setMarcados([]); setCriaturas([]); };
  const c = hechizo.conjuro!;

  const extra = useMemo(() => espaciosDeObjetos(estado, p), [estado, p]);
  const opciones = opcionesDe(p, hechizo, extra, edicionPj(estado, p));
  const { niveles: casillas, pacto } = espaciosDe(p, extra, edicionPj(estado, p));
  const [espacio, setEspacio] = useState(() => (opciones[0] ? clave(opciones[0]) : ''));
  const opcion = opciones.find((o) => clave(o) === espacio) ?? opciones[0];
  const nivel = opcion?.nivel ?? c.nivel;

  const [elegido, setElegido] = useUltimaEleccion(c.elige ? `${claveEl}:${modo ?? ''}:${c.elige.titulo}` : undefined, c.elige?.opciones ?? []);
  // Metamagia (metamagia.ts): chips discretos, solo los que valen aquí; Gemelo admite un objetivo más
  const [meta, setMeta] = useState<IdMetamagia[]>([]);
  const [transmutarA, setTransmutarA] = useState<string | undefined>();
  // Magical Inspiration del bardo (inspiracionMagica.ts): el dado que lleva, para uno de los objetivos
  const inspira = criatura || hechizo.conjuro?.repite ? null : inspiracionAlLanzar(p, hechizo);
  const [conInspira, setConInspira] = useState(false);
  const metas = criatura ? [] : metamagiasPara(estado, p, hechizo, c.nivel ? nivel : 0);
  const puntos = metas.length ? puntosHechiceria(p)?.q ?? 0 : 0;
  const gratis = metas.length > 0 && metamagiaGratis(estado, p), caben = metas.length ? cuantasMetamagias(estado, p) : 1;
  const costeDeMetas = (ids: IdMetamagia[]) => costeMetamagias(metas.filter((m) => ids.includes(m.id)).map((m) => m.coste), gratis);
  const gastados = costeDeMetas(meta);
  /** Las opciones que quedarían puestas al pulsar esa: una por conjuro (dos con Sorcery Incarnate) y Potenciado, que se suma. */
  const conMeta = (xs: IdMetamagia[], id: IdMetamagia): IdMetamagia[] => (id === 'potenciado' ? [...xs, id]
    : [...xs.filter((x) => x === 'potenciado'), ...xs.filter((x) => x !== 'potenciado').slice(caben > 1 ? 1 - caben : xs.length), id]);
  const alternarMeta = (id: IdMetamagia) => setMeta((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : conMeta(xs, id)));
  // Con Split Enchantment o Empowered Transmutation preparados, un nivel más (nivelEfectivo.ts)
  const cuenta = nivelEfectivo(p, hechizo, nivel, !!opcion && !opcion.ritual && !opcion.gratis && !opcion.dote);
  const vista0 = vistaLanzamiento(estado, p, gratisDeDote(hechizo, opcion?.gratis), cuenta, elegido);
  const vista = meta.includes('gemelo') ? { ...vista0, maximo: vista0.maximo + 1 } : vista0;
  const { tipo: tipoObjetivo, excluyeLanzador } = vista.objetivos;
  const [marcados, setMarcados] = useState<string[]>([]);
  // Las demás criaturas elegidas (y, contra enemigos, cualquiera): lanzamiento.ts, `criaturas`
  const [criaturas, setCriaturas] = useState<string[]>([]);
  /** Rayos, haces y dardos: a quién va cada uno, en el orden en que se han tocado. Vacío, se reparten solos. */
  const [rayos, setRayos] = useState<string[]>([]);
  /** Lo elegido lo ha puesto la app (el único enemigo): el primer toque manda y no lo quita. */
  const [solo, setSolo] = useState(false);
  const [gastaSi, setGastaSi] = useState(true);
  // El área, si el alcance no la dice ya entre paréntesis («Personal (cono de 15 pies)»)
  const area = hechizo.conjuro?.alcance?.includes('(') ? undefined : conAreaDeEspacio(hechizo.nombre, alcanceDe(hechizo.conjuro, hechizo.descripcion), cuenta).area;

  const enZona = tipoObjetivo === 'punto';
  // Un conjuro de área en el tablero: la plantilla se pone en el mapa y marca sola a quien pilla (mesa/AreaMesa.tsx)
  const alc = alcanceConDotes(p, edicionPj(estado, p), hechizo, conAreaDeEspacio(hechizo.nombre, alcanceDe(hechizo.conjuro, hechizo.descripcion), cuenta), opcion?.gratis);
  const pedirArea = usePedirArea();
  // Contra enemigos, solo si el área es a quién apunta (no la luz de Producir llama ni el estallido de una hoja)
  // A aliados, una esfera o un cilindro a distancia (Curar heridas en masa): marca a los que pilla, hasta su límite
  const areaAliados = tipoObjetivo === 'aliado' && alc.tipo === 'distancia' && (alc.area?.forma === 'esfera' || alc.area?.forma === 'cilindro');
  const conPlantilla = !!alc.area && !!pedirArea && (enZona || (tipoObjetivo === 'enemigo' && areaApunta(alc.area)) || areaAliados);
  const [colocando, setColocando] = useState(false);
  /** Dónde ha quedado la plantilla: si el conjuro dura, se queda ahí en el mapa. */
  const [puesta, setPuesta] = useState<{ escenaId: string; plantilla: Plantilla } | null>(null);
  // Una emanación alrededor de quien lanza (Guardianes espirituales) va con él; el suelo que deja un temblor, no
  const dura = !!hechizo.conjuro?.duracion || !!hechizo.conjuro?.concentracion;
  const sigue = dura && alc.tipo === 'personal' && !!alc.area && !saleDeQuienLanza(alc.area, true);
  const soloContrarios = designaInafectados(hechizo.descripcion);
  // En una zona, la party también: si hace daño o pide salvación (Enmarañar, Patrón hipnótico), le llega como a cualquiera
  const elegibles = tipoObjetivo === 'aliado' || (enZona && (!!hechizo.tiradas?.some((t) => t.tipo === 'dano') || !!hechizo.salvacion));
  const contraEnemigos = tipoObjetivo === 'enemigo';
  const limite = enZona || (conPlantilla && !areaAliados) ? Infinity : vista.maximo;
  // En el tablero: a cuántos pies está cada uno y hasta dónde llega el conjuro (se avisa, no se impide)
  const escenaId = pedirArea ? escenaDe(estado, p.id)?.id : undefined;
  const miFicha = escenaId ? fichaDeActor(estado, escenaId, (h.conjuro?.repite?.desde && invocadaDe(estado, h.conjuro.repite.efectoId)) || p.id) : undefined;
  const piesDe = (id: string): number | undefined => {
    const f = miFicha && id !== p.id ? fichaDeActor(estado, escenaId!, id) : undefined;
    return miFicha && f ? piesEntre(estado, miFicha, f) : undefined;
  };
  const distante = meta.includes('distante');
  const llega = alc.tipo === 'toque' ? (distante ? 30 : alc.pies ?? 5) : alc.tipo === 'distancia' && alc.pies ? alc.pies * (distante ? 2 : 1) : undefined;
  // Quién puede ser objetivo: la party y las criaturas del combate o de su escena (en una zona, solo la party)
  /**
   * ¿Sabe quien lanza que esta criatura está ahí? Un jugador no ve la que tiene la ficha en la niebla, a oscuras o
   * escondida: no se le ofrece ni se le cuenta, aunque el área le dé igual (la dueña, 2026-12-25). El Máster, todas.
   */
  const laVe = (id: string) => {
    if (esDm || estado.personajes.some((q) => q.id === id) || !escenaId || !fichaDeActor(estado, escenaId, id)) return true;
    const vistas = mandoMesa()?.fichas();
    return !vistas || vistas.some((v) => v.ficha.actorId === id);
  };
  const candidatos = useMemo(() => {
    // La criatura que lanza sale una vez (como sombra), no también como criatura
    const todos = candidatosObjetivo(estado, p.id, esDm).filter((c) => (!enZona || c.esPersonaje || conPlantilla) && !(criatura && !c.esPersonaje && c.id === p.id) && laVe(c.id));
    // Contra enemigos, primero los enemigos
    // Con las fichas en el mapa, en cada grupo primero los que están en pie y más cerca
    const orden = (c: Candidato) => (actorDe(estado, c.id)?.caido ? 1e6 : 0) + (piesDe(c.id) ?? 1e5);
    return (contraEnemigos ? [...todos].reverse() : todos).map((c, i) => ({ c, i, o: orden(c) })).sort((a, b) => (a.c.afiliacion === b.c.afiliacion ? a.o - b.o : 0) || a.i - b.i).map((x) => x.c);
  }, [estado, p.id, esDm, enZona, contraEnemigos, conPlantilla]); // eslint-disable-line react-hooks/exhaustive-deps
  const elegidos = [...marcados, ...criaturas];
  /** Los elegidos que se le enseñan: la criatura que no ve recibe el área, pero no se cuenta. */
  const vistosElegidos = elegidos.filter(laVe);
  const nRayos = contraEnemigos && !conPlantilla ? rayosDeConjuro(hechizo, cuenta, nivelTotal(p)) : 0;
  const reparto = nRayos ? repartirRayos(nRayos, criaturas, rayos) : [];
  const suyos = (id: string) => reparto.filter((x) => x === id).length;
  // Sale ya marcado a quien se apunta: los objetivos marcados en el mapa (T); si no, el único enemigo que hay o, en un
  // conjuro que ayuda, uno mismo. Una vez por tipo de objetivo: luego manda lo que se elija
  useEffect(() => {
    if (conPlantilla || (tipoObjetivo !== 'enemigo' && tipoObjetivo !== 'aliado')) return;
    const apuntados = objetivosActuales().flatMap((id) => candidatos.find((c) => c.id === id) ?? []);
    if (tipoObjetivo === 'enemigo') {
      const enPie = candidatos.filter((c) => c.afiliacion === 'enemigo' && !actorDe(estado, c.id)?.caido);
      const a = apuntados.filter((c) => c.id !== p.id && c.afiliacion !== 'party' && c.afiliacion !== 'aliado').map((c) => c.id);
      const ids = a.length ? a.slice(0, vista.maximo) : enPie.length === 1 ? [enPie[0].id] : [];
      setCriaturas((x) => (x.length ? x : ids));
      if (!a.length && ids.length) setSolo(true);
      return;
    }
    const a = apuntados.filter((c) => (c.afiliacion === 'party' || c.afiliacion === 'aliado') && !(excluyeLanzador && c.id === p.id)).slice(0, vista.maximo);
    if (a.length) {
      setMarcados((x) => (x.length ? x : a.filter((c) => c.esPersonaje).map((c) => c.id)));
      setCriaturas((x) => (x.length ? x : a.filter((c) => !c.esPersonaje).map((c) => c.id)));
    } else if (!excluyeLanzador) setMarcados((x) => (x.length ? x : [p.id]));
  }, [tipoObjetivo, excluyeLanzador, conPlantilla, p.id, modo]); // eslint-disable-line react-hooks/exhaustive-deps
  // Un personaje en un conjuro que ayuda (o en una zona) va a `objetivos`; lo demás, a `criaturas`
  const vaAObjetivos = (c: Candidato) => c.esPersonaje && !contraEnemigos;
  const alternar = (c: Candidato) => {
    const poner = vaAObjetivos(c) ? setMarcados : setCriaturas;
    const quitarOtro = vaAObjetivos(c) ? setCriaturas : setMarcados;
    setSolo(false); setRayos([]);
    if (elegidos.includes(c.id)) { poner((m) => m.filter((x) => x !== c.id)); return; }
    if (elegidos.length < limite) { poner((m) => [...m, c.id]); return; }
    // Con un solo objetivo, tocar otro lo cambia
    if (limite === 1) { quitarOtro([]); poner([c.id]); }
  };

  // Polimorfar y los suyos: en qué se convierte cada uno (polimorfar.ts). Uno mismo y los suyos se dejan, salvo que se diga
  const tr = transformacionDe(hechizo);
  const [formas, setFormas] = useState<Record<string, FormaDeConjuro>>({});
  const [voluntad, setVoluntad] = useState<Record<string, boolean>>({});
  const transformados = tipoObjetivo === 'yo' ? [p.id] : elegidos;
  const seDeja = (id: string) => id === p.id || (voluntad[id] ?? candidatos.some((x) => x.id === id && (x.afiliacion === 'party' || x.afiliacion === 'aliado')));
  const voluntarios = tr && hechizo.salvacion ? transformados.filter(seDeja) : [];
  // Si ya lo mantiene (Cambio de forma, Formas animales), con una acción se cambia de forma sin gastar otro espacio
  const mantiene = tr && puedeCambiar(tr) && !criatura ? transformadosPor(estado, p.id, tr) : [];
  const [cambiando, setCambiando] = useState(mantiene.length > 0 && !opciones.length);
  const suForma = Object.fromEntries(transformados.flatMap((id) => (formas[id] ? [[id, formas[id]]] : [])));

  // El Agotamiento resta a sus tiradas, no al modificador que presta a la criatura
  const bonosInv = bonosDeHoja(hoja(estado, p), hechizo);
  const colorArea = (() => {
    const propio = colorPropioConjuro(hechizo.nombre);
    if (propio) return propio;
    const t = hechizo.tiradas?.find((x) => x.tipo === 'dano')?.etiqueta;
    // Una curación en área (Curar heridas en masa), verde
    if (!t && hechizo.tiradas?.some((x) => x.tipo === 'curacion')) return '#5fd17a';
    return (t && DANO[tipoDano(t) ?? '']?.color) || '#e9a64a';
  })();
  // Convocar bestia y los suyos: qué criatura trae (invocaciones.ts)
  const invoca = !criatura && !hechizo.conjuro?.repite && traeCriaturas(hechizo.nombre, edicionPj(estado, p));
  const [traida, setTraida] = useState<InvocaDe | null>(null);
  const eleccion = {
    ...(invoca && traida ? { invoca: traida } : {}),
    lanzadorId: p.id, hechizo: base, ...(modo && modos.length ? { modo } : {}), nivel, pacto: opcion?.pacto, ritual: opcion?.ritual, ...(opcion?.gratis ? { gratis: true } : {}), ...(opcion?.dote ? { dote: opcion.dote } : {}),
    objetivos: elegibles ? marcados : [], ...(criaturas.length && (tipoObjetivo === 'aliado' || contraEnemigos || enZona) ? { criaturas } : {}), elegido,
    ...(puesta ? { area: { ...puesta, color: colorArea, ...(sigue ? { sigue: true } : {}) } } : {}),
    ...(tr ? { formas: suForma, ...(voluntarios.length ? { voluntarios } : {}) } : {}),
    ...(nRayos && rayos.length ? { rayos } : {}), ...(meta.length ? { metamagia: meta } : {}), ...(meta.includes('transmutado') && transmutarA ? { transmutarA } : {}),
    ...(inspira && conInspira ? { inspiracion: true } : {}),
  };

  // ---- La tira: lanzar desde el mapa, sin ventana ----
  // Lo que pide elegir algo más (una forma, un tipo, en qué se convierte) y quien no tiene ficha a la vista van al diálogo
  const [entero, setEntero] = useState(false);
  const enMapa = !!miFicha && !!mandoMesa()?.fichas().some((v) => v.ficha.actorId === p.id);
  const enTira = enMapa && !entero && !modos.length && !c.elige && !tr && !invoca && !(enZona && !conPlantilla && elegibles);

  // Poner la plantilla: el diálogo se esconde, el tablero la deja colocar y vuelve con quien ha quedado dentro marcado.
  // `alAbrir`: la de nada más elegir el conjuro (como en BG3); si se cancela (Esc o clic derecho), no se lanza nada.
  // Desde el botón «Colocar el área en el mapa», cancelar solo vuelve al diálogo
  const pidiendo = useRef<AbortController | null>(null), abierto = useRef(true);
  // Si se abre otro conjuro mientras se coloca, su área se va con él (y cancelarla no cierra el nuevo). El aplazo es por el montaje doble de desarrollo
  useEffect(() => { abierto.current = true; return () => { abierto.current = false; setTimeout(() => { if (!abierto.current) pidiendo.current?.abort(); }); }; }, []);
  const ponerArea = async (alAbrir = false) => {
    if (!pedirArea || !alc.area) return;
    setColocando(true);
    pidiendo.current = new AbortController();
    const r = await pedirArea({
      senal: pidiendo.current.signal,
      nombre: hechizo.nombre, area: alc.area, personal: alc.tipo === 'personal', lanzadorId: p.id, color: colorArea,
      ...(soloContrarios ? { soloContrarios: true } : {}),
      ...(alc.tipo === 'distancia' && alc.pies ? { alcancePies: alc.pies } : {}),
    });
    if (!abierto.current) return;
    setColocando(false);
    if (!r) { if (alAbrir) onCerrar(); return; }
    // Guardianes espirituales: los suyos quedan fuera desde el principio (tampoco tiran ni reciben nada al lanzarlo)
    const ids = soloContrarios ? sinLosSuyos(estado, p.id, r.ids) : r.ids;
    setPuesta({ escenaId: r.escenaId, plantilla: r.plantilla });
    const pjs = ids.filter((id) => estado.personajes.some((q) => q.id === id));
    if (contraEnemigos) { setMarcados([]); setCriaturas(ids); return; }
    // A aliados, primero la party y hasta su límite (Curar heridas en masa: seis); el resto se puede cambiar a mano
    const otros = ids.filter((id) => !pjs.includes(id));
    const caben = areaAliados ? [...pjs, ...otros].slice(0, vista.maximo) : [...pjs, ...otros];
    setMarcados(pjs.filter((id) => caben.includes(id))); setCriaturas(otros.filter((id) => caben.includes(id)));
  };
  // La primera vez, nada más abrir: directo a ponerla (como en BG3)
  const yaPuesta = useRef(false);
  useEffect(() => {
    if (!conPlantilla || yaPuesta.current) return;
    yaPuesta.current = true;
    void ponerArea(true);
  }, [conPlantilla]); // eslint-disable-line react-hooks/exhaustive-deps
  const motivo = motivoNoLanzar(estado, eleccion);
  const esAtaque = !!hechizo.tiradas?.some((t) => t.tipo === 'ataque');
  // Lo que cambia la tirada según a quién va, antes de lanzar (como en la ficha de un arma)
  const contra = esAtaque && contraEnemigos && elegidos.length === 1 ? contraConjuro(estado, p.id, elegidos[0], hechizo) : null;
  const textoDeContra = contra ? [textoContra(contra), contra.cobertura ? `+${contra.cobertura} a su CA por cobertura` : ''].filter(Boolean).join(' · ') : '';
  const lejos = llega === undefined ? [] : elegidos.filter((id) => (piesDe(id) ?? 0) > llega);

  const gasto = gastoAPreguntar(estado, p.id, hechizo.id);
  const lanzar = (el: EleccionLanzamiento = eleccion) => {
    const r = criatura ? criatura.lanzar(el) : lanzarHechizo(el, gasto && !gastaSi ? { sinGasto: true } : {});
    if (!r.ok) { avisar(r.motivo, true); return; }
    // En el tablero, los pasos de un ataque (¿impacta?, el daño, aplicarlo) salen encima de la barra: no hace falta el registro
    if (!(pedirArea && esAtaque)) chat.ensenar();
    avisar(r.texto);
    onCerrar();
  };

  // En el mapa: un clic en alguien lo elige y, con el último que cabe, se lanza. Esc o el clic derecho lo dejan
  const pideClic = enTira && !colocando && !puesta && !conPlantilla && (contraEnemigos || tipoObjetivo === 'aliado' || tipoObjetivo === 'yo');
  const pulsarFicha = (id: string) => {
    if (tipoObjetivo === 'yo') { if (motivo) avisar(motivo, true); else lanzar(); return; }
    const cand = candidatos.find((x) => x.id === id);
    if (!cand) return;
    if (llega !== undefined && (piesDe(id) ?? 0) > llega) { avisar(`${actorDe(estado, id)?.nombre} está a ${piesDe(id)} pies: ${hechizo.nombre} llega a ${llega}`, true); return; }
    // Rayos, haces y dardos: cada toque manda uno, también al mismo; con el último se lanza
    if (nRayos) {
      const van = [...rayos, id].slice(0, nRayos), quienes = [...new Set(van)];
      if (van.length < nRayos) { setSolo(false); setRayos(van); setMarcados([]); setCriaturas(quienes); return; }
      const el = { ...eleccion, objetivos: [], criaturas: quienes, rayos: van }, no = motivoNoLanzar(estado, el);
      if (no) avisar(no, true); else lanzar(el);
      return;
    }
    // Con varios, tocar a uno ya elegido lo quita, salvo si lo había puesto la app; con uno solo, el clic es a quién va
    if (limite > 1 && elegidos.includes(id) && !solo) { alternar(cand); return; }
    const ids = limite === 1 || solo ? [id] : [...elegidos, id];
    setSolo(false);
    const pjs = ids.filter((x) => candidatos.some((y) => y.id === x && vaAObjetivos(y)));
    const otros = ids.filter((x) => !pjs.includes(x));
    if (ids.length < limite) { setMarcados(pjs); setCriaturas(otros); return; }
    const { criaturas: _c, ...sin } = eleccion;
    const el = { ...sin, objetivos: pjs, ...(otros.length ? { criaturas: otros } : {}) };
    const no = motivoNoLanzar(estado, el);
    if (no) { avisar(no, true); return; }
    lanzar(el);
  };
  // Lanzar (o Intro) sin haber elegido a nadie gastaba el espacio para nada: se avisa una vez. A la segunda, se lanza
  // (contra un objeto, o contra alguien que no está en el mapa)
  const avisadoSinNadie = useRef(false);
  const lanzarElegidos = () => {
    if (pideClic && tipoObjetivo !== 'yo' && !elegidos.length && !avisadoSinNadie.current) {
      avisadoSinNadie.current = true;
      avisar('No has elegido a nadie. Vuelve a pulsar Lanzar para lanzarlo así', true);
      return;
    }
    lanzar();
  };
  const vivo = useRef({ pulsarFicha, onCerrar, lanzarElegidos, motivo });
  vivo.current = { pulsarFicha, onCerrar, lanzarElegidos, motivo };
  const dueno = `conjuro:${p.id}:${h.id}`;
  useEffect(() => {
    if (!pideClic || !escenaId) { retirarPeticion(dueno); return; }
    pedirObjetivo({
      dueno, atacanteId: p.id, escenaId, texto: '', varios: { elegidos, ...(nRayos ? { cuantos: suyos } : {}) }, conmigo: tipoObjetivo === 'yo' || (tipoObjetivo === 'aliado' && !excluyeLanzador),
      elegir: (id) => vivo.current.pulsarFicha(id), alDejar: () => vivo.current.onCerrar(),
      llega: (id) => (tipoObjetivo === 'yo' ? id === p.id : candidatos.some((x) => x.id === id) && (llega === undefined || (piesDe(id) ?? 0) <= llega)),
      ...(contraEnemigos ? { rotulo: (id: string) => {
        const pr = probabilidadConjuro(estado, p, id, hechizo, { esDm });
        return pr ? `${textoProbabilidad(pr.p)}${pr.tipo === 'salvacion' ? '\nfalla' : ''}` : undefined;
      } } : {}),
    });
  }, [pideClic, escenaId, dueno, estado, hechizo, elegidos.join(), reparto.join(), llega, limite, candidatos]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => retirarPeticion(dueno), [dueno]);
  // El área ya puesta desde la tira: se lanza con quien ha quedado dentro. Si algo lo impide, la tira lo dice
  const alPoner = useRef(false);
  useEffect(() => {
    if (!enTira || !puesta || alPoner.current) return;
    alPoner.current = true;
    if (!motivo) lanzar();
  }, [enTira, puesta]); // eslint-disable-line react-hooks/exhaustive-deps
  // Intro lanza con lo elegido (y no termina el turno, que es lo que hace sin la tira)
  useEffect(() => {
    if (!enTira || colocando) return;
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.key !== 'Enter' || (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.closest('.lz-tira')))) return;
      e.preventDefault(); e.stopPropagation();
      if (vivo.current.motivo) avisar(vivo.current.motivo, true); else vivo.current.lanzarElegidos();
    };
    window.addEventListener('keydown', f, true);
    return () => window.removeEventListener('keydown', f, true);
  }, [enTira, colocando, avisar]);

  const cambiar = () => {
    const ids = mantiene.map((x) => x.id);
    const m = cambiarForma(p.id, Object.fromEntries(ids.flatMap((id) => (formas[id] ? [[id, formas[id]]] : []))), gasto && !gastaSi ? { sinGasto: true } : {});
    if (m) { avisar(m, true); return; }
    chat.ensenar();
    onCerrar();
  };

  const estadoPv = (q: Personaje) => { const hq = hoja(estado, q); return `${hq.pvActual}/${hq.pvMax.total} PV · CA ${hq.ca.total}`; };
  const vidaDe = (esPersonaje: boolean) => modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm, esPersonaje });
  const grupos = (['party', 'aliado', 'neutral', 'enemigo'] as Afiliacion[])
    .map((af) => ({ af, lista: candidatos.filter((c) => c.afiliacion === af) }))
    .filter((g) => g.lista.length);
  if (contraEnemigos) grupos.reverse();
  const NOMBRE_GRUPO: Record<Afiliacion, string> = { party: 'La party', aliado: 'Aliados', neutral: 'Neutrales', enemigo: 'Enemigos' };

  const espacios = (c.nivel > 0 || c.innato) && opcion && (
    <div className="lz-espacios" role="radiogroup" aria-label="Espacio de conjuro">
      {opciones.filter((o) => o.ritual || o.innato || o.gratis || o.dote).map((o) => (
        <button key={clave(o)} type="button" role="radio" aria-checked={clave(o) === clave(opcion)} className={`lz-sin ${o.gratis || o.dote ? 'gratis' : ''} ${clave(o) === clave(opcion) ? 'on' : ''}`} onClick={() => setEspacio(clave(o))}>
          <b>{o.dote ? (o.dote === 'marca' ? 'Marca' : o.dote === 'psionica' ? 'Psiónica' : 'Ritual rápido') : o.ritual ? 'Ritual' : o.gratis ? 'Gratis' : o.usos || o.pago ? `Nivel ${o.nivel}` : '✦'}</b>
          <small>{o.pago ? `Gasta ${textoPrecio(o.pago.reserva, o.pago.cuesta, o.pago.foco)} (quedan ${o.pago.quedan})` : o.dote === 'psionica' ? `Gasta ${textoPrecio('hechiceria', o.nivel)}` : o.dote ? (o.dote === 'marca' ? `Su espacio · nivel ${o.nivel}` : 'Sin espacio · tiempo normal') : o.ritual ? 'Sin espacio · +10 min' : o.usos ? `Gasta ${o.usos} de ${o.libres}` : Number.isFinite(o.libres) ? `${o.libres} ${o.libres === 1 ? 'uso' : 'usos'}${o.gratis ? ' sin espacio' : ''}` : 'A voluntad'}</small>
        </button>
      ))}
      {/* Los espacios, como en la ficha: cada nivel que alcanza es una casilla; las agotadas no se eligen */}
      {casillas.filter((n) => n.nivel >= c.nivel && !c.innato).map((n) => {
        const o = opciones.find((x) => !x.pacto && !x.ritual && !x.dote && !x.gratis && !x.innato && x.nivel === n.nivel);
        return (
          <CasillaEspacios
            key={`e${n.nivel}`} nivel={n.nivel} max={n.max} usados={n.usados} extra={n.extra} nombre={`Nivel ${n.nivel}`}
            elegida={!!o && clave(o) === clave(opcion)} onElegir={() => { if (o) setEspacio(clave(o)); }}
          />
        );
      })}
      {pacto && pacto.nivel >= c.nivel && !c.innato && (() => {
        const o = opciones.find((x) => x.pacto);
        return <CasillaEspacios nivel={pacto.nivel} max={pacto.max} usados={pacto.usados} tono="pacto" nombre={`Magia del pacto, nivel ${pacto.nivel}`} elegida={!!o && clave(o) === clave(opcion)} onElegir={() => { if (o) setEspacio(clave(o)); }} />;
      })()}
    </div>
  );
  const inspiracion = inspira && (
    <div className="lz-meta" role="group" aria-label="Inspiración bárdica">
      <button type="button" className={`lz-meta-chip ${conInspira ? 'on' : ''}`} aria-pressed={conInspira} title="Gasta la Inspiración bárdica que llevas: su dado se suma a uno de los objetivos" onClick={() => setConInspira(!conInspira)}>
        Inspiración<b>+1d{inspira.caras}</b>
      </button>
    </div>
  );
  const metamagia = metas.length > 0 && (
    <div className="lz-meta" role="group" aria-label="Metamagia">
      <span className="lz-meta-pts" title={gratis ? 'Puntos de hechicería; este turno, una opción es gratis' : 'Puntos de hechicería'}>{puntos - gastados}<small>/{puntos}</small></span>
      {metas.map((m) => {
        const on = meta.includes(m.id);
        return (
          <button key={m.id} type="button" className={`lz-meta-chip ${on ? 'on' : ''}`} aria-pressed={on} title={m.titulo}
            disabled={!on && costeDeMetas(conMeta(meta, m.id)) > puntos}
            onClick={() => alternarMeta(m.id)}>
            {m.nombre}<b>{m.coste}</b>
          </button>
        );
      })}
      {meta.includes('transmutado') && (
        <select className="lz-meta-tipo" aria-label="Tipo de daño nuevo" value={transmutarA ?? ''} onChange={(e) => setTransmutarA(e.target.value || undefined)}>
          <option value="">¿a qué tipo?</option>
          {TIPOS_TRANSMUTABLES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      )}
    </div>
  );
  const mesaTv = document.querySelector('.mesa-tv');
  if (enTira && mesaTv) {
    const cuenta = (contraEnemigos || tipoObjetivo === 'aliado') && !conPlantilla && vista.maximo > 1 && vista.maximo < SIN_LIMITE;
    const que = colocando || conPlantilla ? 'Coloca el área en el mapa' : tipoObjetivo === 'yo' ? 'Sobre ti' : enZona ? 'Lánzalo' : nRayos ? (rayos.length || !elegidos.length ? 'Cada toque manda uno; puedes repetir' : `Todos a ${elegidos.length === 1 ? actorDe(estado, elegidos[0])?.nombre : 'los marcados'}, o toca a quién va cada uno`) : cuenta ? `Elige hasta ${vista.maximo} en el mapa` : 'Elige a quién en el mapa';
    const avisos = [
      ...(lejos.length ? [`${lejos.map((id) => actorDe(estado, id)?.nombre).join(', ')}: fuera de alcance (llega a ${llega} pies)`] : []),
      ...(vista.termina ? [`Dejará de concentrarse en ${vista.termina}`] : []),
    ];
    return createPortal(
      <section role="dialog" aria-label={hechizo.nombre} className="lz-tira">
        <span className="lz-tira-ic" aria-hidden="true"><Imagen src={hechizo.iconoUrl} alt="" siFalla={<Icono d={UI.rayo} size={22} />} /></span>
        <div className="lz-tira-que">
          <b>{hechizo.nombre}{cuenta && <span className="lz-tira-n" aria-label={nRayos ? `${rayos.length} de ${nRayos} mandados` : `${elegidos.length} de ${vista.maximo} elegidos`}>{nRayos ? `${rayos.length}/${nRayos}` : `${elegidos.length}/${vista.maximo}`}</span>}</b>
          <small>{[que, ...vista.lineas].join(' · ')}</small>
          {avisos.map((x) => <small key={x} className="lz-tira-aviso">{x}</small>)}
          {textoDeContra && <small className="lz-contra">{textoDeContra}</small>}
        </div>
        {espacios}
        {metamagia}
        {inspiracion}
        {gasto && <PreguntaGasto recurso={gasto} si={gastaSi} onCambiar={setGastaSi} />}
        <div className="lz-tira-bot">
          {!colocando && (conPlantilla
            ? <button type="button" className="btn sec peq" onClick={() => { alPoner.current = false; setPuesta(null); void ponerArea(); }}>Colocar</button> : null)}
          {!colocando && <button type="button" className="btn pri peq" disabled={!!motivo} title={motivo ?? 'Lanzar (Intro)'} onClick={lanzarElegidos}>Lanzar</button>}
          {!colocando && <button type="button" className="btn sec peq" title="Ver el conjuro entero y elegir en una lista" onClick={() => setEntero(true)}>Más</button>}
          <button type="button" className="ibtn" aria-label="Dejarlo" title="Dejarlo (Esc)" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </div>
      </section>, mesaTv);
  }

  // Mientras se coloca la plantilla, el diálogo no tapa el mapa (su estado sigue aquí)
  if (colocando) return null;

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="lz-t" className={`panel lz ${tr ? 'fs' : ''}`}>
        <Esquinas />
        <header className="lz-cab">
          <span className="lz-ic" aria-hidden="true"><Imagen src={hechizo.iconoUrl} alt="" siFalla={<Icono d={UI.rayo} size={26} />} /></span>
          <div>
            <h2 id="lz-t">{hechizo.nombre}</h2>
            <small>
              {!c.nivel && !c.equipo && 'Truco · '}{hechizo.coste ? <CosteConIcono coste={hechizo.coste} /> : c.nivel ? `Nivel ${c.nivel}` : null}
              {c.alcance && ` · ${textoEnPies(c.alcance)}`}{area && ` · ${textoArea(area)}`}
            </small>
          </div>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>

        {mantiene.length > 0 && tr && (
          <div className="ef-activa">
            <p>Lo mantienes: {mantiene.map((x) => `${primerNombre(actorDe(estado, x.id)?.nombre ?? '')} es ${x.efecto.forma!.ficha.nombre}`).join(', ')}.</p>
            {opciones.length > 0 && <button type="button" className={`btn ${cambiando ? 'sec' : 'pri'} peq`} aria-pressed={cambiando} onClick={() => { setCambiando(!cambiando); setFormas({}); }}>
              {cambiando ? 'Lanzarlo de nuevo' : 'Cambiar de forma (sin gastar espacio)'}
            </button>}
          </div>
        )}
        {cambiando && tr && <ElegirForma cambia estado={estado} t={tr} objetivos={mantiene.map((x) => x.id)} formas={formas} onFormas={setFormas} />}

        {!cambiando && <>
        {modos.length > 0 && (
          <CartasEleccion titulo="Cómo lanzarlo" conTexto opciones={modos.map((m) => ({ valor: m.nombre, texto: m.texto }))} valor={modo} onElegir={elegirModo} />
        )}

        {(c.nivel > 0 || c.innato) && opcion && (
          <div className="lz-bloque">
            <h3>{c.innato ? (hechizo.fuente?.tipo === 'objeto' ? hechizo.fuente.nombre : 'Innato') : 'Espacio'}</h3>
            {espacios}
          </div>
        )}

        {metamagia}
        {inspiracion}

        {c.elige && (
          <CartasEleccion titulo={c.elige.titulo} opciones={c.elige.opciones.map((o) => ({ valor: o }))} valor={elegido} onElegir={setElegido} />
        )}

        {/* Hasta elegir la forma, lo que hace y a quién va no se saben (Agrandar va a un aliado; Reducir, a un enemigo) */}
        {sinForma && <p className="lz-sinforma">Elige cómo lanzarlo para ver lo que hace y a quién puede ir.</p>}

        {!sinForma && (vista.lineas.length > 0 || vista.efecto) && (
          <ul className="lz-hace" aria-label="Lo que hace a este nivel">
            {vista.lineas.map((l) => <li key={l}>{l}</li>)}
            {vista.efecto && <li className="efecto">{vista.efecto}</li>}
            {vista.pasivas?.map((x) => <li key={x} className="pasiva">{x}</li>)}
          </ul>
        )}

        {!sinForma && !(invoca && tipoObjetivo === 'yo') && <div className="lz-bloque">
          <h3>
            {tipoObjetivo === 'aliado' || contraEnemigos ? `Objetivos${vista.maximo >= SIN_LIMITE ? '' : ` (${elegidos.length}/${vista.maximo})`}`
              : enZona ? 'Zona' : tipoObjetivo === 'yo' ? 'Objetivo' : 'Objetivos'}
          </h3>
          {tipoObjetivo === 'yo' && <p>{primerNombre(p.nombre)}: solo sobre sí.</p>}
          {contraEnemigos && <p>Hasta {vista.maximo} {vista.maximo === 1 ? 'criatura' : 'criaturas'}. Marca a quién: {hechizo.conjuro?.concentracion || hechizo.conjuro?.efecto ? 'llevará su efecto sobre el token. ' : ''}La tarjeta deja el resultado y la CD.</p>}
          {enZona && !conPlantilla && <p>{elegibles ? 'Marca a los aliados atrapados: tirarán su salvación y recibirán el daño. A los demás los aplica la mesa.' : 'Afecta a quien esté dentro: lo aplica la mesa.'}</p>}
          {conPlantilla && (
            <div className="lz-area">
              <p>{vistosElegidos.length ? `Dentro del área: ${vistosElegidos.length}. Cada uno tirará su salvación al lanzarlo y recibirá lo que le toque.` : 'Nadie dentro del área todavía.'}</p>
              <button type="button" className="btn sec peq" onClick={() => void ponerArea()}>Colocar el área en el mapa</button>
            </div>
          )}
          {(elegibles || contraEnemigos || conPlantilla) && (
            <div className="lz-objs" role="group" aria-label="Objetivos">
              {grupos.map((g) => (
                <div key={g.af} className="lz-grupo">
                  <span>{NOMBRE_GRUPO[g.af]}</span>
                  <div className="lz-fila">
                    {g.lista.map((c) => {
                      const a = actorDe(estado, c.id);
                      if (!a) return null;
                      const q = c.esPersonaje ? estado.personajes.find((x) => x.id === c.id) : undefined;
                      const on = elegidos.includes(c.id);
                      const prohibido = tipoObjetivo === 'aliado' && !!excluyeLanzador && c.id === p.id;
                      const pies = piesDe(c.id);
                      const lleno = !on && elegidos.length >= limite && limite !== 1;
                      return (
                        <button key={c.id} type="button" role="checkbox" aria-checked={on} disabled={prohibido || lleno}
                          className={`lz-obj ${c.afiliacion} ${on ? 'on' : ''}`} onClick={() => alternar(c)}
                          aria-label={`${a.nombre} · ${NOMBRE_AFILIACION[c.afiliacion]}${q ? ` · ${estadoPv(q)}` : ''}`}>
                          <span className="lz-obj-token">
                            <Token nombre={a.nombre} token={a.tokenUrl} color={q?.color} tam={56} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                              modoVida={vidaDe(c.esPersonaje)} bando={c.afiliacion} caido={a.caido} seleccionado={on} />
                            <i className="lz-obj-sello" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></i>
                          </span>
                          <b>{c.id === p.id ? `${primerNombre(a.nombre)} (tú)` : c.esPersonaje ? primerNombre(a.nombre) : a.nombre}{suyos(c.id) > 0 && ` ×${suyos(c.id)}`}</b>
                          {q ? <small>{estadoPv(q)}</small> : pies === undefined && <small>{NOMBRE_AFILIACION[c.afiliacion]}</small>}
                          {pies !== undefined && <small className={llega !== undefined && pies > llega ? 'lejos' : ''}>a {pies} pies</small>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {tipoObjetivo === 'aliado' && vista.maximo >= SIN_LIMITE && (
                <div className="lz-todos-fila">
                  <button type="button" className="btn sec peq" onClick={() => { setCriaturas([]); setMarcados(estado.personajes.map((q) => q.id)); }}>Toda la party</button>
                </div>
              )}
            </div>
          )}
        </div>}

        {!sinForma && tr && (
          <ElegirForma estado={estado} t={tr} objetivos={transformados} formas={formas} onFormas={setFormas}
            {...(hechizo.salvacion ? { voluntarios: new Set(voluntarios), onVoluntario: (id: string, si: boolean) => setVoluntad((v) => ({ ...v, [id]: si })) } : {})} />
        )}

        {!sinForma && invoca && (
          <ElegirInvocacion conjuro={hechizo.nombre} edicion={edicionPj(estado, p)} valor={traida} onValor={setTraida} rasgos={rasgosDeInvocador(p, edicionPj(estado, p), hechizo.nombre, hoja(estado, p), c.escuela, c.nivel > 0 && !c.innato && !opcion?.gratis)}
            datos={{ nivel: nivel || c.nivel, ataque: (bonosInv.ataque ?? 0) + (hoja(estado, p).condiciones.penD20 ?? 0), cd: bonosInv.cd ?? 10, competencia: hoja(estado, p).competencia.total, mod: bonosInv.mod ?? 0 }} />
        )}

        {lejos.length > 0 && <p className="lz-aviso">{lejos.map((id) => actorDe(estado, id)?.nombre).join(', ')}: fuera de alcance (llega a {llega} pies).</p>}
        {textoDeContra && <p className="lz-contra">{textoDeContra}</p>}
        {vista.termina && <p className="lz-aviso">Dejará de concentrarse en {vista.termina}.</p>}
        {c.pendiente && <p className="lz-pendiente"><b>Para la mesa:</b> {c.pendiente}</p>}
        </>}

        <footer className="ed-pie">
          {motivo && !cambiando && <span className="lz-falta" role="status">{motivo}</span>}
          <span style={{ flex: 1 }} />
          {gasto && <PreguntaGasto recurso={gasto} si={gastaSi} onCambiar={setGastaSi} />}
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          {cambiando
            ? <button type="button" className="btn pri" disabled={!mantiene.some((x) => formas[x.id])} onClick={cambiar}><Icono d={UI.garra} size={15} />Cambiar de forma</button>
            : <button type="button" className="btn pri" disabled={!!motivo} onClick={() => lanzar()}><Icono d={UI.rayo} size={15} />Lanzar</button>}
        </footer>
      </section>
    </Capa>
  );
}
