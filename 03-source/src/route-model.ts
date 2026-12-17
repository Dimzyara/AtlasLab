import type {Project,View,Placement,Side,PortSlot,EdgeStyle} from './domain';
import {symbolAnchor,SYMBOL_WIDTH,SYMBOL_HEIGHT} from './object-visuals';
import {figureObstacles} from './canvas-geometry';
export type Point={x:number;y:number};export type RouteBox={x:number;y:number;width:number;height:number};
const distance=(a:Point,b:Point)=>Math.hypot(b.x-a.x,b.y-a.y);
export const ROUTE_CORNER_RADIUS=10;

export function roundedRoutePath(points:Point[]):string{
 if(!points.length)return '';
 const coords=(point:Point)=>point.x+' '+point.y;
 let path='M '+coords(points[0]);
 for(let i=1;i<points.length-1;i++){
  const previous=points[i-1],corner=points[i],next=points[i+1];
  const incoming=distance(previous,corner),outgoing=distance(corner,next);
  const bend=Math.min(ROUTE_CORNER_RADIUS,incoming/2,outgoing/2);
  const dx=corner.x-previous.x,dy=corner.y-previous.y;
  const nx=next.x-corner.x,ny=next.y-corner.y;
  if(!bend||Math.abs(dx*ny-dy*nx)<.000001){
   path+=' L '+coords(corner);
   continue;
  }
  const before={x:corner.x-dx*bend/incoming,y:corner.y-dy*bend/incoming};
  const after={x:corner.x+nx*bend/outgoing,y:corner.y+ny*bend/outgoing};
  path+=' L '+coords(before)+' Q '+coords(corner)+' '+coords(after);
 }
 return points.length>1?path+' L '+coords(points.at(-1)!):path;
}

