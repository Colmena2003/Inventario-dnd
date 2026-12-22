# Informe de auditoría (Fable 5.2)

Estado: bloque 1 hecho · bloque 2 hecho · arreglos de los dos bloques cerrados (2026-12-21)

## Resumen

33 hallazgos: **3 graves, 14 medios, 16 leves**. Los tres graves son del bloque 2 (guardado y permisos); el
núcleo de reglas no tiene ninguno. Auditoría de solo lectura: no se ha ejecutado ningún test ni se ha probado
nada contra Supabase.

Los 10 más importantes, por gravedad:

1. **[Grave] La base de datos está abierta.** Cualquiera con la clave pública de la web puede leer, cambiar
   y borrar todas las campañas, sin saber su código (`supabase/esquema.sql:21-23`, `03-borrar-campanas.sql:10`).
2. **[Grave para el VTT] Lo secreto viaja a todos los jugadores.** Mensajes privados, bolsas privadas y
   fichas ocultas van en el estado común y solo se esconden al pintar (`src/domain/registro.ts:45`).
3. **[Grave para el VTT] Toda la campaña es una fila que se envía entera en cada cambio**, y los cambios
   pendientes se pierden al recargar (`src/store/sincro.ts:59`, `:187`). No aguanta fichas moviéndose.
4. **[Media] Guardar la ficha o las condiciones pisa lo que otro cambió mientras tanto**
   (`src/domain/personajes.ts:46-50`, `src/domain/condiciones.ts:288-291`).
5. **[Media] Curar a un personaje muerto lo resucita** (`src/domain/personajes.ts:56-68`,
   `src/domain/automatizacion.ts:44-46`).
6. **[Media] Multiclase: la característica de conjuros y la defensa sin armadura salen solo de la primera
   clase** (`src/domain/hoja.ts:130`, `:262`).
7. **[Media] Los enemigos no tienen estado y las condiciones son textos sin duración ni origen**
   (`src/domain/lanzamiento.ts:4-5`, `src/domain/tipos.ts:305`): son dos hallazgos y los dos bloquean el
   combate en tablero.
8. **[Media] Las tiradas se pueden falsear y firmar con el nombre de otro** (`src/domain/dados.ts:307-318`).
   Entre amigos no urge.
9. **[Media] Tres reglas de 2024 aplican la de 2014:** Imposición de manos sin quitar veneno
   (`src/domain/rasgosAuto.ts:226`), Furia sin recuperar con el descanso corto (`rasgosAuto.ts:243`) y
   propiedad Pesada por tamaño (`src/domain/hoja.ts:403`).
10. **[Media] La visión en la oscuridad de raza sale como «18 pies»** en lugar de 60 (`src/domain/hoja.ts:282`),
    y quedar incapacitado no rompe la concentración (`src/domain/condiciones.ts:281`).

## Bloque 1. Núcleo de reglas

Leídos enteros los 16 archivos del bloque. No se han leído `conjuros.ts`, `catalogo.ts` ni `desarmado.ts`
(fuera de alcance): los espacios de conjuro en multiclase y las tablas de clase **no están auditados**.
No se ha ejecutado ningún test; «confirmado» significa confirmado leyendo el código.

### [Media] La visión en la oscuridad deducida de la raza sale como «18 pies»
- Dónde: `src/domain/hoja.ts:282`
- Edición: ambas
- Qué falla: un elfo sin raza del compendio recibe base `18` y la hoja lo enseña como `pies: 18`. Es el valor antiguo en metros; lo correcto es 60. El efecto «Visión en la oscuridad» de `uso.ts:365` ya usa 60, así que conviven las dos unidades.
- Seguridad: confirmado
- Arreglo propuesto: cambiar el 18 por 60. Tamaño S.

### [Media] Multiclase: la característica de conjuros y la defensa sin armadura salen solo de la primera clase
- Dónde: `src/domain/hoja.ts:130`, `:167`, `:262`
- Edición: ambas
- Qué falla: `datosClase(p.clases[0])` decide la característica de lanzamiento y la defensa sin armadura. Guerrero 2 / Mago 3 queda con `conjuros: null` (sin CD ni ataque de conjuros) salvo que se rellene `caracteristicaConjuros` a mano; Guerrero 1 / Monje 4 no suma SAB a la CA. Además solo hay una característica para todos los conjuros: en Clérigo / Mago, los de mago usan SAB.
- Seguridad: confirmado en el código; el impacto real depende de si el creador rellena `caracteristicaConjuros` (probable que no siempre)
- Arreglo propuesto: buscar la característica y la defensa en todas las clases (primera que lance, mejor defensa) y, a medio plazo, guardar en cada conjuro la clase de la que viene. Tamaño M.

### [Media] 2024: Imposición de manos no deja quitar Envenenado hasta el nivel 14
- Dónde: `src/domain/rasgosAuto.ts:226-227`
- Edición: 2024
- Qué falla: paladín de nivel 3 en 2024 no tiene la opción de gastar 5 puntos para quitar Envenenado. En 2024 esa opción es parte del rasgo desde el nivel 1; Toque restaurador (14) añade otras condiciones. El comentario del código lo tiene al revés.
- Seguridad: confirmado
- Arreglo propuesto: `costeVeneno: 5` siempre. Tamaño S.

### [Media] 2024: la Furia no recupera un uso con el descanso corto
- Dónde: `src/domain/rasgosAuto.ts:243`
- Edición: 2024
- Qué falla: bárbaro 2024 gasta sus 2 furias, hace un descanso corto y sigue con 0. En 2024 el descanso corto devuelve una. La recarga es «Descanso largo» en las dos ediciones; debería ser `CORTO_DEVUELVE_UNO` en 2024, como Segundo aliento y Canalizar divinidad.
- Seguridad: confirmado
- Arreglo propuesto: recarga según edición. Tamaño S. (De paso: en 2024 la furia dura hasta el final del turno siguiente y se alarga hasta 10 minutos; aquí siempre es 1 minuto. Leve.)

