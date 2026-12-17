import {snapshot,PROJECT_MAX_BYTES} from './domain.ts';
import type {Project,View,Kind,ObjectModel,LinkDetails,DiagramArea,Side,Relation} from './domain';

type Card={id:number;name:string;note:string;type:number};
type Edge=LinkDetails & {token?:string;key?:number;id:number;a:number;b:number;fromSide?:number;toSide?:number;bends?:number[][];labelPosition?:number};
type Sheet={id:number;name:string;placements:{objectId:number;x:number;y:number;group:string;pinned?:boolean}[];edges:Edge[];areas:(Omit<DiagramArea,'members'>&{id:number;members:number[]})[]};
export type Diagram={activeView:number;objects:Card[];views:Sheet[]};
const sides:Side[]=['right','bottom','left','top'];
const verbs=['Связь','Поток данных','Резерв'];
const category=(type:number):Kind=>type===11?'app':type===8?'database':type===10?'store':'infrastructure';
function icon(o:ObjectModel){
  if(o.diagramIcon!==undefined)return o.diagramIcon;
  const name=o.name.toLowerCase();
  if(/ноутбук|^nb-/.test(name))return 0;
  if(/wi-fi|wifi/.test(name))return 3;
  if(/коммутатор|^sw-/.test(name))return /poe/.test(name)?5:4;
  if(/маршрутизатор|^rtr-/.test(name))return 6;
  return ({database:8,table:8,store:10,actor:1,infrastructure:7} as Partial<Record<Kind,number>>)[o.kind]??11;
}
const sheets=(p:Project)=>p.views.filter(v=>(!v.notation||v.notation==='architecture')&&!v.auto);
const side=(s?:Side)=>s&&sides.includes(s)?sides.indexOf(s):undefined;
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function ruleStatus(p:Project,r:Relation){
  const a=r.properties;
  if(a?.dependency!=='required')return r.details?.v===2?'Резерв только на схеме. Правило не задано.':'Связь не участвует в расчёте отказов.';
  if(!a.group)return (r.details?.v===2?'Резерв не задан. ':'')+(r.certainty==='confirmed'?'Обязательная зависимость.':'Требуется подтверждение зависимости.');
  const members=p.relations.filter(x=>x.from===r.from&&x.properties?.group===a.group&&x.properties.dependency==='required');
  if(new Set(members.map(x=>x.to)).size<2)return 'Нет второго ресурса в группе. Резерв не задан.';
  const confirmed=members.every(x=>x.certainty==='confirmed');
  const switching=members.every(x=>x.properties?.switching==='yes');
  const capacity=members.every(x=>x.properties?.capacity==='yes');
  return [confirmed?'Зависимости подтверждены':'Проверьте зависимости',switching?'переключение подтверждено':'переключение не подтверждено',capacity?'мощность подтверждена':'мощность не подтверждена'].join(' · ');
}
export function readDiagram(p:Project,viewId:string):Diagram{
  const ids=new Map(p.objects.map((o,i)=>[o.id,i]));
  const keys=new Map(p.relations.map((r,i)=>[r.id,i]));
  const groups=new Map<string,string>();
  for(const g of p.groups??[])for(const id of g.objectIds)if(!groups.has(id))groups.set(id,g.name);
  const views=sheets(p);
  return {activeView:views.findIndex(v=>v.id===viewId),
    objects:p.objects.map((o,id)=>({id,name:o.name,note:o.summary??'',type:icon(o)})),
    views:views.map((v,id)=>{
      const placed=new Set(v.placements.map(n=>n.objectId));
      return {id,name:v.name,placements:v.placements.map(n=>({objectId:ids.get(n.objectId)!,x:n.x+122,y:n.y+81,
        group:n.diagramGroup||groups.get(n.objectId)||'Без группы',pinned:n.locked})),
        areas:(v.areas??[]).map((a,id)=>({...a,id,members:a.members.filter(m=>placed.has(m)).map(m=>ids.get(m)!)})).filter(a=>a.members.length),
        edges:v.relationIds.map((rid,id)=>{
          const key=keys.get(rid)!,r=p.relations[key],s=v.edgeStyles?.[rid];
          return {id,key,a:ids.get(r.from)!,b:ids.get(r.to)!,
            ...(r.details??{v:0,purpose:r.name,bidirectional:s?.arrows==='both'||undefined}),
            fromSide:side(s?.sourceSide),toSide:side(s?.targetSide),labelPosition:s?.labelPosition,
            bends:s?.points?.map(pt=>[pt.x,pt.y])};
        })};
    })};
}
function details(e:Edge):LinkDetails{
  const {v,protocol,action,label,port,purpose,bidirectional}=e;
  return {v,protocol,action,label,port,purpose,bidirectional};
}
function title(d:LinkDetails){
  return [d.protocol||d.action||d.label,d.port,d.purpose].filter(Boolean).join(' · ')||(d.bidirectional?'Запрос ↔ Ответ':verbs[d.v]);
}
// Keep detached source records in the pre-edit version only. The live
// relation must not be re-confirmed by a subsequent import of the old pair.
export function archiveLinks(p:Project,next:Project,ids:Set<string>):Project{
  if(!ids.size)return next;
  const affected=(x:{entityKey:string})=>ids.has(x.entityKey);
  const oldBindings=new Set(p.sourceBindings?.filter(affected).map(b=>b.id));
  const result={...next,history:snapshot(p,'До изменения связи · '+p.relations.find(r=>ids.has('r:'+r.id))!.name).history};
  if(oldBindings.size){
    result.sourceBindings=p.sourceBindings!.filter(b=>!affected(b));
    result.observations=p.observations!.filter(o=>!oldBindings.has(o.bindingId));
    result.decisions=p.decisions!.filter(d=>!affected(d));
  }
  // Supporting material remains available at project level.
  const detach=<T extends {entityKey:string}>(x:T)=>affected(x)?{...x,entityKey:''}:x;
  if(p.evidence)result.evidence=p.evidence.map(detach);
  if(p.attachments)result.attachments=p.attachments.map(detach);
  if(p.questions)result.questions=p.questions.map(detach);
  if(new TextEncoder().encode(JSON.stringify(result)).byteLength>PROJECT_MAX_BYTES)throw Error('Для истории не хватает места. Экспортируйте проект отдельно.');
  return result;
}
export function applyDiagram(p:Project,start:Diagram,end:Diagram){
  const archived=new Set<string>(),review=new Set<string>();
  const originals=sheets(p),views=p.views.slice(),objects=p.objects.slice(),relations=p.relations.slice();
  const ids=new Map<number,string>(),used=new Map<string,number>();
  for(const v of p.views)for(const id of v.relationIds)used.set(id,(used.get(id)??0)+1);
  for(const n of end.objects){
    const old=p.objects[n.id],before=start.objects[n.id];
    const id=old?.id??crypto.randomUUID();
    ids.set(n.id,id);
    if(!old)objects.push({id,name:n.name,summary:n.note,description:'',source:'',kind:category(n.type),diagramIcon:n.type,certainty:'unknown'});
    else if(!same(n,before))objects[n.id]={...old,name:n.name,summary:n.note,diagramIcon:n.type===before.type?old.diagramIcon:n.type};
  }
  let viewId='';
  for(const sheet of end.views){
    const old=originals[sheet.id],before=start.views[sheet.id];
    const id=old?.id??crypto.randomUUID();
    if(sheet.id===end.activeView)viewId=id;
    if(old&&same(sheet,before))continue;
    const priorByKey=new Map(before?.edges.map(e=>[e.key,e]));
    const prev=new Map(old?.placements.map(n=>[n.objectId,n]));
    const prevGroup=new Map(before?.placements.map(n=>[n.objectId,n.group]));
    const v:View={...old,id,name:sheet.name,placements:sheet.placements.map(n=>{
      const objectId=ids.get(n.objectId)!,base=prev.get(objectId);
      return {...base,objectId,x:n.x-122,y:n.y-81,locked:n.pinned,diagramGroup:prevGroup.get(n.objectId)===n.group?base?.diagramGroup:n.group};
    }),areas:sheet.areas.map(({id,...a})=>({...a,members:a.members.map(i=>ids.get(i)!)})),relationIds:[],
      edgeStyles:{...old?.edgeStyles},routes:{...old?.routes}};
    for(const e of sheet.edges){
      const key=e.key,base=key===undefined?undefined:p.relations[key],prior=priorByKey.get(key);
      const from=ids.get(e.a)!,to=ids.get(e.b)!,d=details(e);
      const moved=base&&(from!==base.from||to!==base.to);
      // Reconnecting one instance must not orphan endpoints on other views.
      const fork=base&&moved&&used.get(base.id)!>1;
      const rid=base&&!fork?base.id:crypto.randomUUID();
      v.relationIds.push(rid);
      if(base&&prior&&!moved&&same(details(prior),d)&&prior.fromSide===e.fromSide&&prior.toSide===e.toSide&&
        prior.labelPosition===e.labelPosition&&same(prior.bends,e.bends))continue;
      const changed=!base||!prior||!same(details(prior),d);
      // A bend, side or label position changes only the view.
      const reset=base&&(moved||changed);
      if(reset){
        review.add(rid);
        if(!fork&&(base.certainty!=='unknown'||base.description||base.properties||base.tags?.length||
          [p.sourceBindings,p.evidence,p.attachments,p.questions].some(list=>list?.some(x=>x.entityKey==='r:'+rid))))
          archived.add('r:'+rid);
      }
      const r:Relation={description:'',certainty:'unknown',...(!reset?base:undefined),id:rid,from,to,
        name:changed?title(d):base!.name,details:changed?d:base!.details};
      if(base&&!fork)relations[key!]=r;
      else relations.push(r);
      const style=base?old?.edgeStyles?.[base.id]:undefined;
      v.edgeStyles![rid]={...style,sourceSide:sides[e.fromSide!],targetSide:sides[e.toSide!],
        points:e.bends?.map(([x,y])=>({x,y})),labelPosition:e.labelPosition,
        arrows:e.bidirectional?'both':prior?.bidirectional?'end':style?.arrows};
      delete v.routes![rid];
    }
    if(old)views[views.indexOf(old)]=v;
    else views.push(v);
  }
  return {project:archiveLinks(p,{...p,views,objects,relations},archived),viewId,review};
}
