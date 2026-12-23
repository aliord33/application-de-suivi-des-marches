// Version autonome (docs/index.html) : sans window.claude, appels REST directs simulés
const { chromium, devices } = require('playwright');
const fs=require('fs'),path=require('path');
const LWC=fs.readFileSync(__dirname+'/lwc/package/dist/lightweight-charts.standalone.production.js','utf8');
const D=path.join(__dirname,'..','..','docs');
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 15 Pro'],timezoneId:'Europe/Paris'});
 const p=await c.newPage();const errs=[],appels=[];p.on('pageerror',e=>errs.push(e.message));
 await p.route('**/lightweight-charts*',r=>r.fulfill({body:LWC,contentType:'application/javascript'}));
 await p.route('https://fonts.googleapis.com/**',r=>r.abort());
 await p.route('https://app.test/**',r=>{const u=new URL(r.request().url());const f=u.pathname==='/'?'index.html':u.pathname.slice(1);const t=f.endsWith('.json')?'application/json':f.endsWith('.png')?'image/png':'text/html';r.fulfill({body:fs.readFileSync(path.join(D,f)),contentType:t})});
 await p.route('https://api.twelvedata.com/**',r=>{const u=new URL(r.request().url());appels.push(u.pathname+'?'+u.searchParams.get('symbol')+' key='+u.searchParams.get('apikey'));
  if(u.searchParams.get('apikey')!=='TDKEY')return r.fulfill({json:{code:401,message:'bad',status:'error'}});
  if(u.pathname==='/quote'){const o={};for(const s of u.searchParams.get('symbol').split(','))o[s]={symbol:s,close:s==='SLV'?'37.20':'100.5',percent_change:'-1.2',previous_close:'37.65',open:'37.6',high:'37.8',low:'37.1',volume:'1000',is_market_open:false,timestamp:Math.floor(Date.now()/1000)};const ks=Object.keys(o);return r.fulfill({json:ks.length===1?o[ks[0]]:o})}
  if(u.pathname==='/time_series'){const v=[];let x=37;for(let i=0;i<50;i++){const d=new Date(Date.UTC(2026,10,1)+i*86400000).toISOString().slice(0,10);v.unshift({datetime:d,open:String(x),high:String(x+.3),low:String(x-.3),close:String(x+.1),volume:'1000'});x+=.05}return r.fulfill({json:{meta:{symbol:u.searchParams.get('symbol')},values:v,status:'ok'}})}
  r.fulfill({json:{status:'error',code:404,message:'?'}})});
 await p.route('https://www.alphavantage.co/**',r=>{const u=new URL(r.request().url());appels.push('AV '+u.searchParams.get('function')+' key='+u.searchParams.get('apikey'));
  if(u.searchParams.get('function')==='GOLD_SILVER_SPOT')return r.fulfill({json:{nominal:'XAGUSD',timestamp:'2026-12-23 01:43:22',price:'41.41'}});
  r.fulfill({json:{Information:'We have detected your API key... 25 requests per day'}})});
 await p.route('https://raw.githubusercontent.com/**',r=>{const f=new URL(r.request().url()).pathname.split('/').pop();let o=JSON.parse(fs.readFileSync(path.join(__dirname,'..','..','donnees',f),'utf8'));if(f==='actus.json')o.items.unshift({t:'TITRE VENU DU DEPOT',s:'Test',d:'2026-12-23',u:'javascript:alert(1)',a:'Taux'});if(f==='projections.json')o.titre='PROJ DEPOT';appels.push('raw '+f);r.fulfill({json:o,headers:{'access-control-allow-origin':'*'}})});
 await p.goto('https://app.test/');await p.waitForTimeout(2500);
 console.log('1er lancement',(await p.locator('section.view.on').first().innerText()).replace(/\n/g,' | ').slice(0,260));
 console.log('toast',await p.locator('#toast').innerText());
 await p.fill('#ck-td','TDKEY');await p.fill('#ck-av','AVKEY');await p.locator('#fcles button[type=submit]').click();
 await p.waitForTimeout(4000);
 console.log('cles stockees',await p.evaluate(()=>localStorage.getItem('am-cles')));
 console.log('appels',appels.slice(0,4));
 // restaurer une position via Plus > Réglages > Restaurer
 const st=await p.evaluate(()=>JSON.parse(localStorage.getItem('am4')));
 console.log('XAG',st.q.XAG&&st.q.XAG.p,st.q.XAG&&st.q.XAG.src,'SLV',st.q.SLV&&st.q.SLV.p);
 console.log('export sans cles',!JSON.stringify(st).includes('TDKEY'));
 await p.locator('nav [data-v=marches], [role=tab][data-v=marches]').first().click();await p.waitForTimeout(500);
 console.log('marches',(await p.locator('#m-list').innerText()).replace(/\n/g,' | ').slice(0,200));
 await p.screenshot({path:__dirname+'/t13_autonome.png'});
 await p.locator('[role=tab][data-v=actus]').first().click();await p.waitForTimeout(500);const ac=await p.locator('#v-actus').innerText();console.log('actus depot',ac.includes('TITRE VENU DU DEPOT'),'proj depot',ac.includes('PROJ DEPOT'),'lien js',await p.locator('#v-actus a[href^="javascript"]').count());
 const st2=await p.evaluate(()=>JSON.parse(localStorage.getItem('am4')));console.log('US10Y',st2.q.US10Y&&st2.q.US10Y.p);
 const man=await p.evaluate(async()=>{const l=document.querySelector('link[rel=manifest]');return (await fetch(l.href)).json()});console.log('manifest',man.name,man.display);
 console.log('ERR',errs);await b.close()})();
