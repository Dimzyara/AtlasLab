// Run from the VM staging directory beside primary/, old.satlas and playwright-core/.
const assert=require('node:assert/strict'),path=require('node:path');
const {_electron}=require('./playwright-core');
const storage=require('./primary/resources/app/electron/storage.cjs');
const file=path.resolve('qa-'+Date.now()+'.satlas');
const p=storage.read('old.satlas');
const old=p.views[0],rid=old.relationIds[0],rel=p.relations.find(r=>r.id===rid);
const pair=[rel.from,rel.to].map((objectId,i)=>({objectId,x:50+i*450,y:140}));
p.views.unshift(...['A','B'].map(id=>({id:'qa'+id,name:'QA '+id,placements:pair,relationIds:[rid]})));
p.passport={purpose:'',owners:'',scope:'',notes:'',...p.passport,homeViewId:'qaA'};
storage.write(file,p);
(async()=>{
 const launch=()=>_electron.launch({executablePath:path.resolve('primary/ServiceAtlas.exe'),args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--atlas-test','--atlas-data='+file+'-profile',file],timeout:60000});
 let app=await launch(),page,f;
 try{
  page=await app.firstWindow({timeout:45000});page.setDefaultTimeout(11000);
  page.on('pageerror',e=>console.log('ERROR',e.message,e.stack?.slice(0,200)));
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,180))});
  
  await page.setViewportSize({width:1480,height:920});
  const open=async()=>{
    f=page.frameLocator('iframe[title="Редактор схем B15"]');
    await f.locator('#viewSelect option').first().waitFor({state:'attached'});
    await f.locator('#viewSelect').selectOption({label:'QA A'});await page.waitForTimeout(500);
  };
  await open();
  const loc=s=>f.locator(s),click=s=>loc(s).first().click({force:true});
  await page.screenshot({path:'screen.png'});console.log('OPEN',await loc('#count').innerText());
  await click('.wireLabel');
  await loc('#direction').selectOption('both');
  await loc('#protocol').selectOption({label:'HTTPS'});
  await loc('#port').fill('443');
  await loc('#purpose').fill('QA link');
  await click('#apply');
  await page.waitForTimeout(300);await click('#undo');await page.waitForTimeout(300);await click('#redo');await page.waitForTimeout(300);
  console.log('edge ok');
  await click('#groups');await click('#devices');await page.waitForTimeout(500);
  await loc('#map [data-n]').first().click({force:true});
  await click('#isolate');await loc('#focusDepth').selectOption('2');await loc('#focusDepth').selectOption('all');await click('#backView');await page.waitForTimeout(500);
  console.log('navigation ok');
  await click('.wireLabel rect');await page.waitForTimeout(500);
  async function drag(sel,dx,dy){
    const box=await loc(sel).first().boundingBox();assert(box);
    const x=box.x+box.width/2,y=box.y+box.height/2;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:5});await page.mouse.up();
    await page.waitForTimeout(250);
  }
  await drag('.wireLabel rect',76,0);
  assert(await loc('#resetLabel').isVisible());
  await drag('.edgeHandle:visible:not([data-grip="a"]):not([data-grip="b"])',0,70);
  assert(await loc('#autoRoute').isEnabled());
  console.log('drag ok');
  await loc('#map [data-n]').first().click({button:'right',force:true});
  await f.getByText('Закрепить объект',{exact:true}).click();
  await loc('#map [data-n]').first().click({force:true});
  await loc('#map [data-n]').last().click({force:true,modifiers:['Control']});
  await page.keyboard.press('Control+g');
  await loc('#areaName').fill('QA area');await loc('#areaName').press('Enter');
  console.log('area ok');
  await click('#arrange');await loc('#arrangeMode').selectOption('flowY');await click('#applyArrange');
  await click('#newView');await loc('#viewName').fill('QA C');await loc('#viewName').press('Enter');
  await click('#emptyExisting');await click('#catalogResults button');await click('#quickCreate');await loc('#palette').waitFor({state:'hidden'});
  await click('#add');await loc('#name').fill('QA New');await click('#submit');await loc('#map').focus();
  await page.keyboard.press('Control+d');await page.waitForTimeout(300);
  console.log('fragment',await loc('#count').innerText());
  await page.keyboard.press('Control+z');await page.waitForTimeout(450);assert.match(await loc('#count').innerText(),/2/);
  await page.keyboard.press('Control+y');await page.waitForTimeout(450);assert.match(await loc('#count').innerText(),/3/);
  await page.keyboard.press('Control+s');for(let i=0;i<30&&!storage.read(file).views[0].areas;i++)await page.waitForTimeout(300);
  const saved=storage.read(file);
  const a=saved.views.find(v=>v.id==='qaA'),b=saved.views.find(v=>v.id==='qaB');
  console.log('saved',a.areas?.length,a.placements[0].locked,saved.relations.find(r=>r.id===rid).details);
  assert.equal(typeof a.edgeStyles[rid].labelPosition,'number');assert(!b.edgeStyles?.[rid]?.labelPosition);
  assert.equal(a.areas[0].name,'QA area');assert(a.placements[0].locked);assert(!b.placements[0].locked);
  assert.equal(saved.relations.find(r=>r.id===rid).details.port,443);
  assert.deepEqual(saved.scenarios,p.scenarios);
  assert.equal(saved.views.at(-1).placements.length,3);assert.equal(saved.objects.length,p.objects.length+2);
  await app.evaluate(({app})=>app.exit(0)).catch(()=>{});
  app=await launch();page=await app.firstWindow({timeout:45000});page.setDefaultTimeout(9000);
  await open();await loc('#viewSelect').selectOption({label:'QA B'});await page.waitForTimeout(500);
  await click('.wireLabel');assert.equal(await loc('#direction').inputValue(),'both');
  await page.getByRole('button',{name:'Карточки',exact:true}).click();await page.locator('iframe').waitFor({state:'detached'});
  await page.getByRole('button',{name:'К B15',exact:true}).click();await open();
  await loc('#viewSelect').selectOption({label:'QA C'});await page.waitForTimeout(500);
  await click('#map [data-n]');await click('#connect');await click('#results button');
  await loc('#protocol').selectOption({label:'Доставка'});await click('#apply');await page.waitForTimeout(400);
  await loc('#purpose').fill('События');await click('#apply');await page.waitForTimeout(350);
  await click('#save');await page.waitForTimeout(1800);
  const updated=storage.read(file);
  assert.equal(updated.relations.length,p.relations.length+1);
  assert.equal(updated.relations.at(-1).details.action,'Доставка');
  assert.equal(updated.relations.at(-1).details.purpose,'События');
  console.log('New relation updated without duplication');
  await page.setViewportSize({width:1100,height:720});await page.waitForTimeout(800);
  await page.screenshot({path:'screen.png'});
  console.log('PASS');
 }catch(e){console.log('FAIL',e.message.slice(0,450),e.stack.split('\n').at(-1));if(page)console.log((await page.locator('body').innerText()).slice(0,220));if(f)console.log(await f.locator('body').innerText({timeout:800}).then(x=>x.slice(-330)).catch(()=>''));process.exitCode=1}
 finally{await app.evaluate(({app})=>app.exit(0)).catch(()=>{});}
})().catch(e=>{console.log(e.message);process.exitCode=1})
