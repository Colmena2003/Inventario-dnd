# Hoja de ruta

La única lista de lo que falta. Lo hecho, con su detalle, va en los diarios (`hoja-de-ruta/ESTADO-*.md`); aquí solo se marca.
El objetivo final está en [`AGENTS.md`](../AGENTS.md) §1. Puesta al día el 2026-12-22.

## Dónde estamos

**Hecho y publicado.** Cofre completo (inventario, ficha, creador, subida y bajada de nivel, compendio, diario, PNJ, tiendas, cofres
de botín, Atlas, investigación). Mesa con escenas, fichas, movimiento, combate, áreas, reacciones, niebla, muros, visión y luz.
Bestiario y objetos mágicos de los libros oficiales. Todas las campañas en tablas.

El 2026-12-22 se cerró el [plan de ocho fases](https://claude.ai/artifact/7SM1NNWvyVMw9MAuBqBpEk) para jugar con botones (PR #117): rasgos en
la barra, lanzar sin ventana, efectos de los rasgos de nivel 1 a 20, razas, dotes, opciones y conjuros, reacciones al gusto y subir
o rehacer niveles. Los que solo tienen botón o se quedan en nota están contados abajo. Ese mismo día se rehízo la pantalla de subir de nivel;
el 23 entró en ella el menú de conjuros del creador, con olvidar uno para aprender otro.

El 2026-12-28 llegó la hoja de personaje al tablero: una ventana con lo calculado, el inventario y todas las tiradas a un clic, sin salir del mapa.

**Lo más flojo ahora.** Lo que pasa entre sesiones no tiene sitio.

## Ahora: rematar las reglas

Por orden. El detalle de cada fleco, en `hoja-de-ruta/ESTADO-MESA.md`, entradas del 2026-12-22.

- [x] **1. Compañeros de clase en el mapa** (2026-12-22, `companeros.ts`): 18 rasgos que traen una criatura, con sus acciones en la barra de su
  dueño y lo que cuesta mandarla. Lo que queda a mano, en `ESTADO-MESA.md`.
- [x] **2. Rasgos de nivel 7 a 20 que solo dejan su texto** (2026-12-22): de 39 a 22, medida aproximada, más los que pasan solos al golpear,
  fallar o descansar. De los 22, unos son teletransportes que ya se eligen en el mapa y otros, decisiones de la mesa: lista en `ESTADO-MESA.md`.
- [x] **3. Razas, dotes y opciones que solo se gastan** (2026-12-22): de 61 a 8, que se quedan en nota (lista en `src/domain/origenUsable.test.ts`). Con ellas entra
  la Inspiración heroica.
- [x] **4. Reacciones sueltas** (2026-12-22): Soul of Vengeance, Mage Slayer de 2014, Cutting Words sobre el daño, Armor of Hexes, Instinctive Charm y el
  crítico que quita Sentinel at Death's Door de 2014. Lo que queda a mano, en `ESTADO-MESA.md`.
- [x] **5. Conjuros con tabla o segunda salvación** (2026-12-22): Prismatic Spray, Phantasmal Force, Nathair's Mischief, Whirlwind y Bones of the
  Earth; y Banishment, Maze y los demás destierros esconden la ficha. Lo que sigue a mano, en `ESTADO-MESA.md`.
- [x] **6. Multiataque de las criaturas como una sola acción** (2026-12-22): botón que va pidiendo a quién va cada ataque, con los que dice su texto en 2014 y 2024.
- [x] **7. Los huecos del creador** que lista `creador/PENDIENTE-AUTOMATIZAR.md`: a cero (2026-12-22). Las tablas de conjuros que se eligen, hechas (2026-12-22). Las Versatility de Tasha se decidió no imponerlas.
- [x] **8. Lo que la raza da por nivel** (2026-12-23): conjuros y rasgos en la ficha y en la subida, con su característica guardada. Detalle en `ESTADO-COFRE.md`.
- [x] **9. Habilidades y pasivas de todas las razas** (2026-12-23): las 187 de los dos libros, con prueba que falla si un rasgo se queda sin clasificar (`rasgosRaza.test.ts`). Detalle en `ESTADO-MESA.md`.
- [x] **10. Todas las dotes de 2014 y 2024** (2026-12-24): las 303, una por una en `creador/COBERTURA-DOTES.md`, que dice qué queda a mano en cada una. Ninguna se queda solo descrita. Detalle en `ESTADO-COFRE.md`.

Por decidir con la dueña, sin parar por ello: si los jugadores ven la probabilidad de que el enemigo falle su salvación. Mientras,
solo la ve el Máster.

## Después: dirigir la campaña entera

Sin orden cerrado; se pregunta al llegar. Antes de empezar una, mira en el código y en los diarios si ya está hecha.

| Zona | Qué falta |
|---|---|
| Tablero | ~~Objetos del mapa: imágenes que se mueven, se estiran y se esconden~~ (2026-12-26, en `ESTADO-MESA.md`) · ~~momentos de una escena: versiones del mapa que se cambian con un clic~~ (2026-12-26, en `ESTADO-MESA.md`) · Dibujo, texto y notas enlazadas al Diario · medir en una tableta de verdad · ~~música de la mesa, también por escena y al empezar el combate~~ (2026-12-24, en `ESTADO-MESA.md`) |
| Máster | ~~Encuentros preparados~~ (2026-12-24, en `ESTADO-MESA.md`) · ~~el grupo en texto para que una IA diseñe encuentros~~ (2026-12-24, en `ESTADO-COFRE.md`) · generador de tesoro por desafío |
| Entre sesiones | Sesiones con resumen sacado del registro · misiones · PX o hitos · tiempo libre y **crafteo** (la herramienta está con `pronto: true`; hoja en `diseno/Crafteo.dc.html`) |
| Atlas | Fases 2 a 5 de `hoja-de-ruta/ATLAS.md` |
| Botín | ~~Categorías de cofre del Máster, con su imagen, sus porcentajes y lo que llevan siempre~~ (2026-12-26, en `ESTADO-MESA.md`) · Colecciones guardadas, cola de la sesión y lo demás de la fase 3 de `hoja-de-ruta/BIBLIOTECA-Y-BOTIN.md` §10 |
| Homebrew | ~~Clases, subclases y rasgos del jugador, con botones~~ (2026-12-24, en `ESTADO-COFRE.md`) · razas y trasfondos propios |
| Dos pantallas | ~~El tablero en una ventana y el cofre en otra~~ (2026-12-25, en `ESTADO-MESA.md`) |
| Jugar desde el móvil | Cofre compacto (cambia la decisión 6 de `DECISIONES.md`: se pregunta) · web instalable |
| Calidad | Pruebas de punta a punta del Cofre · partir los archivos de más de 1000 líneas al tocarlos |

## Abierto con la dueña

- El repositorio es público. Se han quitado los códigos de campaña de los documentos, pero siguen en el historial de git, en
  comentarios de SQL ya aplicado y en `src/config.ts` (la party por defecto).
- Unas 140 ramas ya fusionadas se podrían borrar.
