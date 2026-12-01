const {chromium}=require('playwright');
const URL=process.env.URL||'http://localhost:8766/index.html';
let pass=0,fail=0;const errs=[];const ok=(c,m)=>{c?pass++:fail++;console.log(c?'  ✔':'  ✘',m)};
(async()=>{const b=await chromium.launch();
async function page(date,init,hour='10'){const ctx=await b.newContext({viewport:{width:1200,height:900}});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));await p.clock.setFixedTime(new Date(date+'T'+hour+':00:00'));if(init)await p.addInitScript(init);await p.addInitScript(()=>{try{localStorage.setItem('ascension-onboarded','1');const d=new Date();localStorage.setItem('ascension-dq-shown',d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))}catch(e){}});await p.goto(URL);await p.waitForTimeout(250);
 const oc=p.click.bind(p);p.click=async(sel,o)=>{if(sel!=='#sysOk'){for(let i=0;i<10;i++){if(!(await p.$eval('#sysModal',e=>!e.hidden)))break;await oc('#sysOk')}}return oc(sel,o)};return p}
const T=async(p,s)=>(await p.textContent(s)).trim();const N=async(p,s)=>Number((await T(p,s)).replace(/\D/g,''));
const seed=st=>`localStorage.setItem('ascension-v1',${JSON.stringify(st)})`;const save=p=>p.evaluate(()=>localStorage.getItem('ascension-v1'));
const do3=async p=>{for(let i=1;i<=3;i++)await p.click(`#quests > li:not(.pen):nth-child(${i+((await p.$('#quests > li.pen'))?1:0)}) .check`)};

console.log('1. Semaine : jeudi + vendredi réussis');
let p=await page('2026-12-03');await do3(p);let st=await save(p);await p.context().close();
p=await page('2026-12-04',seed(st));await do3(p);ok(await N(p,'#streak')===2,'série 2 le vendredi');st=await save(p);await p.context().close();
console.log('2. Samedi = jour libre');
p=await page('2026-12-05',seed(st),'21');
ok(await T(p,'#dq b')==='Jour libre','bandeau « Jour libre »');
ok(/Aucune quête obligatoire/.test(await T(p,'#dqText')),'texte : '+await T(p,'#dqText'));
ok(!(await p.$eval('#dq',e=>e.classList.contains('warn'))),'pas d\'alerte rouge à 21 h');
ok(await N(p,'#streak')===2,'série toujours à 2');
ok(await p.$$eval('#quests > li',e=>e.length)===6,'les quêtes restent faisables en bonus');
ok(await p.$eval('#questDays button[aria-label="Quêtes le samedi"]',e=>e.getAttribute('aria-pressed'))==='false','samedi désactivé dans « Jours de quêtes »');
st=await save(p);await p.context().close();
console.log('3. Lundi après un week-end sans quêtes');
p=await page('2026-12-07',seed(st));
ok(!(await p.$('#quests > li.pen')),'aucune pénalité le lundi');
ok(await N(p,'#streak')===2,'série conservée (2) après le week-end');
await do3(p);ok(await N(p,'#streak')===3,'lundi validé → série 3');
ok(await p.$$eval('.heat div.off',e=>e.length)===2,'calendrier : samedi et dimanche marqués « jour libre »');
st=await save(p);await p.context().close();
console.log('4. Quêtes faites le dimanche en bonus');
let s2=JSON.parse(st);
p=await page('2026-12-06',seed(JSON.stringify(s2)));// dimanche (rejoué)
await do3(p);ok(/série|Accomplie/.test(await T(p,'#dqText')),'dimanche : 3 quêtes en bonus acceptées');
const sb=await save(p);await p.context().close();
p=await page('2026-12-07',seed(sb));ok(await N(p,'#streak')>=3,'le bonus du dimanche fait avancer la série ('+await N(p,'#streak')+')');await p.context().close();
console.log('5. Vendredi raté → pénalité le lundi');
p=await page('2026-12-10');await do3(p);st=await save(p);await p.context().close();// jeudi 10
p=await page('2026-12-14',seed(st));// lundi 14 (vendredi 11 raté)
ok(!!(await p.$('#quests > li.pen')),'pénalité le lundi car le vendredi était raté');
ok(await N(p,'#streak')===0,'série remise à 0 par le vendredi raté');
await p.context().close();
console.log('6. Rappels : aucun le jour libre');
const base=`window.__log=[];const L=(...a)=>window.__log.push(a);let P={notifications:'granted','menu-bar':'granted'};window.claude={use:async n=>n==='desktop'?{install:{state:async()=>'installed'},app:{dock:{setIcon:async()=>({written:true}),setBadge:async()=>true}},window:{setOptions:async()=>{},show:async()=>{}},tray:{set:async()=>true},notification:{show:async o=>L('notif',o.body)},permissions:{state:async n=>n?P[n]:P,request:async()=>P,manage:async()=>{}}}:null};window.__calls=[];window.AscensionAndroid={sync:(d,n,s)=>window.__calls.push([d,n,s])};`;
p=await page('2026-12-05',base,'21');await p.waitForTimeout(500);
ok(!(await p.evaluate(()=>window.__log)).some(x=>x[0]==='notif'),'ordinateur : pas de rappel le samedi à 21 h');
const c=await p.evaluate(()=>window.__calls);if(c.length)ok(c[c.length-1][1]>=3,'Android : jour libre signalé (pas de rappel)');else console.log('  – Android : test sur la version APK');
await p.context().close();
p=await page('2026-12-04',base,'21');await p.waitForTimeout(500);
ok((await p.evaluate(()=>window.__log)).some(x=>x[0]==='notif'),'ordinateur : rappel le vendredi à 21 h');
const c2=await p.evaluate(()=>window.__calls);if(c2.length)ok(c2[c2.length-1][1]===0,'Android : vendredi, 0 quête signalée → rappel');
await p.context().close();
console.log('7. Changer les jours de quêtes');
p=await page('2026-12-05');await p.click('#questDays button[aria-label="Quêtes le samedi"]');
ok(await T(p,'#dq b')==='Quête quotidienne','samedi activé → quête quotidienne obligatoire');
await p.context().close();
console.log('Erreurs JS :',errs.length?errs:'aucune');console.log(`Résultat : ${pass} réussis, ${fail} échoués`);await b.close()})();
