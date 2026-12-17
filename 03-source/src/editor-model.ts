import {uid,validate,type Project,type View,type Step,type Relation,type Placement} from './domain';
import {SYMBOL_WIDTH,SYMBOL_HEIGHT} from './object-visuals';

export function blankProject(name:string):Project {
 return {format:'service-atlas',version:1,name:name.trim()||'Новый проект',objects:[],relations:[],views:[{id:uid(),name:'Общая карта',placements:[],relationIds:[]}],scenarios:[]};
}
export function addView(p:Project,name:string,parentId?:string,purpose?:View['purpose']):Project {
 const next={...p,views:[...p.views,{id:uid(),name:name.trim(),parentId:parentId||undefined,purpose,placements:[],relationIds:[]}]};validate(next);return next;
}
function cloneSteps(steps:Step[],map=new Map<string,string>()):Step[]{return steps.map(step=>({...structuredClone(step),id:uid(),scenarioId:step.scenarioId?(map.get(step.scenarioId)||step.scenarioId):undefined,paths:step.paths?.map(path=>({...path,id:uid(),steps:cloneSteps(path.steps,map)}))}));}
export function duplicateView(p:Project,id:string):Project {
 const old=p.views.find(v=>v.id===id);if(!old)throw Error('Схема не найдена.');
 const view:View={...structuredClone(old),id:uid(),name:old.name+' — копия'};
 const selectedScenarios=p.scenarios.filter(s=>s.viewId===id),scenarioMap=new Map(selectedScenarios.map(s=>[s.id,uid()]));
 const scenarios=selectedScenarios.map(s=>({...s,id:scenarioMap.get(s.id)!,viewId:view.id,steps:cloneSteps(s.steps,scenarioMap)}));
 const next={...p,views:[...p.views,view],scenarios:[...p.scenarios,...scenarios]};validate(next);return next;
}
export function removeView(p:Project,id:string):Project {
 if(p.views.length<=1)throw Error('В проекте должна остаться хотя бы одна схема.');
 if(p.views.some(v=>v.idef0?.parent?.viewId===id))throw Error('Сначала удалите дочерние схемы IDEF0.');
 const removed=new Set(p.scenarios.filter(s=>s.viewId===id).map(s=>s.id));const calls=(steps:Step[]):boolean=>steps.some(s=>!!s.scenarioId&&removed.has(s.scenarioId)||s.paths?.some(path=>calls(path.steps)));
 if(p.scenarios.some(s=>s.viewId!==id&&calls(s.steps)))throw Error('На сценарии этой схемы есть переходы из других схем. Сначала измените эти переходы.');
 const next={...p,passport:p.passport?.homeViewId===id?{...p.passport,homeViewId:undefined}:p.passport,views:p.views.filter(v=>v.id!==id),scenarios:p.scenarios.filter(s=>s.viewId!==id)};validate(next);return next;
}
export function removeSelection(p:Project,viewId:string,keys:string[]):Project {
 const objects=new Set(keys.filter(k=>k.startsWith('o:')).map(k=>k.slice(2))),relations=new Set(keys.filter(k=>k.startsWith('r:')).map(k=>k.slice(2))),figures=new Set(keys.filter(k=>k.startsWith('f:')).map(k=>k.slice(2)));
 return {...p,views:p.views.map(v=>v.id!==viewId?v:{...v,figures:v.figures?.filter(f=>!figures.has(f.id)||f.locked),placements:v.placements.filter(n=>!objects.has(n.objectId)),relationIds:v.relationIds.filter(id=>{const r=p.relations.find(r=>r.id===id)!;return !relations.has(id)&&!objects.has(r.from)&&!objects.has(r.to);}),routes:objects.size||relations.size?undefined:v.routes})};
}
export function lockPlacements(p:Project,viewId:string,ids:string[],locked:boolean):Project {
 const selected=new Set(ids);return {...p,views:p.views.map(v=>v.id!==viewId?v:{...v,placements:v.placements.map(n=>selected.has(n.objectId)?{...n,locked}:n)})};
}
export function alignPlacements(p:Project,viewId:string,ids:string[],axis:'x'|'y'):Project {
 const view=p.views.find(v=>v.id===viewId)!,selected=view.placements.filter(n=>ids.includes(n.objectId)&&!n.locked);if(selected.length<2)return p;
 const coordinate=Math.min(...selected.map(n=>n[axis]));
 return {...p,views:p.views.map(v=>v.id!==viewId?v:{...v,routes:undefined,placements:v.placements.map(n=>ids.includes(n.objectId)&&!n.locked?{...n,[axis]:coordinate}:n)})};
}
export function duplicateObjects(p:Project,viewId:string,ids:string[]):{project:Project;ids:string[]} {
 const view=p.views.find(v=>v.id===viewId)!,selected=p.objects.filter(o=>ids.includes(o.id)&&view.placements.some(n=>n.objectId===o.id));
 const map=new Map(selected.map(o=>[o.id,uid()]));
 const objects=selected.map(o=>({...structuredClone(o),id:map.get(o.id)!,name:o.name+' — копия',certainty:'unknown' as const,dataModel:o.dataModel?{...structuredClone(o.dataModel),columns:o.dataModel.columns?.map(c=>({...c,references:c.references?{...c.references,objectId:map.get(c.references.objectId)||c.references.objectId}:undefined}))}:undefined,parentId:o.parentId?(map.get(o.parentId)||o.parentId):undefined}));
 const placements=selected.map(o=>{const n=view.placements.find(n=>n.objectId===o.id)!;return {...n,objectId:map.get(o.id)!,x:n.x+40,y:n.y+40,locked:false};});
 const relations:Relation[]=p.relations.filter(r=>view.relationIds.includes(r.id)&&map.has(r.from)&&map.has(r.to)).map(r=>({...structuredClone(r),id:uid(),from:map.get(r.from)!,to:map.get(r.to)!,certainty:'unknown' as const}));
 const next={...p,objects:[...p.objects,...objects],relations:[...p.relations,...relations],views:p.views.map(v=>v.id!==viewId?v:{...v,placements:[...v.placements,...placements],relationIds:[...v.relationIds,...relations.map(r=>r.id)]})};validate(next);return {project:next,ids:objects.map(o=>o.id)};
}
type Rect={x:number;y:number;width:number;height:number};
type Position=Pick<Rect,'x'|'y'>;
const COLUMN_GAP=8;

