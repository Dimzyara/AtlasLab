const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const {demo,saveScenario}=require('./app/resources/app/electron/model.cjs');const storage=require('./app/resources/app/electron/storage.cjs');
const p=demo();const s={id:'custom',viewId:'service',name:'Мой процесс',steps:[{id:'custom-step',name:'Проверка',description:'',objectId:'queue',paths:[{id:'a',name:'Да',steps:[{id:'a1',name:'Обработка',description:'',relationId:'dequeue'}]},{id:'b',name:'Нет',steps:[{id:'b1',name:'Ожидание',description:'',objectId:'queue'}]}]}]};
const names=[];const check=(name,fn)=>{fn();names.push(name);};
check('Пустой сценарий отвергается',()=>assert.throws(()=>saveScenario(p,{...s,steps:[]})));
check('Связь с другой схемы отвергается',()=>assert.throws(()=>saveScenario(p,{...s,steps:[{id:'bad',name:'Ошибка',description:'',relationId:'join'}]})));
check('Пустая ветвь отвергается',()=>{const x=structuredClone(s);x.steps[0].paths[0].steps=[];assert.throws(()=>saveScenario(p,x));});
check('Редактирование сохраняет идентификатор сценария без копий',()=>{const next=saveScenario(saveScenario(p,s),{...s,name:'Новое имя'});assert.equal(next.scenarios.filter(x=>x.id==='custom').length,1);assert.equal(next.scenarios.find(x=>x.id==='custom').name,'Новое имя');});
check('Обе новые ветви сохраняются в SQLite',()=>{const file=path.join(__dirname,'scenario-unit.satlas');const next=saveScenario(p,s);storage.write(file,next);assert.deepEqual(storage.read(file).scenarios,JSON.parse(JSON.stringify(next.scenarios)));});
fs.writeFileSync(path.join(__dirname,'scenario-unit-results.json'),JSON.stringify({passed:names},null,2));
