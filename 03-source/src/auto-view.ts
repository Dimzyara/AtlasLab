import {uid,type AutoSpec,type Project,type View,type Relation,type ViewPurpose} from './domain';
import {traceEntity} from './provenance';

export const modes={service:'Сервис',deployment:'Размещение',apps:'Взаимодействия приложений',data:'Базы данных',monitor:'Покрытие мониторингом'};
const purposes:Record<AutoSpec['mode'],ViewPurpose>={service:'context',deployment:'deployment',apps:'components',data:'data',monitor:'network'};
export function initialSpec(root:string):AutoSpec{
  return {root,mode:'service',depth:2,direction:'both',environment:'',certainty:'',relation:'',date:new Date().toISOString().slice(0,10),limit:40};
}
export function asOf(s:AutoSpec){return Date.parse(s.date+'T23:59:59.999Z');}
export function coverage(p:Project,id:string,s:AutoSpec){
  const field=traceEntity(p,'o:'+id,asOf(s)).find(f=>f.rule.id==='monitoring');
  if(!field)return 'Нет данных мониторинга';
  if(field.conflict&&!field.decision)return 'Расхождение источников';
  return field.value?'Мониторинг · '+field.value:'Нет актуального подтверждения';
}
export function projectGraph(p:Project,s:AutoSpec,hidden:string[]=[],hiddenEdges:string[]=[]){
  const objects=new Map(p.objects.map(o=>[o.id,o]));
  const hosts=new Map(p.hosts?.map(h=>[h.id,h]));
  const cards=new Map(p.objects.filter(o=>o.hostId).map(o=>[o.hostId!,o.id]));
  const deployed=new Set<string>(),local=new Set<string>();
  const adj=new Map<string,Set<string>>();
  const step=(a:string,b:string)=>{
    if(!adj.has(a))adj.set(a,new Set());
    adj.get(a)!.add(b);
  };
  const pair=(a:string,b:string)=>{step(a,b);step(b,a)};
  for(const o of p.objects)if(o.parentId)pair(o.parentId,o.id);
  const instances=(p.instances||[]).filter(i=>{
    deployed.add(i.objectId);
    if(s.environment&&hosts.get(i.hostId)?.environmentId!==s.environment)return false;
    local.add(i.objectId);
    const card=cards.get(i.hostId);
    if(card&&['deployment','service','monitor'].includes(s.mode))pair(i.objectId,card);
    return true;
  });
  const blocked=new Set(hiddenEdges);
  const relations=p.relations.filter(r=>r.properties?.expired!=='yes'&&!blocked.has(r.id)&&(!s.certainty||s.certainty===r.certainty)&&(!s.relation||s.relation===r.name));
  for(const r of relations){
    if(s.direction!=='in')step(r.from,r.to);
    if(s.direction!=='out')step(r.to,r.from);
  }
  const skip=new Set(hidden);
  const distance=new Map<string,number>(),parent=new Map<string,string>();
  const queue:string[]=[];
  if(objects.has(s.root)){distance.set(s.root,0);queue.push(s.root);}
  let truncated=false;
  for(let i=0;i<queue.length;i++){
    const a=queue[i],level=distance.get(a)!;
    if(level>=s.depth)continue;
    for(const b of adj.get(a)||[]){
      const o=objects.get(b);
      if(!o||distance.has(b)||skip.has(b)||s.certainty&&o.certainty!==s.certainty)continue;
      if(s.environment&&(o.hostId&&hosts.get(o.hostId)?.environmentId!==s.environment||deployed.has(b)&&!local.has(b)))continue;
      if(queue.length>=s.limit){truncated=true;break;}
      distance.set(b,level+1);parent.set(b,a);queue.push(b);
    }
  }
  const bindings=new Set(p.sourceBindings?.map(b=>b.entityKey));
  const include=new Set<string>();
  for(const id of queue){
    const o=objects.get(id)!;
    if(id===s.root||s.mode==='service'||
      s.mode==='deployment'&&(o.hostId||local.has(id)||o.kind==='infrastructure'||o.kind==='store')||
      s.mode==='monitor'&&(o.hostId||bindings.has('o:'+id)||o.kind==='infrastructure')||
      s.mode==='apps'&&['app','system','interface','component','queue'].includes(o.kind)||
      s.mode==='data'&&['database','table','procedure','store','view'].includes(o.kind)){
      let key:string|undefined=id;
      while(key&&!include.has(key)){include.add(key);key=parent.get(key);}
    }
  }
  const nodes=queue.filter(id=>include.has(id));
  const edges=relations.filter(r=>include.has(r.from)&&include.has(r.to)&&
    (s.direction==='both'||distance.get(s.direction==='out'?r.from:r.to)!<s.depth));
  return {nodes,edges,distance,truncated,instances:instances.filter(i=>include.has(i.objectId))};
}
export function exclusions(v?:View){
  const meta=v?.auto;
  if(!meta)return {hidden:[],hiddenEdges:[]};
  const shown=new Set(v!.placements.map(n=>n.objectId));
  return {hidden:[...new Set([...meta.hidden,...meta.nodes].filter(id=>!shown.has(id)))],
    hiddenEdges:[...new Set([...meta.hiddenEdges,...meta.edges].filter(id=>!v!.relationIds.includes(id)))]};
}
export function generateView(p:Project,s:AutoSpec,id:string,name:string,reset=false):Project{
  const v=p.views.find(x=>x.id===id);
  if(v&&!v.auto)throw Error('Выберите автоматическую схему.');
  const {hidden,hiddenEdges}=exclusions(reset?undefined:v);
  const result=projectGraph(p,s,hidden,hiddenEdges);
  if(!result.nodes.length)throw Error('Выберите начальный объект.');
  const old=new Set(v?.auto?.nodes),oldEdges=new Set(v?.auto?.edges);
  const keep=new Set(result.nodes);
  const placements=(v?.placements||[]).filter(n=>!old.has(n.objectId)||keep.has(n.objectId)||n.locked);
  const shown=new Set(placements.map(n=>n.objectId));
  const nextRow=new Map<number,number>();
  for(const objectId of result.nodes){
    if(shown.has(objectId))continue;
    const col=result.distance.get(objectId)!,x=80+col*360;
    let y=nextRow.get(col)||80;
    while(placements.some(n=>Math.abs(n.x-x)<300&&Math.abs(n.y-y)<200))y+=230;
    placements.push({objectId,x,y});shown.add(objectId);nextRow.set(col,y+230);
  }
  const edges=result.edges.map(r=>r.id);
  const manual=new Set(v?.relationIds.filter(key=>!oldEdges.has(key)));
  const relationIds=[...new Set([...edges,...p.relations.filter(r=>manual.has(r.id)&&shown.has(r.from)&&shown.has(r.to)).map(r=>r.id)])];
  const view:View={...v,id,name:name.trim(),purpose:purposes[s.mode],placements,relationIds,
    auto:{spec:s,nodes:result.nodes.filter(key=>old.has(key)||!v?.placements.some(n=>n.objectId===key)),edges:edges.filter(key=>!manual.has(key)),hidden,hiddenEdges}};
  return {...p,views:v?p.views.map(x=>x.id===id?view:x):[...p.views,view]};
}
export function compareEdges(before:Relation[],after:Relation[]){
  const was=new Map(before.map(r=>[r.id,r])),now=new Map(after.map(r=>[r.id,r]));
  return [...new Set([...was.keys(),...now.keys()])].flatMap(id=>{
    const a=was.get(id),b=now.get(id);
    return JSON.stringify(a)===JSON.stringify(b)?[]:[{id,from:a,to:b,status:!a?'Добавлена':!b?'Нет в текущем срезе':'Изменена'}];
  });
}
export function structureLinks(p:Project,v:View){
  const links:{id:string;source:string;target:string;label:string}[]=[];
  if(!v.auto)return links;
  const s=v.auto.spec;
  const shown=new Set(v.placements.map(n=>n.objectId));
  const cards=new Map<string,string>();
  const taken=new Set(p.relations.map(r=>r.id));
  function connect(source:string,target:string,label:string){
    if(source===target||!shown.has(source)||!shown.has(target))return;
    let id='guide-'+links.length;
    while(taken.has(id))id+='_';
    links.push({id,source,target,label});
  }
  for(const o of p.objects){
    if(o.hostId)cards.set(o.hostId,o.id);
    if(o.parentId)connect(o.parentId,o.id,'В составе');
  }
  if(['deployment','service','monitor'].includes(s.mode)){
    const hosts=new Map(p.hosts?.map(h=>[h.id,h]));
    for(const i of p.instances||[]){
      const card=cards.get(i.hostId);
      if(card&&(!s.environment||hosts.get(i.hostId)?.environmentId===s.environment))connect(i.objectId,card,i.name);
    }
  }
  return links;
}

