# OBRA 10 — escaleras, gancho y jefe

Abre `index.html` en un navegador moderno. No requiere instalación ni conexión a internet: todos los recursos se incluyen en el proyecto. Conserva la carpeta `assets` junto a los archivos HTML, CSS y JavaScript.

También puedes servir esta carpeta con `node server.cjs` y visitar http://localhost:4173.

## Controles

- A / D o flechas: caminar.
- Shift: correr.
- Espacio: salto; vuelve a pulsar en el aire para el segundo salto.
- W / S o arriba / abajo: subir y bajar por las escaleras doradas. Sin pulsar, el soldado permanece agarrado. Espacio o movimiento lateral permiten soltarse.
- E: lanzar el gancho al anclaje azul disponible; E otra vez para soltarse. El anclaje seleccionado se ilumina.
- Con el cable conectado, A / D impulsa el balanceo y W / S recoge o alarga el cable. Espacio suelta el gancho con impulso de salto.
- Mouse: el puntero apunta, el clic izquierdo dispara, el derecho usa el poder o golpe secundario y la rueda cambia de arma.
- Ajustes · Controles: sensibilidad horizontal y vertical del mouse, tecla y botón de cada acción, zona muerta de los sticks y velocidad de la mira con el mando. Si una tecla ya está ocupada, las dos acciones se intercambian.
- J: disparar hacia donde miras; se puede mantener pulsado.
- S o flecha abajo: agacharse; Shift + S: deslizarse.
- R: volver al último checkpoint.
- P o Escape: pausar.
- En pantallas táctiles hay botones de movimiento, escaleras/cable, correr, saltar, gancho y disparar.

Las plataformas con borde ámbar son superficies de colisión de un solo sentido: puedes atravesarlas desde abajo y aterrizar encima. Las colisiones siguen los bordes superiores de losas, andamios y plataformas suspendidas de la ilustración. Se eliminaron los puentes artificiales para dejar huecos reales; la ruta requiere combinar escaleras, saltos y gancho. Las escaleras doradas dibujadas por el juego son utilizables; las escaleras restantes de la ilustración son decorativas. Cada piso nuevo alcanzado sobre una plataforma lateral guarda un checkpoint.

El objetivo es derrotar al Capataz, un jefe provisional que utiliza el arte del hombre lobo en la zona superior. Al derrotarlo, el jugador se transforma en lobo, recupera ocho puntos de salud y sigue jugando. J pasa a realizar zarpazos; la forma de lobo corre más rápido y salta más alto. No se abre una pantalla de final de partida. Volver al checkpoint conserva la transformación; reiniciar desde abajo restaura al soldado y al jefe. Llegar a la azotea ya no concede la victoria. El jefe y el jugador tienen barras de vida dentro del escenario. El jefe avisa antes de lanzar proyectiles; el jugador tiene cinco puntos de salud y un breve periodo de invulnerabilidad después de recibir daño. Antes de derrotar al jefe, R o Reintentar restaura al jugador en el checkpoint y reinicia el combate. Reiniciar desde abajo borra el progreso de la partida; no se guarda entre visitas.

La cámara tiene una zona estable, anticipación hacia la dirección de movimiento y seguimiento horizontal/vertical limitado al nivel. Dos capas de ciudad se desplazan a distinta velocidad para crear profundidad. La ilustración original es plana: se conserva la estructura y se abre una máscara solo en el exterior para mostrar las capas del fondo. Es una aproximación de prototipo, no una reproducción exacta de la cámara de Super Mario Bros. 3.

Este prototipo incorpora el escenario, animaciones del soldado, escalada, cable, pistola y un jefe básico. La transformación a zombi todavía no está implementada. El recorte de sprites se describe en `sprite-atlas.js` y `action-atlas.js`, sin modificar las imágenes originales. El gancho se conecta automáticamente a un anclaje atornillado a la cara inferior de una losa, hasta 290 unidades. La selección descarta techos ocultos detrás de otros pisos. El cable no se enrolla alrededor de las esquinas.

## Comprobación

`bash deployment/probar.sh` pasa todas las pruebas en el Mac mini; con rutas, solo esas (`bash deployment/probar.sh tests/physics.test.cjs`). Con Node instalado también sirve `node --test tests/*.test.cjs`. La simulación usa pasos fijos de 1/120 s.

## Publicar

