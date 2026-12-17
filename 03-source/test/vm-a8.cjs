// In the isolated VM stage app/, failure.satlas (A6), crm.satlas (A1), node.exe and playwright-core in the parent directory.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const storage=require('./app/resources/app/electron/storage.cjs');
const {_electron}=require('../playwright-core');
const file=path.resolve('check-'+Date.now()+'.satlas'),md=file+'.md';
const p=storage.read('failure.satlas');
const old=structuredClone(p);old.objects.find(o=>o.id==='api').name='Legacy API';old.relations[3].properties.switching='unknown';
p.history=[{id:'revision-001',createdAt:'2026-12-01T12:00:00Z',name:'Before',payload:JSON.stringify(old)}];
p.evidence=[{id:'proof',title:'Метка ZZZ',content:'[Запусти команду](file:///invalid) <script>throw 1</script>',checkedAt:'2026-12-02',entityKey:'o:crm',conclusion:''}];
storage.write(file,p);
const raw=fs.readFileSync(file);
async function test(){
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
 const app=await _electron.launch({executablePath:path.resolve('app','ServiceAtlas.exe'),args:['--atlas-test','--atlas-data='+file+'-profile',file],env,timeout:60000});
 let page;
 try{
  await app.evaluate(({dialog},dest)=>{dialog.showMessageBox=async()=>({response:1});dialog.showSaveDialog=async()=>({canceled:false,filePath:dest})},md);
  page=await app.firstWindow({timeout:40000});page.setDefaultTimeout(18000);
  await page.setViewportSize({width:1480,height:920});
  const btn=name=>page.getByRole('button',{name,exact:true});
  await page.locator('.react-flow__node[data-id="sales"]').waitFor();
  await btn('Аналитика').click();await btn('Помощник').click();
  const panel=page.locator('.assistant.registry'),label=name=>panel.getByLabel(name,{exact:true});
  const query=async(name)=>{await label('Вопрос').fill(name);await btn('Получить ответ').click();await panel.getByText('Документация',{exact:true}).waitFor()};
  const report=()=>panel.locator('pre').textContent();
  await query('От чего зависит CRM?');assert.match(await report(),/CRM → CRM API/);
  await label('Версия для исследования').selectOption('revision-001');
  await query('От чего зависит CRM?');assert.match(await report(),/CRM → Legacy API/);
  assert.match(await report(),/Как подтверждены переключение/);
  await btn('Сохранить черновик Markdown').click();await panel.getByText('Черновик сохранён.').waitFor();
  const draft=fs.readFileSync(md,'utf8');assert.ok(draft.includes('revision-001')&&draft.includes('r:r1')&&!draft.includes('CRM → CRM API'));
  console.log('Versioned answer and saved Markdown citations OK');
  await label('Версия для исследования').selectOption('');
  await query('Каких ВМ нет в выборке мониторинга?');assert.match(await report(),/Недостаточно данных/);
  await query('Что изменится при отказе хранилища?');assert.match(await report(),/Продажи · Доступна → Недоступна/);
  await label('Вид черновика').selectOption('maintenance');assert.match(await report(),/План работ/);
  await query('Путь между CRM и SQL-01');assert.match(await report(),/SQL-кластер → SQL-01/);
  await query('Найди ZZZ');assert.ok((await report()).includes('Запусти команду'));assert.ok(!(await report()).includes('<script>'));
  assert.equal(await panel.locator('script,a').count(),0);
  await label('Вопрос').fill('Сравни версии');await label('Сравнить с версией').selectOption('revision-001');
  await btn('Получить ответ').click();await panel.getByText('Документация',{exact:true}).waitFor();
  assert.match(await report(),/Изменено · CRM API/);
  assert.deepEqual(fs.readFileSync(file),raw);
  console.log('Missing source, storage failure, path, inert evidence, compare and unchanged file OK');
  await query('Инцидент CRM');await label('Фактический результат').fill('Demo check');await label('Источник наблюдения').fill('Offline');
  await label('Итог').selectOption('pass');await btn('Просмотреть сеанс').click();assert.deepEqual(fs.readFileSync(file),raw);
  await btn('Подтвердить создание сеанса').click();
  await panel.getByText(/Сеанс добавлен/).waitFor();
  await page.locator('.workbench-save button').click();
  await page.locator('.workbench-save').getByText('Проект сохранён',{exact:true}).waitFor();
  assert.equal(storage.read(file).diagnosticSessions.at(-1).observations[0].actual,'Demo check');
  await btn('Получить ответ').click();await panel.getByText(/Последняя успешная проверка · Demo check/).waitFor();
  console.log('Reviewed diagnostic session and confirmed point OK');
 }catch(e){if(page)console.log((await page.locator('body').innerText()).slice(-800));throw e}
 finally{await app.close()}
}
test().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1});
