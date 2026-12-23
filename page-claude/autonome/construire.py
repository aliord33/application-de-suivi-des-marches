#!/usr/bin/env python3
"""Construit la version autonome (hors Claude) dans docs/ à partir de page-claude/index.html.
Usage : python3 page-claude/autonome/construire.py  (depuis la racine du dépôt)"""
import os,shutil,re
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
src=open(os.path.join(R,'page-claude','index.html'),encoding='utf8').read()
shim=open(os.path.join(R,'page-claude','autonome','shim.js'),encoding='utf8').read()
# enlève l'éventuel style ajouté par la plateforme Claude
src=re.sub(r'^<style>:root\{color-scheme:light;[^<]*</style>','',src)
tete='''<link rel="manifest" href="manifest.json">
<link rel="apple-touch-icon" href="icon-180.png">
<link rel="icon" type="image/png" href="favicon.png">
<meta name="theme-color" content="#0b0b0e">
<script>'''+shim+'''</script>
'''
i=src.index('<link rel="stylesheet"')
out=src[:i]+tete+src[i:]
d=os.path.join(R,'docs');os.makedirs(d,exist_ok=True)
open(os.path.join(d,'index.html'),'w',encoding='utf8').write(out)
for f in ['icon-180.png','icon-192.png','icon-512.png','favicon.png']:
    shutil.copy(os.path.join(R,'public',f),os.path.join(d,f))
open(os.path.join(d,'manifest.json'),'w',encoding='utf8').write('''{
  "name": "Atelier marchés",
  "short_name": "Marchés",
  "lang": "fr",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "background_color": "#0b0b0e",
  "theme_color": "#0b0b0e",
  "icons": [
    {"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
    {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"}
  ]
}
''')
open(os.path.join(d,'.nojekyll'),'w').write('')
print('docs/ construit :',len(out),'octets')
