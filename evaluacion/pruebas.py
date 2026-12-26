"""Pruebas del servicio de evaluación:  python evaluacion/pruebas.py"""
import base64
import http.client
import json
import os
import re
import struct
import sys
import tempfile
import threading
import unittest
import zlib
from pathlib import Path

AQUI = Path(__file__).resolve().parent
TMP = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ.update(EV_DATOS=TMP.name, EV_ENLACE='enlace-de-prueba-evaluador', EV_ENLACE_COORDINACION='enlace-de-prueba-coordina', EV_EVALUADOR='Eva Luz', EV_SERVICIO='ficha-prueba', EV_JUEGO='http://juego.test')
sys.path.insert(0, str(AQUI))
sys.dont_write_bytecode = True
import servidor as S  # noqa: E402


def png(w=20, h=10):
    t = lambda k, d: struct.pack('>I', len(d)) + k + d + struct.pack('>I', zlib.crc32(k + d))
    return b'\x89PNG\r\n\x1a\n' + t(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + t(b'IDAT', zlib.compress((b'\0' + b'\x20\x40\x60' * w) * h)) + t(b'IEND', b'')


class Cliente:
    def __init__(self):
        self.galleta = ''

    def __call__(self, metodo, ruta, cuerpo=None, **cab):
        c = http.client.HTTPConnection('127.0.0.1', PUERTO, timeout=20)
        cab = {'X-Evaluacion': '1', **{k.replace('_', '-'): v for k, v in cab.items()}}
        cab = {k: v for k, v in cab.items() if v is not None}
        if self.galleta:
            cab['Cookie'] = self.galleta
        d = cuerpo if isinstance(cuerpo, bytes) or cuerpo is None else json.dumps(cuerpo).encode()
        c.request(metodo, ruta, d, cab)
        r = c.getresponse()
        b = r.read()
        self.cabeceras = r.headers
        c.close()
        if r.headers.get('Set-Cookie'):
            self.galleta = r.headers['Set-Cookie'].split(';')[0]
        try:
            b = json.loads(b)
        except ValueError:
            pass
        return r.status, b


def persona(nombre, rol='evaluador'):
    """Alguien con la sesión abierta, sin pasar por el enlace."""
    c, b = Cliente(), S.base()
    n = b.execute('INSERT INTO personas(nombre,rol,creada) VALUES(?,?,?)', (nombre, rol, S.ahora())).lastrowid
    c.galleta = S.nueva_sesion(None, b, n).opciones['extra'][0][1].split(';')[0]
    b.commit()
    b.close()
    return c


def completa(nivel, **notas):
    n = S.NIVELES[nivel]
    return dict(partida=dict(mando='Teclado y mouse', dificultad='Normal', termino='si'), recorrido={z['id']: 'bien' for z in n['zonas']},
                notas={c['id']: dict(v=5, t='') for _, c in S.criterios(nivel)} | notas, cierre=dict(nota=4, cambio='Más enemigos en la azotea'))


def problema(nivel, **k):
    return dict(titulo='Atraviesan el techo', tipo='error', gravedad='grave', frecuencia='siempre', zona=S.NIVELES[nivel]['zonas'][3]['id'], paso='Cruzan la losa', esperado='Que choquen', pasos='Subir al piso 14', **k)


class Pruebas(unittest.TestCase):
    def setUp(self):
        S._fallos.clear()

    def test_catalogo_apunta_a_archivos_reales(self):
        for n in S.CATALOGO['niveles']:
            self.assertTrue((S.MINIATURAS / (n['imagen'] + '.webp')).is_file(), n['imagen'])
            self.assertTrue((AQUI.parent / n['pagina'].split('?')[0]).is_file())
            for m in n['modulos']:
                self.assertTrue((AQUI.parent / m).is_file(), m)
            self.assertEqual(len({z['id'] for z in n['zonas']}), len(n['zonas']))
            self.assertTrue(S.criterios(n['id']))
        self.assertEqual(len(S.NIVELES), 15)

    def test_entrada_sin_registro(self):
        entra = lambda c, e: c('POST', '/api/entrar', dict(enlace=e))[0]
        yo = lambda c: c('GET', '/api/yo')[1]['persona']
        a, b, p = Cliente(), Cliente(), Cliente()
        self.assertEqual(entra(a, 'enlace-de-prueba-evaluador'), 200)
        self.assertIn('HttpOnly', a.cabeceras['Set-Cookie'])
        self.assertEqual(entra(b, 'enlace-de-prueba-evaluador'), 200)
        self.assertEqual(entra(p, 'enlace-de-prueba-coordina'), 200)
        self.assertEqual(yo(a)['id'], yo(b)['id'], 'el mismo evaluador en otro navegador')
        self.assertEqual((yo(p)['rol'], yo(a)['rol']), ('coordinador', 'evaluador'))
        self.assertIsNone(yo(Cliente()))
        for malo in ('', 'enlace', None, ['x']) * 2:
            self.assertEqual(entra(Cliente(), malo), 403)
        self.assertEqual(entra(Cliente(), 'enlace-de-prueba-evaluador'), 429)

    def test_sin_sesion_y_sin_cabecera_no_hay_nada(self):
        c = Cliente()
        for m, r in (('GET', '/api/evaluacion/m1'), ('POST', '/api/hallazgos'), ('POST', '/api/captura?nivel=m1'), ('GET', '/captura/' + 'a' * 20), ('GET', '/api/coordinacion')):
            self.assertEqual(c(m, r, {} if m == 'POST' else None)[0], 401, r)
        p = persona('Sin Cabecera')
        self.assertEqual(p('POST', '/api/hallazgos', {}, X_Evaluacion=None)[0], 403)
        self.assertEqual(p('POST', '/api/hallazgos', {}, Origin='http://otro.test')[0], 403)
        self.assertEqual(p('GET', '/api/coordinacion')[0], 403)

    def test_archivos_estaticos(self):
        c = Cliente()
        for r in ('/', '/app.js', '/app.css', '/marcador.js', '/coordinacion.js', '/moneda.svg', '/img/mision-01.webp'):
            self.assertEqual(c('GET', r)[0], 200, r)
            self.assertIn("default-src 'none'", c.cabeceras['Content-Security-Policy'])
        for r in ('/../servidor.py', '/%2e%2e/servidor.py', '/img/../../../README.md', '/.env', '/niveles.json', '/datos/evaluacion.db'):
            self.assertEqual(c('GET', r)[0], 404, r)

    def test_cada_version_de_la_pagina_se_pide_de_nuevo(self):
        c = Cliente()
        for ruta in ('/', '/entrar'):
            e, b = c('GET', ruta)
            self.assertEqual((e, c.cabeceras['Cache-Control']), (200, 'no-store'))
            pedidos = re.findall(r'(?:src|href)="(/\w+\.(?:js|css)[^"]*)"', b.decode())
            self.assertEqual(len(pedidos), 4)
            for p in pedidos:
                self.assertTrue(p.endswith('?v=' + S.sello()), p)
                self.assertEqual(c('GET', p)[0], 200)
        self.assertEqual(c('GET', '/api/yo')[1]['sello'], S.sello())

    def test_capturas(self):
        p, otra = persona('Capta Uno'), persona('Capta Dos')
        e, c = p('POST', '/api/captura?nivel=m1', png())
        self.assertEqual((e, c['ancho'], c['alto']), (200, 20, 10))
        self.assertEqual(p('GET', '/captura/' + c['id'])[1], png())
        self.assertEqual(p.cabeceras['Content-Type'], 'image/png')
        self.assertEqual(otra('GET', '/captura/' + c['id'])[0], 404)
        for mal in (b'<svg onload=alert(1)>', b'<html>', b'', b'GIF89a' + b'0' * 60, b'\xff\xd8\xff\xe0', b'\x89PNG\r\n\x1a\n'):
            self.assertEqual(p('POST', '/api/captura?nivel=m1', mal)[0], 415, mal[:8])
        self.assertEqual(p('POST', '/api/captura?nivel=../x', png())[0], 404)
        self.assertEqual(p('POST', '/api/captura?nivel=m1', png() + b'0' * S.MAX_IMAGEN)[0], 413)
        webp = next(S.MINIATURAS.glob('mision-02.webp')).read_bytes()
        self.assertGreater(p('POST', '/api/captura?nivel=m2', webp)[1]['ancho'], 100)

    def test_recorrido_completo(self):
        p = persona('Recorre Todo')
        e = p('GET', '/api/evaluacion/m1')[1]
        zona = S.NIVELES['m1']['zonas'][3]['id']
        d = completa('m1', punteria=dict(v=2, t='El disparo sale por debajo del arma'))
        d['recorrido'][zona] = 'problema'
        self.assertEqual(p('PUT', '/api/evaluacion/%d' % e['id'], dict(datos=d))[0], 200)
        c, r = p('POST', '/api/evaluacion/%d/completar' % e['id'], {})
        self.assertEqual(c, 422)
        self.assertEqual([f['id'] for f in r['faltan']], [zona])
        foto = p('POST', '/api/captura?nivel=m1', png())[1]
        marcada = p('POST', '/api/captura?nivel=m1&base=' + foto['id'], png(40, 20))[1]
        self.assertEqual((marcada['tipo'], marcada['base']), ('marcada', foto['id']))
        envio = dict(evaluacion=e['id'], cliente='repetido-1', datos=problema('m1'), capturas=[marcada['id']])
        h = p('POST', '/api/hallazgos', envio)[1]
        self.assertEqual(p('POST', '/api/hallazgos', envio)[1]['id'], h['id'], 'enviar dos veces no duplica')
        self.assertEqual({c['id'] for c in h['capturas']}, {foto['id'], marcada['id']})
        self.assertEqual(servicio('pendientes')[1]['pendientes'], [], 'los borradores no salen')
        self.assertEqual(p('POST', '/api/evaluacion/%d/completar' % e['id'], {})[1], dict(ok=True))
        self.assertEqual(p('PUT', '/api/evaluacion/%d' % e['id'], dict(datos=d))[0], 409)
        self.assertEqual(p('PUT', '/api/hallazgos/%d' % h['id'], dict(datos=problema('m1')))[0], 409)
        q = servicio('pendientes')[1]['pendientes']
        self.assertEqual([(x['nivel'], x['enviado']) for x in q], [('m1', 2)], 'el problema y la nota baja')
        s = servicio('paquete/m1')[1]
        for t in ('Atraviesan el techo', 'El disparo sale por debajo del arma', 'Pisos 6 a 10', foto['id'], 'game.js'):
            self.assertIn(t, s['informe'])
        entrega = list((Path(TMP.name) / 'entregas' / 'm1').glob('*/evaluacion.json'))
        self.assertEqual(len(entrega), 1)
        for c in s['paquete']['hallazgos'][0]['capturas']:
            self.assertTrue((Path(TMP.name) / c['archivo']).is_file())
        # Se corrige, se comprueba, sigue fallando y vuelve a la cola
        i = '/api/hallazgos/%d/' % h['id']
        self.assertEqual(servicio('hallazgos/%d' % h['id'], dict(estado='corregido', nota='Ya chocan con la losa'))[0], 400, 'sin versión no')
        servicio('hallazgos/%d' % h['id'], dict(estado='en_correccion'))
        self.assertEqual(p('POST', i + 'verificar', dict(bien=True))[0], 409)
        self.assertEqual(servicio('hallazgos/%d' % h['id'], dict(estado='corregido', nota='Ya chocan con la losa', version='V2'))[0], 200)
        self.assertEqual(p('POST', i + 'verificar', dict(bien=False, nota='no'))[0], 400)
        r = p('POST', i + 'verificar', dict(bien=False, nota='Uno todavía la cruza', capturas=[p('POST', '/api/captura?nivel=m1', png())[1]['id']]))[1]
        self.assertEqual((r['estado'], len(r['capturas']), r['corregida_en']), ('reabierto', 3, 'V2'))
        servicio('hallazgos/%d' % h['id'], dict(estado='pregunta', nota='¿En qué piso fue?'))
        self.assertEqual(p('POST', i + 'responder', dict(nota='En el 14'))[1]['estado'], 'enviado')
        servicio('hallazgos/%d' % h['id'], dict(estado='corregido', nota='Corregido del todo', version='V3'))
        self.assertEqual(p('POST', i + 'verificar', dict(bien=True))[1]['estado'], 'verificado')
        r2 = p('POST', '/api/evaluacion/m1/ronda', {})[1]
        self.assertEqual((r2['ronda'], r2['estado']), (2, 'borrador'))

    def test_f8_desde_el_juego(self):
        p, o = persona('Pulsa Efe'), 'http://juego.test'
        f = 'data:image/png;base64,' + base64.b64encode(png()).decode()
        c, r = p('POST', '/api/juego/captura', dict(nivel='m4', foto=f, secuencia=f, contexto=dict(x=1)), Origin=o)
        self.assertEqual((c, r['total']), (200, 1))
        self.assertEqual(p.cabeceras['Access-Control-Allow-Origin'], o)
        s = p('GET', '/api/yo')[1]['sueltas']
        self.assertEqual([x['tipo'] for x in s], ['foto', 'secuencia'])
        self.assertEqual(s[0]['contexto'], dict(x=1))
        self.assertEqual(p('POST', '/api/juego/captura', dict(nivel='m4', foto=f), Origin='http://otro.test')[0], 403)
        self.assertEqual(p('GET', '/api/yo', Origin=o)[0], 200)
        self.assertNotIn('Access-Control-Allow-Origin', p.cabeceras, 'fuera de /api/juego/ otro sitio no lee nada')
        self.assertEqual(p('POST', '/api/juego/captura', dict(nivel='m4', foto='data:image/png;base64,??'), Origin=o)[0], 400)
        self.assertEqual(p('DELETE', '/api/captura/' + s[0]['id'])[0], 200)
        self.assertEqual(p('GET', '/api/yo')[1]['sueltas'], [])

    def test_tiempo_medido_por_el_juego(self):
        p, otra = persona('Cronómetro Uno'), persona('Cronómetro Dos')
        manda = lambda c, v, s, n='m4': c('POST', '/api/juego/tiempo', dict(nivel=n, visita=v * 24, segundos=s), Origin='http://juego.test')[0]
        mide = lambda: p('GET', '/api/evaluacion/m4')[1]['segundos']
        self.assertEqual(manda(p, 'a', 30), 200, 'puede jugar antes de abrir la ficha')
        e = p('GET', '/api/evaluacion/m4')[1]
        self.assertEqual(e['segundos'], 30)
        for v, s in (('a', 90), ('a', 60), ('b', 35)):
            manda(p, v, s)
        manda(otra, 'a', 9000)
        manda(p, 'c', 500, 'm5')
        self.assertEqual(mide(), 125)
        self.assertEqual(p('GET', '/api/yo')[1]['evaluaciones']['m4']['segundos'], 125)
        self.assertEqual([manda(p, 'd', s) for s in (-1, 1e9, '5', True, None)], [400] * 5)
        self.assertEqual(manda(p, 'z', 5), 400)
        self.assertEqual(manda(Cliente(), 'e', 5), 401)
        self.assertEqual(p('POST', '/api/evaluacion/%d/completar' % e['id'], dict(datos=completa('m4')))[0], 200)
        manda(p, 'a', 4000)
        self.assertEqual(mide(), 125, 'lo enviado no cambia')
        self.assertIn('Jugó 2 min 05 s, sin pausas.', servicio('paquete/m4')[1]['informe'])
        self.assertEqual(p('POST', '/api/evaluacion/m4/ronda', {})[1]['segundos'], 0)
        manda(p, 'f', 12)
        self.assertEqual(mide(), 12)

    def test_servicio_cerrado_a_internet(self):
        c = Cliente()
        self.assertEqual(c('GET', '/api/servicio/pendientes')[0], 404)
        self.assertEqual(c('GET', '/api/servicio/pendientes', X_Servicio='otra')[0], 404)
        self.assertEqual(c('GET', '/api/servicio/pendientes', X_Servicio='ficha-prueba', Cf_Ray='1')[0], 404)
        self.assertEqual(c('GET', '/api/servicio/pendientes', X_Servicio='ficha-prueba')[0], 200)

    def test_nadie_toca_lo_ajeno(self):
        a, b = persona('Dueña Uno'), persona('Ajena Dos')
        e = a('GET', '/api/evaluacion/m2')[1]
        h = a('POST', '/api/hallazgos', dict(evaluacion=e['id'], datos=problema('m2')))[1]
        for m, r in (('PUT', '/api/evaluacion/%d' % e['id']), ('POST', '/api/evaluacion/%d/completar' % e['id']), ('PUT', '/api/hallazgos/%d' % h['id']), ('DELETE', '/api/hallazgos/%d' % h['id'])):
            self.assertEqual(b(m, r, dict(datos={}))[0], 404, r)
        foto = a('POST', '/api/captura?nivel=m2', png())[1]['id']
        hb = b('POST', '/api/hallazgos', dict(evaluacion=b('GET', '/api/evaluacion/m2')[1]['id'], datos=problema('m2'), capturas=[foto]))[1]
        self.assertEqual(hb['capturas'], [])

    def test_coordinacion(self):
        p, c = persona('Reporta Algo'), persona('Coordina Todo', 'coordinador')
        e = p('GET', '/api/evaluacion/quimera')[1]
        x = problema('quimera')
        x['titulo'] = '=HYPERLINK("http://malo")'
        h = p('POST', '/api/hallazgos', dict(evaluacion=e['id'], datos=x))[1]
        d = completa('quimera')
        d['recorrido'][x['zona']] = 'problema'
        self.assertEqual(p('POST', '/api/evaluacion/%d/completar' % e['id'], dict(datos=d))[0], 200)
        r = c('GET', '/api/coordinacion')[1]
        self.assertIn(h['id'], [y['id'] for y in r['hallazgos']])
        self.assertEqual(c('POST', '/api/coordinacion/hallazgos/%d' % h['id'], dict(gravedad='leve'))[1]['datos']['gravedad'], 'leve')
        self.assertEqual(c('POST', '/api/coordinacion/hallazgos/%d' % h['id'], dict(estado='descartado', nota='Es así a propósito'))[1]['estado'], 'descartado')
        t = c('GET', '/api/coordinacion/exportar?formato=csv')[1]
        self.assertIn("'=HYPERLINK", t.decode('utf-8-sig') if isinstance(t, bytes) else t)

    def test_respaldo(self):
        S.respaldar()
        S.limpiar_sueltas()
        self.assertTrue(list((Path(TMP.name) / 'respaldos').glob('*.db')))

    def test_el_juego_y_la_evaluacion_hablan_de_lo_mismo(self):
        t = (AQUI.parent / 'evaluacion-juego.js').read_text(encoding='utf-8')
        paginas = dict(re.findall(r"'([a-z-]+\.html)':'(\w+)'", t))
        for n in S.CATALOGO['niveles']:
            if n['id'] != 'general':
                self.assertEqual(paginas[n['pagina']], n['id'])


def servicio(ruta, d=None):
    return Cliente()('GET' if d is None else 'POST', '/api/servicio/' + ruta, d, X_Servicio='ficha-prueba')


S.preparar()
SRV = S.Servidor(('127.0.0.1', 0), S.Peticion)
PUERTO = SRV.server_address[1]
threading.Thread(target=SRV.serve_forever, daemon=True).start()
if __name__ == '__main__':
    unittest.main()
