// Alta, edición y subida de nivel de personajes desde cualquier pantalla: el contexto va con la app; el formulario
// (EditorPersonaje.tsx), el creador y la subida de nivel se cargan al abrirlos (A5.2, peso de la web).

import { createContext, Suspense, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { usa } from '../domain/herramientas';
import { motivoSinPermiso } from '../domain/roles';
import type { Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { ventanaDiferida } from './pantallaDiferida';

const Editor = ventanaDiferida('el editor de la ficha', () => import('./EditorPersonaje').then((m) => m.Editor));
const Creador = ventanaDiferida('el creador', () => import('./creador/Creador').then((m) => m.Creador));
const VentanaHomebrew = ventanaDiferida('el homebrew', () => import('./homebrew/VentanaHomebrew').then((m) => m.VentanaHomebrew));
const SubirNivel = ventanaDiferida('la subida de nivel', () => import('./creador/SubirNivel').then((m) => m.SubirNivel));

/**
 * `propio`: lo crea quien entra en la campaña para jugar con él (aún sin rol); al crearlo pasa a llevarlo.
 * `alCerrar` avisa de si se llegó a crear o se canceló.
 */
type OpcionesNuevo = { propio?: boolean; alCerrar?: (creado: boolean) => void };
type ApiPersonaje = { nuevo: (o?: OpcionesNuevo) => void; editar: (p: Personaje) => void; subir: (p: Personaje) => void; /** Sus clases y rasgos homebrew; `abre`, uno de sus rasgos sueltos o «nuevo». */ homebrew: (p: Personaje, abre?: string) => void };
const Ctx = createContext<ApiPersonaje>({ nuevo: () => {}, editar: () => {}, subir: () => {}, homebrew: () => {} });
export const useEditorPersonaje = () => useContext(Ctx);

type Abierto = { modo: 'editor'; p?: Personaje; propio?: boolean } | { modo: 'creador'; propio?: boolean; elegir?: boolean } | { modo: 'subir'; p: Personaje } | { modo: 'homebrew'; p: Personaje; abre?: string };

/**
 * Alta, edición y subida de nivel. Con la herramienta del creador encendida, un personaje nuevo se hace con el
 * asistente por pestañas (creador/Creador.tsx) y se sube de nivel con el compendio; si no, con el formulario.
 */
export function EditorPersonajeProvider({ onAviso, children }: { onAviso: (texto: string, error?: boolean) => void; children: ReactNode }) {
  const { estado, rol } = useCofre();
  const conCreador = usa(estado, 'creador');
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const alCerrar = useRef<OpcionesNuevo['alCerrar']>(undefined);
  // Lo de otro no se abre: antes se rellenaba entero y se rechazaba al guardar
  const permiso = useRef<(p: Personaje) => boolean>(() => true);
  permiso.current = (p) => { const m = motivoSinPermiso(estado, rol, { personajeId: p.id }); if (m) onAviso(m, true); return !m; };
  const api = useMemo<ApiPersonaje>(() => ({
    nuevo: (o) => {
      alCerrar.current = o?.alCerrar;
      setAbierto(conCreador ? { modo: 'creador', propio: o?.propio, elegir: true } : { modo: 'editor', propio: o?.propio });
    },
    editar: (p) => permiso.current(p) && setAbierto({ modo: 'editor', p }),
    homebrew: (p, abre) => permiso.current(p) && setAbierto({ modo: 'homebrew', p, abre }),
    subir: (p) => permiso.current(p) && setAbierto(conCreador ? { modo: 'subir', p } : { modo: 'editor', p }),
  }), [conCreador]);
  // Los botones de cerrar pasan su evento: solo un `true` explícito cuenta como creado
  const cerrar = (creado?: unknown) => {
    setAbierto(null);
    const f = alCerrar.current;
    alCerrar.current = undefined;
    f?.(creado === true);
  };
  const propio = abierto != null && 'propio' in abierto && !!abierto.propio;
  return (
    <Ctx.Provider value={api}>
      {children}
      <Suspense fallback={null}>
        {abierto?.modo === 'editor' && <Editor key={abierto.p?.id ?? 'nuevo'} inicial={abierto.p} propio={propio} onCerrar={cerrar} onAPasos={!abierto.p && conCreador ? () => setAbierto({ modo: 'creador', propio }) : undefined} onAviso={onAviso} />}
        {abierto?.modo === 'creador' && <Creador elegirModo={abierto.elegir} propio={propio} onCerrar={cerrar} onAMano={() => setAbierto({ modo: 'editor', propio })} onAviso={onAviso} />}
        {abierto?.modo === 'homebrew' && <VentanaHomebrew key={abierto.abre} p={abierto.p} abre={abierto.abre} onCerrar={() => cerrar()} onAviso={onAviso} />}
        {abierto?.modo === 'subir' && <SubirNivel p={abierto.p} onCerrar={cerrar} onAviso={onAviso} />}
      </Suspense>
    </Ctx.Provider>
  );
}

