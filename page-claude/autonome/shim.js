/* Atelier marchés · version autonome (hors Claude).
   Remplace les connecteurs Claude par des appels directs aux API Twelve Data et Alpha Vantage.
   Les clés sont saisies dans l'app (Plus › Réglages et données) et stockées seulement dans ce navigateur (localStorage « am-cles »).
   Aucune clé n'est écrite dans ce fichier. */
(()=>{if(window.claude)return; // dans Claude : les connecteurs officiels sont utilisés
window.AUTONOME=true;
const CLE='am-cles';
const lire=()=>{try{return JSON.parse(localStorage.getItem(CLE)||'{}')||{}}catch(e){return {}}};
const ecrire=o=>{try{localStorage.setItem(CLE,JSON.stringify(o))}catch(e){}};
const qs=o=>Object.entries(o||{}).filter(([,v])=>v!=null&&v!=='').map(([k,v])=>encodeURIComponent(k)+'='+encodeURIComponent(v)).join('&');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function lireUrl(url){let r;try{r=await fetch(url,{cache:'no-store'})}catch(e){throw {code:'server_unavailable'}}
 if(r.status===429)throw {code:'rate_limited'};const t=await r.text();try{return JSON.parse(t)}catch(e){return t}}
const TD={get_quote:'quote',get_price:'price',get_time_series:'time_series',search_symbol:'symbol_search'};
const AV=['GOLD_SILVER_SPOT','GOLD_SILVER_HISTORY','GLOBAL_QUOTE','TIME_SERIES_DAILY'];
const mcp={async callTool(serveur,outil,args){const k=lire();
 if(serveur==='Twelve Data'){const ep=TD[outil];if(!ep)throw {code:'not_in_manifest'};
  if(!k.td)throw {code:'cle',message:'saisis ta clé Twelve Data dans Plus › Réglages et données.'};
  const j=await lireUrl(`https://api.twelvedata.com/${ep}?${qs(args)}&apikey=${encodeURIComponent(k.td)}`);
  if(j&&j.status==='error'&&(j.code===401||j.code===403))throw {code:'cle',message:'clé Twelve Data refusée : vérifie-la dans Réglages.'};
  if(j&&j.status==='error'&&j.code===429)throw {code:'rate_limited'};
  return {payload:j}}
 if(serveur==='Alpha Vantage MCP Server'){if(!AV.includes(outil))throw {code:'not_in_manifest'};
  if(!k.av)throw {code:'cle',message:'saisis ta clé Alpha Vantage dans Plus › Réglages et données.'};
  const a={...args};delete a.return_full_data;
  const j=await lireUrl(`https://www.alphavantage.co/query?function=${encodeURIComponent(outil)}&${qs(a)}&apikey=${encodeURIComponent(k.av)}`);
  const n=j&&(j.Note||j.Information);if(n&&/rate limit|requests per day|premium/i.test(n))throw {code:'quota_jour',message:'25 requêtes Alpha Vantage par jour atteintes'};
  if(n&&/api ?key/i.test(n))throw {code:'cle',message:'clé Alpha Vantage refusée : vérifie-la dans Réglages.'};
  if(j&&j['Error Message'])throw {code:'av',message:String(j['Error Message']).slice(0,120)};
  return {payload:j}}
 throw {code:'not_in_manifest'}}};
window.claude={use:async n=>{if(n==='mcp')return mcp;throw {code:'absent'}}};
window.clesOk=()=>!!lire().td;
const fin=v=>v?`enregistrée (…${esc(v.slice(-4))})`:'pas encore saisie';
window.clesH=()=>{const k=lire();return `<h2>Clés API (version hors Claude)</h2><div class="card"><form id="fcles">
<label class="f">Clé Twelve Data <small>· ${fin(k.td)}</small><input id="ck-td" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${k.td?'laisser vide pour garder':'colle ta clé'}"></label>
<label class="f">Clé Alpha Vantage <small>· ${fin(k.av)}</small><input id="ck-av" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${k.av?'laisser vide pour garder':'colle ta clé'}"></label>
<button class="btn" type="submit">Enregistrer les clés</button></form>
<p class="small" style="margin:8px 0 0">Gratuites : twelvedata.com et alphavantage.co. Elles restent sur cet appareil (stockage de Safari), sont envoyées seulement à Twelve Data et Alpha Vantage, et ne font pas partie de « Copier mes données ».</p>
${k.td||k.av?'<button class="lk" type="button" data-ckeff="1">Effacer les clés de cet appareil</button>':''}</div>`};
document.addEventListener('submit',e=>{if(!e.target||e.target.id!=='fcles')return;e.preventDefault();e.stopPropagation();
 const k=lire();const td=document.getElementById('ck-td').value.trim(),av=document.getElementById('ck-av').value.trim();
 if(td)k.td=td;if(av)k.av=av;ecrire(k);location.reload()},true);
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ckeff]');if(!b)return;e.preventDefault();e.stopPropagation();
 if(confirm('Effacer les clés API de cet appareil ?')){localStorage.removeItem(CLE);location.reload()}},true);
})();