Es una web estática, sin dependencias externas. Con todo confirmado y subido, `bash deployment/publicar.sh` la empaqueta y la instala en el Mac mini; luego se registra la versión en `deployment/releases/` y `deployment/PENDING.md`. `server.cjs` es solo el servidor de desarrollo local.

La caída utiliza poses distintas de descenso lento, caída rápida e impacto; el aterrizaje incluye recuperación y polvo. Las pruebas comprueban también la continuidad de la simulación tras la transformación y una ruta hasta el jefe mediante saltos simulados y escaleras.


## Evaluación humana

La carpeta `evaluacion/` contiene https://evaluacionjuego.proyectoia.org, donde se califica cada misión y se
registran problemas con capturas. Se instala con `bash evaluacion/publicar.sh` (ver `evaluacion/LEEME.md`) y lo
reportado se corrige según `evaluacion/PROCESO.md`. `evaluacion-juego.js` solo se activa al abrir el juego desde
allí (`?evaluar`): abre cualquier misión con el equipo justo, guarda esa partida aparte y, con F8, envía la
pantalla, los tres segundos anteriores y los datos del instante.

## Arsenal y ajuste de movimiento

El primer salto mantiene su impulso. El segundo usa 350 unidades/s en lugar de 430 (420 en forma de lobo). Las escaleras utilizables pasan de 12 a 9 tramos y la escalada baja de 120 a 95 unidades/s. Se utiliza la escalera del fondo, marcada en sus accesos, sin dibujar otra superpuesta.

Recoge las armas al pasar sobre ellas y selecciona: 1 cuchillo, 2 machete, 3 pistola, 4 escopeta, 5 AK, 6 lanzamisiles, 7 arco, 8 ballesta, 9 granadas. J ataca. Empiezas con cuchillo y pistola con 36 balas. La munición es una reserva total, sin recarga de cargador. Cada disparo consume una unidad (también una descarga de escopeta). Sin munición no se dispara; el cuchillo y el machete son ilimitados. Las granadas rebotan en el piso y las plataformas, y explotan 3 segundos después del lanzamiento, con daño por área en un radio de 85 píxeles. La mecha parpadea más rápido antes de explotar. Las armas recogidas y su munición se conservan al volver al checkpoint, y se restablecen al reiniciar desde abajo.


## Ampliación a 20 pisos

El mundo tiene 20 pisos numerados. Diez módulos intermedios reutilizan un tramo del edificio original, alternando su orientación para cambiar el lado de la escalera. La ilustración no se estira: las colisiones, anclajes y suministros se colocan con la misma transformación que cada módulo visual. El mundo mide 729 × 3848 unidades. El jefe sigue en la zona superior y derrotarlo permite continuar como lobo. Ejecuta también tests/extension.test.cjs en la suite de pruebas.


## Disparo direccional y patadas

Mantén J para disparar. W/S o flechas arriba/abajo apuntan verticalmente; combinarlas con A/D o izquierda/derecha permite diagonales. Con K mantenida el personaje se queda quieto y las teclas de dirección solo apuntan, en ocho sentidos. Mientras el soldado dispara, W/S se dedica al apuntado. Los proyectiles salen desde la boca del arma y mantienen su velocidad en diagonal; la dispersión de la escopeta gira con el disparo. Brazos y arma se articulan sobre el cuerpo, con retroceso y fogonazo.

Después de transformarte, J sigue dando zarpazos. L da una patada en tierra; L en el aire ejecuta una patada voladora con impulso y suelta el cable si estabas enganchado. También hay botón táctil L. Las animaciones usan lobo-patadas-v1.png y kick-atlas.js. Incluye kick-atlas.js al publicar. Las pruebas adicionales están en tests/aim-kicks.test.cjs.



Los pisos 8 a 17 tienen cinco distribuciones de plataformas, con seis tramos sin escaleras y apoyos intermedios para saltar. Tras derrotar al jefe, T alterna soldado y lobo; ambas formas comparten la salud desbloqueada y conservan el arsenal.

Soldado enemigo: aparece en planta baja, tiene 3 puntos de vida y una barra roja dividida en tres. Persigue al jugador, salta hacia apoyos cercanos y dispara cada 1,65 s si tiene línea de tiro. Recibe daño de proyectiles, explosiones, armas cuerpo a cuerpo y ataques del lobo. Su hoja transparente contiene 16 poses en assets/sprites/soldado-enemigo-v1.png; enemy-atlas.js define sus recortes.

