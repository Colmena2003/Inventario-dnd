// Contexto del panel de registro (Chat.tsx): cualquier pantalla puede abrirlo, por ejemplo en las
// habilidades de un personaje.

import { createContext, useContext } from 'react';

/** `registro`: todo lo que pasa en la mesa; `chat`: solo los mensajes; `habilidades`: los rasgos a mano. */
export type PestanaChat = 'registro' | 'chat' | 'habilidades';

export type SeleccionMapa = { escenaId: string; fichaId?: string };

export type ApiChat = {
  para: string; elegirDestino: (id: string) => void;
  mapa: SeleccionMapa | null;
  verMapa: (mapa: SeleccionMapa | null) => void;
  abierto: boolean;
  pestana: PestanaChat;
  /** Personaje cuyas habilidades se ven en la pestaña de habilidades (null: el del jugador). */
  personaje: string | null;
  abrir: (pestana?: PestanaChat, personaje?: string) => void;
  /** Tras lanzar o usar algo: abre el registro para ver su tarjeta, si no estaba abierto y no taparía el mapa (en el móvil no se abre solo). */
  ensenar: () => void;
  cerrar: () => void;
  alternar: () => void;
  /** Abre el registro con el cursor ya en el campo de escribir (tecla E). */
  escribir: () => void;
  /** Sube cada vez que se pide escribir: la barra se lleva el cursor (Chat.tsx). */
  foco: number;
};

export const CtxChat = createContext<ApiChat>({
  para: '', elegirDestino: () => {}, mapa: null, verMapa: () => {}, abierto: false, pestana: 'registro', personaje: null, abrir: () => {}, ensenar: () => {}, cerrar: () => {}, alternar: () => {}, escribir: () => {}, foco: 0,
});
export const useChat = () => useContext(CtxChat);