### [Media] 2024: la propiedad Pesada aplica la regla de 2014
- Dónde: `src/domain/hoja.ts:403`
- Edición: 2024
- Qué falla: un mediano con FUE 16 y espadón tiene desventaja en 2024 (no debería) y un humano con FUE 10 no la tiene (debería). En 2024 la desventaja es por FUE menor de 13 (cuerpo a cuerpo) o DES menor de 13 (a distancia), no por tamaño.
- Seguridad: confirmado
- Arreglo propuesto: bifurcar por `h.edicion`. Tamaño S.

### [Media] Quedar incapacitado no rompe la concentración
- Dónde: `src/domain/condiciones.ts:281` (`cambiarCondiciones`), `src/domain/automatizacion.ts:30-50`
- Edición: ambas
- Qué falla: la concentración solo se acaba al cruzar a 0 PV. Poner «paralizado», «aturdido» o «incapacitado» a quien mantiene Bendecir deja el efecto en todos sus objetivos. En las dos ediciones, quedar incapacitado la rompe.
- Seguridad: confirmado en el dominio; probable en conjunto (no he leído si la interfaz lo hace aparte)
- Arreglo propuesto: en la misma reacción automática que mira los PV, comparar condiciones antes y después y llamar a `terminarConcentracion`. Tamaño S.

### [Media] La salvación de muerte ignora los bonos a todas las salvaciones
- Dónde: `src/domain/automatizacion.ts:108-115`
- Edición: ambas
- Qué falla: con Bendecir (+1d4 a `salv:todas`), una Capa de protección (+1) o el Aura de protección, la tirada sigue siendo un d20 pelado. Solo mira el agotamiento y un texto literal «ventaja en salvaciones de muerte» (`:110`). Según las reglas es una salvación y esos bonos cuentan.
- Seguridad: confirmado
- Arreglo propuesto: construir un `Valor` con `aplicar(valor(0), mods, ['salv:todas'])` y tirarlo con `tiradaDeValor`. Tamaño S.

### [Media] Pasar el tiempo por personaje desincroniza los efectos compartidos
- Dónde: `src/domain/uso.ts:321-334` (`pasarTiempo`), `:337` (`descansarEfectos`)
- Edición: ambas
- Qué falla: el tiempo baja solo para los personajes elegidos. Si Bendecir está en tres y el descanso corto lo hacen dos, a dos se les acaba y al tercero le queda el minuto entero; si quien se concentra está entre los que descansan, su copia caduca pero no arrastra a las demás (el arrastre por `lanzamientoId` solo existe en `quitarEfecto`).
- Seguridad: confirmado
- Arreglo propuesto: al caducar un efecto con `lanzamientoId` y concentración, quitarlo en todos; a medio plazo, reloj de campaña único (ver bloque 2, pregunta 4). Tamaño S / M.

### [Leve] La CD de concentración está duplicada y una copia ignora el tope de 2024
- Dónde: `src/domain/lanzamiento.ts:504` frente a `src/domain/automatizacion.ts:53`
- Edición: 2024
- Qué falla: un aliado atrapado que recibe 70 de daño ve «CD 35» en la nota del conjuro; `cdConcentracion` daría 30.
- Seguridad: confirmado
- Arreglo propuesto: usar `cdConcentracion(n, edicionDe(e))`. Tamaño S.

### [Leve] 2024: se puede hacer un descanso corto con 0 PV
- Dónde: `src/domain/descanso.ts:130`, `:180`
- Edición: 2024
- Qué falla: solo el descanso largo exige 1 PV. En 2024 el corto también; aquí un personaje a 0 PV gasta dados de golpe y se levanta.
- Seguridad: probable (la regla de 2024 la cito de memoria)
- Arreglo propuesto: `motivoSinDescanso(p, tipo, edicion)`. Tamaño S.

### [Leve] El crítico pierde dados cuando hay más de 10 de un tipo
- Dónde: `src/domain/dados.ts:289-290` (`doblar`)
- Edición: ambas
- Qué falla: un Ataque furtivo de 11d6 en crítico tira 20d6, no 22d6: cada tipo se recorta a `MAX_DADOS` sin avisar. Y `:228` descarta en silencio los dados propios del crítico si no caben.
- Seguridad: confirmado
- Arreglo propuesto: pasar lo que no cabe al modificador como media, o avisar en el motivo de la tirada. Tamaño S.

### [Leve] El daño puede salir negativo y restar a otras partes
- Dónde: `src/domain/dados.ts:145` (`total`), `src/domain/ataques.ts:95`, `src/domain/lanzamiento.ts:499`
- Edición: ambas
- Qué falla: 1d4−3 con un 1 da −2. `tiradaDano` solo acota a 0 cuando no hay dados, y en `prepararDanoConjuro` una parte negativa se resta de las demás. El mínimo de un daño es 0.
- Seguridad: confirmado (caso raro)
- Arreglo propuesto: acotar a 0 cada tirada de daño donde se consume. Tamaño S.

### [Leve] La mitad por salvación se redondea por tipo de daño, no sobre el total
- Dónde: `src/domain/lanzamiento.ts:498-499`
- Edición: ambas
- Qué falla: 7 de fuego y 7 de frío, salvación superada: da 3 + 3 = 6; lo correcto es la mitad de 14, 7.
- Seguridad: confirmado
- Arreglo propuesto: sumar primero y partir después cuando no hay resistencias de por medio. Tamaño S.

### [Leve] El daño de Furia se suma también a los ataques con DES
- Dónde: `src/domain/rasgosAuto.ts:118`
- Edición: ambas
- Qué falla: bárbaro con estoque sutil y DES mayor que FUE suma +2 de furia; solo debería con ataques de FUE.
- Seguridad: confirmado
- Arreglo propuesto: objetivo de modificador nuevo `dano:fue` o filtro por característica en `ataqueCon`. Tamaño S.

