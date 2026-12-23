const { chromium, devices } = require('playwright');
const fs=require('fs');
const T=__dirname;
const LWC=fs.readFileSync(T+'/lwc/package/dist/lightweight-charts.standalone.production.js','utf8');
const html=fs.readFileSync(T+'/../index.html','utf8');
const mock=(cfg)=>`(()=>{const CFG=${JSON.stringify(cfg)};
 function ts(sym,iv,n){let p=140;const step=86400;let t=Date.UTC(2026,11,18)/1000-n*step;const rows=[];for(let i=0;i<n;i++){const o=p;p=p*(1+(Math.random()-0.5)*0.01);const d=new Date((t+i*step)*1000);rows.push(d.toISOString().slice(0,10)+';'+o.toFixed(3)+';'+(p*1.01).toFixed(3)+';'+(p*.99).toFixed(3)+';'+p.toFixed(3)+';1000')}return ['datetime;open;high;low;close;volume'].concat(rows.reverse()).join('\\n')}
 const mcp={callTool:async(server,tool,args)=>{window.__calls=(window.__calls||0)+1;await new Promise(r=>setTimeout(r,50));
  if(tool==='get_quote'){const o={};for(const s of args.symbol.split(','))o[s]={symbol:s,close:'141.22',percent_change:'-2.3',previous_close:'144.5',is_market_open:false,last_quote_at:1797627540};return {payload:o}}
  if(tool==='get_time_series'){if(CFG.slowTs)await new Promise(r=>setTimeout(r,CFG.slowTs));return {payload:{result:ts(args.symbol,args.interval,args.outputsize)}}}
  if(tool==='GOLD_SILVER_SPOT')return {payload:{price:'42.73'}};
  if(tool==='GOLD_SILVER_HISTORY')throw {code:'quota_jour'};
  if(tool==='GLOBAL_QUOTE')return {payload:{'Global Quote':{'05. price':'250.10','10. change percent':'-0.5%','08. previous close':'251.4'}}};
  throw {code:'x'}}};
 const store=JSON.parse(sessionStorage.getItem('st')||'null')||CFG.store||{};
 const db={doc:(p)=>({get:async()=>({exists:!!store[p],data:()=>store[p]}),set:async(v)=>{store[p]=v;sessionStorage.setItem('st',JSON.stringify(store))}})};
 window.claude={use:async(n)=>n==='mcp'?mcp:n==='db'&&CFG.db?db:n==='user'&&CFG.db?{id:async()=>'u1'}:null};
 if(CFG.countTo){window.__to0=0;const st=window.setTimeout;window.setTimeout=function(f,d,...a){if(!d||d<5)window.__to0++;return st.call(this,f,d,...a)}}
})();`;
async function page(b,cfg,am4,opts={}){const c=await b.newContext({...devices['iPhone 15 Pro'],timezoneId:'Europe/Paris'});
 if(am4)await c.addInitScript(s=>{if(!sessionStorage.getItem('init')){sessionStorage.setItem('init','1');localStorage.setItem('am4',s)}},JSON.stringify(am4));
 await c.addInitScript(mock(cfg));const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
 if(opts.time)await p.clock.install({time:new Date(opts.time)});
 await p.route('**/lightweight-charts*',r=>r.fulfill({body:LWC,contentType:'application/javascript'}));
 await p.route('https://fonts.googleapis.com/**',r=>r.abort());
 await p.route('https://claude.test/',r=>r.fulfill({body:html,contentType:'text/html'}));
 return p}
