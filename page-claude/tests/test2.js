const { chromium, devices } = require('playwright');
const fs=require('fs');
const LWC=fs.readFileSync(__dirname+'/lwc/package/dist/lightweight-charts.standalone.production.js','utf8');
const html=fs.readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
const old=JSON.stringify({pos:{qty:8,entry:43.538,stop:false,sens:'vente'},acc:{val:109.22,ref:43.304,mar:34.64,lev:10,free:74.16,aVerifier:true},alerts:{SOL:{h:60,l:null}},notes:{XAG:'idée test'},ladder:[1,0,0]});
const mock=`(()=>{
 function ts(sym,iv,n){let p=sym.includes('BTC')?46000:sym.includes('XAU')?3650:sym==='SLV'?38.5:140;const step=iv==='1day'?86400:iv==='1week'?604800:iv==='4h'?14400:iv==='1h'?3600:iv==='15min'?900:300;let t=Date.UTC(2026,11,18,15,30)/1000-n*step;const L=['datetime;open;high;low;close;volume'];const rows=[];for(let i=0;i<n;i++){const o=p;p=p*(1+(Math.sin(i/7)+Math.random()-0.5)*0.01);const h=Math.max(o,p)*1.004,l=Math.min(o,p)*0.996;const d=new Date((t+i*step)*1000);const f=iv==='1day'||iv==='1week'?d.toISOString().slice(0,10):d.toISOString().slice(0,19).replace('T',' ');rows.push(f+';'+o.toFixed(3)+';'+h.toFixed(3)+';'+l.toFixed(3)+';'+p.toFixed(3)+';'+Math.round(1e6*Math.random()))}return L.concat(rows.reverse()).join('\\n')}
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
 await c.addInitScript(o=>{localStorage.setItem('am3',o)},old);
 await c.addInitScript(mock);
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console:'+m.text())});
 await p.clock.install({time:new Date('2026-12-21T15:40:00+01:00')});
 await p.route('**/lightweight-charts*',r=>r.fulfill({body:LWC,contentType:'application/javascript'}));
 await p.route('https://fonts.googleapis.com/**',r=>r.abort());
 await p.route('https://claude.test/',r=>r.fulfill({body:html,contentType:'text/html'}));
 await p.goto('https://claude.test/');await p.clock.runFor(3000);await p.waitForTimeout(1500);await p.clock.runFor(2000);await p.waitForTimeout(800);
 const shot=async n=>{await p.screenshot({path:`s_${n}.png`,fullPage:false})};
 await shot('marches');console.log('M',(await p.locator('#v-marches').innerText()).slice(0,700));
 await p.locator('nav.tabs button[data-v=portefeuille]').click();await p.waitForTimeout(300);await shot('pf');console.log('P',(await p.locator('#v-portefeuille').innerText()).slice(0,1500));
 await p.locator('nav.tabs button[data-v=graphique]').click();await p.clock.runFor(2000);await p.waitForTimeout(1500);await shot('g_xag');console.log('G',(await p.locator('#v-graphique').innerText()).slice(0,500));
 await p.locator('[data-act=choisir]').click();await p.waitForTimeout(200);await p.locator('#sh-b [data-sym=NVDA]').click();await p.clock.runFor(2000);await p.waitForTimeout(1500);
 await p.locator('[data-act=indic]').click();await p.locator('label.mi',{hasText:'Bollinger'}).click();await p.locator('[data-osc=rsi]').click();await p.locator('#sheet .sh [data-act=fermer]').click();await p.waitForTimeout(500);
 await p.locator('#g-dessin').click();await p.locator('#sh-b [data-tool=t]').click();const bx=await p.locator('#cap').boundingBox();await p.mouse.click(bx.x+80,bx.y+200);await p.mouse.click(bx.x+250,bx.y+120);
 await p.locator('#g-dessin').click();await p.locator('#sh-b [data-tool=h]').click();await p.mouse.click(bx.x+150,bx.y+150);
 await p.locator('#g-dessin').click();await p.locator('#sh-b [data-tool=m]').click();await p.mouse.click(bx.x+100,bx.y+250);await p.mouse.click(bx.x+280,bx.y+100);await p.waitForTimeout(300);
 await shot('g_nvda');console.log('svg',(await p.locator('#draw').innerHTML()).length);
 await p.locator('[data-iv="1h"]').click();await p.clock.runFor(2000);await p.waitForTimeout(1000);await shot('g_1h');
 await p.locator('nav.tabs button[data-v=agenda]').click();await p.waitForTimeout(300);await shot('agenda');console.log('A',(await p.locator('#v-agenda').innerText()).slice(0,900));
 await p.locator('nav.tabs button[data-v=actus]').click();await p.waitForTimeout(300);await shot('actus');
 await p.locator('nav.tabs button[data-v=marches]').click();await p.locator('#v-marches [data-act=plus]').click();await p.locator('[data-xp=fiscal]').click();await p.waitForTimeout(200);await shot('fiscal');
 await p.locator('[data-xp=menu]').first().click();await p.locator('[data-xp=outils]').click();await shot('outils');console.log('O',(await p.locator('#o-res1').innerText()));
 console.log('calls',JSON.stringify(await p.evaluate(()=>window.__calls.map(x=>x.slice(0,80)))));
 console.log('db',!!(await p.evaluate(()=>window.__db)));
 console.log('ERR',errs);await b.close()})();
