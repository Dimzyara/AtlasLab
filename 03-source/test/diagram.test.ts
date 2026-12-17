import {test} from 'node:test';
import assert from 'node:assert/strict';
import {demo,validate} from '../src/domain.ts';
import {readDiagram,applyDiagram} from '../src/diagram-model.ts';

test('B15 • legacy project, shared relation and local layout',()=>{
  const p=demo(),v=p.views[0],rid=v.relationIds[0];
  p.views.push({...structuredClone(v),id:'copy'});
  const start=readDiagram(p,v.id),next=structuredClone(start);
  const a=next.views[0],b=next.views.at(-1)!;
  for(const sheet of [a,b])Object.assign(sheet.edges[0],{action:'Доставка',bidirectional:true,port:443});
  Object.assign(a.edges[0],{fromSide:1,bends:[[150,400],[650,400]],labelPosition:0.23});
  a.placements[0].pinned=true;
  a.areas=[{id:0,name:'Участники',color:'#329fff',members:a.placements.map(n=>n.objectId)}];
  const {project}=applyDiagram(p,start,next);
  validate(project);
  const saved=readDiagram(JSON.parse(JSON.stringify(project)),v.id);
  assert.equal(saved.views.at(-1)!.edges[0].action,'Доставка');
  assert.equal(saved.views.at(-1)!.edges[0].labelPosition,undefined);
  assert.equal(saved.views.at(-1)!.placements[0].pinned,undefined);
  assert.equal(saved.views[0].edges[0].labelPosition,0.23);
  assert.deepEqual(saved.views[0].edges[0].bends,a.edges[0].bends);
  assert.equal(saved.views[0].areas[0].members.length,2);
  assert.equal(project.relations.length,p.relations.length);
  assert.deepEqual(project.scenarios,p.scenarios);
  assert.deepEqual(project.views[1],p.views[1]);
  assert.equal(p.relations.find(r=>r.id===rid)?.details,undefined);
});
test('B15 • reconnecting a shared edge keeps the other view and references intact',()=>{
  const p=demo(),v=p.views[0];
  p.views.push({...structuredClone(v),id:'copy'});
  const start=readDiagram(p,v.id),next=structuredClone(start),a=next.views[0];
  const id=next.objects.length;
  next.objects.push({id,type:8,name:'QA DB',note:'test'});
  a.placements.push({objectId:id,x:900,y:500,group:'Данные'});
  a.edges[0].b=id;
  const {project}=applyDiagram(p,start,next);
  validate(project);
  assert.equal(project.relations.length,p.relations.length+1);
  assert.equal(project.relations.at(-1)?.to,project.objects.at(-1)?.id);
  assert.equal(project.objects.at(-1)?.kind,'database');
  assert.equal(project.views.at(-1)?.relationIds[0],v.relationIds[0]);
  assert.notEqual(project.views[0].relationIds[0],v.relationIds[0]);
  assert.deepEqual(project.relations.slice(0,-1),p.relations);
});

import {initial,simulate} from '../src/impact.ts';
function crm(){
  const p=demo(),v=p.views[0],r=p.relations[0];
  const third=p.objects.find(o=>o.id==='db')!;
  for(const [id,name] of [[r.from,'CRM'],[r.to,'SQL-01'],[third.id,'SQL-02']])
    p.objects.find(o=>o.id===id)!.name=name;
  v.placements.push({objectId:third.id,x:700,y:170});
  r.description='CRM on SQL-01';
  r.properties={dependency:'required',switching:'yes',capacity:'yes'};
  return {p,v,r,third};
}
test('P1: CRM does not inherit dependency evidence after reconnect, reversal or semantic change',()=>{
  for(const mode of ['move','reverse','reserve','action']){
    const {p,v,r,third}=crm();
    const d=readDiagram(p,v.id),end=structuredClone(d),e=end.views[0].edges[0];
    if(mode==='move')e.b=p.objects.indexOf(third);
    if(mode==='reverse')[e.a,e.b]=[e.b,e.a];
    if(mode==='reserve')e.v=2;
    if(mode==='action')e.action='другое';
    const {project:q}=applyDiagram(p,d,end);
    validate(q);
    const changed=q.relations[0];
    assert.equal(changed.certainty,'unknown');
    assert.equal(changed.description,'');
    assert.equal(changed.properties?.dependency,undefined);
    assert.deepEqual(JSON.parse(q.history!.at(-1)!.payload).relations[0],r);
    const exp=initial(q); exp.failed=[third.id];
    assert.equal(simulate(q,exp).get(r.from)?.state,0);
    if(mode==='move'){
      changed.certainty='confirmed';changed.properties={dependency:'required'};
      assert.equal(simulate(q,{...initial(q),failed:[third.id]}).get(r.from)?.state,3);
    }
  }
});

import {ruleStatus} from '../src/diagram-model.ts';
test('P1: layout retains the rule even with full history, unsafe edits are atomic',()=>{
  const {p,v,r}=crm();
  p.history=Array.from({length:10},(_,i)=>({id:String(i),name:'v',createdAt:'2026-12-16',payload:'{}'}));
  const d=readDiagram(p,v.id),end=structuredClone(d);
  Object.assign(end.views[0].edges[0],{labelPosition:0.2,bends:[[12,13]],fromSide:1});
  const q=applyDiagram(p,d,end).project;
  assert.deepEqual(initial(q),initial(p));
  assert.equal(q.history,p.history);
  end.views[0].edges[0].v=2;
  assert.throws(()=>applyDiagram(p,d,end),/десяти/);
  assert.equal(p.relations[0],r);
});
test('P1: reconnecting on one of two views preserves the other rule',()=>{
  const {p,v,r,third}=crm();
  p.views.push({...structuredClone(v),id:'copy'});
  const d=readDiagram(p,v.id),end=structuredClone(d);
  end.views[0].edges[0].b=p.objects.indexOf(third);
  const q=applyDiagram(p,d,end).project;
  assert.equal(q.relations.at(-1)?.certainty,'unknown');
  assert.deepEqual(q.relations[0],r);
  assert.deepEqual(initial(q),initial(p));
  assert.equal(q.views.at(-1)?.relationIds[0],r.id);
});
test('P1: display the true status of a reserve group',()=>{
  const {p,r,third}=crm();
  const other={...r,id:'backup',to:third.id,details:{v:2},properties:{} as Record<string,string>};
  p.relations.push(other);
  assert.match(ruleStatus(p,other),/только на схеме/);
  r.properties!.group='db';
  other.properties={group:'db',dependency:'required'};
  assert.match(ruleStatus(p,other),/мощность не подтверждена/);
  other.properties={...r.properties};
  assert.match(ruleStatus(p,other),/мощность подтверждена/);
  assert.equal(simulate(p,{...initial(p),failed:[third.id]}).get(r.from)?.reserve,'Исчерпан');
});