function endpoint(project:Project,placements:Placement[],id:string,side:Side,slot:PortSlot):Point|null{const n=placements.find(n=>n.objectId===id),o=project.objects.find(o=>o.id===id);if(!n||!o)return null;const p=symbolAnchor(o.kind,side,slot);return {x:n.x+p.x,y:n.y+p.y};}
export function rebaseManualRoutes(project:Project,view:View,placements:Placement[],reason:'move'|'layout'){
 const edgeStyles={...view.edgeStyles},stats={followed:0,fixed:0,reset:0};
 for(const [id,style] of Object.entries(view.edgeStyles||{})){
  if(!style.points?.length)continue;const r=project.relations.find(r=>r.id===id);if(!r)continue;
  const a=endpoint(project,view.placements,r.from,style.sourceSide||'right',style.sourceSlot??1),b=endpoint(project,view.placements,r.to,style.targetSide||'left',style.targetSlot??0),na=endpoint(project,placements,r.from,style.sourceSide||'right',style.sourceSlot??1),nb=endpoint(project,placements,r.to,style.targetSide||'left',style.targetSlot??0);if(!a||!b||!na||!nb)continue;
  if(reason==='layout'&&style.pointPolicy==='auto'){edgeStyles[id]={...style,points:undefined};stats.reset++;continue;}
  if(style.pointPolicy==='fixed'){stats.fixed++;continue;}
  if(distance(a,na)<.001&&distance(b,nb)<.001)continue;
  const path=[a,...style.points,b],lengths=path.slice(1).map((p,i)=>distance(path[i],p)),total=lengths.reduce((a,b)=>a+b,0)||1;let traversed=0;
  const points=style.points.map((p,i)=>{traversed+=lengths[i];const t=traversed/total;return {x:p.x+(na.x-a.x)*(1-t)+(nb.x-b.x)*t,y:p.y+(na.y-a.y)*(1-t)+(nb.y-b.y)*t};});
  edgeStyles[id]={...style,points};stats.followed++;
 }
 return {edgeStyles,stats};
}
export function segmentCrossesBox(a:Point,b:Point,r:RouteBox):boolean{
 const e=.01;
 if(Math.abs(a.x-b.x)<e)return a.x>r.x+e&&a.x<r.x+r.width-e&&Math.max(a.y,b.y)>r.y+e&&Math.min(a.y,b.y)<r.y+r.height-e;
 if(Math.abs(a.y-b.y)<e)return a.y>r.y+e&&a.y<r.y+r.height-e&&Math.max(a.x,b.x)>r.x+e&&Math.min(a.x,b.x)<r.x+r.width-e;
 const x1=(r.x+e-a.x)/(b.x-a.x),x2=(r.x+r.width-e-a.x)/(b.x-a.x);
 const y1=(r.y+e-a.y)/(b.y-a.y),y2=(r.y+r.height-e-a.y)/(b.y-a.y);
 const enter=Math.max(0,Math.min(x1,x2),Math.min(y1,y2));
 const leave=Math.min(1,Math.max(x1,x2),Math.max(y1,y2));
 return enter<leave;
}
const inside=(p:Point,r:RouteBox)=>p.x>r.x+.01&&p.x<r.x+r.width-.01&&p.y>r.y+.01&&p.y<r.y+r.height-.01;
function simplify(points:Point[]):Point[]{const result:Point[]=[];for(const p of points){if(result.length&&distance(result.at(-1)!,p)<.01)continue;while(result.length>1){const a=result.at(-2)!,b=result.at(-1)!;if((Math.abs(a.x-b.x)<.01&&Math.abs(b.x-p.x)<.01||Math.abs(a.y-b.y)<.01&&Math.abs(b.y-p.y)<.01)&&((b.x-a.x)*(p.x-b.x)+(b.y-a.y)*(p.y-b.y)>=0))result.pop();else break;}result.push(p);}return result;}
function orthogonalLeg(a:Point,b:Point,boxes:RouteBox[]):Point[]|null{
 const clear=(p:Point,q:Point)=>!boxes.some(r=>segmentCrossesBox(p,q,r));
 if(Math.abs(a.x-b.x)<.01||Math.abs(a.y-b.y)<.01){if(clear(a,b))return [a,b];}
 for(const turn of [{x:a.x,y:b.y},{x:b.x,y:a.y}])if(clear(a,turn)&&clear(turn,b))return simplify([a,turn,b]);
 const minX=Math.min(a.x,b.x)-200,minY=Math.min(a.y,b.y)-200,maxX=Math.max(a.x,b.x)+200,maxY=Math.max(a.y,b.y)+200;
 const nearby=boxes.filter(r=>r.x<maxX&&r.x+r.width>minX&&r.y<maxY&&r.y+r.height>minY).sort((r,s)=>Math.hypot(r.x-(a.x+b.x)/2,r.y-(a.y+b.y)/2)-Math.hypot(s.x-(a.x+b.x)/2,s.y-(a.y+b.y)/2)).slice(0,80);
 const xs=[...new Set([a.x,b.x,...nearby.flatMap(r=>[r.x,r.x+r.width])])].sort((a,b)=>a-b),ys=[...new Set([a.y,b.y,...nearby.flatMap(r=>[r.y,r.y+r.height])])].sort((a,b)=>a-b),ny=ys.length,size=xs.length*ny;
 if(size>30000)return null;
 const start=xs.indexOf(a.x)*ny+ys.indexOf(a.y),end=xs.indexOf(b.x)*ny+ys.indexOf(b.y),cost=new Float64Array(size).fill(Infinity),previous=new Int32Array(size).fill(-1),closed=new Uint8Array(size),heap:{id:number;score:number}[]=[];
 const push=(id:number,score:number)=>{let i=heap.length;heap.push({id,score});while(i>0){const p=(i-1)>>1;if(heap[p].score<=score)break;heap[i]=heap[p];i=p;}heap[i]={id,score};};
 const pop=()=>{const first=heap[0],last=heap.pop()!;if(heap.length){let i=0;while(i*2+1<heap.length){let child=i*2+1;if(child+1<heap.length&&heap[child+1].score<heap[child].score)child++;if(heap[child].score>=last.score)break;heap[i]=heap[child];i=child;}heap[i]=last;}return first.id;};
 const point=(id:number)=>({x:xs[Math.floor(id/ny)],y:ys[id%ny]});cost[start]=0;push(start,0);let visits=0;
 while(heap.length&&visits++<14000){const id=pop();if(closed[id])continue;if(id===end){const route:Point[]=[];for(let n=id;n!==-1;n=previous[n])route.unshift(point(n));const output=simplify(route);return output.every((p,i)=>!i||clear(output[i-1],p))?output:null;}closed[id]=1;const x=Math.floor(id/ny),y=id%ny,p=point(id);
  for(const [nx,nyIndex] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){if(nx<0||nx>=xs.length||nyIndex<0||nyIndex>=ny)continue;const next=nx*ny+nyIndex;if(closed[next])continue;const q=point(next);if(nearby.some(r=>inside(q,r))||!nearby.every(r=>!segmentCrossesBox(p,q,r)))continue;const amount=cost[id]+Math.abs(p.x-q.x)+Math.abs(p.y-q.y);if(amount>=cost[next])continue;cost[next]=amount;previous[next]=id;push(next,amount+Math.abs(q.x-b.x)+Math.abs(q.y-b.y));}
 }
 return null;
}
export function routeThroughPoints(start:Point,end:Point,boxes:RouteBox[],waypoints:Point[]=[]):{points:Point[];warning:string}{
 const anchors=[start,...waypoints,end],output:Point[]=[];let warning='';
 if(waypoints.some(p=>boxes.some(r=>inside(p,r))))warning='Ручная точка перекрывает объект или подпись.';
 for(let i=1;i<anchors.length;i++){const a=anchors[i-1],b=anchors[i],leg=orthogonalLeg(a,b,boxes);if(leg)output.push(...leg);else{warning=warning||'Не найден свободный обход. Переместите точку или выберите автоматический маршрут.';output.push(a,{x:b.x,y:a.y},b);}}
 return {points:simplify(output),warning};
}
export function manualRoute(project:Project,view:View,relationId:string){
 const r=project.relations.find(r=>r.id===relationId),style=view.edgeStyles?.[relationId];if(!r||!style?.points?.length)return null;
 const a=endpoint(project,view.placements,r.from,style.sourceSide||'right',style.sourceSlot??1),b=endpoint(project,view.placements,r.to,style.targetSide||'left',style.targetSlot??0);if(!a||!b)return null;
 const boxes:RouteBox[]=view.placements.map(n=>n.objectId===r.from||n.objectId===r.to?{x:n.x+16,y:n.y+104,width:212,height:SYMBOL_HEIGHT-100}:{x:n.x-12,y:n.y-12,width:SYMBOL_WIDTH+24,height:SYMBOL_HEIGHT+24});
 boxes.push(...figureObstacles(view.figures));
 const stub=(p:Point,side:Side)=>({x:p.x+(side==='left'?-24:side==='right'?24:0),y:p.y+(side==='top'?-24:side==='bottom'?10:0)});
 const from=stub(a,style.sourceSide||'right'),to=stub(b,style.targetSide||'left'),route=routeThroughPoints(from,to,boxes,style.points);
 return {points:simplify([a,...route.points,b]),warning:route.warning};
}

