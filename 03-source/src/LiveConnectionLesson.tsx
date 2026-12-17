import {useEffect,useRef,useState} from 'react';
import {Background,BackgroundVariant,BaseEdge,EdgeLabelRenderer,MarkerType,ReactFlowProvider,getSmoothStepPath,
 type Connection,type Edge,type EdgeProps} from '@xyflow/react';
import {DiagramLayer} from './DiagramLayer';
import {SymbolNode} from './SymbolNode';
import {demo,type EdgeStyle,type Relation,type View} from './domain';
import {architectureRoutes,roundedRoutePath,ROUTE_CORNER_RADIUS,type Point} from './route-model';
import {linkBundles} from './dense-links';
import {portId,symbolPorts,SYMBOL_WIDTH,SYMBOL_HEIGHT} from './object-visuals';
import {Icon} from './Icons';
import type {CardNode} from './graph-types';
import './live-lesson.css';

const lessonProject=demo();
const sender=lessonProject.objects.find(object=>object.id==='api')!;
const receiver=lessonProject.objects.find(object=>object.id==='queue')!;
const example:Relation={id:'lesson-alternate',from:sender.id,to:receiver.id,name:'Обновляет заявку',description:'',certainty:'confirmed'};
const examples=[lessonProject.relations.find(relation=>relation.id==='enqueue')!,example];
const sampleView:View={
 id:'lesson',name:'Связи в Atlas Lab',
 placements:[{objectId:sender.id,x:30,y:60},{objectId:receiver.id,x:392,y:60}],
 relationIds:examples.map(relation=>relation.id),
};
const cardTypes={card:SymbolNode};
const demoConnection:Connection={source:sender.id,target:receiver.id,sourceHandle:portId('right',1),targetHandle:portId('left',0)};
const exampleName='Передаёт повторную заявку';
const stationaryEdges=()=>[];
const fitted={padding:.14,maxZoom:1.1};

function LessonEdge({id,sourceX,sourceY,targetX,targetY,sourcePosition,targetPosition,markerEnd,data}:EdgeProps){
 const route=data?.route as Point[]|undefined;
 const [fallback,x,y]=getSmoothStepPath({sourceX,sourceY,targetX,targetY,sourcePosition,targetPosition,borderRadius:ROUTE_CORNER_RADIUS});
 const path=route?roundedRoutePath(route):fallback;
 if(data?.preview)return <path className="live-lesson-draw" d={path} pathLength={1} fill="none" aria-hidden="true"/>;
 const labelPoint=(data?.labelPoint as Point|undefined)||{x,y};
 const anchor=data?.labelAnchor as Point|undefined;
 const place={transform:`translate(-50%,-50%) translate(${labelPoint.x}px,${labelPoint.y}px)`};
 const toggle=data?.toggle as (()=>void)|undefined;
 const trace=data?.trace as (()=>void)|undefined;
 return <>
  <BaseEdge id={id} path={path} markerEnd={markerEnd} style={{stroke:data?.fresh?'var(--accent)':'var(--secondary)',strokeWidth:data?.fresh?2.4:1.5}}/>
  {anchor&&<path d={'M '+anchor.x+' '+anchor.y+' L '+labelPoint.x+' '+labelPoint.y} stroke="var(--secondary)" opacity={.65} aria-hidden="true"/>}
  <EdgeLabelRenderer>{toggle?
   <button type="button" className="edge-label bundle-label nodrag nopan" aria-label={'Раскрыть '+String(data?.label)} style={place}
    disabled={data?.running===true} onClick={event=>{event.stopPropagation();toggle();}}>{String(data?.label)}<Icon name="chevron"/></button>:
   trace?<button type="button" className="edge-label trace-label nodrag nopan" style={place}
    aria-pressed={data?.traced===true} aria-label={'Проследить связь: '+String(data?.label)}
    onClick={event=>{event.stopPropagation();trace();}}>{String(data?.label)}</button>:
   <div className="edge-label" style={place} title={String(data?.label||'')}>{String(data?.label||'')}</div>
  }</EdgeLabelRenderer>
 </>;
}
const edgeTypes={lesson:LessonEdge};

