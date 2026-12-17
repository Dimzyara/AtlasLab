import {commandLetter} from './keyboard-shortcuts';
import {createContext,useContext,useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode,type PointerEvent as ReactPointerEvent,type KeyboardEvent as ReactKeyboardEvent} from 'react';
import {createPortal} from 'react-dom';
import {clamp,defaults,displaySize,panelIds,panelNames,screenSize,snapMove,resizeFromEdge,storeWorkspace,blockResize,settlePanel,type PanelHeights,type Guide,type PanelId,type PanelRect,type ResizeDirection,type Workspace} from './workspace-model';
import './workspace.css';
import {HelpCaption,HelpTip} from './HelpTip';
import {readWorkspaceSnapshot,storeWorkspaceSnapshot,readWorkspacePreference,adaptWorkspace,rememberPanelGeometry,type WorkspaceSnapshot} from './workspace-model';
import {useMaterial,materialStyle} from './Material';

type Controller={
 layout:Workspace;layer:HTMLDivElement|null;setLayer:(v:HTMLDivElement|null)=>void;
 interacting:boolean;setInteracting:(v:boolean)=>void;ctrlHeld:boolean;
 patch:(id:PanelId,value:Partial<PanelRect>,placed?:boolean)=>void;setVisible:(id:PanelId,visible:boolean)=>void;
 saveLayout:()=>boolean;restoreLayout:()=>boolean;savedLayout:WorkspaceSnapshot|null;setGrid:(n:number)=>void;reset:()=>void;undo:()=>void;canUndo:boolean;
 heights:PanelHeights;setPanelHeight:(id:PanelId,height:number)=>void;error:string;guides:(values:Guide[])=>void;
};
const Context=createContext<Controller|null>(null);
export function useWorkspace(){const value=useContext(Context);if(!value)throw Error('Workspace provider missing');return value;}

export function WorkspaceProvider({children}:{children:ReactNode}){
 const [initialPreference]=useState(()=>readWorkspacePreference(screenSize()));
 const preferred=useRef(initialPreference);
 const [layout,setLayout]=useState(()=>adaptWorkspace(initialPreference,screenSize()));
 const [savedLayout,setSavedLayout]=useState(()=>readWorkspaceSnapshot(screenSize()));
 const [layer,setLayer]=useState<HTMLDivElement|null>(null);
 const [interacting,setInteracting]=useState(false),[ctrlHeld,setCtrlHeld]=useState(false);
 const [error,setError]=useState(''),[canUndo,setCanUndo]=useState(false);
 const current=useRef(layout),history=useRef<Workspace[]>([]),guideLayer=useRef<HTMLDivElement|null>(null);
 current.current=layout;
 const heights=useRef<PanelHeights>({});
 function guides(values:Guide[]){
  guideLayer.current?.replaceChildren(...values.map(g=>{
   const line=document.createElement('i');line.className='workspace-guide '+g.axis;
   line.style[g.axis==='x'?'left':'top']=g.at+'px';return line;
  }));
 }
 function replace(next:Workspace,remember=true,displayed=adaptWorkspace(next,screenSize(),heights.current)){
  if(JSON.stringify(next)===JSON.stringify(preferred.current)){setCanUndo(history.current.length>0);return;}
  if(remember){history.current.push(preferred.current);if(history.current.length>20)history.current.shift();}
  preferred.current=next;current.current=displayed;setLayout(displayed);setCanUndo(history.current.length>0);
  setError(storeWorkspace(next)?'':'Расположение действует до закрытия: не удалось сохранить настройки');
 }
 function patch(id:PanelId,value:Partial<PanelRect>,placed=false){
  const shown=current.current,next=rememberPanelGeometry(preferred.current,shown,id,value,heights.current);
  const preview=placed?{...shown,panels:{...shown.panels,[id]:{...shown.panels[id],...value}}}:undefined;
  replace(next,true,preview);
 }
 useEffect(()=>{
  let resizeFrame=0;
  const resize=()=>{if(resizeFrame)return;resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;const next=adaptWorkspace(preferred.current,screenSize(),heights.current);current.current=next;setLayout(next);});};
  const key=(event:KeyboardEvent)=>setCtrlHeld(event.ctrlKey);
  const blur=()=>setCtrlHeld(false);
  window.addEventListener('resize',resize);window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',blur);
  return()=>{cancelAnimationFrame(resizeFrame);window.removeEventListener('resize',resize);window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',blur);};
 },[]);
 const value:Controller={layout,layer,setLayer,interacting,setInteracting,ctrlHeld,patch,
  setVisible:(id,visible)=>{if(id==='header'&&!visible)return;patch(id,{hidden:!visible});},
  savedLayout,saveLayout:()=>{if(interacting)return false;const saved=storeWorkspaceSnapshot(preferred.current);if(!saved){setError('Не удалось сохранить расположение. Предыдущее сохранение осталось без изменений.');return false;}setSavedLayout(saved);setError('');return true;},
  restoreLayout:()=>{if(interacting)return false;const saved=readWorkspaceSnapshot(screenSize());if(!saved){setSavedLayout(null);setError('Сохранённое расположение недоступно. Текущее расположение оставлено.');return false;}setSavedLayout(saved);replace(saved.layout);return true;},
  setGrid:n=>replace({...preferred.current,grid:[4,8,16].includes(n)?n:8}),
  reset:()=>replace(defaults(screenSize())),
  undo:()=>{const previous=history.current.pop();if(previous)replace(previous,false);},
  canUndo,error,guides,heights:heights.current,setPanelHeight:(id,height)=>{if(heights.current[id]===height)return;heights.current={...heights.current,[id]:height};const next=adaptWorkspace(preferred.current,screenSize(),heights.current);current.current=next;setLayout(next);}};
 return <Context.Provider value={value}>{children}{layer&&createPortal(<>
  <div className="workspace-guides" ref={guideLayer} aria-hidden="true"/>
  {error&&<p className="workspace-feedback" role="status">{error}</p>}
 </>,layer)}</Context.Provider>;
}

