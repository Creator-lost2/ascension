const {chromium,devices}=require('playwright');
const URL=process.env.URL||'http://localhost:8766/index.html';
let pass=0,fail=0;const errs=[];const ok=(c,m)=>{c?pass++:fail++;console.log(c?'  ✔':'  ✘',m)};
(async()=>{const b=await chromium.launch();
async function page(date,init,opts={}){const ctx=await b.newContext(opts.dev?{...devices[opts.dev]}:{viewport:{width:1200,height:900}});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));await p.clock.setFixedTime(new Date(date+'T10:00:00'));if(init)await p.addInitScript(init);await p.addInitScript(()=>{try{localStorage.setItem('ascension-onboarded','1');const d=new Date();localStorage.setItem('ascension-dq-shown',d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))}catch(e){}});await p.goto(URL);await p.waitForTimeout(250);
 const oc=p.click.bind(p);p.click=async(sel,o)=>{if(sel!=='#sysOk'){for(let i=0;i<10;i++){if(!(await p.$eval('#sysModal',e=>!e.hidden)))break;await oc('#sysOk')}}return oc(await fixSel(p,sel),o)};const o1=p.$.bind(p),o2=p.$$eval.bind(p),o3=p.$eval.bind(p);p.$=async s=>o1(await fixSel(p,s));p.$$eval=async(s,f)=>o2(await fixSel(p,s),f);p.$eval=async(s,f)=>o3(await fixSel(p,s),f);return p}
const fixSel=async(p,s)=>{if(!/\.q:nth-child\(\d+\)/.test(s))return s;const pen=await p.$('#quests > li.pen');return pen?s.replace(/\.q:nth-child\((\d+)\)/g,(m,n)=>'.q:nth-child('+(Number(n)+1)+')'):s};
const T=async(p,s)=>(await p.textContent(await fixSel(p,s))).trim();
const XP=async p=>Number((await T(p,'#xpTotal')).replace(/\D/g,''));
const seed=st=>`localStorage.setItem('ascension-v1',${JSON.stringify(st)})`;
const save=p=>p.evaluate(()=>localStorage.getItem('ascension-v1'));

