export const panelNames={header:'BAR',breadcrumbs:'Навигационный путь',project:'Библиотека и проект',tools:'Инструменты',inspector:'Свойства',minimap:'Мини-карта'} as const;
export type PanelId=keyof typeof panelNames;
export const panelIds=Object.keys(panelNames) as PanelId[];
export type Size={width:number;height:number};
export type PanelRect={x:number;y:number;width:number;height:number;collapsed:boolean;hidden:boolean};
type PanelPosition=Size&Pick<PanelRect,'x'|'y'>&{viewport:Size};
export type Workspace={version:5;viewport:Size;grid:number;panels:Record<PanelId,PanelRect>;positions?:Partial<Record<PanelId,PanelPosition>>};
export const limits:Record<PanelId,{min:Size;max:Size}>={
 header:{min:{width:462,height:46},max:{width:650,height:100}},
 breadcrumbs:{min:{width:180,height:28},max:{width:1100,height:96}},
 project:{min:{width:220,height:300},max:{width:460,height:1200}},
 tools:{min:{width:484,height:48},max:{width:560,height:160}},
 inspector:{min:{width:280,height:340},max:{width:600,height:1300}},
 minimap:{min:{width:144,height:96},max:{width:600,height:400}},
};
export function screenSize():Size{return {width:innerWidth,height:innerHeight};}
const finite=(v:unknown,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?v:fallback;
export const clamp=(v:number,min:number,max:number)=>Math.min(Math.max(min,max),Math.max(min,v));
export function displaySize(rect:PanelRect,autoHeight=0):Size{return rect.collapsed?{width:36,height:36}:{width:rect.width,height:Math.max(rect.height,autoHeight)};}
export function constrain(id:PanelId,rect:PanelRect,screen:Size):PanelRect{
 const bound=limits[id];const width=clamp(rect.width,bound.min.width,Math.min(bound.max.width,screen.width-32)),height=clamp(rect.height,bound.min.height,Math.min(bound.max.height,screen.height-64));const size=displaySize({...rect,width,height});
 return {...rect,width,height,x:clamp(rect.x,16,screen.width-size.width-16),y:clamp(rect.y,16,screen.height-size.height-40)};
}
export type ResizeDirection='n'|'s'|'e'|'w'|'ne'|'nw'|'se'|'sw';
export function resizeFromEdge(id:PanelId,rect:PanelRect,direction:ResizeDirection,dx:number,dy:number,screen:Size,grid=1,autoHeight=0):PanelRect{
 const bound=limits[id],minHeight=Math.max(bound.min.height,autoHeight);
 const stepX=Math.round(dx/grid)*grid,stepY=Math.round(dy/grid)*grid;
 let left=rect.x,right=rect.x+rect.width,top=rect.y,bottom=rect.y+rect.height;
 if(direction.includes('w'))left=clamp(rect.x+stepX,Math.max(16,right-bound.max.width),right-bound.min.width);
 if(direction.includes('e'))right=clamp(right+stepX,left+bound.min.width,Math.min(screen.width-16,left+bound.max.width));
 if(direction.includes('n'))top=clamp(rect.y+stepY,Math.max(16,bottom-bound.max.height),bottom-minHeight);
 if(direction.includes('s'))bottom=clamp(bottom+stepY,top+minHeight,Math.min(screen.height-40,top+bound.max.height));
 return constrain(id,{...rect,x:left,y:top,width:right-left,height:bottom-top,collapsed:false},screen);
}
export function defaults(viewport:Size):Workspace{
 const w=viewport.width,h=viewport.height;const rect=(x:number,y:number,width:number,height:number,hidden=false):PanelRect=>({x,y,width,height,hidden,collapsed:false});
 const right=w>1150?360:40;
 const panels={header:rect(w-498,20,478,48),breadcrumbs:rect(20,20,420,28),project:rect(20,120,234,h-182),tools:rect(20,60,492,48),inspector:rect(w-336,104,316,h-168,w<=1150),minimap:rect(w-right-224,h-212,208,136)};
 return resolveWorkspace({version:5,viewport,grid:8,panels:Object.fromEntries(panelIds.map(id=>[id,constrain(id,panels[id],viewport)])) as Workspace['panels']});
}
export function normalizeWorkspace(value:unknown,viewport:Size):Workspace{
 const fallback=defaults(viewport);
 const p=(value&&typeof value==='object'?value:{}) as Partial<Omit<Workspace,'version'|'panels'>>&{version?:number;panels?:Record<string,Partial<PanelRect>>};
 if(![1,2,3,4,5].includes(p.version||0)||!p.panels)return fallback;
 const old=p.viewport&&Number.isFinite(p.viewport.width)&&p.viewport.width>0&&Number.isFinite(p.viewport.height)&&p.viewport.height>0?p.viewport:viewport;
 const restoreLegacyVisibility=(p.version||0)<4&&panelIds.every(id=>p.panels![id]?.hidden===true);
 const legacy=p.version===1,panels={} as Workspace['panels'];
 for(const id of panelIds){
  let raw=p.panels[id];const d=fallback.panels[id];
  if(legacy){
   const header=p.panels.header,context=p.panels.context;
   if(id==='header'&&header)raw={...header,width:336,height:56};
   if(id==='breadcrumbs'&&context)raw={...context,y:Math.max(16,finite(context.y,80)-40),width:Math.min(600,finite(context.width,420)),height:28};
  }
  if(p.version===2&&id==='header'){const previous=p.panels.header,files=p.panels.files;raw={...(previous||files||d),width:336,height:56,hidden:previous?previous.hidden===true&&(!files||files.hidden===true):files?.hidden===true};}
  if(!raw||typeof raw!=='object'){panels[id]=d;continue;}
  const previousWidth=finite(raw.width,d.width),previousHeight=finite(raw.height,d.height);
  const compactLegacy=(p.version||0)<5&&(id==='header'||id==='tools');
  const width=compactLegacy?(id==='header'?Math.max(d.width,previousWidth):Math.min(d.width,previousWidth)):previousWidth;
  const height=compactLegacy?Math.min(d.height,previousHeight):previousHeight;
  const collapsed=id==='minimap'&&raw.collapsed===true;
  const oldSize=displaySize({...d,...raw,width:previousWidth,height:previousHeight,collapsed});
  const size=displaySize({...d,width,height,collapsed});
  const x=finite(raw.x,d.x)*Math.max(1,viewport.width-size.width)/Math.max(1,old.width-oldSize.width);
  const y=finite(raw.y,d.y)*Math.max(1,viewport.height-size.height)/Math.max(1,old.height-oldSize.height);
  panels[id]=constrain(id,{x,y,width,height,collapsed,hidden:id==='header'?false:restoreLegacyVisibility?d.hidden:raw.hidden===true},viewport);
 }
 const positions:Workspace['positions']={};
 for(const id of panelIds){
  const position=p.positions?.[id];
  if(position?.viewport&&[position.x,position.y,position.width,position.height,position.viewport.width,position.viewport.height].every(Number.isFinite)&&
   position.width>0&&position.height>0&&position.viewport.width>0&&position.viewport.height>0)positions[id]=position;
 }
 const normalized:Workspace={version:5,viewport,grid:[4,8,16].includes(p.grid||0)?p.grid!:8,panels};
 return Object.keys(positions).length?{...normalized,positions}:resolveWorkspace(normalized);
}
const storageKey='service-atlas:workspace:v1';
export function readWorkspace(viewport:Size){try{return normalizeWorkspace(JSON.parse(localStorage.getItem(storageKey)||'null'),viewport);}catch{return defaults(viewport);}}
export function storeWorkspace(value:Workspace){try{localStorage.setItem(storageKey,JSON.stringify(value));return true;}catch{return false;}}
export type Guide={axis:'x'|'y';at:number};
export function snapMove(id:PanelId,rect:PanelRect,workspace:Workspace,free=false,heights:PanelHeights={}):{rect:PanelRect;guides:Guide[]}{
 const step=workspace.grid;let next={...rect,x:free?rect.x:Math.round(rect.x/step)*step,y:free?rect.y:Math.round(rect.y/step)*step};const guides:Guide[]=[];
 if(!free){const own=displaySize(rect,heights[id]),others=panelIds.filter(other=>other!==id&&!workspace.panels[other].hidden).map(other=>visualRect(other,workspace.panels[other],heights));
  for(const axis of ['x','y'] as const){const extent=axis==='x'?own.width:own.height;let best=7,target=0,adjust=0;const candidates=[16,axis==='x'?workspace.viewport.width/2:workspace.viewport.height/2,(axis==='x'?workspace.viewport.width:workspace.viewport.height)-16];
   for(const other of others){const n=axis==='x'?other.width:other.height;candidates.push(other[axis],other[axis]+n/2,other[axis]+n);}
   for(const at of candidates)for(const offset of [0,extent/2,extent]){const distance=at-(rect[axis]+offset);if(Math.abs(distance)<best){best=Math.abs(distance);target=at;adjust=distance;}}
   if(best<7){next[axis]=rect[axis]+adjust;guides.push({axis,at:target});}
  }
 }
 return {rect:constrain(id,next,workspace.viewport),guides};
}
// Find a genuinely free camera area. These are fit margins, never clipping boundaries.
export function freeCanvasPadding(workspace:Workspace){
 const {width,height}=workspace.viewport;
 const blocks=panelIds.filter(id=>!workspace.panels[id].hidden).map(id=>{const r=workspace.panels[id],s=displaySize(r),y=r.y;return {left:Math.max(0,r.x-12),top:Math.max(0,y-12),right:Math.min(width,r.x+s.width+12),bottom:Math.min(height,y+s.height+12)};});
 const xs=[...new Set([16,width-16,...blocks.flatMap(r=>[r.left,r.right])])].sort((a,b)=>a-b),ys=[...new Set([16,height-40,...blocks.flatMap(r=>[r.top,r.bottom])])].sort((a,b)=>a-b);
 let best={left:width*.1,top:height*.2,right:width*.9,bottom:height*.8},score=0;
 for(let a=0;a<xs.length-1;a++)for(let b=a+1;b<xs.length;b++)for(let c=0;c<ys.length-1;c++)for(let d=c+1;d<ys.length;d++){const area=(xs[b]-xs[a])*(ys[d]-ys[c]);if(area<=score||xs[b]-xs[a]<220||ys[d]-ys[c]<150)continue;if(blocks.some(r=>xs[a]<r.right&&xs[b]>r.left&&ys[c]<r.bottom&&ys[d]>r.top))continue;score=area;best={left:xs[a],right:xs[b],top:ys[c],bottom:ys[d]};}
 return {left:`${best.left+12}px`,right:`${width-best.right+12}px`,top:`${best.top+12}px`,bottom:`${height-best.bottom+12}px`} as const;
}


export type PanelHeights=Partial<Record<PanelId,number>>;
export const panelGap=1;
function visualRect(id:PanelId,rect:PanelRect,heights:PanelHeights):PanelRect{
 return {...rect,...displaySize(rect,heights[id]||0)};
}
function overlaps(a:PanelRect,b:PanelRect){return a.x<b.x+b.width+panelGap&&a.x+a.width+panelGap>b.x&&a.y<b.y+b.height+panelGap&&a.y+a.height+panelGap>b.y;}
function nearestFree(rect:PanelRect,placed:PanelRect[],screen:Size):PanelRect|null{
 const maxX=screen.width-rect.width-16,maxY=screen.height-rect.height-40;
 if(maxX<16||maxY<16)return null;
 const xs=[clamp(rect.x,16,maxX),16,maxX],ys=[clamp(rect.y,16,maxY),16,maxY];
 for(const other of placed){xs.push(other.x-rect.width-panelGap,other.x+other.width+panelGap);ys.push(other.y-rect.height-panelGap,other.y+other.height+panelGap);}
 let best:PanelRect|null=null,score=Infinity;
 for(const x of xs)for(const y of ys){if(x<16||x>maxX||y<16||y>maxY)continue;const distance=(x-rect.x)**2+(y-rect.y)**2;if(distance>=score)continue;const candidate={...rect,x,y};if(!placed.some(other=>overlaps(candidate,other))){best=candidate;score=distance;}}
 return best;
}
export function resolveWorkspace(workspace:Workspace,heights:PanelHeights={}):Workspace{
 const visible=panelIds.filter(id=>!workspace.panels[id].hidden);
 const placedHere=(id:PanelId)=>{
  const viewport=workspace.positions?.[id]?.viewport;
  return viewport?.width===workspace.viewport.width&&viewport.height===workspace.viewport.height;
 };
 visible.sort((a,b)=>Number(placedHere(b))-Number(placedHere(a)));
 function pack(compact:boolean){
  const panels={...workspace.panels},placed:PanelRect[]=[];
  for(const id of visible){const old=panels[id],base=compact&&!old.collapsed?{...old,...limits[id].min}:old;const actual=visualRect(id,base,heights),free=nearestFree(actual,placed,workspace.viewport);if(!free)return null;placed.push(free);panels[id]={...base,x:free.x,y:free.y};}
  return {...workspace,panels};
 }
 const full=pack(false);if(full)return full;
 const compact=pack(true);if(compact)return compact;
 // Deterministic shelves at readable minimum sizes if nearest placements fragment the space.
 const panels={...workspace.panels};let x=16,y=16,rowHeight=0;
 const order=[...visible].sort((a,b)=>Math.max(limits[b].min.height,heights[b]||0)-Math.max(limits[a].min.height,heights[a]||0));
 for(const id of order){const panel=panels[id],base=panel.collapsed?panel:{...panel,...limits[id].min},actual=visualRect(id,base,heights);if(x+actual.width>workspace.viewport.width-16){x=16;y+=rowHeight+panelGap;rowHeight=0;}panels[id]={...base,x,y};x+=actual.width+panelGap;rowHeight=Math.max(rowHeight,actual.height);}
 return {...workspace,panels};
}
export function blockMove(id:PanelId,wanted:PanelRect,previous:PanelRect,workspace:Workspace,heights:PanelHeights={}):PanelRect{
 const others=panelIds.filter(other=>other!==id&&!workspace.panels[other].hidden).map(other=>visualRect(other,workspace.panels[other],heights));
 let x=wanted.x,y=previous.y;
 for(const other of others){if(y>=other.y+other.height+panelGap||y+previous.height+panelGap<=other.y)continue;
  if(x>previous.x&&previous.x+previous.width+panelGap<=other.x)x=Math.min(x,other.x-previous.width-panelGap);
  if(x<previous.x&&previous.x>=other.x+other.width+panelGap)x=Math.max(x,other.x+other.width+panelGap);
 }
 y=wanted.y;
 for(const other of others){if(x>=other.x+other.width+panelGap||x+previous.width+panelGap<=other.x)continue;
  if(y>previous.y&&previous.y+previous.height+panelGap<=other.y)y=Math.min(y,other.y-previous.height-panelGap);
  if(y<previous.y&&previous.y>=other.y+other.height+panelGap)y=Math.max(y,other.y+other.height+panelGap);
 }
 return {...wanted,x,y};
}
export function blockResize(id:PanelId,wanted:PanelRect,start:PanelRect,workspace:Workspace,heights:PanelHeights={}):PanelRect{
 const others=panelIds.filter(other=>other!==id&&!workspace.panels[other].hidden).map(other=>visualRect(other,workspace.panels[other],heights));
 if(!others.some(other=>overlaps(wanted,other)))return wanted;
 let low=0,high=1;const at=(amount:number)=>({...start,x:start.x+(wanted.x-start.x)*amount,y:start.y+(wanted.y-start.y)*amount,width:start.width+(wanted.width-start.width)*amount,height:start.height+(wanted.height-start.height)*amount});
 for(let i=0;i<32;i++){const middle=(low+high)/2;if(others.some(other=>overlaps(at(middle),other)))high=middle;else low=middle;}
 return at(low);
}

export function settlePanel(id:PanelId,rect:PanelRect,previous:PanelRect,workspace:Workspace,heights:PanelHeights={}):PanelRect{
 const base=constrain(id,rect,workspace.viewport),actual=visualRect(id,base,heights);
 actual.y=clamp(actual.y,16,workspace.viewport.height-actual.height-40);
 const others=panelIds.filter(other=>other!==id&&!workspace.panels[other].hidden).map(other=>visualRect(other,workspace.panels[other],heights));
 if(!others.some(other=>overlaps(actual,other)))return {...base,y:actual.y};
 const free=nearestFree(actual,others,workspace.viewport);
 // Small corrections fit the panel beside its neighbours. Larger obstructions stop it at their edge.
 if(free&&Math.hypot(free.x-actual.x,free.y-actual.y)<=Math.max(8,workspace.grid))return {...base,x:free.x,y:free.y};
 const blocked=blockMove(id,base,visualRect(id,previous,heights),workspace,heights);
 const bounded={...blocked,y:clamp(blocked.y,16,workspace.viewport.height-actual.height-40)};
 return others.some(other=>overlaps(visualRect(id,bounded,heights),other))?previous:bounded;
}

// Explicit user checkpoint is separate from automatic workspace persistence.
const snapshotKey='service-atlas:workspace:snapshot:v1';
export type WorkspaceSnapshot={layout:Workspace;savedAt:string};
export function readWorkspaceSnapshot(viewport:Size):WorkspaceSnapshot|null {
 try{const value=JSON.parse(localStorage.getItem(snapshotKey)||'null');if(!value||value.version!==1||!value.layout||![4,5].includes(value.layout.version)||!value.layout.panels||typeof value.savedAt!=='string'||!Number.isFinite(Date.parse(value.savedAt)))return null;return {layout:normalizeWorkspace(value.layout,referenceViewport(value.layout,viewport)),savedAt:value.savedAt};}catch{return null;}
}
export function storeWorkspaceSnapshot(layout:Workspace):WorkspaceSnapshot|null {
 const snapshot={layout:structuredClone(layout),savedAt:new Date().toISOString()};
 try{localStorage.setItem(snapshotKey,JSON.stringify({version:1,...snapshot}));return snapshot;}catch{return null;}
}

// Keep the user's reference geometry separate from a temporary fit to the window.
function referenceViewport(value:unknown,fallback:Size):Size {
 const view=(value as {viewport?:Size}|null)?.viewport;
 return view&&Number.isFinite(view.width)&&view.width>0&&Number.isFinite(view.height)&&view.height>0?{width:view.width,height:view.height}:fallback;
}
export function readWorkspacePreference(viewport:Size):Workspace {
 try{const value=JSON.parse(localStorage.getItem(storageKey)||'null');return normalizeWorkspace(value,referenceViewport(value,viewport));}catch{return defaults(viewport);}
}
export function adaptWorkspace(preference:Workspace,viewport:Size,heights:PanelHeights={}):Workspace {
 const panels={} as Workspace['panels'];
 for(const id of panelIds){
  const source=preference.panels[id],size=displaySize(source),right=preference.viewport.width-source.x-size.width,bottom=preference.viewport.height-source.y-size.height;
  const stretch=(id==='project'||id==='inspector')&&source.height>=preference.viewport.height*.55;
  const height=stretch?source.height+viewport.height-preference.viewport.height:source.height;
  const x=source.x<=right?source.x:viewport.width-size.width-right;
  const y=stretch||source.y<=bottom?source.y:viewport.height-(source.collapsed?size.height:height)-bottom;
  const fitted=constrain(id,{...source,x,y,height},viewport);
  const position=preference.positions?.[id];
  if(position){
   const actual=displaySize(fitted,heights[id]);
   const right=position.viewport.width-position.x-position.width,bottom=position.viewport.height-position.y-position.height;
   fitted.x=clamp(position.x<=right?position.x:viewport.width-actual.width-right,16,viewport.width-actual.width-16);
   fitted.y=clamp(stretch||position.y<=bottom?position.y:viewport.height-actual.height-bottom,16,viewport.height-actual.height-40);
  }
  panels[id]=fitted;
 }
 return resolveWorkspace({...preference,viewport,panels},heights);
}
export function rememberPanelGeometry(preference:Workspace,displayed:Workspace,id:PanelId,patch:Partial<PanelRect>,heights:PanelHeights={}):Workspace {
 const source=preference.panels[id],shown=displayed.panels[id],next={...source,...patch};
 for(const key of ['x','y','width','height'] as const){const value=patch[key];if(value!==undefined)next[key]=source[key]+value-shown[key];}
 const placed={...shown,...patch};
 const changedPosition=placed.x!==shown.x||placed.y!==shown.y||placed.width!==shown.width||placed.height!==shown.height||placed.collapsed!==shown.collapsed;
 const positions=changedPosition?{...preference.positions,[id]:{x:placed.x,y:placed.y,...displaySize(placed,heights[id]),viewport:displayed.viewport}}:preference.positions;
 return {...preference,positions,panels:{...preference.panels,[id]:constrain(id,next,preference.viewport)}};
}
