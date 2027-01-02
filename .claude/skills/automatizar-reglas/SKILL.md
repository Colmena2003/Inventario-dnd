---
name: automatizar-reglas
description: Proceso obligatorio para cualquier trabajo en el creador de personajes, la subida de nivel, el compendio (importador 5etools) o las reglas de la ficha, y siempre que la dueña diga que algo «debería estar automatizado», «sale como texto», «no se añade a la ficha» o «falta elegir X». Generaliza el ejemplo a todas las razas, clases, dotes y opciones, usa la auditoría de huecos y no da nada por terminado sin su lista de comprobación.
---

# Automatizar reglas sin dejarse nada

La dueña señala UN ejemplo («el yuan-ti no tiene Poison Spray»), pero el encargo es la CLASE de problema en todo el
compendio. Este proceso existe porque se han escapado muchos casos parecidos. Síguelo entero.

## 1. Mide antes de tocar nada

```bash
npx tsx scripts/auditoria.ts
```

Lista los huecos (`src/domain/auditoriaCompendio.ts`): notas «a elegir», notas que mandan añadir algo a mano, rasgos
de clase o subclase que piden elegir sin menú y entradas que la app no aplica. El informe completo y agrupado está en
`docs/creador/PENDIENTE-AUTOMATIZAR.md`. Busca ahí el ejemplo de la dueña y TODOS los de su mismo tipo.

La auditoría cuenta **elecciones sin menú**, no rasgos que no se puedan usar. Si el ejemplo es un rasgo que «no hace nada» o
«no sale en la barra», cuenta tú todos los de su tipo en los JSON, en las dos ediciones, antes de escribir código.

Si el problema no aparece en la auditoría, la auditoría también tiene un hueco: amplía sus patrones en
`auditoriaCompendio.ts` para que lo detecte, y entonces sigue.

## 2. Arregla la clase de problema, en este orden

| Capa | Dónde | Qué |
|---|---|---|
| Datos | `scripts/5etools/*.ts` → `npx tsx scripts/importar-5etools.ts --escribir razas,dotes,opciones,clases,trasfondos` | Estructurar lo que hoy es nota de texto. Nada de «Añádelos desde el compendio». |
| Dominio | `src/domain/` | La decisión (qué falta elegir) y su efecto en la ficha, puros y con test. |
| Creación **y** subida | `creador.ts` (`pendientes`, `base`, `construirPersonaje`) y `progresion.ts` (`faltaEnNivel`, `aplicarNivel`) | Lo mismo tiene que funcionar al crear, al subir de nivel y en multiclase. |
| Interfaz | `src/ui/creador/` | Toda elección es un menú visual con iconos o cartas; nunca un párrafo con las opciones. |

Mecanismos que ya existen (reutilízalos antes de inventar otro):

- **Conjuros que dan raza, dote u opción de clase**: `ConjurosOtorgados` (`conjuros` en la entrada, importado de
  `additionalSpells` en `scripts/5etools/conjurosOtorgados.ts`), dominio `src/domain/conjurosOtorgados.ts`, interfaz
  `ConjurosDeEntrada` (`src/ui/creador/ConjurosOtorgados.tsx`, que abre la tabla de `VentanaConjuros.tsx`); la tabla de la raza, `TablaConjurosRaza.tsx`. Al subir de nivel,
  `conjurosAlDia` añade los que se desbloquean.
- **Elección escondida en el texto de un rasgo de subclase**: `REGLAS_TEXTO` en `src/domain/decisiones.ts`. Con
  párrafos «Opción. texto» basta con los nombres; si el texto es una tabla o una frase, usa `conFijas(…)` con su texto,
  sus `modificadores` (resistencia, etc.) y `color`. `sigue` encadena rasgos posteriores. Se pintan como cartas
  con `Selector` (`DecisionEleccion` en `piezasCreador.tsx`).
- **Elección que decide los conjuros de la subclase** (afinidad, genio, tierra): la misma regla con `enConjuros`, y de qué parte de la tabla
  sale cada opción en `DE_DONDE` de `eleccionConjuros.ts`. Se elige en la etapa Conjuros.
