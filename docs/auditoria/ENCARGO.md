# Encargo: auditoría de reglas con vista al VTT

Este encargo es para una sesión nueva con **Claude Fable 5.2** (esfuerzo `high`).
Pega en la sesión: «Lee `docs/auditoria/ENCARGO.md` y hazlo.»

## Contexto

`inventario-dnd` es una app React + TypeScript (Vite, Vitest, Supabase) que hoy gestiona
inventario, hojas, conjuros y combate de D&D 5e para mi grupo. **El objetivo a largo plazo
es que se convierta en un tablero virtual (VTT) completo con el que jugar con mis amigos y
sustituir del todo a Roll20**: mapa con fichas, iniciativa y turnos, tiradas compartidas,
condiciones con duración, niebla de guerra, permisos de máster y jugador, y sincronización
en tiempo real.

Normas del proyecto que debes respetar (están en la memoria y en `DECISIONES.md`):
cada sistema de reglas necesita una elección de edición 2014/2024; las distancias van
siempre en pies; las herramientas nuevas son opcionales por campaña (`domain/herramientas.ts`).

## Presupuesto: esto es lo más importante

Al usuario le queda poco plan semanal y Fable consume el doble. Por eso:

- **Solo lectura.** No edites nada de `src/` ni de `scripts/`, no arranques el servidor de
  desarrollo, no abras el navegador y no hagas commits. El único archivo que escribes es
  `docs/auditoria/INFORME.md`.
- **Escribe el informe por partes.** Crea primero `INFORME.md` con el esqueleto de abajo y
  añade los hallazgos **al terminar cada bloque**, no al final. Si la sesión se corta, lo
  hecho no se pierde y se puede seguir la semana que viene desde donde quedó.
- Lee cada archivo **una sola vez** y entero; no lo vuelvas a leer por trozos.
- Como mucho **una** ejecución de tests, y solo si te hace falta confirmar un fallo concreto:
  `npx vitest run <archivo> --reporter=dot`. Nada de bucles.
- No uses subagentes ni flujos multiagente.
- Si un hallazgo es dudoso, márcalo como «probable» y sigue; no investigues de más.

## Alcance (unas 6.500 líneas, en este orden)

**Bloque 1. Núcleo de reglas** (lo más importante):
`src/domain/tipos.ts`, `reglas.ts`, `ediciones.ts`, `dados.ts`, `hoja.ts`, `habilidades.ts`,
`ataques.ts`, `efectosAtaque.ts`, `efectos.ts`, `condiciones.ts`, `lanzamiento.ts`,
`uso.ts`, `rasgosAuto.ts`, `automatizacion.ts`, `descanso.ts`, `distancias.ts`.

**Bloque 2. Mesa y multijugador** (base del futuro VTT):
`src/dados/mesa.ts`, `src/store/sincro.ts`, `src/store/campanas.ts`, `src/domain/campanas.ts`,
`roles.ts`, `peticiones.ts`, `registro.ts`, `herramientas.ts`, `personajes.ts`.

**Fuera de alcance:** compendio, catálogo, objetos, monedas, contenedores, biblioteca,
creador de conjuros, importador de 5etools y toda la interfaz (`src/ui/`). Lee los tests de
un archivo solo si necesitas confirmar qué comportamiento se espera.

## Qué buscar

**Bloque 1, reglas:** errores frente a las reglas de 5e en 2014 **y** en 2024 (dónde una
edición se aplica donde tocaba la otra); casos límite (críticos, ventaja y desventaja
combinadas, resistencia más vulnerabilidad, concentración, PG temporales, descansos con
niveles de clase mezclados, multiclase, redondeos); estado que puede quedar incoherente;
lógica de reglas mezclada con la interfaz o duplicada.

**Bloque 2, preparación para el VTT:** contesta en concreto:
1. ¿El modelo de datos aguanta varias personas editando a la vez? ¿Qué pasa si dos
   jugadores cambian lo mismo (conflictos, quién gana, pérdidas)?
2. ¿Las tiradas se pueden falsear desde el cliente? ¿Haría falta que las resolviera el
   servidor (Supabase) para jugar entre amigos con confianza?
3. ¿Quién puede hacer qué (máster frente a jugador)? ¿Se comprueba en el cliente o en las
   políticas de acceso (RLS)?
4. ¿Las condiciones y efectos llevan duración en rondas o turnos, como haría falta con
   un control de iniciativa?
5. ¿Qué piezas faltan en el dominio para un tablero (posición de fichas, cuadrícula y
   distancias en pies, línea de visión y niebla, iniciativa y orden de turnos, áreas de
   conjuros)? ¿Qué partes actuales habría que rehacer y cuáles valen tal cual?

## Esqueleto de `INFORME.md`

```markdown
# Informe de auditoría (Fable 5.2)

Estado: bloque 1 [pendiente|en curso|hecho] · bloque 2 [...]

## Resumen (se rellena al final)
Los 10 hallazgos más importantes, ordenados por gravedad.

## Bloque 1. Núcleo de reglas
### [Grave|Media|Leve] Título corto
- Dónde: `archivo.ts:línea`
- Edición: 2014 / 2024 / ambas
- Qué falla: un caso concreto (entrada, resultado actual, resultado correcto)
- Seguridad: confirmado / probable
- Arreglo propuesto: una o dos frases y su tamaño (S / M / L)

## Bloque 2. Preparación para el VTT
Respuestas a las 5 preguntas, cada una con `archivo:línea`.

## Hoja de ruta hacia el VTT
Lista ordenada de pasos (qué arreglar o construir primero para sustituir a Roll20),
cada uno con tamaño S / M / L y de qué depende.
```

## Cuándo está terminado

`INFORME.md` tiene los dos bloques en «hecho», el resumen con los 10 hallazgos principales
y la hoja de ruta. Termina con un mensaje corto que diga cuántos hallazgos hay por gravedad
y cuál arreglarías primero. **No arregles nada:** los arreglos van en sesiones aparte,
con un modelo más barato.
