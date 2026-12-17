// Test server bundle with an intercepted reader session. No live server is required.
const {chromium}=require('../playwright-core'),assert=require('node:assert/strict'),path=require('node:path');
const storage=require('./app/resources/app/electron/storage.cjs');

const id='00000000-0000-4000-8000-000000000008',origin='http://127.0.0.1:18080';
const p=storage.read('crm.satlas'),at=new Date().toISOString();
for(const [source,schema,keys] of [['vm-a8','atlas.vmware.v1',['vm01']],['mon-a8','atlas.zabbix.v1',[]]]){
 p.factSources.push({id:source,name:'Test '+source});
 p.factSnapshots.push({id:'s-'+source,sourceId:source,observedAt:at,importedAt:at,scope:'CRM',inventory:{schema,area:'CRM',keys,complete:true}});
}
p.sourceBindings.push({id:'b-vm01',sourceId:'vm-a8',externalType:'vmware.vm',externalId:'vm01',entityKey:'o:sql'});
storage.write('mock-reader.satlas',p);
async function run(){
 const browser=await chromium.launch({executablePath:'C:/Program Files/Service Atlas Web Tools/Chrome for Testing 157.0.8103.78/chrome-win64/chrome.exe'});
 const requests=[],errors=[];let page;
 try{
 page=await browser.newPage({viewport:{width:1366,height:840}});
 page.setDefaultTimeout(22000);page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200))});page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
  const file=u.pathname.slice(1)||'index.html';
  if(file.startsWith('api/')){
    requests.push(file);
    if(file==='api/session')return r.fulfill({json:{name:'Reader'}});
    if(file==='api/projects/'+id)return r.fulfill({json:{info:{id,name:p.name,role:'reader',revision:7,updatedAt:at},project:p}});
    return r.fulfill({status:403,json:{error:'No access'}});
  }
  if(file!=='index.html'&&!/^assets\/[A-Za-z0-9_.-]+$/.test(file))return r.abort();
  return r.fulfill({path:path.resolve('wwwroot',file)});
 });
 await page.goto(origin+'/?project='+id);
 const btn=name=>page.getByRole('button',{name,exact:true});
 await btn('Аналитика').click();await btn('Помощник').click();
 await btn('Каких ВМ нет в выборке мониторинга?').click();await btn('Получить ответ').click();
 const panel=page.locator('.assistant.registry');
 await panel.getByText(/Нет привязки в полной выборке/).first().waitFor();
 assert.match(await panel.locator('pre').textContent(),/версия 7/);
 assert.equal(await btn('Предложить операцию с ИИ').count(),0);
 await panel.getByLabel('Вопрос',{exact:true}).fill('Инцидент CRM API');await btn('Получить ответ').click();
 await panel.getByText(/Последняя успешная проверка/).waitFor();
 assert.equal(await btn('Просмотреть сеанс').count(),0);
 assert.equal(await page.locator('.workbench-save button').isDisabled(),true);
 assert.deepEqual(requests.sort(),['api/projects/'+id,'api/session']);
 assert.deepEqual(errors,[]);
 console.log('Chrome: simulated reader, one project, A4 coverage, revision and disabled writes OK');
 }catch(e){console.log(errors,requests,(await page.locator('body').innerText()).slice(0,380));throw e}finally{await browser.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1});
