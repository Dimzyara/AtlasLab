import {forwardRef,useId,useImperativeHandle,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ReactFlow,ConnectionMode,type Connection,type Edge,type ReactFlowProps,type ConnectionLineComponentProps,type XYPosition,type NodeChange} from '@xyflow/react';
import type {CanvasNode} from './graph-types';

export type LayoutPositions=Record<string,XYPosition>;
export type LayoutRoutes=Record<string,XYPosition[]>;
export type DiagramHandle={animateTo:(positions:LayoutPositions,routes:LayoutRoutes,duration:number,onApplied:()=>void)=>Promise<boolean>;cancel:()=>void};
type Props<T extends CanvasNode>=ReactFlowProps<T,Edge>&{viewKey:string;reducedMotion:boolean;planDragEdges:(positions:ReadonlyMap<string,XYPosition>)=>Edge[];expandDrag?:(positions:ReadonlyMap<string,XYPosition>)=>ReadonlyMap<string,XYPosition>};
type Frame<T extends CanvasNode>={nodes:T[];edges:Edge[]};
type Holding={positions:LayoutPositions;viewKey:string;onApplied:()=>void};

const validConnection=({source,target}:Edge|Connection)=>source!==target;

function ConnectionPreview({fromX,fromY,toX,toY}:ConnectionLineComponentProps<CanvasNode>){
 const arrowId=useId();
 const path='M '+fromX+' '+fromY+' L '+toX+' '+toY;
 return <g aria-hidden="true">
  <defs>
   <marker id={arrowId} viewBox="0 0 8 8" refX="8" refY="4" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto">
    <path d="M 0 0 L 8 4 L 0 8 Z" fill="var(--accent)"/>
   </marker>
  </defs>
  <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2} markerEnd={`url(#${arrowId})`}/>
 </g>;
}

