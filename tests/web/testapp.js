const {chromium,devices}=require('playwright');
const URL=process.env.URL||'http://localhost:8766/index.html';
let pass=0,fail=0;const errs=[];const ok=(c,m)=>{c?pass++:fail++;console.log(c?'  ✔':'  ✘',m)};
(async()=>{const b=await chromium.launch();
async function page(date,init,o={}){const dqSeen=o.dq?'':`localStorage.setItem('ascension-dq-shown','${date}');`;init=(init||'')+dqSeen;const ctx=await b.newContext(o.desk?{viewport:{width:1200,height:900}}:{...devices['Pixel 7'],colorScheme:o.cs||'dark'});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));await p.clock.setFixedTime(new Date(date+'T'+(o.hour||'10')+':00:00'));if(init)await p.addInitScript(init);await p.goto(URL);await p.waitForTimeout(300);return p}
const drain=async p=>{const out=[];for(let i=0;i<10;i++){if(!(await p.$eval('#sysModal',e=>!e.hidden)))break;out.push(await p.$eval('.syswin',e=>e.innerText.split('\n').filter(Boolean).join(' | ')));await p.click('#sysOk')}return out};
const T=async(p,s)=>(await p.textContent(s)).trim();
const vis=(p,s)=>p.$eval(s,e=>!!(e.offsetWidth||e.offsetHeight||e.getClientRects().length));
const save=p=>p.evaluate(()=>localStorage.getItem('ascension-v1'));
const seed=st=>`localStorage.setItem("ascension-v1",${JSON.stringify(st)});`;

console.log('1. Premier lancement sur téléphone : accueil');
let p=await page('2026-11-30',null,{hour:'21'});
ok(await vis(p,'#onboard'),'écran d\'accueil affiché');
await p.screenshot({path:'ob-1.png'});
await p.fill('#obName','Kaïs');await p.click('#obNext');
ok(await vis(p,'#obStart'),'étape 2 : Jour 1');
await p.fill('#obStart','2026-12-01');await p.click('#obNext');
ok(await p.$$eval('#obQuest button',e=>e.length)===7,'étape 3 : jours de quêtes');
ok(await p.$eval('#obQuest button[aria-label="samedi"]',e=>e.getAttribute('aria-pressed'))==='false','samedi libre par défaut');
await p.click('#obBack');ok(await vis(p,'#obStart'),'bouton Retour');await p.click('#obNext');
await p.click('#obNext');ok(await vis(p,'#obHeal'),'étape 4 : convalescence ?');
await p.click('#obHeal');await p.screenshot({path:'ob-4.png'});await p.click('#obNext');
let w=await drain(p);
ok(!(await vis(p,'#onboard')),'accueil terminé');
ok(w.some(x=>x.includes('Bienvenue, Kaïs')&&x.includes('1 décembre')),'fenêtre « Bienvenue, Kaïs » : '+w[0]);
ok((await T(p,'#dayline')).includes("Kaïs · Prélude · l'Ascension commence demain"),'en-tête : '+await T(p,'#dayline'));
const st=JSON.parse(await save(p));
ok(st.recovery&&st.recovery.from==='2026-12-01'&&st.recovery.to==='2026-12-07','convalescence du 1er au 7 décembre enregistrée');
await p.reload();await p.waitForTimeout(300);ok(!(await vis(p,'#onboard')),'accueil pas réaffiché au relancement');
const stS=await save(p);await p.context().close();

