// Stage app/, src/{auto-view,domain,provenance}.ts and this test beside node.exe in the offline VM.
const assert=require('node:assert/strict'),path=require('node:path');
const {_electron}=require('../playwright-core');
const storage=require('./app/resources/app/electron/storage.cjs');
require('node:module').registerHooks({resolve(spec,ctx,next){
 return next(spec.startsWith('./')&&ctx.parentURL?.endsWith('.ts')&&!spec.endsWith('.ts')?spec+'.ts':spec,ctx);
}});
const {initialSpec,projectGraph,generateView,structureLinks,compareEdges}=require('./src/auto-view.ts');
const {validate,removePlacement}=require('./src/domain.ts');
const object=(id,kind)=>({id,kind,name:id,description:'',summary:'',certainty:'confirmed',source:'Demo'});
const relation=(from,to)=>({id:from+to,from,to,name:from+' to '+to,description:'',certainty:'confirmed'});
const base={format:'service-atlas',version:1,name:'A5',objects:[object('CRM','system'),object('API','app'),object('DB','database'),{...object('VM','infrastructure'),hostId:'host'}],
 relations:[relation('CRM','API'),relation('API','DB'),{...relation('DB','CRM'),certainty:'hypothesis'}],
 hosts:[{id:'host',name:'VM',address:'192.0.2.11',description:'',environmentId:'test'}],environments:[{id:'test',name:'Test',description:''},{id:'other',name:'Other',description:''}],
 instances:[{id:'i',objectId:'API',name:'API-1',hostId:'host'}],views:[{id:'home',name:'Home',placements:[{objectId:'CRM',x:0,y:0}],relationIds:[]}],scenarios:[]};
validate(base);
const s=initialSpec('CRM');
const graph=projectGraph(base,s);
assert.equal(graph.nodes.length,4);assert.equal(graph.edges.length,3);
assert.equal(projectGraph(base,{...s,depth:8}).nodes.length,4);
assert.equal(projectGraph(base,{...s,depth:8,direction:'out'}).edges.length,3);
assert.ok(!projectGraph(base,{...s,environment:'other'}).nodes.includes('VM'));
assert.equal(projectGraph(base,{...s,certainty:'confirmed'}).edges.length,2);
assert.equal(projectGraph(base,{...s,depth:1,direction:'out'}).edges.length,1);
assert.equal(projectGraph(base,{...s,limit:2}).truncated,true);
for(const mode of ['apps','service','monitor','deployment','data'])assert.ok(projectGraph(base,{...s,mode}).nodes.length>1);
const make=(p,id)=>generateView(p,s,id,id);
let p=make(make(base,'one'),'two');validate(p);
const v=p.views[1];assert.equal(structureLinks(p,v)[0].label,'API-1');
v.placements[0]={objectId:'CRM',locked:true,x:671,y:812};
v.camera={x:70,y:20,zoom:1.5};v.edgeStyles={CRMAPI:{labelText:'Custom'}};
assert.deepEqual(make(p,'one'),p);
p.objects[0].name='Renamed';
assert.equal(p.views.filter(v=>v.placements.some(n=>n.objectId==='CRM')).length,3);
p=make(removePlacement(p,'one','DB'),'one');validate(p);
assert.ok(!p.views[1].placements.some(n=>n.objectId==='DB'));
assert.ok(p.views[2].placements.some(n=>n.objectId==='DB'));
assert.equal(p.views[1].placements[0].x,671);
assert.equal(p.views[1].camera.zoom,1.5);
assert.equal(p.views[1].edgeStyles.CRMAPI.labelText,'Custom');
assert.equal(compareEdges(base.relations,[{...base.relations[0],name:'New'},relation('API','CRM')]).length,4);
console.log('Cycle, filters, five modes, three views, lock, camera, label, exclusion and diff OK');
const file=path.resolve(Date.now()+'.satlas');
base.history=[{id:'v0',name:'Before',createdAt:new Date().toISOString(),payload:JSON.stringify({...base,relations:base.relations.slice(0,2)})}];
storage.write(file,base);
async function run(){
 const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
 const app=await _electron.launch({executablePath:path.resolve('app','ServiceAtlas.exe'),args:['--atlas-test','--atlas-data='+file+'-profile',file],env,timeout:60000});
 let page;
 try{
  await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1})});
  page=await app.firstWindow({timeout:40000});page.setDefaultTimeout(18000);
  await page.setViewportSize({width:1480,height:920});
  const btn=(name)=>page.getByRole('button',{name,exact:true});
  async function enter(){
   await page.locator('.library-tabs').getByRole('button',{name:'Проект',exact:true}).click();
   await btn('Автоматические схемы').first().click();
   await page.getByText('В выборке',{exact:false}).first().waitFor();
  }
  await enter();
  await page.getByText('Сравнить связи с версией').click();
  await page.getByLabel('Версия для сравнения').selectOption('v0');
  await page.getByText(/Добавлена ·/).waitFor();
  await btn('Создать схему').click();
  await page.locator('.react-flow__node[data-id="VM"]').waitFor();
  await page.keyboard.press('Control+s');
  await page.getByText('Проект сохранён',{exact:true}).first().waitFor();
  assert.equal(storage.read(file).views.at(-1).placements.length,4);
  const guide=page.locator('.react-flow__edge[data-id="guide-0"]');
  await guide.waitFor({state:'attached'});
  await guide.dispatchEvent('contextmenu',{bubbles:true});
  assert.equal(await page.getByText('Убрать выбранное со схемы · Delete',{exact:true}).count(),0);
  await enter();await btn('Обновить схему').click();
  await page.locator('.react-flow__node[data-id="DB"]').waitFor();
  await page.keyboard.press('Control+s');
  await page.getByText('Проект сохранён',{exact:true}).first().waitFor();
  const saved=storage.read(file);
  assert.equal(saved.views.length,2);assert.equal(saved.views[1].relationIds.length,3);
  assert.equal(saved.objects.length,4);
  await enter();
  await page.getByRole('button',{name:/DB → DB to CRM →/}).click();
  assert.equal(await page.getByLabel('Элемент исследования').inputValue(),'r:DBCRM');
  console.log('Guide and evidence navigation OK');
  console.log('Electron: comparison, creation, save, update and SQLite readback OK');
 }catch(e){if(page)console.log((await page.locator('body').innerText()).slice(-660));throw e}
 finally{await app.close()}
}
run().catch(e=>{console.error(e.stack.slice(0,600));process.exitCode=1});