### [Leve] Crear un espacio con puntos de hechicería exige tener uno gastado
- Dónde: `src/domain/rasgosAuto.ts:376`, `:480-482`
- Edición: ambas
- Qué falla: un hechicero con todos los espacios de nivel 1 no puede crear otro; las reglas dejan crear uno adicional.
- Seguridad: confirmado (simplificación consciente, probablemente)
- Arreglo propuesto: admitir espacios extra hasta el descanso largo. Tamaño M.

### [Leve] Cambiar de edición no pone al día los usos ya guardados
- Dónde: `src/domain/ediciones.ts:24`, `src/domain/rasgosAuto.ts:495`
- Edición: ambas
- Qué falla: `cambiarEdicion` solo cambia la bandera. Segundo aliento guardado con 1 uso (2014) sigue con 1 al pasar a 2024 hasta que el personaje sube de nivel.
- Seguridad: probable (no he leído si la interfaz llama a `ajustarUsosPorNivel` al cambiar)
- Arreglo propuesto: recorrer los personajes con `ajustarUsosPorNivel` dentro de `cambiarEdicion`. Tamaño S.

### [Leve] Cualquier texto de recarga que no diga «corto» recarga con el descanso largo
- Dónde: `src/domain/uso.ts:151-156`
- Edición: ambas
- Qué falla: una recarga escrita «Nunca» o «1 vez» se recupera al amanecer.
- Seguridad: confirmado
- Arreglo propuesto: reconocer «nunca / no se recarga» y devolver null. Tamaño S.

### [Leve] Efectos de un clic que no cumplen su conjuro
- Dónde: `src/domain/uso.ts:361`, `:363`
- Edición: ambas
- Qué falla: «Acelerar» suma 30 pies fijos (debería doblar la velocidad: un enano con 25 pasa a 55 en vez de 50) y «Ayuda» sube el máximo pero no los PV actuales (el conjuro lanzado desde `lanzamiento.ts` sí lo hace).
- Seguridad: confirmado
- Arreglo propuesto: `subePvActual` también en la plantilla y un modificador «velocidad ×2». Tamaño S.

### [Leve] Dos generadores de azar distintos
- Dónde: `src/domain/uso.ts:18`, `:62`, `:172` (Math.random) frente a `src/domain/dados.ts:126` (`azar`, criptográfico y sin sesgo)
- Edición: ambas
- Qué falla: pociones y recargas tiran con `Math.random`; el resto con `crypto`. No cambia las reglas, pero son dos motores de dados y dos tipos `Tirada` con el mismo nombre (`uso.ts:12` y `dados.ts:46`).
- Seguridad: confirmado
- Arreglo propuesto: que `uso.ts` use `parsearFormula` + `azar` y borrar su `tirar`. Tamaño M.

### [Leve] Reglas colgadas de textos y lógica duplicada
- Dónde: `src/domain/ataques.ts:35` (una tirada es salvación si su motivo lo dice), `src/domain/automatizacion.ts:110` (ventaja por texto literal), `src/domain/uso.ts:31` (la curación se lee del texto «Recuperas…»), `src/domain/rasgosAuto.ts:216-289` (rasgos reconocidos por nombre), `src/domain/tipos.ts:9` (el dominio importa un tipo de `src/ui/`)
- Edición: ambas
- Qué falla: nada hoy, pero un cambio de redacción cambia la regla. Además `norm`/`normal` está copiada en cinco archivos, las abreviaturas de característica en tres (`efectosAtaque.ts:190`, `lanzamiento.ts:150`, catálogo) y el ayudante `fijar`/`conPj` en tres.
- Seguridad: confirmado
- Arreglo propuesto: mover `ClaveIcono` al dominio, un `texto.ts` con `norm` y las abreviaturas, y campos explícitos (`esSalvacion`, `ventajaMuerte`) en vez de expresiones regulares. Tamaño M.

### [Media] Curar a un personaje muerto lo resucita
- Dónde: `src/domain/personajes.ts:56-68` (`cambiarPv`), `src/domain/automatizacion.ts:44-46`, `src/domain/lanzamiento.ts:321-328`
- Edición: ambas
- Qué falla: un personaje con tres fallos (muerto) a 0 PV recibe Curar heridas o una poción: `cambiarPv` le sube los PV y `reaccionarPv` borra las salvaciones de muerte y la inconsciencia. Queda vivo. Solo Revivir y similares (`curaFija.soloCaidos`) deberían poder.
- Seguridad: confirmado en el dominio (añadido al leer `personajes.ts` en el bloque 2)
- Arreglo propuesto: en las curaciones normales, saltar a quien tenga `estadoMuerte === 'muerto'` y decirlo en la tarjeta. Tamaño S.

### [Leve] La carga variante no es una herramienta opcional
- Dónde: `src/domain/hoja.ts:149-153`, `src/domain/reglas.ts:363`, `src/domain/herramientas.ts:8`
- Edición: ambas
- Qué falla: los tramos Cargado y Sobrecargado y el bloqueo por sobrepeso se aplican siempre; no hay herramienta `carga` que una campaña pueda apagar, al contrario que el hambre. Choca con la norma de «sistemas opcionales por campaña».
- Seguridad: confirmado
- Arreglo propuesto: herramienta `carga` (por defecto encendida) consultada con `usa(e, 'carga')`. Tamaño S.

### Comprobado y correcto
Para no repetirlo en otra auditoría: bono de competencia, modificadores, tabla de PX, ventaja y desventaja
combinadas (`combinarModos`), crítico mirando solo el d20 que cuenta, crítico que dobla dados y no modificador,
resistencia más vulnerabilidad (mitad y luego doble), inmunidad, PG temporales que no se suman, salvaciones de
muerte (20 natural, 1 natural, daño a 0 PV, muerte por daño masivo), dados de golpe en multiclase y su
recuperación por edición (mitad en 2014, todos en 2024; mínimo 0 o 1 por dado), agotamiento de las dos
ediciones, condiciones que cambian en 2024 (aturdido sin velocidad 0, incapacitado e iniciativa, invisible),
Castigo divino, Inspiración bárdica, Canalizar divinidad, Chispa divina, ki, puntos de hechicería, Segundo
aliento, carga variante, CA con armadura media y pesada, Armadura de mago, defensa sin armadura con escudo,
mano secundaria y versátil.