Soldado v2: hoja transparente de 48 poses completas, con cabeza y cuerpo unidos. Los seis pasos de caminar/correr avanzan con la distancia recorrida. Caída sin arma, gestos de reposo y poses de disparo en ocho direcciones. Fogonazo de 0,1 s por disparo real; el atlas se encuentra en soldier-v2-atlas.js.

## Mejoras compartidas entre misiones

### Estándar de shooter

| Módulo | Qué aporta | Dónde está conectado |
| --- | --- | --- |
| `mouse-aim.js` | Puntero, disparo, clic derecho y rueda | Misiones 1 a 10, Distrito Quimera, Fuga del Sol, Expreso 13 y Puerto Cobalto |
| `combat-hud.js` y `combat-hud.css` | Mira por arma, impactos, bajas, daño recibido, munición, saltos, flechas a enemigos y recorrido | Misiones 1 a 10, Distrito Quimera, Fuga del Sol, Expreso 13 y Puerto Cobalto (los estilos, en todas) |
| `combat-feel.js` | Sonido de cada impacto según la materia del enemigo, racha de bajas, latido con poca vida, destello, humo y micropausa | Todas las misiones; se gradúa con `hud.impact` en el balance |
| `interface-sound.js` | Sonido de los menús: mover, elegir, volver, comprar y rechazar | Todas las páginas |
| `balance.js` | Tabla única de valores: jugador, armas, enemigos, jefes, juego e indicadores | Todas las misiones |
| `vehicle-hud.js` | El mismo marcador y la misma mira cuando el cazador va al volante | Misiones 9 y 10 |
| `balance-panel.js` | Panel de desarrollador para mover esos valores | Todas las misiones |
| `pixel-kit.js` | Iconos y retratos de la radio en una sola paleta | Todas las misiones |

**Panel de balance.** Se abre con F2, desde la pausa o desde Ajustes. Con el interruptor encendido, tocar un indicador de la pantalla abre el valor que lo gobierna. Los cambios se aplican al instante, se guardan en el navegador y se copian o pegan como texto. Apagado, el juego usa exactamente los valores escritos en las reglas. Para dejar un valor fijo hay que llevarlo a `balance.js` y a su regla. `tests/shooter-standard.test.cjs` comprueba que ambos coincidan.

**Conectar otra misión.** La misión 2 sirve de ejemplo. Se cargan `mouse-aim.js` y `combat-hud.js` después de `controls.js`. El juego enlaza el puntero con `ArcadeMouseAim.bind`, pasa las órdenes por `commands()` y entrega a `combat-hud.js` el estado del combate, los jefes y el recorrido con sus marcas. La salud de tropas y jefes se recalcula en `applyDifficulty`, que también atiende al panel de balance. Un aviso de radio puede llevar `until` para descartarse cuando lo que anuncia ya ocurrió y `urgent` para adelantarse a los que esperan.

**Ventajas secretas.** `secrets.js` guarda la lista: una mejora permanente por mundo, que ninguna misión obliga a encontrar (la del mundo 2 es la mochila del Zepelín). Hay cinco corazones de salud, dos cartucheras, combustible, recarga de poderes, puntos, protección, daño y vidas. `spot` coloca el escondite en un mundo con suelo y `hold` sirve para los que tienen otra cámara. El perfil las guarda en `secrets` y `progression.js` las reparte. Las fichas del menú solo dicen cuántas hay. El modo desarrollador no las regala, para poder buscarlas. Los dibujos salen de `assets/sprites/build-secretos.py`.

**Sensibilidad del mouse.** Al 100 % la mira sigue al puntero del sistema. Con otro valor, `mouse-aim.js` suma el movimiento de cada eje por su ajuste y toma el mouse con el primer clic para poder llegar a los bordes. Esc lo suelta y pausa.

**Sitio de cada panel.** La radio va en la esquina superior derecha, bajo la rueda de poderes cuando la hay, y se aclara si el cazador pasa por detrás. En la misión 4 va arriba, entre los personajes y los poderes, porque la escolta entra volando por la derecha. El centro queda libre para trepar y volar. Con más de cuatro formas, las cartas de personaje pasan del abanico a una rejilla donde se ven todas.

