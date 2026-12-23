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
 await c.addInitScript(()=>{if(!localStorage.getItem('am6x')){localStorage.setItem('am6x','1');localStorage.setItem('am4',JSON.stringify({v:2,savedAt:1,listeV:2,list:[{id:'NVDA',n:'Nvidia',d:'NVDA',seg:'a',cur:'$',td:'NVDA',tz:'America/New_York'}],ui:{view:'graphique',sym:'NVDA',iv:'1day',pan:'traces'},cfg:{g:{type:'bougies',echelle:'auto',theme:'classique',grille:true,aimant:false,vol:true,mm:[{on:false,k:'sma',n:20,col:'#f5b942'},{on:false,k:'sma',n:50,col:'#b38cff'},{on:false,k:'sma',n:200,col:'#ff8f5c'},{on:false,k:'ema',n:21,col:'#4fd1e8'}],ov:{boll:false},osc:'aucun'}},draw:{NVDA:[{k:'t',t1:1795000000,p1:120,t2:1796000000,p2:150}]},positions:[],alerts:[],notes:{},plans:[],closed:[],q:{}}))}});
 await c.addInitScript(mock);
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console:'+m.text())});
 await p.clock.install({time:new Date('2026-12-21T15:40:00+01:00')});
 await p.route('**/lightweight-charts*',r=>r.fulfill({body:LWC,contentType:'application/javascript'}));
 await p.route('https://fonts.googleapis.com/**',r=>r.abort());
 await p.route('https://claude.test/',r=>r.fulfill({body:html,contentType:'text/html'}));
 await p.goto('https://claude.test/#graphique');await p.clock.runFor(3000);await p.waitForTimeout(1500);
 const st=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('am4')));
 console.log('ERR0',errs);console.log('barre',(await p.locator('.tools').innerText()).replace(/\n/g,' | '));
 console.log('ancien tracé svg',(await p.locator('#draw').innerHTML()).length);
 await p.locator('#g-dessin').click();await p.waitForTimeout(300);await p.screenshot({path:'t6_feuille.png'});
 console.log('feuille h3',(await p.locator('#sh-b h3').allInnerTexts()).join(' / '),'outils',await p.locator('#sh-b [data-tool]').count());
 const bx0=async()=>p.locator('#cap').boundingBox();
 // choisir une couleur puis un outil depuis la feuille
 await p.locator('[data-dcol="#f5b942"]').click();
 const place=async(k,pts,viaFibo)=>{if(viaFibo){await p.locator('[data-act=fibo]').click()}else{if(!(await p.locator('#sheet.on').count()))await p.locator('#g-dessin').click()}await p.waitForTimeout(200);await p.locator(`#sh-b [data-tool=${k}]`).click();await p.waitForTimeout(150);
  const bx=await bx0();const hints=[];for(const [x,y] of pts){hints.push(await p.locator('#g-hint').innerText());await p.mouse.click(bx.x+x,bx.y+y);await p.waitForTimeout(80)}return hints};
 const T=[['t',[[40,250],[200,120]]],['ray',[[40,200],[120,150]]],['ext',[[60,260],[150,230]]],['fl',[[50,100],[150,60]]],['cp',[[30,260],[200,160],[100,280]]],['pf',[[30,200],[120,100],[200,260]]],
  ['f',[[50,300],[220,80]],1],['fe',[[40,300],[140,100],[200,220]],1],['fz',[[40,150],[60,150]],1],['vp',[[30,100],[230,100]],1],['r',[[60,60],[140,120]]],['el',[[80,200],[180,260]]],['m',[[100,250],[200,150]]],['pos',[[150,180],[230,230],[230,90]]],['ma',[[120,250]]],['mb',[[160,80]]],['y',[[120,170]]],['v',[[210,170]]],['h',[[100,140]]]];
 for(const [k,pts,fib] of T){const h=await place(k,pts,fib);const L=(await st()).draw.NVDA;const d=L[L.length-1];console.log(k,'->',d.k,d.pts?d.pts.length:'p1',d.col,'|',h.join(' > '))}
 // pinceau (glisser)
 await place('pin',[]);let bx=await bx0();await p.mouse.move(bx.x+40,bx.y+60);await p.mouse.down();for(let i=0;i<15;i++){await p.mouse.move(bx.x+40+i*10,bx.y+60+Math.sin(i)*20)}await p.mouse.up();await p.waitForTimeout(150);
 let L=(await st()).draw.NVDA;console.log('pin',L[L.length-1].k,L[L.length-1].pts.length);
 // texte
 await place('x',[[60,320]]);await p.locator('#ft-t').fill('Zone <b>x</b>');await p.locator('#ftxt button').click();await p.waitForTimeout(200);
 // glisser pour une tendance (un seul geste)
 await p.locator('#g-dessin').click();await p.locator('#sh-b [data-tool=t]').click();bx=await bx0();await p.mouse.move(bx.x+70,bx.y+90);await p.mouse.down();await p.mouse.move(bx.x+130,bx.y+110,{steps:5});
 console.log('aperçu pendant le geste',(await p.locator('#draw line').count())>0);await p.mouse.move(bx.x+190,bx.y+130,{steps:5});await p.mouse.up();await p.waitForTimeout(100);
 L=(await st()).draw.NVDA;console.log('glisser ->',L[L.length-1].k,L[L.length-1].pts.length,'outil fini',await p.locator('#cap.on').count()===0);
 console.log('nb tracés',L.length,'svg',(await p.locator('#draw').innerHTML()).length,'PoC dans svg',(await p.locator('#draw').innerHTML()).includes('PoC'));
 await p.screenshot({path:'t6_tout.png'});
 // PoC zone visible
 await p.locator('[data-act=profil]').click();await p.waitForTimeout(300);console.log('profil pressed',await p.locator('#g-profil').getAttribute('aria-pressed'),'ov.vp',(await st()).cfg.g.ov.vp,'leg',await p.locator('#g-leg').innerText());
 // masquer les tracés
 await p.locator('#g-dessin').click();await p.locator('[data-gopt=masq]').check();await p.waitForTimeout(300);await p.locator('#sheet .sh [data-act=fermer]').click();await p.waitForTimeout(200);
 const svgM=await p.locator('#draw').innerHTML();console.log('masqué : seul le profil reste',svgM.includes('PoC'),(svgM.match(/<rect/g)||[]).length);await p.screenshot({path:'t6_poc_masque.png'});
 await p.locator('#g-dessin').click();await p.locator('[data-gopt=masq]').uncheck();await p.locator('#sheet .sh [data-act=fermer]').click();await p.locator('[data-act=profil]').click();await p.waitForTimeout(200);
 // gomme
 const n0=(await st()).draw.NVDA.length;await p.locator('#g-dessin').click();await p.locator('#sh-b [data-tool=gomme]').click();bx=await bx0();
 const pos=210;await p.mouse.click(bx.x+pos,bx.y+30);await p.waitForTimeout(100);
 console.log('gomme',n0,'->',(await st()).draw.NVDA.length,'v restant',(await st()).draw.NVDA.some(x=>x.k==='v'),'gomme encore active',await p.locator('#cap.on').count());
 await p.locator('#g-dessin').click();console.log('dessin arrêté',await p.locator('#cap.on').count(),await p.locator('#g-dessin').innerText());
 // panneau Tracés
 await p.locator('[data-pan=traces]').click();await p.waitForTimeout(200);console.log('panneau',(await p.locator('#g-detail').innerText()).replace(/\n/g,' | ').slice(0,500));
 console.log('xss',await p.locator('#draw b').count());
 // plein écran + 1h : les tracés suivent
 await p.locator('[data-iv="1h"]').click();await p.clock.runFor(2000);await p.waitForTimeout(1200);console.log('1h svg',(await p.locator('#draw').innerHTML()).length);
 console.log('ERR',errs);await b.close()})();
