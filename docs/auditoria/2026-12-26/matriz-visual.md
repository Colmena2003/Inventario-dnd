# Matriz de la experiencia de escritorio (auditoría jugable, 2026-12-26)

Área: aspecto, interacción, teclado, textos, fichas, diario, registro, chat y ajustes del Cofre, y la Mesa por encima.
Campaña de prueba local «Prueba Pocahontas» (Máster «Hada Madrina», jugadoras Blancanieves, Cenicienta, Aurora, Ariel y
Bella; espectadora Rapunzel), en el Supabase de mentira de este PC. Recorridos en `e2e/auditoria/v1…v13`.

**Estado:** *probado desde la web* = lo ejecuté en el navegador (Chromium; «+Chrome» si también en Google Chrome) ·
*no probado* = solo leído en el código · *bloqueado* = no se pudo ejecutar. Tamaños: 1920×1080 y 1366×768 (el Cofre es
un lienzo fijo que se escala: a 1366 todo se ve igual pero más pequeño).

Roles: M = Máster, J = jugadora, E = espectadora, T = todos.

## Marco (barra superior, retratos, cajón)

| Elemento | Rol | Dónde | Qué debe ocurrir | Estado |
|---|---|---|---|---|
| ☰ «Secciones del cofre» | T | `Marco.tsx` | Abre/cierra el cajón; Escape cierra y devuelve el foco al ☰ | probado desde la web (1920, 1366, +Chrome) |
| Entradas del cajón con su tecla 1–9 | T | `Marco.tsx` | Va a la sección | probado desde la web (las 12 secciones, M, J, E) |
| «Tablero virtual» del cajón y moneda «Ir al tablero» | T | `Marco.tsx`, `BotonViaje.tsx` | Pasa a la Mesa | probado desde la web (M, J) |
| «Dos pantallas» | T | `Marco.tsx` | Abre la Mesa en otra ventana | no probado |
| Bolsa común (contador) | T | `Marco.tsx` | Abre la bolsa del alijo | no probado (zona de economía) |
| Deshacer / Rehacer, Ctrl+Z / Ctrl+Y | M, J | `Deshacer.tsx` | Deshace lo último | no probado |
| Chip de identidad | T | `Peticiones.tsx` | Abre «¿Quién eres?» | probado desde la web (E) |
| Código de campaña (sync) | T | `Marco.tsx` | Abre «Invitar»; Escape cierra y devuelve el foco | probado desde la web |
| «Buscar objetos…» | T | `Marco.tsx` | Filtra objetos | probado desde la web (foco visible) |
| Embudo de filtros y «Quitar filtros» | T | `Marco.tsx` | Panel de chips; Escape cierra | probado desde la web |
| ⚙ Ajustes | T | `Configuracion.tsx` | Panel; Escape cierra y el foco queda en ⚙ | probado desde la web |
| Clic en un retrato | T | `Marco.tsx` | Va a su inventario individual | probado desde la web |
| Clic derecho en un retrato | M, J | `Marco.tsx` | Editor de ficha | no probado |
| «+» Añadir personaje | M, J | `Marco.tsx` | Abre el creador; oculto al E | probado desde la web (M; E no lo ve) |
| Exportar el grupo en texto | según permiso | `Marco.tsx` | Diálogo de exportación | no probado |
| Hoguera: descansos y paso del tiempo | M, J | `Marco.tsx` | Menú; Escape devuelve el foco; otro clic lo cierra | probado desde la web (1920, 1366, +Chrome) |
| Soltar un objeto en un retrato | M, J | `Marco.tsx` | Se lo da | no probado (zona de inventario) |

## Atajos y buscador

| Elemento | Rol | Dónde | Qué debe ocurrir | Estado |
|---|---|---|---|---|
| 1…9 | T | `Atajos.tsx` | Va a la sección de ese número | probado desde la web (2, 5, 9, 1) |
| ? | T | `Atajos.tsx` | Ventana de atajos; Tab no sale de ella; Escape cierra | probado desde la web |
| R / E | T | `Atajos.tsx` | Abre/cierra el registro / escribe en él | probado desde la web (M, J, E) |
| Ctrl+K | T | `BuscadorRapido.tsx` | Busca o tira; sin personaje explica por qué no hay tiradas | probado desde la web (M, J; 1920, 1366, +Chrome) |
| + / − / Ctrl+clic / doble clic en objetos | M, J | `Atajos.tsx`, `interaccion.tsx` | Cantidad, bolsa, usar | no probado (zona de inventario) |
| Tab por la barra superior y los retratos | T | — | Todo alcanzable y con foco visible | probado desde la web (25 paradas) |

