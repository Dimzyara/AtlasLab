import {useCallback,useEffect,useId,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import './help-tip.css';

let dismissCurrent:(()=>void)|undefined;
export function HelpTip({label,children}:{label:string;children:ReactNode}){
 const id=useId(),trigger=useRef<HTMLButtonElement>(null),popup=useRef<HTMLDivElement>(null);
 const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined),pinned=useRef(false),suppressFocus=useRef(false);
 const [open,setOpen]=useState(false),[position,setPosition]=useState({left:8,top:8});
 const hide=useCallback(()=>{clearTimeout(timer.current);pinned.current=false;setOpen(false);},[]);
 function show(){clearTimeout(timer.current);if(dismissCurrent&&dismissCurrent!==hide)dismissCurrent();setOpen(true);}
 function leave(){if(!pinned.current){clearTimeout(timer.current);timer.current=setTimeout(hide,140);}}
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 useEffect(()=>{
  if(!open)return;
  dismissCurrent=hide;
  function outside(event:PointerEvent){const node=event.target as Node;if(!trigger.current?.contains(node)&&!popup.current?.contains(node))hide();}
  function escape(event:KeyboardEvent){if(event.key==='Escape'){event.preventDefault();event.stopPropagation();hide();suppressFocus.current=true;trigger.current?.focus({preventScroll:true});suppressFocus.current=false;}}
  document.addEventListener('pointerdown',outside,true);window.addEventListener('keydown',escape,true);window.addEventListener('resize',hide);window.addEventListener('scroll',hide,true);window.addEventListener('blur',hide);
  return()=>{if(dismissCurrent===hide)dismissCurrent=undefined;document.removeEventListener('pointerdown',outside,true);window.removeEventListener('keydown',escape,true);window.removeEventListener('resize',hide);window.removeEventListener('scroll',hide,true);window.removeEventListener('blur',hide);};
 },[open]);
 useLayoutEffect(()=>{
  if(!open||!trigger.current||!popup.current)return;
  const anchor=trigger.current.getBoundingClientRect(),box=popup.current.getBoundingClientRect();
  const left=Math.max(8,Math.min(innerWidth-box.width-8,anchor.right-box.width));
  const top=anchor.bottom+8+box.height<=innerHeight-8?anchor.bottom+8:Math.max(8,anchor.top-box.height-8);
  setPosition({left,top});
 },[open,children]);
 return <><button ref={trigger} className="help-tip-trigger" type="button" aria-label={`Подсказка: ${label}`} aria-describedby={open?id:undefined} aria-expanded={open} onMouseEnter={()=>{clearTimeout(timer.current);timer.current=setTimeout(show,300);}} onMouseLeave={leave} onFocus={()=>{if(!suppressFocus.current)show();}} onBlur={()=>{if(!pinned.current)hide();}} onClick={event=>{event.preventDefault();event.stopPropagation();if(pinned.current){hide();}else{pinned.current=true;show();}}}>
  <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="7.4"/><path d="M7.8 7.5a2.3 2.3 0 0 1 4.5.6c0 1.7-2.3 1.9-2.3 3.3M10 14h.01"/></svg>
 </button>{open&&createPortal(<div ref={popup} id={id} role="tooltip" className="help-tip-popup" style={position} onMouseEnter={()=>clearTimeout(timer.current)} onMouseLeave={leave}>{children}</div>,trigger.current?.closest('.app')??document.body)}</>;
}

export function HelpCaption({label,help,htmlFor}:{label:string;help:ReactNode;htmlFor?:string}){
 return <span className="help-caption">{htmlFor?<label htmlFor={htmlFor}>{label}</label>:<span>{label}</span>}<HelpTip label={label}>{help}</HelpTip></span>;
}