export function WorkspacePreferences(){
 const ws=useWorkspace();
 const [layoutNotice,setLayoutNotice]=useState('');
 useEffect(()=>{if(!layoutNotice)return;const timer=setTimeout(()=>setLayoutNotice(''),4000);return()=>clearTimeout(timer);},[layoutNotice]);
 return <div className="workspace-options">
  <h3>Управление панелями</h3>
  <div className="settings-help-row"><span>Перемещение и размер</span><HelpTip label="Управление панелями">Потяните за край, чтобы изменить размер. Ctrl + ЛКМ перемещает панель с зазором 1 px от соседей. После отпускания панель остаётся там, где её видно. Shift отключает привязку, Escape отменяет жест. Для клавиатуры: Tab выбирает панель; Ctrl + стрелки меняют положение, Ctrl + Shift + стрелки — размер.</HelpTip></div>
  <label>Шаг привязки<select aria-label="Шаг привязки панелей" value={ws.layout.grid} onChange={e=>ws.setGrid(Number(e.target.value))}><option value={4}>4 пикселя</option><option value={8}>8 пикселей</option><option value={16}>16 пикселей</option></select></label>

  <h3>Видимые панели</h3><div className="workspace-visibility" role="group" aria-label="Видимые панели">{panelIds.map(id=><label key={id}><input type="checkbox" disabled={id==='header'} checked={!ws.layout.panels[id].hidden} onChange={e=>ws.setVisible(id,e.target.checked)}/>{panelNames[id]}</label>)}</div>
  <div className="workspace-options-actions"><button disabled={!ws.canUndo} onClick={ws.undo}>Отменить изменение</button><button onClick={ws.reset}>Сбросить расположение</button></div>
  <h3>Расположение</h3><div className="settings-help-row"><span>Локальное сохранение</span><HelpTip label="Сохранение расположения">Положение, размеры и видимость рабочих панелей сохраняются автоматически. «Сохранить расположение» создаёт отдельную точку возврата; её можно восстановить после перестановок или сброса. При уменьшении окна панели подстраиваются временно, без перезаписи выбранной компоновки. При увеличении возвращаются к ней; вручную перемещённая панель меняет только своё положение. Это локальная настройка программы. Координаты карточек схемы сохраняются командой сохранения проекта в файл .satlas. F8 открывает эти настройки.</HelpTip></div>
  <div className="workspace-layout-actions"><button disabled={ws.interacting} onClick={()=>setLayoutNotice(ws.saveLayout()?'Расположение сохранено.':'Не удалось сохранить расположение. Постоянное предупреждение показано на рабочем пространстве.')}>Сохранить расположение</button><button disabled={!ws.savedLayout||ws.interacting} onClick={()=>setLayoutNotice(ws.restoreLayout()?'Сохранённое расположение восстановлено. Его можно отменить.':'Не удалось восстановить расположение.')}>Восстановить сохранённое</button></div>
  <p className="workspace-save-status" role="status">{layoutNotice||(ws.savedLayout?'Сохранено: '+new Date(ws.savedLayout.savedAt).toLocaleString('ru-RU'):'Расположение ещё не сохранено вручную')}</p>
 </div>;
}