## Ajustes

| Elemento | Rol | Dónde | Qué debe ocurrir | Estado |
|---|---|---|---|---|
| Datos de la campaña (Cancelar, Guardar, Escape) | M | `Campana.tsx` | Escape sin cambios cierra | probado desde la web |
| «Descargar una copia» | M | `Campana.tsx` | Baja el JSON de la campaña | probado desde la web (161 kB, 5 personajes) |
| Abrir una copia desde Inicio | T | `Inicio.tsx` | Campaña nueva con código | probado desde la web |
| Herramientas de la campaña | M | `Herramientas.tsx` | Enciende o apaga cada una | no probado |
| «Cambiar de campaña» | T | `Configuracion.tsx` | Vuelve a Inicio sin preguntar | probado desde la web |
| Quién hay en la campaña | T | `Configuracion.tsx` | Miembros y permisos | probado desde la web (solo abrir) |
| Configuración de la partida (edición, monedas, reglas de mesa) | M edita; J mira | `Configuracion.tsx`, `ReglasMesa.tsx` | J: el clic no cambia nada; aviso al pie | probado desde la web (M, J) |
| Automatismos | M | `Configuracion.tsx` | Sola / Preguntando / Nada | no probado |
| Cambiar tema, Animaciones | T | `Configuracion.tsx` | Solo en este navegador | probado desde la web (solo abrir) |
| Atajos de teclado, Registro de actualizaciones | T | `Configuracion.tsx` | Ventanas | no probado |

## Pantallas del Cofre

| Pantalla | Acciones revisadas | Rol | Estado |
|---|---|---|---|
| Grupal | Columnas, alijo, «+» del alijo → objeto con nombre de 106 letras, ayuda flotante, clic derecho | M, J, E | probado desde la web |
| Individual (ficha) | Pestañas, editar ficha con nombre largo y guardar, PV (Daño con E), descansos | M, J, E | probado desde la web |
| Biblioteca | Tabla y estantería, 30 fichas de nombre largo con alta rápida (Intro), rueda, ayuda con el nombre | M, J | probado desde la web (1366, 1920) |
| Despensa | «Pasa el tiempo», «Añadir comida» | J, E | probado desde la web |
| Estadísticas | Resumen con nombre largo | M, J | probado desde la web (solo mirar) |
| Compendio | Buscar «Fireball» y abrir la ficha | M | probado desde la web |
| Bestiario | Apuntar criatura: Escape, cruz, velo, Cancelar, guardar; ficha de criatura | M, J, E | probado desde la web (1920, 1366, +Chrome) |
| Personajes conocidos | «Apuntar a alguien» y Escape con texto | M | probado desde la web |
| Tiendas | Solo mirar | M, J, E | probado desde la web (solo mirar; zona de economía) |
| Diario | Documento con título y palabra larguísimos, Cancelar, doble clic en Guardar, recargar | M | probado desde la web |
| Atlas | Subir mapa, marca nueva con nombre largo (clic derecho), Escape, guardar | M, J | probado desde la web |
| Investigación | Primer tablero, nota nueva, Escape con texto, clavar | M | probado desde la web |
| Creador (asistente) | Abrir desde «+» y Escape sin tocar | M | probado desde la web; el recorrido completo lo hace `s1-preparar.ts` (J) |
| Subir de nivel | — | M, J | no probado |
| Registro / chat / dados | Mensaje con palabra de 80 letras, doble Intro, `/r 1d20+5`, recargar, ver lo del otro | M, J, E | probado desde la web |
| Peticiones (pedir objeto o personaje) | — | M, J | no probado |
| «¿Quién eres?» y espectador | Entrar como espectadora con nombre | E | probado desde la web |
| Inicio | Lista de campañas, vista previa con nombre largo | T | probado desde la web |

## Mesa (por encima)

| Elemento | Rol | Dónde | Estado |
|---|---|---|---|
| Tira izquierda, barra de mano, «Grupo», «Registro» | M, J | `mesa/EsqueletoMesa.tsx`, `mesa/BarraMano.tsx` | probado desde la web (solo mirar, 1920) |
| Escenas, Criaturas, «Más del Máster» | M | `mesa/EsqueletoMesa.tsx`, `mesa/Mesa.tsx` | probado desde la web (abrir y Escape) |
| Combate, apuntar, iniciativa, ventanas de respuesta | M, J | `mesa/*` | no probado (otra persona audita tablero y combate) |

## Límites

- Firefox no sirve para Playwright aquí: solo Chromium y Google Chrome.
- No probé arrastrar y soltar objetos, peticiones entre jugadoras, Subir de nivel, Herramientas ni Automatismos.
