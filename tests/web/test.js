const {chromium}=require('playwright');
const URL=process.env.URL||'http://localhost:8766/index.html';
let pass=0,fail=0;const errs=[];
function ok(c,m){if(c){pass++;console.log('  ✔',m)}else{fail++;console.log('  ✘',m)}}
const T=s=>s.trim();
(async()=>{
const b=await chromium.launch();
async function newPage(date,opts={}){
  const ctx=await b.newContext({viewport:{width:opts.w||1200,height:900},colorScheme:opts.cs||'light'});
  const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.clock.setFixedTime(new Date(date+'T10:00:00'));
  if(opts.init)await p.addInitScript(opts.init);
  await p.addInitScript(()=>{try{localStorage.setItem('ascension-onboarded','1');const d=new Date();localStorage.setItem('ascension-dq-shown',d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))}catch(e){}});await p.goto(URL);await p.waitForTimeout(300);const oc=p.click.bind(p);p.click=async(sel,o)=>{if(sel!=='#sysOk')await closeSys(p);return oc(sel,o)};return p;
}
const closeSys=async p=>{for(let i=0;i<10;i++){const open=await p.$eval('#sysModal',e=>!e.hidden).catch(()=>false);if(!open)break;await p.click('#sysOk')}};
const drainSys=async p=>{const out=[];for(let i=0;i<10;i++){const open=await p.$eval('#sysModal',e=>!e.hidden).catch(()=>false);if(!open)break;out.push(await p.$eval('.syswin',e=>e.innerText.replace(/\n+/g,' | ')));await p.click('#sysOk')}return out};
const txt=(p,id)=>p.$eval('#'+id,e=>e.textContent);
const num=async(p,id)=>Number((await txt(p,id)).replace(/\s| /g,''));

console.log('1. Démarrage à vide');
let p=await newPage('2026-12-01');
ok(await p.$$eval('.q',e=>e.length)===6,'6 quêtes affichées');
ok((await p.$$eval('.q .chip',e=>e.map(x=>x.textContent))).join()==='Sport,Concentration,Journal,Nutrition,Mindset,Social','une quête par domaine, dans l\'ordre');
ok(await num(p,'lvl')===1&&await txt(p,'rankLetter')==='E','niveau 1, rang E');
ok(await num(p,'xpTotal')===0&&await num(p,'streak')===0,'0 XP, série 0');
ok(/Jour 1 \/ 60/.test(await txt(p,'dayline')),'Jour 1 / 60');
ok(/Encore 3/.test(await txt(p,'perfectMsg')),'message "Encore 3"');
ok((await p.$$eval('#stats .stat b',e=>e.map(x=>x.textContent))).every(v=>v==='10'),'attributs à 10');
const names1=await p.$$eval('.qname',e=>e.map(x=>x.textContent));

console.log('2. Valider / annuler une quête');
const xp0=Number((await p.$eval('.q .xp',e=>e.textContent)).replace(/\D/g,''));
await p.click('.q:nth-child(1) .check');
ok(await num(p,'xpTotal')===xp0,'XP total = XP de la quête ('+xp0+')');
ok(await p.$eval('.q:nth-child(1)',e=>e.classList.contains('done')),'quête marquée faite');
ok(await p.$eval('.q:nth-child(1) .check',e=>e.getAttribute('aria-pressed'))==='true','aria-pressed=true');
ok(/\+\d+ XP/.test(await txt(p,'toast')),'toast +XP');
await p.click('.q:nth-child(1) .check');
ok(await num(p,'xpTotal')===0,'annulation : retour à 0 XP');

console.log('3. Série et journée parfaite');
const xps=await p.$$eval('.q .xp',e=>e.map(x=>Number(x.textContent.replace(/\D/g,''))));
for(let i=1;i<=3;i++)await p.click(`.q:nth-child(${i}) .check`);
ok(await num(p,'streak')===1,'3 quêtes → série 1');
ok(/série validée/i.test(await txt(p,'perfectMsg')),'message série validée');
for(let i=4;i<=6;i++)await p.click(`.q:nth-child(${i}) .check`);
const sum=xps.reduce((a,b)=>a+b,0);
ok(await num(p,'xpTotal')===sum+50,'6 quêtes → somme ('+sum+') + 50 bonus = '+(sum+50));
ok(/Journée parfaite/.test(await txt(p,'perfectMsg')),'Journée parfaite affichée');
ok(await num(p,'dayXp')===sum+50,'XP du jour cohérent');
ok(await p.$$eval('.badge.on',e=>e.length)===2,'hauts faits Premier pas + Journée parfaite');
ok(await p.$$eval('#stats .stat b',e=>e.some(x=>Number(x.textContent)>10)),'attributs en hausse');
ok(await p.$eval('#xpbar',e=>parseFloat(e.style.width))>=0,'barre XP mise à jour');

console.log('4. Relance');
await p.click('.q:nth-child(3) .check'); // annule journal
const before=await p.$eval('.q:nth-child(3) .qname',e=>e.textContent);
await p.click('.q:nth-child(3) .reroll');
const after=await p.$eval('.q:nth-child(3) .qname',e=>e.textContent);
ok(before!==after,'relance : "'+before+'" → "'+after+'"');
ok(await p.$$eval('.reroll',e=>e.every(x=>x.disabled)),'toutes les relances désactivées ensuite');
ok(!(await p.$eval('.q:nth-child(3)',e=>e.classList.contains('done'))),'nouvelle quête non cochée');
await p.click('.q:nth-child(3) .check');

console.log('5. Quête personnelle');
await p.fill('#cName','<b>Test</b> mémoire');await p.selectOption('#cDom','focus');await p.selectOption('#cTier','3');
await p.click('#customForm button');
ok(await p.$$eval('.q',e=>e.length)===7,'7e quête ajoutée');
ok(await p.$eval('.q:nth-child(7) .qname',e=>e.innerHTML)==='&lt;b&gt;Test&lt;/b&gt; mémoire','nom affiché comme texte (pas de HTML injecté)');
ok(/50/.test(await p.$eval('.q:nth-child(7) .xp',e=>e.textContent)),'difficulté Dur = 50 XP de base');
const x1=await num(p,'xpTotal');await p.click('.q:nth-child(7) .check');
ok(await num(p,'xpTotal')>x1,'valider la quête perso ajoute de l\'XP');
await p.click('.q:nth-child(7) .del');
ok(await p.$$eval('.q',e=>e.length)===6&&await num(p,'xpTotal')===x1,'retirer la quête perso retire aussi son XP');
await p.click('#customForm button');
ok(await p.$$eval('.q',e=>e.length)===6,'nom vide refusé');
for(let i=0;i<7;i++){await p.fill('#cName','q'+i);await p.click('#customForm button')}
ok(await p.$$eval('.q',e=>e.length)===12,'limite de 6 quêtes perso');
for(let i=0;i<6;i++)await p.click('.q:nth-child(7) .del');

console.log('6. Carnet + sauvegarde après rechargement');
await p.fill('#note','Bonne journée');await p.waitForTimeout(900);
const xpSaved=await num(p,'xpTotal');
await p.reload();await p.waitForTimeout(300);
ok(await p.$eval('#note',e=>e.value)==='Bonne journée','note conservée');
ok(await num(p,'xpTotal')===xpSaved,'XP conservé ('+xpSaved+')');
ok(await p.$$eval('.q.done',e=>e.length)===6,'quêtes cochées conservées');
ok(await p.$eval('.q:nth-child(3) .qname',e=>e.textContent)===after,'quête relancée conservée');
ok(/navigateur/.test(await txt(p,'saveState')),'statut : enregistré dans le navigateur');
const saved=await p.evaluate(()=>localStorage.getItem('ascension-v1'));
await p.context().close();

console.log('7. Changement de jour, série sur 7 jours, bonus');
const days=[];for(let i=0;i<10;i++){const d=new Date(2026,11,1+i);days.push(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))}
let st=saved;let prevNames=names1;let lastLvl=0,sawRankToast=false,sawLevel=false;
for(let i=1;i<7;i++){
  p=await newPage(days[i],{init:`localStorage.setItem('ascension-v1',${JSON.stringify(st)})`});
  if(i===1){ok(await p.$$eval('.q.done',e=>e.length)===0,'nouveau jour : quêtes décochées');
    ok(await p.$eval('#note',e=>e.value)==='','nouveau jour : carnet vide');
    ok(/Jour 2 \/ 60/.test(await txt(p,'dayline')),'Jour 2 / 60');
    ok(await num(p,'streak')===1,'série conservée (1) tant que le jour est en cours');
    ok(/\+5 %/.test(await txt(p,'bonus')),'bonus +5 %');
    const n=await p.$$eval('.qname',e=>e.map(x=>x.textContent));
    ok(n.every((x,j)=>x!==prevNames[j]||/^Séance|^Plan Cut/.test(x)),'aucune quête aléatoire identique à la veille');}
  for(let j=1;j<=6;j++){await p.click(`.q:nth-child(${j}) .check`);
    for(const t of await drainSys(p)){if(/Promotion/.test(t))sawRankToast=t;if(/Niveau supérieur/.test(t))sawLevel=t}}
  st=await p.evaluate(()=>localStorage.getItem('ascension-v1'));
  if(i===6){ok(await num(p,'streak')===7,'série de 7 jours');
    ok(/\+30 %/.test(await txt(p,'bonus')),'bonus +30 % au 7e jour (6 jours de série avant)');
    ok(await p.$$eval('.badge.on b',e=>e.map(x=>x.textContent).includes('Semaine de feu')),'haut fait Semaine de feu');
    ok(await p.$$eval('.heat div',e=>e.filter(x=>!x.classList.contains('future')).length)===7,'calendrier : 7 jours remplis');
    ok(/7 jours actifs/.test(await txt(p,'heatSub')),'7 jours actifs');
    console.log('     niveau',await num(p,'lvl'),'rang',await txt(p,'rankLetter'),'XP',await num(p,'xpTotal'));
    ok(await txt(p,'rankLetter')==='D'&&await num(p,'lvl')>=5,'rang D atteint après 7 jours parfaits');
    ok(sawRankToast&&/Rang D/.test(sawRankToast),'fenêtre SYSTÈME de promotion visible : "'+sawRankToast+'"');
    ok(sawLevel,'fenêtre SYSTÈME de niveau visible : "'+sawLevel+'"');
    ok(await p.$eval('#ladder .cur',e=>e.textContent)==='D'&&await p.$$eval('#ladder .past',e=>e.length)===1,'échelle E→S : D actif, E passé');
    ok(/Rang C au niveau 10/.test(await txt(p,'nextRank')),'prochain rang indiqué');
  }
  await p.context().close();
}