**Rejas del mausoleo.** `mausoleum-gate.js` guarda los tiempos de la apertura y `assets/sprites/build-mausoleum-gate.py` dibuja los 16 cuadros sobre el hueco real de la portada.

**Movimientos por forma.** Centella flota siempre: `heroPose` en `advanced-forms.js` decide postura, giro y ojos a partir del eje del cuerpo. Zombi, robot y luchador trepan de espaldas con `pixel-stride.js` y las espaldas de `assets/sprites/build-espaldas-formas.py`. El mini tanque sube la escalera en vertical.

**Helicóptero.** Todas las misiones usan `helicopter-atlas.js` y la hoja `helicoptero-piezas-v1.webp`, que genera `assets/sprites/build-helicoptero.py`: un solo casco y dos rotores con giro continuo.

**Salida del portaaviones (misión 3).** `mission-endings.js` es un guion puro: a cada edad de la escena le corresponde una posición del helicóptero, del cazador y de la nave. Se dibuja sobre la propia cubierta, sin cambiar de plano. Espacio la salta.

**Salida de la carretera (misión 4).** `CUES` y `ending` en `road-stage.js` fijan cada instante de los 13,6 segundos: el mini tanque baja del remolque, Cap deja la moto, camina, salta y entra por la escotilla. Vale para todas las formas y Espacio la salta. `renderer.warm` pinta todas las hojas durante la carga: así ninguna se prepara en plena escena, que era lo que frenaba el momento de bajar de la moto.

**Puntería desde un vehículo.** `gunner.js` calcula en un solo sitio hombro, mano y boca del arma. De ahí salen el dibujo del brazo o del cañón y el origen de cada disparo, en la moto y en el mini tanque a pie, en el aire y como submarino. `assets/sprites/build-piloto-tirador.py` recorta las piezas de las hojas existentes y escribe `piloto-tirador.webp` y `piloto-tirador.js`.

**Escenas del abismo (misión 5).** `sea-stage.js` es un guion puro para la zambullida, la esclusa y la salida: a cada instante le corresponde una posición, una puerta, un iris y un nivel de agua. Bajo el agua la vista va ampliada, y `view.window()` de `frame-budget.js` da la parte visible; el mouse y `combat-hud.js` (`zoom`) la usan para acertar. A bordo, el cazador se dibuja con `ArcadeMissionKit.drawShooter`, como en las misiones a pie. La esclusa animada sale de `assets/sprites/build-esclusa-abismo.py`.

**Poses del Centinela.** `air-mecha.js` registra las ocho poses pintadas por la cadera y la suela, de modo que el cuerpo no se desplaza al cambiar de una a otra. `stance` decide pose, retroceso y carga del arma según el instante del ataque. Las escenas usan el mismo registro.

**Escenas del centro comercial (misión 6).** `mall-stage.js` es un guion puro para la entrada y la salida: a cada instante le corresponde una cámara, un paso del cazador, un cuadro de la antena y una posición del helicóptero. `mall-world.js` lo aplica en la entrada y `level-six-game.js` en la salida. `assets/sprites/build-centro-comercial.py` dibuja la antena; `build-estructuras.py`, el arco de seguridad y la vitrina del lote 09. `build-coloso-agrietado.py` calca las grietas sobre la hoja del Coloso y tarda más de un minuto. `build-nave-nodriza.py` genera la nave del cliente, vista desde fuera, para cualquier escena de órbita.

**Escenas de la nave nodriza (misión 7).** `space-stage.js` es un guion puro para la llegada, las esclusas y la salida. Las salas se cruzan con un paneo a lo largo del mamparo, sin fundido, y la tripulación de la sala siguiente ya está en su sitio mientras se ve. En la salida, Cap recibe el pulso del Soberano, sube por el haz a través de la escotilla y embarca en el helicóptero. `assets/sprites/build-nave-soberano.py` dibuja los tanques del lote 09 a partir del soldado jugable, el mamparo y la escotilla.

**Barcos de la historia (misión 9).** El convoy se ve siempre sobre `delta-rio-v1.webp`. `afloat(y)`, en `delta-stage.js`, da el tamaño del casco según la altura a la que toca el agua, y ningún barco puede quedar por encima del horizonte de `RIVER`: una prueba lo comprueba. En la salida, el plano corta de la torre a la presa, la compuerta sube y los tres barcos salen navegando hacia la cámara.