## Bloque 2. Preparación para el VTT

Leídos enteros los 9 archivos del bloque, más `supabase/esquema.sql`, `supabase/03-borrar-campanas.sql` y
`DECISIONES.md` (hacían falta para la pregunta 3). No he leído la interfaz ni el almacén que envuelve las
operaciones, así que lo que dependa de ellos va como «probable».

### 1. ¿Aguanta varias personas editando a la vez?

**Hoy sí, para fichas e inventario. Para un tablero, no.**

Cómo funciona: toda la campaña es una fila de `parties` con el estado en JSON y un número de versión
(`supabase/esquema.sql:6-12`). Cada cambio es una función `Estado → Estado`; se guarda con «actualiza si la
versión sigue siendo N» (`src/store/sincro.ts:186-188`) y, si otro guardó antes, se baja su estado y se
vuelven a aplicar encima los cambios pendientes (`sincro.ts:161-209`). El patrón preparar/aplicar del dominio
(los dados se tiran una vez, el plan se repite igual) encaja bien con esto y es de lo mejor del proyecto.

Quién gana: si dos jugadores tocan cosas distintas, se conservan las dos. Si tocan lo mismo, gana el segundo
en llegar; y si su cambio ya no vale (el objeto lo cogió otro), se descarta y la pantalla lo avisa
(`sincro.ts:174-177`).

Dónde se pierden cambios:

- **[Grave para el VTT] Estado entero en una fila y cambios que no se pueden guardar.** Cada guardado envía
  la campaña completa, con biblioteca, bestiario y 150 entradas de registro (`sincro.ts:187`,
  `src/domain/registro.ts:11`); cada conflicto obliga a bajarla entera y reintentar (`sincro.ts:194-200`). Con
  fichas moviéndose varias veces por segundo, los clientes se pasarían el rato reintentando. Además los
  cambios pendientes son funciones en memoria (`sincro.ts:59`): si se cierra o recarga la pestaña sin
  conexión, se pierden sin aviso. Confirmado. Tamaño L.
- **[Media] Guardar la ficha o las condiciones pisa lo que otro cambió mientras tanto.** `guardarPersonaje`
  sustituye el personaje entero por la copia del editor (`src/domain/personajes.ts:46-50`): si el DM le quita
  10 PV mientras el jugador tiene el editor abierto, al guardar vuelven los PV, efectos y espacios antiguos.
  `cambiarCondiciones` escribe la lista completa (`src/domain/condiciones.ts:288-291`): dos personas que
  marcan a la vez condiciones distintas del mismo personaje dejan solo la de la segunda. Confirmado en el
  dominio; probable en uso real. Arreglo: que el editor guarde solo los campos que edita y que las
  condiciones se cambien con «añadir X / quitar X». Tamaño M.
- **[Leve] Los ids pueden repetirse entre navegadores.** `nuevoId` es la hora en milisegundos más un contador
  que empieza en 0 en cada pestaña (`src/domain/reglas.ts:381-382`). Dos jugadores creando algo en el mismo
  milisegundo sacan el mismo id. Casi imposible hoy; con un tablero en tiempo real, menos. Arreglo:
  `crypto.randomUUID()`, como ya hace el registro. Tamaño S.
- **[Leve] Un error permanente al guardar se reintenta para siempre.** `sincro.ts:189-193` espera 3 s y repite
  ante cualquier error, también ante uno que no se va a arreglar solo (fila demasiado grande, regla de la base
  de datos). La pantalla queda en «sin conexión» sin decir por qué. Tamaño S.
- **[Leve] Dar de baja un personaje deja cabos sueltos.** `eliminarPersonaje` (`personajes.ts:77-89`) no acaba
  los efectos que ese personaje mantenía en otros ni cierra sus peticiones pendientes. Tamaño S.

### 2. ¿Se pueden falsear las tiradas?

**Sí, del todo. Entre amigos no hace falta servidor; para poder fiarse, sí.**

- Los números salen del navegador (`src/domain/dados.ts:126-131`, bien hecho: criptográfico y sin sesgo) y
  viajan tal cual por el canal (`sincro.ts:132-134`) y dentro del estado (`registro.ts:25-29`).
- Quien recibe solo comprueba la forma (`dados.ts:307-318`): que haya entre 1 y 20 dados con valores dentro
  de sus caras. No hay nada que diga que esos valores salieron de un generador, ni que `quien` y `nombre` sean
  de quien envía: se puede enviar un 20 natural a nombre de otro.
- Como cualquiera puede reescribir la fila (pregunta 3), también se puede editar o borrar una tirada ya hecha.
- El selector de modo deja añadir el segundo d20 después de ver el primero (`dados.ts:191-208`). Es cómodo
  («se me olvidó la ventaja»), pero también es repetir tirada.
- `src/dados/mesa.ts` es solo pintura: recibe los valores ya decididos y gira los números para que coincidan
  (`mesa.ts:312-321`, `:463`). No participa en el resultado y vale tal cual.

**[Media]** Recomendación: jugar entre amigos como está. Cuando haya cuentas (pregunta 3), mover la tirada a
una función del servidor (`tirar(formula, motivo)` en Postgres o en una Edge Function) que escriba en una
tabla `tiradas` solo de inserción y firme con el usuario. El cliente sigue animando igual. Tamaño M.

### 3. ¿Quién puede hacer qué, y dónde se comprueba?

**Solo en el cliente. La base de datos está abierta a cualquiera.**

