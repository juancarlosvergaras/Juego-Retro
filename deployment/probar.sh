#!/usr/bin/env bash
# Ejecuta las pruebas en el Mac mini (este PC no tiene Node) con lo que hay ahora en la carpeta.
#   bash deployment/probar.sh                       batería completa, en siete partes a la vez
#   bash deployment/probar.sh tests/a.test.cjs …    solo esas
# Usa su propia copia, ~/juego-trabajo/m1-std, que se iguala a origin/main antes de cada vez.
set -euo pipefail
cd "$(dirname "$0")/.."
T=$(mktemp -d); trap 'rm -r "$T"' EXIT
git fetch -q origin main
ssh macmini 'cd ~/juego-trabajo/m1-std && git fetch -q --depth 1 origin main && git reset -q --hard FETCH_HEAD && git clean -fdq'
git diff origin/main --name-only --diff-filter=D | ssh macmini 'cd ~/juego-trabajo/m1-std && while read -r f; do rm -f -- "$f"; done'
{ git diff origin/main --name-only --diff-filter=d; git ls-files --others --exclude-standard; } | sort -u > "$T/lista"
if [ -s "$T/lista" ]; then tar czf - -T "$T/lista" | ssh macmini 'cd ~/juego-trabajo/m1-std && tar xzf -'; fi
correr(){ ssh macmini "cd ~/juego-trabajo/m1-std && export PATH=/opt/homebrew/bin:\$PATH; $1 | xargs node --test --test-concurrency=2 2>&1"; }
if [ $# -gt 0 ]; then
  correr "printf '%s\n' $*" > "$T/p0" || true
else
  for k in 0 1 2 3 4 5 6; do correr "ls tests/*.test.cjs | awk 'NR%7==$k'" > "$T/p$k" 2>&1 & done; wait || true
fi
awk '/^ℹ tests /{t+=$3} /^ℹ pass /{p+=$3} /^ℹ fail /{f+=$3} END{printf "pruebas %d · pasan %d · fallan %d\n",t,p,f; exit !(t>0&&t==p&&f==0)}' "$T"/p* && exit 0
sed -n '/failing tests/,$p' "$T"/p* | cut -c1-260 | head -120
exit 1