console.log('1. Jour d\'entraînement (mardi 1er déc.)');
let p=await page('2026-12-01');
ok(await T(p,'.q:nth-child(1) .qname')==='Séance : Back / biceps','quête Sport = Séance : Back / biceps');
ok(await p.$$eval('.q:nth-child(1) .sub li',e=>e.length)===6,'6 exercices listés');
ok((await p.$$eval('.q:nth-child(1) .sub li',e=>e.map(x=>x.innerText))).join('|').includes('Tirage latéral prise inversée')&&(await T(p,'.q:nth-child(1) .sub li:first-child small'))==='3×8','exercice + séries : Tirage latéral prise inversée 3×8');
ok(!(await p.$('.q:nth-child(1) .reroll')),'pas de relance sur ta séance');
ok(await T(p,'.q:nth-child(4) .qname')==='Plan Cut modérée','quête Nutrition = Plan Cut modérée');
ok(await p.$$eval('.q:nth-child(4) .sub li',e=>e.length)===5,'3 repas + shake + eau');
ok(/4 œufs/.test(await T(p,'.q:nth-child(4) .sub li:first-child')),'Repas 1 : 4 œufs…');
ok(await T(p,'#progSub')==="jour d'entraînement",'panneau : jour d\'entraînement');
ok(await p.$$eval('#progList details',e=>e.length)===5,'5 séances dans le programme');
ok(/Back \/ biceps/.test(await T(p,'#progList details.next summary'))&&/Aujourd'hui/.test(await T(p,'#progList details.next summary')),'séance du jour surlignée');
ok(await p.$$eval('#dietList dt',e=>e.length)===5,'plan alimentaire affiché');

console.log('2. Cocher les exercices un par un');
const x0=await XP(p);
for(let i=1;i<=5;i++)await p.click(`.q:nth-child(1) .sub li:nth-child(${i}) button`);
ok(await T(p,'.q:nth-child(1) .subcount')==='5 / 6','compteur 5 / 6');
ok(!(await p.$eval('.q:nth-child(1)',e=>e.classList.contains('done')))&&await XP(p)===x0,'séance pas encore validée, pas d\'XP');
await p.click('.q:nth-child(1) .sub li:nth-child(6) button');
ok(await p.$eval('.q:nth-child(1)',e=>e.classList.contains('done')),'dernier exercice → séance validée');
ok(await XP(p)-x0===50,'+50 XP');
ok(/Quête accomplie/.test(await T(p,'#toast')),'message « Quête accomplie »');
await p.click('.q:nth-child(1) .sub li:nth-child(3) button');
ok(!(await p.$eval('.q:nth-child(1)',e=>e.classList.contains('done')))&&await XP(p)===x0,'décocher un exercice → séance annulée, XP retiré');
await p.click('.q:nth-child(1) .sub li:nth-child(3) button');
ok(await p.$eval('.q:nth-child(1)',e=>e.classList.contains('done')),'recocher → validée à nouveau');
await p.click('.q:nth-child(4) .check');
ok(await p.$$eval('.q:nth-child(4) .sub li.on',e=>e.length)===5,'case principale du plan → tous les repas cochés');
await p.reload();await p.waitForTimeout(250);
ok(await p.$$eval('.q:nth-child(1) .sub li.on',e=>e.length)===6&&await p.$$eval('.q:nth-child(4) .sub li.on',e=>e.length)===5,'cases conservées après rechargement');
ok(/Chest \/ shoulder/.test(await T(p,'#progList details.next summary'))&&/Prochaine/.test(await T(p,'#progList details.next summary')),'programme : prochaine séance = Chest / shoulder');
let st=await save(p);await p.context().close();

console.log('3. Rotation et report');
p=await page('2026-12-02',seed(st));
ok(await T(p,'.q:nth-child(1) .qname')==='Séance : Chest / shoulder','mercredi → Chest / shoulder');
ok(await p.$$eval('.q:nth-child(1) .sub li',e=>e.length)===8,'8 exercices');
st=await save(p);await p.context().close();
p=await page('2026-12-03',seed(st));// mercredi non fait
ok(await T(p,'.q:nth-child(1) .qname')==='Séance : Chest / shoulder','séance manquée mercredi → reportée jeudi');
await p.click('.q:nth-child(1) .check');st=await save(p);await p.context().close();
p=await page('2026-12-04',seed(st));
ok(await T(p,'.q:nth-child(1) .qname')==='Séance : Legs','vendredi → Legs');
await p.click('.q:nth-child(1) .check');st=await save(p);await p.context().close();

console.log('4. Jour de repos');
p=await page('2026-12-05',seed(st));// samedi
ok(!/^Séance/.test(await T(p,'.q:nth-child(1) .qname'))&&!!(await p.$('.q:nth-child(1) .reroll')),'samedi : quête légère (relançable) : '+await T(p,'.q:nth-child(1) .qname'));
ok(await T(p,'#progSub')==='jour de repos','panneau : jour de repos');
ok(await T(p,'.q:nth-child(4) .qname')==='Plan Cut modérée','le plan alimentaire reste chaque jour');
await p.click('#trainDays button[aria-label="samedi"]');
ok(await T(p,'.q:nth-child(1) .qname')==='Séance : Back / triceps','samedi ajouté aux jours d\'entraînement → séance Back / triceps');
await p.click('#trainDays button[aria-label="samedi"]');
ok(!/^Séance/.test(await T(p,'.q:nth-child(1) .qname')),'samedi retiré → repos');
st=await save(p);await p.context().close();
p=await page('2026-12-07',seed(st));// lundi
ok(await T(p,'.q:nth-child(1) .qname')==='Séance : Back / triceps','lundi → Back / triceps');
await p.context().close();

console.log('5. Ancienne sauvegarde : XP passé intact');
// joue 3 jours avec l'ancienne version
const OLD='file://'+process.cwd()+'/old-v5.html';let os=null;
for(const d of ['2026-11-26','2026-11-27','2026-11-28']){const ctx=await b.newContext();const q=await ctx.newPage();await q.clock.setFixedTime(new Date(d+'T10:00:00'));if(os)await q.addInitScript(seed(os));await q.goto(OLD);await q.waitForTimeout(200);
 for(let i=1;i<=6;i++){for(let k=0;k<6;k++){if(!(await q.$eval('#sysModal',e=>!e.hidden)))break;await q.click('#sysOk')}await q.click(`.q:nth-child(${i}) .check`)}
 os=await q.evaluate(()=>localStorage.getItem('ascension-v1'));await ctx.close()}
let ctx=await b.newContext();let q=await ctx.newPage();await q.clock.setFixedTime(new Date('2026-11-29T10:00:00'));await q.addInitScript(seed(os));await q.goto(OLD);await q.waitForTimeout(200);
const oldXp=Number((await q.textContent('#xpTotal')).replace(/\D/g,''));await ctx.close();
p=await page('2026-11-29',seed(os));
ok(await XP(p)===oldXp,'XP identique avant/après la mise à jour : '+oldXp);
await p.context().close();

console.log('6. Mobile');
p=await page('2026-12-01',null,{dev:'Pixel 7'});
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'pas de débordement horizontal avec la séance dépliée');
await p.screenshot({path:'prog-mobile.png'});await p.context().close();
console.log('Erreurs JS :',errs.length?errs:'aucune');console.log(`Résultat : ${pass} réussis, ${fail} échoués`);await b.close()})();
