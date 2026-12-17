import {useEffect,useLayoutEffect,useRef,useState,useId,type KeyboardEvent} from 'react';
import {createPortal} from 'react-dom';
import {Icon} from './Icons';
const options=[{value:'all',label:'Вся модель'},{value:'confirmed',label:'Подтверждено'},{value:'hypothesis',label:'Гипотезы'},{value:'unknown',label:'Не установлено'}];
export function CertaintyFilter({value,onChange}:{value:string;onChange:(value:string)=>void}){
 const [open,setOpen]=useState(false),[active,setActive]=useState(0),[position,setPosition]=useState({left:0,top:0,width:168});
 const button=useRef<HTMLButtonElement>(null),list=useRef<HTMLDivElement>(null),id=useId();
 function close(focus=false){setOpen(false);if(focus)button.current?.focus();}
 function choose(index:number){onChange(options[index].value);close(true);}
 useLayoutEffect(()=>{
  if(!open)return;
  const rect=button.current!.getBoundingClientRect(),width=Math.min(Math.max(168,rect.width),innerWidth-16),height=144;
  setPosition({left:Math.max(8,Math.min(innerWidth-width-8,rect.right-width)),top:rect.bottom+height+8<innerHeight?rect.bottom+6:Math.max(8,rect.top-height-6),width});
  list.current?.focus();
 },[open]);
 useEffect(()=>{
  if(!open)return;
  const outside=(event:Event)=>{const node=event.target as Node;if(!button.current?.contains(node)&&!list.current?.contains(node))close();};
  const resize=()=>close();
  document.addEventListener('pointerdown',outside,true);document.addEventListener('focusin',outside,true);window.addEventListener('resize',resize);
  return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('focusin',outside,true);window.removeEventListener('resize',resize);};
 },[open]);
 function key(event:KeyboardEvent){
  if(['ArrowDown','ArrowUp','Home','End','Enter',' ','Escape'].includes(event.key)){event.preventDefault();event.stopPropagation();}
  if(event.key==='ArrowDown')setActive(index=>(index+1)%options.length);
  if(event.key==='ArrowUp')setActive(index=>(index+options.length-1)%options.length);
  if(event.key==='Home')setActive(0);if(event.key==='End')setActive(options.length-1);
  if(event.key==='Enter'||event.key===' ')choose(active);
  if(event.key==='Escape')close(true);if(event.key==='Tab')close(true);
 }
 const host=button.current?.closest('.app');
 return <><button ref={button} className="certainty-filter" aria-label={`Фильтр достоверности: ${options.find(option=>option.value===value)?.label}`} aria-haspopup="listbox" aria-expanded={open} aria-controls={open?id:undefined} onClick={()=>{setActive(Math.max(0,options.findIndex(option=>option.value===value)));setOpen(!open);}} onKeyDown={event=>{if(!open&&(event.key==='ArrowDown'||event.key==='ArrowUp')){event.preventDefault();setActive(Math.max(0,options.findIndex(option=>option.value===value)));setOpen(true);}}}><span>{options.find(option=>option.value===value)?.label}</span><Icon name="chevron"/></button>
 {open&&host&&createPortal(<div ref={list} id={id} className="certainty-popup" role="listbox" aria-label="Фильтр достоверности" tabIndex={-1} aria-activedescendant={`${id}-${active}`} style={position} onKeyDown={key}>{options.map((option,index)=><div id={`${id}-${index}`} key={option.value} role="option" aria-selected={value===option.value} className={active===index?'highlighted':''} onMouseEnter={()=>setActive(index)} onPointerDown={event=>event.preventDefault()} onClick={()=>choose(index)}><span>{option.label}</span>{value===option.value&&<span aria-hidden="true">✓</span>}</div>)}</div>,host)}</>;
}
