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
  `ConjurosDeEntrada` (`src/ui/creador/ConjurosOtorgados.tsx`, ventana de cartas con icono). Al subir de nivel,
  `conjurosAlDia` añade los que se desbloquean.
- **Elección escondida en el texto de un rasgo de subclase**: `REGLAS_TEXTO` en `src/domain/decisiones.ts`. Con
  párrafos «Opción. texto» basta con los nombres; si el texto es una tabla o una frase, usa `conFijas(…)` con su texto,
  sus `modificadores` (resistencia, etc.) y `color`. `sigue` encadena rasgos posteriores. Se pintan como cartas
  (`EleccionEnCartas` en `piezasCreador.tsx`) si son 12 o menos.
- **Opciones de clase y dotes como opciones** (estilos, invocaciones, metamagia): `EleccionClase` + `VentanaOpciones`.
- **Variantes de raza** (colores del dracónido, subrazas, linajes): agrupadas por `padre` en `PasoOrigen.tsx`
  (`Variantes`); lo que cambia por variante va en el importador (`curadoRazas.ts`).
- **Dote que da la raza**: `EntradaRaza.dote` + `Borrador.doteRaza`.
- **Aumentos de característica de origen**: `origenCaracteristicas.ts`.
- **Conjuros con característica propia**: `DatosConjuro.caracteristica` (CD y ataque con `bonosDeHoja(hoja, conjuro)`).

- **Rasgo que se usa** (acción, usos, dados, salvación): `recetaDe` y `prepararRasgo` en `rasgosAuto.ts`; opciones cada vez que se
  usa, `REGLAS_USO` en `opcionesUso.ts`; usos por nivel, `ajustarUsosPorNivel`; pasivas, `pasivasClase.ts` y `pasivasTexto.ts`; lo que
  cambia una tirada ya hecha, `atajosTirada.ts`; lo que responde a un golpe, `reacciones.ts` y `ventanaRespuesta.ts`.

La regla sale del texto del compendio de **esa** edición, nunca de memoria ni de Baldur's Gate 3. Y se automatizan los números, no
las decisiones: si alguien puede responder, la app espera.

## 3. Definición de hecho (no cierres sin TODAS)

- [ ] Funciona para todas las entradas del mismo tipo, no solo el ejemplo (cuéntalas y dilo).
- [ ] El creador lo pide (aparece en `pendientes()` mientras falte) y lo aplica a la ficha; la subida de nivel también.
- [ ] Test de dominio con los JSON reales: el ejemplo de la dueña y otro de la otra edición.
- [ ] `npx tsx scripts/auditoria.ts --actualizar`: la lista de pendientes solo puede bajar. Si sube, es que has
      creado huecos nuevos: arréglalos. Solo si uno no se puede automatizar, explica por qué en tu respuesta.
- [ ] `npm test` y `npx tsc --noEmit -p .` limpios (el test `auditoriaCompendio.test.ts` es el trinquete).
- [ ] Probado en el navegador con `dev-sin-nube` (nunca `dev`: campaña real), con una captura.
- [ ] Funciona en un personaje ya creado antes del cambio, sin pisar lo que tuviera editado a mano.
- [ ] Skill `entregar`: novedad, diario y hoja de ruta.

## 4. Al responder

Di qué tipo de problema has cerrado y para cuántas entradas, y lo que sigue pendiente según
`docs/creador/PENDIENTE-AUTOMATIZAR.md` (los bloques más grandes). Nunca digas «todo automatizado» si la auditoría
tiene huecos.