console.log('8. Série cassée');
p=await newPage(days[8],{init:`localStorage.setItem('ascension-v1',${JSON.stringify(st)})`}); // saute le jour 8
ok(await num(p,'streak')===0,'jour sauté → série 0');
ok(await num(p,'best')===7,'record conservé (7)');
ok(/malus −50 %/.test(await txt(p,'bonus')),'jour sauté → malus de pénalité affiché');
ok(/Jour 9 \/ 60/.test(await txt(p,'dayline')),'Jour 9 / 60');
ok(await p.$$eval('#stats small',e=>e.length)>0,'progression sur 7 jours affichée');
await p.context().close();

console.log('9. Changement de jour sans recharger (minuit)');
p=await newPage(days[1]);
const ctx=p.context();await p.click('.q:nth-child(1) .check');
await p.clock.setFixedTime(new Date(days[2]+'T00:01:00'));await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
await p.waitForTimeout(200);
ok(await p.$$eval('.q.done',e=>e.length)===0,'après minuit : nouvelles quêtes');
ok(/Jour 2 \/ 60/.test(await txt(p,'dayline')),'compteur de jours avancé');
await ctx.close();

console.log('10. Montée jusqu\'au rang S (60 jours parfaits)');
p=await newPage(days[0]);
let c2=p.context();let s=null;
for(let i=0;i<60;i++){
  const d=new Date(2026,11,1+i);
  if(i){await c2.close();p=await newPage(d.toISOString().slice(0,10).replace(/.*/,x=>{const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),dd=String(d.getDate()).padStart(2,'0');return y+'-'+m+'-'+dd}),{init:`localStorage.setItem('ascension-v1',${JSON.stringify(s)})`});c2=p.context()}
  for(let j=1;j<=6;j++)await p.click(`.q:nth-child(${j}) .check`);
  s=await p.evaluate(()=>localStorage.getItem('ascension-v1'));
}
console.log('     niveau',await num(p,'lvl'),'rang',await txt(p,'rankLetter'),'XP',await num(p,'xpTotal'),'série',await num(p,'streak'));
ok(await txt(p,'rankLetter')==='S','rang S après 60 jours parfaits');
ok(/maximal/.test(await txt(p,'nextRank')),'"Rang maximal atteint"');
ok(await p.$$eval('.badge.on',e=>e.length)===9,'9 / 9 hauts faits');
ok(await num(p,'streak')===60,'série 60');
ok(/Jour 60 \/ 60/.test(await txt(p,'dayline')),'Jour 60 / 60');
ok(await p.$$eval('#stats .stat b',e=>e.every(x=>Number(x.textContent)<=100)),'attributs plafonnés à 100');
ok(await p.$$eval('.heat .future',e=>e.length)===0,'calendrier rempli');
console.log('     attributs',await p.$$eval('#stats .stat',e=>e.map(x=>x.querySelector('span').textContent+' '+x.querySelector('b').textContent).join(', ')));
console.log('     taille sauvegarde',s.length,'octets');
await p.screenshot({path:'rankS.png'});
await c2.close();

