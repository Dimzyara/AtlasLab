// Stage primary/, baseline.xlsx, old.satlas and playwright-core/ inside the VM.
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {_electron}=require('./playwright-core');
const root=path.resolve('start-'+Date.now());
const file=path.resolve('old.satlas');
async function run(mode){
 const profile=root+'-'+mode;
 if(mode==='restore'){
   const project=require('./primary/resources/app/electron/storage.cjs').read(file);
   fs.mkdirSync(profile);
   fs.writeFileSync(path.join(profile,'recovery.json'),JSON.stringify({version:1,savedAt:new Date().toISOString(),project,viewId:project.views[0].id,selection:''}));
 }
 const app=await _electron.launch({executablePath:path.resolve('primary/ServiceAtlas.exe'),args:['--disable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--atlas-test','--atlas-data='+profile,...(mode==='file'?[file]:[])],timeout:80000});
 let page;
 try{
  page=await app.firstWindow({timeout:50000});page.setDefaultTimeout(18000);
  page.on('pageerror',err=>console.error('Page error',err.message));
  const btn=name=>page.getByRole('button',{name});
  const editor=page.frameLocator('iframe[title="Редактор схем B15"]');
  const start=page.locator('.atlas-start');
  if(mode==='file'||mode==='restore'){
    if(mode==='restore')await btn('Восстановить').click();
    await editor.locator('#map [data-n]').first().waitFor();
    assert.equal(await start.count(),0);
    console.log('PASS',mode);return;
  }
  await btn('Загрузить выгрузку').waitFor();
  assert.equal(await page.locator('iframe').count(),0);
  assert.equal(await page.locator('.commandbar').count(),0);
  if(mode==='home'){
    await page.setViewportSize({width:1280,height:800});
    await page.waitForTimeout(700);
    const png=await app.evaluate(async({BrowserWindow})=>{
      const w=BrowserWindow.getAllWindows()[0];
      const image=await w.webContents.capturePage(undefined,{stayHidden:true,stayAwake:true});
      return image.toPNG().toString('base64');
    });fs.writeFileSync('start.png',Buffer.from(png,'base64'));
    await page.setViewportSize({width:1050,height:700});
    await page.waitForTimeout(600);
    assert(await start.evaluate(el=>el.scrollHeight<=el.clientHeight&&el.scrollWidth<=el.clientWidth));
    await app.evaluate(({dialog})=>{dialog.showOpenDialog=async()=>({canceled:true,filePaths:[]})});
    await btn('Открыть проект').click();
    await btn('Новый проект').click();await btn('Отмена').click();
    await btn('Посмотреть пример').click();await editor.locator('#map [data-n]').first().waitFor();
    await btn('На старт').click();await btn('Загрузить выгрузку').waitFor();
    console.log('PASS home, open cancel, new cancel, example, back');
    await btn('Новый проект').click();await page.getByLabel('Название проекта').fill('P2 Test');await btn('Создать проект').click();
    await page.getByText(/0 объектов · 0 связей/).first().waitFor();await editor.locator('#viewSelect').waitFor();assert.equal(await editor.locator('#map [data-n]').count(),0);
    console.log('PASS blank');return;
  }
  if(mode==='open'){
    await app.evaluate(({dialog},f)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[f]})},file);
    await btn('Открыть проект').click();await editor.locator('#map [data-n]').first().waitFor();console.log('PASS open');return;
  }
  await btn('Загрузить выгрузку').click();
  const box=page.locator('.registry');
  await box.locator('input[type=file]').setInputFiles(path.resolve('baseline.xlsx'));
  await btn('Сверить с проектом').click();await btn('Новый · 438').waitFor();
  await btn('Применить импорт · 438').click();
  await box.getByText('Последние изменения · 438').waitFor();
  const target=root+'.satlas';
  await app.evaluate(({dialog},filePath)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath})},target);
  await page.locator('.workbench-save button').click();
  await page.locator('.workbench-save').getByText('Проект сохранён',{exact:true}).waitFor();
  assert.equal(require('./primary/resources/app/electron/storage.cjs').read(target).objects.length,438);
  console.log('PASS import without demo');
 }catch(e){if(page)console.log((await page.locator('body').innerText()).slice(0,320));throw e}
 finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{})}
}
(async()=>{for(const m of process.argv.length>2?process.argv.slice(2):['home','import','file','restore','open'])await run(m)})().catch(e=>{console.error(e.stack.slice(0,1200));process.exitCode=1});
