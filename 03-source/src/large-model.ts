import type {Project,Relation,View} from './domain';
// Project updates are immutable. Cache by the actual model arrays, never by an id
// that may also occur in another project or in an edited revision.
const objectIndexes=new WeakMap<Project['objects'],{objects:Map<string,Project['objects'][number]>;paths:Map<string,string>}>();
function objectIndex(project:Project){let index=objectIndexes.get(project.objects);if(!index){index={objects:new Map(project.objects.map(o=>[o.id,o])),paths:new Map()};objectIndexes.set(project.objects,index);}return index;}
const channelIndexes=new WeakMap<Project['relations'],Map<string,Set<string>>>();
const channelKey=(r:Relation)=>JSON.stringify([r.name,r.from,r.to,r.properties?.protocol,r.properties?.port,r.properties?.endpoint]);
function channelIndex(project:Project){let index=channelIndexes.get(project.relations);if(!index){index=new Map();for(const r of project.relations){const key=channelKey(r),ids=index.get(key)||new Set<string>();ids.add(r.id);index.set(key,ids);}channelIndexes.set(project.relations,index);}return index;}
export function objectPath(project:Project,id:string):string{
 const {objects,paths}=objectIndex(project);const cached=paths.get(id);if(cached!==undefined)return cached;const seen=new Set<string>(),names:string[]=[];let current=objects.get(id);
 while(current&&!seen.has(current.id)){seen.add(current.id);names.unshift(current.name);current=current.parentId?objects.get(current.parentId):undefined;}
 const path=names.join(' / ')||'Объект не найден';paths.set(id,path);return path;
}
export function relationContext(project:Project,relation:Relation){
 const {objects}=objectIndex(project);const from=objects.get(relation.from)?.name||'Неизвестный отправитель',to=objects.get(relation.to)?.name||'Неизвестный получатель';
 const channel=[relation.properties?.protocol,relation.properties?.port].filter(Boolean).join(':'),endpoint=relation.properties?.endpoint||'';
 const ids=channelIndex(project).get(channelKey(relation)),duplicate=!!ids&&(ids.size>1||!ids.has(relation.id)),discriminator=duplicate?'Канал '+relation.id.slice(0,12):'';
 return {endpoints:from+' → '+to,path:objectPath(project,relation.from)+' → '+objectPath(project,relation.to),channel,endpoint,discriminator,label:[relation.name,from+' → '+to,channel,endpoint,discriminator].filter(Boolean).join(' · ')};
}
export type ProjectedConnection={id:string;from:string;to:string;relations:Relation[]};
export function projectedConnections(project:Project,view:View):ProjectedConnection[]{
 const visible=new Set(view.placements.map(n=>n.objectId)),objects=new Map(project.objects.map(o=>[o.id,o]));
 const ancestor=(id:string)=>{const seen=new Set<string>();while(id&&!seen.has(id)){if(visible.has(id))return id;seen.add(id);id=objects.get(id)?.parentId||'';}return null;};
 const groups=new Map<string,ProjectedConnection>(),taken=new Set(project.relations.map(r=>r.id));
 for(const relation of project.relations){
  if(visible.has(relation.from)&&visible.has(relation.to))continue;
  const from=ancestor(relation.from),to=ancestor(relation.to);if(!from||!to||from===to)continue;
  const key=JSON.stringify([from,to]);let group=groups.get(key);
  if(!group){let id='projection:'+encodeURIComponent(from)+'>'+encodeURIComponent(to);while(taken.has(id))id='@'+id;taken.add(id);group={id,from,to,relations:[]};groups.set(key,group);}
  group.relations.push(relation);
 }
 return [...groups.values()];
}
export type DisplayConnection=Relation&{projected:boolean;originalIds:string[]};
export function visibleConnections(project:Project,view:View):DisplayConnection[]{
 const originals=new Map(project.relations.map(r=>[r.id,r]));
 const direct=view.relationIds.flatMap(id=>{const r=originals.get(id);return r?[{...r,projected:false,originalIds:[id]}]:[];});
 return [...direct,...projectedConnections(project,view).map(g=>({id:g.id,from:g.from,to:g.to,name:g.relations.length===1?g.relations[0].name:g.relations.length+' связи между уровнями',description:'Проекция связей вложенных компонентов',certainty:g.relations.some(r=>r.certainty==='unknown')?'unknown' as const:g.relations.some(r=>r.certainty==='hypothesis')?'hypothesis' as const:'confirmed' as const,projected:true,originalIds:g.relations.map(r=>r.id)}))];
}