**Un solo estilo en la historia.** Las escenas de entrada y salida se dibujan con las mismas hojas de la partida: personajes, vehículos y fondos. Lo que el juego no tenía (el acta, la báscula, la ventanilla, el teléfono, la mesa, el planeta) lo pinta `assets/sprites/build-utileria-historia.py`, que además escribe las medidas en `story-props.js`. `build-historia-piezas.py` genera la nave nodriza. No se usan láminas pintadas ni formas simples. `build-cajas-lotes.py` pinta las cajas numeradas del Consorcio. En las escenas, Cap se dibuja con `calm` (anda, respira y saluda sin apuntar), la radio con `radio` y el humo con `puff`: están en `ArcadeStoryScenes.tools` y se reutilizan.

**Escenas de Nueva York (misión 8).** `new-york-stage.js` es un guion puro para la llegada, los cruces de distrito y el arresto del Comandante. Los distritos se cruzan con un paneo bajo el metro elevado o junto al pilono de la plaza, sin fundido. `assets/sprites/build-nueva-york.py` genera la marcha de ocho pasos de policías y soldados, el Comandante rendido, la patrulla con ruedas que giran, el metro, el pilono y los letreros.

**Escenas del delta y la torre (misión 9).** `delta-stage.js` es un guion puro para la salida del muelle, el abordaje y la apertura de las compuertas. La cámara de la salida termina en la de la partida. En el abordaje, el río y la torre comparten la misma pintura y el encuadre se acerca a un punto fijo, sin fundido. `level-nine-game.js` lleva un solo cazador durante toda la misión: `step` lo pasa de la cabina a la cubierta. `delta-patrol.js` guarda las lanchas y la patrullera insignia, y `oil-rig.js`, el ascenso y el Contramaestre. `assets/sprites/build-marea-de-hierro.py` dibuja las minas, la patrullera insignia con la caja 13, los peligros y el vapor de la torre. `build-convoy-delta.py` hace los barcos del convoy, la compuerta y el mando.

**Escenas del archipiélago y el Cénit (misión 10).** `cenit-stage.js` es un guion puro para el despegue y la vuelta a casa. Cap camina hasta el avión, salta a la cabina y despega, y la cámara sube hasta la vista cenital de la partida sin un solo corte. Al caer el Cénit, la cámara sigue la fractura, el choque contra el mar y el paso sobre el convoy. `level-ten-game.js` lleva la partida y guarda en `cap-dollar.mission-ten.v1`. `cenit-art.js` elige el cuadro del avión según la cámara, el rumbo y la inclinación, y dibuja la pista, las antenas, el humo, las explosiones y las columnas de agua. `mission-ten-story.js` y `mission-ten-scenes.js` cuentan la historia.

**Antenas y turbo (misión 10).** El archipiélago tiene tres antenas y seis baterías. Cada antena derribada cura 12 puntos, llena el turbo y retrasa la fijación de la lanza del Cénit. El turbo gasta su reserva y, si se agota, hay que soltar el botón para volver a usarlo. Durante el jefe el combate no se mueve de sitio: es el mar el que avanza, con `s.scroll`.

**Distrito Quimera (especial 01).** Es un beat 'em up de 18 encuentros. Se abre al desbloquear al luchador y se juega solo con él. `quimera.js` lleva las reglas: combos, agarres, lanzamientos, desvío, rodada, furia, armas del suelo, bidones, respiraderos, motos, grúa y las dos fases de cada jefe. `quimera-renderer.js` pinta la calle por capas, con lluvia, reflejos, relámpagos y luces. `quimera-stage.js` es el guion puro de la llegada y del final, y `quimera-game.js` lleva la partida y guarda en `cap-dollar.quimera.v1`. El encuadre de la partida es `PLAY` (1,32) en `quimera-stage.js`: la llegada termina en él y el final arranca desde él.

**Mobiliario rompible.** `fixtures` y `fixtureSpots`, en `quimera.js`, definen barricas, cajones de pescado, hidrantes, expendedoras, generadores, tanques y furgones. Cada uno pasa por entero, dañado y roto, y tiene su consecuencia: la barrica patada rueda y arrolla, el hidrante lanza a quien pisa el chorro, el generador aturde, el tanque estalla en vidrio y los de comida curan. El mobiliario va contra las fachadas (`BACK`) y se golpea desde el carril alto, para dejar libre el centro de la calle; una prueba lo comprueba. `quimera-life.js` dibuja esas roturas, las gaviotas, las ratas, los trabajadores que huyen y las salpicaduras de los pasos. Las hojas salen de `build-quimera-mobiliario.py`, `build-quimera-escenario.py` y `build-quimera-capas.py`.

