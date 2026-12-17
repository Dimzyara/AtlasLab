// In the isolated VM stage app/, crm.satlas (CRM provenance), books/ (A7 JSON) and node.exe next to this file.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const storage=require('./app/resources/app/electron/storage.cjs');
const {_electron}=require('../playwright-core');
const file=path.resolve('check-'+Date.now()+'.satlas');
fs.copyFileSync('crm.satlas',file);
const original=storage.read(file);
const manifest=JSON.parse(fs.readFileSync('books/03-naming.json','utf8'));
for(const [id,value] of Object.entries({badapi:{...manifest,api:2},operation:{...manifest,operation:'run'},extra:{...manifest,command:'test'},badrows:[{Код:'crm-api',Класс:'OK',Команда:'Team'},{Код:'absent',Класс:'Bad',Команда:'Team'}]}))fs.writeFileSync(id+'.json',JSON.stringify(value));
async function test(reopen){
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
 const app=await _electron.launch({executablePath:path.resolve('app','ServiceAtlas.exe'),args:['--atlas-test','--atlas-data='+file+'-profile-'+reopen,file],env,timeout:60000});
 let page;
 try{
  await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1})});
  page=await app.firstWindow({timeout:40000});page.setDefaultTimeout(20000);
  await page.setViewportSize({width:1480,height:920});
  const btn=name=>page.getByRole('button',{name,exact:true});
  await page.locator('.react-flow__node[data-id="sql"]').waitFor();
  await btn('Аналитика').click();await btn('Модули и профили').click();
  const panel=page.locator('.registry'),upload=async(f,index=0)=>panel.locator('input[type=file]').nth(index).setInputFiles(path.resolve(f+'.json'));
  const load=async(f,profile=false)=>{await upload('books/'+f);await btn(profile?'Использовать профиль':'Доверять и подключить').click()};
  const run=async()=>{await btn('Проверить данные').click();await panel.getByText('Предпросмотр · 1',{exact:true}).waitFor()};
  const save=async()=>{
    await btn('Принять весь пакет').click();
    await panel.getByText('Пакет принят.',{exact:false}).waitFor();
    const bar=page.locator('.workbench-save');
    await bar.getByRole('button').click();
    await bar.getByText('Проект сохранён',{exact:true}).waitFor();
    const saved=storage.read(file);
    assert.deepEqual(saved.decisions,original.decisions);assert.deepEqual(saved.objects,original.objects);assert.deepEqual(saved.views,original.views);
    return saved;
  };
  if(reopen){
    await panel.getByText(/Обновление недоступно/).first().waitFor();
    await panel.getByText('Класс сервиса · Сервис заявок',{exact:true}).waitFor();
    assert.equal(await btn('Проверить данные').count(),0);
    console.log('Reopen with empty device catalogue + preserved values OK');
    await btn('Помощник').click();
    const a=page.locator('.assistant.registry');
    await a.getByLabel('Вопрос',{exact:true}).fill('Найди Сервис заявок');
    await btn('Получить ответ').click();
    await a.getByText('Документация',{exact:true}).waitFor();
    assert.match(await a.locator('pre').textContent(),/registry v1/);
    await a.getByLabel('Вопрос',{exact:true}).fill('От чего зависит CRM?');
    await a.getByText('Локальная языковая модель · по запросу',{exact:true}).click();
    await btn('Предложить операцию с ИИ').click();
    await a.getByText(/Нет допустимого ответа/).waitFor();
    await a.getByLabel('Объект',{exact:true}).selectOption('crm-api');
    await btn('Получить ответ').click();
    await a.getByText('Документация',{exact:true}).waitFor();
    assert.match(await a.locator('pre').textContent(),/r:writes/);
    console.log('A7 history and local-only fallback OK');return;
  }
  for(const [f,pattern] of [['badapi',/Несовместимая/],['operation',/Операция запрещена/],['extra',/Лишние поля/]]){
    await upload(f);await panel.getByText(pattern).waitFor();
    assert.equal(await btn('Доверять и подключить').count(),0);
  }
  assert.deepEqual(storage.read(file),original);
  await load('01-sales',true);await load('03-naming');await run();
  await panel.getByText(/Клиентский сервис/).last().waitFor();
  await btn('Отменить просмотр').click();assert.deepEqual(storage.read(file),original);
  await load('02-platform',true);await run();
  await panel.getByText(/Внутренний API/).last().waitFor();
  const saved=await save();
  assert.equal(saved.observations.at(-2).value,'Внутренний API');
  console.log('Rejection, cancellation, profiles and classification OK');
  await load('04-naming-v2');await btn('Вернуть v1').click();
  await panel.getByText(/naming v1 · Подключён/).waitFor();
  await btn('Отключить').click();await panel.getByText(/Обновление недоступно/).first().waitFor();
  await btn('Подключить').click();
  await load('05-import');
  await panel.getByLabel('Профиль организации').selectOption('sales');
  async function registry(f){
   await upload(f,1);await panel.getByText(path.basename(f)+'.json',{exact:true}).waitFor();
   await panel.locator('input[type=datetime-local]').fill(new Date(Date.now()-60000).toISOString().slice(0,19));
  }
  await registry('badrows');await btn('Проверить данные').click();await panel.getByText(/Весь пакет отклонён/).waitFor();
  assert.deepEqual(storage.read(file),saved);
  await registry('books/06-data');await run();
  const after=await save();
  assert.equal(after.observations.length,original.observations.length+4);
  assert.deepEqual(after.fieldRules.find(x=>x.id==='a7.category').priority,['a7.registry','a7.naming']);
  await panel.getByText('Класс сервиса · Сервис заявок',{exact:true}).waitFor();
  await btn('Удалить с устройства').first().click();await btn('Удалить с устройства').click();
  assert.deepEqual(storage.read(file),after);
  console.log('Version rollback, disable, broken import, priority, provenance and removal OK');
 }catch(e){if(page)console.log((await page.locator('body').innerText()).slice(-900));throw e}
 finally{await app.close()}
}
test(false).then(()=>test(true)).catch(e=>{console.error(e.stack.slice(0,700));process.exitCode=1});
