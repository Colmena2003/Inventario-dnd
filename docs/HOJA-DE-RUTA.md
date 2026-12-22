# Hoja de ruta

La única lista de lo que falta. Lo hecho, con su detalle, va en los diarios (`hoja-de-ruta/ESTADO-*.md`); aquí solo se marca.
El objetivo final está en [`AGENTS.md`](../AGENTS.md) §1. Puesta al día el 2026-12-22.

## Dónde estamos

**Hecho y publicado.** Cofre completo (inventario, ficha, creador, subida y bajada de nivel, compendio, diario, PNJ, tiendas, cofres
de botín, Atlas, investigación). Mesa con escenas, fichas, movimiento, combate, áreas, reacciones, niebla, muros, visión y luz.
Bestiario y objetos mágicos de los libros oficiales. Todas las campañas en tablas.

El 2026-12-22 se cerró el [plan de ocho fases](https://claude.ai/artifact/7SM1NNWvyVMw9MAuBqBpEk) para jugar con botones (PR #117): rasgos en
la barra, lanzar sin ventana, efectos de los rasgos de nivel 1 a 20, razas, dotes, opciones y conjuros, reacciones al gusto y subir
o rehacer niveles. Los que solo tienen botón o se quedan en nota están contados abajo.

**Lo más flojo ahora.** Las criaturas que acompañan a un personaje, y preparar una sesión: los encuentros se montan a mano y lo que
pasa entre sesiones no tiene sitio.

## Ahora: rematar las reglas

Por orden. El detalle de cada fleco, en `hoja-de-ruta/ESTADO-MESA.md`, entradas del 2026-12-22.

- [ ] **1. Compañeros de clase en el mapa**: Beast Master, Drakewarden, Battle Smith, Wildfire, Echo Knight, familiar de la cadena… con
  sus acciones en la barra de su dueño, como ya hacen las invocaciones de los conjuros (`invocaciones.ts`), y los rasgos altos que
  los mueven.
- [ ] **2. Rasgos de nivel 7 a 20 que solo dejan su texto** (39 de 114, medida aproximada). Primero los de combate: Studied Attacks,
  Eldritch Strike, Master Duelist, Strength before Death, Flurry of Healing and Harm.
- [ ] **3. Razas, dotes y opciones que solo se gastan**: la lista exacta es la de `src/domain/origenUsable.test.ts`. Una parte se resuelve
  ya por otro lado o es narrativa: se mira una a una.
- [ ] **4. Reacciones sueltas**: Soul of Vengeance, Mage Slayer de 2014, Cutting Words sobre el daño, Armor of Hexes (hoy solo tira el dado), Instinctive Charm y el
  crítico que quita Sentinel at Death's Door de 2014.
- [ ] **5. Conjuros con tabla o segunda salvación**: Prismatic Spray, Phantasmal Force, Nathair's Mischief, Whirlwind, Bones of the Earth;
  y que Banishment esconda la ficha.
- [ ] **6. Multiataque de las criaturas como una sola acción**, con sus ataques contados.
- [ ] **7. Los huecos del creador** que lista `creador/PENDIENTE-AUTOMATIZAR.md`. Las Versatility de Tasha se decidió no imponerlas.

Por decidir con la dueña, sin parar por ello: si los jugadores ven la probabilidad de que el enemigo falle su salvación. Mientras,
solo la ve el Máster.

## Después: dirigir la campaña entera

Sin orden cerrado; se pregunta al llegar. Antes de empezar una, mira en el código y en los diarios si ya está hecha.

| Zona | Qué falta |
|---|---|
| Tablero | Dibujo, texto y notas enlazadas al Diario · botín en el suelo · clic en el vendedor del mapa abre su tienda · cofre de botín puesto en el mapa · medir en una tableta de verdad |
| Máster | Encuentros preparados (criaturas, escena, posiciones, dificultad) · generador de tesoro por desafío |
| Entre sesiones | Sesiones con resumen sacado del registro · misiones · PX o hitos · tiempo libre y **crafteo** (la herramienta está con `pronto: true`; hoja en `diseno/Crafteo.dc.html`) |
| Atlas | Fases 2 a 5 de `hoja-de-ruta/ATLAS.md` |
| Botín | Colecciones guardadas, cola de la sesión y lo demás de la fase 3 de `hoja-de-ruta/BIBLIOTECA-Y-BOTIN.md` §10 |
| Automatización | Rasgo casero con disparador y «automático / botón / nota» por rasgo (`hoja-de-ruta/ANALISIS-AUTOMATIZACIONES.md`, P4 y P5) |
| Jugar desde el móvil | Cofre compacto (cambia la decisión 6 de `DECISIONES.md`: se pregunta) · web instalable |
| Calidad | Pruebas de punta a punta del Cofre · partir los archivos de más de 1000 líneas al tocarlos |

## Abierto con la dueña

- El repositorio es público. Se han quitado los códigos de campaña de los documentos, pero siguen en el historial de git, en
  comentarios de SQL ya aplicado y en `src/config.ts` (la party por defecto).
- Unas 140 ramas ya fusionadas se podrían borrar.