- **Opciones de clase y dotes como opciones** (estilos, invocaciones, metamagia): `EleccionClase` + `DecisionEleccion`; lo que se puede cambiar al subir, en `cambiosNivel.ts`.
- **Variantes de raza** (colores del dracónido, subrazas, linajes): agrupadas por `padre` en `PasoOrigen.tsx`
  (`Variantes`); lo que cambia por variante va en el importador (`curadoRazas.ts`).
- **Dote que da la raza**: `EntradaRaza.dote` + `Borrador.doteRaza`.
- **Aumentos de característica de origen**: `origenCaracteristicas.ts`.
- **Conjuros con característica propia**: `DatosConjuro.caracteristica` (CD y ataque con `bonosDeHoja(hoja, conjuro)`).

## 3. Lo que hace en la mesa: dónde va cada caso

Primero, qué hace ya: busca el nombre en inglés, en minúsculas, en `src/domain/`. Coste, usos, recarga, reserva, dados y salvación
**no se escriben**: los lee del texto `usoTexto.ts` y los convierte en botón `recetaTexto.ts`. Si los lee mal, corrige el lector para
todos; si es un caso único, su línea en `CURADO`. Lo que hay que escribir es el efecto:

| Qué hace | Dónde se apunta |
|---|---|
| Al usarlo: estado propio, marca en un enemigo, cura, lo que pasa a quien falla, recuperar algo | `REGLAS` de `efectosRasgo.ts` (niveles 1 a 6), `REGLAS_NIVEL` de `efectosNivel.ts` (7 a 20), `REGLAS_ORIGEN` de `efectosOrigen.ts` (razas y opciones). Se escriben con `piezasRasgo.ts` |
| Pide elegir una opción cada vez | Varias opciones en `REGLAS_ELEGIDAS` de `efectosElegidos.ts`; si solo es texto, `REGLAS_USO` en `opcionesUso.ts` |
| Está siempre puesto | `pasivasClase.ts` o `PASIVAS` en `pasivasNivel.ts`; un arma o un recurso, `mecanicasRasgo.ts` |
| Es la opción elegida en un rasgo de subclase («Espíritu totémico: Bear») | Pasiva, en `PASIVAS` con su nombre entero; botón, `REGLAS_OPCION` de `opcionesSubclase.ts`; según quién esté al lado, `opcionesMapa.ts` |
| Está siempre puesto y es de una **raza** | `TABLA` de `pasivasRaza.ts`; si la frase se repite en muchas, `deFrase` |
| Es de una **dote**: al usarla | `REGLAS_DOTES` de `efectosDotes.ts` |
| Es de una **dote** y está siempre puesto | `pasivasDote.ts` |
| Una **dote** paga un conjuro de otra forma, o cambia el que da | `pagosDote.ts`; `conjurosDeDote.ts` |
| Una **dote** lo deja elegir en la ficha o en cada descanso | `elegirDote.ts` |
| Suma daño al golpear, una vez por turno | `golpesDeRasgo.ts` |
| Deja lanzar un conjuro sin gastar espacio | `conjurosGratis.ts` |
| Suma, repite o cambia un **daño** ya tirado | `atajosDano.ts` |
| Una **raza** lo deja elegir en la ficha | `elegirRaza.ts` |
| Se enciende y se apaga antes de atacar | `pasivas.ts` |
| Suma, repite o cambia una tirada ya hecha | `respuestasRasgo.ts`; si es sobre el ataque, `mejorasAtaque.ts` |
| Reacción que resta daño, propio o ajeno, hace fallar el golpe o le quita el crítico | `proteger.ts` (las de un objeto mágico, con `objeto: true`); si lo manda contra otro, además `desviar.ts` |
| Reacción que devuelve el golpe | `contraataque.ts` |
| **Objeto mágico**: un poder que se lanza contra otros (rayo, cono, explosión) | `poderesLanzables.ts` |
| Otra reacción a un ataque o a un conjuro | `REACCIONES` en `reacciones.ts` |
| Teletransporta | `teletransporte.ts`; a otros, `teleporta` en su opción |
| Empuja, atrae o cambia de sitio | `empuje` y `cambiaSitio` en su opción (`rasgosAuto.ts`); con salvación, el empuje se lee del texto (`empuje.ts`) |
| Da Empujar, Agarrar, Derribar o Esconderse ya pagado | `pide` en su opción |
| **Conjuro**: qué deja al fallar, al superar, al impactar y en su área | `efectosConjuro.ts` |
| **Conjuro**: lo que permite en los turnos siguientes | `accionesActivas.ts` |
| **Conjuro**: formas entre las que se elige | `modosConjuro.ts` |
| **Conjuro**: trae criaturas | `invocaciones.ts` |
| **Rasgo** que trae un compañero, o que cambia al que trae un conjuro | `COMPANEROS`, `REGLAS_COMPANERO` y `rasgosDeInvocador` de `companeros.ts` |

