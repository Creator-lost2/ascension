const {chromium,devices}=require('playwright');
const URL=process.env.URL||'http://localhost:8766/index.html';
let pass=0,fail=0;const errs=[];const ok=(c,m)=>{c?pass++:fail++;console.log(c?'  ✔':'  ✘',m)};
(async()=>{const b=await chromium.launch();
async function page(date,init,opts={}){const ctx=await b.newContext(opts.dev?{...devices[opts.dev]}:{viewport:{width:1200,height:900}});const p=await ctx.newPage();
 p.on('pageerror',e=>errs.push(e.message));await p.clock.setFixedTime(new Date(date));if(init)await p.addInitScript(init);await p.addInitScript(()=>{try{localStorage.setItem('ascension-onboarded','1');const d=new Date();localStorage.setItem('ascension-dq-shown',d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))}catch(e){}});await p.goto(URL);await p.waitForTimeout(300);return p}
const modal=async p=>p.$eval('#sysModal',e=>!e.hidden);
const drain=async p=>{const out=[];for(let i=0;i<10;i++){if(!(await modal(p)))break;out.push(await p.$eval('.syswin',e=>e.innerText.replace(/\n+/g,' | ')));await p.click('#sysOk')}return out};
const T=async(p,s)=>(await p.textContent(s)).trim();
const seed=st=>`if(!sessionStorage.getItem('s')){sessionStorage.setItem('s','1');localStorage.setItem('ascension-v1',${JSON.stringify(st)})}`;
const dates=n=>{const d=new Date(2026,11,1+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};

console.log('1. Quête quotidienne et compte à rebours');
let p=await page('2026-12-01T21:15:30');await p.clock.install({time:new Date('2026-12-01T21:15:30')});await p.reload();await p.waitForTimeout(200);
const cd1=await T(p,'#countdown');ok(/^02:44:[23]\d$/.test(cd1),'compte à rebours jusqu\'à minuit : '+cd1);
await p.clock.runFor(5000);const cd2=await T(p,'#countdown');const sec=x=>x.split(':').reduce((a,v)=>a*60+Number(v),0);ok(sec(cd1)-sec(cd2)===5,'le compte à rebours défile : '+cd1+' → '+cd2);
ok(await p.$eval('#dq',e=>e.classList.contains('warn')),'après 20 h sans 3 quêtes : alerte rouge');
ok(/Encore 3 quêtes avant minuit/.test(await T(p,'#dqText')),'texte : '+await T(p,'#dqText'));
await p.click('.q:nth-child(1) .check');
let w=await drain(p);ok(w.some(x=>/Titre obtenu.*Premier pas/.test(x)),'fenêtre « Titre obtenu : Premier pas »');
await p.click('.q:nth-child(2) .check');await drain(p);await p.click('.q:nth-child(3) .check');
w=await drain(p);ok(w.some(x=>/Quête quotidienne accomplie/.test(x)),'fenêtre « Quête quotidienne accomplie » : '+w.find(x=>/accomplie/.test(x)));
ok(await p.$eval('#dq',e=>e.classList.contains('ok')),'bandeau quête quotidienne passé au vert');
for(let i=4;i<=6;i++){await p.click(`.q:nth-child(${i}) .check`);w=w.concat(await drain(p))}
ok(w.some(x=>/Journée parfaite/.test(x)),'fenêtre « Journée parfaite »');
ok(w.some(x=>/Niveau supérieur/.test(x)),'fenêtre « Niveau supérieur »');

console.log('2. Fenêtre de statut : points, nom, titre');
const pts=await T(p,'#ptsAvail');const lvl=Number(await T(p,'#lvl'));
ok(pts===((lvl-1)*3)+' points à répartir','points disponibles = (niveau − 1) × 3 : '+pts);
const before=Number(await p.$eval('#stats .stat:nth-child(2) b',e=>e.textContent));
await p.click('#stats .stat:nth-child(2) .plus');
ok(Number(await p.$eval('#stats .stat:nth-child(2) b',e=>e.textContent))===before+1,'+1 point en Physique');
ok(await T(p,'#stats .stat:nth-child(2) .alloc')==='(+1)','marqueur (+1) affiché');
const left=(lvl-1)*3-1;ok((await T(p,'#ptsAvail')).startsWith(left+' point'),'points restants : '+await T(p,'#ptsAvail'));
for(let i=0;i<left;i++)await p.click('#stats .stat:nth-child(3) .plus');
ok(await p.$$eval('#stats .plus',e=>e.every(x=>x.disabled)),'plus aucun point → boutons + désactivés');
ok(await T(p,'#ptsAvail')==='0 point à répartir','0 point à répartir');
await p.fill('#pname','Kaïs');await p.press('#pname','Enter');await p.click('body',{position:{x:5,y:5}});
ok((await T(p,'#dayline')).startsWith('Kaïs'),'le nom apparaît en haut : '+await T(p,'#dayline'));
await p.click('.badge.on .equip');
ok(await T(p,'#ptitle')==='Premier pas','titre équipé dans la fenêtre de statut');
ok(/« Premier pas »/.test(await T(p,'#dayline')),'titre affiché à côté du nom');
await p.reload();await p.waitForTimeout(300);await drain(p);
ok(await T(p,'#ptitle')==='Premier pas'&&await p.$eval('#pname',e=>e.value)==='Kaïs','nom et titre conservés après rechargement');
ok(await T(p,'#stats .stat:nth-child(2) .alloc')==='(+1)','points répartis conservés');
await p.click('.badge.on .equip[aria-pressed="true"]');ok(await T(p,'#ptitle')==='Aucun','déséquiper le titre');
await p.fill('#pname','   ');await p.press('#pname','Enter');await p.click('body',{position:{x:5,y:5}});
ok(await p.$eval('#pname',e=>e.value)==='Joueur','nom vide → « Joueur »');
const st1=await p.evaluate(()=>localStorage.getItem('ascension-v1'));
await p.context().close();

console.log('3. Pénalité');
let st0=JSON.parse(st1);st0.penFrom='2026-11-30';st0.start='2026-11-30';
p=await page('2026-12-02T09:00:00',seed(JSON.stringify(st0)));// 1er déc. parfait, 30 nov. vide → pas de pénalité le 2 (veille parfaite)
ok(!(await p.$('.q.pen')),'veille réussie → pas de pénalité');
await p.context().close();
p=await page('2026-12-03T09:00:00',seed(JSON.stringify(st0)));// 2 déc. vide → pénalité le 3
w=await drain(p);ok(w.some(x=>/Quête quotidienne échouée/.test(x)),'fenêtre « Quête quotidienne échouée » au lancement');
ok(!!(await p.$('.q.pen')),'épreuve de pénalité affichée en tête : '+await T(p,'.q.pen .qname'));
ok(await T(p,'#bonus')==='malus −50 %','compteur : malus −50 %');
const xpPen=await p.$$eval('.q:not(.pen) .xp',e=>e.map(x=>Number(x.textContent.replace(/\D/g,''))));
const tiers=await p.$$eval('.q:not(.pen) .tier',e=>e.map(x=>x.querySelectorAll('.on').length));
ok(xpPen.every((x,i)=>x===Math.round([0,20,35,50][tiers[i]]*0.5)),'XP des quêtes divisé par 2 : '+xpPen.join(', '));
const tot0=Number((await T(p,'#xpTotal')).replace(/\D/g,''));
await p.click('.q:nth-child(2) .check');await drain(p);
const tot1=Number((await T(p,'#xpTotal')).replace(/\D/g,''));ok(tot1-tot0===xpPen[0],'gain réduit pendant la pénalité (+'+(tot1-tot0)+')');
const disc0=Number(await p.$eval('#stats .stat:nth-child(6) b',e=>e.textContent));
await p.click('.q.pen .check');w=await drain(p);
ok(w.some(x=>/Pénalité levée/.test(x)),'fenêtre « Pénalité levée » : '+w.find(x=>/levée/.test(x)));
const tot2=Number((await T(p,'#xpTotal')).replace(/\D/g,''));ok(Math.abs((tot2-tot0)-xpPen[0]*2)<=1,'XP récupéré : la quête compte à nouveau en entier (+'+(tot2-tot0)+')');
ok(/bonus/.test(await T(p,'#bonus')),'malus retiré');
ok(Number(await p.$eval('#stats .stat:nth-child(6) b',e=>e.textContent))>disc0,'Discipline augmentée par l\'épreuve');
ok(await p.$eval('.q.pen',e=>e.classList.contains('done')),'épreuve marquée accomplie');
await p.reload();await p.waitForTimeout(300);ok(!(await modal(p)),'pas de nouvelle alerte de pénalité au rechargement');
await p.context().close();

console.log('4. Pas de pénalité rétroactive pour une ancienne sauvegarde');
const old=JSON.parse(st1);delete old.penFrom;old.start='2026-11-25';
p=await page('2026-12-01T12:00:00',seed(JSON.stringify(old)));
const xpOld=Number((await T(p,'#xpTotal')).replace(/\D/g,''));
ok(!(await p.$('.q.pen'))&&!(await modal(p)),'aucune pénalité sur les jours passés');
await p.context().close();
const ref=JSON.parse(st1);ref.penFrom='2026-11-24';ref.start='2026-11-25';
p=await page('2026-12-01T12:00:00',seed(JSON.stringify(ref)));
const xpRef=Number((await T(p,'#xpTotal')).replace(/\D/g,''));
ok(xpOld>=xpRef,'XP d\'une ancienne sauvegarde non réduit ('+xpOld+')');
await p.context().close();

console.log('5. Clavier et accessibilité de la fenêtre Système');
p=await page('2026-12-01T10:00:00');
await p.click('.q:nth-child(1) .check');ok(await modal(p),'fenêtre ouverte');
ok(await p.evaluate(()=>document.activeElement.id)==='sysOk','focus sur OK');
await p.keyboard.press('Escape');await p.keyboard.press('Escape');ok(!(await modal(p)),'Échap ferme les fenêtres une par une');
await p.context().close();

console.log('6. Mobile avec fenêtre Système ouverte');
for(const dev of ['iPhone 13','Pixel 7']){p=await page('2026-12-01T10:00:00',null,{dev});await p.click('.q:nth-child(1) .check');
 const bx=await p.$eval('.syswin',e=>{const r=e.getBoundingClientRect();return[r.left,r.right,innerWidth]});
 ok(bx[0]>=0&&bx[1]<=bx[2]&&await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),dev+' : fenêtre Système entièrement visible, pas de débordement');
 if(dev==='Pixel 7')await p.screenshot({path:'sys-mobile.png'});
 await p.context().close()}
console.log('Erreurs JS :',errs.length?errs:'aucune');console.log(`Résultat : ${pass} réussis, ${fail} échoués`);await b.close()})();
