// Isolated VM, same layout as vm-a3.cjs. Use books/ from "Учебный импорт A4".
// Run node vm-a4.cjs and node vm-a4.cjs --extra in separate profiles.
const {_electron}=require('../playwright-core'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const storage=require('./app/resources/app/electron/storage.cjs');
const root=__dirname, run=process.argv.includes('--resume')?Number(process.argv.at(-1)):Date.now(), file=path.join(root,run+'.satlas');
const blank=true;
if(!process.argv.includes('--resume'))storage.write(file,{format:'service-atlas',version:1,name:'Blank',objects:[],relations:[],scenarios:[],views:[{id:'home',name:'home',placements:[],relationIds:[]}]});

const original=storage.read(file);
async function test(reopen){
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
 const app=await _electron.launch({executablePath:path.join(root,'app','ServiceAtlas.exe'),args:['--atlas-test','--atlas-data='+path.join(root,'profile-'+run),file],env,timeout:50000});
 let page;
 try{
  await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1})});
  page=await app.firstWindow({timeout:30000});page.setDefaultTimeout(20000);
  await page.clock.setFixedTime(new Date('2026-12-15T12:00:00Z'));
  await page.setViewportSize({width:1480,height:920});
  const dialog=page.getByRole('dialog',{name:'Модель проекта'}),box=dialog.locator('.registry');
  const btn=(name)=>box.getByRole('button',{name,exact:true});
  async function enter(){
   if(blank){
    await page.locator('.library-tabs').getByRole('button',{name:'Проект',exact:true}).click();
    await page.getByRole('button',{name:'Паспорт',exact:true}).click();
   }
   else {
   const card=page.locator('.react-flow__node[data-id="sql"]');
   await card.waitFor({timeout:30000});await card.click({button:'right'});
   await page.getByText('Исследование и источники',{exact:true}).click();
   }
   await dialog.getByRole('button',{name:'Импорт и экспорт',exact:true}).click();
  }
  async function load(n){
   const f=fs.readdirSync('books').find(x=>x.startsWith(n+' '));
   await box.locator('input[type=file]').setInputFiles(path.resolve('books',f));
   await btn('Сверить с проектом').waitFor();
   if(n==6){
    for(const [a,b] of [['ID хоста','Код'],['Хост','Сервер'],['Адреса','IP'],['Владелец','Куратор']]){
     const col=box.getByLabel(a,{exact:true});
     if(reopen)assert.equal(await col.inputValue(),b);else await col.selectOption({label:b});
    }
    await box.getByLabel('Источник',{exact:true}).fill('Реестр');
    await box.getByLabel('Область выборки').fill('CRM');
   }
   await btn('Сверить с проектом').click();
   await box.getByText('Предпросмотр импорта').waitFor();
  }
  async function save(){
   const bar=dialog.locator('.workbench-save');
   await bar.getByRole('button',{name:'Сохранить проект'}).click();
   await bar.getByText('Проект сохранён',{exact:true}).waitFor();
   const saved=storage.read(file);
   assert.deepEqual(saved.decisions,original.decisions||[]);assert.deepEqual(saved.scenarios,original.scenarios);
   assert.deepEqual(saved.views[0].placements,original.views[0].placements);
   return saved;
  }
  async function apply(n){
   await btn('Применить импорт · '+n).click();
   await box.getByText(/Применено записей/).waitFor();
   return save();
  }
  await enter();
  const group=box.locator('details').filter({hasText:'Сверка источников'}).first();
  const open=async()=>{if(!await group.locator('summary').evaluate(e=>e.parentElement.open))await group.locator('summary').click()};
  const link=async n=>{await load(n);await btn('Спорно · 1').waitFor();await box.getByLabel('Решение для строки 2').selectOption({index:1});return apply(1)};
  const refresh=async n=>{await load(n);await btn('Зафиксировать выборку').click();await box.getByText(/Применено записей/).waitFor();await save()};
  if(reopen){
    await open();await group.getByText('Привязок · 3').waitFor();
    await load(12);await btn('Без изменений · 2').waitFor();
    console.log('Reopen + stable placement OK');return;
  }
  await load(18);await apply(2);
  if(process.argv.includes('--extra')){
    await link(7);const triple=await link(15);
    const vm=triple.sourceBindings.find(b=>b.externalType==='vmware.vm');
    const linked=triple.sourceBindings.filter(b=>b.entityKey===vm.entityKey);
    assert.deepEqual(linked.map(b=>b.externalType),['host','vmware.vm','cmdb.ci']);
    assert.ok(linked.every(b=>triple.observations.some(o=>o.bindingId===b.id&&o.locator)));
    console.log('VM + Zabbix + CMDB provenance OK');
    await link(16);const p=await link(17);
    assert.equal(p.relations.length,0);assert.equal(p.observations.find(x=>x.field==='reference').certainty,'hypothesis');
    await open();await group.getByText('Привязок · 5').waitFor();console.log('CMDB, Grafana and config OK');return;
  }
  await link(7);await open();await group.getByText(/Устаревшая выборка/).waitFor();
  await load(8);await btn('Изменено · 1').waitFor();let p=await apply(1);
  assert.deepEqual(p.observations.filter(x=>x.field==='hypervisor').map(x=>x.value),['ESX-01','ESX-02']);
  p=await link(9);assert.equal(p.hosts.length,2);
  await group.getByText('Привязок · 3').waitFor();
  console.log('Stale coverage, placement history, AD OK');
  await box.locator('input[type=file]').setInputFiles(path.resolve('books',fs.readdirSync('books').find(x=>x.startsWith('10 '))));
  await box.getByText(/Неизвестная схема книги/).waitFor();assert.deepEqual(storage.read(file),p);
  await load(11);await btn('Спорно · 1').waitFor();await box.getByLabel('Решение для строки 2').selectOption({index:0});
  p=await apply(1);assert.equal(p.hosts.length,3);
  await refresh(12);await refresh(13);await group.getByText(/OTHER · Неполная выборка/).waitFor();
  await refresh(14);await group.getByText(/OTHER · Нет привязки в полной выборке/).waitFor();
  console.log('Unknown version, reused IP, partial and full coverage OK');
  await group.getByRole('button',{name:'Изменить привязку'}).last().click();
  await group.getByRole('button',{name:'Подтвердить перенос'}).click();
  p=await save();assert.equal(p.hosts.length,4);
  await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();
  await page.getByTitle('Отменить',{exact:true}).press('Enter');
  await enter();p=await save();assert.equal(p.hosts.length,3);console.log('Split + undo OK');
 }catch(e){if(page)console.log((await page.locator('body').innerText()).slice(-1100));throw e}
 finally{await app.close()}
}
(process.argv.includes('--resume')?test(true):test(false).then(()=>process.argv.includes('--extra')?null:test(true))).catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1})
