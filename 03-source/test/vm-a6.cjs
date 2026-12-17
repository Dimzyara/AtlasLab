// Stage app/, node.exe, src/impact.ts and this file under a VM folder next to playwright-core.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {initial,rule,simulate,planned,commonRisks}=require('./src/impact.ts');
const storage=require('./app/resources/app/electron/storage.cjs');
const {_electron}=require('../playwright-core');
const items=[
 ['sales','Продажи','function','Команда продаж'],['crm','CRM','system','Команда CRM'],['api','CRM API','app','Команда CRM'],
 ['cluster','SQL-кластер','database','Команда БД'],['sql1','SQL-01'],['sql2','SQL-02'],['hv1','HV-01'],['hv2','HV-02'],['store','STORAGE-01'],['alt','STORAGE-02']
];
const objects=items.map(([id,name,kind='infrastructure',owner='Инфраструктура'])=>({id,name,kind,properties:{owner},summary:id==='alt'?'Вариант для плана':owner,description:'',certainty:'confirmed',source:'Учебный пример'}));
const pairs=[['sales','crm'],['crm','api'],['api','cluster'],['cluster','sql1'],['cluster','sql2'],['sql1','hv1'],['sql1','store'],['sql2','hv2'],['sql2','store']];
const relations=pairs.map(([from,to],i)=>({id:'r'+i,from,to,name:from==='cluster'?'Один из двух':to.startsWith('hv')?'Размещён на':'Требуется',certainty:'confirmed',description:'Учебная модель · '+objects.find(x=>x.id===to).name,properties:{dependency:'required',checkedAt:'2026-12-15',...(from==='cluster'?{group:'db',switching:'yes',capacity:'yes'}:{})}}));
const coords=[[0,220],[340,220],[680,220],[1020,220],[1360,50],[1360,390],[1740,0],[1740,440],[1740,220],[2100,220]];
const placements=objects.map(({id},i)=>({objectId:id,x:coords[i][0],y:coords[i][1]}));
const p={format:'service-atlas',version:1,name:'CRM · Моделирование отказов',objects,relations,scenarios:[],views:[
 {id:'service',name:'Продажи и CRM',purpose:'context',placements,relationIds:relations.map(x=>x.id)},
 {id:'infra',name:'Размещение SQL',purpose:'deployment',placements:placements.slice(3),relationIds:relations.slice(3).map(x=>x.id)}
]};
const file=path.resolve('example.satlas');storage.write(file,p);
const raw=fs.readFileSync(file);
const e=initial(p),run=(failed,over={})=>simulate(p,{...e,failed,...over});
assert.equal(run(['hv1']).get('sales').state,0);
assert.equal(run(['hv1']).get('sales').reserve,'Исчерпан');
assert.equal(run(['store']).get('sales').state,3);
assert.equal(run(['hv1','hv2']).get('sales').state,3);
assert.equal(run([]).get('sales').state,0);
assert.deepEqual(commonRisks(p,e),[{group:'cluster',id:'store'}]);
const next=planned({...e,move:7,from:'store',to:'alt',failed:['store']});
assert.equal(simulate(p,next).get('sales').state,0);
assert.equal(commonRisks(p,next).length,0);
for(const field of ['switching','capacity']){
 const cfg=structuredClone(e);cfg.rules[3][field]='unknown';
 assert.equal(run(['hv1'],{rules:cfg.rules}).get('sales').state,2);
}
const one=(mode,resources,over={})=>({...rule('sales',resources),mode,switching:'yes',capacity:'yes',...over});
const q=one('quorum',['hv1','hv2','store'],{k:2});
assert.equal(run(['hv1'],{rules:[q]}).get('sales').state,0);
assert.equal(run(['hv1','store'],{rules:[q]}).get('sales').state,3);
const queue=one('queue',['api']);
for(const [minutes,state] of [[29,1],[30,3],[31,3]])assert.equal(run(['api'],{minutes,rules:[queue]}).get('sales').state,state);
assert.equal(run(['api'],{rules:[one('optional',['api'])]}).get('sales').state,1);
const cycle=[rule('sales',['api']),rule('api',['sales'])];
assert.equal(run([],{rules:cycle}).get('sales').state,2);
assert.equal(run(['api'],{rules:cycle}).get('sales').state,3);
const hyp={...e,failed:['api'],rules:[one('all',['api'],{certainty:'hypothesis'})]};
assert.equal(simulate(p,hyp).get('sales').state,0);
assert.equal(simulate(p,hyp,true).get('sales').state,3);
assert.deepEqual(storage.read(file),p);
console.log('CRM, transfer, failover, capacity, quorum, queue, optional, cycles, hypotheses OK');
async function test(){
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
 const app=await _electron.launch({executablePath:path.resolve('app','ServiceAtlas.exe'),args:['--atlas-test','--atlas-data='+file+Date.now(),file],env,timeout:60000});
 let page;
 try{
  await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1})});
  page=await app.firstWindow({timeout:40000});page.setDefaultTimeout(18000);
  await page.setViewportSize({width:1480,height:920});
  const btn=name=>page.getByRole('button',{name,exact:true});
  await page.locator('.react-flow__node[data-id="sales"]').waitFor();
  await btn('Аналитика').click();
  const panel=page.locator('.impact.registry'),row=panel.locator('.impact-table summary').filter({hasText:'Продажи'});
  const fail=name=>panel.locator('.impact-choices').first().getByLabel(name,{exact:true}).check();
  await fail('HV-01');assert.match(await row.innerText(),/Исчерпан/i);
  await panel.getByText(/Правила зависимостей ·/).click();
  await panel.getByLabel('Правило',{exact:true}).selectOption('3');
  await panel.getByLabel('Переключение подтверждено').selectOption('unknown');
  assert.equal(await row.locator('[data-state]').first().getAttribute('data-state'),'2');
  await panel.getByLabel('Переключение подтверждено').selectOption('yes');
  await panel.getByText(/Правила зависимостей ·/).click();
  await btn('Восстановить все узлы').click();
  await fail('STORAGE-01');assert.equal(await row.locator('[data-state]').first().getAttribute('data-state'),'3');
  await panel.getByText('Перенос ВМ или замена ресурса').click();
  await panel.getByLabel('Изменить зависимость').selectOption('7');
  await panel.getByLabel('Новый ресурс').selectOption('alt');
  assert.equal(await row.locator('[data-state]').last().getAttribute('data-state'),'0');
  await btn('Сохранить эксперимент').click();
  await panel.getByText(/Параметры сохранены/).waitFor();
  await btn('Показать на схеме').click();
  await page.locator('.react-flow__node[data-id="sales"]').getByText(/Эксперимент/).waitFor();
  await btn('Снять подсветку').click();
  await btn('Аналитика').click();
  await btn('Загрузить эксперимент').click();
  await panel.getByText(/Параметры восстановлены/).waitFor();
  assert.equal(await row.locator('[data-state]').first().getAttribute('data-state'),'3');
  await btn('Восстановить все узлы').click();
  assert.equal(await row.locator('[data-state]').first().getAttribute('data-state'),'0');
  await page.getByRole('dialog',{name:'Модель проекта'}).getByRole('button',{name:'Закрыть',exact:true}).click();
  assert.deepEqual(fs.readFileSync(file),raw);
  console.log('Electron: outage, plan, overlay, save, reload, restore, unchanged SQLite OK');
 }catch(e){if(page)console.log((await page.locator('body').innerText()).slice(-660));throw e}
 finally{await app.close()}
}
test().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1});