function LessonCanvas({reducedMotion}:{reducedMotion:boolean}){
 const [created,setCreated]=useState<{name:string;ports:EdgeStyle}|null>(null);
 const [pending,setPending]=useState<Connection|null>(null),[name,setName]=useState('');
 const [compact,setCompact]=useState(false),[grouped,setGrouped]=useState(false),[tracedId,setTracedId]=useState('');
 const [beat,setBeat]=useState<'idle'|'ports'|'draw'|'form'|'group'>('idle');
 const [running,setRunning]=useState(false),[notice,setNotice]=useState('');
 const timers=useRef<number[]>([]);

 function stop(){
  timers.current.forEach(id=>window.clearTimeout(id));
  timers.current=[];
  setRunning(false);
  setBeat('idle');
 }
 useEffect(()=>()=>timers.current.forEach(id=>window.clearTimeout(id)),[]);

 function reset(){
  stop();
  setCreated(null);setPending(null);setName('');setCompact(false);setGrouped(false);setTracedId('');setNotice('');
 }
 function submit(connection:Connection,title:string){
  const source=symbolPorts(sender.kind).find(port=>port.id===connection.sourceHandle);
  const target=symbolPorts(receiver.kind).find(port=>port.id===connection.targetHandle);
  setCreated({name:title.trim(),ports:{
   sourceSide:source?.side,sourceSlot:source?.id.endsWith('-1')?1:0,
   targetSide:target?.side,targetSlot:target?.id.endsWith('-1')?1:0,
  }});
  setPending(null);setName('');setNotice('');
 }
 function connect(connection:Connection){
  if(running||created||pending)return;
  if(connection.source!==sender.id||connection.target!==receiver.id){
   setNotice('Начните с «Приём заявок» и закончите на «Очередь заявок».');
   return;
  }
  setPending(connection);setNotice('');
 }
 function toggleCompact(){
  setCompact(value=>!value);
  if(!compact){setGrouped(true);setTracedId('');}
 }
 function demonstrate(){
  if(running){stop();return;}
  reset();setRunning(true);setBeat('ports');
  const schedule=(ms:number,action:()=>void)=>timers.current.push(window.setTimeout(action,ms));
  schedule(650,()=>setBeat('draw'));
  schedule(1510,()=>{setPending(demoConnection);setBeat('form');});
  schedule(2470,()=>setName(exampleName));
  schedule(3520,()=>submit(demoConnection,exampleName));
  schedule(4660,()=>setBeat('group'));
  schedule(5410,()=>{setCompact(true);setGrouped(true);});
  schedule(6450,()=>{setCompact(false);setBeat('idle');});
  schedule(7200,()=>setTracedId('lesson-created'));
  schedule(8100,stop);
 }

 const relations=created?[...examples,{id:'lesson-created',from:sender.id,to:receiver.id,name:created.name,description:'',certainty:'confirmed' as const}]:examples;
 const links=relations.map(relation=>({...relation,label:relation.name}));
 const bundle=compact?linkBundles(links)[0]:undefined;
 const drawn=bundle?[bundle]:links;
 const view={...sampleView,relationIds:relations.map(relation=>relation.id),edgeStyles:created?{'lesson-created':created.ports}:undefined};
 const routes=architectureRoutes(lessonProject,view,drawn);
 const edges:Edge[]=drawn.flatMap(link=>{
  const route=routes.get(link.id);
  if(!route)return [];
  const traced=link.id===tracedId;
  const fresh=traced||(!tracedId&&(link.id==='lesson-created'||link.id===bundle?.id));
  return [{
   id:link.id,source:link.from,target:link.to,type:'lesson',selectable:false,focusable:false,
   sourceHandle:portId(route.sourceSide,route.sourceSlot),targetHandle:portId(route.targetSide,route.targetSlot),
   markerEnd:{type:MarkerType.ArrowClosed,color:fresh?'#73a5e8':'#899bb2'},
   data:{label:link.label,labelPoint:route.label,labelAnchor:route.labelAnchor,route:route.points,fresh,running,traced,
    trace:grouped&&!compact&&!running?()=>setTracedId(link.id):undefined,
    toggle:link.id===bundle?.id?toggleCompact:undefined},
  }];
 });
 if(beat==='draw')edges.push({id:'lesson-preview',source:sender.id,target:receiver.id,type:'lesson',
  sourceHandle:demoConnection.sourceHandle,targetHandle:demoConnection.targetHandle,selectable:false,focusable:false,
  data:{preview:true}});
 const nodes:CardNode[]=sampleView.placements.map(({objectId,x,y})=>({
  id:objectId,type:'card',position:{x,y},width:SYMBOL_WIDTH,height:SYMBOL_HEIGHT,selectable:false,
  data:{object:objectId===sender.id?sender:receiver,children:0,viewCount:0,active:false,dim:false,linkEnd:!!tracedId,material:{},enter:()=>{}},
 }));
 const step=grouped?3:created?2:1;
 const instruction=pending?'Введите название и нажмите «Создать отдельную связь».':
  tracedId?'Готово. Выделены линия и оба объекта.':compact?'Нажмите на счётчик, чтобы раскрыть группу.':
  grouped?'Выберите подпись отдельной линии. Atlas выделит её концы.':
  created?'Нажмите «Связи». Три параллельные линии свернутся в одну стрелку со счётчиком.':
  'Протяните линию от точки на «Приём заявок» к точке на «Очередь заявок».';

 return <div className="live-lesson" data-beat={beat} data-reduced={reducedMotion}>
  <div className="live-lesson-header">
   <span>Учебная схема</span>
   <button type="button" className="live-lesson-links" aria-pressed={compact} disabled={!created||running} onClick={toggleCompact}><Icon name="layers"/>Связи</button>
  </div>
  <div className="live-lesson-map" aria-label="Учебное полотно с двумя объектами">
   <DiagramLayer viewKey="live-lesson" reducedMotion={reducedMotion} nodes={nodes} edges={edges}
    planDragEdges={stationaryEdges} nodeTypes={cardTypes} edgeTypes={edgeTypes} onConnect={connect}
    onEdgeClick={(_event,edge)=>{if(grouped&&!compact&&!running)setTracedId(edge.id);}}
    nodesDraggable={false} nodesConnectable={!running&&!created&&!pending} elementsSelectable={false}
    nodesFocusable={false} edgesFocusable={false} panOnDrag={false} zoomOnScroll={false} zoomOnPinch={false}
    zoomOnDoubleClick={false} deleteKeyCode={null} fitView fitViewOptions={fitted} proOptions={{hideAttribution:true}}>
    <Background variant={BackgroundVariant.Lines} color="#758aa129" gap={24} lineWidth={.6}/>
   </DiagramLayer>
   {pending&&<form className="live-lesson-form" aria-label="Связать объекты" onSubmit={event=>{
    event.preventDefault();
    if(!running&&name.trim())submit(pending,name);
   }}>
    <strong>Связать объекты</strong>
    <small>Приём заявок → Очередь заявок</small>
    <label>Новая связь<input value={name} onChange={event=>setName(event.target.value)} readOnly={running} maxLength={120}/></label>
    <div>
     <button type="submit" className="primary" disabled={running||!name.trim()}>Создать отдельную связь</button>
     <button type="button" disabled={running} onClick={()=>{setPending(null);setName('');}}>Отмена</button>
    </div>
   </form>}
  </div>
  <div className="live-lesson-footer">
   <p role="status"><strong>{step} / 3</strong>{notice||instruction}</p>
   <div className="live-lesson-actions">
    <button type="button" className="primary" onClick={demonstrate}><Icon name={running?'pause':'play'}/>{running?'Остановить':'Показать действия'}</button>
    {!created&&!pending&&!running&&<button type="button" onClick={()=>connect(demoConnection)}>Связать без перетаскивания</button>}
    <button type="button" onClick={reset}>Сначала</button>
   </div>
  </div>
 </div>;
}

export function LiveConnectionLesson({reducedMotion}:{reducedMotion:boolean}){
 return <ReactFlowProvider><LessonCanvas reducedMotion={reducedMotion}/></ReactFlowProvider>;
}
