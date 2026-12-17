import {figureNames,uid,type CanvasPaint,type Figure,type FigureKind,type Project,type View} from './domain';
import {rebaseManualRoutes} from './route-model';
import {isLine} from './canvas-geometry';

export type CanvasPoint={x:number;y:number};
export const figureKey=(id:string)=>'f:'+id;
export const placementKey=(id:string)=>'o:'+id;
export const nodeKey=(id:string,figure:boolean)=>figure?id:placementKey(id);

export function makeFigure(kind:FigureKind,center:CanvasPoint):Figure {
 const width=kind==='area'?580:kind==='ellipse'||kind==='diamond'?144:184;
 const height=kind==='area'?370:kind==='text'?46:isLine(kind)?32:108;
 const paint:CanvasPaint=kind==='area'?{fill:'#5482ba',opacity:.16,stroke:'#7296bd',strokeWidth:1.5,radius:22,align:'left'}:
  kind==='text'?{align:'left'}:isLine(kind)?{stroke:'#7296bd',strokeWidth:2}:{fill:'#5482ba',opacity:.24,stroke:'#7296bd',strokeWidth:1.5,radius:kind==='rounded'?20:0};
 return {id:uid(),kind,x:Math.round(center.x-width/2),y:Math.round(center.y-height/2),width,height,
  text:kind==='text'||kind==='area'?figureNames[kind]:'',paint,behind:kind==='area'};
}

export function editCanvas(project:Project,viewId:string,edit:(view:View)=>View):Project {
 const view=project.views.find(v=>v.id===viewId);
 if(!view)return project;
 const next=edit(view);
 return next===view?project:{...project,views:project.views.map(v=>v===view?next:v)};
}

export function canvasPositions(view:View,requested:ReadonlyMap<string,CanvasPoint>):Map<string,CanvasPoint>{
 const elements=[...view.placements.map(p=>({...p,id:p.objectId})),...(view.figures||[]).map(f=>({...f,id:figureKey(f.id)}))];
 const groups=new Map<string,CanvasPoint>();
 for(const el of elements){const to=requested.get(el.id);if(to&&!el.locked&&el.groupId&&!groups.has(el.groupId)&&(to.x!==el.x||to.y!==el.y))groups.set(el.groupId,{x:to.x-el.x,y:to.y-el.y});}
 const result=new Map<string,CanvasPoint>();
 for(const el of elements){
  if(el.locked)continue;
  const offset=el.groupId?groups.get(el.groupId):undefined;
  const to=offset?{x:el.x+offset.x,y:el.y+offset.y}:requested.get(el.id);
  if(to&&(to.x!==el.x||to.y!==el.y))result.set(el.id,to);
 }
 return result;
}

export function moveCanvas(project:Project,view:View,positions:ReadonlyMap<string,CanvasPoint>):View {
 if(!positions.size)return view;
 const placements=view.placements.map(n=>positions.has(n.objectId)?{...n,...positions.get(n.objectId)!}:n);
 const figures=view.figures?.map(f=>positions.has(figureKey(f.id))?{...f,...positions.get(figureKey(f.id))!}:f);
 const moved=placements.some((p,i)=>p!==view.placements[i]);
 if(!moved)return {...view,figures};
 const affected=new Set(project.relations.filter(r=>positions.has(r.from)||positions.has(r.to)).map(r=>r.id));
 const routes=view.routes&&Object.fromEntries(Object.entries(view.routes).filter(([id])=>!affected.has(id)));
 return {...view,figures,placements,routes,edgeStyles:rebaseManualRoutes(project,view,placements,'move').edgeStyles};
}

export function groupCanvas(view:View,keys:string[],clear:boolean):View {
 const selected=new Set(keys);
 const groups=new Set([...view.placements.filter(p=>selected.has(placementKey(p.objectId))),...(view.figures||[]).filter(f=>selected.has(figureKey(f.id)))].flatMap(e=>e.groupId?[e.groupId]:[]));
 const groupId=clear?undefined:uid();
 const update=<T extends {groupId?:string}>(e:T,key:string):T=>selected.has(key)||e.groupId&&groups.has(e.groupId)?{...e,groupId}:e;
 return {...view,placements:view.placements.map(p=>update(p,placementKey(p.objectId))),figures:view.figures?.map(f=>update(f,figureKey(f.id)))};
}