**Fuga del Sol (especial 02).** Es una persecución en coche de 28,8 km con seis escenarios y cinco metas. `fuga-route.js` describe la ruta como un continuo: luz, bruma, costa, suelo y cielo cambian poco a poco con los metros, y los tres túneles tapan los relevos de paisaje. No hay fronteras entre escenarios; una prueba recorre la ruta entera y falla si algún tono salta. `fuga.js` lleva la conducción, el tráfico y las metas, y `fuga-combat.js`, los cañones, el misil guiado, los escoltas, la cisterna y las tres fases del coupé (minas, camuflaje y fuego). Los coches de la escolta, la cisterna, el coupé y el propio coche pasan por varios estados de daño antes de romperse. `fuga-renderer.js`, `fuga-art.js` y `fuga-light.js` pintan la carretera.

**Escenas de Fuga del Sol.** `fuga-stage.js` es el guion puro de la llegada y del final, dentro del mismo motor de carretera: la llegada termina en la cámara de la partida y el final frena los dos coches desde la velocidad que lleven. `fuga-story.js` y `fuga-scenes.js` cuentan la historia del Notario, y `fuga-game.js` lleva la partida y guarda en `cap-dollar.fuga.retry.v1`. Las hojas salen de `build-fuga-ruta.py` (túneles, portales, sierra y borde), `build-fuga-dano.py` (daño de los coches, cisterna, objetos y llamas) y `build-fuga-notario.py`.

**Expreso 13 (especial 03).** Es un beat 'em up de 24 encuentros que se abre tras Nueva York con el luchador. Va de la estación al andén 13, sube al tren por la puerta del costado, cruza cuatro coches cerrados en marcha (pasajeros, restaurante, carga y correo), baja por la puerta del furgón en la terminal y termina en el taller. Andén, tren y terminal son tres lugares que nunca se ven a la vez (`ArcadeTren.place`), y el paso de uno a otro se funde a través de la puerta. Comparte motor con Distrito Quimera: `quimera.js`, `quimera-life.js` y `quimera-renderer.js` aceptan otro nivel, y `tren-level.js` es la ficha que lee `quimera-game.js` (`ArcadeBrawlLevel`). `tren.js` lleva el viaje, los frenazos, las vías y los cinco ataques de Hollín: llave, rueda, bidón, gancho de grúa y chatarra. `tren-renderer.js` pinta el paisaje en marcha y los coches, `tren-stage.js` es el guion de la entrada y del final, y `tren-story.js` y `tren-scenes.js` cuentan la historia. Guarda en `cap-dollar.tren.v1`. Las hojas salen de los `build-tren-*.py`.

**Arsenal del Expreso.** Ganar el Expreso 13 guarda `arsenalUnlocked` en el perfil y cambia dos armas en todas las misiones a pie, en la carretera y bajo el mar. El lanzamisiles pasa a ser el Sabueso, con misiles que giran hacia el enemigo, y las granadas pasan a ser Lapas, que se pegan a quien tocan y estallan con él. `arsenal-prize.js` lleva la búsqueda de blanco, la adhesión y el dibujo, y cada motor (`encounter.js`, `mission-combat.js`, `road-war.js` y `sea-war.js`) lo llama al mover sus proyectiles. Las granadas enemigas no cambian. El arte sale de `build-armas-premio.py`.

