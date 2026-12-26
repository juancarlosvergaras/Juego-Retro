#!/usr/bin/env python3
"""Lee las evaluaciones y anota las correcciones. Se usa en el Mac mini, por SSH.

  revision.py pendientes                       misiones con problemas por corregir
  revision.py paquete m1 [--todo] [--json]     informe completo de una misión, con las capturas
  revision.py tomar P-0001 P-0002 …            avisa a quien reportó que se está corrigiendo
  revision.py corregir P-0001 VERSION < nota   corregido en esa versión publicada; la nota llega por la entrada
  revision.py descartar P-0001 < nota          no se cambia, y por qué
  revision.py preguntar P-0001 < nota          hace falta un dato de quien lo reportó
  revision.py soltar P-0001                    lo devuelve a la cola
"""
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

AQUI = Path(__file__).resolve().parent
ESTADOS = dict(tomar='en_correccion', corregir='corregido', descartar='descartado', preguntar='pregunta', soltar='enviado')


def entorno():
    e = {k: v for k, v in os.environ.items() if k.startswith('EV_')}
    if 'EV_SERVICIO' in e:
        return e
    for linea in (AQUI / '.env').read_text(encoding='utf-8').splitlines():
        if '=' in linea and not linea.startswith('#'):
            k, v = linea.split('=', 1)
            e[k.strip()] = v.strip()
    return e


def pedir(ruta, datos=None):
    e = entorno()
    r = urllib.request.Request('http://127.0.0.1:%s/api/servicio/%s' % (e.get('EV_PUERTO_LOCAL', '8081'), ruta),
                               data=None if datos is None else json.dumps(datos).encode(), headers={'X-Servicio': e['EV_SERVICIO'], 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(r, timeout=30) as s:
            return json.load(s)
    except urllib.error.HTTPError as x:
        sys.exit('ERROR %s: %s' % (x.code, x.read().decode('utf-8', 'replace')))


def main(a):
    if not a or a[0] in ('-h', '--help'):
        return print(__doc__)
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stdin.reconfigure(encoding='utf-8')
    orden, resto = a[0], a[1:]
    if orden == 'pendientes':
        d = pedir('pendientes')
        if not d['pendientes']:
            return print('Nada pendiente. Versión publicada: %s' % (d['version'] or 'sin dato'))
        print('Versión publicada: %s' % (d['version'] or 'sin dato'))
        for n in d['pendientes']:
            print('%-8s %-36s nuevos %d · siguen fallando %d · en corrección %d · impiden seguir %d · desde %s' % (
                n['nivel'], n['nombre'], n['enviado'], n['reabierto'], n['en_correccion'], n['bloquea'], n['desde']))
        return None
    if orden == 'paquete' and resto:
        d = pedir('paquete/%s?raiz=%s/datos/%s' % (resto[0], urllib.parse.quote(str(AQUI)), '&todo=1' if '--todo' in resto else ''))
        return print(json.dumps(d['paquete'], ensure_ascii=False, indent=1) if '--json' in resto else d['informe'])
    if orden in ESTADOS and resto:
        version = resto.pop() if orden == 'corregir' and len(resto) > 1 and not re.fullmatch(r'P?-?\d{1,9}', resto[-1]) else ''
        nota = sys.stdin.read().strip() if orden in ('corregir', 'descartar', 'preguntar') and not sys.stdin.isatty() else ''
        for c in resto:
            m = re.fullmatch(r'(?:P-)?(\d{1,9})', c)
            if not m:
                sys.exit('No es un código de problema: ' + c)
            r = pedir('hallazgos/' + str(int(m.group(1))), dict(estado=ESTADOS[orden], nota=nota, version=version))
            print(r['codigo'], r['estado'])
        return None
    sys.exit(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