type Link = {id:string;from:string;to:string;label:string;projected?:boolean;controlOnly?:boolean};
export type RoutePorts = Required<Pick<EdgeStyle,'sourceSide'|'targetSide'|'sourceSlot'|'targetSlot'>>;
type DrawnRoute = RoutePorts & {points:Point[];label:Point;labelAnchor?:Point;labelHidden:boolean};

function facingSides(a:Point,b:Point):[Side,Side]{
 const dx=b.x-a.x,dy=b.y-a.y;
 if(Math.abs(dx)>=Math.abs(dy))return dx>=0?['right','left']:['left','right'];
 return dy>=0?['bottom','top']:['top','bottom'];
}

function routeSides(a:Placement,b:Placement,style?:EdgeStyle):[Side,Side]{
 const [source,target]=facingSides(a,b);
 return [style?.sourceSide||(style?.points?.length?'right':source),style?.targetSide||(style?.points?.length?'left':target)];
}

function pointsOutward(from:Point,to:Point,side:Side){
 switch(side){
  case 'left':return to.x<from.x;
  case 'right':return to.x>from.x;
  case 'top':return to.y<from.y;
  case 'bottom':return to.y>from.y;
 }
}

function availableSlots(preferred:PortSlot,fixed:boolean):PortSlot[]{
 return fixed?[preferred]:[preferred,preferred===0?1:0];
}

