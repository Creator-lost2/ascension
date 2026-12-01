const {chromium}=require('playwright');const URL='file://'+process.cwd()+'/ascension.html';
let pass=0,fail=0;const ok=(c,m)=>{c?pass++:fail++;console.log(c?'  ✔':'  ✘',m)};
(async()=>{const b=await chromium.launch();const errs=[];
async function page(mock,date='2026-12-01T21:00:00'){const p=await b.newPage();p.on('pageerror',e=>errs.push(e.message));
 await p.clock.setFixedTime(new Date(date));await p.addInitScript(mock);await p.addInitScript(()=>{try{localStorage.setItem('ascension-onboarded','1');const d=new Date();localStorage.setItem('ascension-dq-shown',d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'))}catch(e){}});await p.goto(URL);await p.waitForTimeout(700);const oc=p.click.bind(p);p.click=async(sel,o)=>{if(sel!=='#sysOk'){for(let i=0;i<10;i++){if(!(await p.$eval('#sysModal',e=>!e.hidden)))break;await oc('#sysOk')}}return oc(sel,o)};return p}
const base=`window.__log=[];const L=(...a)=>window.__log.push(a);`;
console.log('A. Page normale dans claude.ai (installation disponible)');
let p=await page(base+`window.claude={use:async n=>n==='desktop'?{install:{state:async()=>'available',request:async()=>{L('install');return 'installed'}}}:null}`);
ok(await p.$eval('#appPanel',e=>!e.hidden),'panneau Application visible');
ok(/Installe Ascension/.test(await p.textContent('#appText')),'texte d’installation');
await p.click('#appActions button');await p.waitForTimeout(100);
ok((await p.evaluate(()=>window.__log)).some(x=>x[0]==='install'),'clic → demande d’installation');
ok(/Installation lancée/.test(await p.textContent('#appText')),'confirmation affichée');
await p.close();
console.log('B. Dans la fenêtre de l’app installée');
const perms=`let P={notifications:'prompt','menu-bar':'prompt',"full-access":'prompt',overlay:'prompt',shortcuts:'prompt'};`;
const deskMock=base+perms+`window.claude={use:async n=>n==='desktop'?{install:{state:async()=>'installed'},
 app:{dock:{setIcon:async u=>{L('icon',u.length);window.__icon=u;return{written:true}},setBadge:async t=>{L('badge',t);return true}}},
 window:{setOptions:async o=>L('opts',o),show:async()=>L('show')},
 tray:{set:async o=>{L('tray',o.title,o.toolTip);return true}},
 notification:{show:async o=>L('notif',o.body)},
 permissions:{state:async n=>n?P[n]:P,request:async ns=>{ns.forEach(k=>P[k]='granted');L('request',ns);return P},manage:async()=>L('manage')}}:null}`;
p=await page(deskMock);
let log=await p.evaluate(()=>window.__log);
ok(log.some(x=>x[0]==='opts'&&x[1].width===1180),'taille de fenêtre réglée');
ok(log.some(x=>x[0]==='icon'),'icône du Dock dessinée');
ok(log.some(x=>x[0]==='badge'&&x[1]==='6'),'badge = 6 quêtes restantes');
ok(!log.some(x=>x[0]==='tray'),'pas de barre de menus sans autorisation');
ok(!log.some(x=>x[0]==='notif'),'pas de notification sans autorisation');
ok(/Activer rappels/.test(await p.textContent('#appActions')),'bouton d’activation proposé');
await p.click('#appActions button');await p.waitForTimeout(200);
log=await p.evaluate(()=>window.__log);
ok(log.some(x=>x[0]==='request'),'clic → demande des autorisations');
ok(log.some(x=>x[0]==='tray'&&x[1]==='Rang E · 0/6'),'barre de menus : "Rang E · 0/6"');
ok(log.some(x=>x[0]==='notif'&&/encore 3 quêtes avant minuit/.test(x[1])),'rappel de 21 h envoyé : '+(log.find(x=>x[0]==='notif')||[])[1]);
ok(/rappels actifs/.test(await p.textContent('#appState')),'état : rappels actifs');
for(let i=1;i<=3;i++)await p.click(`.q:nth-child(${i}) .check`);await p.waitForTimeout(200);
log=await p.evaluate(()=>window.__log);
ok(log.filter(x=>x[0]==='badge').pop()[1]==='3','badge mis à jour : 3');
ok(log.filter(x=>x[0]==='tray').pop()[1]==='Rang E · 3/6','barre de menus mise à jour');
ok(log.filter(x=>x[0]==='notif').length===1,'un seul rappel par jour');
await p.evaluate(u=>{const i=new Image();i.src=u;document.body.prepend(i);i.id='ic'},await p.evaluate(()=>window.__icon));
await p.waitForTimeout(200);await (await p.$('#ic')).screenshot({path:'icon.png'});
for(let i=4;i<=6;i++)await p.click(`.q:nth-child(${i}) .check`);await p.waitForTimeout(200);
log=await p.evaluate(()=>window.__log);
ok(log.filter(x=>x[0]==='badge').pop()[1]==='','badge vidé quand tout est fait');
await p.close();
console.log('C. Avant 20 h : pas de rappel');
p=await page(deskMock.replace("notifications:'prompt'","notifications:'granted'"),'2026-12-01T15:00:00');
ok(!(await p.evaluate(()=>window.__log)).some(x=>x[0]==='notif'),'aucun rappel à 15 h');await p.close();
console.log('D. Sans app Claude (desktop indisponible)');
p=await page(`window.claude={use:async()=>null}`);
ok(await p.$eval('#appPanel',e=>!e.hidden)&&/Sur ordinateur/.test(await p.textContent('#appText')),'texte d’aide par défaut');await p.close();
p=await page(``);ok(await p.$eval('#appPanel',e=>e.hidden),'hors claude.ai : panneau masqué');await p.close();
console.log('Erreurs JS :',errs.length?errs:'aucune');console.log(`Résultat : ${pass} réussis, ${fail} échoués`);await b.close()})();