console.log('11. Réinitialisation');
p=await newPage(days[6],{init:`if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('ascension-v1',${JSON.stringify(st)})}`});
await p.click('#resetZone button');
ok(/Effacer/.test(await txt(p,'resetZone')),'demande de confirmation');
await p.click('#resetZone button:has-text("Annuler")');
ok(await num(p,'xpTotal')>0,'Annuler garde la progression');
await p.click('#resetZone button');await p.click('#resetZone button:has-text("Oui")');
ok(await num(p,'xpTotal')===0&&await num(p,'lvl')===1&&await num(p,'best')===0,'tout effacé');
await p.reload();ok(await num(p,'xpTotal')===0,'effacement persistant');
await p.context().close();

console.log('12. Sauvegarde compte (db simulée)');
const mock=`(()=>{const store={};window.__store=store;window.claude={use:async n=>{
 if(n==='user')return{id:async()=>'u1'};
 if(n==='db')return{doc:path=>({get:async()=>({exists:!!store[path],data:()=>store[path]}),set:async d=>{store[path]=JSON.parse(JSON.stringify(d))}})};return null}}})()`;
p=await newPage(days[0],{init:mock});await p.waitForTimeout(300);
await p.click('.q:nth-child(1) .check');await p.waitForTimeout(300);
ok(/compte/.test(await txt(p,'saveState')),'statut : enregistré sur ton compte');
const stored=await p.evaluate(()=>window.__store['data/users/u1/save']);
ok(stored&&JSON.parse(stored.json).days,'document écrit dans data/users/<id>/save');
// remote plus récent que le local
const remote=JSON.stringify({json:st,updatedAt:Date.now()+1e9});
const m2=mock.replace('const store={}','const store={"data/users/u1/save":'+remote+'}');
const p2=await newPage(days[6],{init:m2});await p2.waitForTimeout(500);
ok(await num(p2,'xpTotal')>0,'progression rechargée depuis le compte sur un autre navigateur');
await p.context().close();await p2.context().close();

console.log('13. Mobile, thèmes, débordement');
for(const [w,cs] of [[400,'dark'],[400,'light'],[1200,'dark']]){p=await newPage(days[6],{w,cs,init:`localStorage.setItem('ascension-v1',${JSON.stringify(st)})`});
 ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=w,`${w}px ${cs} : pas de défilement horizontal`);
 const bg=await p.evaluate(()=>getComputedStyle(document.body).backgroundColor);ok(cs==='dark'?bg==='rgb(14, 18, 34)':bg==='rgb(237, 240, 246)',`${cs} : fond correct`);
 await p.context().close()}
p=await newPage(days[0],{init:`localStorage.setItem('ascension-v1','{corrompu')`});
ok(await p.$$eval('.q',e=>e.length)===6,'sauvegarde corrompue : la page démarre quand même');
await p.context().close();

console.log('\nErreurs JS :',errs.length?errs:'aucune');
console.log(`Résultat : ${pass} réussis, ${fail} échoués`);
await b.close();})();
