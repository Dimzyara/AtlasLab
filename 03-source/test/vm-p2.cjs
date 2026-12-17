// Isolated VM. Beside primary/, playwright-core/, P2-fixtures/ and crm.satlas.
const {_electron}=require('./playwright-core'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const storage=require('./primary/resources/app/electron/storage.cjs');
const existing=process.argv.includes('--existing'),stamp=Date.now(),file=path.resolve('p2-'+stamp+'.satlas');
if(existing)fs.copyFileSync('crm.satlas',file);
else storage.write(file,{format:'service-atlas',version:1,name:'P2',objects:[],relations:[],scenarios:[],views:[{id:'empty',name:'Empty',placements:[],relationIds:[]}]});
const orig=storage.read(file),ids=p=>p.objects.map(o=>o.id);
async function test(reopen){
 const app=await _electron.launch({executablePath:path.resolve('primary/ServiceAtlas.exe'),args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--atlas-test','--atlas-data='+file+'-profile',file],timeout:80000});
 let page,box;
 try{
  page=await app.firstWindow({timeout:50000});page.setDefaultTimeout(22000);
  await page.setViewportSize({width:1480,height:920});
  const visible=(root,text)=>root.getByText(text,{exact:true}).first().waitFor();
  await page.getByRole('button',{name:'Импорт XLSX',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Модель проекта'});
  box=dialog.locator('.registry');
  const btn=name=>box.getByRole('button',{name,exact:true});
  async function load(name){
    await box.locator('input[type=file]').setInputFiles(path.resolve('P2-fixtures',name+'.xlsx'));
    await visible(box,name+'.xlsx');
    await btn('Сверить с проектом').click();
    await visible(box,'Предпросмотр импорта');
  }
  async function save(){
    const bar=dialog.locator('.workbench-save');
    await bar.getByRole('button',{name:'Сохранить проект'}).click();
    await visible(bar,'Проект сохранён');
    const p=storage.read(file);
    assert.deepEqual(p.decisions,orig.decisions||[]);
    assert.deepEqual(p.scenarios,orig.scenarios);
    assert.deepEqual(p.views[0].placements,orig.views[0].placements);
    return p;
  }
  async function apply(n){
    await btn('Применить импорт · '+n).click();
    await btn('Отменить импорт').waitFor();
    await visible(box,'Последние изменения · '+n);
    return save();
  }
  if(!reopen){
    await load('baseline');await btn('Новый · 438').waitFor();
    await btn('Отменить просмотр').click();assert.deepEqual(storage.read(file),orig);
    const start=Date.now();await load('baseline');
    const p=await apply(438);
    console.log('first through save ms',Date.now()-start,'manual row decisions 0');
    assert.equal(p.objects.length,orig.objects.length+438);
    assert.equal(p.factSnapshots.at(-1).observedAt,new Date(Math.round((46303.91706847837-25569)*86400)*1000).toISOString());
    assert.equal(p.sourceBindings.filter(b=>b.sourceId===p.factSources.at(-1).id).length,438);
    return;
  }
  const before=storage.read(file);
  await visible(box,'Последние изменения · 438');
  const start=Date.now();await load('baseline');await btn('Без изменений · 438').waitFor();
  assert.ok(await btn('Применить импорт · 0').isDisabled());
  console.log('repeat to preview ms',Date.now()-start,'manual row decisions 0');
  await load('changed');await btn('Изменено · 1').waitFor();
  let q=await apply(1);
  assert.deepEqual(ids(q),ids(before));
  assert.equal(q.hosts.filter(h=>h.address==='198.51.100.55').length,1);
  await btn('Отменить импорт').click();
  assert.deepEqual(await save(),before);
  await load('changed');await apply(1);
  await load('partial');await btn('Отсутствует · 1').waitFor();await btn('Без изменений · 437').waitFor();
  assert.equal(storage.read(file).objects.length,before.objects.length);
  await load('bad');await btn('Ошибка · 1').click();
  assert.match(await box.innerText(),/строка 4 · Нужны ID/);
  await btn('Отменить просмотр').click();
  await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();
  await page.getByRole('button',{name:'Импорт XLSX',exact:true}).click();
  const recent=box.getByRole('region',{name:'Последние изменения'});
  assert.match(await recent.innerText(),/Хосты, строка 2/);
  await recent.getByText('Данные источника · 1').click();
  assert.match(await recent.innerText(),/→ 198\.51\.100\.55/);
  await recent.getByText('node-001',{exact:true}).click();

  await page.locator('#inspector-panel input[aria-label="Название объекта"]').waitFor();
  assert.equal(await page.locator('#inspector-panel input[aria-label="Название объекта"]').inputValue(),'node-001');
  console.log('PASS',existing?'existing':'blank');
 }catch(e){if(box)console.log((await box.innerText({timeout:1200}).catch(()=>'' )).slice(0,440));throw e}
 finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{})}
}
test(false).then(()=>test(true)).catch(e=>{console.error(e.stack.slice(0,650));process.exitCode=1})
