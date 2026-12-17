import {useEffect,useRef,useState,type CSSProperties,type PointerEvent} from 'react';
import {useReactFlow,type NodeProps} from '@xyflow/react';
import {figureNames,type CanvasPaint,type EdgeStyle,type Figure,type FigureKind,type Kind,type StrokeStyle} from './domain';
import {figurePath,dashPattern,isLine} from './canvas-geometry';
import type {FigureNode} from './graph-types';
import {families,profiles,typeInfo} from './model-catalog';
import {Icon} from './Icons';
import './canvas-figures.css';

export const libraryMime='application/x-service-atlas-element';
export type LibraryItem={id:string;name:string;kind?:FigureKind;objectKind?:Kind;icon?:string};
const baseSymbols:Record<FigureKind,string>={rectangle:'□',rounded:'▢',ellipse:'○',diamond:'◇',line:'─',arrow:'→',text:'T',area:'▧'};
export const libraryItems:LibraryItem[]=[
 ...(Object.keys(figureNames) as FigureKind[]).map(kind=>({id:'figure:'+kind,name:figureNames[kind],kind})),
 ...profiles.map(profile=>({id:'object:'+profile.id,name:profile.name,objectKind:profile.kind,icon:profile.icon})),
];

export function ElementLibrary({disabled,onAdd,onExisting}:{disabled:boolean;onAdd:(item:LibraryItem)=>void;onExisting:()=>void}){
 const [query,setQuery]=useState('');
 const filter=query.trim().toLocaleLowerCase();
 const matches=libraryItems.filter(item=>item.name.toLocaleLowerCase().includes(filter));
 const categories=[{title:'Области',items:matches.filter(item=>item.kind==='area'),expanded:true},
  {title:'Фигуры',items:matches.filter(item=>item.kind&&item.kind!=='area'),expanded:true},
  ...Object.entries(families).map(([key,title])=>({title,items:matches.filter(item=>item.objectKind&&typeInfo[item.objectKind].family===key),expanded:false}))];
 return <aside className="inspector element-library" id="library-panel" aria-label="Библиотека элементов">
  <div className="inspector-body">
   <input className="library-search" aria-label="Поиск элементов" placeholder="Найти элемент…" value={query} onChange={e=>setQuery(e.target.value)}/>
   {categories.map(({title,items,expanded})=>
    items.length>0&&<details key={title} open={expanded||!!filter}><summary>{title}</summary>
     <div className="library-grid">{items.map(item=><button key={item.id} type="button" disabled={disabled} draggable={!disabled}
      onDragStart={event=>{event.dataTransfer.setData(libraryMime,item.id);event.dataTransfer.effectAllowed='copy';}}
      title={item.name} onClick={()=>onAdd(item)}>
      {item.kind?<span className="library-glyph" aria-hidden="true">{baseSymbols[item.kind]}</span>:<Icon name={item.icon||'layers'}/>}
      <span>{item.name}</span>
     </button>)}</div>
    </details>)}
   {!matches.length&&<p role="status">Элементы не найдены</p>}
   <button className="full library-existing" disabled={disabled} onClick={onExisting}>Взять из модели</button>
  </div>
 </aside>;
}

