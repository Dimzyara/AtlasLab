import {profileFor,objectTypeLabel} from './model-catalog';
import {memo,useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties} from 'react';
import {Handle,Position,useUpdateNodeInternals,type NodeProps} from '@xyflow/react';
import {certaintyLabels,kinds,type Side} from './domain';
import type {CardNode} from './graph-types';
import {Icon} from './Icons';
import {symbolPorts,symbolMarkup,symbolPalette} from './object-visuals';
import {canvasPaintStyle} from './CanvasFigures';
const positions:Record<Side,Position>={left:Position.Left,right:Position.Right,top:Position.Top,bottom:Position.Bottom};
export const SymbolNode=memo(function SymbolNode({data,selected}:NodeProps<CardNode>){
 const root=useRef<HTMLDivElement>(null),[inView,setInView]=useState(false),object=data.object,palette=symbolPalette[object.kind];
 const profile=object.properties?.profile;
 const markup=useMemo(()=>({__html:symbolMarkup(object.kind,true,profile)}),[object.kind,profile]);
 const updateNodeInternals=useUpdateNodeInternals();
 const previousKind=useRef(object.kind);
 // React Flow measures newly mounted nodes itself. Only a changed silhouette
 // needs an explicit port refresh; doing it for every initial node repeats layout.
 useLayoutEffect(()=>{if(previousKind.current!==object.kind){previousKind.current=object.kind;updateNodeInternals(object.id);}},[object.id,object.kind,updateNodeInternals]);
 useEffect(()=>{const element=root.current;if(!element)return;const observer=new IntersectionObserver(entries=>setInView(entries.some(entry=>entry.isIntersecting)),{rootMargin:'80px'});observer.observe(element);return()=>observer.disconnect();},[]);
 const handles=symbolPorts(object.kind).map(port=><Handle key={port.id} id={port.id} type="source" position={positions[port.side]} title="Точка подключения" style={{left:port.x,top:port.y,right:'auto',bottom:'auto',transform:'translate(-50%,-50%)'}}/>);
 const nested=data.children||data.viewCount||0;
 return <div ref={root} data-in-view={inView} className={`symbol-node kind-${object.kind} ${selected?'chosen':''} ${data.active?'symbol-active':''} ${data.dim?'symbol-muted':''} ${data.appearing?'symbol-new':''}${data.linkEnd?' symbol-link-end':''}${data.paint?' canvas-painted':''}`} style={{...data.material,...canvasPaintStyle(data.paint),'--type-light':palette.light,'--type-dark':palette.dark,'--neon-color':palette.neon} as CSSProperties}>
  <svg className="symbol-figure" viewBox="0 0 120 96" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={markup}/>
  <strong className="symbol-name" title={object.name}>{object.name}</strong>{typeof data.autoLabel==='string'?<span className="atlas-assessment" data-level={data.impactLevel} title={data.autoLabel}>{data.autoLabel}</span>:<><span className="symbol-type"><Icon name={profileFor(object.kind,profile).icon}/>{objectTypeLabel(object)}</span><span className="symbol-summary" title={object.summary}>{object.summary}</span></>}
  {object.certainty!=='confirmed'&&<span className={`symbol-certainty ${object.certainty}`} title={certaintyLabels[object.certainty]} aria-label={certaintyLabels[object.certainty]}>{object.certainty==='hypothesis'?'?':'…'}</span>}
  {data.locked&&<span className="symbol-lock" title="Объект закреплён на этой схеме">Закреплено</span>}
  <button className={`nodrag nopan symbol-inside ${nested?'has-contents':''}`} aria-label={`Открыть внутри: ${object.name}`} title={nested?`${data.children} объектов · ${data.viewCount||0} внутренних схем`:'Открыть или создать внутреннюю схему'} onClick={event=>{event.stopPropagation();data.enter(object.id);}}><Icon name={nested?'layers':'chevron'}/>{nested>0&&<span>{nested}</span>}</button>
  {handles}
 </div>;
});
