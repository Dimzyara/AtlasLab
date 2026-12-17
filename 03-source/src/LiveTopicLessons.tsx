import {lazy,Suspense,useEffect,useRef,useState,type PointerEvent,type ReactNode} from 'react';
import {demo,scenarioSteps,updateObject,validate,type Project} from './domain';
import {searchModel,entityViews} from './advanced-model';
import {addNotationView} from './process-model';
import {diagramSvg,standaloneHtml} from './model-export';
import {Icon} from './Icons';
import './process-workspace.css';
import './live-topics.css';

const BpmnEditor=lazy(()=>import('./BpmnEditor').then(module=>({default:module.BpmnEditor})));
const IdefEditor=lazy(()=>import('./IdefEditor').then(module=>({default:module.IdefEditor})));
const sample=demo();
const service=sample.views.find(view=>view.id==='service')!;
const scenario=sample.scenarios.find(item=>item.id==='request')!;
const scenarioMap=diagramSvg(sample,service);

const noop=()=>{};

type Beat=readonly [time:number,action:()=>void];

function useGuide(){
 const [running,setRunning]=useState(false);
 const timers=useRef<number[]>([]);
 function cancel(){timers.current.forEach(id=>window.clearTimeout(id));timers.current=[];}
 useEffect(()=>()=>cancel(),[]);
 function stop(){cancel();setRunning(false);}
 function play(reset:()=>void,beats:Beat[]){
  if(running){stop();return;}
  reset();
  setRunning(true);
  timers.current=beats.map(([time,action])=>window.setTimeout(action,time));
  timers.current.push(window.setTimeout(stop,beats.at(-1)![0]+900));
 }
 return {running,stop,play};
}

function Topic({guide,show,reset,hint,children}:{guide:ReturnType<typeof useGuide>;show:()=>void;reset:()=>void;hint:string;children:ReactNode}){
 return <div className="live-topic" data-playing={guide.running}>
  <div className="live-topic-body">{children}</div>
  <div className="live-topic-footer">
   <p role="status">{hint}</p>
   <div className="live-lesson-actions">
    <button type="button" className="primary" onClick={show}><Icon name={guide.running?'pause':'play'}/>{guide.running?'Остановить':'Показать действия'}</button>
    <button type="button" onClick={reset}>Сначала</button>
   </div>
  </div>
 </div>;
}

function SearchLesson(){
 const guide=useGuide();
 const [project,setProject]=useState(sample),[query,setQuery]=useState(''),[selection,setSelection]=useState('');
 const [summary,setSummary]=useState(''),[applied,setApplied]=useState(false);
 const found=query.trim()?searchModel(project,{query,category:'objects',tag:'',certainty:''}):[];
 const selected=project.objects.find(object=>object.id===selection);
 const example='Хранит заявки до подтверждения';
 function reset(){guide.stop();setProject(sample);setQuery('');setSelection('');setSummary('');setApplied(false);}
 function select(id:string){
  const object=project.objects.find(item=>item.id===id);
  if(!object)return;
  setSelection(id);setSummary(object.summary);setApplied(false);
 }
 function apply(id:string,text:string){
  setProject(current=>updateObject(current,id,{summary:text.trim()}));
  setApplied(true);
 }
 function show(){guide.play(reset,[
  [300,()=>setQuery('Очередь')],
  [1250,()=>{setSelection('queue');setSummary(sample.objects.find(item=>item.id==='queue')!.summary);}],
  [2280,()=>setSummary(example)],
  [3470,()=>apply('queue',example)],
 ]);}
 const hint=applied?'Описание применено к общему объекту. Список показывает, в каких схемах видна эта правка.':
  selected?'Измените краткое описание и нажмите «Применить к модели».':
  query?'Выберите нужный объект в результатах.':'Введите «Очередь» в глобальном поиске.';
 return <Topic guide={guide} show={show} reset={reset} hint={hint}>
  <div className="live-topic-split">
   <section className="live-topic-panel" aria-label="Каталог и поиск">
    <label>Глобальный поиск<input value={query} readOnly={guide.running} placeholder="Название объекта"
     onChange={event=>setQuery(event.target.value)}/></label>
    <div className="live-topic-results">
     {found.map(item=><button key={item.key} type="button" disabled={guide.running} aria-pressed={selection===item.key.slice(2)}
      onClick={()=>select(item.key.slice(2))}>{item.name}</button>)}
     {!!query&&!found.length&&<p>Объекты не найдены.</p>}
    </div>
   </section>
   <section className="live-topic-panel" aria-label="Свойства объекта">
    {selected?<><h4>{selected.name}</h4><label>Краткое описание<textarea value={summary} readOnly={guide.running}
     onChange={event=>{setSummary(event.target.value);setApplied(false);}} rows={3}/></label>
     <button type="button" className="primary" disabled={guide.running||summary.trim()===selected.summary}
      onClick={()=>apply(selected.id,summary)}>Применить к модели</button>
     {applied&&<p>На схемах: {entityViews(project,'o:'+selected.id).map(view=>view.name).join(', ')}.</p>}
    </>:<p>Здесь появятся свойства выбранного объекта.</p>}
   </section>
  </div>
 </Topic>;
}

