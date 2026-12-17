// Isolated VM. Beside primary/, playwright-core/, P3-fixtures/ and old.satlas.
const {_electron}=require('./playwright-core'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const storage=require('./primary/resources/app/electron/storage.cjs');
const existing=process.argv.includes('--existing'),stamp=Date.now(),file=path.resolve('p2-'+stamp+'.satlas');
if(existing)fs.copyFileSync('old.satlas',file);
else storage.write(file,{format:'service-atlas',version:1,name:'P2',objects:[],relations:[],scenarios:[],views:[{id:'empty',name:'Empty',placements:[],relationIds:[]}]});
const orig=storage.read(file),ids=p=>p.objects.map(o=>o.id);
async function test(reopen){
 const app=await _electron.launch({executablePath:path.resolve('primary/ServiceAtlas.exe'),args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--atlas-test','--atlas-data='+file+'-profile',file],timeout:80000});
 let page,box;
 try{
  page=await app.firstWindow({timeout:50000});page.setDefaultTimeout(25000);page.on('pageerror',err=>console.log(err.message));
  await page.setViewportSize({width:1480,height:920});
  const visible=(root,text)=>root.getByText(text,{exact:true}).first().waitFor();
  await page.getByRole('button',{name:'Импорт XLSX',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Модель проекта'});
  box=dialog.locator('.registry');
  const btn=name=>box.getByRole('button',{name,exact:true});

  const start=Date.now();
  async function load(name,n){
   await box.locator('input[type=file]').setInputFiles(path.resolve('P3-fixtures',name+'.xlsx'));
   await visible(box,name+'.xlsx');
   const z=name==='monitor';
   if(z)await box.getByLabel('Тип данных').selectOption('zabbix');
   await box.getByLabel('Полнота выборки').selectOption('Полная');
   await box.getByLabel('Источник',{exact:true}).fill(z?'Zabbix pilot':'VMware pilot');
   await box.getByLabel('Область выборки').fill('CRM');
   await box.getByLabel('Наблюдение (UTC)').fill(new Date(stamp-(reopen?60000:120000)).toISOString().slice(0,19));
   await btn('Сверить с проектом').click();
   await visible(box,'Предпросмотр импорта');
   if(name==='placement'){
     const choice=box.getByLabel('Решение для строки 2');
     const value=await choice.locator('option[value^="link:"]').first().getAttribute('value');
     await choice.selectOption(value);
   }
   await btn('Применить импорт · '+n).click();
   await btn('Отменить импорт').waitFor();
  }
  if(!reopen){await load('monitor',1);await load('placement',2)}
  else await load('moved',1);
  await box.locator('summary').filter({hasText:'Сверка источников и размещение ВМ'}).click();
  await btn('Найдена в выборке · 1').waitFor();
  await btn('Не найдена в сопоставимой выборке · 1').waitFor();
  const bar=dialog.locator('.workbench-save');
  await bar.getByRole('button',{name:'Сохранить проект'}).click();
  await visible(bar,'Проект сохранён');
  const p=storage.read(file);
  assert.equal(p.objects.length,orig.objects.length+2);
  assert.deepEqual(p.views[0].placements,orig.views[0].placements);
  assert.deepEqual(p.scenarios,orig.scenarios);
  const vm=p.sourceBindings.find(b=>b.externalType==='vmware.vm'&&b.externalId.endsWith('000001'));
  assert.deepEqual(p.observations.filter(o=>o.bindingId===vm.id&&o.field==='hypervisor').map(o=>o.value),reopen?['HV-01','HV-02']:['HV-01']);
  if(reopen&&!existing){
   await dialog.getByRole('button',{name:'Автоматические схемы'}).click();
   await dialog.getByLabel('Начальный объект').selectOption({label:'CRM-PILOT'});
   await dialog.getByText(/На каком хосте работает ВМ/).click();
   await dialog.getByRole('button',{name:'Подтвердить зависимость'}).click();
   await dialog.getByText(/Подтверждены хосты · 1 из 1/).waitFor();
   await dialog.getByText(/Какое хранилище требуется ВМ/).click();
   await dialog.getByRole('button',{name:'Подтвердить зависимость'}).click();
   await dialog.getByText(/Хранилища · 1 из 1/).waitFor();
   await dialog.getByRole('button',{name:'Создать схему'}).click();
   console.log('placement UI OK');
  }
  console.log({existing,reopen,ms:Date.now()-start,objects:p.objects.length,relations:p.relations.length,bytes:fs.statSync(file).size,workingSetKiB:await app.evaluate(({app})=>app.getAppMetrics().reduce((s,x)=>s+x.memory.workingSetSize,0))});
 }catch(e){if(page)console.log((await page.locator('body').innerText()).slice(0,320));if(box)console.log((await box.innerText({timeout:1200}).catch(()=>'' )).slice(-850));throw e}
 finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{})}
}
test(false).then(()=>test(true)).catch(e=>{console.error(e.stack.slice(0,650));process.exitCode=1})