console.log('2. Onglets');
p=await page('2026-12-01',seed(stS)+`localStorage.setItem('ascension-onboarded','1');`);await drain(p);
ok(await vis(p,'.tabbar'),'barre d\'onglets visible sur téléphone');
ok(await p.$eval('#tab-quetes',e=>e.getAttribute('aria-selected'))==='true','onglet Quêtes actif par défaut');
ok(await vis(p,'#quests')&&!(await vis(p,'#radar')),'Quêtes : quêtes visibles, radar caché');
await p.screenshot({path:'tab-quetes.png'});
await p.click('#tab-statut');ok(await vis(p,'#radar')&&await vis(p,'#ptsAvail')&&!(await vis(p,'#quests')),'Statut : fenêtre de statut et radar');
ok(await vis(p,'.hero .counters'),'Statut : série et record visibles');await p.screenshot({path:'tab-statut.png'});
await p.click('#tab-programme');ok(await vis(p,'#progList')&&await vis(p,'#healBox')&&await vis(p,'#heat'),'Programme : séances, convalescence, 60 jours');await p.screenshot({path:'tab-programme.png'});
await p.click('#tab-reglages');ok(await vis(p,'#remindAt')&&await vis(p,'#exportBtn')&&await vis(p,'#startDate'),'Réglages : rappel, sauvegarde, Jour 1');await p.screenshot({path:'tab-reglages.png'});
ok(await p.evaluate(()=>location.hash)==='#reglages','adresse : #reglages');
await p.reload();await p.waitForTimeout(300);await drain(p);ok(await p.$eval('#tab-reglages',e=>e.getAttribute('aria-selected'))==='true','onglet conservé au rechargement');
await p.click('#tab-quetes');
for(const t of ['quetes','statut','programme','reglages']){await p.click('#tab-'+t);ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'pas de débordement : '+t)}
await p.context().close();

console.log('3. Pastille « points à répartir »');
const s3=JSON.parse(stS);s3.recovery=null;
p=await page('2026-12-01',seed(JSON.stringify(s3))+`localStorage.setItem('ascension-onboarded','1');`);await drain(p);
ok(await p.$eval('#tab-statut .dot',e=>e.hidden),'pas de pastille sans point');
for(let i=0;i<6;i++){await drain(p);await p.locator('#quests > li:not(.pen) > .check').nth(i).click()}await drain(p);
ok(!(await p.$eval('#tab-statut .dot',e=>e.hidden)),'pastille sur Statut après un niveau gagné');
await p.click('#tab-statut');await p.click('#stats .stat:nth-child(1) .plus');await p.click('#stats .stat:nth-child(1) .plus');await p.click('#stats .stat:nth-child(1) .plus');
const left=await T(p,'#ptsAvail');if(left.startsWith('0'))ok(await p.$eval('#tab-statut .dot',e=>e.hidden),'pastille disparue une fois les points répartis');else console.log('     points restants :',left);
await p.context().close();

console.log('4. Ordinateur : vue complète, sans onglets');
p=await page('2026-12-01',seed(stS)+`localStorage.setItem('ascension-onboarded','1');`,{desk:true});await drain(p);
ok(!(await vis(p,'.tabbar')),'pas de barre d\'onglets sur grand écran');
ok(await vis(p,'#quests')&&await vis(p,'#radar')&&await vis(p,'#progList')&&await vis(p,'#remindAt'),'tous les panneaux visibles');
await p.context().close();

console.log('5. Une progression existante saute l\'accueil');
p=await page('2026-12-01',seed(stS));
ok(!(await vis(p,'#onboard')),'sauvegarde présente → pas d\'accueil');
await p.context().close();
console.log('6. Recommencer à zéro relance l\'accueil');
p=await page('2026-12-01',seed(stS)+`localStorage.setItem('ascension-onboarded','1');`,{desk:true});await drain(p);
await p.click('#resetZone button');await p.click('#resetZone button:has-text("Oui")');
ok(await vis(p,'#onboard'),'accueil relancé après « Recommencer à zéro »');
await p.context().close();
console.log('7. App Android : récupération de la progression des versions 1.0–1.3');
{const old=JSON.parse(stS);old.recovery=null;old.name='Ancien';old.updatedAt=99;
 const mock=`window.__taken=0;window.AscensionAndroid={sync(){},setReminder(){},takeLegacy:()=>{window.__taken++;return window.__taken===1?JSON.stringify({state:${JSON.stringify(JSON.stringify(old))},onb:'1',exp:''}):''}};`;
 p=await page('2026-12-01',mock);
 ok(!(await vis(p,'#onboard')),'progression récupérée → pas d\'écran d\'accueil');
 ok((await T(p,'#dayline')).startsWith('Ancien'),'nom de l\'ancienne version récupéré');
 await p.context().close();}
console.log('Erreurs JS :',errs.length?errs:'aucune');console.log(`Résultat : ${pass} réussis, ${fail} échoués`);await b.close()})();
