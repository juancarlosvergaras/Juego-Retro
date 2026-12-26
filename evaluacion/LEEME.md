# Evaluación humana de Cap Dollar

https://evaluacionjuego.proyectoia.org — quien prueba el juego califica cada misión, registra problemas
con capturas y confirma las correcciones. Cada entrega queda lista para corregir (ver `PROCESO.md`).

## Piezas

- `niveles.json`: misiones, tramos, archivos de código de cada una, criterios y listas. Si cambia un tramo
  o se agrega una misión al juego, se actualiza aquí y en `../evaluacion-juego.js` (`pages`).
- `servidor.py`: servicio web, solo con la biblioteca estándar. `sitio/`: la página.
- `../evaluacion-juego.js`: lo que el juego hace cuando se abre desde la evaluación. Abre la misión con el
  equipo justo, guarda la partida aparte y, con F8, envía la foto, los tres segundos anteriores y los
  datos de la partida.
  También mide el tiempo jugado, con las escenas de historia y sin pausas, menús, carga ni otra ventana delante.
- `revision.py`: lectura y respuesta de los problemas, dentro del Mac mini.
- `pruebas.py`: `python evaluacion/pruebas.py`.

## Uso local

    EV_ENLACE=enlace-local-evaluador EV_ENLACE_COORDINACION=enlace-local-coordina EV_SERVICIO=ficha EV_JUEGO=http://localhost:4324 \
    EV_DATOS=/ruta/temporal python evaluacion/servidor.py

y el juego en `http://localhost:4324`. Se entra por `http://localhost:8081/entrar#enlace-local-evaluador`.

## En el Mac mini

- Carpeta `~/Servidor/apps/evaluacionjuego`, contenedor `evaluacionjuego`, puerto 127.0.0.1:8081.
- Instalar o actualizar: `bash evaluacion/publicar.sh` desde el PC. No toca los datos.
- Entrada pública: regla `evaluacionjuego.proyectoia.org` del túnel del juego (`../juego/cloudflared.yml`).
- `datos/`: base SQLite, capturas, entregas (`datos/entregas/<misión>/<fecha>/informe.md` y
  `evaluacion.json`) y una copia diaria de la base en `respaldos/` durante 60 días.
  No abrir `evaluacion.db` desde macOS con el servicio encendido: usar `revision.py` o las entregas.
- No hay registro ni claves. Quien evalúa abre una vez `https://evaluacionjuego.proyectoia.org/entrar#<EV_ENLACE>`
  y ese navegador queda dentro; quien coordina usa `EV_ENLACE_COORDINACION`. Los enlaces y los nombres
  (`EV_EVALUADOR`, `EV_COORDINADOR`) están en `.env` (600) y no se suben al repositorio.
- Los servicios de corrección (`/api/servicio/…`) responden solo dentro del Mac mini.