export function labelledColumnPositions(view:View,relations:Relation[]):Record<string,Position>|undefined{
 // Numbered, locked text figures identify the column headings in authored diagrams.
 const headers=(view.figures??[]).filter(f=>f.kind==='text'&&f.locked&&f.text.trim()&&/^column-\d+$/.test(f.id)).sort((a,b)=>a.x-b.x);
 if(!view.placements.length||headers.length<2||headers.some((header,i)=>Math.abs(header.y-headers[0].y)>12||i>0&&header.x-headers[i-1].x<SYMBOL_WIDTH+16))return;

 const placements=new Map(view.placements.map(p=>[p.objectId,p]));
 const incoming=new Map(view.placements.map(p=>[p.objectId,new Set<string>()]));
 const outgoing=new Map(view.placements.map(p=>[p.objectId,new Set<string>()]));
 const relationIds=new Set(view.relationIds);
 for(const relation of relations){
  if(!relationIds.has(relation.id)||!placements.has(relation.from)||!placements.has(relation.to))continue;
  incoming.get(relation.to)!.add(relation.from);
  outgoing.get(relation.from)!.add(relation.to);
 }

 const remaining=new Map([...incoming].map(([id,parents])=>[id,parents.size]));
 const order=view.placements.filter(p=>!remaining.get(p.objectId)).map(p=>p.objectId);
 const rank=new Map<string,number>();
 for(const id of order){
  for(const next of outgoing.get(id)!){
   rank.set(next,Math.max(rank.get(next)??0,(rank.get(id)??0)+1));
   const count=remaining.get(next)!-1;
   remaining.set(next,count);
   if(count===0)order.push(next);
  }
 }
 // Use dependency depth when it accounts for all headings and can recover a displaced column.
 const ranked=order.length===placements.size&&Math.max(0,...rank.values())===headers.length-1;
 const centers=headers.map(header=>header.x+header.width/2);
 const nearest=(x:number)=>centers.reduce((best,center,i)=>Math.abs(center-x)<Math.abs(centers[best]-x)?i:best,0);
 const columns=view.placements.map(p=>{
  const nearestColumn=nearest(p.x+SYMBOL_WIDTH/2);
  const connected=incoming.get(p.objectId)!.size>0||outgoing.get(p.objectId)!.size>0;
  return {placement:p,nearestColumn,column:ranked&&connected?rank.get(p.objectId)??0:nearestColumn};
 });
 const offsets=columns.filter(item=>item.column===item.nearestColumn)
  .map(({placement,column})=>placement.x-headers[column].x).sort((a,b)=>a-b);
 const offset=Math.max(-24,Math.min(24,offsets[Math.floor((offsets.length-1)/2)]??0));
 const rows=new Map(view.placements.map(p=>[p.objectId,p.y]));
 if(ranked){
  for(const id of order){
   const parents=incoming.get(id)!,node=placements.get(id)!;
   if(parents.size!==1||node.locked||node.groupId)continue;
   const [parent]=parents;
   if(outgoing.get(parent)!.size===1&&rank.get(id)===(rank.get(parent)??0)+1)rows.set(id,rows.get(parent)!);
  }
 }
 const firstRow=Math.min(...rows.values());
 const shift=Math.max(0,Math.max(...headers.map(header=>header.y+header.height))+COLUMN_GAP-firstRow);
 return Object.fromEntries(columns.map(({placement,column})=>[placement.objectId,{x:headers[column].x+offset,y:rows.get(placement.objectId)!+shift}]));
}

