# Hoja de ruta

La única lista de lo que falta. Lo hecho, con su detalle, va en los diarios (`hoja-de-ruta/ESTADO-*.md`); aquí solo se marca.
El objetivo final está en [`AGENTS.md`](../AGENTS.md) §1. Puesta al día el 2026-12-22.

## Dónde estamos

**Hecho.** Cofre completo (inventario, ficha, creador, compendio, diario, PNJ, tiendas, cofres de botín, Atlas, investigación).
Mesa con escenas, fichas, movimiento, combate, áreas, reacciones, niebla, muros, visión y luz. Bestiario y objetos mágicos de
los libros oficiales. Todas las campañas en tablas.

**Lo que más falla.** Los rasgos de clase. Medido el 2026-12-22 con personajes de nivel 20 de cada subclase (aproximado, por el
texto): de 483 que gastan acción, reacción o usos, **44 salen en la barra** y para 357 la app no hace nada. De 965 fichas de
conjuro, 471 completas, 420 a medias y 74 solo texto.

## Ahora: que todo se juegue con botones

Encargo de la dueña del 2026-12-22: todas las fases, una detrás de otra, sin parar entre ellas. El detalle para leer, en el
[plan](https://claude.ai/artifact/7SM1NNWvyVMw9MAuBqBpEk). Solo reglas de D&D 2014 y 2024.

- [x] **1. Todo lo que se usa, en la barra.** Leer del texto de cada rasgo su coste, usos, recarga, dados y salvación, también en
  los personajes ya creados y sin pisar lo editado a mano. Aunque el efecto no esté automatizado, el botón gasta, tira y deja
  la tarjeta. La medida entra en la auditoría como trinquete.
- [x] **2. Lanzar sin ventana.** Nivel de espacio encima de la barra y clic en el objetivo; varios objetivos con contador;
  metamagia en la misma tira; probabilidad en los conjuros; aviso si se va a perder la concentración. La ventana queda para lo
  que pide elegir y para jugar sin mapa.
- [ ] **3. Rasgos de nivel 1 a 6 con efecto real**, por piezas comunes: marcar a un enemigo · reservas de dados y curación · vida
  temporal y escudos · activar un estado · cambiar una tirada · recuperar recursos · Canalizar divinidad de cada subclase ·
  compañeros en el mapa. *Hechos 84 el 2026-12-22; los escudos que absorben daño, con la 4; faltan los compañeros en el
  mapa y cuatro sueltos (ESTADO-MESA).*
- [x] **4. Pasivas y reacciones al gusto.** Interruptores junto a la barra (Great Weapon Master y Sharpshooter de 2014, golpe no
  letal) y cada reacción en «preguntar», «sola» o «nunca» por personaje. Reacciones que protegen a un aliado o contraatacan.
  *Flecos, en ESTADO-MESA.*
- [x] **5. Conjuros a medias**, por tipo de efecto: se repite cada turno (86) · deja una condición (80) · mueve (56) · convoca (24) ·
  próximo golpe (18) · ventaja o vida temporal (17) · resto, uno a uno (213). *Lo que queda a mano, en ESTADO-MESA.*
- [x] **6. Dotes, razas y opciones** que faltan, en la barra y con efecto.
- [x] **7. Subir de nivel y rehacer el personaje.** Dos columnas (lo que ganas, lo que eliges), los PV con los dados 3D, bajar de
  nivel y cambiar decisiones con permiso del Máster.
- [x] **8. Rasgos de nivel 7 a 20**, con las piezas de la 3. *Quedan 39 que solo dejan su texto; los que importan, en ESTADO-MESA.*

Por decidir con la dueña, sin parar por ello: si los jugadores ven la probabilidad de que el enemigo falle su salvación. Mientras,
solo la ve el Máster.

## Después: dirigir la campaña entera

Sin orden cerrado; se pregunta al llegar. Antes de empezar una, mira en el código y en los diarios si ya está hecha.

| Zona | Qué falta |
|---|---|
| Tablero | Dibujo, texto y notas enlazadas al Diario · botín en el suelo · clic en el vendedor del mapa abre su tienda · multiataque como una sola acción · cofre de botín puesto en el mapa · medir en una tableta de verdad |
| Máster | Encuentros preparados (criaturas, escena, posiciones, dificultad) · generador de tesoro por desafío |
| Entre sesiones | Sesiones con resumen sacado del registro · misiones · PX o hitos · tiempo libre y **crafteo** (la herramienta está con `pronto: true`; hoja en `diseno/Crafteo.dc.html`) |
| Atlas | Fases 2 a 5 de `hoja-de-ruta/ATLAS.md` |
| Botín | Colecciones guardadas, cola de la sesión y lo demás de la fase 3 de `hoja-de-ruta/BIBLIOTECA-Y-BOTIN.md` §10 |
| Automatización | Rasgo casero con disparador y «automático / botón / nota» por rasgo (`hoja-de-ruta/ANALISIS-AUTOMATIZACIONES.md`, P4 y P5) · 8 huecos del creador (`creador/PENDIENTE-AUTOMATIZAR.md`) |
| Jugar desde el móvil | Cofre compacto (cambia la decisión 6 de `DECISIONES.md`: se pregunta) · web instalable |
| Calidad | Pruebas de punta a punta del Cofre · partir los archivos de más de 1000 líneas al tocarlos |

## Abierto con la dueña

- El repositorio es público. Se han quitado los códigos de campaña de los documentos, pero siguen en el historial de git, en
  comentarios de SQL ya aplicado y en `src/config.ts` (la party por defecto).
- Unas 140 ramas ya fusionadas se podrían borrar.
