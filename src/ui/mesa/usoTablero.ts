// Lo que une el lienzo del tablero con la campaña (B1): qué escena ve cada uno (domain/escenas.ts) y, por el canal
// efímero (A1.6, M-1e), los punteros y los pings de los demás y la cámara del Máster cuando pide «seguid mi cámara».
// Lo usa EsqueletoMesa; el lienzo en sí es TableroLienzo.

import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { conCambios, escena as escenaPorId, escenaDe, escenaDelEspectador, mapaDe, type CambiosCuadricula } from '../../domain/escenas';
import { anotarPuntero, COLOR_MASTER, colorValido, type Efimero, type PunteroAjeno } from '../../domain/presencia';
import { useCofre } from '../../store/cofre';
import type { OyentesLienzo } from '../../tablero/Lienzo';
import { vistaDeEscena } from '../../tablero/vista';
import type { ControlTablero } from './TableroLienzo';

/** Tras dejar de mover la cámara, se manda su posición final (el canal se salta los avisos demasiado seguidos). */
const CAMARA_FINAL_MS = 300;

export function useTablero(esDm: boolean, control: MutableRefObject<ControlTablero | null>) {
  const { estado, rol, actor, sync, hacerMesa } = useCofre();
  const { efimero, escucharEfimero, yoPresente, presentes } = sync;
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : null;
  // El Máster puede abrir otra escena solo para él (para prepararla); los jugadores, la suya
  const [propia, setPropia] = useState<string | null>(null);
  // Un espectador va solo adonde estén más personajes
  const delGrupo = rol?.tipo === 'espectador' ? escenaDelEspectador(estado) : escenaDe(estado, pjId);
  const escena = (esDm ? escenaPorId(estado, propia) : undefined) ?? delGrupo;
  const mapa = mapaDe(estado, escena);
  // La cuadrícula que el Máster está ajustando (M-1c): se ve al momento y se guarda al dejar de tocarla
  const [borrador, setBorrador] = useState<CambiosCuadricula | null>(null);
  const borradorVivo = useRef<{ escenaId: string; c: CambiosCuadricula } | null>(null);
  const guardarTras = useRef<ReturnType<typeof setTimeout> | null>(null);
  const guardarBorrador = useCallback(() => {
    if (guardarTras.current) clearTimeout(guardarTras.current);
    guardarTras.current = null;
    const b = borradorVivo.current;
    borradorVivo.current = null;
    if (b) hacerMesa({ tipo: 'editar-escena', escenaId: b.escenaId, cambios: { cuadricula: b.c } });
    setBorrador(null);
  }, [hacerMesa]);
  const cambiarCuadricula = useCallback((c: CambiosCuadricula, ya = false) => {
    if (!escena) return;
    if (borradorVivo.current && borradorVivo.current.escenaId !== escena.id) guardarBorrador();
    const junto = { ...(borradorVivo.current?.c ?? {}), ...c };
    borradorVivo.current = { escenaId: escena.id, c: junto };
    setBorrador(junto);
    if (guardarTras.current) clearTimeout(guardarTras.current);
    if (ya) guardarBorrador();
    else guardarTras.current = setTimeout(guardarBorrador, 500);
  }, [escena, guardarBorrador]);
  useEffect(() => () => { if (guardarTras.current) clearTimeout(guardarTras.current); }, []);
  // Una cuadrícula de prueba que no se guarda (la de «Alinear con el mapa» mientras se marcan referencias)
  const [prueba, setPrueba] = useState<CambiosCuadricula | null>(null);
  useEffect(() => { setPrueba(null); }, [escena?.id]);
  const conBorrador = useMemo(() => {
    const c = borrador || prueba ? { ...(borrador ?? {}), ...(prueba ?? {}) } : null;
    return escena && c ? conCambios(escena, { cuadricula: c }, escena.actualizada) : escena;
  }, [escena, borrador, prueba]);
  const vista = useMemo(() => vistaDeEscena(conBorrador, mapa), [conBorrador, mapa]);
  const escenaId = escena?.id ?? null;
  const color = colorValido(estado.personajes.find((p) => p.id === pjId)?.color ?? COLOR_MASTER);
  const nombre = actor || (esDm ? 'Máster' : 'Alguien');

  // Opciones del Máster (solo en este navegador)
  const [comoJugador, setComoJugador] = useState(false);
  const [seguidme, setSeguidme] = useState(false);

  // Los punteros de los demás en mi escena. No pasan por React: llegan hasta 4 veces por segundo por jugador y cada
  // repintado de la Mesa entera costaba más que el puntero; van directos al lienzo.
  const punteros = useRef<PunteroAjeno[]>([]);
  const caducar = useRef<ReturnType<typeof setInterval> | null>(null);
  const ponerPunteros = useCallback((l: PunteroAjeno[]) => {
    punteros.current = l;
    control.current?.punteros(l.map(({ hasta: _h, ...p }) => p));
    // Los que dejan de dar noticias se van solos: se mira cada segundo mientras quede alguno
    if (!l.length && caducar.current) {
      clearInterval(caducar.current);
      caducar.current = null;
    } else if (l.length && !caducar.current) {
      caducar.current = setInterval(() => {
        const ahora = Date.now();
        if (punteros.current.some((p) => p.hasta <= ahora)) ponerPunteros(punteros.current.filter((p) => p.hasta > ahora));
      }, 1000);
    }
  }, [control]);
  useEffect(() => () => { if (caducar.current) clearInterval(caducar.current); }, []);
  const escenaVivo = useRef(escenaId);
  escenaVivo.current = escenaId;
  const esDmUsuario = useRef((u: string) => presentes.some((p) => p.usuario === u && p.rol === 'dm'));
  esDmUsuario.current = (u: string) => presentes.some((p) => p.usuario === u && p.rol === 'dm');
  useEffect(() => { ponerPunteros([]); }, [escenaId, ponerPunteros]);
  useEffect(() => escucharEfimero((e: Efimero) => {
    if (e.quien === yoPresente) return;
    if (e.tipo === 'puntero') ponerPunteros(anotarPuntero(punteros.current, e, escenaVivo.current, Date.now()));
    else if (e.tipo === 'ping' && e.escena === escenaVivo.current && Number.isFinite(e.x) && Number.isFinite(e.y)) {
      control.current?.ping(e.x, e.y, colorValido(e.color));
      if (e.centrar && esDmUsuario.current(e.quien)) control.current?.mirar(e.x, e.y);
    } else if (e.tipo === 'camara' && !esDm && e.escena === escenaVivo.current && esDmUsuario.current(e.quien)
        && [e.x, e.y, e.zoom].every(Number.isFinite)) {
      control.current?.mirar(e.x, e.y, e.zoom);
    }
  }), [escucharEfimero, yoPresente, esDm, control, ponerPunteros]);

  const camaraFinal = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (camaraFinal.current) clearTimeout(camaraFinal.current); }, []);
  const oyentes = useMemo<OyentesLienzo>(() => ({
    puntero: (p) => efimero({ tipo: 'puntero', quien: yoPresente, nombre, color, escena: escenaId, x: p ? Math.round(p.x) : null, y: p ? Math.round(p.y) : null }),
    ping: (p, centrar) => {
      const x = Math.round(p.x), y = Math.round(p.y);
      control.current?.ping(x, y, color);
      efimero({ tipo: 'ping', quien: yoPresente, nombre, color, escena: escenaId, x, y, ...(centrar && esDm ? { centrar: true } : {}) });
    },
    ...(esDm && seguidme ? {
      camara: (c) => {
        const mandar = () => efimero({ tipo: 'camara', quien: yoPresente, escena: escenaId, x: Math.round(c.x), y: Math.round(c.y), zoom: c.zoom });
        mandar();
        if (camaraFinal.current) clearTimeout(camaraFinal.current);
        camaraFinal.current = setTimeout(mandar, CAMARA_FINAL_MS);
      },
    } : {}),
  }), [efimero, yoPresente, nombre, color, escenaId, esDm, seguidme, control]);

  // El jugador al que el Máster lleva a otra escena: fundido y un letrero que se va solo
  const [letrero, setLetrero] = useState<string | null>(null);
  const antes = useRef(escenaId);
  useEffect(() => {
    if (antes.current === escenaId) return;
    const habia = antes.current;
    antes.current = escenaId;
    if (esDm || !habia || !escena) return;
    setLetrero(escena.nombre);
    const t = setTimeout(() => setLetrero(null), 3000);
    return () => clearTimeout(t);
  }, [escenaId, escena, esDm]);

  const alternarComoJugador = useCallback(() => setComoJugador((v) => !v), []);
  const alternarSeguidme = useCallback(() => setSeguidme((v) => !v), []);

  const ver = useCallback((id: string | null) => setPropia(id), []);
  return {
    vista, escena: conBorrador, mapa, delGrupo, ver, letrero, cambiarCuadricula, probarCuadricula: setPrueba, oyentes, comoJugador, alternarComoJugador, seguidme, alternarSeguidme,
  };
}
