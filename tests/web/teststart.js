const {chromium,devices}=require('playwright');
const URL=process.env.URL||'http://localhost:8766/index.html';
let pass=0,fail=0;const errs=[];const ok=(c,m)=>{c?pass++:fail++;console.log(c?'  ✔':'  ✘',m)};
(async()=>{const b=await chromium.launch();
async function page(date,init,o={}){const ctx=await b.newContext(o.dev?{...devices[o.dev]}:{viewport:{width:1200,height:900}});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));await p.clock.setFixedTime(new Date(date+'T'+(o.hour||'10')+':00:00'));if(init)await p.addInitScript(init);await p.addInitScript(()=>{try{localStorage.setItem('ascension-onboarded','1');const d=new Date();localStorage.setItem('ascension-dq-shown',d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))}catch(e){}});await p.goto(URL);await p.waitForTimeout(250);return p}
const drain=async p=>{const out=[];for(let i=0;i<10;i++){if(!(await p.$eval('#sysModal',e=>!e.hidden)))break;out.push(await p.$eval('.syswin',e=>e.innerText.split('\n').filter(Boolean).join(' | ')));await p.click('#sysOk')}return out};
const T=async(p,s)=>(await p.textContent(s)).trim();
const N=async(p,s)=>Number((await T(p,s)).split('').filter(ch=>ch>='0'&&ch<='9').join(''));
const seed=st=>`localStorage.setItem('ascension-v1',${JSON.stringify(st)})`;
const save=p=>p.evaluate(()=>localStorage.getItem('ascension-v1'));
const doQ=async(p,n=3)=>{for(let i=0;i<n;i++){await drain(p);await p.locator('#quests > li:not(.pen) > .check').nth(i).click()}await drain(p)};
const sport=async p=>T(p,'#quests > li:not(.pen) .qname');

console.log('1. Essais les jours d\'avant (26–29 nov.)');
let st=null;
for(const d of ['2026-11-26','2026-11-27']){const p=await page(d,st?seed(st):null);await doQ(p,6);st=await save(p);await p.context().close()}
let p=await page('2026-11-30',seed(st),{hour:'21'});await drain(p);
const xpTrial=await N(p,'#xpTotal');ok(xpTrial>0,'XP d\'essai avant de fixer la date : '+xpTrial);

console.log('2. Le 30 novembre au soir : programmer le départ au 1er décembre');
await p.fill('#startDate','2026-12-01');await p.click('#startApply');let w=await drain(p);
ok(w.some(x=>x.includes('Ascension programmée')&&x.includes('1 décembre')),'fenêtre « Ascension programmée » : '+w[0]);
ok((await T(p,'#dayline')).includes("Prélude · l'Ascension commence demain"),'en-tête : '+await T(p,'#dayline'));
ok(await T(p,'#dq b')==='Prélude','bandeau « Prélude »');
ok(!(await p.$('#quests > li.pen')),'pas de pénalité pendant le prélude');
await p.fill('#startDate','2027-02-15');await p.click('#startApply');
ok((await T(p,'#toast')).includes('30 prochains jours'),'date trop lointaine refusée');
st=await save(p);await p.context().close();

console.log('3. Le 1er décembre : Jour 1');
p=await page('2026-12-01',seed(st));w=await drain(p);
ok((await T(p,'#dayline')).includes('Jour 1 / 60'),'Jour 1 / 60');
ok(await N(p,'#xpTotal')===0,'XP repart de 0 (les essais ne comptent pas)');
ok(await N(p,'#lvl')===1&&await T(p,'#rankLetter')==='E','niveau 1, rang E');
ok(await N(p,'#streak')===0&&await N(p,'#best')===0,'série et record à 0');
ok(!(await p.$('#quests > li.pen')),'aucune pénalité le jour 1');
ok(await sport(p)==='Séance : Back / biceps','programme : séance 1 Back / biceps');
ok(await p.$$eval('.heat div:not(.future)',e=>e.length)===1,'calendrier : seul le 1er décembre est rempli');
ok(await T(p,'#dq b')==='Quête quotidienne','quête quotidienne normale');
await doQ(p);ok(await N(p,'#xpTotal')>0&&await N(p,'#streak')===1,'premières quêtes du jour 1 comptées, série 1');
st=await save(p);await p.context().close();
p=await page('2026-12-02',seed(st));
ok((await T(p,'#dayline')).includes('Jour 2 / 60'),'2 décembre : Jour 2 / 60');
ok(await sport(p)==='Séance : Chest / shoulder','séance faite le jour 1 → jour 2 : Chest / shoulder');
await p.context().close();

console.log('4. Convalescence activée la veille et départ le 1er décembre');
p=await page('2026-11-30',seed(JSON.stringify({...JSON.parse(st),start:'2026-11-30',recovery:null})),{hour:'21'});await drain(p);
await p.fill('#startDate','2026-12-01');await p.click('#startApply');await drain(p);
await p.fill('#healDays','8');await p.click('#healStart');await drain(p);
st=await save(p);await p.context().close();
p=await page('2026-12-01',seed(st));await drain(p);
ok((await T(p,'#dayline')).includes('Jour 1 / 60')&&await T(p,'#dq b')==='Convalescence','Jour 1 en convalescence');
ok(await sport(p)==='Séance adaptée : Back / biceps','séance adaptée Back / biceps le jour 1');
await p.context().close();

console.log('5. Mobile');
p=await page('2026-11-30',seed(JSON.stringify({...JSON.parse(st),start:'2026-12-01'})),{dev:'Pixel 7',hour:'21'});await drain(p);
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'pas de débordement (prélude)');
await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:'prelude.png'});await p.context().close();
console.log('Erreurs JS :',errs.length?errs:'aucune');console.log(`Résultat : ${pass} réussis, ${fail} échoués`);await b.close()})();
