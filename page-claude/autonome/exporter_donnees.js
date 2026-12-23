#!/usr/bin/env node
// Extrait les blocs NEWS, FICHES et PROJ d'une page Atelier marchés (index.html) et écrit donnees/*.json.
// Usage : node page-claude/autonome/exporter_donnees.js <page.html> [taux.json] [dossier=donnees]
// taux.json : le document « taux » de la base (objet avec items) ou rien.
const fs=require('fs'),path=require('path'),vm=require('vm');
const [page,tauxF,dossier='donnees']=process.argv.slice(2);
if(!page){console.error('page manquante');process.exit(1)}
const html=fs.readFileSync(page,'utf8');
function bloc(debut,fin,nom){const i=html.indexOf(debut),j=html.indexOf(fin);if(i<0||j<0)return null;
 const code=html.slice(i+debut.length,j);const ctx={};vm.createContext(ctx);vm.runInContext(code.replace(new RegExp('^\\s*const\\s+'+nom+'\\s*='),'this.'+nom+'='),ctx,{timeout:2000});return ctx[nom]}
fs.mkdirSync(dossier,{recursive:true});
const ecr=(f,o)=>{fs.writeFileSync(path.join(dossier,f),JSON.stringify(o,null,1)+'\n');console.log('écrit',f)};
const N=bloc('/*GROS-TITRES-DEBUT*/','/*GROS-TITRES-FIN*/','NEWS');if(N&&Array.isArray(N.items))ecr('actus.json',N);
const F=bloc('/*FICHES-DEBUT*/','/*FICHES-FIN*/','FICHES');if(F&&F.items)ecr('fiches.json',F);
const P=bloc('/*PROJECTIONS-DEBUT*/','/*PROJECTIONS-FIN*/','PROJ');if(P&&P.lignes)ecr('projections.json',P);
if(tauxF){const brut=fs.readFileSync(tauxF,'utf8');let t;try{t=JSON.parse(brut)}catch(e){const l=brut.split('\n').find(x=>x.trim().startsWith('{'));t=l?JSON.parse(l):null}if(t&&t.data)t=t.data;if(t&&t.items){ecr('taux.json',{maj:t.maj||null,items:Object.fromEntries(Object.entries(t.items).map(([k,v])=>[k,{p:v.p,pr:v.pr,date:v.date,src:v.src,serie:v.serie}]))})}}
