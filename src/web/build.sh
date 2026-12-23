# Gera web/dist (o que vai para o GitHub). Uso: sh web/build.sh <pasta com node_modules>
set -e; cd "$(dirname "$0")"; mkdir -p dist
NODE_PATH="$1/node_modules" "$1/node_modules/.bin/esbuild" nuvem.js --bundle --minify --format=iife --outfile=dist/nuvem.js --log-level=warning
V=$(cat ../reader.js ../app.js equipa.js web.js ../head.html nuvem.js | sha1sum | cut -c1-8)
python3 - "$V" <<'P'
import re,sys
h=open('../head.html').read()
h=re.sub(r'<meta name="claude:search".*?>\n?','',h,flags=re.S)
h=h.replace('<title>','<meta name="robots" content="noindex"><meta name="theme-color" content="#0b4f49"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">\n<title>',1)
j='\n'.join(open(f).read() for f in('../reader.js','../app.js','equipa.js','web.js'))
assert '</script' not in j
open('dist/index.html','w').write(h+'<script>window.__V="'+sys.argv[1]+'"</script><script src="config.js"></script><script src="nuvem.js"></script>\n<script type="module">\n'+j+'\n</script></body></html>')
open('dist/sw.js','w').write(open('sw.js').read().replace('VERSAO',sys.argv[1]))
P
[ -f dist/config.js ] || cp config.js dist/; cp manifest.webmanifest dist/
