#!/usr/bin/env python3
"""Récupère les taux publics (sans clé) et écrit le document « taux » de l'app.

Sources officielles :
- BCE (data-api.ecb.europa.eu) : OAT 10 ans France (mensuel), courbe AAA zone euro 10 ans et 3 mois (quotidien)
- Fed H.15 (www.federalreserve.gov) : Treasury US 10 ans (quotidien)

Usage : python3 recuperer_taux.py sortie.json
Écrit {"maj": ..., "items": {ID: {p, pr, date, src, serie}}}. Un taux introuvable est omis (pas d'invention).
"""
import csv, html, io, json, re, sys, time, urllib.request
from datetime import date

UA = {'User-Agent': 'Mozilla/5.0'}
BCE = 'https://data-api.ecb.europa.eu/service/data/'
SERIES = {
    'OAT10': ('IRS/M.FR.L.L40.CI.0000.EUR.N.Z', 'BCE · OAT 10 ans, moyenne mensuelle', 13),
    'EU10Y': ('YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_10Y', 'BCE · zone euro AAA 10 ans', 30),
    'BTF': ('YC/B.U2.EUR.4F.G_N_A.SV_C_YM.SR_3M', 'BCE · zone euro AAA 3 mois', 30),
}


def lire(url, essais=3):
    for i in range(essais):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=45) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception:
            if i == essais - 1:
                raise
            time.sleep(5)


def item(serie, src):
    serie = [x for x in serie if x[1] is not None]
    if not serie:
        return None
    return {'p': serie[-1][1], 'pr': serie[-2][1] if len(serie) > 1 else None,
            'date': serie[-1][0], 'src': src, 'serie': serie}


def bce(cle, n):
    txt = lire(f'{BCE}{cle}?lastNObservations={n}&format=csvdata')
    out = []
    for r in csv.DictReader(io.StringIO(txt)):
        t, v = r.get('TIME_PERIOD', ''), r.get('OBS_VALUE', '')
        if re.fullmatch(r'\d{4}-\d{2}', t):
            t += '-01'  # série mensuelle : 1er du mois
        try:
            out.append([t, round(float(v), 3)])
        except ValueError:
            pass
    return out


def fed():
    t = lire('https://www.federalreserve.gov/releases/h15/')
    t = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', t, flags=re.S)
    t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t)))
    nom = t[t.find('Nominal'):t.find('Inflation indexed')]
    ent = t[t.find('Instruments'):]
    ds = re.findall(r'(\d{4}) (\w{3}) (\d{1,2})', ent[:400])[:5]
    m = re.search(r'10-year ((?:[\d.]+|n\.a\.) ?){5}', nom)
    if not m or len(ds) < 5:
        return []
    vals = m.group(0).split()[1:6]
    mois = {k: i + 1 for i, k in enumerate(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'])}
    out = []
    for (y, mo, d), v in zip(ds, vals):
        if mo in mois and v != 'n.a.':
            out.append([f'{y}-{mois[mo]:02d}-{int(d):02d}', float(v)])
    return out


def main():
    items = {}
    for k, (cle, src, n) in SERIES.items():
        try:
            it = item(bce(cle, n), src)
            if it:
                items[k] = it
        except Exception as e:
            print(f'{k} : erreur {e}', file=sys.stderr)
    try:
        it = item(fed(), 'Fed H.15')
        if it:
            items['US10Y'] = it
    except Exception as e:
        print(f'US10Y : erreur {e}', file=sys.stderr)
    doc = {'maj': date.today().isoformat(), 'items': items}
    with open(sys.argv[1], 'w') as f:
        json.dump(doc, f, ensure_ascii=False)
    for k, v in items.items():
        print(k, v['p'], v['date'])


if __name__ == '__main__':
    main()