- **[Grave] Cualquiera con la clave pública puede leer, cambiar y borrar todas las campañas.** Las políticas
  son `using (true)` para leer, crear, actualizar (`supabase/esquema.sql:21-23`) y borrar
  (`supabase/03-borrar-campanas.sql:10`), y lo mismo para subir y borrar imágenes (`esquema.sql:38-42`). La
  clave pública va en el JavaScript de la web. El comentario «el código de la party hace de contraseña»
  (`esquema.sql:15`) no se cumple: con lectura abierta, una consulta sin filtro devuelve todas las filas con
  sus códigos. `DECISIONES.md` §2 acepta que no hay protección dentro de una mesa, pero esto alcanza a
  cualquier visitante y a todas las mesas. Confirmado leyendo las políticas; no lo he probado contra el
  proyecto real.
- **Los roles son una elección del navegador** guardada en `localStorage` (`src/store/campanas.ts:140-149`).
  `motivoSinPermiso` (`src/domain/roles.ts:43-51`) decide: DM todo, espectador nada, jugador lo suyo y el
  alijo. El propio archivo avisa de que no protege (`roles.ts:1-4`).
- **[Media] Las funciones del dominio no reciben el rol.** `moverObjeto`, `cambiarPv`, `resolverPeticion`
  (`src/domain/peticiones.ts:49`) y el resto aceptan cualquier llamada; la comprobación vive en la interfaz.
  Un servidor no podría reutilizarla sin reescribirla. Y la identidad antigua va por nombre:
  `personajeDelJugador` compara el primer nombre (`reglas.ts:18`), así que «Ana la Roja» y «Ana la Gris» son
  la misma jugadora.
- **[Grave para el VTT] Lo secreto viaja a todos.** Los mensajes privados se guardan en el estado común y
  solo se filtran al pintar (`registro.ts:45`); las bolsas privadas y las fichas ocultas igual
  (`src/domain/tipos.ts:499-502`, `:523-524`). Cualquier jugador las lee en la pestaña de red. Hoy es una
  anécdota; con niebla de guerra, fichas ocultas y notas del máster, es el fallo que rompe el tablero.

Arreglo en dos pasos: primero cerrar la tabla con funciones que exijan el código (S/M); después cuentas
anónimas de Supabase, una tabla de miembros con su rol y políticas por pertenencia (M). Ver la hoja de ruta.

### 4. ¿Las condiciones y efectos llevan duración en rondas o turnos?

**Los efectos, a medias. Las condiciones, no.**

- Los efectos temporales tienen duración en segundos, «hasta un descanso» o indefinida
  (`tipos.ts:83-86`), con la ronda como 6 s (`src/domain/uso.ts:223`). No existe «hasta el inicio o el final
  del turno de alguien», que es como duran Golpe aturdidor, Escudo o media lista de conjuros.
- El tiempo solo avanza a mano y por personaje (`uso.ts:321`), no con un reloj de la campaña ni con el paso de
  turno. Ver el hallazgo de desincronización del bloque 1.
- **[Media] Las condiciones son textos sueltos** (`tipos.ts:305`): sin duración, sin quién la causó, sin
  salvación para quitársela al final del turno. El agotamiento es un número aparte (`tipos.ts:307`).
- La concentración sí está bien enlazada: cada efecto lleva `lanzadorId` y `lanzamientoId`
  (`tipos.ts:97-100`) y al perderla se quita en todos los objetivos (`uso.ts:307-318`). Vale tal cual.
- No hay ronda, turno ni orden de iniciativa en ningún sitio del estado (`tipos.ts:719-734`). La hoja calcula
  el bono de iniciativa (`src/domain/hoja.ts:194-195`) pero nadie lo tira ni lo guarda.

### 5. ¿Qué falta para un tablero, qué se rehace y qué vale?

**Falta todo lo espacial y lo de combate; el motor de reglas vale.**

Falta en el dominio:

- **[Media] Un «actor» común.** Todo va por `Personaje`: `hoja`, `cambiarPv`, `recibirDano`, `aplicarEfecto`.
  Una criatura es una ficha de bestiario con textos libres (`tipos.ts:552-588`: `salvaciones: string`, `pv`
  como número de referencia) y los enemigos no tienen estado: «su resultado queda en la tarjeta y lo aplica
  la mesa» (`src/domain/lanzamiento.ts:4-5`). Sin PV, condiciones ni efectos de monstruo no hay combate en
  tablero.
- Escenas y mapa: imagen de fondo, cuadrícula (5 pies por casilla), capas.
- Fichas: posición, tamaño (el `Tamano` de `tipos.ts:39` sirve, falta «gargantuesco»), a qué actor
  representan, quién las controla, si están ocultas.
- Combate: orden de iniciativa, ronda y turno actuales, acción, acción adicional y reacción gastadas.
- Distancias con número. Hoy el alcance de un conjuro es un texto (`tipos.ts:228-229`), el rango de un arma
  también (`tipos.ts:462`) y el alcance de 10 pies es una nota (`hoja.ts:430`). La velocidad y los sentidos
  sí son números en pies (`hoja.ts:70`, `:80`) y valen. `src/domain/distancias.ts` solo traduce textos
  antiguos de metros.
- Áreas: no hay forma ni tamaño (cono de 15, esfera de 20). `ObjetivosConjuro` con tipo `punto`
  (`tipos.ts:180-186`) es la semilla: hoy se marcan a mano los aliados atrapados.
- Visión: paredes, luz, línea de visión, niebla. La visión en la oscuridad y la vista ciega ya salen de la
  hoja en pies y se podrán usar.

Hay que rehacer:

- Guardado y sincronización (`sincro.ts`, `esquema.sql`): de una fila con todo a tablas por tipo, registro
  solo de inserción y cambios con nombre que se puedan guardar y validar.
- Permisos: de la interfaz al servidor.
- Condiciones y duraciones: de textos y segundos a objetos con origen y final ligado a un turno.
- Dónde vive lo secreto: fuera del estado que reciben todos.

Vale tal cual:

- `dados.ts` y `mesa.ts`: la tirada y su animación ya están separadas.
- `hoja.ts`, `efectos.ts`, `condiciones.ts`, `ediciones.ts`: la hoja derivada con desglose y las reglas por
  edición.
- El patrón preparar/aplicar de `lanzamiento.ts`, `rasgosAuto.ts`, `uso.ts` y `descanso.ts`: es justo lo
  que necesita un servidor con autoridad o un registro de sucesos.
- `herramientas.ts`: el tablero, la iniciativa y la niebla entran como herramientas nuevas sin tocar nada.
- `registro.ts` y `efectosAtaque.ts`: el chat con ataque, confirmación de impacto y daño colgando del
  ataque ya es el flujo de Roll20; solo le falta apuntar a una ficha como objetivo.
- `roles.ts`: el reparto DM / jugador / espectador y las peticiones entre jugadores, como modelo.

## Hoja de ruta hacia el VTT

> Ampliada en [`docs/vtt/ANALISIS.md`](../vtt/ANALISIS.md) (2026-11-21): análisis de Roll20, Nivel20, Owlbear Rodeo,
> Foundry y BG3, y los dos listados (antes del tablero y al construirlo).

Cada paso deja la app funcionando. Los tamaños son S (una sesión corta), M (una o dos sesiones), L (varias).

1. **Lote de arreglos de reglas** (S). Los hallazgos de tamaño S del bloque 1: visión a 60 pies, Imposición
   de manos, Furia y Pesada en 2024, curar a un muerto, concentración al quedar incapacitado, salvación de
   muerte con bonos, CD de concentración única. No depende de nada. Sirve un modelo barato.
2. **Cerrar la base de datos** (S/M). Quitar las políticas abiertas y leer, guardar y borrar con funciones
   que exijan el código de la campaña. El código pasa a ser de verdad una contraseña. No depende de nada.
3. **Cuentas anónimas y miembros** (M). Sesión anónima de Supabase por navegador, tabla
   `miembros (campaña, usuario, rol, personaje)` y políticas por pertenencia. El rol deja de vivir en
   `localStorage`. Depende de 2.
4. **Cambios con nombre** (M). Sustituir las funciones en memoria por acciones serializables
   (`{ tipo: 'mover-objeto', … }`) con quién las hace; cola guardada en el navegador; `motivoSinPermiso`
   dentro del dominio. De paso, guardar la ficha por campos y las condiciones por añadir y quitar. Depende de 3.
5. **Partir el estado en tablas** (L). Personajes, objetos, registro solo de inserción, biblioteca y
   bestiario, cada uno con su versión; lo secreto del máster en tablas que los jugadores no pueden leer.
   Depende de 3 y 4. Es el paso más caro y el que desbloquea el tablero.
6. **Actor común** (M). Personajes y criaturas instanciadas con PV, condiciones y efectos; `hoja`,
   `recibirDano` y `aplicarEfecto` pasan a aceptar un actor. Se puede empezar en el dominio antes de 5.
7. **Combate** (M). Herramienta `iniciativa`: tirar y ordenar, ronda y turno, duraciones «hasta el inicio o
   el final del turno de X», condiciones como objetos con origen y salvación, reloj de campaña único.
   Depende de 6.
8. **Escena y fichas** (L). Herramienta `tablero`: mapa, cuadrícula de 5 pies, fichas con posición y tamaño,
   mover gastando velocidad, medir en pies. Movimientos por canal efímero y guardado al soltar. Depende de 5 y 6.
9. **Alcances y áreas con número** (M). Alcance y área de conjuros y armas como datos (pies y forma),
   plantillas sobre el mapa y objetivos elegidos por ficha en lugar de por lista. Depende de 8.
10. **Visión y niebla** (L). Paredes, luz, línea de visión con los sentidos de la hoja, niebla por jugador
    servida desde el servidor. Depende de 3, 5 y 8.
11. **Tiradas en el servidor** (M, opcional). Solo si queréis poder fiaros sin miraros. Depende de 3.

## Arreglos aplicados

Lote de arreglos pequeños (tamaño S) del bloque 1, aplicado en `src/domain/` con un test cada uno:

1. Visión en la oscuridad de raza: 60 pies (`hoja.ts`).
2. 2024: Imposición de manos con `costeVeneno: 5` siempre (`rasgosAuto.ts`).
3. 2024: Furia con `CORTO_DEVUELVE_UNO` (`rasgosAuto.ts`).
4. Pesada: en 2024 por FUE/DES menor de 13; en 2014 sigue por tamaño (`hoja.ts`).
5. Curar a un muerto: `cambiarPv` ignora curaciones positivas si `estaMuerto` salvo `{ resucita: true }` (lo pasa `aplicarLanzamiento` con `soloCaidos`); `lanzamiento.ts`, `uso.ts` (`aplicarUso`) e Imposición de manos (`rasgosAuto.ts`) lo avisan o lo saltan. `estaMuerto` vive en `personajes.ts` para evitar el ciclo con `automatizacion.ts`.
6. Incapacitado rompe la concentración, en `reaccionarPv` (`automatizacion.ts`), comparando condiciones antes y después.
7. Salvación de muerte con los bonos de `salv:todas` (valor y dados).
8. `lanzamiento.ts` usa `cdConcentracion(n, edicionDe(e))`.
9. Daño de las partes de un conjuro acotado a 0 en `prepararDanoConjuro`.
10. `descansoDeRecarga` devuelve null para «nunca» / «no se recarga» / «sin recarga».
11. Nueva `cambiarEdicionYUsos` en `rasgosAuto.ts` (con `ajustarUsosPorNivel` para todos los personajes); `ediciones.ts` no puede importarla sin ciclo, así que `store/cofre.tsx` la llama en lugar de `cambiarEdicion`.