function approachRoute(from:Point,to:Point,boxes:RouteBox[],fraction:number):Point[]|undefined{
 const x=from.x+(to.x-from.x)*fraction;
 const points=[from,{x,y:from.y},{x,y:to.y},to];
 if(points.every((point,i)=>!i||!boxes.some(box=>segmentCrossesBox(points[i-1],point,box))))return simplify(points);
}

function routeSegments(points:Point[]){
 return points.slice(1).map((end,i)=>({start:points[i],end,length:distance(points[i],end)}));
}

export function closestRoutePoint(points:Point[],position:Point){
 const segments=routeSegments(points),total=segments.reduce((sum,segment)=>sum+segment.length,0);
 let best={point:points[0],ratio:0},gap=Infinity,travel=0;
 for(const {start,end,length} of segments){
  if(!length)continue;
  const fraction=Math.max(0,Math.min(1,((position.x-start.x)*(end.x-start.x)+(position.y-start.y)*(end.y-start.y))/length**2));
  const point={x:start.x+(end.x-start.x)*fraction,y:start.y+(end.y-start.y)*fraction};
  const amount=distance(position,point);
  if(amount<gap){best={point,ratio:(travel+length*fraction)/total};gap=amount;}
  travel+=length;
 }
 return best;
}

function routeLabel(points:Point[],text:string,obstacles:RouteBox[],used:RouteBox[],style?:EdgeStyle){
 const segments=routeSegments(points);
 const total=segments.reduce((sum,segment)=>sum+segment.length,0);
 const at=(ratio:number)=>{
  let remaining=total*ratio;
  for(const segment of segments){
   if(remaining<=segment.length&&segment.length>0){
    const t=remaining/segment.length;
    return {x:segment.start.x+(segment.end.x-segment.start.x)*t,y:segment.start.y+(segment.end.y-segment.start.y)*t};
   }
   remaining-=segment.length;
  }
  return points[0];
 };
 const anchors=[.5,.42,.58,.34,.66,.26,.74,.18,.82,.11,.89].map(at);
 const width=Math.max(46,Math.min(170,22+Array.from(text).length*6));
 const box=(point:Point)=>({x:point.x-width/2,y:point.y-14,width,height:28});
 const touches=(a:RouteBox,b:RouteBox)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
 const free=(point:Point)=>{
  const bounds=box(point);
  return !obstacles.some(item=>touches(bounds,item))&&!used.some(item=>touches(bounds,item));
 };
 if(style?.labelOffset||style?.labelPosition!==undefined){
  const anchor=at(style.labelPosition??.5),offset=style.labelOffset;
  const point=offset?{x:anchor.x+offset.x,y:anchor.y+offset.y}:anchor;
  return {point,box:box(point),anchor:distance(point,anchor)>.01?anchor:undefined,hidden:false};
 }
 for(const anchor of anchors)if(free(anchor))return {point:anchor,box:box(anchor),anchor:undefined,hidden:false};
 for(const anchor of anchors){
  for(const [dx,dy] of [[0,-20],[0,20],[-20,0],[20,0]]){
   const point={x:anchor.x+dx,y:anchor.y+dy};
   if(free(point))return {point,box:box(point),anchor,hidden:false};
  }
 }
 return {point:anchors[0],box:box(anchors[0]),anchor:undefined,hidden:true};
}

