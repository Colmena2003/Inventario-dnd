---
paths:
  - "src/ui/mesa/**"
  - "src/ui/criatura/**"
  - "src/tablero/**"
  - "src/ui/Token.tsx"
  - "src/ui/LanzarConjuro.tsx"
  - "src/domain/*Mesa*.ts"
  - "src/domain/barraMano.ts"
  - "e2e/mesa-*"
---
# La Mesa

- **El mapa manda.** Nada tapa el tablero sin que se pida: ni paneles flotantes alrededor ni ventanas modales para lo que se
  puede resolver en la barra o pinchando en el mapa. Lo del Máster se abre
  desde la tira de la izquierda (`.mesa-riel`, `EsqueletoMesa.tsx`): una herramienta nueva es un botón ahí, no una pestaña.
- **Lo que se abre desde la tira, de uno en uno:** cajón, menú, panel o paleta nuevos se apuntan en `menuMesa.ts` (`useMenuMesa`, o
  `useMenuLigado` si ya tienen su estado) y, si es un desplegable, se cierran con `useCerrarFuera` (Escape y clic fuera). Nada de un oyente propio.
- **El turno como en un videojuego:** barra → apuntar (alcance, área, quién queda dentro, probabilidad) → confirmar → resultado
  en el mapa y en el registro. Lo que no se puede usar sale apagado y dice por qué.
- **Una ficha con `pieza` es un objeto del mapa**, no un actor (`domain/piezas.ts`): las reglas usan `fichasDeEscena`, que no las da. Quien recorra
  `estado.fichas` a mano tiene que contar con ellas.
- **Una fila de `estado.escenas` puede no ser una escena:** encuentros preparados (`encuentro`) y momentos guardados (`momentoDe`,
  `domain/momentos.ts`). Usa `escenasDe` y `escena`; lo que también se toca al preparar un momento (muros, luces, figuras), `escenaOMomentoDe`.
- La cinta de iniciativa solo sale en combate. Acción, adicional, reacción y movimiento se gastan solos (`economia.ts`).
- **Una criatura del Máster usa lo mismo que un personaje:** misma barra (`RejillaBarra`), mismo lanzamiento
  (`lanzadorCriatura.ts`), mismas ventanas. Si algo solo funciona para uno de los dos, está a medias.
- **Sin ventana si se puede.** Lo que alcanza a una sola criatura se pulsa en el mapa (`objetivoUnico`, `apuntarMesa.tsx`); lo que es
  para uno mismo se usa del clic (`usoDirecto`); lanzar es una tira encima de la barra. La ventana queda para lo que pide elegir algo
  más y para jugar sin mapa.
- **Las reacciones, al gusto de cada uno:** preguntar, sola o nunca (`preferencias.ts`). Una nueva sale sola en la lista si está en uno
  de los catálogos que junta `misReacciones.ts`.
- **Herramientas del mapa:** el clic derecho hace primero lo suyo (una esquina, un ajuste) y, sin nada a medias, la suelta (`derechoHerramienta`,
  `CapaFichas.tsx`); la flecha y Esc, también. Una nueva cumple lo mismo.
- **La hoja de un personaje es la única ventana flotante del tablero** (`HojasMesa.tsx`): sale cuando se pide y se reduce a un bloque. Lo que un personaje tira
  con su hoja sale de `domain/tiradasHoja.ts`, también en el buscador; no se calcula en la pantalla.
- Lo que tiene que pasar solo y un jugador no puede hacer en el servidor lo hace el navegador del Máster (`vigiaMesa.ts`).
- Cada cosa se prueba como DM, como el jugador que la hace y como otro que mira.
- **Un jugador no ve lo que no debe:** ni CA, ni PV exactos, ni salvaciones, ni vulnerabilidades del enemigo, salvo que la regla de
  mesa lo permita. Una probabilidad también es un dato.
- **Lo que va pegado al token guarda su proporción con él a cualquier zoom** (la dueña lo ha pedido varias veces: condiciones, CA,
  antorcha). Todo icono sobre la ficha va dentro de `.mf-encima` (`CapaFichas.tsx`), en px de un token de 120: nunca con `--iz`, que es
  para textos y menús junto a la ficha. Uno nuevo se añade a `e2e/mesa-iconos-token.e2e.ts`; `src/estilos.test.ts` lo vigila.
- React solo para el marco y los paneles; lo que se mueve en el mapa se pinta en `src/tablero/`. Objetivo: 60 fps con 100
  fichas y un mapa de 8000 px (mosaicos de 2048).
- Lo efímero (arrastres, señales) va por `store/mesa.ts` al empezar y al soltar, no en cada movimiento del ratón.
- Estilos: `mesa.css`, `barraMano.css`, `token.css`, `hud.css`, `iniciativa.css`. Compruébalo también a 1180 px de ancho.
- Decisiones del tablero ya cerradas: `docs/vtt/DECISIONES-TABLERO.md`.
