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
  if(tool==='get_quote'){const o={};for(const s of args.symbol.split(',')){o[s]={symbol:s,close:String(s.includes('BTC')?46362.69:s.includes('XAU')?3653.9:s==='EUR/USD'?1.0512:141.22),percent_change:s==='NVDA'?'-2.3':'0.4',previous_close:'137.77',open:'137.69',high:'141.72',low:'134.57',volume:'377201600',fifty_two_week:{low:'118.25',high:'243.37'},is_market_open:false,last_quote_at:1797627540}}return {payload:{result:JSON.stringify(o)}}}
  if(tool==='get_time_series'){if(args.symbol==='XAG/USD')return {payload:{result:'This symbol is available starting with the Grow plan'}};return {payload:{result:ts(args.symbol,args.interval,args.outputsize)}}}
  if(tool==='GOLD_SILVER_SPOT')return {payload:{nominal:'XAGUSD',timestamp:'2026-12-20',price:'42.73'}};
  if(tool==='GOLD_SILVER_HISTORY'){const d=[];let p=43;for(let i=0;i<800;i++){const dt=new Date(Date.UTC(2026,11,19)-i*86400000).toISOString().slice(0,10);d.push({date:dt,price:String(p)});p*=1+(Math.random()-.5)*0.02}return {payload:{nominal:'XAGUSD',data:d}}}
  if(tool==='GLOBAL_QUOTE')return {payload:{'Global Quote':{'05. price':'250.10','10. change percent':'-0.5%','08. previous close':'251.4'}}};
  if(tool==='TIME_SERIES_DAILY'){const ts={};let p=250;for(let i=0;i<100;i++){const dt=new Date(Date.UTC(2026,11,18)-i*86400000).toISOString().slice(0,10);ts[dt]={'1. open':p,'2. high':p*1.01,'3. low':p*.99,'4. close':p,'5. volume':1000};p*=1+(Math.random()-.5)*.02}return {payload:{'Time Series (Daily)':ts}}}
  if(tool==='search_symbol')return {payload:{result:JSON.stringify([{symbol:'AAPL',instrument_name:'Apple Inc',exchange:'NASDAQ',mic_code:'XNGS',exchange_timezone:'America/New_York',instrument_type:'Common Stock',currency:'USD'}])}};
  throw {code:'x'}}};
 const store=JSON.parse(sessionStorage.getItem('st')||'null')||{'data/users/u1/taux':{"items": {"OAT10": {"p": 3.52, "pr": 3.49, "date": "2026-12-18", "src": "Banque de France", "serie": [["2026-12-01", 3.41], ["2026-12-02", 3.42], ["2026-12-03", 3.43], ["2026-12-04", 3.44], ["2026-12-05", 3.45], ["2026-12-06", 3.46], ["2026-12-07", 3.47], ["2026-12-08", 3.48], ["2026-12-09", 3.49], ["2026-12-10", 3.5], ["2026-12-11", 3.51], ["2026-12-12", 3.52], ["2026-12-13", 3.53], ["2026-12-14", 3.54], ["2026-12-15", 3.55], ["2026-12-16", 3.56], ["2026-12-17", 3.57], ["2026-12-18", 3.58]]}, "US10Y": {"p": 4.1, "pr": 4.11, "date": "2026-12-18", "src": "Alpha Vantage", "serie": [["2026-12-01", 3.41], ["2026-12-02", 3.42], ["2026-12-03", 3.43], ["2026-12-04", 3.44], ["2026-12-05", 3.45], ["2026-12-06", 3.46], ["2026-12-07", 3.47], ["2026-12-08", 3.48], ["2026-12-09", 3.49], ["2026-12-10", 3.5], ["2026-12-11", 3.51], ["2026-12-12", 3.52], ["2026-12-13", 3.53], ["2026-12-14", 3.54], ["2026-12-15", 3.55], ["2026-12-16", 3.56], ["2026-12-17", 3.57], ["2026-12-18", 3.58]]}}},'data/users/u1/ajouts':{positions:[{id:'p9',a:'NVDA',sens:'achat',qty:8,entry:140.5,lev:10,type:'CFD',stop:null,le:1797817200000},{id:'p10',a:'ZZZ',qty:1,entry:1}]}};const db={doc:(p)=>({get:async()=>({exists:!!store[p],data:()=>store[p]}),set:async(v)=>{store[p]=v;window.__db=v;sessionStorage.setItem('st',JSON.stringify(store))}})};
 window.claude={use:async(n)=>n==='mcp'?mcp:n==='db'?db:n==='user'?{id:async()=>'u1'}:null};
})();`;
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['iPhone 15 Pro'],timezoneId:'Europe/Paris'});
 await c.addInitScript(()=>{if(!localStorage.getItem('am7x')){localStorage.setItem('am7x','1');localStorage.setItem('am4',JSON.stringify({v:2,savedAt:1,listeV:3,list:[{id:'NVDA',n:'Nvidia',d:'NVDA',seg:'a',cur:'$',td:'NVDA',tz:'America/New_York'},{id:'TSLA',n:'Tesla',d:'TSLA',seg:'a',cur:'$',td:'TSLA',tz:'America/New_York'}],ui:{view:'graphique',sym:'NVDA',iv:'1day',pan:'alertes'},cfg:{},draw:{},positions:[],alerts:[],notes:{},plans:[],closed:[],q:{}}))}});
 await c.addInitScript(mock);
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.clock.install({time:new Date('2026-12-21T16:40:00+01:00')});
 await p.route('**/lightweight-charts*',r=>r.fulfill({body:LWC,contentType:'application/javascript'}));
 await p.route('https://fonts.googleapis.com/**',r=>r.abort());
 await p.route('https://claude.test/',r=>r.fulfill({body:html,contentType:'text/html'}));
 await p.goto('https://claude.test/#marches');await p.clock.runFor(3000);await p.waitForTimeout(1500);
 const st=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('am4')));
 const toasts=[];await p.exposeFunction('__t',x=>toasts.push(x));
 let o=await st();console.log('liste',o.list.map(x=>x.id).join(','),'listeV',o.listeV);
 console.log('q OAT10',JSON.stringify(o.q.OAT10),'US10Y pc',o.q.US10Y&&o.q.US10Y.pc);
 console.log('alBj',JSON.stringify(o.alBj),'cfg',JSON.stringify(o.cfg.alB));
 console.log('liste écran',(await p.locator('#m-list').innerText()).match(/OAT 10 ans[\s\S]{0,120}/)?.[0].replace(/\n/g,' | '));
 await p.locator('#m-list [data-sym=OAT10]').click();await p.waitForTimeout(1500);
 o=await st();console.log('iv',o.ui.iv,'vue',o.ui.view);console.log('src',await p.locator('#g-src').innerText().catch(()=>''),'vide',await p.locator('#g-vide,.vide').first().innerText().catch(()=>'-'));
 await p.screenshot({path:'t9_oat.png'});
 await p.locator('[data-pan=alertes]').click();await p.waitForTimeout(200);console.log('panneau',(await p.locator('#g-detail').innerText()).slice(0,420).replace(/\n/g,' | '));
 console.log('ERR',errs);await b.close()})();