export function orderFigures(figures:Figure[],ids:Set<string>,front:boolean):Figure[]{
 const selected=figures.filter(f=>ids.has(f.id)),others=figures.filter(f=>!ids.has(f.id));
 return front?[...others,...selected]:[...selected,...others];
}

export type CanvasClipboard={objects:Project['objects'];placements:View['placements'];figures:Figure[];relations:Project['relations'];edgeStyles:NonNullable<View['edgeStyles']>};

export function copyCanvas(project:Project,view:View,keys:string[]):CanvasClipboard|null {
 const selected=new Set(keys),ids=new Set(view.placements.filter(p=>selected.has(placementKey(p.objectId))).map(p=>p.objectId));
 const visible=new Set(view.relationIds);
 for(const edge of project.relations)if(visible.has(edge.id)&&selected.has('r:'+edge.id)){ids.add(edge.from);ids.add(edge.to);}
 const figures=(view.figures||[]).filter(f=>selected.has(figureKey(f.id)));
 if(!figures.length&&!ids.size)return null;
 const onlyEdges=keys.every(key=>key.startsWith('r:'));
 const relations=project.relations.filter(r=>visible.has(r.id)&&ids.has(r.from)&&ids.has(r.to)&&(!onlyEdges||selected.has('r:'+r.id)));
 const edgeStyles=Object.fromEntries(relations.flatMap(r=>view.edgeStyles?.[r.id]?[[r.id,view.edgeStyles[r.id]]]:[]));
 return structuredClone({objects:project.objects.filter(o=>ids.has(o.id)),placements:view.placements.filter(p=>ids.has(p.objectId)),figures,relations,edgeStyles});
}

export function pasteCanvas(project:Project,view:View,copy:CanvasClipboard,offset:CanvasPoint){
 const ids=new Map(copy.objects.map(o=>[o.id,uid()])),existing=new Set(project.objects.map(o=>o.id)),groups=new Map<string,string>();
 const groupId=(id?:string)=>{if(!id)return undefined;const key=groups.get(id)||uid();groups.set(id,key);return key;};
 const ref=(id?:string)=>id?(ids.get(id)||(existing.has(id)?id:undefined)):undefined;
 const objects=copy.objects.map(o=>({...o,id:ids.get(o.id)!,name:o.name+' — копия',parentId:ref(o.parentId),
  hostId:project.version===1&&project.hosts?.some(h=>h.id===o.hostId)?o.hostId:undefined,certainty:'unknown' as const,
  dataModel:o.dataModel&&{...o.dataModel,columns:o.dataModel.columns?.map(column=>{
   const target=ref(column.references?.objectId);return {...column,references:column.references&&target?{...column.references,objectId:target}:undefined};
  })}}));
 const shift=<T extends CanvasPoint>(item:T):T=>({...item,x:item.x+offset.x,y:item.y+offset.y});
 const placements=copy.placements.map(p=>({...shift(p),objectId:ids.get(p.objectId)!,groupId:groupId(p.groupId),locked:false}));
 const figures=copy.figures.map(f=>({...shift(f),id:uid(),groupId:groupId(f.groupId),locked:false}));
 const styles={...view.edgeStyles};
 const relations=copy.relations.map(r=>{
  const id=uid(),style=copy.edgeStyles?.[r.id];
  if(style)styles[id]={...style,points:style.points?.map(shift)};
  return {...r,id,from:ids.get(r.from)!,to:ids.get(r.to)!,certainty:'unknown' as const};
 });
 const next=editCanvas({...project,objects:[...project.objects,...objects],relations:[...project.relations,...relations]},view.id,current=>({
  ...current,figures:[...(current.figures||[]),...figures],placements:[...current.placements,...placements],
  relationIds:[...current.relationIds,...relations.map(r=>r.id)],edgeStyles:styles,
 }));
 return {project:next,keys:[...placements.map(p=>placementKey(p.objectId)),...figures.map(f=>figureKey(f.id))]};
}