No se pudo / queda (cerrado el 2026-12-17):
- Arreglo 9 en `ataques.ts`: **hecho** (desde el 2026-12-02). `tiradaDano` lleva `minimo: 0` y `total()`/`partesDe()` (dados.ts) acotan cada parte a 0 en todas las pantallas; prueba en `ataques.test.ts` («1d4−3 con un 1 hace 0»).
- Arreglo 5, curación a mano sobre un muerto: **hecho**. Sigue sin hacer efecto (regla), pero ahora se avisa desde todas partes (`curaAMuerto` en `store/areas/combate.ts`: el panel de vida de la columna, la ficha individual y la Mesa); antes solo lo decía la ficha individual. Para revivirlo por error se le quitan los fallos de muerte en su ficha. Prueba e2e `e2e/curar-muerto.e2e.ts`.

Revisión del resto del bloque 1 (2026-12-17), lo que no estaba en la lista de arriba:
- Multiclase (característica de conjuros y defensa sin armadura): **ya estaba hecho**. `hoja.ts` mira todas las clases (`todasClases`), la primera que lanza, la característica propia de cada conjuro y la mejor defensa sin armadura.
- Pasar el tiempo por personaje: **hecho**. `pasar-tiempo` ya pasaba a todos; ahora también el descanso (`descansarEfectos` pasa el tiempo a todos los personajes, y los «hasta un descanso» solo acaban en quien descansa) y el descanso baja las condiciones con duración de tiempo (`pasarTiempoCondiciones` en `descansar`). El arrastre por `lanzamientoId` deja de hacer falta para este caso: todas las copias bajan a la vez.
- 2024: descanso corto con 0 PV: **hecho** (`motivoSinDescanso` en `descanso.ts`). La regla: el glosario de 2024 pide al menos 1 PV para empezar un descanso corto; lo he contrastado en buscadores, pero no con el texto completo del libro.
- El crítico pierde dados: **hecho**. Era peor de lo descrito: `{d6:8, d8:4}` doblado daba 24 dados, que `esTirada` rechaza. Nueva `ajustarAMesa` (dados.ts): lo que pasa de 20 dados sale del tipo con más dados y suma su media al modificador; lo usan `dadosCriticos` y `tiradaDano` (también los extras que antes se cortaban con `break`), y el motivo dice «N dados como media».
- Mitad por salvación por tipo: **hecho**. `mitadDelTotal` (lanzamiento.ts) en `prepararDanoConjuro` y en `ataqueCriatura.ts`, que tenía el mismo fallo. Las resistencias se siguen aplicando a cada tipo.
- Furia con ataques de DES: **ya estaba hecho** (objetivo `dano:fue` / `dano:cac:fue`, que `hoja.ts` solo aplica con FUE).
- Crear un espacio con puntos de hechicería exige uno gastado: **hecho** (2026-12-17, más tarde). Campo nuevo `espaciosCreados` en el personaje: `espaciosConExtra` los suma, `gastarEspacio` los gasta los primeros (y desaparecen), `descansarEspacios` los borra con el descanso largo. Si hay uno gastado de ese nivel, se recupera como antes. De paso, las opciones de crear siguen la tabla de nivel mínimo de hechicero (2, 3, 5, 7, 9) en vez de los espacios que tenga, que en multiclase dejaba crear niveles de más. En la ficha se pintan en violeta.
- Efectos de un clic: **hecho**. Objetivo nuevo `velocidadDoble` (Acelerar, también en el compendio 2014 y 2024; el de 2024 ganó además la acción de más) y `subePvActual` en las plantillas de efecto (Ayuda); `aplicarEfecto` lo aplica y no lo guarda.
- Dos generadores de azar: **ya estaba hecho** (`uso.ts` usa `azar` de dados.ts y su tirada se llama `TiradaUso`).
- Reglas colgadas de textos y lógica duplicada: **hecho** (2026-12-17, más tarde), con lo que quedaba de cada punto:
  - `ClaveIcono` vive en `domain/tipos.ts`; `ui/iconosObjeto.ts` comprueba con `satisfies` que tiene esas claves. El dominio ya no importa nada de `src/ui/`.
  - `tiradaDeValor` no deduce la salvación del motivo: quien tira lo dice (`{ salvacion: true }` en la tabla de Estadísticas, la concentración y las salvaciones de los aliados atrapados por un conjuro).
  - La ventaja en las salvaciones de muerte va con `aplicaA: ['salv:muerte']` (objetivo nuevo) y se lee de todos los modificadores, no solo de los efectos. Había un fallo escondido: Durable (2024) decía «Ventaja en **las** salvaciones de muerte» y la expresión regular no la reconocía; además era una dote y solo se miraban los efectos. Compendio (Durable, Faro de esperanza 2014 y 2024) y scripts al día. Los personajes que ya tengan Durable guardada siguen con la nota antigua hasta que se vuelva a añadir la dote.
  - `norm`: las dos copias que quedaban (`accionesComunes.ts`, `economia.ts`) usan `texto.ts`; las tres tablas «nombre → característica» (`actor.ts`, `monstruo.ts`, `maniobras.ts`) son una, `CARACTERISTICA_DE_NOMBRE` en `texto.ts`. Las abreviaturas de característica (`ABREV_CAR`) y `fijar`/`conPj` ya no estaban repetidos.
  - Se quedan así, a propósito: la curación leída de «Recuperas 2d4+2 PV» (`uso.ts`) es solo la reserva de los objetos escritos a mano sin `tiradaUso`; y los rasgos reconocidos por nombre (`rasgosAuto.ts`) son la forma de automatizar lo que llega del importador y de la ficha a mano, sin un campo que lo diga.
- Carga variante no opcional: **hecho**. Herramienta `carga` (encendida por defecto, también en las campañas que ya existen). Apagada, no hay tramos ni penalizaciones; la carga máxima (FUE × 15 lb) sigue valiendo, que es regla básica.

## Cierre de la base de datos

> **Aplicado el 2026-11-21** (`04` y `05`, migración `cerrar_parties`) y comprobado con la clave pública: la tabla ya no se lee directamente y las imágenes van por la cabecera `x-party`, que Supabase sí expone.

