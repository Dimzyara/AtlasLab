// VM staging: primary/, playwright-core/, node.exe and impact.ts
const assert=require('node:assert/strict'),path=require('node:path');
const {_electron}=require('./playwright-core');
const storage=require('./primary/resources/app/electron/storage.cjs');
const {initial,simulate}=require('./impact.ts');
const objects=['CRM','SQL-01','SQL-02'].map(id=>({id,name:id,description:'',summary:'',source:'',kind:'app',certainty:'confirmed'}));
const placements=objects.map(({id},i)=>({objectId:id,x:i?480:40,y:i===2?350:40}));
const relation={id:'sql',from:'CRM',to:'SQL-01',name:'SQL',description:'CRM on SQL-01',certainty:'confirmed',properties:{dependency:'required'}};
const state=p=>simulate(p,{...initial(p),failed:['SQL-02']}).get('CRM').state;
async function run(shared){
 const file=path.resolve('p1-'+Date.now()+'.satlas');
 const views=(shared?['Main','Copy']:['Main']).map(id=>({id,name:id,placements,relationIds:['sql']}));
 storage.write(file,{format:'service-atlas',version:1,name:'P1',objects,relations:[relation],views,scenarios:[]});
 let app,page,f;
 async function open(){
   app=await _electron.launch({executablePath:path.resolve('primary/ServiceAtlas.exe'),args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--atlas-test','--atlas-data='+file+'-profile',file],timeout:60000});
   page=await app.firstWindow({timeout:45000});page.setDefaultTimeout(9500);
   await page.setViewportSize({width:1480,height:920});
   f=page.frameLocator('iframe[title="Редактор схем B15"]');
   await f.locator('.wireLabel').first().waitFor();await page.waitForTimeout(500);
 }
 const click=async selector=>{await f.locator(selector).first().click({force:true});await page.waitForTimeout(400)};
 const save=async()=>{await click('#save');await page.waitForTimeout(1150);return storage.read(file)};
 const current=p=>p.relations.find(r=>r.id===p.views[0].relationIds[0]);
 const close=()=>app.evaluate(({app})=>app.exit(0)).catch(()=>{});
 try{
   await open();await click('.wireLabel rect');
   if(process.argv.includes('--reserve')){
     const label=await f.locator('.wireLabel rect').first().boundingBox();
     const x=label.x+label.width/2,y=label.y+label.height/2;
     await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+55,y,{steps:6});await page.mouse.up();await page.waitForTimeout(500);
     const layout=await save();
     assert.ok(layout.views[0].edgeStyles.sql.labelPosition!==undefined);
     assert.deepEqual(initial(layout).rules,initial({relations:[relation]}).rules);
     await f.locator('#verb').selectOption('2');await click('#apply');await click('.wireLabel rect');
     assert.match(await f.locator('#ruleStatus').innerText(),/Резерв только на схеме/);
     assert.equal(initial(await save()).rules.length,0);
     console.log('PASS label and visual reserve');
     return;
   }
   const grip=await f.locator('[data-grip="b"]').first().boundingBox(),target=await f.locator('.node[aria-label="SQL-02"]').boundingBox();
   await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);await page.mouse.down();
   await page.mouse.move(target.x+target.width/2,target.y+target.height/2,{steps:10});await page.mouse.up();await page.waitForTimeout(500);
   const moved=await save();
   assert.equal(current(moved).to,'SQL-02');
   assert.equal(current(moved).certainty,'unknown');assert.equal(state(moved),0);
   if(shared)assert.deepEqual(moved.relations.find(r=>r.id===moved.views[1].relationIds[0]),relation);
   else assert.equal(JSON.parse(moved.history.at(-1).payload).relations[0].description,relation.description);
   console.log('Move OK, shared:',shared);
   await click('#undo');assert.equal(current(await save()).to,'SQL-01');
   await click('#redo');assert.equal(current(await save()).to,'SQL-02');
   await close();await open();await click('.wireLabel rect');
   assert.match(await f.locator('#ruleStatus').innerText(),/не участвует/);
   await click('#inspectRule');
   const panel=page.locator('#inspector-panel');
   await panel.getByLabel('Описание связи').fill('CRM on SQL-02');
   await panel.getByLabel('Достоверность').first().selectOption('confirmed');
   await panel.getByLabel('Обязательная зависимость').check();
   await panel.getByText('Применить к модели',{exact:true}).click();
   await page.waitForTimeout(650);
   assert.equal(state(await save()),3);
   console.log('PASS undo, redo, restart, explicit dependency, impact');
 }finally{if(app)await close()}
}
run(false).then(()=>process.argv.includes('--reserve')?undefined:run(true)).catch(e=>{console.error(e.message.slice(0,480),e.stack.split('\n').filter(l=>l.includes('vm-p1')).slice(-2));process.exitCode=1});