// Transient arrangement frames belong to this layer, not to the application/model state.
function Diagram<T extends CanvasNode>(props:Props<T>,ref:React.ForwardedRef<DiagramHandle>){
 const {viewKey,reducedMotion,nodes=[],edges=[],planDragEdges,expandDrag,children,onNodesChange,onNodeDragStart,onNodeDragStop,...rest}=props;
 const latest=useRef({nodes,edges,viewKey,reducedMotion});latest.current={nodes,edges,viewKey,reducedMotion};
 const [frame,setFrame]=useState<Frame<T>|null>(null),frameRef=useRef<Frame<T>|null>(null);
 // Pointer movement changes only this layer. Model validation, history,
 // projection grouping and recovery run once when the gesture is released.
 const drag=useRef<Map<string,XYPosition>|null>(null);
 const [dragPositions,setDragPositions]=useState<Map<string,XYPosition>|null>(null);
 const raf=useRef(0),resolve=useRef<null|((completed:boolean)=>void)>(null),holding=useRef<Holding|null>(null),fitRaf=useRef(0);
 function display(value:Frame<T>|null){frameRef.current=value;setFrame(value);}
 function cancel(){
  if(raf.current)cancelAnimationFrame(raf.current);raf.current=0;
  if(fitRaf.current)cancelAnimationFrame(fitRaf.current);fitRaf.current=0;
  resolve.current?.(false);resolve.current=null;holding.current=null;display(null);
 }
 useImperativeHandle(ref,()=>({cancel,animateTo:(positions,routes,duration,onApplied)=>{
  cancel();
  const base=latest.current;
  const baseNodes=base.nodes.map(node=>({...node,measured:node.measured??{width:node.width??244,height:node.height??162}}));
  const movingEdges=base.edges.map(edge=>({...edge,data:{...edge.data,route:undefined,labelPoint:undefined,labelAnchor:undefined,labelHidden:undefined,crossings:undefined}}));
  const finalEdges=base.edges.map(edge=>({...edge,data:{...edge.data,route:routes[edge.id],labelPoint:undefined,labelAnchor:undefined,labelHidden:undefined,crossings:undefined}}));
  const started=performance.now();
  return new Promise<boolean>(done=>{
   resolve.current=done;
   function tick(now:number){
    if(latest.current.viewKey!==base.viewKey){cancel();return;}
    const progress=latest.current.reducedMotion||duration<=0?1:Math.min(1,(now-started)/duration);
    const amount=1-Math.pow(1-progress,3);
    display({nodes:baseNodes.map(node=>{const target=positions[node.id]||node.position;return {...node,position:{x:node.position.x+(target.x-node.position.x)*amount,y:node.position.y+(target.y-node.position.y)*amount}};}),edges:progress===1?finalEdges:movingEdges});
    if(progress<1)raf.current=requestAnimationFrame(tick);
    else {raf.current=0;holding.current={positions,viewKey:base.viewKey,onApplied};resolve.current=null;done(true);}
   }
   tick(started);
  });
 }}),[]);
 useLayoutEffect(()=>{cancel();drag.current=null;setDragPositions(null);return()=>{
  if(raf.current)cancelAnimationFrame(raf.current);
  if(fitRaf.current)cancelAnimationFrame(fitRaf.current);
  resolve.current?.(false);resolve.current=null;holding.current=null;
 };},[viewKey]);
 useLayoutEffect(()=>{
  const pending=holding.current;
  if(!pending||pending.viewKey!==viewKey)return;
  if(!nodes.every(node=>{const target=pending.positions[node.id];return !target||Math.abs(node.position.x-target.x)<.01&&Math.abs(node.position.y-target.y)<.01;}))return;
  holding.current=null;display(null);
  fitRaf.current=requestAnimationFrame(()=>{fitRaf.current=0;if(latest.current.viewKey===pending.viewKey)pending.onApplied();});
 },[nodes,viewKey]);
 function changes(values:NodeChange<T>[]){
  if(drag.current){const positions=values.filter(value=>value.type==='position'&&value.position);if(positions.length){const next=new Map(drag.current);for(const value of positions)if(value.type==='position'&&value.position)next.set(value.id,value.position);drag.current=next;setDragPositions(next);}}
  const applicable=frameRef.current||drag.current?values.filter(value=>value.type!=='position'):values;
  if(applicable.length)onNodesChange?.(applicable);
 }
 const expanded=dragPositions&&(expandDrag?.(dragPositions)??dragPositions);
 const displayedNodes=expanded?nodes.map(node=>{const position=expanded.get(node.id);return position?{...node,position,dragging:true}:node;}):nodes;
 const displayedEdges=useMemo(()=>expanded?.size?planDragEdges(expanded):edges,[expanded,planDragEdges,edges]);
 return <ReactFlow<T,Edge> {...rest} connectionMode={ConnectionMode.Loose} isValidConnection={validConnection} connectionLineComponent={ConnectionPreview}
  onNodeDragStart={(event,node,dragged)=>{drag.current=new Map();setDragPositions(drag.current);onNodeDragStart?.(event,node,dragged);}}
  onNodeDragStop={(event,node,dragged)=>{const positions=new Map(drag.current||[]);for(const item of dragged?.length?dragged:[node])positions.set(item.id,item.position);drag.current=null;onNodesChange?.([...positions].map(([id,position])=>({id,type:'position',position,dragging:false})));setDragPositions(null);onNodeDragStop?.(event,node,dragged);}}
  nodes={frame?.nodes??displayedNodes} edges={frame?.edges??displayedEdges} onNodesChange={changes}
  nodesDraggable={(props.nodesDraggable??true)&&!frame} nodesConnectable={(props.nodesConnectable??true)&&!frame}
  panOnDrag={frame?false:props.panOnDrag} zoomOnScroll={frame?false:props.zoomOnScroll} zoomOnPinch={frame?false:props.zoomOnPinch} zoomOnDoubleClick={frame?false:props.zoomOnDoubleClick}>
  {children}
 </ReactFlow>;
}
export const DiagramLayer=forwardRef(Diagram) as <T extends CanvasNode>(props:Props<T>&{ref?:React.Ref<DiagramHandle>})=>React.ReactElement;
