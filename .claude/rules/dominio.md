---
paths:
  - "src/domain/**"
  - "src/store/**"
  - "src/data/semilla.ts"
---
# Dominio y store

- Mira antes la cabecera del módulo: cada archivo de `src/domain/` explica en sus primeras líneas qué hace y de qué se ocupa.
  El índice por temas está en `docs/ARQUITECTURA.md`.
- **Acciones.** Las del tablero van en `accionesMesa.ts`; las de tiendas, cofres, Atlas, conocidos, biblioteca e investigación, en su
  `acciones*.ts`; el resto, en `acciones.ts`. La receta completa (tipo, permiso, reductor, deshacer, SQL, pruebas) está en
  `docs/ARQUITECTURA.md` §3. Ningún campo de una acción puede llamarse `id`, `fecha` ni `quien`.
- **Preparar y aplicar.** Lo que tira dados tiene dos pasos: `preparar*` devuelve un plan ya tirado (con `generar` inyectable
  para las pruebas) y `aplicar*` lo aplica sin azar. Las tiradas salen solo de `dados.ts` (`unMotorDeDados.test.ts`).
- **Ficha.** Los números salen de `hoja()`; nada los calcula aparte. Para leer a un personaje o a una criatura por igual,
  `actorDe`. Para la ficha de una criatura, siempre `plantillaDe` (`plantilla.ts`): tiene en cuenta las transformaciones.
- **Peso.** Es una herramienta que se puede apagar (`peso`). El tope sale de `limiteCargaDe`, no de `cargaMaxDe`, y todo peso que se pinte va detrás de
  `usa(estado, 'peso')`.
- **Rasgos.** Se reconocen por nombre o por `compendioId`, también en fichas de hace meses. Una automatización nueva vale para
  esas sin que nadie toque nada, y respeta lo que se haya editado a mano. Los usos los pone `ajustarUsosPorNivel`. Dónde va la
  regla de cada uno: skill `automatizar-reglas`, §3.
- **Clases.** La ficha guarda la clase como la escribió cada cual («Maga»). Para reconocerla, `clasesDeRegla` (o `entradaDe`, si
  buscas la del compendio); nunca `p.clases` comparando el nombre.
- **Edición.** `edicionPj` para lo del personaje; `edicionDe` solo para lo de la campaña.
- Comparar textos, con `texto.ts` (sin tildes ni mayúsculas); comparar datos, con `igual.ts`.
- **Tipos.** `tipos.ts` es grande y lo toca todo el mundo: lo nuevo, al final y opcional; un sistema nuevo, en su propio
  `tipos*.ts`, sin imports.
- **Prueba** con los JSON de verdad del compendio, no con textos inventados: el caso que se pidió, otro de la otra edición y uno
  que no debe cambiar.