Paso 2 de la hoja de ruta: que el código de la campaña sea de verdad una contraseña, sin cuentas todavía. **Todo el SQL está escrito pero sin probar contra Supabase** (no se ejecutó nada); lo mismo la cabecera `x-party` de las imágenes. Lo que hay:

- `supabase/04-funciones-por-codigo.sql`: funciones `security definer` (`leer_party`, `version_party`, `crear_party`, `guardar_party`, `resumen_parties`, `borrar_party`) que solo `anon` puede ejecutar. Es aditivo: los clientes viejos siguen funcionando.
- `supabase/05-cerrar-parties.sql`: quita las políticas abiertas de `parties`, saca la tabla de la publicación `supabase_realtime` y limita las imágenes a la carpeta de la cabecera `x-party`.
- `src/store/sincro.ts`: ya no consulta la tabla; usa las funciones y un cliente de Supabase por código con la cabecera `x-party`.

Pasos, en este orden:

1. Ejecuta `supabase/04-funciones-por-codigo.sql` en el SQL Editor. Comprueba con `select * from public.leer_party('TUCODIGO');`.
2. Despliega la app nueva y prueba con una campaña que no importe: abrir, guardar un cambio, crear una campaña, subir una imagen.
3. Comprueba que **todos** los navegadores de la mesa tienen la versión nueva (recarga cada uno; un móvil con la pestaña abierta desde hace días puede seguir con la vieja).
4. Ejecuta `supabase/05-cerrar-parties.sql`. Comprueba que `fetch(URL + '/rest/v1/parties?select=id', { headers: { apikey: CLAVE } })` devuelve `[]` y que la app sigue guardando.

Si se ejecuta `05` antes de tiempo, los navegadores con la versión vieja dejan de poder abrir, guardar, crear o borrar campañas y de subir o limpiar imágenes (verán «sin conexión»). Los datos no se pierden: el bloque «Volver atrás» del propio `05` restaura el acceso abierto.

Riesgos sin probar:
- Las políticas de imágenes leen `current_setting('request.headers', true)::json ->> 'x-party'`. Se da por hecho que la API de almacenamiento de Supabase expone ahí las cabeceras de la petición; si no lo hace, subir, listar y borrar imágenes fallará tras `05` (las ya subidas se siguen viendo, el bucket es público). Pruébalo justo después de `05` y, si falla, restaura las tres políticas de imágenes del bloque de deshacer.
- Quien conoce el código sigue pudiendo todo: no hay roles en el servidor. Y quien conozca un código puede listar las imágenes de esa carpeta, no las de otras.

## Cierre del bloque 2 (2026-12-21)

Repaso de los hallazgos del bloque 2 contra el código de `main` (50fd5db) y el servidor. La hoja de ruta del VTT
(`docs/vtt/ANALISIS.md`, A.1 y A.2) ya había resuelto casi todo:

- Base de datos abierta: **hecho** (04, 05; la tabla no se lee directamente).
- Toda la campaña en una fila y cambios que se pierden al recargar: **hecho**. Estado en tablas con versión por fila
  (08 y siguientes) y acciones con nombre guardadas en `localStorage` (`store/sincro.ts`, `store/sincroTablas.ts`).
- Lo secreto viaja a todos: **hecho** en las tablas (`fila_para` filtra por miembro y rol) y, desde hoy, también fuera de
  ellas (ver abajo).
- Roles en el navegador y comprobación solo en la interfaz: **hecho**. Miembros con rol en el servidor (06, 07) y
  `aplicar_accion` comprueba dueño, DM y versión; `motivoAccion` vive en el dominio (`domain/acciones.ts`).
- Guardar la ficha pisa lo de otro y condiciones con la lista entera: **hecho** (`cambiar-ficha` con `campos`;
  `condiciones` con `anadir` / `quitar`; el servidor guarda `set` / `unset` por campo).
- Ids repetibles: **hecho** (`nuevoId` con `crypto.randomUUID`). Error permanente reintentado sin fin: **hecho**
  (`esErrorPermanente` en `sincro.ts`).
- Condiciones como texto sin duración: **hecho** (`DetalleCondicion`: origen, fuente, duración y salvación). Actor común,
  instancias, iniciativa y turnos: hechos (A2.1, A2.2, A3).

Arreglado hoy:

1. **[Grave] `leer_party` daba lo secreto de las campañas en tablas.** Con el código bastaba para recibir
   `estado_de_tablas` entero: notas del DM, mensajes privados, bolsas privadas y criaturas ocultas. `resumen_parties`
   daba además los personajes con sus notas del DM. `supabase/28-cerrar-una-fila.sql`: `leer_party` falla con una
   campaña en tablas y pide recargar; `resumen_parties` quita `notasDm`. Antes se miraron los registros de la API: en
   24 h, ninguna llamada a `leer_party` ni a `guardar_party`. Comprobado como `anon`: `leer_party('<campaña-C>')` falla y
   el resumen sale sin notas.
2. **<campaña-C> y <campaña-D> pasadas a tablas** con `pasar_a_tablas` (respaldo en `respaldos`). Ya no queda ninguna campaña en
   una fila. `leer_party`, `guardar_party` y `crear_party` siguen para las campañas que se crean en una fila y pasan a
   tablas al momento (o se quedan si el navegador no tiene sesión).
3. **[Leve] Dar de baja un personaje dejaba cabos sueltos.** `eliminar-personaje` acaba lo que mantenía con
   concentración en otros (`terminarConcentracion`) y cancela sus peticiones pendientes, las que hizo y las que le
   hicieron (`eliminarPersonaje` en `personajes.ts`). Como toca filas de otros, `eliminar-personaje` entra en
   `tablas_tocan_otros` (en el mismo SQL 28). Pruebas en `acciones.test.ts`.

Decidido no hacer: **tiradas en el servidor** (pregunta 2, paso 11 de la hoja de ruta). Entre amigos no hace falta; se
retoma si se pide.

Con esto el bloque 2 queda cerrado.