function ScenarioLesson(){
 const guide=useGuide();
 const map=useRef<HTMLDivElement>(null);
 const [index,setIndex]=useState(-1),[choices,setChoices]=useState<Record<string,string>>({});
 const steps=scenarioSteps(scenario,choices),step=steps[index];
 const branch=step?.paths?.length&&!choices[step.id];
 useEffect(()=>{
  const paths=map.current?.querySelectorAll<SVGPathElement>('path[data-relations]')||[];
  for(const path of paths)path.classList.toggle('lesson-active-route',!!step?.relationId&&
   (JSON.parse(path.getAttribute('data-relations')||'[]') as string[]).includes(step.relationId));
  const objects=map.current?.querySelectorAll<SVGGElement>('[data-object]')||[];
  for(const object of objects)object.classList.toggle('lesson-active-object',object.getAttribute('data-object')===step?.objectId);
 },[step?.relationId,step?.objectId]);
 function reset(){guide.stop();setIndex(-1);setChoices({});}
 function show(){guide.play(reset,[
  [350,()=>setIndex(0)],[1460,()=>setIndex(1)],[2450,()=>setChoices({s2:'no'})],[3500,()=>setIndex(2)],
 ]);}
 const hint=!step?'Запустите просмотр сценария.':branch?'Выберите исход на развилке.':
  index===steps.length-1?step.description:'Проследите выделенный шаг на схеме и нажмите «Далее».';
 return <Topic guide={guide} show={show} reset={reset} hint={hint}>
  <div className="live-topic-split scenario-topic">
   <div className="live-topic-diagram" ref={map} dangerouslySetInnerHTML={{__html:scenarioMap}}/>
   <section className="live-topic-panel" aria-label="Просмотр сценария">
    <h4>{scenario.name}</h4>
    {step?<><small>Шаг {index+1} из {steps.length}</small><strong>{step.name}</strong><p>{step.description}</p>
     {step.paths?.map(path=><button key={path.id} type="button" disabled={guide.running} aria-pressed={choices[step.id]===path.id}
      onClick={()=>setChoices(previous=>({...previous,[step.id]:path.id}))}>{path.name}</button>)}
     <div className="live-lesson-actions">
      <button type="button" disabled={guide.running||index<=0} onClick={()=>setIndex(index-1)}>Назад</button>
      <button type="button" className="primary" disabled={guide.running||!!branch||index>=steps.length-1} onClick={()=>setIndex(index+1)}>Далее →</button>
     </div>
    </>:<button type="button" className="primary" disabled={guide.running} onClick={()=>setIndex(0)}>▶ Просмотреть</button>}
   </section>
  </div>
 </Topic>;
}

