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
# Bibliothèque de graphiques servie depuis le site lui-même (pas de CDN tiers) + politique de sécurité (CSP)
CDN='https://cdn.jsdelivr.net/npm/lightweight-charts@4.2.0/dist/lightweight-charts.standalone.production.js'
assert src.count(CDN)==1
src=src.replace(CDN,'lightweight-charts-4.2.0.js')
CSP=("default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
     "font-src https://fonts.gstatic.com; connect-src 'self' https://api.twelvedata.com https://www.alphavantage.co https://raw.githubusercontent.com; "
     "img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'")
tete='<meta http-equiv="Content-Security-Policy" content="'+CSP+'">\n'+tete
i=src.index('<link rel="stylesheet"')
out=src[:i]+tete+src[i:]
d=os.path.join(R,'docs');os.makedirs(d,exist_ok=True)
open(os.path.join(d,'index.html'),'w',encoding='utf8').write(out)
shutil.copy(os.path.join(R,'page-claude','autonome','vendor','lightweight-charts-4.2.0.js'),os.path.join(d,'lightweight-charts-4.2.0.js'))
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
