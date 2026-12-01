const {chromium,devices}=require('playwright');
const URL=process.env.URL||'http://localhost:8766/index.html';
let pass=0,fail=0;const errs=[];const ok=(c,m)=>{c?pass++:fail++;console.log(c?'  ✔':'  ✘',m)};
(async()=>{const b=await chromium.launch();
async function page(date,init,o={}){const ctx=await b.newContext(o.mob?{...devices['Pixel 7'],colorScheme:'dark'}:{viewport:{width:1200,height:900}});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));await p.clock.setFixedTime(new Date(date+'T'+(o.hour||'08')+':00:00'));
 await p.addInitScript(()=>{try{localStorage.setItem('ascension-onboarded','1')}catch(e){}});if(init)await p.addInitScript(init);await p.goto(URL);await p.waitForTimeout(300);return p}
const open=p=>p.$eval('#sysModal',e=>!e.hidden);
const title=p=>p.textContent('#sysTitle');
const T=async(p,s)=>(await p.textContent(s)).trim();
const save=p=>p.evaluate(()=>localStorage.getItem('ascension-v1'));
const seed=st=>`localStorage.setItem("ascension-v1",${JSON.stringify(st)});`;
const closeAll=async p=>{for(let i=0;i<10;i++){if(!(await open(p)))break;await p.click('#sysOk')}};

console.log('1. Première ouverture d\'un jour de quêtes (mardi 1er déc.)');
let p=await page('2026-12-01');
ok(await open(p)&&await title(p)==='Quête quotidienne','fenêtre Système « Quête quotidienne » à l\'ouverture');
ok(await p.$$eval('.dqlist li',e=>e.length)===6,'6 quêtes listées');
ok((await p.$$eval('.dqlist li b',e=>e.map(x=>x.textContent))).includes('Séance : Back / biceps'),'ta séance du jour dans la liste');
ok((await T(p,'.dqlist')).includes('Plan Cut modérée'),'ton plan alimentaire dans la liste');
ok((await T(p,'.dqmeta')).includes('Au moins 3 quêtes · 0 / 3'),'objectif : au moins 3 quêtes · 0 / 3');
ok((await T(p,'.dqmeta')).includes('Jusqu\'à minuit (16:00:00)'),'temps restant affiché');
ok((await T(p,'.dqmeta')).includes('Épreuve de pénalité'),'avertissement d\'échec');
ok(await T(p,'#sysOk')==='Accepter','bouton « Accepter »');
await p.screenshot({path:'dq-desktop.png'});
await p.click('#sysOk');ok(!(await open(p)),'Accepter ferme la fenêtre');
await p.reload();await p.waitForTimeout(300);ok(!(await open(p)),'pas réaffichée le même jour');
await p.click('#dqOpen');ok(await open(p)&&await title(p)==='Quête quotidienne','« Voir la fenêtre de quête » la rouvre');await closeAll(p);
for(let i=0;i<3;i++){await closeAll(p);await p.locator('#quests > li:not(.pen) > .check').nth(i).click()}await closeAll(p);
await p.click('#dqOpen');ok((await T(p,'.dqmeta')).includes('3 / 3')&&await p.$$eval('.dqlist li.done',e=>e.length)===3,'progression à jour : 3 / 3, 3 quêtes cochées');
await closeAll(p);let st=await save(p);await p.context().close();

console.log('2. Jour suivant raté → pénalité puis quête quotidienne');
p=await page('2026-12-03',seed(st));// 2 déc. sans rien
const w=[];for(let i=0;i<5;i++){if(!(await open(p)))break;w.push(await title(p));await p.click('#sysOk')}
ok(w[0]==='Quête quotidienne échouée'&&w.includes('Quête quotidienne'),'ordre : échec, puis quête quotidienne ('+w.join(' → ')+')');
await p.click('#dqOpen');ok(await p.$$eval('.dqlist li.pen',e=>e.length)===1,'l\'épreuve de pénalité figure dans la quête');await closeAll(p);
await p.context().close();

console.log('3. Jour libre et convalescence');
p=await page('2026-12-05',seed(st));ok(await title(p)==='Jour libre'&&(await T(p,'#sysBody')).includes('en bonus'),'samedi : fenêtre « Jour libre »');
ok(!(await T(p,'.dqmeta')).includes('Épreuve'),'pas d\'avertissement de pénalité');await p.context().close();
const sh=JSON.parse(st);sh.recovery={from:'2026-12-07',to:'2026-12-13',plan:[0,2,3]};
p=await page('2026-12-07',seed(JSON.stringify(sh)));
const wt=[];for(let i=0;i<5;i++){if(!(await open(p)))break;wt.push(await title(p));if((await title(p)).includes('Convalescence'))break;await p.click('#sysOk')}
ok(wt.includes('Quête quotidienne · Convalescence'),'convalescence : fenêtre adaptée');
ok((await T(p,'.dqlist')).includes('Séance adaptée'),'séance adaptée listée');
ok((await T(p,'.dqmeta')).includes('Facultatif'),'objectif facultatif');
await p.context().close();

console.log('4. Prélude : pas de quête avant le Jour 1');
const sp=JSON.parse(st);sp.start='2026-12-20';
p=await page('2026-12-10',seed(JSON.stringify(sp)));ok(!(await open(p))||!(await title(p)).startsWith('Quête quotidienne'),'pas de fenêtre de quête pendant le prélude');await p.context().close();

console.log('5. Téléphone');
p=await page('2026-12-01',null,{mob:true});
ok(await open(p),'fenêtre affichée');
const bx=await p.$eval('.syswin',e=>{const r=e.getBoundingClientRect();return[r.left,r.right,r.top,r.bottom,innerWidth,innerHeight]});
ok(bx[0]>=0&&bx[1]<=bx[4],'tient dans la largeur de l\'écran');
await p.screenshot({path:'dq-mobile.png'});await p.context().close();
console.log('Erreurs JS :',errs.length?errs:'aucune');console.log(`Résultat : ${pass} réussis, ${fail} échoués`);await b.close()})();