const which=process.argv[2];
(async()=>{const b=await chromium.launch();
 if(which==='sync'){const now=Date.now();
  const remote={v:2,savedAt:now-3600e3,listeV:5,positions:[{id:'pREMOTE',a:'NVDA',sens:'achat',qty:3,entry:100,lev:1,type:'Action',stop:null,obj:[],le:now-3600e3,courtier:null}],alerts:[],closed:[],notes:{},draw:{},plans:[],q:{},hist:{}};
  const p=await page(b,{db:true,store:{'data/users/u1/etat':{json:JSON.stringify(remote),t:now-3600e3}}},{v:2,savedAt:now-7200e3,listeV:5,positions:[],ui:{view:'portefeuille'}});
  await p.goto('https://claude.test/#portefeuille');await p.waitForTimeout(5000);
  const o=await p.evaluate(()=>JSON.parse(localStorage.getItem('am4')));console.log('local positions',o.positions.map(x=>x.id));
  const st=await p.evaluate(()=>JSON.parse(sessionStorage.getItem('st')||'{}'));const r=st['data/users/u1/etat'];console.log('remote positions after',r?JSON.parse(r.json).positions.map(x=>x.id):'unchanged');console.log('ERR',p.errs)}
 if(which==='loop'){const p=await page(b,{countTo:true},{v:2,savedAt:1,listeV:5,cpt:{jour:new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris'}).format(new Date()),td:790,av:0},cfg:{freq:5,maxTd:800}});
  await p.goto('https://claude.test/#marches');await p.waitForTimeout(1500);const a=await p.evaluate(()=>window.__to0);await p.waitForTimeout(2000);const z=await p.evaluate(()=>window.__to0);console.log('setTimeout(0) calls in 2s:',z-a,'status:',await p.locator('#m-status').innerText());console.log('ERR',p.errs)}
 if(which==='retire'){const p=await page(b,{},{v:2,savedAt:1,listeV:5,list:[{id:'NVDA',n:'Nvidia',d:'NVDA',seg:'a',cur:'$',td:'NVDA',tz:'America/New_York'}],positions:[{id:'p1',a:'SOL',sens:'achat',qty:2,entry:50,lev:1,type:'Crypto',stop:null,obj:[],le:1,courtier:null}],q:{SOL:{p:55,t:1}},ui:{view:'portefeuille'}});
  await p.goto('https://claude.test/#portefeuille');await p.waitForTimeout(1500);console.log('p-pos len',(await p.locator('#p-pos').innerHTML()).length);console.log('ERR',p.errs)}
 if(which==='race'){const p=await page(b,{slowTs:3000},{v:2,savedAt:1,listeV:5,ui:{view:'graphique',sym:'NVDA',iv:'1day'}});
  await p.goto('https://claude.test/#graphique');await p.waitForTimeout(800);
  await p.evaluate(()=>{const x=document.createElement('button');x.dataset.sym='OAT10';document.body.appendChild(x);x.click()});
  await p.waitForTimeout(500);console.log('avant:',await p.locator('#g-nom').innerText(),'|',await p.locator('#g-src').innerText());
  await p.waitForTimeout(6000);console.log('apres:',await p.locator('#g-nom').innerText(),'|',await p.locator('#g-src').innerText(),'| leg',await p.locator('#g-leg').innerText());console.log('ERR',p.errs)}
 if(which==='taux'){const store={'data/users/u1/taux':{items:{OAT10:{p:3.45,pr:3.40,date:'2026-12-01',src:'BCE'}}}};
  const p=await page(b,{db:true,store},{v:2,savedAt:1,listeV:5,ui:{view:'marches'}},{time:'2026-12-22T10:00:00+01:00'});
  await p.goto('https://claude.test/#marches');await p.clock.runFor(4000);await p.waitForTimeout(800);console.log('jour1',JSON.stringify(await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('am4'));return {NVDA:s.alBj.NVDA,OAT10:s.alBj.OAT10}})));
  await p.clock.setSystemTime(new Date('2026-12-23T10:00:00+01:00'));await p.reload();await p.clock.runFor(4000);await p.waitForTimeout(800);console.log('jour2',JSON.stringify(await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('am4'));return {NVDA:s.alBj.NVDA,OAT10:s.alBj.OAT10}})));
  await p.clock.setSystemTime(new Date('2026-12-26T10:00:00+01:00'));await p.reload();await p.clock.runFor(4000);await p.waitForTimeout(800);console.log('samedi',JSON.stringify(await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('am4'));return {NVDA:s.alBj.NVDA,OAT10:s.alBj.OAT10}})));console.log('ERR',p.errs)}
 await b.close()})();