**Puerto Cobalto (especial 04).** Es un juego de pistola de luz en primera persona: se apunta y se dispara con el mouse, con las flechas, con el mando o tocando la pantalla, y una pistola que el sistema vea como mouse también sirve. Es el nivel final: está solo en el mapa, sin caminos, y se abre al terminar las diez misiones y los otros tres especiales. Tiene cinco escenas (oficinas, patio, muelle de grúas, barco y proa) con tres posiciones cada una, y la cámara camina de una a otra sin cortes. Disparar a un inocente cuesta monedas y el quinto termina la partida. `puerto-motor.js` es un motor 3D en WebGL 2 que pinta a baja resolución con contorno de tinta; `puerto-mundo.js` describe el puerto, las paradas y los caminos; `puerto-jefe.js`, al Coloso y a Leviatán; `puerto-armas.js`, las armas en la mano. `puerto.js` lleva las reglas y las oleadas sin tocar la pantalla, `puerto-renderer.js` y `puerto-accion.js` pintan la partida, `puerto-stage.js` es el guion puro de la llegada y del final, y `puerto-game.js` lleva la partida y guarda en `cap-dollar.puerto.v1`. Las hojas salen de `build-puerto-tropa.py` y `build-puerto-texturas.py`. Cap defiende un puesto fijo: con A y D se corre a los lados, con S o el clic derecho se cubre, y al caer el último enemigo avanza solo a la posición siguiente. El reparto es pixel art sobre el escenario 3D y sale de las viñetas de los enemigos de las misiones: `rostros.py` les da la cabeza de frente con sus mismos píxeles, `reparto.py` arma cada movimiento, `marioneta.py` anima el recorte y `build-puerto-tropa.py` hornea las hojas `puerto-*.webp` y `puerto-atlas.js`. Cada enemigo se vuelve hacia el centro de la pantalla. Una parada con `roof` hace entrar a los voladores por la persiana y no los deja pasar del techo, y los contenedores lanzados revientan a 9,5 m de Cap.

**Llave de oro.** Ganar Puerto Cobalto guarda `goldenKey` en el perfil. Abre toda la tienda y todos los poderes sin coste, y cambia armas en todas las misiones: la pistola pasa a ser láser, el AK pasa a ser una superametralleta que gasta un cartucho cada tres disparos, y el arco y la ballesta prenden fuego a lo que tocan. `arsenal-key.js` guarda las cifras, el incendio y el dibujo, y los cuatro motores de combate lo llaman junto a `arsenal-prize.js`. El arte, con un ciclo de fuego de 24 cuadros, sale de `build-armas-llave.py`.

**Sonido y música.** `assets/audio/estudio.py` es el estudio de síntesis; `build-efectos.py`, `build-ambientes.py` y `build-instrumentos.py` generan las hojas de efectos, los bucles de ambiente y los instrumentos, y el índice `audio-atlas.js`. `sound-bank.js` los carga y los recorta, `sound-effects.js` los reproduce con panorámica, distancia y variantes, y `sound-events.js` decide qué suena en cada suceso de las misiones. `music.js` guarda la partitura y `music-style.js` la producción: cada misión tiene un género actual y un arreglo que crece de la exploración al combate y al jefe. La tabla `LEVEL` iguala el volumen entre misiones. Para volver a medir, `tests/audio-mesa.js` renderiza sin altavoces desde la consola: `await import('/tests/audio-mesa.js'); await mesa.music('obra','combat',16)`.

**Mapa.** Los especiales se marcan con una estrella y una ruta dorada de puntos (`mission-map.js` y `mission-map.css`).

**Hojas del interceptor y la base.** `assets/sprites/build-interceptor.py` modela el avión en 3D y genera sus vistas de vuelo y de giro. `assets/sprites/build-cenit.py` genera la pista, el hangar y la torre, las antenas, las baterías, el humo, las explosiones, la llama y la columna de agua. Las dos usan `modelo_pixel.py`.

**Vehículos y estructuras en 3D.** `assets/sprites/modelo_pixel.py` modela piezas con volumen, material pintado (chapa con remaches y óxido, tablones, sillería), luz de atardecer y contorno de tinta, y las convierte en píxeles. Sirve para cualquier barco, avión o edificio que deba convivir con los fondos ilustrados sin parecer un recorte plano. `build-estructuras.py` lo usa para el metro elevado, el pilono y los letreros de Nueva York, el arco y la vitrina del centro comercial, y las minas, las boyas y las texturas del muelle del delta. Norma del proyecto: ningún objeto se dibuja como una caja lisa.

**Misiones al volante.** `vehicle-hud.js` traduce los enemigos en perspectiva a la pantalla para que `combat-hud.js` ponga mira, daño, barras y flechas. También cambia los paneles de salud, arma y saltos por casco, cañones y torpedo. El grupo `vehicles` de `balance.js` ajusta velocidad, maniobra, casco, daño, cadencia, torpedo y turbo. En el teléfono, `p.cockpit` da nombre a los botones del vehículo y `p.gadget` cambia el gancho por otra acción.

