import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {validate,type Project} from '../src/domain.ts';
const hook=registerHooks({resolve(id,ctx,next){return next(id.startsWith('./')&&!id.endsWith('.ts')?id+'.ts':id,ctx)}});
const {inspect,importRows}=await import('../src/registry.ts');
const {moveBinding,compareVMs}=await import('../src/inventory-match.ts');
const {confirmResource,initialSpec,generateView}=await import('../src/auto-view.ts');
const {simulate,initial,missingRules,vmPlacement,planned}=await import('../src/impact.ts');
hook.deregister();
const now=Date.now()-60000;
const at=new Date(now).toISOString();
function inventory(){
 const base:Project={format:'service-atlas',version:1,name:'Pilot',objects:[],views:[{id:'home',name:'Pilot',placements:[],relationIds:[]}],scenarios:[],relations:[]};
 const headers=['ID','Name','IP','Host','Environment'];
 const map={key:'ID',name:'Name',address:'IP',hypervisor:'Host',environment:'Environment'};
 const sheet=(data:string[][])=>({name:'Inventory',headers,rows:data.map((cells,i)=>({line:i+2,cells,invalid:[]}))});
 const z=inspect(base,sheet([['1','CRM','192.0.2.1','','prod']]),map,'z',at);
 const p=importRows(base,z,{2:'accept'},{id:'z',name:'Zabbix'},'CRM',at,'Hosts','host',{area:'CRM',keys:['1'],schema:'atlas.zabbix.v1',complete:true});
 const rows=[['CRM','192.0.2.1','host1','prod'],['CRM','192.0.2.1','host2','test'],['OTHER','192.0.2.2','host1','prod']].map((r,i)=>['00000000-0000-0000-0000-00000000000'+i,...r]);
 const review=(q:Project)=>inspect(q,sheet(rows),map,'v',at,'vmware.vm');
 const apply=(q:Project)=>importRows(q,review(q),{2:'link:'+p.objects[0].id,3:'create',4:'accept'},{id:'v',name:'VMware'},'CRM',at,'vInfo','vmware.vm',{area:'CRM',keys:rows.map(r=>r[0]),schema:'atlas.vmware.v1',complete:true});
 return {p,review,apply,rows};
}
test('P3: ручная сверка, область и давность, перенос, разделение',()=>{
 const {p,review,apply,rows}=inventory();
 assert.deepEqual(review(p).map(r=>r.status),['Спорно','Спорно','Новый']);
 assert.equal(review(p)[1].candidates.length,0);
 const q=apply(p);
 assert.equal(q.objects.length,3);
 assert.ok(review(q).every(r=>r.status==='Без изменений'));
 const result=compareVMs(q,'z',now);
 assert.deepEqual(result.map(r=>r.state),['Найдена в выборке','Не найдена в сопоставимой выборке','Не найдена в сопоставимой выборке']);
 assert.equal(result[0].hostLine,'Hosts, строка 2');
 assert.equal(result[0].vmLine,'vInfo, строка 2');
 for(const patch of [{area:'other'},{complete:false},{unknown:true}]){
   const b=structuredClone(q);Object.assign(b.factSnapshots![0].inventory!,patch);
   assert.equal(compareVMs(b,'z',now)[2].state,'Сравнение невозможно');
 }
 assert.ok(compareVMs(q,'z',now+8*86400000).every(r=>r.state==='Сравнение невозможно'));
 rows[0][3]='host2';
 const moved=apply(q);validate(moved);
 assert.deepEqual(moved.objects.map(x=>x.id),q.objects.map(x=>x.id));
 assert.deepEqual(moved.observations!.filter(o=>o.bindingId===result[0].id&&o.field==='hypervisor').map(o=>o.value),['host1','host2']);
 const split=moveBinding(moved,result[0].id,'');
 assert.equal(split.objects.length,4);assert.equal(compareVMs(split,'z',now)[0].host,undefined);
});

