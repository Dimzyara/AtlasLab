// Run from the isolated VM staging directory with node vm-a3.cjs and node vm-a3.cjs --blank.
// Stage the portable build as app/, the six A3 workbooks as books/, the CRM fixture as crm.satlas,
// and playwright-core in the parent folder. Each run uses its own project and profile.
const {_electron}=require('../playwright-core'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const storage=require('./app/resources/app/electron/storage.cjs');
const root=__dirname, run=Date.now(), file=path.join(root,run+'.satlas');
const blank=process.argv.includes('--blank');
if(blank)storage.write(file,{format:'service-atlas',version:1,name:'Blank',objects:[],relations:[],scenarios:[],views:[{id:'home',name:'home',placements:[],relationIds:[]}]});
else fs.copyFileSync(path.join(root,'crm.satlas'),file);
const original=storage.read(file);
async function test(reopen){
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
 const app=await _electron.launch({executablePath:path.join(root,'app','ServiceAtlas.exe'),args:['--atlas-test','--atlas-data='+path.join(root,'profile-'+run),file],env,timeout:80000});
 let page;
 try{
  await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1})});
  page=await app.firstWindow({timeout:30000});page.setDefaultTimeout(20000);
  await page.setViewportSize({width:1480,height:920});
  const dialog=page.getByRole('dialog',{name:'Модель проекта'}),box=dialog.locator('.registry');
  const btn=(name)=>box.getByRole('button',{name,exact:true});
  async function enter(){
   await page.getByRole('button',{name:'Импорт XLSX',exact:true}).click();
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
  if(reopen){
   await load(4);await btn('Без изменений · 1').waitFor();
   await load(6);await btn('Без изменений · 1').waitFor();
   console.log('Reopen + saved mapping + accepted binding OK');return;
  }
  await load(1);await btn('Новый · 2').waitFor();
  await btn('Отменить просмотр').click();assert.deepEqual(storage.read(file),original);
  await load(1);let p=await apply(2);
  assert.equal(p.hosts.length,blank?2:4);assert.equal(p.history.length,1);assert.equal(p.views.at(-1).placements.length,2);
  console.log('First import and preview cancellation OK');
  await load(2);await btn('Без изменений · 2').waitFor();assert.ok(await btn('Применить импорт · 0').isDisabled());
  await load(3);await btn('Изменено · 1').waitFor();p=await apply(1);
  assert.equal(p.hosts.length,blank?2:4);assert.equal(p.hosts[blank?0:2].address,'192.0.2.31');
  await btn('Отменить импорт').click();
  p=await save();assert.equal(p.hosts[blank?0:2].address,'192.0.2.21');
  await load(3);await apply(1);
  await load(4);await btn('Отсутствует · 1').waitFor();assert.equal(storage.read(file).hosts.length,blank?2:4);
  console.log('Idempotence, address, single undo, partial selection OK');
  await load(5);await btn('Ошибка · 4').waitFor();assert.match(await box.innerText(),/строка 4/);
  await load(6);await btn('Спорно · 1').waitFor();
  const choice=box.getByLabel('Решение для строки 2');
  await choice.selectOption({index:1});p=await apply(1);
  assert.equal(p.hosts.length,blank?2:4);assert.equal(p.sourceBindings.at(-1).entityKey,p.sourceBindings.find(b=>b.externalId==='501').entityKey);
  console.log('Bad cells, manual link, manual owner OK');
 }catch(e){if(page)console.log((await page.locator('body').innerText()).slice(-800));throw e}
 finally{await app.close()}
}
test(false).then(()=>test(true)).catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1})