const directions:ResizeDirection[]=['n','s','e','w','ne','nw','se','sw'];
const cursors:Record<ResizeDirection,string>={n:'ns-resize',s:'ns-resize',e:'ew-resize',w:'ew-resize',ne:'nesw-resize',sw:'nesw-resize',nw:'nwse-resize',se:'nwse-resize'};
export function WorkspacePanel({id,children,autoHeight=0}:{id:PanelId;children:ReactNode;autoHeight?:number}){
 const ws=useWorkspace(),material=useMaterial(),rect=ws.layout.panels[id],size=displaySize(rect,autoHeight);
 const x=clamp(rect.x,16,ws.layout.viewport.width-size.width-16),y=clamp(rect.y,16,ws.layout.viewport.height-size.height-40);
 const box=useRef<HTMLDivElement>(null),abort=useRef<null|(()=>void)>(null),clickBlockedUntil=useRef(0);
 const [moving,setMoving]=useState(false);
 useLayoutEffect(()=>{ws.setPanelHeight(id,autoHeight);},[id,autoHeight]);
 useLayoutEffect(()=>()=>abort.current?.(),[ws.layout.viewport.width,ws.layout.viewport.height,rect.hidden]);
 useLayoutEffect(()=>{
  const element=box.current;
  if(element&&!moving){element.style.transform=`translate3d(${x}px,${y}px,0)`;element.style.width=size.width+'px';element.style.height=size.height+'px';}
 },[x,y,size.width,size.height,moving]);
 function raise(){
  ws.layer?.querySelectorAll<HTMLElement>('.workspace-panel').forEach(panel=>panel.style.zIndex='');
  if(box.current)box.current.style.zIndex='40';
 }
 function gesture(event:ReactPointerEvent<HTMLElement>,direction?:ResizeDirection){
  if(event.button!==0||!event.isPrimary||abort.current||(direction&&rect.collapsed))return;
  const element=box.current;if(!element)return;
  event.preventDefault();event.stopPropagation();raise();element.focus({preventScroll:true});
  const pointerId=event.pointerId,startX=event.clientX,startY=event.clientY;
  const start=direction?{...rect,x,y,width:size.width,height:size.height}:{...rect,x,y};
  let next=start,frame=0,changed=false;
  element.setPointerCapture(pointerId);clickBlockedUntil.current=Infinity;
  element.classList.add('workspace-gesture');setMoving(true);ws.setInteracting(true);
  const root=document.documentElement;
  const previousCursor=root.style.getPropertyValue('--workspace-pointer');
  root.style.setProperty('--workspace-pointer',direction?cursors[direction]:'grabbing');root.classList.add('workspace-manipulating');
  function show(){frame=0;element!.style.transform=`translate3d(${next.x}px,${next.y}px,0)`;const size=displaySize(next,autoHeight);element!.style.width=size.width+'px';element!.style.height=size.height+'px';}
  function move(e:PointerEvent){
   if(e.pointerId!==pointerId)return;
   const dx=e.clientX-startX,dy=e.clientY-startY;
   if(!changed&&Math.hypot(dx,dy)<3)return;
   changed=true;
   if(direction){const requested=resizeFromEdge(id,start,direction,dx,dy,ws.layout.viewport,e.shiftKey?1:ws.layout.grid,autoHeight);next=blockResize(id,requested,start,ws.layout,ws.heights);ws.guides([]);}
   else {
    const result=snapMove(id,{...start,x:start.x+dx,y:start.y+dy},ws.layout,e.shiftKey,ws.heights);
    next=settlePanel(id,result.rect,next,ws.layout,ws.heights);
    ws.guides(result.guides.filter(guide=>next[guide.axis]===result.rect[guide.axis]));
   }
   if(!frame)frame=requestAnimationFrame(show);
  }
  function cleanup(){
   if(frame)cancelAnimationFrame(frame);frame=0;
   element!.removeEventListener('pointermove',move);element!.removeEventListener('pointerup',up);element!.removeEventListener('pointercancel',cancel);element!.removeEventListener('lostpointercapture',cancel);
   window.removeEventListener('blur',cancel);window.removeEventListener('keydown',key,true);
   if(element!.hasPointerCapture(pointerId))element!.releasePointerCapture(pointerId);
   root.classList.remove('workspace-manipulating');
   if(previousCursor)root.style.setProperty('--workspace-pointer',previousCursor);else root.style.removeProperty('--workspace-pointer');
   element!.classList.remove('workspace-gesture');ws.guides([]);setMoving(false);ws.setInteracting(false);abort.current=null;
   clickBlockedUntil.current=performance.now()+100;
  }
  function cancel(){element!.style.transform=`translate3d(${x}px,${y}px,0)`;element!.style.width=size.width+'px';element!.style.height=size.height+'px';cleanup();}
  function up(e:PointerEvent){
   if(e.pointerId!==pointerId)return;
   move(e);
   if(frame)cancelAnimationFrame(frame);frame=0;show();
   if(changed){
    if(direction)ws.patch(id,next,true);
    else ws.patch(id,{x:next.x,y:next.y},true);
   }
   cleanup();
  }
  function key(e:KeyboardEvent){
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancel();}
   else if(['s','o'].includes(commandLetter(e))){e.preventDefault();e.stopImmediatePropagation();}
  }
  abort.current=cancel;
  element.addEventListener('pointermove',move);element.addEventListener('pointerup',up);element.addEventListener('pointercancel',cancel);element.addEventListener('lostpointercapture',cancel);
  window.addEventListener('blur',cancel);window.addEventListener('keydown',key,true);
 }
 function keyboard(event:ReactKeyboardEvent<HTMLDivElement>){
  if(event.target!==event.currentTarget||!event.ctrlKey||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
  event.preventDefault();event.stopPropagation();
  const step=ws.layout.grid,dx=event.key==='ArrowLeft'?-step:event.key==='ArrowRight'?step:0,dy=event.key==='ArrowUp'?-step:event.key==='ArrowDown'?step:0;
  const actual={...rect,x,y,width:size.width,height:size.height};
  if(event.shiftKey&&rect.collapsed)return;
  if(event.shiftKey)ws.patch(id,blockResize(id,resizeFromEdge(id,actual,'se',dx,dy,ws.layout.viewport,1,autoHeight),actual,ws.layout,ws.heights),true);
  else {const placed=settlePanel(id,{...rect,x:x+dx,y:y+dy},{...rect,x,y},ws.layout,ws.heights);ws.patch(id,{x:placed.x,y:placed.y},true);}
 }
 if(!ws.layer||rect.hidden)return null;
 return createPortal(<div ref={box} data-panel={id} className="workspace-panel" tabIndex={0} role="group" aria-label={panelNames[id]}
  aria-keyshortcuts="Control+ArrowUp Control+ArrowDown Control+ArrowLeft Control+ArrowRight"
  style={{...materialStyle(material,'panel:'+id),transform:`translate3d(${x}px,${y}px,0)`,width:size.width,height:size.height} as CSSProperties}
  onKeyDown={keyboard}
  onPointerDownCapture={e=>{if(e.ctrlKey&&e.button===0)gesture(e);}}
  onPointerDown={e=>{e.stopPropagation();raise();if(!(e.target as HTMLElement).closest('input,textarea,select,button,a,[contenteditable=true],[role=listbox],[role=option]'))box.current?.focus({preventScroll:true});}}
  onClickCapture={e=>{if(e.ctrlKey||performance.now()<clickBlockedUntil.current){e.preventDefault();e.stopPropagation();}}}
  onDoubleClickCapture={e=>{if(e.ctrlKey||performance.now()<clickBlockedUntil.current){e.preventDefault();e.stopPropagation();}}}>
  <div className="workspace-content">{children}</div>
  {!rect.collapsed&&directions.map(direction=><span key={direction} className={`workspace-edge workspace-edge-${direction}`} aria-hidden="true" onPointerDown={e=>gesture(e,direction)}/>)}
 </div>,ws.layer);
}