type Notation='bpmn'|'idef0';
const exampleTitle:Record<Notation,string>={bpmn:'Обработка заявки',idef0:'Функции сервиса'};
function NotationLesson(){
 const guide=useGuide();
 const [notation,setNotation]=useState<Notation>('bpmn'),[name,setName]=useState('');
 const [project,setProject]=useState(sample),[viewId,setViewId]=useState(''),[editing,setEditing]=useState(false),[error,setError]=useState('');
 const current=useRef(project);
 current.current=project;
 const view=project.views.find(view=>view.id===viewId);
 function reset(){guide.stop();setProject(sample);setViewId('');setEditing(false);setName('');setError('');}
 function update(change:(project:Project)=>Project){
  try{const next=change(current.current);validate(next);current.current=next;setProject(next);setError('');return true;}
  catch(problem){setError((problem as Error).message);return false;}
 }
 function create(kind:Notation,title:string){
  if(!title.trim())return;
  try{
   const next=addNotationView(sample,title.trim(),kind);
   const added=next.views.find(view=>!sample.views.some(item=>item.id===view.id));
   if(!added)throw Error('Учебная схема не создана.');
   current.current=next;setProject(next);setViewId(added.id);setError('');
  }catch(problem){setError((problem as Error).message);}
 }
 function show(){
  const kind=notation,title=exampleTitle[kind];
  guide.play(reset,[[650,()=>setName(title)],[1730,()=>create(kind,title)],[2920,()=>setEditing(true)]]);
 }
 return <Topic guide={guide} show={show} reset={reset}
  hint={editing?'Редактор открыт. Попробуйте добавить элемент на учебную схему.':view?'Схема создана. Откройте редактор.':'Выберите нотацию и задайте название схемы.'}>
  <div className="live-topic-notation">
   <div className="live-lesson-actions" aria-label="Тип схемы">
    {(['bpmn','idef0'] as const).map(kind=><button key={kind} type="button" aria-pressed={kind===notation} disabled={guide.running}
     onClick={()=>{reset();setNotation(kind);}}>{kind==='bpmn'?'BPMN 2.0':'IDEF0'}</button>)}
   </div>
   {!view&&<form className="live-topic-panel" onSubmit={event=>{event.preventDefault();if(!guide.running)create(notation,name);}}>
    <label>Название схемы<input value={name} maxLength={100} readOnly={guide.running} onChange={event=>setName(event.target.value)}/></label>
    <button type="submit" className="primary" disabled={guide.running||!name.trim()}>Создать схему</button>
   </form>}
   {view&&!editing&&<div className="live-topic-panel"><h4>{view.name}</h4>
    <button type="button" className="primary" disabled={guide.running} onClick={()=>setEditing(true)}>Открыть редактор</button>
   </div>}
   {view&&editing&&<div className="live-topic-process">
    <Suspense fallback={<p role="status">Открываю редактор…</p>}>
     {view.notation==='bpmn'?<BpmnEditor key={view.id} project={project} view={view} readOnly={false} onPending={noop}
      onChange={xml=>update(p=>({...p,views:p.views.map(item=>item.id===view.id?{...item,bpmn:{xml}}:item)}))}/>:
      <IdefEditor key={view.id} project={project} view={view} readOnly={false} onPending={noop} update={update} onOpen={setViewId}/>}
    </Suspense>
   </div>}
   {error&&<p role="alert">{error}</p>}
  </div>
 </Topic>;
}

type Spot={x:number;y:number};
const panelHome:Spot={x:10,y:17};
const panelExample:Spot={x:52,y:50};
function WorkspaceLesson(){
 const guide=useGuide();
 const stage=useRef<HTMLDivElement>(null),panel=useRef<HTMLDivElement>(null);
 const [position,setPosition]=useState<Spot>(panelHome),[saved,setSaved]=useState<Spot|null>(null);
 const [dragging,setDragging]=useState(false),[status,setStatus]=useState('');
 const drag=useRef<{id:number;client:Spot;origin:Spot}|null>(null);
 function bounded(point:Spot){
  const area=stage.current,bar=panel.current;
  if(!area||!bar)return point;
  const maxX=Math.max(0,100*(area.clientWidth-bar.offsetWidth)/area.clientWidth);
  const maxY=Math.max(0,100*(area.clientHeight-bar.offsetHeight)/area.clientHeight);
  return {x:Math.min(maxX,Math.max(0,point.x)),y:Math.min(maxY,Math.max(0,point.y))};
 }
 function end(cancel:boolean){
  const active=drag.current;
  if(!active)return;
  drag.current=null;setDragging(false);
  if(cancel)setPosition(active.origin);
  if(panel.current?.hasPointerCapture(active.id))panel.current.releasePointerCapture(active.id);
 }
 function begin(event:PointerEvent<HTMLDivElement>){
  if(guide.running||event.button!==0||!event.ctrlKey)return;
  event.preventDefault();
  event.currentTarget.focus();
  drag.current={id:event.pointerId,client:{x:event.clientX,y:event.clientY},origin:position};
  event.currentTarget.setPointerCapture(event.pointerId);
  setDragging(true);setStatus('');
 }
 function move(event:PointerEvent<HTMLDivElement>){
  const active=drag.current,area=stage.current;
  if(!active||active.id!==event.pointerId||!area)return;
  setPosition(bounded({x:active.origin.x+(event.clientX-active.client.x)*100/area.clientWidth,
   y:active.origin.y+(event.clientY-active.client.y)*100/area.clientHeight}));
 }
 function reset(){guide.stop();end(true);setPosition(panelHome);setSaved(null);setStatus('');}
 function show(){guide.play(reset,[
  [430,()=>setStatus('Удерживаем Ctrl и перемещаем панель.')],
  [1060,()=>setPosition(bounded(panelExample))],
  [2280,()=>{setSaved(bounded(panelExample));setStatus('Учебная точка возврата сохранена.');}],
 ]);}
 return <Topic guide={guide} show={show} reset={reset}
  hint={status||'Переместите панель с зажатой клавишей Ctrl. Сохраните положение, чтобы к нему вернуться.'}>
  <div className="live-topic-workspace" ref={stage}>
   <div className="live-topic-workbar" ref={panel} tabIndex={0} aria-label="Учебная панель инструментов"
    style={{left:position.x+'%',top:position.y+'%'}} data-dragging={dragging}
    onPointerDown={begin} onPointerMove={move} onPointerUp={()=>end(false)}
    onPointerCancel={()=>end(true)} onLostPointerCapture={()=>end(true)}
    onKeyDown={event=>{
     if(event.key==='Escape'&&drag.current){event.stopPropagation();end(true);return;}
     if(!event.ctrlKey||guide.running)return;
     const delta:Record<string,Spot>={ArrowLeft:{x:-3,y:0},ArrowRight:{x:3,y:0},ArrowUp:{x:0,y:-3},ArrowDown:{x:0,y:3}};
     const offset=delta[event.key];
     if(!offset)return;
     event.preventDefault();event.stopPropagation();
     setPosition(bounded({x:position.x+offset.x,y:position.y+offset.y}));setStatus('');
    }}>
    <Icon name="layers"/><span>Инструменты</span><kbd>Ctrl</kbd>
   </div>
   <small className="live-topic-gesture">Ctrl + перетаскивание · Ctrl + стрелки</small>
  </div>
  <div className="live-lesson-actions live-topic-inset">
   <button type="button" disabled={guide.running||dragging} onClick={()=>{setSaved(position);setStatus('Учебная точка возврата сохранена.');}}>Сохранить расположение</button>
   <button type="button" disabled={guide.running||dragging||!saved} onClick={()=>{if(saved)setPosition(bounded(saved));setStatus('Панель вернулась в сохранённое положение.');}}>Восстановить сохранённое</button>
  </div>
 </Topic>;
}

