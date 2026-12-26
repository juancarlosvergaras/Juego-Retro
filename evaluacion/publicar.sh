#!/usr/bin/env bash
# Instala o actualiza la evaluación en el Mac mini. Se ejecuta en el PC, con Git Bash:
#   bash evaluacion/publicar.sh
# No toca ./datos. Los códigos de acceso se crean allí la primera vez y no se muestran.
set -euo pipefail
cd "$(dirname "$0")"
PYTHONIOENCODING=utf8 python -c "import json;print('\n'.join(n['imagen']+'.webp' for n in json.load(open('niveles.json',encoding='utf8'))['niveles']))" | tr -d '\r' > "${TMPDIR:-/tmp}/ev-miniaturas.txt"
tar czf "${TMPDIR:-/tmp}/ev.tgz" --exclude=__pycache__ servidor.py revision.py niveles.json sitio Dockerfile .dockerignore docker-compose.servidor.yml LEEME.md PROCESO.md \
  --transform 's,^\(mision\|especial\|menu\)-,miniaturas/&,' -C ../assets/thumbs -T "${TMPDIR:-/tmp}/ev-miniaturas.txt"
ssh macmini 'mkdir -p ~/Servidor/apps/evaluacionjuego/datos && cat > /tmp/ev.tgz' < "${TMPDIR:-/tmp}/ev.tgz"
ssh macmini 'bash -s' <<'MAC'
set -euo pipefail
cd ~/Servidor/apps/evaluacionjuego
rm -rf sitio miniaturas
tar xzf /tmp/ev.tgz && rm /tmp/ev.tgz
if [ ! -f .env ]; then
  umask 077
  python3 - > .env <<'PY'
import secrets
letras='abcdefghjkmnpqrstuvwxyz23456789'
c=lambda n:''.join(secrets.choice(letras) for _ in range(n))
print('EV_CODIGO=cazador-%s-%s' % (c(4), c(4)))
print('EV_CODIGO_COORDINACION=coordina-%s-%s-%s' % (c(4), c(4), c(4)))
print('EV_SERVICIO=' + secrets.token_hex(32))
PY
fi
chmod 600 .env
~/.orbstack/bin/docker compose -f docker-compose.servidor.yml up -d --build 2>&1 | tail -4
for i in $(seq 20); do curl -fsS http://127.0.0.1:8081/api/salud 2>/dev/null && break; sleep 1; done
echo
MAC