test('P4: два вида, закрепление, пересмотр размещения после переноса',()=>{
 const {p,apply,rows}=inventory();
 let q=apply(p);
 const vm=q.objects[0].id,b=compareVMs(q,'z',now)[0].id;
 q=confirmResource(q,vm,'hypervisor','','host1','vInfo 2',b);
 const host=q.objects.at(-1)!.id;
 q=confirmResource(q,vm,'datastore','','storage','manual',b);
 const storage=q.objects.at(-1)!.id;
 const without=structuredClone(q);
 without.relations=without.relations.filter(r=>r.to!==storage);
 const lost={...initial(without),failed:[storage]};
 assert.equal(simulate(without,lost).get(vm)?.state,2);
 assert.match(simulate(without,lost).get(vm)!.reason,/хранилище/);
 assert.equal(simulate(q,{...initial(q),failed:[storage]}).get(vm)?.state,3);
 const spec=initialSpec(vm);
 q=generateView(q,spec,'one','Сервис');
 q=generateView(q,{...spec,mode:'deployment'},'two','Размещение');
 for(const v of q.views.filter(x=>x.auto))assert.ok(v.placements.some(x=>x.objectId===vm));
 Object.assign(q.views.find(x=>x.id==='one')!.placements.find(x=>x.objectId===vm)!,{locked:true,x:515});
 assert.equal(simulate(q,{...initial(q),failed:[host]}).get(vm)?.state,3);
 rows[0][3]='host2';
 q=generateView(apply(q),spec,'one','Сервис');
 validate(q);
 assert.equal(q.views.find(x=>x.id==='one')!.placements.find(x=>x.objectId===vm)?.x,515);
 assert.equal(vmPlacement(q).get(vm)?.host,false);
 assert.equal(vmPlacement(q).get(vm)?.storage,true);
 assert.equal(q.views.find(x=>x.id==='one')!.relationIds.length,1);
 const e={...initial(q),failed:[host]};
 assert.deepEqual(missingRules(e),[host]);
 assert.equal(simulate(q,e).get(vm)?.state,2);
});
test('P5: CRM, резерв, хранилище, вариант переноса и неизвестное переключение',()=>{
const items=[
 ['sales','Продажи','function','Команда продаж'],['crm','CRM','system','Команда CRM'],['api','CRM API','app','Команда CRM'],
 ['cluster','SQL-кластер','database','Команда БД'],['sql1','SQL-01'],['sql2','SQL-02'],['hv1','HV-01'],['hv2','HV-02'],['store','STORAGE-01'],['alt','STORAGE-02']
];
const objects=items.map(([id,name,kind='infrastructure',owner='Инфраструктура'])=>({id,name,kind,properties:{owner},summary:id==='alt'?'Вариант для плана':owner,description:'',certainty:'confirmed',source:'Учебный пример'}));
const pairs=[['sales','crm'],['crm','api'],['api','cluster'],['cluster','sql1'],['cluster','sql2'],['sql1','hv1'],['sql1','store'],['sql2','hv2'],['sql2','store']];
const relations=pairs.map(([from,to],i)=>({id:'r'+i,from,to,name:from==='cluster'?'Один из двух':to.startsWith('hv')?'Размещён на':'Требуется',certainty:'confirmed',description:'Учебная модель · '+objects.find(x=>x.id===to).name,properties:{dependency:'required',checkedAt:'2026-12-15',...(from==='cluster'?{group:'db',switching:'yes',capacity:'yes'}:{})}}));
const coords=[[0,220],[340,220],[680,220],[1020,220],[1360,50],[1360,390],[1740,0],[1740,440],[1740,220],[2100,220]];
const placements=objects.map(({id},i)=>({objectId:id,x:coords[i][0],y:coords[i][1]}));
const p:Project={format:'service-atlas',version:1,name:'CRM · Моделирование отказов',objects,relations,scenarios:[],views:[
 {id:'service',name:'Продажи и CRM',purpose:'context',placements,relationIds:relations.map(x=>x.id)},
 {id:'infra',name:'Размещение SQL',purpose:'deployment',placements:placements.slice(3),relationIds:relations.slice(3).map(x=>x.id)}
]};
 const before=JSON.stringify(p);
 const e={...initial(p),failed:['hv1']};
 const v=simulate(p,e).get('sales')!;
 assert.equal(v.state,0);assert.equal(v.reserve,'Исчерпан');
 e.rules.find(r=>r.mode==='any')!.switching='unknown';
 assert.equal(simulate(p,e).get('sales')!.state,2);
 const storage={...initial(p),failed:['store']};
 assert.equal(simulate(p,storage).get('sales')!.state,3);
 const move=storage.rules.findIndex(r=>r.consumer==='sql1'&&r.resources.includes('store'));
 assert.equal(simulate(p,planned({...storage,move,from:'store',to:'alt'})).get('sales')!.state,0);
 assert.equal(JSON.stringify(p),before);
 assert.deepEqual(missingRules({...storage,rules:[]}),['store']);
});
