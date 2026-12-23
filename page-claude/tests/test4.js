const { chromium, devices } = require('playwright');
const fs=require('fs');
const LWC=fs.readFileSync(__dirname+'/lwc/package/dist/lightweight-charts.standalone.production.js','utf8');
let html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
const FI={maj:'2026-12-21T05:50:00Z',items:{NVDA:{n:'Nvidia',desc:'Conçoit des processeurs graphiques et des puces pour l’IA <b>test</b>.',secteur:'Technologie',industrie:'Semi-conducteurs',pdg:'Jensen Huang',siege:'Santa Clara',site:'https://www.nvidia.com/',fonde:'1993',stats:{cap:'4 300 Md$',per:'45,2',bpa:'3,10 $',div:'0,02 %',beta:'1,7',ca:'130 Md$',rn:'72 Md$',flottant:'23,5 Md'},analystes:{note:'Achat fort',score:0.8,objectif:250,nb:60,objBas:'180',objHaut:'320'},resultats:{date:'25 févr. 2027',periode:'T4 2026',bpaEst:'1,45 $',caEst:'65 Md$'},dividende:{montant:'0,01 $',ex:'4 mars 2027',paiement:'1 avr. 2027'},sentiment:'Plutôt optimiste après les résultats.',sources:[{n:'Reuters',u:'https://www.reuters.com/x'}],d:'2026-12-21'}}};
html=html.replace('/*FICHES-DEBUT*/const FICHES={"maj":null,"items":{}};/*FICHES-FIN*/','/*FICHES-DEBUT*/const FICHES='+JSON.stringify(FI).replace(/</g,'\\u003c')+';/*FICHES-FIN*/');
const old=JSON.stringify({pos:{qty:8,entry:43.538,stop:false,sens:'vente'},acc:{val:109.22,ref:43.304,mar:34.64,lev:10,free:74.16,aVerifier:true},alerts:{SOL:{h:60,l:null}},notes:{XAG:'idée test'},ladder:[1,0,0]});
const mock=`(()=>{
 function ts(sym,iv,n){let p=sym.includes('BTC')?46000:sym.includes('XAU')?3650:sym==='SLV'?38.5:140;const step=iv==='1month'?2592000:iv==='1day'?86400:iv==='1week'?604800:iv==='4h'?14400:iv==='1h'?3600:iv==='15min'?900:300;let t=Date.UTC(2026,11,18,15,30)/1000-n*step;const L=['datetime;open;high;low;close;volume'];const rows=[];for(let i=0;i<n;i++){const o=p;p=p*(1+(Math.sin(i/7)+Math.random()-0.5)*0.01);const h=Math.max(o,p)*1.004,l=Math.min(o,p)*0.996;const d=new Date((t+i*step)*1000);const f=iv==='1day'||iv==='1week'||iv==='1month'?d.toISOString().slice(0,10):d.toISOString().slice(0,19).replace('T',' ');rows.push(f+';'+o.toFixed(3)+';'+h.toFixed(3)+';'+l.toFixed(3)+';'+p.toFixed(3)+';'+Math.round(1e6*Math.random()))}return L.concat(rows.reverse()).join('\\n')}
 const mcp={callTool:async(server,tool,args)=>{window.__calls=(window.__calls||[]);window.__calls.push(server+':'+tool+':'+JSON.stringify(args));await new Promise(r=>setTimeout(r,50));
  if(tool==='get_quote'){const o={};for(const s of args.symbol.split(',')){o[s]={symbol:s,close:String(s.includes('BTC')?46362.69:s.includes('XAU')?3653.9:s==='EUR/USD'?1.0512:141.22),percent_change:String((Math.random()-0.5)*4),previous_close:'137.77',open:'137.69',high:'141.72',low:'134.57',volume:'377201600',fifty_two_week:{low:'118.25',high:'243.37'},is_market_open:false,last_quote_at:1797627540}}return {payload:{result:JSON.stringify(o)}}}
  if(tool==='get_time_series'){if(args.symbol==='XAG/USD')return {payload:{result:'This symbol is available starting with the Grow plan'}};return {payload:{result:ts(args.symbol,args.interval,args.outputsize)}}}
  if(tool==='GOLD_SILVER_SPOT')return {payload:{nominal:'XAGUSD',timestamp:'2026-12-20',price:'42.73'}};
  if(tool==='GOLD_SILVER_HISTORY'){const d=[];let p=43;for(let i=0;i<800;i++){const dt=new Date(Date.UTC(2026,11,19)-i*86400000).toISOString().slice(0,10);d.push({date:dt,price:String(p)});p*=1+(Math.random()-.5)*0.02}return {payload:{nominal:'XAGUSD',data:d}}}
  if(tool==='GLOBAL_QUOTE')return {payload:{'Global Quote':{'05. price':'250.10','10. change percent':'-0.5%','08. previous close':'251.4'}}};
  if(tool==='TIME_SERIES_DAILY'){const ts={};let p=250;for(let i=0;i<100;i++){const dt=new Date(Date.UTC(2026,11,18)-i*86400000).toISOString().slice(0,10);ts[dt]={'1. open':p,'2. high':p*1.01,'3. low':p*.99,'4. close':p,'5. volume':1000};p*=1+(Math.random()-.5)*.02}return {payload:{'Time Series (Daily)':ts}}}
  if(tool==='search_symbol')return {payload:{result:JSON.stringify([{symbol:'AAPL',instrument_name:'Apple Inc',exchange:'NASDAQ',mic_code:'XNGS',exchange_timezone:'America/New_York',instrument_type:'Common Stock',currency:'USD'}])}};
  throw {code:'x'}}};
 const store={};const db={doc:(p)=>({get:async()=>({exists:!!store[p],data:()=>store[p]}),set:async(v)=>{store[p]=v;window.__db=v}})};
 window.claude={use:async(n)=>n==='mcp'?mcp:n==='db'?db:n==='user'?{id:async()=>'u1'}:null};
})();`;
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 15 Pro'],timezoneId:'Europe/Paris'});
 // état v2 existant sans TTE, avec une ancienne config de graphique (courbe)
 await c.addInitScript(()=>{if(!localStorage.getItem('am4x')){localStorage.setItem('am4x','1');localStorage.setItem('am4',JSON.stringify({v:2,savedAt:1,list:[{id:'XAG',n:'Argent',d:'x',seg:'m',cur:'$',unit:'onces',av:'spot'},{id:'SLV',n:'Argent en séance',d:'SLV',seg:'m',cur:'$',td:'SLV',tz:'America/New_York'},{id:'SU',n:'Schneider Electric',d:'SU',seg:'a',cur:'€',av:'SU.PAR',tz:'Europe/Paris'},{id:'NVDA',n:'Nvidia',d:'NVDA',seg:'a',cur:'$',td:'NVDA',tz:'America/New_York'}],q:{},hist:{},positions:[],closed:[],alerts:[],notes:{},draw:{},plans:[],cfg:{freq:5,maxTd:780,g:{type:'ligne',echelle:'auto',theme:'classique',grille:true,aimant:false,vol:true,mm:[{on:false,k:'sma',n:20,col:'#f5b942'},{on:true,k:'sma',n:50,col:'#b38cff'},{on:false,k:'sma',n:200,col:'#ff8f5c'},{on:false,k:'ema',n:21,col:'#4fd1e8'}],ov:{},osc:'aucun'}},ui:{view:'graphique',sym:'XAG',iv:'1day',pan:'apercu'}}))}});
 await c.addInitScript(mock);
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console:'+m.text())});
 await p.clock.install({time:new Date('2026-12-21T15:40:00+01:00')});
 await p.route('**/lightweight-charts*',r=>r.fulfill({body:LWC,contentType:'application/javascript'}));
 await p.route('https://fonts.googleapis.com/**',r=>r.abort());
 await p.route('https://claude.test/',r=>r.fulfill({body:html,contentType:'text/html'}));
 await p.goto('https://claude.test/#graphique');await p.clock.runFor(3000);await p.waitForTimeout(1500);
 const w=async(ms=900)=>{await p.clock.runFor(2000);await p.waitForTimeout(ms)};
 console.log('ERR0',errs);console.log('A src',await p.locator('#g-src').innerText());await p.screenshot({path:'t4_ligne.png'});
 await p.locator('[data-act=style]').click();await p.waitForTimeout(200);console.log('info',await p.locator('#gs-info').innerText());
 await p.locator('[data-gtype=bougies]').click();await w(1500);console.log('B src',await p.locator('#g-src').innerText());await p.locator('[data-act=style]').click();console.log('info2',await p.locator('#gs-info').innerText());
 await p.locator('[data-gth=tv]').click();await p.waitForTimeout(300);await p.screenshot({path:'t4_style.png'});
 await p.locator('#sheet .sh [data-act=fermer]').click();await p.waitForTimeout(300);await p.screenshot({path:'t4_bougies.png'});
 console.log('leg',await p.locator('#g-leg').innerText());
 await p.locator('[data-iv="1h"]').click();await w(1500);console.log('C 1h src',(await p.locator('#g-src').innerText()).slice(0,60),await p.locator('#g-empty').innerText());
 // couleur de courbe selon le thème
 await p.locator('[data-iv="1day"]').click();await w();await p.locator('[data-act=style]').click();await p.locator('[data-gtype=ligne]').click();await w(1200);await p.locator('[data-act=style]').click();await p.locator('[data-gth=mono]').click();await p.waitForTimeout(200);await p.locator('#sheet .sh [data-act=fermer]').click();await p.waitForTimeout(300);await p.screenshot({path:'t4_ligne_mono.png'});
 console.log('D src',(await p.locator('#g-src').innerText()).slice(0,60));
 // SU en 1h -> bascule 1 J, puces
 await p.locator('[data-iv="1h"]').click();await w();await p.locator('[data-act=choisir]').click();await p.locator('#sh-b [data-sym=SU]').click();await w(1500);console.log('SU iv',await p.evaluate(()=>JSON.parse(localStorage.getItem('am4')).ui.iv),await p.locator('#g-iv').innerText());
 // TTE dans la liste + tri
 await p.locator('nav.tabs button[data-v=marches]').click();await w();console.log('liste',(await p.locator('#m-list').innerText()).replace(/\n/g,' | ').slice(0,300));
 await p.locator('[data-tri=hausse]').click();console.log('tri',(await p.locator('#m-list .n').allInnerTexts()).join(','));
 // agenda : résultats
 await p.locator('nav.tabs button[data-v=agenda]').click();await p.locator('[data-agf=res]').click();console.log('agenda',(await p.locator('#ag-list').innerText()).slice(0,200));
 console.log('ERR',errs);await b.close()})();