export function FigureCard({data,selected,draggable}:NodeProps<FigureNode>){
 const {figure,resize}=data;
 const flow=useReactFlow();
 const drag=useRef<{pointer:number;x:number;y:number;zoom:number}|null>(null);
 const [preview,setPreview]=useState<{width:number;height:number}|null>(null);
 const resizing=preview!==null;
 const cancel=()=>{drag.current=null;setPreview(null);};
 useEffect(()=>{
  if(!resizing)return;
  const key=(event:KeyboardEvent)=>{if(event.key==='Escape'&&drag.current){event.preventDefault();event.stopPropagation();cancel();}};
  window.addEventListener('keydown',key,true);window.addEventListener('blur',cancel);
  return()=>{window.removeEventListener('keydown',key,true);window.removeEventListener('blur',cancel);};
 },[resizing]);
 const f={...figure,...preview},line=isLine(f.kind),textOnly=f.kind==='text',area=f.kind==='area';
 const {paint}=f;
 const size=(event:PointerEvent)=>{
  const start=drag.current!;
  const clamp=(n:number)=>Math.min(12000,Math.max(16,Math.round(n)));
  return {width:clamp(figure.width+(event.clientX-start.x)/start.zoom),height:clamp(figure.height+(event.clientY-start.y)/start.zoom)};
 };
 const style={width:f.width,height:f.height,'--figure-text':paint.textColor,textAlign:paint.align||(area||textOnly?'left':'center')} as CSSProperties;
 const lineTransform=line?`rotate(${f.angle||0} ${f.width/2} ${f.height/2})`:undefined;
 const path=figurePath(f),stroke=paint.stroke||'var(--node-border)';
 return <div className={`canvas-figure ${area?'canvas-area':''} ${f.behind?'canvas-behind':''} ${f.locked?'canvas-locked':''} ${selected?'canvas-figure-selected':''}`} style={style}>
  {!textOnly&&<svg width={f.width} height={f.height} aria-hidden="true" className="figure-outline">
   <g transform={lineTransform}>
    {line&&<path className="figure-hit-line" d={path} fill="none" stroke="transparent" strokeWidth="14"/>}
    <path className="figure-shape" d={path} fill={line?'none':paint.fill||'none'} fillOpacity={paint.opacity??1} stroke={stroke} strokeWidth={paint.strokeWidth??1} strokeDasharray={dashPattern(paint.strokeStyle)}/>
    {f.kind==='arrow'&&<path d={`M ${f.width-6} ${f.height/2} l -10 -5 v 10 Z`} fill={stroke}/>}
   </g>
  </svg>}
  {f.text&&<div className="figure-caption" title={f.text}>{f.text}</div>}
  {selected&&draggable&&!f.locked&&<button className="figure-resize nodrag nopan" aria-label="Изменить размер фигуры" title="Потяните за угол или используйте стрелки" onPointerDown={e=>{
   if(e.button!==0)return;e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);drag.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,zoom:flow.getZoom()};setPreview({width:figure.width,height:figure.height});
  }} onPointerMove={e=>{if(drag.current?.pointer===e.pointerId)setPreview(size(e));}} onPointerUp={e=>{
   if(drag.current?.pointer!==e.pointerId)return;const next=size(e);cancel();if(next.width!==figure.width||next.height!==figure.height)resize({...figure,...next});
  }} onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={e=>{
   const x=e.key==='ArrowRight'?8:e.key==='ArrowLeft'?-8:0,y=e.key==='ArrowDown'?8:e.key==='ArrowUp'?-8:0;
   if(x||y){e.preventDefault();e.stopPropagation();resize({...figure,width:Math.min(12000,Math.max(16,figure.width+x)),height:Math.min(12000,Math.max(16,figure.height+y))});}
  }}/>}
 </div>;
}

export function canvasPaintStyle(paint?:CanvasPaint):CSSProperties|undefined {
 if(!paint)return undefined;
 return {'--card-fill':paint.fill,'--card-fill-percent':paint.opacity===undefined?undefined:paint.opacity*100+'%',
  '--card-border':paint.stroke,'--card-border-width':paint.strokeWidth===undefined?undefined:paint.strokeWidth+'px',
  '--card-border-style':paint.strokeStyle,'--card-radius':paint.radius===undefined?undefined:paint.radius+'px',
  '--card-text':paint.textColor,'--card-align':paint.align,'--card-label-align':paint.align==='left'?'start':paint.align==='right'?'end':paint.align} as CSSProperties;
}

function NumberControl({label,value,min,max,step=1,onChange}:{label:string;value?:number;min:number;max:number;step?:number;onChange:(value:number)=>void}){
 return <label>{label}<input key={String(value)} type="number" defaultValue={value??''} placeholder={value===undefined?'Разные значения':undefined} min={min} max={max} step={step}
  onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur();}if(event.key==='Escape'){event.currentTarget.value=value===undefined?'':String(value);event.currentTarget.blur();}}}
  onBlur={event=>{const {valueAsNumber:n}=event.currentTarget;if(Number.isFinite(n)){const next=Math.min(max,Math.max(min,n));event.currentTarget.value=String(next);if(next!==value)onChange(next);}else event.currentTarget.value=value===undefined?'':String(value);}}/></label>;
}
const common=<T,>(values:T[]):T|undefined=>values.every(v=>v===values[0])?values[0]:undefined;
function ColorControl({label,values,onChange}:{label:string;values:(string|undefined)[];onChange:(value:string)=>void}){
 const value=common(values);
 const caption=value||(values.some(Boolean)?'Разные значения':'По умолчанию');
 return <label>{label}<span className="canvas-color"><input type="color" aria-label={label} value={value||'#7296bd'} onChange={e=>onChange(e.target.value)}/>{caption}</span></label>;
}
function StrokeControl({value,onChange}:{value?:StrokeStyle;onChange:(value:StrokeStyle)=>void}){
 return <label>Стиль линии<select value={value||''} onChange={e=>onChange(e.target.value as StrokeStyle)}><option value="" disabled>Разные значения</option><option value="solid">Сплошная</option><option value="dashed">Штриховая</option><option value="dotted">Точечная</option></select></label>;
}

