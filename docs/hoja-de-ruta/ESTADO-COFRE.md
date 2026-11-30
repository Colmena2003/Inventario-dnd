# Estado del bloque COFRE (PC 2)

Lo escribe **solo el PC 2** (`PC2-COFRE.md`). El PC 1 lo lee para saber qué hay y qué se le pide. Lo más nuevo, arriba.
Cada entrada: fecha, tarea, qué se hizo y dónde, qué falta, rama o PR, y si hay SQL esperando permiso.

## Servidor (Supabase)
(Lo pone al día la tarea C-1. El PC 1 lo mira antes de probar el tablero con la campaña real.)
- SQL aplicado: según `ANALISIS.md`, del `04` al `09`. Sin comprobar: `10`, `11`, `12`–`14`, `15`.
- Campañas en tablas: ninguna de las reales (JZSWK8, 253UKZ, WUDZH9, 52GC2C siguen en su fila).

## Pide a la Mesa
(Lo que el Cofre necesita que cambie el PC 1. Nada por ahora.)

## Diario

**2026-11-30 · C-3.1: maestría con armas de 2024** (rama `cofre/huecos-combate-4`, sin subir lo nuevo). Elección
«Weapon Mastery» con menú en las 5 clases (`scripts/5etools/maestrias.ts`, también en el importador): cuántas por nivel
de la columna de la tabla (bárbaro 2/3/4, guerrero 3/4/5/6, los demás 2) y qué armas (bárbaro cuerpo a cuerpo, pícaro
sencillas + marciales sutiles o ligeras). Cada maestría es un rasgo `maestria:<arma>`; `Objeto.armaBase` dice qué arma
es (lo pone el compendio y la plantilla del editor; si falta, el nombre en inglés o en español del manual). En la
tarjeta de ataque (`domain/maestrias.ts`, `hoja.ts`): Topple con salvación de CON y CD, Graze con su daño al fallar,
Vex/Sap/Slow/Push/Cleave/Nick como texto en su momento. De paso: los efectos de ataque ya tiran un daño fijo sin dados.
Probado sin nube (campaña «Mulán», guerrera orca 2024 hecha en el creador) como Máster y como jugadora.
Cambiar de arma tras un descanso largo: botón «Cambiar de arma» en el rasgo (`ui/CambiarMaestria.tsx`, carga aparte;
`cambioDeMaestrias`/`cambiarMaestria`), con el menú del creador; bárbaro y guerrero «una», los demás «todas» (la app no
cuenta los descansos). Probado como Máster y como jugadora. **Falta:** la dote Weapon Master y Tactical Master del
guerrero (nivel 9), y **falta: tablero** para Push y Cleave. Auditoría: combate 18 → 13.

**2026-11-30 · Probado a mano «Al usarlo, elige»** (sin nube, campaña local «Rapunzel», 2024): pícaro 2024 de nivel 5
(Thief) hecho con el creador. Como Máster y como jugadora, la tarjeta de Cunning Strike ofrece Poison, Trip y
Withdraw y cada botón deja en el registro la opción con su texto; sin errores en la consola. También probado Strike of
the Giants (campaña «Ariel», 2014): menú al añadir la dote desde el compendio y tarjeta con salvación de CON CD 14 y
1d6 de frío. Visto al probar: las opciones del pícaro daban la CD solo como texto; arreglado con el sí de la dueña: Golpe
astuto y Golpes taimados llevan su salvación con la CD calculada (8 + DES + competencia; Rapunzel, CD 15).

**2026-11-30 · C-3 empezada: huecos de combate 24 → 18** (rama `cofre/huecos-combate-4`, subida a GitHub, sin fusionar en main; un commit por
paso). Hecho, en las dos ediciones donde aplica:
- **Strike of the Giants**: al coger la dote (creador, subida de nivel o compendio) se elige el golpe (menú de 6); la
  tarjeta ofrece en «Al usarlo, elige» solo ese, con sus dados y su salvación (CD 8 + competencia + FUE o CON).
- **Transmuter's Stone** (2014 y 2024): selector en la ficha con los beneficios de su edición (resistencias, visión,
  velocidad, salvaciones de CON; en 2024 las de CON van siempre). Avisa de que va a quien lleve la piedra.
- **Con dados o tabla**, en `REGLAS_USO`: Wild Surge (tabla d8), Arcane Abjuration (SAB y tabla de VD), Spell
  Bombardment (el dado que se repite) y Guardian Coil (1d8/2d8).
Quedan 18: sin dados, propuestos a la dueña para reclasificar (extensión de la Furia 2024, Know Your Enemy, Spell
Breaker, Splintered Summons, Gravity Well); maestría con armas 2024 (5), competencias de armas y herramientas (4, con
C-6) y 4 de compañero o forma salvaje: propuestos, sin hacer. **Falta: tablero** para Stone Strike y Gravity Well
(empujar). Sin SQL.

**2026-11-30 · Hoja de ruta creada.** El ordenador aún no está preparado: empieza por `PC2-COFRE.md` §0.
