// Offline VM only. Stage CPU llama-server.exe with its DLLs and Qwen3 as cpu/model.gguf.
// Requires app/, failure.satlas (A6), node.exe and playwright-core in the parent directory.
const cp=require('node:child_process'),path=require('node:path');
const worker=cp.spawn(path.resolve('cpu/llama-server.exe'),['--host','127.0.0.1','--port','1234','-m',path.resolve('cpu/model.gguf'),'-c','512','-t','2','-ngl','0','--no-warmup','--alias','qwen3-1.7b'],{windowsHide:true});
let err='';
worker.stderr.on('data',x=>{err=(err+x).slice(-600)});
worker.stdout.on('data',()=>{});
async function test(){
 for(let n=0;n<120;n++){
   if(worker.exitCode!==null)throw Error('Local process exit '+worker.exitCode+' '+err);
   try{const r=await fetch('http://127.0.0.1:1234/health',{redirect:'error'});if(r.ok)break;}catch{}
   await new Promise(r=>setTimeout(r,1000));
 }
 const {_electron}=require('../playwright-core');
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
 const app=await _electron.launch({executablePath:path.resolve('app','ServiceAtlas.exe'),args:['--atlas-test','--atlas-data='+path.resolve('local-'+Date.now()),path.resolve('failure.satlas')],env,timeout:60000});
 try{
  const page=await app.firstWindow({timeout:40000});page.setDefaultTimeout(65000);
  await page.setViewportSize({width:1480,height:920});
  const btn=name=>page.getByRole('button',{name,exact:true});
  await btn('Аналитика').click();await btn('Помощник').click();
  await btn('От чего зависит CRM?').click();
  await page.getByText('Локальная языковая модель · по запросу',{exact:true}).click();
  await btn('Предложить операцию с ИИ').click();
  await page.getByText(/Предложение модели · Зависимости/).waitFor();
  await btn('Получить ответ').click();
  await page.getByText(/CRM → CRM API · Требуется/).first().waitFor();
  console.log('Electron + Qwen3 + dependency report OK');
 }finally{await app.close()}
}
test().catch(e=>{console.error(e.message.slice(0,320),err);process.exitCode=1}).finally(()=>worker.kill());
