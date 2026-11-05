// Contexto del panel de registro (Chat.tsx): cualquier pantalla puede abrirlo, por ejemplo en las
// habilidades de un personaje.

import { createContext, useContext } from 'react';

/** `registro`: todo lo que pasa en la mesa; `chat`: solo los mensajes; `habilidades`: los rasgos a mano. */
export type PestanaChat = 'registro' | 'chat' | 'habilidades';

export type ApiChat = {
  abierto: boolean;
  pestana: PestanaChat;
  /** Personaje cuyas habilidades se ven en la pestaña de habilidades (null: el del jugador). */
  personaje: string | null;
  abrir: (pestana?: PestanaChat, personaje?: string) => void;
  cerrar: () => void;
  alternar: () => void;
};

export const CtxChat = createContext<ApiChat>({
  abierto: false, pestana: 'registro', personaje: null, abrir: () => {}, cerrar: () => {}, alternar: () => {},
});
export const useChat = () => useContext(CtxChat);