export function protectLockedLayout(placements:Placement[],requested:Record<string,Position>,sizes:Record<string,{width:number;height:number}>,obstacles:readonly Rect[]=[],keepColumns=false):{positions:Record<string,Position>;adjusted:boolean} {
 const positions={...requested},occupied:Rect[]=[...obstacles],gap=keepColumns?COLUMN_GAP:40;
 const rect=(n:Placement,position:{x:number;y:number}):Rect=>({x:position.x,y:position.y,width:sizes[n.objectId]?.width??SYMBOL_WIDTH,height:sizes[n.objectId]?.height??SYMBOL_HEIGHT});
 for(const n of placements.filter(n=>n.locked)){positions[n.objectId]={x:n.x,y:n.y};occupied.push(rect(n,n));}
 const collides=(a:Rect,b:Rect)=>a.x<b.x+b.width+gap&&a.x+a.width+gap>b.x&&a.y<b.y+b.height+gap&&a.y+a.height+gap>b.y;
 const movable=placements.filter(n=>!n.locked);
 if(keepColumns)movable.sort((a,b)=>(requested[a.objectId]??a).y-(requested[b.objectId]??b).y);
 for(const n of movable){
  const wanted=rect(n,positions[n.objectId]??n);let chosen=wanted;
  if(occupied.some(other=>collides(wanted,other))){
   const xs=keepColumns?[wanted.x]:[wanted.x,...occupied.map(o=>o.x+o.width+gap)],ys=[wanted.y,...occupied.map(o=>o.y+o.height+gap)];let best=Infinity;
   // Prefer the original column when two candidates are equally close.
   for(const x of xs)for(const y of ys){const candidate={...wanted,x,y},distance=(x-wanted.x)**2+(y-wanted.y)**2;if(distance<best&&!occupied.some(o=>collides(candidate,o))){chosen=candidate;best=distance;}}
  }
  positions[n.objectId]={x:chosen.x,y:chosen.y};occupied.push(chosen);
 }
 return {positions,adjusted:placements.some(n=>positions[n.objectId]?.x!==requested[n.objectId]?.x||positions[n.objectId]?.y!==requested[n.objectId]?.y)};
}
