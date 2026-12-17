import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire, registerHooks} from 'node:module';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {join} from 'node:path';
import {crmV1,crmFacts} from './crm-fixture.ts';
import {validate,PROJECT_MAX_BYTES, type Project} from '../src/domain.ts';

// The Vite sources use extensionless local imports. Resolve these in node:test only.
const hooks=registerHooks({resolve(id,ctx,next){
  return next(id.startsWith('./')&&!id.endsWith('.ts')?id+'.ts':id,ctx);
}});
const {sourceTarget,traceEntity,withProvenance,recordDecision}=await import('../src/provenance.ts');
const {snapshot,restoreVersion,compareModels,safeImport}=await import('../src/advanced-model.ts');
const {detailedChanges}=await import('../src/project-tools.ts');
const {inspect,importRows}=await import('../src/registry.ts');
hooks.deregister();
const require=createRequire(import.meta.url);
const storage=require('../electron/storage.cjs');
const generated=require('../electron/model.cjs');
const when=Date.parse('2026-12-15T10:00:00Z');
const sample=()=>withProvenance(crmV1(),crmFacts());
const owner=(p:Project)=>traceEntity(p,'o:sql',when).find(f=>f.rule.id==='owner')!;
function rejected(p:Project){
  assert.throws(()=>validate(p));
  assert.throws(()=>generated.validate(p));
  assert.throws(()=>safeImport(JSON.stringify(p)));
}

