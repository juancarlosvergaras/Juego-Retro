#!/usr/bin/env bash
# Publica en https://juego.proyectoia.org/ el commit actual. Se ejecuta en el PC, con Git Bash, con todo
# confirmado y subido, y con las pruebas pasadas:   bash deployment/publicar.sh
# Sube solo lo que cambia respecto de la versión en línea. Después hay que registrar la publicación en
# deployment/releases/<versión>.md y en deployment/PENDING.md.
set -euo pipefail
cd "$(dirname "$0")/.."
export PYTHONIOENCODING=utf8
[ -z "$(git status --porcelain)" ] || { echo 'Hay cambios sin confirmar'; exit 1; }
git fetch -q origin main
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || { echo 'La rama no coincide con origin/main'; exit 1; }
T=$(mktemp -d); trap 'rm -r "$T"' EXIT
O=$(ssh macmini 'basename "$(readlink ~/Servidor/apps/juego/site/current)"')
N=$(python deployment/build.py 2>/dev/null | tail -1 | python -c "import json,sys;print(json.load(sys.stdin)['id'])" | tr -d '\r')
scp -q "macmini:Servidor/apps/juego/manifests/$O.json" "$T/antes.json"
python - "$(cygpath -m "$T")" "$N" <<'P'
import json,sys,tarfile
t,n=sys.argv[1:];p='deployment/packages/'+n+'/'
m=lambda f:{x['path']:x['sha256'] for x in json.load(open(f,encoding='utf8'))['files']}
a,b=m(t+'/antes.json'),m(p+'manifest.json')
cambian=[k for k in b if a.get(k)!=b[k]];sobran=[k for k in a if k not in b]
with tarfile.open(t+'/delta.tar.gz','w:gz') as z:
    for k in cambian:z.add(p+'public/'+k,arcname='public/'+k)
    z.add(p+'manifest.json',arcname='manifest.json')
open(t+'/remove.txt','w',newline='\n').write(''.join(k+'\n' for k in sobran))
print(len(cambian),'cambian',len(sobran),'se retiran')
P
ssh macmini "mkdir -p juego-trabajo/up-$N"
scp -q "$T/delta.tar.gz" "$T/remove.txt" "macmini:juego-trabajo/up-$N/"
ssh macmini "N=$N O=$O bash -s" <<'MAC'
set -euo pipefail
export PATH=/opt/homebrew/bin:$PATH
U=~/juego-trabajo/up-$N
cd ~/Servidor/apps/juego
mkdir "incoming/$N"
cp -R "site/releases/$O" "incoming/$N/public"
while read -r f; do rm -f -- "incoming/$N/public/$f"; done < "$U/remove.txt"
tar xzf "$U/delta.tar.gz" -C "incoming/$N"
python3 incoming/install.py "$N" 2>/dev/null | tail -1
rm -r "$U"
node ~/juego-trabajo/m1-std/deployment/verify.cjs "manifests/$N.json" | tail -1
MAC
echo "Anterior $O · publicada $N"