function parallelRoute(from:Point,to:Point,boxes:RouteBox[],horizontal:boolean,desired:number,used:number[]){
 const straight=(value:number):[Point,Point]=>horizontal?[{x:from.x,y:value},{x:to.x,y:value}]:[{x:value,y:from.y},{x:value,y:to.y}];
 const along=(p:Point)=>horizontal?p.x:p.y;
 const across=(p:Point)=>horizontal?p.y:p.x;
 const lo=Math.min(along(from),along(to)),hi=Math.max(along(from),along(to));
 const blocking=boxes.filter(box=>{
  const start=horizontal?box.x:box.y,end=start+(horizontal?box.width:box.height);
  return start<hi&&end>lo;
 });
 const bounds=blocking.flatMap(box=>{
  const start=across(box),size=horizontal?box.height:box.width;
  return [start-12,start+size+12];
 });
 const values=[...new Set([desired,...bounds,...used.flatMap(n=>[n-34,n+34])])].sort((a,b)=>Math.abs(a-desired)-Math.abs(b-desired));
 let attempts=0;
 for(const value of values){
  if(used.some(n=>Math.abs(n-value)<34))continue;
  const guide=straight(value);
  if(blocking.some(box=>segmentCrossesBox(guide[0],guide[1],box)))continue;
  const route=routeThroughPoints(from,to,boxes,guide);
  if(!route.warning){
   used.push(value);
   return route;
  }
  if(++attempts>=4)break;
 }
 return null;
}

