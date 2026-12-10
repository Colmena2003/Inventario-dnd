# Repaso de reacciones (2026-12-10, `mesa/p3-reacciones`)

Pasada por **todos los conjuros de reacción** del compendio (`src/data/compendio/hechizos.json`, coste «Reacción») y por
los rasgos de clase, subclase, raza y dote que usan la reacción (unos 100, sacados de `clases.json`, `razas.json`,
`dotes.json` y `opciones.json`). Para cada uno: qué hace la app hoy. Enlazado desde `ANALISIS-AUTOMATIZACIONES.md` (P3)
y `ESTADO-MESA.md`.

Leyenda:
- **Ventana**: sale en el aviso del golpe que espera (P1, `domain/ventanaRespuesta.ts`).
- **Atajo**: botón de un clic sobre la tirada (P3, `domain/atajosTirada.ts`). Sale en el registro, en la ventana del
  golpe y al fallar una salvación pendiente.
- **Registro**: se ofrece en el registro y se aplica a mano.
- **Texto**: solo texto. Se hace con el «±» (P2) o a mano.

## Conjuros de reacción (16)

| Conjuro | Fuente | Estado |
|---|---|---|
| Escudo (Shield) | PHB / XPHB | ✅ Ventana: +5 a la CA, solo si con eso falla |
| Absorber elementos (Absorb Elements) | XGE | ✅ Ventana (ataques) **y ahora ante salvaciones pendientes** (alientos, áreas): mitad del daño de ese tipo y resistencia hasta su turno. Falta el +1d6 al siguiente golpe cuerpo a cuerpo (2014) |
| Contrahechizo (Counterspell) | PHB / XPHB | ✅ Registro, con su tirada por edición |
| Represión infernal (Hellish Rebuke) | PHB / XPHB | ⚠️ Registro: gasta la reacción y el espacio; la salvación y el fuego, a mano |
| Púas plateadas (Silvery Barbs) | SCC | ✅ **Nuevo** atajo: en la tirada con d20 de una criatura, repite y se queda la peor; gasta reacción y espacio de nivel 1. Abre la ventana del golpe a un aliado. No se ofrece aún en la salvación de una criatura (la tira el Máster y se aplica al momento). La ventaja que da a un aliado, a mano |
| Momento de presciencia (Moment of Prescience) | AU | ✅ **Nuevo** atajo: tu d20 fallado pasa a 20, o el ataque contra ti a 1 (espacio de nivel 8) |
| Contragolpe (Backlash) | FRHoF | ✅ **Nuevo** en la ventana: resta 4d6 + característica de conjuros. El daño de fuerza al atacante, a mano |
| Caída de pluma (Feather Fall) | PHB / XPHB | Texto: no hay caídas en la app |
| Retejer el destino (Reweave Fate) | AU | Texto: repetir con ventaja (dos d20 nuevos) aún no es una pieza; con el «±» se hace en dos pasos |
| Desplazamiento temporal (Temporal Shunt) | EGW | Texto: la salvación de SAB del atacante, a mano |
| Jaula de almas (Soul Cage) | XGE | Texto (narrativo) |
| Don de la palabra (Gift of Gab) | AI | Texto (narrativo) |

## Rasgos que cambian una tirada (atajos)