function ExchangeLesson(){
 const guide=useGuide();
 const [saved,setSaved]=useState<Project|null>(null),[html,setHtml]=useState(''),[notice,setNotice]=useState(''),[writing,setWriting]=useState(false);
 function reset(){guide.stop();setSaved(null);setHtml('');setNotice('');}
 function saveCopy(){setSaved(structuredClone(sample));}
 function exportHtml(copy:Project){setHtml(standaloneHtml(copy));}
 function show(){
  const copy=structuredClone(sample);
  guide.play(reset,[[640,()=>setSaved(copy)],[1950,()=>exportHtml(copy)]]);
 }
 async function saveHtml(){
  if(!html||!window.atlas||writing)return;
  setWriting(true);setNotice('');
  try{
   const result=await window.atlas.exportFile({name:'Atlas Lab — учебная схема',extension:'html',content:html});
   if(result)setNotice('Учебный HTML сохранён.');
  }catch(error){setNotice((error as Error).message);}
  finally{setWriting(false);}
 }
 const hint=notice||(html?'HTML подготовлен. Его можно сохранить и открыть отдельно в браузере.':
  saved?'Учебная копия сохранена в памяти урока. Нажмите «HTML», чтобы подготовить экспорт.':
  'Сохраните учебную копию, затем подготовьте схему для просмотра в браузере.');
 return <Topic guide={guide} show={show} reset={reset} hint={hint}>
  <div className="live-topic-split">
   <section className="live-topic-panel" aria-label="Сохранение и экспорт">
    <h4>Atlas Lab</h4>
    <button type="button" className="primary" disabled={guide.running||!!saved} onClick={saveCopy}>Сохранить учебную копию</button>
    <button type="button" disabled={!saved||guide.running} onClick={()=>{if(saved)exportHtml(saved);}}>HTML</button>
    {html&&<button type="button" disabled={guide.running||writing||!window.atlas} onClick={()=>void saveHtml()}>Сохранить HTML на диск</button>}
   </section>
   <section className="live-topic-panel" aria-label="Предпросмотр экспорта">
    {html?<><h4>{service.name}</h4><div className="live-topic-diagram" dangerouslySetInnerHTML={{__html:scenarioMap}}/></>:
     <p>Здесь появится схема, подготовленная для HTML.</p>}
   </section>
  </div>
 </Topic>;
}

export function LiveTopicLesson({id}:{id:string}){
 switch(id){
  case 'catalogue':return <SearchLesson/>;
  case 'scenario':return <ScenarioLesson/>;
  case 'notation':return <NotationLesson/>;
  case 'workspace':return <WorkspaceLesson/>;
  case 'exchange':return <ExchangeLesson/>;
  default:return null;
 }
}