export function PaintControls({paints,fill,round,text,stroke,onChange,onReset}:{paints:CanvasPaint[];fill:boolean;round:boolean;text:boolean;stroke:boolean;onChange:(paint:CanvasPaint)=>void;onReset?:()=>void}){
 const opacity=common(paints.map(p=>p.opacity??1));
 return <div className="canvas-fields-grid">
  {fill&&<><ColorControl label="Заливка" values={paints.map(p=>p.fill)} onChange={fill=>onChange({fill})}/><NumberControl label="Непрозрачность заливки, %" value={opacity===undefined?undefined:Math.round(opacity*100)} min={0} max={100} onChange={v=>onChange({opacity:v/100})}/></>}
  {stroke&&<><ColorControl label="Цвет линии" values={paints.map(p=>p.stroke)} onChange={stroke=>onChange({stroke})}/>
  <NumberControl label="Толщина линии" value={common(paints.map(p=>p.strokeWidth??1))} min={0} max={16} step={.5} onChange={strokeWidth=>onChange({strokeWidth})}/>
  <StrokeControl value={common(paints.map(p=>p.strokeStyle||'solid'))} onChange={strokeStyle=>onChange({strokeStyle})}/></>}
  {round&&<NumberControl label="Скругление" value={common(paints.map(p=>p.radius??0))} min={0} max={160} onChange={radius=>onChange({radius})}/>}
  {text&&<><ColorControl label="Цвет текста" values={paints.map(p=>p.textColor)} onChange={textColor=>onChange({textColor})}/><label>Выравнивание<select value={common(paints.map(p=>p.align||'center'))||''} onChange={e=>onChange({align:e.target.value as CanvasPaint['align']})}><option value="" disabled>Разные значения</option><option value="left">Слева</option><option value="center">По центру</option><option value="right">Справа</option></select></label></>}
  {onReset&&<button className="canvas-field-wide" onClick={onReset}>Вернуть оформление Atlas</button>}
 </div>;
}

export function FigureGeometry({figure,onChange}:{figure:Figure;onChange:(change:Partial<Figure>)=>void}){
 const f=figure;
 return <div className="canvas-fields-grid">
  <label className="canvas-field-wide">Подпись<textarea key={f.text} defaultValue={f.text} maxLength={2000} rows={2} onBlur={e=>{if(e.target.value!==f.text)onChange({text:e.target.value});}}/></label>
  <NumberControl label="X" value={Math.round(f.x)} min={-1000000} max={1000000} onChange={x=>onChange({x})}/><NumberControl label="Y" value={Math.round(f.y)} min={-1000000} max={1000000} onChange={y=>onChange({y})}/>
  <NumberControl label="Ширина" value={Math.round(f.width)} min={16} max={12000} onChange={width=>onChange({width})}/><NumberControl label="Высота" value={Math.round(f.height)} min={16} max={12000} onChange={height=>onChange({height})}/>
  {isLine(f.kind)&&<NumberControl label="Поворот, °" value={f.angle||0} min={-360} max={360} onChange={angle=>onChange({angle})}/>}
 </div>;
}

export function EdgePaintControls({styles,onChange}:{styles:EdgeStyle[];onChange:(style:Partial<EdgeStyle>)=>void}){
 const opacity=common(styles.map(s=>s.opacity??1));
 return <div className="canvas-fields-grid">
  {styles.length===1&&<label className="canvas-field-wide">Подпись на этой схеме<input key={styles[0].labelText} defaultValue={styles[0].labelText||''} placeholder="Название связи в модели" maxLength={200} onBlur={e=>{const labelText=e.target.value.trim()||undefined;if(labelText!==styles[0].labelText)onChange({labelText});}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}}/></label>}
  <ColorControl label="Цвет линии" values={styles.map(s=>s.color)} onChange={color=>onChange({color})}/>
  <NumberControl label="Толщина линии" value={common(styles.map(s=>s.width??1.5))} min={.5} max={16} step={.5} onChange={width=>onChange({width})}/>
  <StrokeControl value={common(styles.map(s=>s.strokeStyle||'solid'))} onChange={strokeStyle=>onChange({strokeStyle})}/>
  <NumberControl label="Непрозрачность, %" value={opacity===undefined?undefined:Math.round(opacity*100)} min={0} max={100} onChange={n=>onChange({opacity:n/100})}/>
  <ColorControl label="Цвет подписи" values={styles.map(s=>s.labelColor)} onChange={labelColor=>onChange({labelColor})}/>
  <label>Наконечник<select value={common(styles.map(s=>s.arrows||'end'))||''} onChange={e=>onChange({arrows:e.target.value as EdgeStyle['arrows']})}><option value="" disabled>Разные значения</option><option value="end">В конце</option><option value="start">В начале</option><option value="both">С обоих концов</option><option value="none">Без наконечников</option></select></label>
  <button className="canvas-field-wide" onClick={()=>onChange({color:undefined,width:undefined,strokeStyle:undefined,opacity:undefined,labelColor:undefined,labelText:undefined,arrows:undefined})}>Вернуть оформление Atlas</button>
 </div>;
}