test('v1 остаётся без изменений. Два источника привязаны к одной карточке, её тёзка отделён',()=>{
  const base=crmV1(),before=JSON.stringify(base);
  const p=withProvenance(base,crmFacts());
  assert.equal(JSON.stringify(base),before);
  assert.equal(p.version,2);
  assert.equal(sourceTarget(p,'mon','host','101'),'o:sql');
  assert.equal(sourceTarget(p,'reg','host','101'),'o:sql');
  assert.equal(sourceTarget(p,'reg','dependency','101'),'r:writes');
  assert.equal(sourceTarget(p,'mon','host','102'),'o:test-sql');
  assert.equal(sourceTarget(p,'mon','host','SQL-01'),undefined);
  assert.equal(p.objects.filter(o=>o.hostId==='h1').length,1);
  assert.equal(p.instances![0].hostId,p.objects.find(o=>o.id==='sql')!.hostId);
  assert.equal(traceEntity(p,'o:test-sql',when)[0].value,'Выключен');
  assert.equal(traceEntity(p,'r:writes',when)[0].value,undefined);
  assert.equal(p.relations[0].certainty,'hypothesis');
});
test('История, приоритет поля, ручное решение и новая конфликтующая запись',()=>{
  const p=sample(),f=owner(p);
  assert.equal(f.value,'Команда CRM');
  assert.equal(f.preferred?.observation.value,'Сопровождение CRM');
  assert.ok(f.conflict);
  assert.equal(f.rows.find(r=>r.superseded)!.observation.id,'initial');
  assert.equal(traceEntity(p,'o:sql',Date.parse('2026-12-10T09:10:00Z'))[0].value,'Команда БД');
  const automatic={...p,decisions:[]};
  assert.equal(owner(automatic).value,'Сопровождение CRM');
  automatic.fieldRules![0].priority.reverse();
  assert.equal(owner(automatic).value,'Команда БД');
  assert.equal(owner(p).value,'Команда CRM');
  const next=recordDecision(p,{...p.decisions![0],id:'d2',value:'Команда сопровождения',basis:['later'],decidedAt:new Date(when).toISOString()});
  assert.equal(owner(next).history.length,2);
  assert.equal(owner(next).value,'Команда сопровождения');
  assert.equal(owner(p).history.length,1);
  assert.ok(detailedChanges(p,next).some(c=>c.category==='decisions'&&c.id==='d2'));
  assert.ok(compareModels(p,next).some(c=>c.category==='decisions'));
});
test('Давность независима от достоверности. Дата импорта не заменяет неизвестную дату наблюдения',()=>{
  const p=sample();
  const old=traceEntity(p,'o:sql',Date.parse('2026-12-17T09:00:00Z')).find(x=>x.rule.id==='monitoring')!;
  assert.equal(old.rows[0].freshness,'stale');
  assert.equal(old.rows[0].observation.certainty,'confirmed');
  assert.equal(old.value,undefined);
  p.factSnapshots![0].observedAt=null;
  validate(p);
  const row=traceEntity(p,'o:test-sql',when)[0];
  assert.equal(row.rows[0].freshness,'undated');
  assert.equal(row.value,undefined);
});
test('Равноправные источники с расхождением требуют решения. Удалённая карточка не оставляет ложную историю',()=>{
  const p=sample();p.decisions=[];p.fieldRules![0].priority=[];
  validate(p);
  assert.equal(owner(p).value,undefined);
  assert.ok(owner(p).conflict);
  const old=owner(p).rows.find(r=>r.observation.id==='initial')!;
  assert.ok(old.superseded);
  const next=structuredClone(p);
  next.sourceBindings![0].entityKey='o:missing';
  rejected(next);
});
test('Валидация ссылок, области источника, ключей, дат и решений',()=>{
  const invalid:((p:Project)=>void)[]=[
    p=>p.version=1,p=>delete p.fieldRules,p=>p.factSources!.pop(),p=>p.factSnapshots![0].observedAt='2026-02-31T09:00:00Z',
    p=>p.sourceBindings![0].entityKey='o:missing',p=>p.sourceBindings![2].externalId='101',
    p=>p.observations![0].snapshotId='r1',p=>p.observations![1].bindingId='missing',
    p=>p.decisions![0].basis=['test'],p=>p.decisions![0].basis=['later'],
    p=>p.sourceBindings![1].externalId=' 101 ',p=>p.fieldRules![0].priority=['unknown'],p=>p.fieldRules![0].ttlDays=0,
    p=>p.objects[2].hostId='h1',p=>p.decisions![0].reason=' ',p=>p.decisions![0].entityKey='o:test-sql'
  ];
  for(const change of invalid){const p=sample();change(p);rejected(p);}
});
test('SQLite, JSON, предыдущая версия, неизменность файла при ошибках и предел 64 МиБ',()=>{
  const dir=mkdtempSync(join(process.cwd(),'.test-db-'));
  try{
    const path=join(dir,'crm.satlas'),base=crmV1();
    storage.write(path,base);
    assert.deepEqual(storage.read(path),base);
    const old=readFileSync(path);
    const p=snapshot(withProvenance(storage.read(path),crmFacts()),'До правки');
    const changed={...p,name:'Проверка'};
    const file=join(dir,'new.satlas');
    storage.write(file,changed);
    assert.deepEqual(readFileSync(path),old);
    const opened=storage.read(file);
    assert.deepEqual(opened,changed);
    assert.deepEqual(safeImport(JSON.stringify(opened)),changed);
    assert.deepEqual(restoreVersion(opened,opened.history[0].id),p);
    const bytes=readFileSync(file);
    const invalid=sample();invalid.observations![0].bindingId='missing';
    assert.throws(()=>storage.write(file,invalid));
    const large={...p,name:'Я'.repeat(PROJECT_MAX_BYTES/2)};
    assert.throws(()=>storage.write(file,large),/64/);
    assert.deepEqual(readFileSync(file),bytes);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

import {readDiagram,applyDiagram} from '../src/diagram-model.ts';
test('P1: переназначение связи сохраняет старые источники в версии без переноса на новую пару',()=>{
  const p=sample(),view=p.views[0];
  const d=readDiagram(p,view.id),end=structuredClone(d);
  end.views[0].edges[0].b=p.objects.findIndex(o=>o.id==='test-sql');
  const q=applyDiagram(p,d,end).project;
  validate(q);generated.validate(q);
  assert.ok(p.sourceBindings!.some(b=>b.id==='rw'));
  assert.ok(!q.sourceBindings!.some(b=>b.id==='rw'));
  assert.ok(!q.observations!.some(o=>o.bindingId==='rw'));
  const restored=restoreVersion(q,q.history!.at(-1)!.id);
  assert.deepEqual(restored.sourceBindings,p.sourceBindings);
  assert.deepEqual(restored.observations,p.observations);
  assert.deepEqual(restored.relations,p.relations);
});

test('P2: повторная сверка защищает владельца, ручной адрес и ID существующей CRM',()=>{
  const p=sample(),source=p.factSources!.find(s=>s.id==='mon')!;
  const host=p.hosts!.find(h=>h.id===p.objects.find(o=>o.id==='sql')!.hostId)!;
  const cols={key:'ID',name:'Хост',owner:'Команда',address:'Адрес'};
  const sheet={name:'Хосты',headers:Object.values(cols),rows:[
    {line:2,cells:['101',host.name,'Новый владелец','192.0.2.98'],invalid:[]}
  ]};
  const at='2026-12-15T12:00:00Z';
  const review=(q:Project)=>inspect(q,sheet,cols,source.id,at);
  const first=review(p);
  assert.equal(first[0].changes.find(c=>c.field==='owner')?.manual,'Команда CRM');
  const q=importRows(p,first,{2:'accept'},source,'CRM',at,sheet.name);
  assert.equal(owner(q).value,'Команда CRM');
  assert.equal(review(q)[0].status,'Без изменений');
  assert.equal(review(q)[1].status,'Отсутствует');
  q.hosts!.find(h=>h.id===host.id)!.address='192.0.2.99';
  sheet.rows[0].cells[3]='192.0.2.100';
  const second=review(q);
  assert.equal(second[0].changes[0].manual,'192.0.2.99');
  const after=importRows(q,second,{2:'accept'},source,'CRM',at,sheet.name);
  assert.equal(after.hosts!.find(h=>h.id===host.id)!.address,'192.0.2.99');
  assert.deepEqual(after.objects.map(o=>o.id),p.objects.map(o=>o.id));
  assert.deepEqual(after.decisions,p.decisions);
  assert.equal(review(after)[0].status,'Без изменений');
});