export function confirmResource(p:Project,vm:string,field:'hypervisor'|'datastore',target:string,name:string,basis:string,binding:string){
  const b=p.sourceBindings?.find(x=>x.id===binding&&x.entityKey==='o:'+vm&&x.externalType==='vmware.vm');
  if(!b||!basis.trim())throw Error('Проверьте ВМ и укажите основание.');
  const id=target||uid();
  if(target===vm||target&&!p.objects.some(o=>o.id===target)||!target&&!name.trim())throw Error('Укажите другой ресурс.');
  const q=structuredClone(p);
  const storage=field==='datastore';
  if(!target)q.objects.push({id,name:name.trim(),kind:storage?'store':'infrastructure',description:'',summary:'',source:'Решение инженера',certainty:'confirmed'});
  const old=q.relations.find(r=>r.from===vm&&r.properties?.placement===field&&r.properties?.vmBinding===binding);
  const row:Relation={id:old?.id||uid(),from:vm,to:id,name:storage?'Использует хранилище':'Размещена на',certainty:'confirmed',description:basis.trim(),
    properties:{placement:field,dependency:'required',vmBinding:binding,checkedAt:new Date().toISOString()}};
  if(old){
    if(old.to!==id)throw Error('Проверьте изменившееся размещение в реестре.');
    Object.assign(old,row);
  }else q.relations.push(row);
  return q;
}