| Rasgo | De | Cuándo sale | Gasta |
|---|---|---|---|
| Inspiración bárdica (la marca) | Bardo | Tu tirada con d20 | La marca |
| Palabras cortantes | Bardo (Saber) | Tirada de una criatura (ataque, prueba, daño; no salvaciones) | **Reacción** (antes no la gastaba) + un uso de Inspiración |
| Suerte (Lucky) | Dote | Tu d20, o el ataque contra ti que espera | Punto de suerte |
| Doblar la suerte (Bend Luck) | Hechicero (Magia salvaje) | La tirada de otro: +1d4 a un aliado, −1d4 a una criatura | Reacción + 2 puntos (2014) / 1 (2024) |
| Augurio cósmico (Cosmic Omen) | Druida (Estrellas) | Cualquier d20: ± 1d6 según de quién | Reacción + uso (SAB) |
| Indomable (Indomitable) | Guerrero | Tu salvación fallada (2024: + nivel de guerrero) | Uso (1/2/3) |
| Alma de diamante / Superviviente disciplinado | Monje | Tu salvación fallada | 1 ki / foco |
| Pies afortunados (Lucky Footwork) | Harengon | Tu salvación de DES fallada: +1d4 | Reacción |
| Destello protector (Warding Flare) | Clérigo (Luz) | Ataque contra ti (y aliado en 2024 o nivel 6) | Reacción + uso (SAB) |
| Esquiva sombría (Shadowy Dodge) | Explorador (Penumbra) | Ataque contra ti | Reacción |
| Guarda entrópica (Entropic Ward) | Brujo (Primigenio) | Ataque contra ti | Reacción + 1 por descanso |
| Protección (estilo) | Guerrero, paladín, explorador | Ataque a un aliado | Reacción |
| Duelista defensivo | Dote | Ataque cuerpo a cuerpo contra ti: +competencia a la CA | Reacción |
| Defensa gloriosa | Paladín (Gloria) | Ataque contra ti o un aliado: +CAR a la CA | Reacción + uso (CAR) |
| Desvío arcano (Arcane Deflection) | Mago (Guerra) | Ataque contra ti: +2 a la CA | Reacción |
| Maniobra protectora (Warding Maneuver) | Guerrero (Caballero) | Ataque contra ti o un aliado: +1d8 a la CA | Reacción + uso (CON) |
| Escudo rúnico (Runic Shield) | Guerrero (Rúnico) | Ataque a un aliado: se repite | Reacción + uso (competencia) |

Lo que sube la CA se hace restando al ataque. Da lo mismo para saber si impacta, y la nota lo dice.

## Rasgos que restan daño (ventana)

| Rasgo | Estado |
|---|---|
| Esquiva asombrosa (Uncanny Dodge) | ✅ Mitad del daño |
| Desviar proyectiles / ataques | ✅ 1d10 + DES + nivel |
| Aguante de piedra (Stone's Endurance, goliat 2014 y gigante de piedra 2024) | ✅ **Nuevo**: 1d12 + CON, con sus usos |
| Esquiva hadozee (Hadozee Dodge) | ✅ **Nuevo**: 1d6 + competencia |

## Pendiente (siguientes tandas)

- ~~Metamagia~~: hecha (tercera tanda, `metamagia.ts`). Potenciado en los conjuros de ataque (su daño va en el
  mensaje del ataque) aún no.
- **Seguir en pie a 0 PV**: Aguante incansable hecho; faltan Furia incansable y Fortaleza de no muerto (piden salvación).
- ~~Presagio~~: hecho (se guardan al descansar; botón en cualquier d20).
- **Rasgos caseros**: con «Responder a una tirada…» en el formulario (P4), cualquiera de estas piezas se puede poner
  en un rasgo propio sin tocar código.
- Reacciones que **reducen el daño a otro** (Interceptar, Escudo espiritual, Vínculo protector, Parada de maniobra):
  hace falta que la ventana deje restar al daño de un aliado.
- Reacciones que **contraatacan** (Represalia del berserker, Venganza del ravenita, Trueno del gigante de la tormenta,
  Ira de la tormenta, Réplica, Reprimenda vigilante…): se ofrecen como texto. Las que son un ataque se hacen con el
  ataque normal.
- Púas plateadas, Palabras cortantes y Doblar la suerte sobre **la salvación de una criatura**: hoy el Máster la tira
  y se aplica al momento. Haría falta que también esperase.
- Las que mueven o teletransportan (Escape brumoso, Paso veloz del cambiaformas, Intuición del centinela): texto.