- Todas buscan por **nombre en inglés y edición**, así que valen para personajes ya creados. Dos rasgos distintos pueden llamarse
  igual: distínguelos por su clase (`de` o `compendioId`).
- `recetaDe` mira antes las recetas hechas a mano de `rasgosAuto.ts`: mandan sobre las tablas.
- Lo que la app no puede hacer cumplir va como `nota(…)` en el efecto o en `pendiente`, y se apunta en el diario. No se inventa.
- La regla sale del texto del compendio de **esa** edición, nunca de memoria ni de Baldur's Gate 3. Y se automatizan los números, no
  las decisiones: si alguien puede responder, la app espera.

**Trampas que ya han costado tiempo**
- `nivelDelRasgo` (`recetaTexto.ts`) da el nivel en la clase del rasgo. `nivelDeRasgo` (`mecanicasRasgo.ts`) da el **total** si el rasgo
  no es de subclase: en multiclase no es lo mismo.
- En las pruebas, las salvaciones quedan pendientes de que las tire cada uno. Para verlas resueltas,
  `cambiarAutomatismo(e, 'cadaUnoSuSalvacion', false)`.
- Un jugador no puede crear criaturas ni tocar la ficha de otro en el servidor: eso lo hace el navegador del Máster
  (`ui/mesa/vigiaMesa.ts`) o pasa por `tablas_tocan_otros`. Sin nube no se nota el fallo.
- Un rasgo que solo vale mientras no estés incapacitado tiene que mirarlo al usarse, no solo al encenderse.

## 4. Definición de hecho (no cierres sin TODAS)

- [ ] Funciona para todas las entradas del mismo tipo, no solo el ejemplo (cuéntalas y dilo).
- [ ] Si se elige al crear: el creador lo pide (aparece en `pendientes()` mientras falte) y lo aplica a la ficha; la subida de nivel también.
- [ ] Test de dominio con los JSON reales (`heroe()` de `heroePrueba.ts` monta el personaje): el ejemplo de la dueña y otro de la otra
      edición. Los trinquetes de `recetaTexto.test.ts` y `origenUsable.test.ts` no suben.
- [ ] `npx tsx scripts/auditoria.ts --actualizar`: la lista de pendientes solo puede bajar. Si sube, es que has
      creado huecos nuevos: arréglalos. Solo si uno no se puede automatizar, explica por qué en tu respuesta.
- [ ] Si toca dotes: `npx tsx scripts/cobertura-dotes.ts`; lo que quede a mano, con su razón, en `coberturaDotesPrueba.ts`.
- [ ] `npm test` y `npx tsc --noEmit -p .` limpios (el test `auditoriaCompendio.test.ts` es el trinquete).
- [ ] Probado en el navegador con `dev-sin-nube` (nunca `dev`: campaña real), con una captura. `scripts/captura-barra.ts` monta
      cualquier clase, subclase y nivel (`--clase --sub --nivel --usar --sobre`) y saca la foto.
- [ ] Funciona en un personaje ya creado antes del cambio, sin pisar lo que tuviera editado a mano.
- [ ] Skill `entregar`: novedad, diario y hoja de ruta.

## 5. Al responder

Di qué tipo de problema has cerrado y para cuántas entradas, y lo que sigue pendiente según
`docs/creador/PENDIENTE-AUTOMATIZAR.md` (los bloques más grandes). Nunca digas «todo automatizado» si la auditoría
tiene huecos.