export function architectureRoutes(project:Project,view:View,links:Link[]):Map<string,DrawnRoute>{
 const placements=new Map(view.placements.map(item=>[item.objectId,item]));
 const objects=new Map(project.objects.map(item=>[item.id,item]));
 const objectBox=(node:Placement):RouteBox=>({x:node.x+10,y:node.y-8,width:SYMBOL_WIDTH-20,height:SYMBOL_HEIGHT+16});
 const obstacles=view.placements.map(node=>({id:node.objectId,box:objectBox(node)}));
 const figureBoxes=figureObstacles(view.figures);
 const usedLabels:RouteBox[]=[];
 const lanes=new Map<string,number[]>();
 const groups=new Map<string,Link[]>();
 const incoming=new Map<string,Link[]>();
 const pair=(link:Link)=>JSON.stringify([link.from,link.to].sort());
 for(const link of links){
  if(link.controlOnly)continue;
  const key=pair(link),group=groups.get(key);
  if(group)group.push(link);else groups.set(key,[link]);
  const a=placements.get(link.from),b=placements.get(link.to),style=view.edgeStyles?.[link.id];
  if(!a||!b||link.projected||style?.points?.length)continue;
  const [sourceSide,targetSide]=routeSides(a,b,style);
  if(sourceSide!=='right'||targetSide!=='left'||b.x-a.x<SYMBOL_WIDTH)continue;
  const approaches=incoming.get(link.to);
  if(approaches)approaches.push(link);else incoming.set(link.to,[link]);
 }
 const approachOrder=new Map<string,{index:number;count:number}>();
 for(const group of incoming.values()){
  if(new Set(group.map(link=>link.from)).size<2)continue;
  group.sort((a,b)=>placements.get(a.from)!.y-placements.get(b.from)!.y);
  group.forEach((link,index)=>approachOrder.set(link.id,{index,count:group.length}));
 }
 const output=new Map<string,DrawnRoute>();
 for(const link of links){
  const a=placements.get(link.from),b=placements.get(link.to),source=objects.get(link.from),target=objects.get(link.to);
  if(!a||!b||!source||!target)continue;
  const style=link.projected?undefined:view.edgeStyles?.[link.id];
  const group=groups.get(pair(link)),index=link.controlOnly?0:group!.indexOf(link),lane=link.controlOnly?0:(index-(group!.length-1)/2)*32;
  const [sourceSide,targetSide]=routeSides(a,b,style);
  let sourceSlot=style?.sourceSlot??(style?.sourceSide||style?.points?.length?1:index%2===0?1:0);
  const atPort=(node:Placement,kind:typeof source.kind,side:Side,slot:PortSlot)=>{
   const anchor=symbolAnchor(kind,side,slot);
   return {x:node.x+anchor.x,y:node.y+anchor.y};
  };
  let start=atPort(a,source.kind,sourceSide,sourceSlot);
  const approach=approachOrder.get(link.id);
  const middleApproach=approach?(approach.count-1)/2:0;
  let automaticSlot:PortSlot=style?.targetSide||style?.points?.length?0:index%2===0?0:1;
  if(approach&&approach.index!==middleApproach){
   automaticSlot=approach.index<middleApproach?0:1;
  }else if(!style?.points?.length&&group?.length===1&&sourceSide==='right'&&targetSide==='left'&&a.x<b.x&&Math.abs(a.y-b.y)<=20){
   const portMidpoint=(symbolAnchor(target.kind,'left',0).y+symbolAnchor(target.kind,'left',1).y)/2;
   automaticSlot=start.y>b.y+portMidpoint?1:0;
  }
  let targetSlot=style?.targetSlot??automaticSlot;
  let end=atPort(b,target.kind,targetSide,targetSlot);
  // The first text row starts at 108px. Keep two pixels of clearance above it.
  const labelArea=(node:Placement)=>({x:node.x+12,y:node.y+106,width:SYMBOL_WIDTH-24,height:SYMBOL_HEIGHT-104});
  const figureArea=(node:Placement,kind:typeof source.kind)=>{
   const x=symbolAnchor(kind,'left').x,y=symbolAnchor(kind,'top').y;
   return {x:node.x+x,y:node.y+y,width:symbolAnchor(kind,'right').x-x,height:symbolAnchor(kind,'bottom').y-y};
  };
  const otherBoxes=[...obstacles.filter(item=>item.id!==link.from&&item.id!==link.to).map(item=>item.box),...figureBoxes];
  const boxes=[...otherBoxes,figureArea(a,source.kind),figureArea(b,target.kind),labelArea(a),labelArea(b)];
  const manual=style?.points?.length?manualRoute(project,view,link.id):null;
  let points=manual?.points;
  // Keep explicit ports and the assigned order at shared targets.
  if(!style?.points?.length&&group?.length===1){
   const sources=availableSlots(sourceSlot,style?.sourceSlot!==undefined);
   const targets=availableSlots(targetSlot,style?.targetSlot!==undefined||!!approach);
   direct: for(const toSlot of targets)for(const fromSlot of sources){
    const from=atPort(a,source.kind,sourceSide,fromSlot),to=atPort(b,target.kind,targetSide,toSlot);
    if(!pointsOutward(from,to,sourceSide)||!pointsOutward(to,from,targetSide)||boxes.some(box=>segmentCrossesBox(from,to,box)))continue;
    sourceSlot=fromSlot;targetSlot=toSlot;
    start=from;end=to;points=[start,end];
    break direct;
   }
  }
  if(!points){
   const stub=(point:Point,side:Side)=>{
    const outside=(length:number)=>({x:point.x+(side==='left'?-length:side==='right'?length:0),y:point.y+(side==='top'?-length:side==='bottom'?10:0)});
    const spread=outside(22+Math.min(index*8,64));
    return otherBoxes.some(box=>segmentCrossesBox(point,spread,box))?outside(22):spread;
   };
   const from=stub(start,sourceSide),to=stub(end,targetSide);
   const middle={x:(from.x+to.x)/2,y:(from.y+to.y)/2};
   const horizontal=Math.abs(b.x-a.x)>=Math.abs(b.y-a.y);
   const key=pair(link),used=lanes.get(key)||[];
   const parallel=!link.controlOnly&&group!.length>1?
    parallelRoute(from,to,boxes,horizontal,(horizontal?middle.y:middle.x)+lane,used):null;
   if(parallel)lanes.set(key,used);
   // Turn longer approaches closer to the target so they meet the inner lines near the port.
   const separated=approach&&from.x<to.x?approachRoute(from,to,boxes,.35+.55*Math.abs(approach.index-middleApproach)/middleApproach):undefined;
   const route=parallel?.points??separated??routeThroughPoints(from,to,boxes).points;
   points=simplify([start,...route,end]);
  }
  const placed=routeLabel(points,link.label,boxes,usedLabels,style);
  if(!style?.hideLabel&&!placed.hidden)usedLabels.push(placed.box);
  output.set(link.id,{points,label:placed.point,labelAnchor:placed.anchor,labelHidden:placed.hidden,sourceSide,targetSide,sourceSlot,targetSlot});
 }
 return output;
}

