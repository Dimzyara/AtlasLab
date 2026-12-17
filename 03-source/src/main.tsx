import {StartScreen} from './StartScreen';
import {DependencyFields} from './DependencyFields';
import {DiagramEditor} from './DiagramEditor';
import {CrmAnalysis} from './CrmAnalysis';
import type {CrmRequest} from './crm-analysis';
import {commandLetter} from './keyboard-shortcuts';
import {lazy,Suspense} from 'react';
import {addNotationView} from './process-model';
const ProcessWorkbench=lazy(()=>import('./ProcessWorkbench'));
const NotationPreview=lazy(()=>import('./NotationPreview'));
import {ObjectClassification} from './ObjectClassification';
import {objectTypeLabel,profileFor} from './model-catalog';
import {FragmentPicker} from './FragmentPicker';
import {placeFragment} from './project-tools';
import {CanvasDetail} from './CanvasDetail';
const Tutorial=lazy(()=>import('./Tutorial').then(module=>({default:module.Tutorial})));
import './large-workspace.css';
import React,{memo,useEffect,useId,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ReactFlow,ReactFlowProvider,Background,BackgroundVariant,MiniMap,Handle,Position,MarkerType,BaseEdge,EdgeLabelRenderer,getSmoothStepPath,useReactFlow,type NodeHandle,type NodeChange,type EdgeChange,type NodeProps,type Node,type EdgeProps,type Edge,type Connection} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import ELK, { type ElkNode } from 'elkjs/lib/elk-api.js';
import ElkWorker from 'elkjs/lib/elk-worker.min.js?worker';
import {demo,validate,uid,kinds,certaintyLabels,updateObject,addExisting,removePlacement,scenarioSteps,saveScenario,type Scenario,type Project,type ObjectModel,type Relation,type Kind,type Step,type Certainty,type Side,type PortSlot,type EdgeStyle} from './domain';
import './style.css';
import './scenario-editor.css';
import './layers.css';
import {ScenarioEditor} from './ScenarioEditor';
import {AppearancePanel,type SettingsSection} from './AppearancePanel';
import './interface-sections.css';
import {readAppearance,writeAppearance} from './appearance';
import {Icon} from './Icons';
import {WorkspaceProvider,WorkspacePanel,useWorkspace} from './Workspace';
import {displaySize,freeCanvasPadding,panelIds,panelNames} from './workspace-model';
import {MaterialProvider,materialStyle,materialScope,objectMaterialKey,remapObjectMaterials,type MaterialTarget} from './Material';
import {DiagramLayer,type DiagramHandle,type LayoutPositions,type LayoutRoutes} from './DiagramLayer';
import {coverage,structureLinks} from './auto-view';
import type {CanvasNode,CardNode,FigureNode} from './graph-types';
import {ElementLibrary,FigureCard,FigureGeometry,PaintControls,EdgePaintControls,libraryItems,libraryMime,type LibraryItem} from './CanvasFigures';
import {canvasPositions,copyCanvas,editCanvas,figureKey,groupCanvas,makeFigure,moveCanvas,nodeKey,orderFigures,pasteCanvas,type CanvasClipboard} from './canvas-model';
import {dashPattern,figureObstacles,isLine} from './canvas-geometry';
import {figureNames,type CanvasPaint,type Figure} from './domain';
import {SymbolNode} from './SymbolNode';
import {portId,symbolPorts,SYMBOL_WIDTH,SYMBOL_HEIGHT} from './object-visuals';
import './refinement.css';
import {CommandPopover} from './CommandPopover';
import {ConnectionSignal} from './CometFlow';
import './compact-bars.css';
import {CreateObjectDialog} from './CreateObjectDialog';
import {HelpTip} from './HelpTip';
import {NewProjectDialog,ProjectManager,LinkChooser,ContextMenu,PropertyFields,SelectionInspector,type MenuItem} from './EditorFeatures';
import {ModelExplorer,type ExplorerTab,TagsEditor} from './ModelExplorer';
import {ResearchEditor,DataEditor,MarkdownView} from './ResearchFeatures';
import {GroupLayer,RouteControls,Waypoints} from './GraphFeatures';
import {entityViews} from './advanced-model';
import {EditorDialog} from './EditorFeatures';
import {blankProject,addView,duplicateView,removeView,removeSelection,lockPlacements,alignPlacements,labelledColumnPositions,protectLockedLayout} from './editor-model';
import './symbol-nodes.css';
import './symbol-motion.css';
import {ProjectTree} from './ProjectTree';
import {ProjectionDialog,RelationCaption} from './LargeConnections';
import {projectedConnections,relationContext,type ProjectedConnection} from './large-model';
import {architectureRoutes,closestRoutePoint,rebaseManualRoutes,roundedRoutePath,ROUTE_CORNER_RADIUS,type Point} from './route-model';
import {crossingGaps,linkBundles,type LinkBundle} from './dense-links';
import './dense-links.css';
import './large-project.css';
import {installBrowserBridge} from './browser-bridge';
import {ApiError, api, saveShared, type ProjectDocument, type ProjectInfo} from './shared-api';
import {ProjectSharing, SharedProjects} from './SharedProjects';
declare global {interface Window {atlas?:{suggestIntent?:(question:string,model:string)=>Promise<string>;analyzeCrm?:(request:CrmRequest)=>Promise<unknown>;cancelCrm?:(jobId:string)=>Promise<unknown>;save:(p:Project,saveAs?:boolean)=>Promise<{file:string}|null>;open:()=>Promise<{project:Project;file:string}|null>;hasStartupFile:()=>Promise<boolean>;openStartup:()=>Promise<{project:Project;file:string}|null>;reset:()=>Promise<boolean>;dirty:(value:boolean)=>void;exportFile:(payload:{name:string;extension:string;content:string;encoding?:'text'|'data'})=>Promise<{file:string}|null>;readRecovery:()=>Promise<{project:Project;viewId:string;selection:string;savedAt:string;inspector?:{object?:ObjectModel;relation?:Relation}}|null>;saveRecovery:(value:{project:Project;viewId:string;selection:string;inspector?:{object?:ObjectModel;relation?:Relation}})=>Promise<boolean>;clearRecovery:()=>Promise<void>;exportJson:(p:Project)=>Promise<{file:string}|null>}}}
const sharedBuild=import.meta.env.MODE==='atlas-server';
const browserBuild=sharedBuild||import.meta.env.MODE==='atlas-web';
if(browserBuild)installBrowserBridge(sharedBuild);
const glyph:Record<Kind,string>={actor:'♙',system:'◈',app:'▣',database:'▤',queue:'⇥',table:'▦',procedure:'ƒ',component:'▣',interface:'↔',store:'▤',infrastructure:'▥',artifact:'◇',message:'✉',view:'◫',function:'ƒ',sequence:'⋯',activity:'▷',state:'○'};
type LabelPlacement=Pick<EdgeStyle,'labelPosition'|'labelOffset'>;
const RoutedEdge=({id,sourceX,sourceY,targetX,targetY,sourcePosition,targetPosition,data,markerEnd,markerStart,style,selected}:EdgeProps)=>{
 const maskId=useId();
 const flow=useReactFlow();
 const labelRef=useRef<HTMLButtonElement>(null);
 const drag=useRef<{id:number;screen:Point;origin:Point;moved:boolean}|null>(null);
 const suppressClick=useRef(false);
 const [labelPreview,setLabelPreview]=useState<{position:Point;anchor?:Point}|null>(null);
 const route=data?.route as Point[]|undefined;
 const [smooth,x,y]=getSmoothStepPath({sourceX,sourceY,targetX,targetY,sourcePosition,targetPosition,borderRadius:ROUTE_CORNER_RADIUS});
 const usable=route&&route.length>1&&Math.hypot(route[0].x-sourceX,route[0].y-sourceY)<8&&Math.hypot(route.at(-1)!.x-targetX,route.at(-1)!.y-targetY)<8;
 const line=usable?roundedRoutePath(route):smooth;
 const mid=labelPreview?.position||(usable&&(data?.labelPoint as Point|undefined))||{x,y};
 const gaps=usable?data?.crossings as Point[]|undefined:undefined;
 const bounds=gaps?.length&&route?{
  left:Math.min(...route.map(p=>p.x))-24,right:Math.max(...route.map(p=>p.x))+24,
  top:Math.min(...route.map(p=>p.y))-24,bottom:Math.max(...route.map(p=>p.y))+24,
 }:null;
 const labelAnchor=labelPreview?labelPreview.anchor:usable?data?.labelAnchor as Point|undefined:undefined;
 const label=String(data?.label||'');
 const context=String(data?.context||'');
 // Keep the label and its SVG leader at the same coordinates during pointer updates.
 const position={left:mid.x,top:mid.y,transform:'translate(-50%, -50%)',color:data?.labelColor as string|undefined,opacity:data?.labelOpacity as number|undefined};
 const toggleBundle=data?.toggleBundle as (()=>void)|undefined;
 const expanded=data?.bundleExpanded===true;
 const openProjection=data?.openProjection as (()=>void)|undefined;
 const selectRelation=data?.selectRelation as ((event:React.MouseEvent)=>void)|undefined;
 const saveLabel=data?.saveLabel as ((placement:LabelPlacement)=>void)|undefined;
 const edgeColor=selected&&!data?.customStroke?'var(--accent)':style?.stroke;
 const showLabel=data?.hideLabel!==true&&(data?.labelHidden!==true||selected||toggleBundle||openProjection);
 const bundleAction=(expanded?'Свернуть ':'Раскрыть ')+label;
 const comet=data?.motion===true&&data.motionStyle==='comet';
 const inlineCometLabel=comet&&!!selectRelation&&!labelAnchor&&!labelPreview;

 function labelTarget(event:React.PointerEvent<HTMLButtonElement>){
  const gesture=drag.current;
  if(!gesture||gesture.id!==event.pointerId||!route?.length)return;
  const dx=event.clientX-gesture.screen.x,dy=event.clientY-gesture.screen.y;
  if(!gesture.moved&&Math.hypot(dx,dy)<4)return;
  gesture.moved=true;
  const zoom=flow.getZoom();
  const position={x:gesture.origin.x+dx/zoom,y:gesture.origin.y+dy/zoom};
  const nearest=closestRoutePoint(route,position);
  const snapped=Math.hypot(nearest.point.x-position.x,nearest.point.y-position.y)*zoom<=14;
  return {position:snapped?nearest.point:position,anchor:snapped?undefined:nearest.point,placement:{
   labelPosition:nearest.ratio,
   labelOffset:snapped?undefined:{x:position.x-nearest.point.x,y:position.y-nearest.point.y},
  }};
 }
 function cancelLabel(pointerId:number){
  if(drag.current?.id!==pointerId)return;
  suppressClick.current=drag.current.moved;
  drag.current=null;setLabelPreview(null);
 }

 return <>
  {bounds&&gaps&&<defs><mask id={maskId} maskUnits="userSpaceOnUse" x={bounds.left} y={bounds.top} width={bounds.right-bounds.left} height={bounds.bottom-bounds.top}>
   <rect x={bounds.left} y={bounds.top} width={bounds.right-bounds.left} height={bounds.bottom-bounds.top} fill="white"/>
   {gaps.map(point=><circle key={point.x+':'+point.y} cx={point.x} cy={point.y} r={6} fill="black"/>)}
  </mask></defs>}
  {!expanded&&<g mask={bounds?'url(#'+maskId+')':undefined}>
   <BaseEdge id={id} path={line} markerEnd={markerEnd} markerStart={markerStart}
    style={{...style,strokeLinejoin:'round',stroke:edgeColor,strokeWidth:selected?Math.max(2.5,Number(style?.strokeWidth)||0):style?.strokeWidth}}/>
   {data?.motion===true&&(data.motionStyle==='comet'||data.motionStyle==='merge'||data.motionStyle==='wave'||data.motionStyle==='dash')&&
    <ConnectionSignal path={line} style={data.motionStyle} twoWay={data.twoWay===true} active={data.active===true} reverse={data.reverse===true} selected={selected===true}
     speed={Number(data.lineSpeed)||1} labelRef={inlineCometLabel?labelRef:undefined}
     labelPosition={inlineCometLabel?mid:undefined}/>}
  </g>}
  {labelAnchor&&showLabel&&<g pointerEvents="none" aria-hidden="true" opacity={style?.opacity}>
   <line x1={labelAnchor.x} y1={labelAnchor.y} x2={mid.x} y2={mid.y} stroke={edgeColor||'var(--secondary)'}
    strokeWidth={selected?1.5:1} vectorEffect="non-scaling-stroke"/>
   <circle cx={labelAnchor.x} cy={labelAnchor.y} r={2.5} fill={edgeColor||'var(--secondary)'}/>
  </g>}
  <EdgeLabelRenderer>{showLabel&&(toggleBundle?
   <button type="button" className="edge-label bundle-label nodrag nopan" aria-expanded={expanded}
    aria-label={bundleAction+'. '+context} title={bundleAction+'. '+context} style={position}
    onClick={event=>{event.stopPropagation();toggleBundle();}}>{label}<Icon name="chevron"/></button>:
   data?.projected?<button className="edge-label projection-label nodrag nopan" aria-label={context||'Связи между уровнями'}
    title={context} style={position} onClick={event=>{event.stopPropagation();openProjection?.();}}>{label}</button>:
   selectRelation?<button ref={labelRef} type="button" className={'edge-label trace-label nodrag nopan'+(inlineCometLabel?' comet-label':'')+(saveLabel?' movable-label':'')+(labelPreview?' dragging-label':'')} aria-label={'Проследить связь: '+label}
    aria-pressed={selected===true} title={[context,saveLabel?'Перетащите подпись. Рядом с линией она закрепится на ней.':''].filter(Boolean).join('\n')} style={position}
    onPointerDown={event=>{
     suppressClick.current=false;
     if(!saveLabel||!usable||event.button!==0||!event.isPrimary)return;
     event.stopPropagation();
     drag.current={id:event.pointerId,screen:{x:event.clientX,y:event.clientY},origin:mid,moved:false};
     event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerMove={event=>{const target=labelTarget(event);if(target){event.preventDefault();setLabelPreview(target);}}}
    onPointerUp={event=>{
     const target=labelTarget(event);
     cancelLabel(event.pointerId);
     if(target)saveLabel?.(target.placement);
    }}
    onPointerCancel={event=>cancelLabel(event.pointerId)}
    onLostPointerCapture={event=>cancelLabel(event.pointerId)}
    onBlur={event=>{
     const pointerId=drag.current?.id;
     if(pointerId===undefined)return;
     cancelLabel(pointerId);
     if(event.currentTarget.hasPointerCapture(pointerId))event.currentTarget.releasePointerCapture(pointerId);
    }}
    onKeyDown={event=>{
     if(event.key==='Escape'&&drag.current){
      event.preventDefault();event.stopPropagation();
      const pointerId=drag.current.id;
      suppressClick.current=true;drag.current=null;setLabelPreview(null);
      if(event.currentTarget.hasPointerCapture(pointerId))event.currentTarget.releasePointerCapture(pointerId);
     }
    }}
    onClick={event=>{event.stopPropagation();if(suppressClick.current&&event.detail){suppressClick.current=false;return;}selectRelation(event);}}>{label}</button>:
   <div className="edge-label nodrag nopan" title={context} style={position}>{label}</div>
  )}</EdgeLabelRenderer>
 </>;
};
// Explicit fixed ports prevent React Flow from dropping handle bounds whenever
// a controlled node receives a new position, including offscreen nodes.
const portGeometry=new Map<Kind,NodeHandle[]>();
function fixedPorts(kind:Kind){
 let handles=portGeometry.get(kind);
 if(!handles){
  handles=symbolPorts(kind).map(port=>({id:port.id,type:'source',position:{left:Position.Left,right:Position.Right,top:Position.Top,bottom:Position.Bottom}[port.side],x:port.x-3,y:port.y-3,width:6,height:6}));
  portGeometry.set(kind,handles);
 }
 return handles;
}
const fixedMeasurements={width:SYMBOL_WIDTH,height:SYMBOL_HEIGHT};
const nodeTypes={card:SymbolNode,figure:FigureCard};const edgeTypes={routed:RoutedEdge};
let elk:InstanceType<typeof ELK>|undefined;
const layoutEngine=()=>elk??=new ELK({workerFactory:()=>new ElkWorker()});
type SharedDocument = ProjectDocument & {account: string; viewedVersion?: number};
function App({shared}: {shared?: SharedDocument}){
 const [notationOpen,setNotationOpen]=useState(false),[notationPending,setNotationPending]=useState(false);
 const workspace=useWorkspace();
 const [appearance,setAppearance]=useState(readAppearance);
 const [pageHidden,setPageHidden]=useState(()=>document.hidden);
 const [systemDark,setSystemDark]=useState(()=>matchMedia('(prefers-color-scheme: dark)').matches);
 const dark=appearance.theme==='dark'||appearance.theme==='system'&&systemDark;
 const [measurements,setMeasurements]=useState<Record<string,{width:number;height:number}>>({});
 useEffect(()=>{const media=matchMedia('(prefers-color-scheme: dark)');const update=()=>setSystemDark(media.matches);media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
 const [systemReduced,setSystemReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);

 const [appearanceOpen,setAppearanceOpen]=useState(false),[appearanceAnchor,setAppearanceAnchor]=useState({x:innerWidth-460,y:96});
 const [settingsSection,setSettingsSection]=useState<SettingsSection>('appearance');
 const [materialReveal,setMaterialReveal]=useState<{key:string;nonce:number}|undefined>();
 const [materialNamespace,setMaterialNamespace]=useState(shared ? `shared-${shared.info.id}` : 'demo');
 const [layoutRunning,setLayoutRunning]=useState(false),[layoutSlow,setLayoutSlow]=useState(false);
 const diagram=useRef<DiagramHandle>(null),layoutGate=useRef(false),layoutTicket=useRef(0);
 useEffect(()=>{if(workspace.interacting){setAutoPlaying(false);setAppearanceOpen(false);}},[workspace.interacting]);
 const [autoPlaying,setAutoPlaying]=useState(false);
 const [deferredAction,setDeferredAction]=useState<null|(()=>void)>(null);const bypassDraft=useRef(false);
 const reducedMotion=appearance.reduceMotion||systemReduced;
 const reducedIconMotion=reducedMotion&&!appearance.iconMotionOverride;
 const reducedLineMotion=!appearance.lineMotion||appearance.reduceMotion||(systemReduced&&!appearance.lineMotionOverride);
 useEffect(()=>{const q=matchMedia('(prefers-reduced-motion: reduce)');const update=()=>setSystemReduced(q.matches);q.addEventListener('change',update);return()=>q.removeEventListener('change',update);},[]);
 useEffect(()=>{if(!writeAppearance(appearance))showMessage('Настройки действуют до закрытия: записать их не удалось.');},[appearance]);
 useEffect(()=>{const pause=()=>{setPageHidden(document.hidden);if(document.hidden)setAutoPlaying(false);};document.addEventListener('visibilitychange',pause);pause();return()=>document.removeEventListener('visibilitychange',pause);},[]);

 const [sharing,setSharing]=useState(shared?.info);
 const [previewOnly,setReadOnly]=useState(()=>{try{return !shared&&localStorage.getItem('service-atlas:readonly')==='true';}catch{return false;}});
 const forcedReadOnly=sharing?.role==='reader'||!!shared?.viewedVersion;
 const readOnly=forcedReadOnly||previewOnly;
 const [projection,setProjection]=useState<ProjectedConnection|null>(null);
 const [explorer,setExplorer]=useState<{tab:ExplorerTab;runbookId?:string}|null>(null),[focusIds,setFocusIds]=useState<string[]|null>(null);
 const [recovery,setRecovery]=useState<Awaited<ReturnType<NonNullable<Window['atlas']>['readRecovery']>>>(null),[recoveryReady,setRecoveryReady]=useState(false);
 const routeStart=useRef<{project:Project;dirty:boolean}|null>(null);
 const [scenarioStack,setScenarioStack]=useState<{viewId:string;scenarioId:string;stepIndex:number;choices:Record<string,string>}[]>([]);
 const [impact,setImpact]=useState<Map<string,string>>();
 const [starting,setStarting]=useState(!browserBuild&&!shared);
 const [project,setProjectState]=useState<Project>(()=>shared?.project??(starting?blankProject('Новый проект'):demo()));
 const pRef=useRef(project), projectGeneration=useRef(0);
 function setProject(next:Project){
  if(pRef.current===next)return;
  if(next.objects!==pRef.current.objects||next.relations!==pRef.current.relations||next.decisions!==pRef.current.decisions)setImpact(undefined);
  pRef.current=next;
  projectGeneration.current++;
  setProjectState(next);
 }
 const [projectEpoch,setProjectEpoch]=useState(0);const startupChecked=useRef(false);
 const [startupReady,setStartupReady]=useState(false),[welcomeDismissed,setWelcomeDismissed]=useState(false);
 const [viewId,setViewId]=useState(starting?project.views[0].id:shared ? shared.project.passport?.homeViewId||shared.project.views[0].id : 'service');const [selection,setSelectionState]=useState(shared||starting?'':'o:queue');
 const [denseLinks,setDenseLinks]=useState(false);
 const [bundleView,setBundleView]=useState<{scope:string;expanded:Set<string>}>(()=>({scope:'',expanded:new Set()}));
 const [diagramSelection,setDiagramSelectionState]=useState<string[]>(shared||starting?[]:['o:queue']);
 const diagramSelectionRef=useRef(diagramSelection),pointerSelection=useRef<string[]|null>(null);
 function setDiagramSelection(value:string[]|((previous:string[])=>string[])){const next=typeof value==='function'?value(diagramSelectionRef.current):value;diagramSelectionRef.current=next;setDiagramSelectionState(next);}
 function setSelection(value:string){setSelectionState(value);setDiagramSelection(value?[value]:[]);}
 const [projectManager,setProjectManager]=useState(false),[linkRequest,setLinkRequest]=useState<{from:string;to:string;ports:Pick<EdgeStyle,'sourceSide'|'targetSide'|'sourceSlot'|'targetSlot'>}|null>(null);
 const [newProjectOpen,setNewProjectOpen]=useState(false);
 const [contextMenu,setContextMenu]=useState<{x:number;y:number;value:string}|null>(null);
 const [createAt,setCreateAt]=useState<{x:number;y:number}|null>(null);
 const [dirty,setDirty]=useState(false);const [file,setFile]=useState(shared?.info.name??'');const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
 const saveGate=useRef(false);
 const [saveError,setSaveError]=useState('');
 const [saveConflict,setSaveConflict]=useState(false);
 const [commandMenu,setCommandMenu]=useState<'search'|'scenario'|null>(null);
 const searchButton=useRef<HTMLButtonElement>(null),scenarioButton=useRef<HTMLButtonElement>(null);
 const miniMap=workspace.layout.panels.minimap;
 useEffect(()=>{if(workspace.interacting)setCommandMenu(null);},[workspace.interacting]);
 const [query,setQuery]=useState('');const [filter,setFilter]=useState('all');const [mode,setMode]=useState<'details'|'connections'>('details');
 const [createdObject,setCreatedObject]=useState<string|null>(null);
 const [leftTab,setLeftTab]=useState<'library'|'project'>('library');
 const clipboard=useRef<CanvasClipboard|null>(null),pasteCount=useRef(0);
 const clipboardOrigin=useRef<{namespace:string;viewId:string}|null>(null);
 useEffect(()=>{if(!createdObject)return;const timer=setTimeout(()=>setCreatedObject(null),280);return()=>clearTimeout(timer);},[createdObject]);
 const [dialog,setDialog]=useState<null|'add'|'existing'|'views'|'help'>(null);const [newName,setNewName]=useState('');const [newKind,setNewKind]=useState<Kind>('app');
 const [scenarioDraft,setScenarioDraft]=useState<Scenario|null>(null);const [scenarioId,setScenarioId]=useState('');const [scenarioPending,setScenarioPending]=useState(false);
 const [playing,setPlaying]=useState(false);const [stepIndex,setStepIndex]=useState(0);const [choices,setChoices]=useState<Record<string,string>>({});
 const [draft,setDraft]=useState<ObjectModel|null>(null);const [relationDraft,setRelationDraft]=useState<Relation|null>(null);
 const undo=useRef<Project[]>([]),redo=useRef<Project[]>([]);const trail=useRef<string[]>([]);const forwardTrail=useRef<string[]>([]);const [historyTick,setHistoryTick]=useState(0);
 const flow=useReactFlow<CanvasNode>();
 const homeView=project.views.find(v=>v.id===project.passport?.homeViewId)??project.views[0];
 const view=project.views.find(v=>v.id===viewId)||project.views[0];
 const [classic,setClassic]=useState(false);
 const architecture=!view.notation||view.notation==='architecture';
 const [compactLeft,setCompactLeft]=useState(false),[compactRight,setCompactRight]=useState(false);
 const figures=view.figures||[];
 const figureNodeIds=new Set(figures.map(f=>figureKey(f.id)));
 const chosenFigure=selection.startsWith('f:')?figures.find(f=>figureKey(f.id)===selection):undefined;
 const analysisView=!!impact||!!focusIds||!!query||filter!=='all';
 const b15=architecture&&!view.auto&&!classic&&!readOnly&&!playing&&!chosenFigure&&!analysisView;
 useEffect(()=>{setClassic(false);setCompactLeft(false);setCompactRight(false)},[materialNamespace]);
 const projectOpen=b15?compactLeft:!workspace.layout.panels.project.hidden;
 const inspectorOpen=b15?compactRight:!workspace.layout.panels.inspector.hidden;
 function setProjectOpen(open:boolean){if(b15){setCompactLeft(open);if(open)setCompactRight(false)}if(!b15||open)workspace.setVisible('project',open)}
 function setInspectorOpen(open:boolean){if(b15){setCompactRight(open);if(open)setCompactLeft(false)}if(!b15||open)workspace.setVisible('inspector',open)}
 const activeView=useRef(view.id);activeView.current=view.id;
 useEffect(()=>{layoutTicket.current++;layoutGate.current=false;setLayoutRunning(false);setLayoutSlow(false);},[view.id,materialNamespace]);
 const scenePadding=useMemo(()=>freeCanvasPadding(workspace.layout),[workspace.layout]);
 const scenePaddingRef=useRef(scenePadding);scenePaddingRef.current=scenePadding;
 const reducedMotionRef=useRef(reducedMotion);reducedMotionRef.current=reducedMotion;
 function fitScene(){void flow.fitView({padding:scenePadding,duration:reducedMotion?0:200,maxZoom:1});}
 function selectionChanges(changes:{id:string;selected:boolean}[],prefix:string){
  if(inspectorPending)return;
  setDiagramSelection(previous=>{const next=new Set(previous);for(const change of changes){if(change.selected)next.add(prefix+change.id);else next.delete(prefix+change.id);}const values=[...next];return JSON.stringify(previous)===JSON.stringify(values)?previous:values;});
 }
 function changeEdges(changes:EdgeChange[]){selectionChanges(changes.flatMap(c=>c.type==='select'&&project.relations.some(r=>r.id===c.id)?[{id:c.id,selected:c.selected}]:[]),'r:');}
 function changeNodes(changes:NodeChange<CanvasNode>[]){
  const selected=changes.flatMap(c=>c.type==='select'?[{id:c.id,selected:c.selected}]:[]);
  selectionChanges(selected.filter(c=>!figureNodeIds.has(c.id)),'o:');
  selectionChanges(selected.filter(c=>figureNodeIds.has(c.id)).map(c=>({...c,id:c.id.slice(2)})),'f:');
  // Fixed symbol dimensions already belong to the node declaration. Feeding
  // each initial measurement back through the whole editor repeats all edges.
  const dimensions=changes.filter(c=>c.type==='dimensions'&&!figureNodeIds.has(c.id)&&c.dimensions&&(c.dimensions.width!==SYMBOL_WIDTH||c.dimensions.height!==SYMBOL_HEIGHT||measurements[c.id]!==undefined));
  if(dimensions.length)setMeasurements(previous=>{let next=previous;for(const change of dimensions){if(change.type!=='dimensions'||!change.dimensions)continue;const value=change.dimensions,old=previous[change.id];if(old?.width===value.width&&old?.height===value.height)continue;if(next===previous)next={...previous};next[change.id]={width:value.width,height:value.height};}return next;});
  const requested=new Map(changes.flatMap(c=>c.type==='position'&&c.position?[[c.id,c.position] as const]:[]));
  if(requested.size&&!readOnly&&!inspectorPending)commit(p=>editCanvas(p,view.id,current=>moveCanvas(p,current,canvasPositions(current,requested))));
 }
 useEffect(()=>{
  const currentView=project.views.find(v=>v.id===viewId)||project.views[0];
  if(diagramSelection!==diagramSelectionRef.current)return;
  const valid=diagramSelection.filter(key=>key.startsWith('f:')?currentView.figures?.some(f=>figureKey(f.id)===key):key.startsWith('o:')?project.objects.some(n=>n.id===key.slice(2)):project.relations.some(r=>r.id===key.slice(2)));
  if(valid.length!==diagramSelection.length)setDiagramSelection(valid);
  if(!valid.includes(selection))setSelectionState(valid[0]||'');
 },[diagramSelection,viewId,project]);
 const selectedObjectIds=diagramSelection.filter(key=>key.startsWith('o:')).map(key=>key.slice(2));
 const selectedObjects=project.objects.filter(o=>selectedObjectIds.includes(o.id));
 const selectedRelations=project.relations.filter(r=>diagramSelection.includes('r:'+r.id));
 const selectedFigures=figures.filter(f=>diagramSelection.includes(figureKey(f.id)));
 const selectedPlacements=view.placements.filter(p=>selectedObjectIds.includes(p.objectId));
 const selectedCanvasKeys=[...selectedPlacements.map(p=>'o:'+p.objectId),...selectedFigures.map(f=>figureKey(f.id))];
 const hasCanvasGroup=[...selectedPlacements,...selectedFigures].some(e=>e.groupId);
 const canLinkSelection=selectedPlacements.length===2&&diagramSelection.length===2;
 const visibleSelectedRelations=selectedRelations.filter(r=>view.relationIds.includes(r.id));
 const lockedCount=view.placements.filter(n=>selectedObjectIds.includes(n.objectId)&&n.locked).length;
 const chosenObject=selection.startsWith('o:')?project.objects.find(o=>o.id===selection.slice(2)):undefined;
 const chosenRelation=selection.startsWith('r:')?project.relations.find(r=>r.id===selection.slice(2)):undefined;
 const trace=view.relationIds.includes(chosenRelation?.id||'')&&chosenRelation;
 const objectRunbooks=chosenObject?project.runbooks?.filter(book=>book.objectId===chosenObject.id):undefined;
 const viewScenarios=project.scenarios.filter(s=>s.viewId===view.id);const scenario=viewScenarios.find(s=>s.id===scenarioId)||viewScenarios[0];const steps=useMemo(()=>scenario?scenarioSteps(scenario,choices):[],[scenario,choices]);const step=playing?steps[stepIndex]:undefined;
 const activeSteps=[...(step?[step]:[]),...(step?.pathMode==='parallel'?step.paths?.flatMap(path=>path.steps[0]?[path.steps[0]]:[])||[]:[])];
 const inspectorPending=!!(chosenObject&&draft&&JSON.stringify(chosenObject)!==JSON.stringify(draft)||chosenRelation&&relationDraft&&JSON.stringify(chosenRelation)!==JSON.stringify(relationDraft));
 const showMessage=(text:string)=>setMessage(text);
 function deferIfDirty(action:()=>void){if(inspectorPending&&!bypassDraft.current){setAutoPlaying(false);setDeferredAction(()=>action);setInspectorOpen(true);return true;}return false;}
 function showProjection(connection:ProjectedConnection){if(deferIfDirty(()=>showProjection(connection)))return;setProjection(connection);setAutoPlaying(false);}
 function choose(value:string){if(value===selection){setDiagramSelection(value?[value]:[]);if(value)setInspectorOpen(true);return;}if(deferIfDirty(()=>choose(value)))return;setSelection(value);if(value)setInspectorOpen(true);setMode('details');}
 function chooseDiagram(value:string,additive=false){if(additive){if(deferIfDirty(()=>chooseDiagram(value,true)))return;const base=pointerSelection.current||diagramSelectionRef.current;const next=base.includes(value)?base.filter(key=>key!==value):[...base,value];pointerSelection.current=null;setDiagramSelection(next);setSelectionState(next.includes(value)?value:next.at(-1)||'');setInspectorOpen(true);setMode('details');}else choose(value);if(!inspectorPending)document.querySelector<HTMLElement>('.canvas')?.focus({preventScroll:true});}
 function removeFromDiagram(value=selection){
  const object=value.startsWith('o:'),relation=value.startsWith('r:'),figure=value.startsWith('f:'),id=value.slice(2);
  if(!object&&!relation&&!figure)return;
  if(figure&&!figures.some(f=>f.id===id))return;
  if(figure&&diagramSelection.length<=1&&figures.some(f=>f.id===id&&f.locked)){showMessage('Сначала открепите фигуру в свойствах.');return;}
  if(object&&!view.placements.some(placement=>placement.objectId===id)||relation&&!view.relationIds.includes(id))return;
  if(deferIfDirty(()=>removeFromDiagram(value)))return;
  const keys=diagramSelection.includes(value)?diagramSelection:[value];
  if(keys.every(key=>selectedFigures.some(f=>f.locked&&figureKey(f.id)===key))){showMessage('Сначала открепите выбранные фигуры.');return;}
  if(!commit(p=>removeSelection(p,view.id,keys)))return;
  setSelection('');setAutoPlaying(false);setPlaying(false);
  showMessage(figure?'Фигура убрана со схемы.':object?'Карточка убрана с этой схемы. Объект остался в модели. Можно отменить.':'Связь убрана с этой схемы. В модели она сохранена. Можно отменить.');
 }
 function diagramKey(event:React.KeyboardEvent<HTMLDivElement>){
  const target=event.target as HTMLElement;
  if(target.closest('input,textarea,select,button,[contenteditable]:not([contenteditable=false]),[role=textbox]'))return;
  if(dialog||scenarioDraft||appearanceOpen||deferredAction||workspace.interacting||layoutRunning||busy||projectManager||linkRequest||contextMenu||explorer||recovery)return;
  const key=commandLetter(event);
  if(key==='z'||key==='y'){event.preventDefault();event.stopPropagation();history(key==='y'||event.shiftKey?'redo':'undo');return;}
  if(key==='a'){event.preventDefault();if(deferIfDirty(selectAll))return;selectAll();return;}
  if(key==='d'){event.preventDefault();duplicateChosen();return;}
  if(key==='c'&&diagramSelection.length){event.preventDefault();copyChosen();return;}
  if(key==='v'&&clipboard.current){event.preventDefault();pasteChosen();return;}
  if(key==='g'&&selectedCanvasKeys.length){event.preventDefault();changeCanvasGroup(event.shiftKey);return;}
  if(event.key==='ContextMenu'||event.shiftKey&&event.key==='F10'){event.preventDefault();const element=document.querySelector<HTMLElement>('.react-flow__node.selected')||document.querySelector<HTMLElement>('.canvas');const r=element?.getBoundingClientRect();if(r)openContext(r.x+r.width/2,r.y+40,selection);return;}
  if(event.key!=='Delete'||event.ctrlKey||event.metaKey||event.altKey||event.repeat)return;
  const node=target.closest('.react-flow__node')?.getAttribute('data-id'),edge=target.closest('.react-flow__edge')?.getAttribute('data-id');
  const value=node?nodeKey(node,figureNodeIds.has(node)):edge?'r:'+edge:selection;
  if(!value)return;event.preventDefault();event.stopPropagation();removeFromDiagram(value);
 }
 function applyInspector(){if(chosenObject&&draft){if(!draft.name.trim()){showMessage('Введите название объекта.');return false;}commit(p=>updateObject(p,draft.id,{...draft,name:draft.name.trim()}));showMessage('Описание обновлено во всех представлениях.');}else if(chosenRelation&&relationDraft){if(!relationDraft.name.trim()){showMessage('Введите название связи.');return false;}if(relationDraft.properties?.dependency==='required'&&chosenRelation.properties?.dependency!=='required'&&(relationDraft.certainty!=='confirmed'||!relationDraft.description.trim())){showMessage('Подтвердите связь и укажите основание в описании.');return false;}if(!commit(p=>({...p,relations:p.relations.map(r=>r.id===relationDraft.id?{...relationDraft,name:relationDraft.name.trim()}:r)})))return false;showMessage('Связь обновлена во всех схемах.');}return true;}
 function resolveDeferred(apply:boolean){if(apply&&!applyInspector())return;const action=deferredAction;setDeferredAction(null);if(!apply){setDraft(chosenObject?{...chosenObject}:null);setRelationDraft(chosenRelation?{...chosenRelation}:null);}bypassDraft.current=true;try{action?.();}finally{bypassDraft.current=false;}}
 function changeStep(offset:number){if(deferIfDirty(()=>changeStep(offset)))return;setAutoPlaying(false);setStepIndex(i=>Math.max(0,Math.min(steps.length-1,i+offset)));}
 function startEditor(initial:Scenario){if(readOnly){showMessage('Выключите режим просмотра для редактирования.');return;}if(deferIfDirty(()=>startEditor(initial)))return;setCommandMenu(null);setScenarioDraft(initial);setPlaying(false);setAutoPlaying(false);}
 function showDialog(value:'add'|'existing'|'help',at?:{x:number;y:number}){if(readOnly&&value!=='help'){showMessage('Включён режим просмотра.');return;}if(value!=='help'&&deferIfDirty(()=>showDialog(value,at)))return;if(value==='add')setCreateAt(at||null);setDialog(value);setAutoPlaying(false);}
 useEffect(()=>{if(!autoPlaying||!playing||!step||dialog||scenarioDraft||inspectorPending)return;if(step.paths?.length&&step.pathMode!=='parallel'&&!choices[step.id]||step.scenarioId)return;if(stepIndex>=steps.length-1){setAutoPlaying(false);return;}const timer=setTimeout(()=>setStepIndex(i=>i+1),appearance.stepSeconds*1000);return()=>clearTimeout(timer);},[autoPlaying,playing,stepIndex,step,steps.length,choices,dialog,scenarioDraft,inspectorPending,appearance.stepSeconds]);
 useEffect(()=>{if(stepIndex>=steps.length)setStepIndex(Math.max(0,steps.length-1));},[steps.length]);
 useEffect(()=>{if(!message)return;const t=setTimeout(()=>setMessage(''),6000);return()=>clearTimeout(t);},[message]);
 useEffect(()=>{window.atlas?.dirty(dirty||scenarioPending||inspectorPending||notationPending);},[dirty,scenarioPending,inspectorPending,notationPending]);
 useEffect(()=>{setDraft(chosenObject?{...chosenObject}:null);setRelationDraft(chosenRelation?{...chosenRelation}:null);},[chosenObject,chosenRelation]);
 function commit(fn:(p:Project)=>Project,record=true){if(readOnly){showMessage('Включён режим просмотра: изменения не применены.');return false;}try{const next=fn(pRef.current);validate(next);if(next===pRef.current)return true;if(record){undo.current.push(pRef.current);if(undo.current.length>60)undo.current.shift();redo.current=[];}setProject(next);if(!next.views.some(v=>v.id===viewId)){setViewId(next.views[0].id);setSelection('');setPlaying(false);}setDirty(true);return true;}catch(e){showMessage((e as Error).message);return false;}}
 function saveCamera(){if(b15||view.notation&&view.notation!=='architecture')return;const camera=flow.getViewport();const p=pRef.current;setProject({...p,views:p.views.map(v=>v.id===view.id?{...v,camera}:v)});}
 function navigate(id:string,push=true){setFocusIds(null);if(id===view.id)return;if(deferIfDirty(()=>navigate(id,push)))return;setAutoPlaying(false);saveCamera();if(push){trail.current.push(view.id);forwardTrail.current=[];}setViewId(id);setSelection('');setPlaying(false);setStepIndex(0);setQuery('');setFilter('all');}
 function navigateHistory(direction:'back'|'forward'){
  const stack=direction==='back'?trail.current:forwardTrail.current;
  const target=stack.slice().reverse().find(id=>id!==view.id&&pRef.current.views.some(v=>v.id===id))
   ??(direction==='back'?(project.views.find(v=>!v.parentId)||project.views[0]).id:undefined);
  if(!target||target===view.id)return;
  if(deferIfDirty(()=>navigateHistory(direction)))return;
  const index=stack.lastIndexOf(target);
  stack.splice(Math.max(index,0));
  (direction==='back'?forwardTrail:trail).current.push(view.id);
  navigate(target,false);
 }

 useEffect(()=>{if(b15)return;const t=setTimeout(()=>{if(view.camera)flow.setViewport(view.camera,{duration:reducedMotion?0:200});else flow.fitView({padding:scenePadding,duration:reducedMotion?0:250,maxZoom:1});},70);return()=>clearTimeout(t);},[view.id,projectEpoch,b15]);
 function enter(id:string){if(deferIfDirty(()=>enter(id)))return;setInspectorOpen(true);const views=pRef.current.views.filter(v=>v.parentId===id);if(views.length===1)navigate(views[0].id);else {setSelection(`o:${id}`);setDialog('views');}}
 function history(direction:'undo'|'redo'){if(readOnly)return;if(deferIfDirty(()=>history(direction)))return;const from=direction==='undo'?undo:redo;const to=direction==='undo'?redo:undo;const next=from.current.pop();if(!next)return;to.current.push(pRef.current);setProject(next);if(!next.views.some(v=>v.id===viewId))setViewId(next.views[0].id);setDirty(true);setHistoryTick(x=>x+1);}
 async function save(saveAs=false){
  if(busy||saveGate.current)return;
  const reportError=(text:string)=>{setSaveError(text);showMessage(text);};
  if(readOnly){reportError('Для сохранения изменений выключите режим просмотра. Экспорт доступен в каталоге.');return;}
  if(deferIfDirty(()=>{void save(saveAs);}))return;
  const atlas=window.atlas;
  if(!atlas){reportError('Сохранение SQLite доступно в настольной сборке.');return;}
  setSaveError('');
  setSaveConflict(false);
  saveGate.current=true;
  setBusy(true);
  try{
   saveCamera();
   const snapshot=pRef.current;
   validate(snapshot);
   if(sharing){
    const next=await saveShared(sharing,snapshot);
    setSharing(next);
    setFile(next.name);
    if(pRef.current===snapshot){setDirty(false);showMessage(`Версия ${next.revision} сохранена на сервере.`);}
    else showMessage(`Версия ${next.revision} сохранена. Есть более новые несохранённые изменения.`);
    return;
   }
   const result=await atlas.save(snapshot,saveAs);
   if(!result)return;
   const scope=materialScope(result.file);
   setAppearance(previous=>remapObjectMaterials(previous,materialNamespace,scope));
   setMaterialNamespace(scope);
   setFile(result.file);
   if(pRef.current!==snapshot){
     showMessage(browserBuild?'Скачивание начато. Есть более новые несохранённые изменения.':'Файл сохранён. Есть более новые несохранённые изменения.');
    return false;
   }
    if(browserBuild){
     try{await atlas.saveRecovery({project:snapshot,viewId:view.id,selection});}
     catch{showMessage('Скачивание начато. Проверьте файл в загрузках: браузер не сохранил черновик.');return false;}
     if(pRef.current!==snapshot)return false;
     setDirty(false);
     showMessage('Скачивание проекта начато. Черновик сохранён в браузере.');
     return true;
    }
   setDirty(false);
    showMessage('Проект сохранён: модель, схемы и сценарии.');
   try{await atlas.clearRecovery();}
    catch{showMessage('Проект сохранён. Не удалось очистить черновик.');}
   return pRef.current===snapshot;
  }catch(e){
   if(sharing&&e instanceof ApiError&&e.status===409)setSaveConflict(true);
   reportError(`Не удалось сохранить: ${(e as Error).message}`);
   return false;
  }finally{saveGate.current=false;setBusy(false);}
 }
 async function open(fromStartup:unknown=false){const startup=fromStartup===true;if(shared){if(!startup)location.href='./';return;}if(busy)return;setFocusIds(null);setScenarioStack([]);if(deferIfDirty(()=>{void open(startup);}))return;setAutoPlaying(false);if(!window.atlas)return;setBusy(true);try{const r=startup?await window.atlas.openStartup():await window.atlas.open();if(r){validate(r.project);setStarting(false);setProject(r.project);setViewId(r.project.passport?.homeViewId||r.project.views[0].id);setFile(r.file);setMaterialNamespace(materialScope(r.file));setDirty(false);setSelection('');setPlaying(false);setChoices({});setQuery('');setFilter('all');setProjectEpoch(n=>n+1);undo.current=[];redo.current=[];trail.current=[];forwardTrail.current=[];showMessage(`Проект открыт: ${r.project.name}. Объекты: ${r.project.objects.length}, схемы: ${r.project.views.length}.`);}}catch(e){showMessage(`Не удалось открыть: ${(e as Error).message}`);}finally{setBusy(false);}}
 async function reset(){if(shared||(readOnly&&!starting))return;setFocusIds(null);setScenarioStack([]);if(deferIfDirty(()=>{void reset();}))return;setAutoPlaying(false);if(window.atlas&&!await window.atlas.reset())return;const next=demo();setStarting(false);setProject(next);setViewId('service');setSelection('o:queue');setFile('');setMaterialNamespace('demo');setDirty(false);setPlaying(false);setChoices({});undo.current=[];redo.current=[];trail.current=[];forwardTrail.current=[];}
 useEffect(()=>{if(!explorer)return;const saveKey=(e:KeyboardEvent)=>{if(commandLetter(e)==='s'){e.preventDefault();e.stopPropagation();(document.activeElement as HTMLElement)?.blur();void save(e.shiftKey);}};window.addEventListener('keydown',saveKey,true);return()=>window.removeEventListener('keydown',saveKey,true);});
 useEffect(()=>{const key=(e:KeyboardEvent)=>{const letter=commandLetter(e);
 if(starting){
   if(!startupReady||recovery||busy||newProjectOpen)return;
   if(letter==='o'||letter==='n'){e.preventDefault();if(letter==='o')void open();else openNewProject();}
   return;
 }
 if(letter==='k'&&!document.querySelector('.modal-backdrop')){e.preventDefault();openExplorer('catalogue');return;}if(projectManager||newProjectOpen||linkRequest||explorer||recovery||projection)return;if((letter==='z'||letter==='y')&&!layoutRunning&&!readOnly&&!document.querySelector('.modal-backdrop,dialog[open]')&&
   !(e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable],.bjs-container'))){
   e.preventDefault();history(letter==='y'||e.shiftKey?'redo':'undo');return;
 }if(e.key==='F8'&&!document.querySelector('.modal-backdrop')){e.preventDefault();setAppearanceAnchor({x:innerWidth-400,y:96});setCommandMenu(null);setSettingsSection('panels');setMaterialReveal(undefined);setAppearanceOpen(true);return;}if(letter==='n'&&!document.querySelector('.modal-backdrop')){e.preventDefault();if(shared)openManager();else openNewProject();return;}if(letter==='s'){e.preventDefault();const active=document.activeElement as HTMLElement|null;if(active?.closest('.canvas-fields-grid'))active.blur();void save(e.shiftKey);}if(letter==='o'){e.preventDefault();void open();}if(e.key==='Escape'){if(deferredAction){setDeferredAction(null);return;}if(appearanceOpen){setAppearanceOpen(false);return;}setDialog(null);setPlaying(false);setAutoPlaying(false);}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);});
 const objectIndex=useMemo(()=>new Map(project.objects.map(o=>[o.id,o])),[project.objects]);
 const childCounts=useMemo(()=>{const counts=new Map<string,number>();for(const o of project.objects)if(o.parentId)counts.set(o.parentId,(counts.get(o.parentId)||0)+1);return counts;},[project.objects]);
 const viewCounts=useMemo(()=>{const counts=new Map<string,number>();for(const v of project.views)if(v.parentId)counts.set(v.parentId,(counts.get(v.parentId)||0)+1);return counts;},[project.views]);
 const channelContexts=useMemo(()=>new Map(project.relations.map(r=>[r.id,relationContext(project,r)])),[project.objects,project.relations]);
 const relationById=useMemo(()=>new Map(project.relations.map(relation=>[relation.id,relation])),[project.relations]);
 const activeObjects=new Set<string>();
 for(const action of activeSteps){
  if(action.objectId)activeObjects.add(action.objectId);
  const relation=action.relationId?relationById.get(action.relationId):undefined;
  if(relation){activeObjects.add(relation.from);activeObjects.add(relation.to);}
 }
 const searchQuery=query.toLowerCase();
 const autoLabels=useMemo(()=>new Map(view.auto?.spec.mode==='monitor'?view.placements.map(n=>[n.objectId,coverage(project,n.objectId,view.auto!.spec)]):[]),[project,view]);
 const nodes:CardNode[]=view.placements.map(n=>{const object=objectIndex.get(n.objectId)!;const active=activeObjects.has(object.id);const matches=!searchQuery||`${object.name} ${object.summary} ${object.description}`.toLowerCase().includes(searchQuery);return {id:object.id,type:'card',ariaLabel:`${kinds[object.kind]}: ${object.name}. ${certaintyLabels[object.certainty]}`,position:{x:n.x,y:n.y},selected:diagramSelection.includes(`o:${object.id}`),draggable:!n.locked&&!readOnly&&!inspectorPending,hidden:focusIds!==null&&!focusIds.includes(object.id),zIndex:1,data:{object,impactLevel:impact?.has(object.id)?(impact.get(object.id)==='Эксперимент · Недоступна'?'down':'warning'):undefined,autoLabel:impact?.get(object.id)||autoLabels.get(object.id),paint:n.paint,locked:n.locked,appearing:object.id===createdObject&&!reducedMotion,material:materialStyle(appearance,objectMaterialKey(materialNamespace,object.id)),children:childCounts.get(object.id)||0,viewCount:viewCounts.get(object.id)||0,enter,active:!!active,linkEnd:!!trace&&(object.id===trace.from||object.id===trace.to),dim:!matches||filter!=='all'&&object.certainty!==filter||playing&&!active},width:SYMBOL_WIDTH,height:SYMBOL_HEIGHT,handles:fixedPorts(object.kind),measured:measurements[object.id]||fixedMeasurements};});
 const hierarchyViewKey=JSON.stringify(view.placements.map(n=>n.objectId));
 const projections=useMemo(()=>appearance.showProjections&&!view.auto?projectedConnections(project,view):[],[project.objects,project.relations,hierarchyViewKey,appearance.showProjections,view.auto]);
 const edgeIndex=relationById;
 const routeLinks=useMemo(()=>[
  ...view.relationIds.flatMap(id=>{const r=edgeIndex.get(id);return r?[{...r,label:view.edgeStyles?.[id]?.labelText||[r.name,channelContexts.get(id)?.channel].filter(Boolean).join(' · ')}]:[];}),
  ...projections.map(connection=>({...connection,label:'Между уровнями · '+connection.relations.length,projected:true})),
 ],[view.relationIds,view.edgeStyles,edgeIndex,projections,channelContexts]);
 const connectionRoutes=useMemo(()=>architectureRoutes(project,view,routeLinks),
  [project.objects,project.relations,view.placements,view.figures,view.edgeStyles,routeLinks]);
 const bundleScope=JSON.stringify([materialNamespace,projectEpoch,view.id]);
 const compact=denseLinks&&!playing;
 const bundles=useMemo(()=>compact?linkBundles(routeLinks):[],[compact,routeLinks]);
 const selectedKeys=new Set(diagramSelection);
 const selectedBundles=JSON.stringify(bundles.filter(bundle=>bundle.members.some(id=>selectedKeys.has('r:'+id))).map(bundle=>bundle.id));
 const presentation=useMemo(()=>{
  if(!compact)return null;
  const expanded=new Set<string>(JSON.parse(selectedBundles) as string[]);
  if(bundleView.scope===bundleScope)for(const id of bundleView.expanded)expanded.add(id);
  const collapsed=new Set(bundles.filter(bundle=>!expanded.has(bundle.id)).flatMap(bundle=>bundle.members));
  const visible=routeLinks.filter(link=>!collapsed.has(link.id));
  const display=[...visible,...bundles.map(bundle=>({...bundle,controlOnly:expanded.has(bundle.id)}))];
  const routes=bundles.length?architectureRoutes(project,view,display):connectionRoutes;
  const drawn=display.flatMap(link=>{
   const route=routes.get(link.id);
   return route&&!('controlOnly' in link && link.controlOnly)&&
    (!focusIds||focusIds.includes(link.from)&&focusIds.includes(link.to))?[[link.id,route] as const]:[];
  });
  return {expanded,collapsed,display,routes,gaps:crossingGaps(drawn)};
 },[compact,selectedBundles,bundleScope,bundleView,bundles,routeLinks,connectionRoutes,focusIds,project.objects,view.placements,view.edgeStyles]);

 function toggleBundle(bundle:LinkBundle,expanded:boolean){
  const memberKeys=new Set(bundle.members.map(id=>'r:'+id));
  if(expanded&&diagramSelectionRef.current.some(key=>memberKeys.has(key))){
   if(deferIfDirty(()=>toggleBundle(bundle,expanded)))return;
   const remaining=diagramSelectionRef.current.filter(key=>!memberKeys.has(key));
   setDiagramSelection(remaining);
   if(memberKeys.has(selection))setSelectionState(remaining.at(-1)||'');
  }
  setBundleView(previous=>{
   const next=new Set(previous.scope===bundleScope?previous.expanded:[]);
   if(expanded)next.delete(bundle.id);else next.add(bundle.id);
   return {scope:bundleScope,expanded:next};
  });
 }
 const realEdges:Edge[]=view.relationIds.map(id=>{
  const r=edgeIndex.get(id)!,context=channelContexts.get(id)!,edgeStyle=view.edgeStyles?.[id]||{},route=connectionRoutes.get(id);
  const active=activeSteps.some(s=>s.relationId===id),reverse=activeSteps.some(s=>s.relationId===id&&s.reverse===true);
  const stroke=edgeStyle.color||(active?(dark?'#98beff':'#317bd9'):r.certainty==='confirmed'?(dark?'#9aa9bb':'#849cb6'):(dark?'#d2b582':'#ad8a55'));
  const marker={type:MarkerType.ArrowClosed,color:stroke},arrows=edgeStyle.arrows||'end',opacity=(edgeStyle.opacity??1)*(playing&&!active?.3:1);
  return {id,source:r.from,target:r.to,sourceHandle:portId(route?.sourceSide||'right',route?.sourceSlot??1),targetHandle:portId(route?.targetSide||'left',route?.targetSlot??0),
   hidden:focusIds!==null&&(!focusIds.includes(r.from)||!focusIds.includes(r.to)),type:'routed',selected:diagramSelection.includes('r:'+id),
   data:{route:route?.points,labelPoint:route?.label,labelAnchor:route?.labelAnchor,labelHidden:route?.labelHidden,context:context.label,
    label:edgeStyle.labelText||[r.name,context.channel].filter(Boolean).join(' · '),hideLabel:edgeStyle.hideLabel,labelColor:edgeStyle.labelColor,labelOpacity:edgeStyle.opacity,customStroke:!!edgeStyle.color,
    selectRelation:(event:React.MouseEvent)=>selectRelation(event,id),saveLabel:readOnly||layoutRunning?undefined:(placement:LabelPlacement)=>saveRelationLabel(id,placement),
    active,reverse:reverse!==(arrows==='start'),twoWay:arrows==='both',motionStyle:appearance.lineStyle,lineSpeed:appearance.lineSpeed,
    motion:!reducedLineMotion&&edgeStyle.opacity!==0&&(appearance.lines==='all'||appearance.lines==='scenario'&&active)},
   markerStart:arrows==='both'||arrows===(reverse?'end':'start')?marker:undefined,
   markerEnd:arrows==='both'||arrows===(reverse?'start':'end')?marker:undefined,
   style:{stroke,strokeWidth:active?Math.max(3,edgeStyle.width??1.5):edgeStyle.width??1.5,
    strokeDasharray:edgeStyle.strokeStyle?dashPattern(edgeStyle.strokeStyle):r.certainty==='confirmed'?undefined:'6 5',opacity}};
 });
 const projectionEdges:Edge[]=projections.map(connection=>{const route=connectionRoutes.get(connection.id);return {id:connection.id,source:connection.from,target:connection.to,sourceHandle:portId(route?.sourceSide||'right',route?.sourceSlot??1),targetHandle:portId(route?.targetSide||'left',route?.targetSlot??0),type:'routed',selectable:false,hidden:focusIds!==null&&(!focusIds.includes(connection.from)||!focusIds.includes(connection.to)),data:{projected:true,projection:connection,motionStyle:appearance.lineStyle,lineSpeed:appearance.lineSpeed,motion:appearance.lineStyle==='comet'&&!reducedLineMotion&&appearance.lines==='all',openProjection:()=>showProjection(connection),label:'Между уровнями · '+connection.relations.length,context:connection.relations.map(r=>relationContext(project,r).label).join('\n'),route:route?.points,labelPoint:route?.label,labelAnchor:route?.labelAnchor,labelHidden:route?.labelHidden},markerEnd:{type:MarkerType.ArrowClosed,color:dark?'#a3b8d3':'#748da9'},style:{stroke:dark?'#a3b8d3':'#748da9',strokeWidth:1.4,strokeDasharray:'2 4',opacity:playing?.3:1}};});
 const guides:Edge[]=useMemo(()=>structureLinks(project,view).map(link=>({...link,data:{structural:true},selectable:false,focusable:false,deletable:false,type:'smoothstep',sourceHandle:portId('right',1),targetHandle:portId('left',0),style:{stroke:'var(--secondary)',strokeDasharray:'2 5'},hidden:!!focusIds&&(!focusIds.includes(link.source)||!focusIds.includes(link.target))})),[project,view,focusIds]);
 const layoutEdges:Edge[]=[...realEdges,...projectionEdges,...guides];
 const edges:Edge[]=presentation?[
  ...layoutEdges.filter(edge=>!presentation.collapsed.has(edge.id)).map(edge=>{
   const route=presentation.routes.get(edge.id);
   if(!route)return edge;
   return {...edge,sourceHandle:portId(route.sourceSide,route.sourceSlot),targetHandle:portId(route.targetSide,route.targetSlot),
    data:{...edge.data,route:route.points,labelPoint:route.label,labelAnchor:route.labelAnchor,labelHidden:route.labelHidden,crossings:presentation.gaps.get(edge.id)}};
  }),
  ...bundles.flatMap(bundle=>{
   const route=presentation.routes.get(bundle.id);
   if(!route)return [];
   const expanded=presentation.expanded.has(bundle.id);
   const color=dark?'#a9caff':'#3568a8';
   return [{
    id:bundle.id,source:bundle.from,target:bundle.to,type:'routed',
    sourceHandle:portId(route.sourceSide,route.sourceSlot),targetHandle:portId(route.targetSide,route.targetSlot),
    selectable:false,focusable:false,deletable:false,
    hidden:focusIds!==null&&(!focusIds.includes(bundle.from)||!focusIds.includes(bundle.to)),
    markerEnd:{type:MarkerType.ArrowClosed,color},
    style:{stroke:color,strokeWidth:2.4},
    data:{label:bundle.label,context:(objectIndex.get(bundle.from)?.name||bundle.from)+' → '+(objectIndex.get(bundle.to)?.name||bundle.to),
     route:route.points,labelPoint:route.label,labelAnchor:route.labelAnchor,labelHidden:route.labelHidden,crossings:presentation.gaps.get(bundle.id),
     bundleExpanded:expanded,toggleBundle:()=>toggleBundle(bundle,expanded)},
   }];
  }),
 ]:layoutEdges;
 function planDragEdges(positions:ReadonlyMap<string,Point>){
  const placements=view.placements.map(node=>{
   const to=positions.get(node.objectId);
   return to&&!node.locked?{...node,x:to.x,y:to.y}:node;
  });
  const movedFigures=view.figures?.map(figure=>{
   const to=positions.get(figureKey(figure.id));
   return to&&!figure.locked?{...figure,...to}:figure;
  });
  const movedView={...view,placements,figures:movedFigures,edgeStyles:rebaseManualRoutes(project,view,placements,'move').edgeStyles};
  const routes=architectureRoutes(project,movedView,presentation?.display??routeLinks);
  const gaps=presentation?crossingGaps(edges.flatMap(edge=>{
   const route=routes.get(edge.id);
   return route&&!edge.hidden&&!edge.data?.bundleExpanded?[[edge.id,route] as const]:[];
  })):undefined;
  return edges.map(edge=>{
   const route=routes.get(edge.id);
   return route?{...edge,sourceHandle:portId(route.sourceSide,route.sourceSlot),targetHandle:portId(route.targetSide,route.targetSlot),
    data:{...edge.data,route:route.points,labelPoint:route.label,labelAnchor:route.labelAnchor,labelHidden:route.labelHidden,crossings:gaps?.get(edge.id)}}:edge;
  });
 }

 function updateFigure(id:string,patch:Partial<Figure>){
  if(deferIfDirty(()=>updateFigure(id,patch)))return;
  commit(p=>editCanvas(p,view.id,v=>({...v,figures:v.figures?.map(f=>f.id===id?{...f,...patch}:f)})));
 }
 function addLibraryItem(item:LibraryItem,at?:Point){
  if(!architecture||readOnly||busy||layoutRunning)return;
  if(deferIfDirty(()=>addLibraryItem(item,at)))return;
  const canvas=document.querySelector<HTMLElement>('.canvas')?.getBoundingClientRect();
  if(!canvas)return;
  const left=parseFloat(scenePadding.left),right=parseFloat(scenePadding.right),top=parseFloat(scenePadding.top),bottom=parseFloat(scenePadding.bottom);
  const area=chosenFigure?.kind==='area'?chosenFigure:undefined;
  const center=at??(area&&!item.kind?{x:area.x+area.width/2,y:area.y+area.height/2}:
   flow.screenToFlowPosition({x:canvas.left+(left+canvas.width-right)/2,y:canvas.top+(top+canvas.height-bottom)/2}));
  const snap=(n:number)=>Math.round(n/workspace.layout.grid)*workspace.layout.grid;
  if(item.kind){
   const figure=makeFigure(item.kind,center);
   const start={x:snap(figure.x),y:snap(figure.y)};
   Object.assign(figure,at||figure.behind?start:openPosition(start,figure.width,figure.height));
   if(commit(p=>editCanvas(p,view.id,v=>({...v,figures:[...(v.figures||[]),figure]}))))chooseDiagram(figureKey(figure.id));
   return;
  }
  if(!item.objectKind)return;
  const o:ObjectModel={id:uid(),name:item.name,kind:item.objectKind,properties:{profile:item.id.slice('object:'.length)},parentId:view.parentId,summary:'',description:'',certainty:'unknown',source:''};
  const start={x:snap(center.x-SYMBOL_WIDTH/2),y:snap(center.y-SYMBOL_HEIGHT/2)};
  const position=at?start:openPosition(start,SYMBOL_WIDTH,SYMBOL_HEIGHT);
  if(commit(p=>editCanvas({...p,objects:[...p.objects,o]},view.id,v=>({...v,placements:[...v.placements,{objectId:o.id,...position}]})))){
   setCreatedObject(o.id);chooseDiagram('o:'+o.id);
  }
 }
 function openPosition(start:Point,width:number,height:number){
  const occupied=[...view.placements.map(p=>({...p,width:SYMBOL_WIDTH,height:SYMBOL_HEIGHT})),...figures.filter(f=>!f.behind)];
  const gap=16;
  const fits=(p:Point)=>occupied.every(n=>p.x+width+gap<=n.x||p.x>=n.x+n.width+gap||p.y+height+gap<=n.y||p.y>=n.y+n.height+gap);
  if(fits(start))return start;
  for(const step of [1,2,3])for(const [x,y] of [[step,0],[-step,0],[0,step],[0,-step]]){
   const point={x:start.x+x*(width+gap),y:start.y+y*(height+gap)};if(fits(point))return point;
  }
  return {x:start.x,y:occupied.reduce((y,n)=>Math.max(y,n.y+n.height+gap),start.y)};
 }
 function changeCanvasGroup(clear:boolean){
  if(readOnly||(!clear&&selectedCanvasKeys.length<2)||(clear&&!hasCanvasGroup))return;
  if(deferIfDirty(()=>changeCanvasGroup(clear)))return;
  if(commit(p=>editCanvas(p,view.id,v=>groupCanvas(v,selectedCanvasKeys,clear))))showMessage(clear?'Визуальная группа разобрана.':'Визуальная группа создана.');
 }
 function changePaint(patch?:CanvasPaint,scope:'objects'|'figures'|'both'='both'){
  const keys=new Set(selectedCanvasKeys);
  commit(p=>editCanvas(p,view.id,v=>({...v,
   placements:scope==='figures'?v.placements:v.placements.map(n=>keys.has('o:'+n.objectId)?{...n,paint:patch?{...n.paint,...patch}:undefined}:n),
   figures:scope==='objects'?v.figures:v.figures?.map(f=>keys.has(figureKey(f.id))&&patch?{...f,paint:{...f.paint,...patch}}:f),
  })));
 }
 function changeEdgePaint(patch:Partial<EdgeStyle>){
  if(!visibleSelectedRelations.length)return;
  commit(p=>editCanvas(p,view.id,v=>({...v,edgeStyles:{...v.edgeStyles,...Object.fromEntries(visibleSelectedRelations.map(r=>[r.id,{...v.edgeStyles?.[r.id],...patch}]))}})));
 }
 function changeFigureOrder(front:boolean){
  const ids=new Set(selectedFigures.filter(f=>!f.locked).map(f=>f.id));
  if(ids.size)commit(p=>editCanvas(p,view.id,v=>({...v,figures:orderFigures(v.figures||[],ids,front)})));
 }
 function copyChosen(){
  const copy=copyCanvas(pRef.current,view,diagramSelection);
  if(copy){clipboard.current=copy;clipboardOrigin.current={namespace:materialNamespace,viewId:view.id};pasteCount.current=0;showMessage('Выделение скопировано. Ctrl+V — вставить на схему.');}
 }
 function pasteChosen(copy=clipboard.current){
  if(!architecture||!copy||readOnly)return;
  if(deferIfDirty(()=>pasteChosen(copy)))return;
  const distance=(++pasteCount.current)*32,origin=clipboardOrigin.current;
  let offset={x:distance,y:distance};
  if(copy===clipboard.current&&(origin?.namespace!==materialNamespace||origin.viewId!==view.id)){
   const points=[...copy.placements,...copy.figures];
   const center=flow.screenToFlowPosition({x:innerWidth/2,y:innerHeight/2});
   offset={x:Math.round(center.x-Math.min(...points.map(p=>p.x)))+distance,y:Math.round(center.y-Math.min(...points.map(p=>p.y)))+distance};
  }
  const result=pasteCanvas(pRef.current,view,copy,offset);
  if(commit(()=>result.project)){setDiagramSelection(result.keys);setSelectionState(result.keys[0]||'');setInspectorOpen(true);}
 }

 const figureNodes:FigureNode[]=architecture?figures.map((f,index)=>({
  id:figureKey(f.id),type:'figure',position:{x:f.x,y:f.y},width:f.width,height:f.height,measured:{width:f.width,height:f.height},
  zIndex:f.behind?-20000+index:10+index,connectable:false,draggable:!f.locked&&!readOnly&&!inspectorPending,
  selectable:!f.locked,focusable:!f.locked,selected:diagramSelection.includes(figureKey(f.id)),ariaLabel:f.text||figureNames[f.kind],
  className:[f.behind?'figure-behind':'',f.locked?'figure-node-locked':'',isLine(f.kind)?'canvas-line-node':''].join(' '),
  data:{figure:f,resize:next=>updateFigure(f.id,{width:next.width,height:next.height})},
 })):[];
 const canvasNodes:CanvasNode[]=[...nodes,...figureNodes];
 function selectRelation(event:React.MouseEvent,id:string){
  chooseDiagram('r:'+id,event.shiftKey||event.ctrlKey||event.metaKey);
 }
 function saveRelationLabel(id:string,placement:LabelPlacement){
  if(deferIfDirty(()=>saveRelationLabel(id,placement)))return;
  commit(p=>({...p,views:p.views.map(v=>v.id!==view.id||!v.relationIds.includes(id)?v:{
   ...v,edgeStyles:{...v.edgeStyles,[id]:{...v.edgeStyles?.[id],...placement}},
  })}));
 }

 function activateEdge(event:React.MouseEvent,edge:Edge){
  if(edge.data?.structural)return;
  const toggle=edge.data?.toggleBundle as (()=>void)|undefined;
  if(toggle){toggle();return;}
  if(edge.data?.projected){showProjection(edge.data.projection as ProjectedConnection);return;}
  selectRelation(event,edge.id);
 }
 function connect(c:Connection){
  if(readOnly)return;
  if(deferIfDirty(()=>connect(c)))return;
  if(!c.source||!c.target||c.source===c.target||figureNodeIds.has(c.source)||figureNodeIds.has(c.target))return;
  const source=c.sourceHandle?.match(/^port-(left|right|top|bottom)-([01])$/);
  const target=c.targetHandle?.match(/^port-(left|right|top|bottom)-([01])$/);
  setLinkRequest({from:c.source,to:c.target,ports:{
   sourceSide:source?.[1] as Side|undefined,targetSide:target?.[1] as Side|undefined,
   sourceSlot:source?Number(source[2]) as PortSlot:undefined,targetSlot:target?Number(target[2]) as PortSlot:undefined,
  }});
  setAutoPlaying(false);
 }
 function connectSelected(){
  const ids=diagramSelection.filter(key=>key.startsWith('o:')).map(key=>key.slice(2));
  if(canLinkSelection)connect({source:ids[0],target:ids[1],sourceHandle:null,targetHandle:null});
 }
 function finishLink(name?:string,existingId?:string){
  if(!linkRequest)return;const {from,to}=linkRequest;
  const r:Relation=existingId?pRef.current.relations.find(r=>r.id===existingId)!:{id:uid(),from,to,name:name!.trim(),description:'',certainty:'unknown'};
  if(!r||!r.name)return;
  if(commit(p=>({...p,relations:existingId?p.relations:[...p.relations,r],views:p.views.map(v=>v.id===view.id?{...v,routes:undefined,edgeStyles:{...v.edgeStyles,[r.id]:{...v.edgeStyles?.[r.id],...linkRequest.ports}},relationIds:[...new Set([...v.relationIds,r.id])]}:v)}))){setSelection('r:'+r.id);setInspectorOpen(true);setMode('details');setLinkRequest(null);}
 }

 async function layout(){if(readOnly)return;
  if(layoutGate.current||!nodes.length)return;
  if(deferIfDirty(()=>{void layout();}))return;
  layoutGate.current=true;setLayoutRunning(true);setLayoutSlow(false);
  const ticket=++layoutTicket.current,snapshot=pRef.current,layoutView=view.id;
  const slow=setTimeout(()=>{if(ticket===layoutTicket.current)setLayoutSlow(true);},1000);
  try{
   const columns=labelledColumnPositions(view,snapshot.relations);
   const result=columns?undefined:await layoutEngine().layout<ElkNode>({id:'root',layoutOptions:{'elk.algorithm':'layered','elk.direction':'RIGHT','elk.edgeRouting':'ORTHOGONAL','elk.spacing.nodeNode':'90','elk.layered.spacing.nodeNodeBetweenLayers':'120'},children:nodes.map(n=>({id:n.id,width:n.measured?.width??SYMBOL_WIDTH,height:n.measured?.height??SYMBOL_HEIGHT,ports:symbolPorts(n.data.object.kind).map(port=>({id:n.id+'-'+port.id,x:port.x,y:port.y,width:0,height:0,properties:{'port.side':({left:'WEST',right:'EAST',top:'NORTH',bottom:'SOUTH'} as const)[port.side]}})),layoutOptions:{'elk.portConstraints':'FIXED_POS'}})),edges:layoutEdges.map(e=>({id:e.id,sources:[e.source+'-'+(e.sourceHandle||portId('right',1))],targets:[e.target+'-'+(e.targetHandle||portId('left',0))]}))});
   if(ticket!==layoutTicket.current||activeView.current!==layoutView)return;
   if(pRef.current!==snapshot){showMessage('Схема изменилась во время расчёта. Нажмите «Расставить» ещё раз.');return;}
   let positions:LayoutPositions=columns??{};const routed:LayoutRoutes={};
   for(const node of result?.children??[])positions[node.id]={x:node.x??0,y:node.y??0};
   if(nodes.some(node=>!positions[node.id]))throw Error('Не для всех объектов получено положение');
   for(const edge of result?.edges??[]){const section=edge.sections?.[0];if(section&&view.relationIds.includes(edge.id))routed[edge.id]=[section.startPoint,...section.bendPoints||[],section.endPoint];}
   const obstacles=figureObstacles(view.figures);
   const protectedLayout=protectLockedLayout(view.placements.map(p=>p.groupId?{...p,locked:true}:p),positions,measurements,obstacles,!!columns);positions=protectedLayout.positions;
   const nextPlacements=view.placements.map(n=>({...n,...positions[n.objectId]})),manual=rebaseManualRoutes(snapshot,view,nextPlacements,'layout');
   if(columns||protectedLayout.adjusted||obstacles.length){
    for(const key of Object.keys(routed))delete routed[key];
    const arrangedView={...view,placements:nextPlacements,edgeStyles:manual.edgeStyles};
    for(const [id,route] of architectureRoutes(snapshot,arrangedView,routeLinks))if(view.relationIds.includes(id))routed[id]=route.points;
   }
   const next={...snapshot,views:snapshot.views.map(v=>v.id===layoutView?{...v,placements:nextPlacements,edgeStyles:manual.edgeStyles,routes:routed}:v)};
   validate(next);
   if(!diagram.current)throw Error('Полотно ещё не готово');
   const applied=await diagram.current.animateTo(positions,routed,reducedMotion?0:240,()=>{void flow.fitView({padding:scenePaddingRef.current,duration:reducedMotionRef.current?0:200,maxZoom:1});});
   if(!applied||ticket!==layoutTicket.current||activeView.current!==layoutView||pRef.current!==snapshot){diagram.current?.cancel();return;}
   if(commit(()=>next)&&(manual.stats.followed||manual.stats.fixed||manual.stats.reset))showMessage(`Расставлено. Ручные маршруты: перенесено ${manual.stats.followed}, фиксировано ${manual.stats.fixed}, перестроено ${manual.stats.reset}.`);
  }catch(error){diagram.current?.cancel();showMessage(`Не удалось выполнить раскладку: ${(error as Error).message}`);}
  finally{clearTimeout(slow);if(ticket===layoutTicket.current){layoutGate.current=false;setLayoutRunning(false);setLayoutSlow(false);}}
 }

 function create(profile=profileFor(newKind).id){if(!newName.trim())return false;const o:ObjectModel={id:uid(),name:newName.trim(),kind:newKind,properties:{profile},parentId:view.parentId,summary:'',description:'',certainty:'unknown',source:''};const previous=pRef.current;commit(p=>{const next=addExisting({...p,objects:[...p.objects,o]},view.id,o.id);return createAt?{...next,views:next.views.map(v=>v.id===view.id?{...v,placements:v.placements.map(n=>n.objectId===o.id?{...n,...createAt}:n)}:v)}:next;});if(pRef.current===previous)return false;setSelection(`o:${o.id}`);setMode('details');setInspectorOpen(true);setCreatedObject(o.id);setNewName('');setCreateAt(null);return true;}
 function createChild(){if(!chosenObject)return;const v={id:uid(),name:`Внутри: ${chosenObject.name}`,parentId:chosenObject.id,placements:[],relationIds:[]};commit(p=>({...p,views:[...p.views,v]}));setDialog(null);navigate(v.id);}
 function currentFile(){return file.split(/[\\/]/).pop()||project.name;}
 function openObjectMaterial(id:string){
  const r=workspace.layout.panels.inspector;
  setAppearanceAnchor({x:r.x>innerWidth/2?r.x-400:r.x+r.width+12,y:r.y});
  setSettingsSection('appearance');setMaterialReveal({key:objectMaterialKey(materialNamespace,id),nonce:performance.now()});setAppearanceOpen(true);
 }
 function selectAll(){const keys=[...view.placements.map(n=>'o:'+n.objectId),...figures.filter(f=>!f.locked).map(f=>figureKey(f.id))];setDiagramSelection(keys);setSelectionState(keys[0]||'');setInspectorOpen(true);}
 function openManager(){if(readOnly){showMessage('Выключите режим просмотра для управления проектом.');return;}if(deferIfDirty(openManager))return;setContextMenu(null);setProjectManager(true);setAutoPlaying(false);}
 function openNewProject(){
  if(busy||saveGate.current||!startupReady)return;
  if(readOnly){showMessage('Выключите режим просмотра, чтобы создать проект.');return;}
  if(deferIfDirty(openNewProject))return;
  setProjectManager(false);
  setCommandMenu(null);
  setAutoPlaying(false);
  setNewProjectOpen(true);
 }
 async function newProject(name:string,saveCurrent:boolean){
  if(readOnly||shared||busy||saveGate.current)return false;
  const next=blankProject(name);
  validate(next);
  if(saveCurrent){
   const saved=await save();
   if(saved===false)throw Error('Не удалось завершить сохранение текущего проекта. Повторите сохранение.');
   if(!saved)return false;
  }
  setBusy(true);
  try{
   const atlas=window.atlas;
   if(atlas){
    // The dialog already resolved whether to save the previous project.
    atlas.dirty(false);
    let reset=false;
    try{reset=await atlas.reset();}
    finally{if(!reset)atlas.dirty(dirty&&!saveCurrent);}
    if(!reset)return false;
   }
   setProject(next);
   setStarting(false);
   setViewId(next.views[0].id);
   setSelection('');
   setFile('');
   setSaveError('');
   setMaterialNamespace('project-'+uid());
   setDirty(true);
   setScenarioStack([]);
   setFocusIds(null);
   setPlaying(false);
   setChoices({});
   setQuery('');
   setFilter('all');
   setProjectEpoch(n=>n+1);
   undo.current=[];redo.current=[];trail.current=[];forwardTrail.current=[];
   showMessage(`Создан проект «${name}». Сохраните его через Ctrl+S.`);
   return true;
  }finally{setBusy(false);}
 }
 function setLocked(){if(deferIfDirty(setLocked))return;commit(p=>lockPlacements(p,view.id,selectedObjectIds,lockedCount!==selectedObjectIds.length));}
 function align(axis:'x'|'y'){if(deferIfDirty(()=>align(axis)))return;commit(p=>alignPlacements(p,view.id,selectedObjectIds,axis));}
 function duplicateChosen(){const copy=copyCanvas(pRef.current,view,diagramSelection);if(copy)pasteChosen(copy);}
 function openContext(x:number,y:number,value:string){if(deferIfDirty(()=>openContext(x,y,value)))return;if(value&&!diagramSelection.includes(value))setSelection(value);setAutoPlaying(false);setContextMenu({x,y,value});}
 function menuItems():MenuItem[]{
  if(!contextMenu)return [];
  if(!contextMenu.value)return [{label:'Каталог и поиск · Ctrl+K',run:()=>openExplorer('catalogue')},{label:readOnly?'Выйти из режима просмотра':'Режим просмотра',run:toggleReadOnly},{label:'Добавить объект',run:()=>{showDialog('add',flow.screenToFlowPosition({x:contextMenu.x,y:contextMenu.y}));}},{label:'Из общей модели',run:()=>showDialog('existing')},{label:'Выделить всё · Ctrl+A',run:selectAll},...(!readOnly&&clipboard.current?[{label:'Вставить · Ctrl+V',run:()=>pasteChosen()}]:[]),{label:'Проект и схемы',run:openManager}];
  const items:MenuItem[]=[{label:'Свойства выбранного',run:()=>setInspectorOpen(true)}];
  items.push({label:'Копировать · Ctrl+C',run:copyChosen});
  if(selectedFigures.length)items.push({label:'На передний план слоя',run:()=>changeFigureOrder(true)},{label:'На задний план слоя',run:()=>changeFigureOrder(false)});
  if(selectedObjectIds.length){items.push({label:'Дублировать объекты · Ctrl+D',run:duplicateChosen},{label:lockedCount===selectedObjectIds.length?'Открепить на этой схеме':'Закрепить на этой схеме',run:setLocked});if(selectedObjectIds.length===1)items.push({label:'Открыть внутреннюю схему',run:()=>enter(selectedObjectIds[0])});if(selectedObjectIds.length>1)items.push({label:'Выровнять по левому краю',run:()=>align('x')},{label:'Выровнять по верхнему краю',run:()=>align('y')});}
  items.push({label:'Исследование и источники',run:()=>openExplorer('research')},{label:'Зависимости',run:()=>openExplorer('dependencies')});items.push({label:'Убрать выбранное со схемы · Delete',danger:true,run:()=>removeFromDiagram()});return readOnly?items.filter(item=>['Свойства выбранного','Открыть внутреннюю схему','Исследование и источники','Зависимости'].includes(item.label)):items;
 }

 function openExplorer(tab:ExplorerTab,runbookId?:string){if(deferIfDirty(()=>openExplorer(tab,runbookId)))return;setCommandMenu(null);setSaveError('');setExplorer({tab,runbookId});setContextMenu(null);setAutoPlaying(false);}
 function toggleReadOnly(){if(forcedReadOnly||deferIfDirty(toggleReadOnly))return;setReadOnly(value=>!value);setContextMenu(null);}
 useEffect(()=>{if(shared)return;try{localStorage.setItem('service-atlas:readonly',String(readOnly));}catch{}},[readOnly,shared]);
 useEffect(()=>{if(!window.atlas){setRecoveryReady(true);return;}let alive=true;window.atlas.readRecovery().then(value=>{if(alive){setRecovery(value);setRecoveryReady(true);}}).catch(e=>{if(alive){showMessage('Не удалось прочитать черновик: '+e.message);setRecoveryReady(true);}});return()=>{alive=false;};},[]);
 useEffect(()=>{
  if(!recoveryReady||recovery||busy||startupChecked.current||!window.atlas)return;
  startupChecked.current=true;
  window.atlas.hasStartupFile()
   .then(found=>found?open(true):undefined)
   .catch(e=>showMessage('Не удалось получить путь проекта: '+e.message))
   .finally(()=>setStartupReady(true));
 },[recoveryReady,recovery,busy]);
 useEffect(()=>{
  if(shared||!recoveryReady||recovery||busy||!window.atlas||(!dirty&&!inspectorPending))return;
  const timer=setTimeout(()=>{const inspector=inspectorPending?{object:chosenObject&&draft?draft:undefined,relation:chosenRelation&&relationDraft?relationDraft:undefined}:undefined;window.atlas!.saveRecovery({project:pRef.current,viewId:view.id,selection,inspector}).catch(e=>showMessage('Не удалось сохранить черновик: '+e.message));},1200);
  return()=>clearTimeout(timer);
 },[project,dirty,inspectorPending,draft,relationDraft,busy,recoveryReady,recovery,view.id,selection,shared]);
 function openResult(key:string){
  if(deferIfDirty(()=>openResult(key)))return;setExplorer(null);
  if(key.startsWith('v:')){navigate(key.slice(2));return;}
  if(key.startsWith('s:')){setScenarioStack([]);const target=project.scenarios.find(s=>s.id===key.slice(2));if(target){navigate(target.viewId);setScenarioId(target.id);setPlaying(true);setAutoPlaying(false);setStepIndex(0);setChoices({});}return;}
  if(key.startsWith('o:')||key.startsWith('r:')){const used=entityViews(project,key);if(used.length&&!used.some(v=>v.id===view.id))navigate([...used].sort((a,b)=>a.placements.length-b.placements.length)[0].id);setSelection(key);setInspectorOpen(true);setMode('details');}
 }
 async function importProject(next:Project){if(readOnly||shared)return false;validate(next);if(window.atlas){window.atlas.dirty(dirty||inspectorPending);if(!await window.atlas.reset())return false;}else if(dirty&&!window.confirm('Заменить текущий несохранённый проект?'))return false;setProject(next);setViewId(next.views[0].id);setFile('');setMaterialNamespace('import-'+uid());setDirty(true);setSelection('');setPlaying(false);setScenarioStack([]);setFocusIds(null);undo.current=[];redo.current=[];trail.current=[];forwardTrail.current=[];return true;}
 function changeRoute(style:EdgeStyle,record=true){if(!chosenRelation)return;if(inspectorPending&&record){if(deferIfDirty(()=>changeRoute(style,record)))return;}commit(p=>({...p,views:p.views.map(v=>v.id===view.id?{...v,routes:v.routes?Object.fromEntries(Object.entries(v.routes).filter(([id])=>id!==chosenRelation.id)):undefined,edgeStyles:{...v.edgeStyles,[chosenRelation.id]:style}}:v)}),record);}
 function finishRoute(cancel:boolean){const start=routeStart.current;routeStart.current=null;if(!start)return;if(cancel){setProject(start.project);setDirty(start.dirty);}else if(start.project!==pRef.current){undo.current.push(start.project);redo.current=[];setHistoryTick(x=>x+1);}}
 function jumpScenario(){if(!step?.scenarioId||!scenario)return;if(deferIfDirty(jumpScenario))return;const next=project.scenarios.find(s=>s.id===step.scenarioId);if(!next)return;setScenarioStack(previous=>[...previous,{viewId:view.id,scenarioId:scenario.id,stepIndex,choices}]);navigate(next.viewId);setScenarioId(next.id);setPlaying(true);setAutoPlaying(false);setStepIndex(0);setChoices({});}
 function returnScenario(){if(deferIfDirty(returnScenario))return;const previous=scenarioStack.at(-1);if(!previous)return;setScenarioStack(stack=>stack.slice(0,-1));navigate(previous.viewId);setScenarioId(previous.scenarioId);setPlaying(true);setAutoPlaying(false);setStepIndex(previous.stepIndex);setChoices(previous.choices);}

 async function goHome(){
   if(!window.atlas||busy||saveGate.current||deferIfDirty(()=>void goHome()))return;
   setBusy(true);
   try{
     window.atlas.dirty(dirty||scenarioPending||inspectorPending||notationPending);
     if(await window.atlas.reset())renderEditor();
   }catch(e){showMessage((e as Error).message);}
   finally{setBusy(false);}
 }
 if(starting&&!recovery)return <MaterialProvider value={appearance}>
   <div data-theme={dark?'dark':'light'} className="app">
     <StartScreen ready={startupReady} busy={busy} message={message} readOnly={readOnly}
       edit={()=>setReadOnly(false)} create={openNewProject} open={()=>void open()}
       load={async()=>{try{if(await newProject('Реестр инфраструктуры',false))openExplorer('exchange');}catch(e){showMessage((e as Error).message);}}}
       example={()=>void reset().catch(e=>showMessage(e.message))}/>
     {newProjectOpen&&<NewProjectDialog currentName="" dirty={false} onClose={()=>setNewProjectOpen(false)} onCreate={newProject}/>}
   </div>
 </MaterialProvider>;
 const materialTargets:MaterialTarget[]=[...panelIds.map(id=>({key:'panel:'+id,label:panelNames[id],group:'Панели' as const})),{key:'panel:appearance',label:'Настройки программы',group:'Панели'},...view.placements.map(placement=>({key:objectMaterialKey(materialNamespace,placement.objectId),label:project.objects.find(object=>object.id===placement.objectId)?.name||placement.objectId,group:'Объекты схемы' as const}))];
 const connected=chosenObject?project.relations.filter(r=>r.from===chosenObject.id||r.to===chosenObject.id):[];
 const treeDepth=(o:ObjectModel)=>{let d=0,q=o;while(q.parentId&&d<8){q=project.objects.find(x=>x.id===q.parentId)!;d++;}return d;};
 return <MaterialProvider value={appearance}><div data-theme={dark?'dark':'light'} data-neon={appearance.neonIcons} data-icon-motion-override={appearance.iconMotionOverride} data-object-summaries={appearance.objectSummaries} data-icon-motion={appearance.iconMotion&&!reducedIconMotion&&!pageHidden&&!workspace.interacting&&!layoutRunning&&!busy&&!dialog&&!scenarioDraft&&!projectManager&&!linkRequest&&!contextMenu&&!explorer&&!recovery&&!projection&&!deferredAction?'on':'off'} className={`app ${b15?"primary-b15":""} ${view.notation&&view.notation!=='architecture'?'has-notation':''} ${busy?'busy':''} ${readOnly?'read-only':''} ${projectOpen?'project-open':''} ${inspectorOpen?'inspector-open':''} ${appearance.solid?'glass-solid':''} ${reducedMotion?'reduced-motion':''} ${workspace.interacting?'workspace-interacting':''} ${workspace.ctrlHeld?'workspace-modifier':''}`} style={{...materialStyle(appearance,'panel:root'),'--flow-duration':`${3/appearance.lineSpeed}s`} as React.CSSProperties}>
 <div className="workspace-layer" ref={workspace.setLayer}/><WorkspacePanel id="header"><div className="commandbar"><div className="command-well" role="group" aria-label="Навигация">
   <button className="icon-button" aria-label="Стартовая схема" aria-current={view.id===homeView.id?'page':undefined} onClick={()=>navigate(homeView.id)} title={`Стартовая схема · ${homeView.name}`}><Icon name="grid"/></button>
    <button id="project-toggle" className={`icon-button ${projectOpen?'active':''}`} onClick={()=>setProjectOpen(!projectOpen)} title="Библиотека и проект" aria-label="Библиотека и проект" aria-expanded={projectOpen} aria-controls="left-panel"><Icon name="layers"/></button>
   <button ref={searchButton} className={`icon-button ${commandMenu==='search'||query||filter!=='all'?'active':''}`} onClick={()=>setCommandMenu(commandMenu==='search'?null:'search')} aria-label="Поиск и фильтры" aria-expanded={commandMenu==='search'} aria-controls={commandMenu==='search'?'bar-search':undefined} title="Поиск и фильтры"><Icon name="search"/></button>
  </div>
  <div className="command-well" role="group" aria-label="Текущая схема">
   {impact?<button className="tutorial-entry" onClick={()=>setImpact(undefined)}>Снять подсветку</button>:<button className="tutorial-entry" onClick={()=>openExplorer('impact')}>Аналитика</button>}
   <button ref={scenarioButton} className={`icon-button ${commandMenu==='scenario'||playing?'active':''}`} onClick={()=>setCommandMenu(commandMenu==='scenario'?null:'scenario')} aria-label="Сценарии" aria-expanded={commandMenu==='scenario'} aria-controls={commandMenu==='scenario'?'bar-scenario':undefined} title={playing?'Просмотр сценария':'Сценарии схемы'}><Icon name="flow"/></button>
   <button id="inspector-toggle" className={`icon-button ${inspectorOpen?'active':''}`} onClick={()=>setInspectorOpen(!inspectorOpen)} title="Свойства объекта" aria-label="Свойства объекта" aria-expanded={inspectorOpen} aria-controls="inspector-panel"><Icon name="info"/></button>
  </div>
  <div className="command-well" role="group" aria-label="Интерфейс и справка">
   <button className={`icon-button ${appearanceOpen?'active':''}`} onClick={e=>{setMaterialReveal(undefined);const r=e.currentTarget.getBoundingClientRect();setAppearanceAnchor({x:r.right-388,y:r.bottom+12});setAppearanceOpen(!appearanceOpen);}} title="Настройки программы · F8 — панели" aria-label="Настройки программы" aria-expanded={appearanceOpen} aria-controls="app-settings"><Icon name="sliders"/></button>
   <button className="icon-button" title={dark?'Светлая тема':'Тёмная тема'} aria-label={dark?'Светлая тема':'Тёмная тема'} onClick={()=>setAppearance({...appearance,theme:dark?'light':'dark'})}><Icon name={dark?'sun':'moon'}/></button>
   <button onClick={()=>showDialog('help')} title="Открыть обучение и короткие демонстрации" className="tutorial-entry">Обучение</button>
  </div>
  <div className="command-well" role="group" aria-label="Файл проекта">
   {!browserBuild&&materialNamespace==='demo'&&<button className="tutorial-entry" disabled={busy} onClick={goHome}>На старт</button>}
   {!readOnly&&<button className="tutorial-entry" disabled={busy||!startupReady} onClick={()=>openExplorer('exchange')} title="Загрузить выгрузку Zabbix Studio или Excel">Импорт XLSX</button>}
   {!shared&&<button className="new-project-entry" onClick={openNewProject} disabled={busy||!startupReady} title="Новый проект · Ctrl+N">Новый проект</button>}
   <button className="icon-button" onClick={openManager} title={shared?'Проект и схемы · Ctrl+N':'Проект и схемы'} aria-label="Проект и схемы"><Icon name="workspace"/></button>
     {!shared&&<button className="icon-button" onClick={open} title={browserBuild?'Открыть проект JSON · Ctrl+O':'Открыть проект · Ctrl+O'} aria-label={browserBuild?'Открыть проект JSON':'Открыть проект'}><Icon name="folder"/></button>}
     <button className="icon-button" disabled={!!shared&&(readOnly||busy)} onClick={()=>save()} title={shared?'Сохранить версию · Ctrl+S':browserBuild?'Скачать проект JSON · Ctrl+S':'Сохранить проект · Ctrl+S'} aria-label={shared?'Сохранить версию':browserBuild?'Скачать проект JSON':'Сохранить проект'}><Icon name="save"/></button>
  </div></div></WorkspacePanel>
 {!b15&&startupReady&&!welcomeDismissed&&!file&&!dirty&&materialNamespace==='demo'&&!playing&&
  <section className="startup-guide" aria-labelledby="startup-guide-heading">
   <h2 id="startup-guide-heading">Карты сервисов и диагностика</h2>
   <p>В Atlas можно посмотреть, как устроен сервис, проследить связи и открыть инструкции поддержки.</p>
   <p>Сейчас открыт учебный пример Atlas Lab. Выберите объект на карте, чтобы открыть его карточку.</p>
   <div className="startup-guide-actions">
    <button type="button" className="primary" disabled={busy} onClick={openNewProject}>Новый проект</button>
    <button type="button" disabled={busy} onClick={()=>void open()}>{browserBuild?'Открыть проект JSON':'Открыть файл проекта'}</button>
    <button type="button" onClick={()=>{
     setWelcomeDismissed(true);
     document.querySelector<HTMLElement>('.canvas')?.focus({preventScroll:true});
    }}>Посмотреть пример</button>
   </div>
  </section>}
  <WorkspacePanel id="project"><div className="library-shell" id="left-panel" inert={!projectOpen}>
   <div className="library-tabs" role="group" aria-label="Содержимое левой панели">
    <button aria-pressed={leftTab==='library'} onClick={()=>setLeftTab('library')}>Элементы</button>
   <button aria-pressed={leftTab==='project'} onClick={()=>setLeftTab('project')}>Проект</button>
   <button className="icon-button library-close" aria-label="Скрыть левую панель" onClick={()=>{setProjectOpen(false);document.getElementById('project-toggle')?.focus();}}><Icon name="close"/></button>
   </div>
   {leftTab==='library'?<ElementLibrary disabled={!architecture||readOnly||layoutRunning||busy} onAdd={addLibraryItem} onExisting={()=>showDialog('existing')}/>:
   <aside className="sidebar" id="project-panel" aria-label="Дерево проекта">
  <div className="project-title">
   <span className="overline">Проект</span><h2>{project.name}</h2>
   <div className="project-shortcuts" role="group" aria-label="Работа с проектом">
    <button className="project-manage" onClick={()=>openExplorer('overview')}>Паспорт</button>
    <button className="project-manage" onClick={openManager}>Управление схемами</button>
    <button className="project-manage" onClick={()=>openExplorer('auto')}>Автоматические схемы</button>
   </div>
  </div>
  <ProjectTree key={materialNamespace} project={project} viewId={view.id} selection={selection} scope={materialNamespace} onOpen={openResult}/>
   {!shared&&<div className="side-bottom"><details className="project-secondary">
   <summary>Действия с проектом</summary>
   {!browserBuild&&<button onClick={goHome}>На стартовый экран</button>}
   <button onClick={reset}>Вернуть учебный пример</button>
   </details></div>}
  </aside>}</div></WorkspacePanel>
 <main><WorkspacePanel id="breadcrumbs"><div className="breadcrumbs-plain"><div className="breadcrumbs"><button onClick={()=>navigateHistory('back')} title="Назад" aria-label="Назад">←</button><button onClick={()=>navigateHistory('forward')} disabled={!forwardTrail.current.some(id=>id!==view.id&&project.views.some(v=>v.id===id))} title="Вперёд" aria-label="Вперёд">→</button><span>{project.name}</span><span className="slash">/</span><strong>{view.name}</strong>
  {architecture&&!view.auto&&<button type="button" style={{flexShrink:0,width:'auto',padding:'0 10px',fontWeight:600,background:'var(--control)',border:'1px solid currentColor',borderRadius:8}}
    title={b15?'Открыть исходное полотно с фигурами':'Открыть основное полотно B15'} disabled={readOnly||busy||layoutRunning||playing}
    onClick={()=>{const swap=()=>{setSelection('');setImpact(undefined);setFocusIds(null);setQuery('');setFilter('all');setClassic(b15)};if(!deferIfDirty(swap))swap()}}>{b15?'Карточки':'К B15'}</button>}
 </div></div></WorkspacePanel>
 {b15?<DiagramEditor key={materialNamespace} project={project} viewId={view.id} selection={selection}
   top={Math.max(74,Math.min(126,workspace.layout.panels.header.y+workspace.layout.panels.header.height+8))}
   left={projectOpen?Math.max(10,Math.min(workspace.layout.viewport.width-780,workspace.layout.panels.project.x+workspace.layout.panels.project.width+10)):10}
   right={inspectorOpen?Math.max(10,Math.min(workspace.layout.viewport.width-780,workspace.layout.viewport.width-workspace.layout.panels.inspector.x+10)):10}
   dirty={dirty} busy={busy} canUndo={!!undo.current.length} canRedo={!!redo.current.length}
   apply={(base,next,id)=>{
     if(pRef.current!==base||inspectorPending){showMessage('Завершите правки в свойствах и повторите действие.');return false}
     if(!commit(()=>next))return false;
     if(id!==view.id)navigate(id);
     return true;
   }}
   command={(name,value)=>{
     if(name==='inspect'&&value)choose(value);
     if(name==='select'&&!inspectorPending&&value!==selection)setSelection(value);
     if(name==='view')navigate(value);
     if(name==='open')void open();
     if(name==='new')shared?openManager():openNewProject();
     if(name==='catalogue')openExplorer('catalogue');
     if(name==='undo'||name==='redo')history(name);
     if(name==='save'||name==='saveAs')void save(name==='saveAs');
   }}/> : <>
 <WorkspacePanel id="tools"><div className="tools" role="group" aria-label="Инструменты схемы">
  <div className="command-well history-well" role="group" aria-label="История правок">
   <button title="Отменить" disabled={layoutRunning||!undo.current.length} onClick={()=>history('undo')}>↶</button>
   <button title="Повторить" disabled={layoutRunning||!redo.current.length} onClick={()=>history('redo')}>↷</button>
  </div>
  <div className="command-well zoom-well" role="group" aria-label="Масштаб схемы">
   <button aria-label="Приблизить" title="Приблизить" onClick={()=>void flow.zoomIn({duration:reducedMotion?0:180})}>+</button>
   <button aria-label="Отдалить" title="Отдалить" onClick={()=>void flow.zoomOut({duration:reducedMotion?0:180})}>−</button>
  </div>
  <button className="compact-tool" onClick={fitScene} aria-label="Уместить" title="Уместить все объекты между панелями"><Icon name="expand" className="compact-tool-icon"/><span className="compact-tool-label">Уместить</span></button>
  <button className="arrange-button compact-tool" onClick={layout} disabled={layoutRunning||!nodes.length} aria-busy={layoutRunning} aria-label="Расставить" title="Расставить объекты"><span className={`layout-indicator ${layoutSlow?'visible':''}`} aria-hidden="true"/><Icon name="grid" className="compact-tool-icon"/><span className="compact-tool-label">Расставить</span></button>
  <button type="button" className="dense-links-toggle compact-tool" aria-label="Плотная схема" aria-pressed={compact} disabled={playing||layoutRunning}
   title={playing?'В сценарии видны отдельные связи':'Плотная схема · свернуть параллельные связи'} onClick={()=>setDenseLinks(value=>!value)}><Icon name="layers"/><span className="compact-tool-label">Связи</span></button>
   <button onClick={()=>showDialog('existing')}>Из модели</button><button className="primary" onClick={()=>showDialog('add')}>＋ Объект</button></div></WorkspacePanel>
 <div className="canvas" tabIndex={-1} onPointerDownCapture={event=>{pointerSelection.current=(event.target as Element).closest('.react-flow__node,.react-flow__edge')?[...diagramSelectionRef.current]:null;}} onKeyDown={diagramKey} onDragOver={event=>{if(architecture&&!readOnly&&event.dataTransfer.types.includes(libraryMime)){event.preventDefault();event.dataTransfer.dropEffect="copy";}}} onDrop={event=>{const item=libraryItems.find(i=>i.id===event.dataTransfer.getData(libraryMime));if(item){event.preventDefault();addLibraryItem(item,flow.screenToFlowPosition({x:event.clientX,y:event.clientY}));}}} aria-label="Редактор схемы" inert={workspace.interacting} aria-busy={layoutRunning}><DiagramLayer ref={diagram} viewKey={`${materialNamespace}:${projectEpoch}:${view.id}`} reducedMotion={reducedMotion} nodes={canvasNodes} edges={edges} expandDrag={positions=>canvasPositions(view,positions)} planDragEdges={planDragEdges} nodeTypes={nodeTypes} elevateNodesOnSelect={false} snapToGrid snapGrid={[workspace.layout.grid,workspace.layout.grid]} edgeTypes={edgeTypes} onNodeClick={(e,n)=>chooseDiagram(nodeKey(n.id,n.type==="figure"),e.shiftKey||e.ctrlKey||e.metaKey)} onNodeDoubleClick={(_e,n)=>{if(n.type==="card")enter(n.id);}} onEdgeClick={activateEdge} onPaneClick={()=>choose('')} onConnect={connect}  onNodesChange={changeNodes} onEdgesChange={changeEdges} multiSelectionKeyCode={['Shift','Control','Meta']} selectionKeyCode="Shift" onNodeContextMenu={(event,node)=>{event.preventDefault();openContext(event.clientX,event.clientY,nodeKey(node.id,node.type==="figure"));}} onEdgeContextMenu={(event,edge)=>{event.preventDefault();if(edge.data?.structural)return;if(edge.data?.toggleBundle){activateEdge(event,edge);return;}if(edge.data?.projected)showProjection(edge.data.projection as ProjectedConnection);else openContext(event.clientX,event.clientY,'r:'+edge.id);}} onPaneContextMenu={event=>{event.preventDefault();openContext(event.clientX,event.clientY,'');}} onMoveEnd={()=>{}} nodesDraggable={!workspace.interacting&&!readOnly} nodesConnectable={!workspace.interacting&&!readOnly} panOnDrag={!workspace.interacting} zoomOnScroll={!workspace.interacting} zoomOnPinch={!workspace.interacting} deleteKeyCode={null} fitView fitViewOptions={{padding:scenePadding,maxZoom:1}} onlyRenderVisibleElements={true} minZoom={.25} maxZoom={1.6} colorMode={dark?'dark':'light'} proOptions={{hideAttribution:true}}>
 <CanvasDetail enabled={appearance.adaptiveDetail} count={view.placements.length}/><GroupLayer project={project} view={view}/>{chosenRelation&&!readOnly&&!inspectorPending&&view.edgeStyles?.[chosenRelation.id]?.points?.length&&<Waypoints points={view.edgeStyles[chosenRelation.id].points!} onBegin={()=>{routeStart.current={project:pRef.current,dirty};}} onChange={(index,point)=>changeRoute({...view.edgeStyles?.[chosenRelation.id],points:view.edgeStyles?.[chosenRelation.id]?.points?.map((p,i)=>i===index?point:p)},false)} onEnd={finishRoute}/>}<Background variant={BackgroundVariant.Lines} color={dark?'#73809420':'#7e92ab2b'} gap={24} lineWidth={.6}/><WorkspacePanel id="minimap"><div className={`mini-map-surface ${miniMap.collapsed?'is-collapsed':''}`}>
  {!miniMap.collapsed&&<MiniMap nodeColor={dark?'#687b96':'#a0bbd9'} maskColor={dark?'rgba(21,24,30,.75)':'rgba(233,240,248,.7)'} pannable zoomable style={{width:miniMap.width,height:miniMap.height}} ariaLabel="Мини-карта: щелчок перемещает центр, колесо меняет масштаб" maskStrokeColor={dark?'#9aacbf':'#6d849e'} maskStrokeWidth={1} onClick={(event,position)=>{if(!event.defaultPrevented)void flow.setCenter(position.x,position.y,{zoom:flow.getZoom(),duration:reducedMotion?0:180});}} onNodeClick={(event,node)=>{event.stopPropagation();void flow.setCenter(node.position.x+(node.measured?.width??244)/2,node.position.y+(node.measured?.height??162)/2,{zoom:flow.getZoom(),duration:reducedMotion?0:180});}}/>}
  <button className="mini-map-toggle" aria-expanded={!miniMap.collapsed} aria-label={miniMap.collapsed?'Развернуть мини-карту':'Свернуть мини-карту'} title={miniMap.collapsed?'Развернуть мини-карту':'Свернуть мини-карту'} onClick={()=>{
   const next={...miniMap,collapsed:!miniMap.collapsed};
   workspace.patch('minimap',{collapsed:next.collapsed,x:miniMap.x+displaySize(miniMap).width-displaySize(next).width});
  }}><Icon name={miniMap.collapsed?'expand':'minimize'}/></button>
 </div></WorkspacePanel></DiagramLayer>
 {view.notation&&view.notation!=='architecture'&&<Suspense fallback={<p role="status">Открываю схему…</p>}><NotationPreview view={view} onEdit={()=>{if(!deferIfDirty(()=>setNotationOpen(true)))setNotationOpen(true);}}/></Suspense>}
  {!view.placements.length&&!figures.length&&architecture&&<div className="empty-canvas"><span>◈</span><h2>Добавьте элементы на схему</h2><p>Перетащите элемент из библиотеки или выберите его клавишей Enter.</p><button onClick={()=>{setLeftTab('library');setProjectOpen(true);}}>Открыть библиотеку</button></div>}

 </div>
 </>}
 </main>
 <CommandPopover id="bar-search" label="Поиск и фильтры" anchor={searchButton} width={360} open={commandMenu==='search'} animateExit={commandMenu===null} onClose={()=>setCommandMenu(null)}>
  <h2>Поиск на схеме</h2>
  <div className="command-search-field">
   <input data-command-focus aria-label="Поиск на текущей схеме" placeholder="Объект или описание…" value={query} onChange={e=>setQuery(e.target.value)}/>
   {query&&<button aria-label="Очистить поиск" title="Очистить поиск" onClick={e=>{setQuery('');e.currentTarget.parentElement?.querySelector('input')?.focus();}}><Icon name="close"/></button>}
  </div>
  <label>Достоверность
   <select aria-label="Фильтр достоверности" value={filter} onChange={e=>setFilter(e.target.value)}>
    <option value="all">Любая достоверность</option>
    {Object.entries(certaintyLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
   </select>
  </label>
  <button className="command-catalogue" onClick={()=>openExplorer('catalogue')}>Поиск по всему проекту <kbd>Ctrl+K</kbd></button>
 </CommandPopover>
 <CommandPopover id="bar-scenario" label="Сценарии текущей схемы" anchor={scenarioButton} width={540} open={commandMenu==='scenario'} animateExit={commandMenu===null} onClose={()=>setCommandMenu(null)}>
  <div className="scenario-heading">{scenarioStack.length>0&&<button onClick={returnScenario}>Вернуться к сценарию</button>}<span className="scenario-icon"><Icon name="flow"/></span><div><span className="overline">Сценарий</span>{viewScenarios.length>1?<select aria-label="Текущий сценарий" value={scenario?.id} onChange={e=>{setScenarioId(e.target.value);setPlaying(false);setStepIndex(0);setChoices({});}}>{viewScenarios.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>:<strong>{scenario?.name||'Для этой схемы сценарий не задан'}</strong>}</div><button onClick={()=>{startEditor({id:uid(),viewId:view.id,name:'',steps:[]});}}>＋ Сценарий</button>{scenario&&<button onClick={()=>{startEditor(structuredClone(scenario));}}>Изменить</button>}{scenario&&<button className={playing?'':'primary'} onClick={()=>{if(deferIfDirty(()=>{setPlaying(!playing);setStepIndex(0);setAutoPlaying(false);}))return;setPlaying(!playing);setStepIndex(0);setAutoPlaying(false);}}>{playing?'Завершить':'▶ Просмотреть'}</button>}</div>{playing&&step&&<div className="scenario-step"><div className="step-number">{stepIndex+1}<small> / {steps.length}</small></div><div className="step-copy"><strong>{step.name}</strong><p>{step.description}</p>{step.pathMode==='parallel'&&<small className="scenario-parallel-note">Параллельные ветви: просмотр идёт по шагам, реальное выполнение не запускается.</small>}{step.scenarioId&&<div className="scenario-call-actions"><button onClick={jumpScenario}>Открыть связанный сценарий</button></div>}{step.paths&&<><small className="branch-hint">{step.pathMode==='parallel'?'Параллельные ветви':autoPlaying&&!choices[step.id]?'Выберите ветвь для продолжения':'Альтернативные пути'}</small><div className="paths">{step.pathMode==='parallel'?step.paths.map(path=><span key={path.id}>{path.name}</span>):step.paths.map(path=><button key={path.id} className={choices[step.id]===path.id?'active':''} onClick={()=>setChoices({...choices,[step.id]:path.id})}>{path.name}</button>)}</div></>}</div><button className="autoplay icon-button" aria-label={autoPlaying?'Пауза автопросмотра':'Автопросмотр'} aria-pressed={autoPlaying} disabled={stepIndex>=steps.length-1} onClick={()=>{if(deferIfDirty(()=>setAutoPlaying(!autoPlaying)))return;setAutoPlaying(!autoPlaying);}}><Icon name={autoPlaying?'pause':'play'}/></button><button disabled={!stepIndex} onClick={()=>changeStep(-1)}>←</button><button disabled={stepIndex>=steps.length-1} onClick={()=>changeStep(1)}>Далее →</button></div>}
 </CommandPopover>
 <WorkspacePanel id="inspector"><aside className="inspector" id="inspector-panel" inert={!inspectorOpen}><div className="inspector-heading"><span className="overline">{diagramSelection.length>1?'Выделение':chosenFigure?figureNames[chosenFigure.kind]:chosenRelation?'Связь модели':'Свойства'}</span><button title="Закрыть карточку" aria-label="Скрыть свойства" className="icon-button" onClick={()=>{setInspectorOpen(false);document.getElementById('inspector-toggle')?.focus();}}><Icon name="close"/></button></div><div className="inspector-body">
 {architecture&&(selectedCanvasKeys.length>0||visibleSelectedRelations.length>0)&&<fieldset className="read-only-fields" disabled={readOnly}>
  {chosenFigure&&diagramSelection.length===1&&<>
   <h2>{chosenFigure.text||figureNames[chosenFigure.kind]}</h2>
   <fieldset className="read-only-fields" disabled={chosenFigure.locked}><FigureGeometry key={chosenFigure.id} figure={chosenFigure} onChange={patch=>updateFigure(chosenFigure.id,patch)}/></fieldset>
   <div className="canvas-inspector-actions">
    <button onClick={()=>updateFigure(chosenFigure.id,{locked:!chosenFigure.locked})}>{chosenFigure.locked?'Открепить':'Закрепить'}</button>
    <button disabled={chosenFigure.locked} onClick={()=>updateFigure(chosenFigure.id,{behind:!chosenFigure.behind})}>{chosenFigure.behind?'Перенести поверх объектов':'Поместить за объектами'}</button>
   </div>
  </>}
  {selectedFigures.length>0&&<div className="canvas-inspector-actions">
   <button disabled={selectedFigures.every(f=>f.locked)} onClick={()=>changeFigureOrder(true)}>Вперёд в слое</button>
   <button disabled={selectedFigures.every(f=>f.locked)} onClick={()=>changeFigureOrder(false)}>Назад в слое</button>
  </div>}
  {(selectedCanvasKeys.length>1||hasCanvasGroup)&&<div className="canvas-inspector-actions">
   {canLinkSelection&&<button onClick={connectSelected}>Связать объекты</button>}
   {selectedCanvasKeys.length>1&&<button onClick={()=>changeCanvasGroup(false)}>Визуально сгруппировать</button>}
   {hasCanvasGroup&&<button onClick={()=>changeCanvasGroup(true)}>Разгруппировать</button>}
  </div>}
  {selectedCanvasKeys.length>0&&<details className="canvas-inspector-section" open={!!selectedFigures.length||selectedCanvasKeys.length>1}>
   <summary>Оформление на этой схеме</summary>
   <PaintControls paints={[...selectedPlacements.map(p=>p.paint||{}),...selectedFigures.map(f=>({align:f.kind==='area'||f.kind==='text'?'left' as const:'center' as const,...f.paint}))]}
    fill={selectedFigures.every(f=>!isLine(f.kind)&&f.kind!=='text')}
    round={selectedFigures.every(f=>['area','rectangle','rounded'].includes(f.kind))} text
    stroke={selectedFigures.every(f=>f.kind!=='text')} onChange={changePaint}
    onReset={selectedPlacements.length?()=>changePaint(undefined,'objects'):undefined}/>
  </details>}
  {visibleSelectedRelations.length>0&&<details className="canvas-inspector-section" open={visibleSelectedRelations.length>1}>
   <summary>Оформление связей</summary>
   <EdgePaintControls styles={visibleSelectedRelations.map(r=>view.edgeStyles?.[r.id]||{})} onChange={changeEdgePaint}/>
  </details>}
 </fieldset>}
 {architecture&&figures.length>0&&<details className="canvas-inspector-section">
  <summary>Слои фигур</summary><div className="canvas-layer-list">
   {[...figures.filter(f=>!f.behind).reverse(),...figures.filter(f=>f.behind).reverse()].map(f=><button key={f.id} aria-pressed={diagramSelection.includes(figureKey(f.id))} onClick={e=>chooseDiagram(figureKey(f.id),e.ctrlKey||e.shiftKey||e.metaKey)} title={f.text||figureNames[f.kind]}>{f.text||figureNames[f.kind]}{f.behind?' · фон':''}{f.locked?' · закреплено':''}</button>)}
  </div>
 </details>}
 {diagramSelection.length>1?<fieldset disabled={readOnly}>{(selectedObjects.length>0||selectedRelations.length>0)&&<SelectionInspector key={diagramSelection.join('|')} objects={selectedObjects} relations={selectedRelations} locked={lockedCount} onLock={setLocked} onAlign={align} onDuplicate={duplicateChosen} onRemove={()=>removeFromDiagram()} onCertainty={certainty=>commit(p=>({...p,objects:p.objects.map(o=>selectedObjectIds.includes(o.id)?{...o,certainty}:o),relations:p.relations.map(r=>diagramSelection.includes('r:'+r.id)?{...r,certainty}:r)}))}/>}</fieldset>:chosenObject&&draft?<><div className="inspector-identity"><span className={`large-icon kind-${draft.kind}`}><Icon name={profileFor(draft.kind,draft.properties?.profile).icon}/></span><div><span>{objectTypeLabel(draft)}</span><h2>{chosenObject.name}</h2></div></div>{!!objectRunbooks?.length&&<div className="inspector-runbooks"><h4>Инструкции диагностики</h4>{objectRunbooks.map(book=><button type="button" key={book.id} aria-label={'Открыть инструкцию: '+book.name} onClick={()=>openExplorer('research',book.id)}>{book.name} ↗</button>)}</div>}<div className="tabs"><button className={mode==='details'?'active':''} onClick={()=>setMode('details')}>Описание</button><button className={mode==='connections'?'active':''} onClick={()=>setMode('connections')}>Связи <span>{connected.length}</span></button></div>
 {mode==='details'?<div className="fields"><fieldset disabled={readOnly} className="read-only-fields"><label>Название<input aria-label="Название объекта" value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label><label>Краткое описание<textarea aria-label="Краткое описание" rows={2} value={draft.summary} onChange={e=>setDraft({...draft,summary:e.target.value})}/></label><label>Достоверность<select aria-label="Достоверность объекта" value={draft.certainty} onChange={e=>setDraft({...draft,certainty:e.target.value as Certainty})}>{Object.entries(certaintyLabels).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label><details className="inspector-docs" key={draft.id}><summary>Документация</summary><label>Подробное описание<textarea aria-label="Подробное описание" rows={4} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label><label>Источник сведений<input aria-label="Источник сведений" placeholder="Документ, наблюдение или ссылка" value={draft.source} onChange={e=>setDraft({...draft,source:e.target.value})}/></label><details><summary>Просмотр описания</summary><MarkdownView text={draft.description} onEntity={openResult}/></details></details><TagsEditor key={draft.id+'-'+(draft.tags||[]).join('|')} value={draft.tags} readOnly={readOnly} onSave={tags=>setDraft({...draft,tags})}/><ObjectClassification object={draft} project={project} onChange={patch=>setDraft({...draft,...patch})}/><PropertyFields boundHost={!!draft.hostId} hideProfile kind={draft.kind} value={draft.properties} onChange={properties=>setDraft({...draft,properties})}/><div className="object-stats"><span>На схемах <b>{project.views.filter(v=>v.placements.some(n=>n.objectId===draft.id)).length}</b></span><span>Внутри <b>{project.objects.filter(o=>o.parentId===draft.id).length}</b></span></div><details className="object-actions"><summary>Действия с объектом</summary><button className="full" disabled={!view.placements.some(n=>n.objectId===draft.id)} onClick={()=>{const locked=!!view.placements.find(n=>n.objectId===draft.id)?.locked;commit(p=>lockPlacements(p,view.id,[draft.id],!locked));}}>{view.placements.find(n=>n.objectId===draft.id)?.locked?'Открепить':'Закрепить'} на этой схеме</button><button className="full" onClick={()=>enter(draft.id)}>Открыть внутреннюю схему ↗</button><button className="full" onClick={()=>openObjectMaterial(draft.id)}>Прозрачность объекта</button>{view.placements.some(n=>n.objectId===draft.id)&&<button className="quiet full" onClick={()=>{commit(p=>removePlacement(p,view.id,draft.id));setSelection('');showMessage('Объект убран только с этой схемы. В модели он сохранён.');}}>Убрать с этой схемы</button>}</details></fieldset></div>:<div className="connection-list"><div className="inspector-help-caption"><span>Связи объекта</span><HelpTip label="Связи объекта">Входящие и исходящие связи во всей модели, включая другие схемы.</HelpTip></div>{connected.length?connected.map(r=><button key={r.id} onClick={()=>choose(`r:${r.id}`)}><span>{r.from===draft.id?'↗':'↙'} {project.objects.find(o=>o.id===(r.from===draft.id?r.to:r.from))?.name}</span><RelationCaption project={project} relation={r}/><small>{certaintyLabels[r.certainty]}</small></button>):<p className="help-text">У объекта пока нет связей.</p>}</div>}</>:chosenRelation&&relationDraft?<><h2 className="relation-title">{chosenRelation.name}</h2><div className="relation-endpoints"><span>{project.objects.find(o=>o.id===chosenRelation.from)?.name}</span><b>↓</b><span>{project.objects.find(o=>o.id===chosenRelation.to)?.name}</span></div><div className="fields"><fieldset disabled={readOnly} className="read-only-fields"><label>Название<input aria-label="Название связи" value={relationDraft.name} onChange={e=>setRelationDraft({...relationDraft,name:e.target.value})}/></label><label>Описание<textarea rows={5} aria-label="Описание связи" value={relationDraft.description} onChange={e=>setRelationDraft({...relationDraft,description:e.target.value})}/></label><label>Достоверность<select value={relationDraft.certainty} onChange={e=>setRelationDraft({...relationDraft,certainty:e.target.value as Certainty})}>{Object.entries(certaintyLabels).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label><DependencyFields project={project} value={relationDraft} onChange={setRelationDraft}/><TagsEditor key={relationDraft.id+'-'+(relationDraft.tags||[]).join('|')} value={relationDraft.tags} readOnly={readOnly} onSave={tags=>setRelationDraft({...relationDraft,tags})}/><PropertyFields relation value={relationDraft.properties} onChange={properties=>setRelationDraft({...relationDraft,properties})}/><RouteControls key={relationDraft.id} project={project} view={view} relationId={relationDraft.id} ports={connectionRoutes.get(relationDraft.id)} readOnly={readOnly} onChange={changeRoute}/><div className="inspector-help-caption"><span>На схемах: {project.views.filter(v=>v.relationIds.includes(chosenRelation.id)).length}</span><HelpTip label="Обозначение связей">Пунктир обозначает неподтверждённую связь.</HelpTip></div><button className="danger-action full" onClick={()=>removeFromDiagram('r:'+chosenRelation.id)}>Убрать связь с этой схемы</button></fieldset></div></>:!chosenFigure?<div className="inspector-empty"><span>◈</span><h2>Изучайте модель</h2><p>Выберите объект или связь на схеме. Здесь появятся описание, источник и зависимости.</p><div className="inspector-help-caption"><span>Повторное использование</span><HelpTip label="Повторное использование">Один объект может быть на нескольких схемах. Возьмите существующий элемент кнопкой «Из модели».</HelpTip></div></div>:null}
 {diagramSelection.length===1&&(chosenObject||chosenRelation)&&<><section className="inspector-model-links" aria-label="В модели проекта"><h3>В модели проекта</h3><div className="action-row"><button onClick={()=>openExplorer('research')}>Источники и вопросы</button><button onClick={()=>openExplorer('dependencies')}>Зависимости</button></div></section>{chosenObject&&['table','view','procedure','function','sequence'].includes(chosenObject.kind)&&<DataEditor key={chosenObject.id} project={project} objectId={chosenObject.id} update={fn=>{if(deferIfDirty(()=>commit(fn)))return false;return commit(fn);}} readOnly={readOnly}/>}</>}
 </div>{diagramSelection.length<=1&&(chosenObject||chosenRelation)&&<div className="inspector-actions"><small>{inspectorPending?'Есть неприменённые поля':'Изменения относятся ко всем схемам'}</small><button className="primary full" disabled={readOnly||!inspectorPending||!(draft?.name??relationDraft?.name??'').trim()} onClick={applyInspector}>Применить к модели</button></div>}<small className="inspector-product">Service Atlas · 0.36.0</small></aside></WorkspacePanel>
 {appearanceOpen&&<AppearancePanel value={appearance} onChange={setAppearance} onClose={()=>setAppearanceOpen(false)} systemReduced={systemReduced} anchor={appearanceAnchor} section={settingsSection} onSectionChange={setSettingsSection} materialTargets={materialTargets} currentObjectKey={chosenObject?objectMaterialKey(materialNamespace,chosenObject.id):undefined} materialReveal={materialReveal}/>}
 <footer inert={workspace.interacting}><button className="mode-indicator" disabled={forcedReadOnly} aria-pressed={readOnly} onClick={toggleReadOnly}>{forcedReadOnly?'Просмотр':readOnly?'Просмотр · изменить режим':'Редактирование'}</button><span><i className={`dot ${dirty?'hypothesis':'confirmed'}`}/>{inspectorPending?'Есть неприменённые поля':dirty?'Есть несохранённые изменения':file?(shared?'На сервере':browserBuild?'Файл проекта':'Проект сохранён'):'Проект не сохранён'}</span><span title={file}>{currentFile()}</span>{focusIds!==null&&<span className="focus-indicator">Фокус: {focusIds.length}<button onClick={()=>setFocusIds(null)}>Снять</button></span>}<span className="footer-diagram" title={view.name}>{view.parentId?'Внутри объекта':'Контекст сервиса'} · {view.placements.length} объектов · {view.relationIds.length} связей</span>{sharing&&shared?<ProjectSharing info={sharing} account={shared.account} viewedVersion={shared.viewedVersion} dirty={dirty||inspectorPending||scenarioPending||notationPending||busy} onRestore={()=>location.reload()}/>:<span className="footer-end">{browserBuild?'Файлы JSON':<>SQLite · локально <span className="separator">/</span> Локальная модель</>}</span>}{!browserBuild&&<button onClick={()=>save(true)}>Сохранить как…</button>}</footer>

  {saveConflict&&<EditorDialog title="Проект обновился на сервере" onClose={()=>setSaveConflict(false)}>
   <p>{saveError}</p><div className="editor-dialog-actions">
    <button onClick={()=>setSaveConflict(false)}>Остаться в редакторе</button>
    <button className="primary" onClick={async()=>{try{await window.atlas?.exportJson(pRef.current);setSaveConflict(false);showMessage('Скачивание ваших изменений начато.');}catch(error){setSaveError((error as Error).message);}}}>Скачать мои изменения</button>
   </div>
  </EditorDialog>}

  {notationOpen&&view.notation&&view.notation!=='architecture'&&<Suspense fallback={<div className="modal-backdrop"><p role="status">Открываю редактор…</p></div>}><ProcessWorkbench key={view.id} project={project} view={view} readOnly={readOnly} update={commit} onHistory={history} onSave={async()=>{await save();}} onPending={value=>{setNotationPending(value);if(value)setDirty(true);}} onClose={()=>{setNotationOpen(false);setNotationPending(false);}} onOpen={id=>{setNotationOpen(false);setNotationPending(false);navigate(id);}}/></Suspense>}
  {explorer&&<ModelExplorer revisionLabel={sharing?'Проект '+sharing.id+' · версия '+(shared?.viewedVersion??sharing.revision)+(dirty?' · с локальными правками':''):undefined} previewImpact={labels=>{setImpact(labels);setExplorer(null);}} generation={projectGeneration.current} project={project} viewId={view.id} initial={explorer.tab} initialRunbookId={explorer.runbookId} entityKey={selection} readOnly={readOnly} dirty={dirty} hasFile={!!file} saving={busy} saveError={saveError} shared={!!shared} onSave={()=>void save()} onChange={commit} researchTools={project.version===2&&(sharing||window.atlas?.analyzeCrm)?<CrmAnalysis current={()=>({project:pRef.current,generation:projectGeneration.current,sharing,blocked:saveGate.current||busy||scenarioPending||inspectorPending||notationPending,readOnly})} update={commit}/>:null} onClose={()=>setExplorer(null)} onOpen={openResult} onFocus={setFocusIds} onImport={importProject} onUndoImport={()=>history('undo')}/>}
 {recovery&&<EditorDialog title={browserBuild?'Черновик в браузере':'Найден несохранённый черновик'} hideClose onClose={()=>{}}><p>Черновик от {new Date(recovery.savedAt).toLocaleString('ru-RU')} · {recovery.project.name}. Он не заменит исходный файл.</p><div className="editor-dialog-actions"><button onClick={async()=>{try{await window.atlas?.clearRecovery();setRecovery(null);}catch(e){showMessage((e as Error).message);}}}>Удалить черновик</button><button className="primary" onClick={()=>{const next=recovery.project;setStarting(false);setProject(next);setViewId(next.views.some(v=>v.id===recovery.viewId)?recovery.viewId:next.views[0].id);setSelection(recovery.selection);setFile('');setDirty(true);setMaterialNamespace('recovery-'+uid());const pending=recovery.inspector;if(pending){setTimeout(()=>{if(pending.object)setDraft(pending.object);if(pending.relation)setRelationDraft(pending.relation);setInspectorOpen(true);},0);}setRecovery(null);}}>Восстановить</button></div></EditorDialog>}
 {newProjectOpen&&<NewProjectDialog currentName={project.name} dirty={dirty} onClose={()=>setNewProjectOpen(false)} onCreate={newProject}/>}
 {projectManager&&<ProjectManager project={project} onClose={()=>setProjectManager(false)} onRename={name=>commit(p=>({...p,name}))} onNew={shared?()=>void open():openNewProject} onCreateView={(name,parent,purpose,notation)=>commit(p=>addNotationView(p,name,notation||'architecture',parent,purpose))} onPurposeView={(id,purpose)=>commit(p=>({...p,views:p.views.map(v=>v.id===id?{...v,purpose}:v)}))} onRenameView={(id,name)=>commit(p=>({...p,views:p.views.map(v=>v.id===id?{...v,name}:v)}))} onCopyView={id=>commit(p=>duplicateView(p,id))} onDeleteView={id=>{if(commit(p=>removeView(p,id))){if(view.id===id){setViewId(pRef.current.views[0].id);setSelection('');setPlaying(false);setAutoPlaying(false);}trail.current=trail.current.filter(key=>key!==id);forwardTrail.current=forwardTrail.current.filter(key=>key!==id);}}} onOpenView={id=>{setProjectManager(false);navigate(id);}}/>}
 {projection&&<ProjectionDialog project={project} connection={projection} onClose={()=>setProjection(null)} onOpen={key=>{setProjection(null);openResult(key);}}/>}
 {linkRequest&&<LinkChooser project={project} from={linkRequest.from} to={linkRequest.to} onClose={()=>setLinkRequest(null)} onCreate={name=>finishLink(name)} onExisting={id=>finishLink(undefined,id)}/>}
 {contextMenu&&<ContextMenu x={contextMenu.x} y={contextMenu.y} items={menuItems()} onClose={()=>setContextMenu(null)}/>}
 {message&&<div className="toast" role="status">{message}<button onClick={()=>setMessage('')}>×</button></div>}
 {busy&&<div className="busy-shield"><div>◌ <span>Выполняется операция…</span></div></div>}
 {scenarioDraft&&<ScenarioEditor project={project} initial={scenarioDraft} onDraftChange={setScenarioPending} onClose={()=>{setScenarioDraft(null);setScenarioPending(false);}} onApply={s=>{commit(p=>saveScenario(p,s));setScenarioId(s.id);setScenarioDraft(null);setScenarioPending(false);setStepIndex(0);setChoices({});showMessage('Сценарий применён к модели. Сохраните проект в файл.');}}/>}
 {deferredAction&&<div className="modal-backdrop"><section className="modal draft-prompt" role="dialog" aria-modal="true" aria-label="Неприменённые поля"><h2>Сохранить правку объекта?</h2><p>Поля ещё не применены к общей модели. Выберите действие перед переходом.</p><div className="draft-actions"><button autoFocus onClick={()=>setDeferredAction(null)}>Остаться</button><button onClick={()=>resolveDeferred(false)}>Отбросить</button><button className="primary" onClick={()=>resolveDeferred(true)}>Применить и продолжить</button></div></section></div>}
 {dialog==='add'&&<CreateObjectDialog kind={newKind} name={newName} onKindChange={setNewKind} onNameChange={setNewName} onCreate={create} onClose={()=>setDialog(null)}/>}
 {dialog==='help'&&<Suspense fallback={<EditorDialog title="Обучение Service Atlas" onClose={()=>setDialog(null)}><p role="status">Открываю уроки…</p></EditorDialog>}><Tutorial onClose={()=>setDialog(null)} reducedMotion={reducedMotion}/></Suspense>}
  {dialog&&dialog!=='add'&&dialog!=='help'&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setDialog(null);}}><section className="modal" role="dialog" aria-modal="true" aria-label={dialog==='existing'?'Объекты модели':'Внутренние схемы'}><button className="modal-close" onClick={()=>setDialog(null)}>×</button><span className="overline">SERVICE ATLAS</span>
 {dialog==='existing'?<FragmentPicker project={project} view={view} onApply={(ids,links)=>{if(commit(p=>placeFragment(p,view.id,ids,links))){setDiagramSelection(ids.map(id=>'o:'+id));setSelectionState(ids[0]?'o:'+ids[0]:'');setDialog(null);showMessage('Фрагмент размещён на текущей схеме. Можно отменить целиком.');}}}/>:<><h2>{chosenObject?.name}</h2><p>Внутренние представления объекта</p><div className="pick-list">{project.views.filter(v=>v.parentId===chosenObject?.id).map(v=><button key={v.id} onClick={()=>{setDialog(null);navigate(v.id);}}>{v.name}<span>↗</span></button>)}</div><button className="primary full" onClick={createChild}>＋ Создать внутреннюю схему</button></>}
 </section></div>}
 </div></MaterialProvider>;
}
const root=createRoot(document.getElementById('root')!);
const renderEditor=(shared?:SharedDocument)=>root.render(<ReactFlowProvider key={uid()}><WorkspaceProvider><App shared={shared}/></WorkspaceProvider></ReactFlowProvider>);
async function startShared(){
 const params=new URLSearchParams(location.search);
 const id=params.get('project');
 if(!id){root.render(<SharedProjects/>);return;}
 const version=params.get('version');
 if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)||version!==null&&!/^[1-9]\d{0,14}$/.test(version)){
  root.render(<SharedProjects loadError="Ссылка на проект или версию неверна."/>);return;
 }
 root.render(<main className="shared-home"><p role="status">Открываем проект…</p></main>);
 try{
  const [session,document]=await Promise.all([api<{name:string}>('session'),api<ProjectDocument>(`projects/${id}${version?`/versions/${version}`:''}`)]);
  validate(document.project);
  renderEditor({...document,account:session.name,viewedVersion:version?Number(version):undefined});
 }catch(error){
  root.render(<SharedProjects loadError={error instanceof ApiError ? error.message : 'Не удалось открыть проект. Обновите страницу.'}/>);
 }
}
if(sharedBuild){
 window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
 void startShared();
}else renderEditor();