**Vehículos que se rompen poco a poco (misiones 2 y 8).** `wrecked-cars.js` guarda la regla: diez puntos de vida, uno por disparo del jugador. Cada impacto deja marca, hunde la chapa, aumenta el humo y, al final, prende fuego. Una bala enemiga quita `ENEMY` (0,35) y una explosión enemiga, `ENEMY_BLAST` (0,7). Los fusileros disparan contra el carro que cubre al jugador. `assets/sprites/build-carros-dano.py` iguala el color de los carros dañados al del intacto.

**Cajas numeradas.** `assets/sprites/build-cajas-consorcio.py` genera `cajas-consorcio-v1.webp`, con la 08 cerrada, la 08 abierta, la 09 abierta con su asiento, la 10, la 11 y la 12 cerradas y abiertas.

**Estilo de los personajes.** Toda persona sale del reparto jugable: cabeza grande, cuerpo compacto, contorno negro grueso y sombreado por bloques, como `soldado-v2.png`. Un personaje nuevo se viste o se recolorea a partir de ese reparto. No se mezclan ilustraciones de proporciones realistas. Los retratos y la carrera de Inés se regeneran con `assets/sprites/build-pixel-kit.py`.

### Lista de chequeo visual de cada misión

- [ ] Reproducir la **intro** desde el menú hasta la primera acción jugable. Comparar al protagonista con el sprite de la partida al entrar en cada plano y al devolver el control.
- [ ] Reproducir la **salida** desde el último impacto hasta la extracción, el epílogo y la pantalla de resultados. Comprobar la identidad de los personajes, la dirección del viaje y las dos poses que enlazan cada transición.
- [ ] Comprobar que cada barco, vehículo y compuerta está apoyado en el fondo pintado: por debajo del horizonte, del tamaño que pide su distancia y con la proa hacia donde avanza.
- [ ] Seguir los pies, ruedas y bases de las llamas sobre su superficie al inicio, en mitad y al final de los movimientos de cámara. El humo debe nacer del mismo foco y alejarse desde allí.
- [ ] Inspeccionar por separado las poses de los personajes, vehículos y efectos. Contar al menos ocho poses distintas en los ciclos base y observar el apoyo de los pies y el empalme entre el último y el primer cuadro.
- [ ] Repetir la revisión en escritorio y con el encuadre de un teléfono. Probar la reproducción continua y la opción de omitir, y confirmar que los subtítulos permiten ver la acción.

Las mejoras generales del personaje, controles, animaciones y combate se implementan en los módulos compartidos y se aplican a todas las misiones. Las misiones 1 y 2 utilizan soldier-animation.js para combinar el torso armado (incluidos cuchillo y hacha) con un ciclo de doce pasos al caminar o correr. Las siguientes misiones deben reutilizar este renderizador y su avance de pasos. Las mejoras permanentes del jugador siguen perteneciendo al perfil global.

## Heraldo eléctrico y traje de zombi

El Heraldo espera al final del cementerio (x=16840), antes de la puerta del mausoleo. Tiene barra de subjefe, rayos dirigidos, descarga circular que se puede saltar y una ráfaga de tres bolas de plasma. La entrada se abre al derrotarlo. Se conserva su salud al guardar. Derrotarlo concede 1500 puntos una vez por partida y desbloquea el traje de forma permanente.

El perfil conserva el traje en ambas misiones. T alterna las formas disponibles. Las tarjetas también permiten elegir una forma directamente. Cada cambio inicia una animación de 1,2 segundos y una espera de 5 segundos, sin recuperar salud ni gastar el arsenal. El contador se conserva al guardar y se detiene con la pausa.

Como zombi, J/X/clic/Num 0 lanza rayos ilimitados, con los mismos controles de apuntado. L lanza plasma que ralentiza y causa daño gradual durante cuatro segundos. Recibe la mitad del daño, puede correr con Shift y usar los poderes comprados salvo el lanzallamas. No usa armas ni jetpack. ↓/S en suelo firme inicia tres segundos de movimiento subterráneo inmune; hay que soltar abajo antes de repetir. En una plataforma solo se agacha. No ataca ni cambia de forma bajo tierra.

`zombie-form.js` comparte reglas, ataques y dibujo entre misiones; `storm-zombie.js` controla el subjefe. Las dos hojas de sprites contienen 60 poses y sus instrucciones originales están en `zombie-form-prompts.md`. Las futuras misiones deben reutilizar estos módulos y el desbloqueo del perfil.

