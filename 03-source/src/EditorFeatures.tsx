import {commandLetter} from './keyboard-shortcuts';
import {notationLabels} from './process-model';
import type {Notation} from './domain';
import {profiles,profileFor,fieldLabels} from './model-catalog';
import {viewPurposeLabels,type ViewPurpose} from './domain';
import {relationContext} from './large-model';
import {useEffect,useId,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {kinds,certaintyLabels,type Project,type View,type ObjectModel,type Relation,type Kind,type Certainty} from './domain';
import {Icon} from './Icons';
import {HelpTip} from './HelpTip';
import './editor-features.css';

export function EditorDialog({title,onClose,children,hideClose=false}:{title:string;onClose:()=>void;children:ReactNode;hideClose?:boolean}){
 const ref=useRef<HTMLElement>(null),id=useId();
 useEffect(()=>{const previous=document.activeElement as HTMLElement|null;const initial=ref.current?.querySelector<HTMLElement>('[data-dialog-focus]')??ref.current?.querySelector<HTMLElement>('input,button');initial?.focus();return()=>{if(previous?.isConnected)previous.focus({preventScroll:true});};},[]);
 return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section className="modal editor-dialog" ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} onKeyDown={e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();}
  if(['s','o','n'].includes(commandLetter(e))){e.preventDefault();e.stopPropagation();}
  if(e.key==='Tab'){const items=Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input,select,textarea,[tabindex="0"]')??[]).filter(n=>n.getClientRects().length&&n.tabIndex>=0);if(!items.length)return;const first=items[0],last=items.at(-1)!;if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}
 }}><div className="editor-dialog-heading"><h2 id={id}>{title}</h2>{!hideClose&&<button className="icon-button" onClick={onClose} aria-label="Закрыть"><Icon name="close"/></button>}</div>{children}</section></div>;
}
function ViewRow({view,onOpen,onRename,onCopy,onDelete,onPurpose,last}:{view:View;onPurpose:(purpose?:ViewPurpose)=>void;onOpen:()=>void;onRename:(name:string)=>void;onCopy:()=>void;onDelete:()=>void;last:boolean}){
 const [name,setName]=useState(view.name);useEffect(()=>setName(view.name),[view.name]);
 return <div className="view-manager-row"><form onSubmit={e=>{e.preventDefault();if(name.trim())onRename(name.trim());}}><input aria-label={`Название схемы ${view.name}`} value={name} onChange={e=>setName(e.target.value)}/><button type="submit" disabled={!name.trim()||name.trim()===view.name} title="Применить название" aria-label={`Переименовать схему ${view.name}`}><Icon name="save"/></button></form><span className="notation-badge">{notationLabels[view.notation||'architecture']}</span><label className="scheme-purpose">Назначение<select aria-label={'Назначение схемы '+view.name} value={view.purpose||''} onChange={e=>onPurpose((e.target.value||undefined) as ViewPurpose|undefined)}><option value="">Не установлено</option>{Object.entries(viewPurposeLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><div className="view-manager-actions"><button onClick={onOpen}>Открыть</button><button onClick={onCopy}>Копия</button><button className="danger-quiet" disabled={last} onClick={onDelete}>Удалить</button></div></div>;
}
export function NewProjectDialog({currentName,dirty,onClose,onCreate}:{currentName:string;dirty:boolean;onClose:()=>void;onCreate:(name:string,saveCurrent:boolean)=>Promise<boolean>}){
 const [name,setName]=useState('Новый проект');
 const [creating,setCreating]=useState(false);
 const [error,setError]=useState('');
 async function create(saveCurrent:boolean){
  if(creating||!name.trim())return;
  setCreating(true);
  setError('');
  try{if(await onCreate(name.trim(),saveCurrent))onClose();}
  catch(e){setError((e as Error).message);}
  finally{setCreating(false);}
 }
 return <EditorDialog title="Новый проект" onClose={()=>{if(!creating)onClose();}}>
  <form onSubmit={e=>{e.preventDefault();void create(dirty);}}>
   <label>Название проекта<input data-dialog-focus value={name} onFocus={e=>e.target.select()} onChange={e=>setName(e.target.value)} readOnly={creating}/></label>
   {dirty&&<p>В проекте «{currentName}» есть несохранённые изменения.</p>}
   {error&&<p className="editor-error" role="alert">{error}</p>}
   <div className="editor-dialog-actions">
    <button type="button" disabled={creating} onClick={onClose}>Отмена</button>
    {dirty&&<button type="button" disabled={creating||!name.trim()} onClick={()=>void create(false)}>Создать без сохранения</button>}
    <button className="primary" type="submit" disabled={creating||!name.trim()}>{dirty?'Сохранить и создать':'Создать проект'}</button>
   </div>
  </form>
 </EditorDialog>;
}

export function ProjectManager({project,onClose,onRename,onNew,onCreateView,onPurposeView,onRenameView,onCopyView,onDeleteView,onOpenView}:{project:Project;onClose:()=>void;onRename:(name:string)=>void;onNew:()=>void;onCreateView:(name:string,parent?:string,purpose?:ViewPurpose,notation?:Notation)=>void;onPurposeView:(id:string,purpose?:ViewPurpose)=>void;onRenameView:(id:string,name:string)=>void;onCopyView:(id:string)=>void;onDeleteView:(id:string)=>void;onOpenView:(id:string)=>void}){
 const [name,setName]=useState(project.name),[viewName,setViewName]=useState(''),[parent,setParent]=useState(''),[purpose,setPurpose]=useState<ViewPurpose|''>(''),[notation,setNotation]=useState<Notation>('architecture'),[remove,setRemove]=useState<string|null>(null);
 useEffect(()=>setName(project.name),[project.name]);
 if(remove){const view=project.views.find(v=>v.id===remove);const removed=new Set(project.scenarios.filter(s=>s.viewId===remove).map(s=>s.id));const calls=(steps:import('./domain').Step[]):boolean=>steps.some(s=>!!s.scenarioId&&removed.has(s.scenarioId)||s.paths?.some(p=>calls(p.steps)));const references=project.scenarios.filter(s=>s.viewId!==remove&&calls(s.steps));return <EditorDialog title="Удалить схему?" onClose={()=>setRemove(null)}><p>«{view?.name}»: будут удалены только эта схема и её сценарии ({project.scenarios.filter(s=>s.viewId===remove).length}). Общие объекты, связи и внутренние схемы сохранятся.</p>{!!references.length&&<p role="alert" className="editor-error">Сначала измените переходы из сценариев: {references.map(s=>s.name).join(', ')}. Удаление пока недоступно.</p>}<div className="editor-dialog-actions"><button onClick={()=>setRemove(null)}>Отмена</button><button className="danger-action" disabled={references.length>0} onClick={()=>{onDeleteView(remove);setRemove(null);}}>Удалить схему</button></div></EditorDialog>;}
 return <EditorDialog title="Проект и схемы" onClose={onClose}>
  <div className="editor-section-title"><h3>Текущий проект</h3></div>
  <form className="editor-inline-form" onSubmit={e=>{e.preventDefault();if(name.trim())onRename(name.trim());}}><label>Название проекта<input value={name} onChange={e=>setName(e.target.value)}/></label><button type="submit" disabled={!name.trim()||name.trim()===project.name}>Применить</button></form>
  <div className="editor-section-title"><h3>Существующие схемы</h3><HelpTip label="Копирование и удаление схем">Копия схемы использует те же объекты и связи. Сценарии копируются отдельно. Удаление схемы не удаляет объекты модели; его можно отменить.</HelpTip></div>
  <div className="view-manager-list">{project.views.map(v=><ViewRow key={v.id} view={v} onPurpose={purpose=>onPurposeView(v.id,purpose)} last={project.views.length===1} onOpen={()=>onOpenView(v.id)} onRename={name=>onRenameView(v.id,name)} onCopy={()=>onCopyView(v.id)} onDelete={()=>setRemove(v.id)}/>)}</div>
  <div className="editor-section-title"><h3>Новая схема</h3></div>
  <form className="new-view-form" onSubmit={e=>{e.preventDefault();if(!viewName.trim())return;onCreateView(viewName.trim(),parent||undefined,purpose||undefined,notation);setViewName('');}}><div className="notation-picker" role="radiogroup" aria-label="Нотация новой схемы">{Object.entries(notationLabels).map(([id,label])=><button type="button" role="radio" aria-checked={notation===id} key={id} onClick={()=>setNotation(id as Notation)}><Icon name={id==='architecture'?'layers':id==='bpmn'?'flow':'activity'}/>{label}</button>)}</div><label>Название схемы<input value={viewName} onChange={e=>setViewName(e.target.value)} placeholder="Название"/></label><label>Расположение<select value={parent} onChange={e=>setParent(e.target.value)}><option value="">Общая схема проекта</option>{project.objects.map(o=><option key={o.id} value={o.id}>Внутри: {o.name}</option>)}</select></label><label>Назначение<select aria-label="Назначение новой схемы" value={purpose} onChange={e=>setPurpose(e.target.value as ViewPurpose|'')}><option value="">Не установлено</option>{Object.entries(viewPurposeLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label><button className="primary" type="submit" disabled={!viewName.trim()}>Создать схему</button></form>
  <div className="editor-dialog-actions"><button onClick={onNew}>Новый проект</button></div>
 </EditorDialog>;
}
export function LinkChooser({project,from,to,onClose,onCreate,onExisting}:{project:Project;from:string;to:string;onClose:()=>void;onCreate:(name:string)=>void;onExisting:(id:string)=>void}){
 const [name,setName]=useState(''),existing=project.relations.filter(r=>r.from===from&&r.to===to);
 return <EditorDialog title="Связать объекты" onClose={onClose}><p>{project.objects.find(o=>o.id===from)?.name} → {project.objects.find(o=>o.id===to)?.name}</p>{!!existing.length&&<><h3>Использовать существующую связь</h3><div className="pick-list">{existing.map(r=><button key={r.id} onClick={()=>onExisting(r.id)}><span>{r.name}<small>{[relationContext(project,r).channel||'Протокол не указан',relationContext(project,r).endpoint].filter(Boolean).join(' · ')}</small></span><span>↗</span></button>)}</div></>}<form onSubmit={e=>{e.preventDefault();if(name.trim())onCreate(name.trim());}}><label>Новая связь<input value={name} onChange={e=>setName(e.target.value)} placeholder="Например, получает результат по HTTPS"/></label><button className="primary full" type="submit" disabled={!name.trim()}>Создать отдельную связь</button></form></EditorDialog>;
}
const relationFields=[['protocol','Протокол'],['port','Порт'],['endpoint','Endpoint / путь'],['interaction','Способ обмена'],['condition','Условие вызова'],['source','Источник подтверждения']] as const;
export function PropertyFields({value={},onChange,relation=false,kind='app',hideProfile=false,boundHost=false}:{value?:Record<string,string>;onChange:(v:Record<string,string>)=>void;relation?:boolean;kind?:Kind;hideProfile?:boolean;boundHost?:boolean}){
 const profile=profileFor(kind,value.profile),base=relation?relationFields.map(([key,label])=>[key,label]):profile.fields.filter(key=>!boundHost||key!=='address').map(key=>[key,fieldLabels[key]||key]),keys=new Set(base.map(([key])=>key)),extra=Object.keys(value).filter(key=>key!=='profile'&&!keys.has(key)),fields=[...base,...extra.map(key=>[key,fieldLabels[key]||key])];
 return <details className="extended-properties"><summary>{relation?'Параметры взаимодействия':'Дополнительные свойства'}</summary>{!relation&&!hideProfile&&<label>Назначение объекта<select value={value.profile||profile.id} onChange={e=>onChange({...value,profile:e.target.value})}>{value.profile&&!profiles.some(p=>p.id===value.profile&&p.kind===kind)&&<option value={value.profile}>Сохранённый профиль: {value.profile}</option>}{profiles.filter(p=>p.kind===kind).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}{fields.map(([key,label])=><label key={key}>{label}{relation&&key==='interaction'?<select value={value[key]||''} onChange={e=>onChange({...value,[key]:e.target.value})}><option value="">Не установлено</option><option value="sync">Синхронный</option><option value="async">Асинхронный</option></select>:<input readOnly={boundHost&&key==='address'} title={boundHost&&key==='address'?'Ранее указанное значение. Актуальный адрес — в привязанном узле.':undefined} value={value[key]||''} onChange={e=>onChange({...value,[key]:e.target.value})}/>}</label>)}</details>;
}
export type MenuItem={label:string;run:()=>void;disabled?:boolean;danger?:boolean};
export function ContextMenu({x,y,items,onClose}:{x:number;y:number;items:MenuItem[];onClose:()=>void}){
 const menu=useRef<HTMLDivElement>(null),[position,setPosition]=useState({left:x,top:y});
 useLayoutEffect(()=>{const r=menu.current!.getBoundingClientRect();setPosition({left:Math.max(8,Math.min(x,innerWidth-r.width-8)),top:Math.max(8,Math.min(y,innerHeight-r.height-8))});menu.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();},[]);
 useEffect(()=>{const close=(e:Event)=>{if(!menu.current?.contains(e.target as Node))onClose();};document.addEventListener('pointerdown',close,true);window.addEventListener('resize',onClose);window.addEventListener('scroll',onClose,true);return()=>{document.removeEventListener('pointerdown',close,true);window.removeEventListener('resize',onClose);window.removeEventListener('scroll',onClose,true);};},[onClose]);
 return createPortal(<div ref={menu} className="editor-context-menu" role="menu" aria-label="Действия со схемой" style={position} onKeyDown={e=>{const buttons=Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')??[]),index=buttons.indexOf(document.activeElement as HTMLButtonElement);if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(e.key==='ArrowDown'?1:buttons.length-1))%buttons.length;buttons[next]?.focus();}if(e.key==='Escape'||e.key==='Tab'){e.preventDefault();e.stopPropagation();onClose();document.querySelector<HTMLElement>('.canvas')?.focus();}}}>{items.map((item,i)=><button key={i} role="menuitem" disabled={item.disabled} className={item.danger?'danger-quiet':''} onClick={()=>{onClose();item.run();}}>{item.label}</button>)}</div>,document.querySelector('.app')??document.body);
}
export function SelectionInspector({objects,relations,locked,onLock,onAlign,onDuplicate,onRemove,onCertainty}:{objects:ObjectModel[];relations:Relation[];locked:number;onLock:()=>void;onAlign:(axis:'x'|'y')=>void;onDuplicate:()=>void;onRemove:()=>void;onCertainty:(certainty:Certainty)=>void}){
 const [certainty,setCertainty]=useState('');
 return <div className="selection-inspector"><h2>Выбрано: {objects.length+relations.length}</h2><p>{[...objects,...relations].map(o=>o.name).join(', ')}</p><div className="editor-action-grid"><button disabled={objects.length<2} onClick={()=>onAlign('x')}>По левому краю</button><button disabled={objects.length<2} onClick={()=>onAlign('y')}>По верхнему краю</button><button disabled={!objects.length} onClick={onLock}>{locked===objects.length?'Открепить':'Закрепить'} на схеме</button><button disabled={!objects.length} onClick={onDuplicate}>Дублировать объекты</button></div><span className="selection-lock-status">Закреплено: {locked} · Закреплённые карточки не выравниваются</span><label>Общая достоверность<select value={certainty} onChange={e=>setCertainty(e.target.value)}><option value="">Выберите значение</option>{Object.entries(certaintyLabels).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label><button className="primary full" disabled={!certainty} onClick={()=>{onCertainty(certainty as Certainty);setCertainty('');}}>Применить к выбранным</button><p>Изменит общие объекты и связи во всех схемах.</p><button className="danger-action full" onClick={onRemove}>Убрать выбранные со схемы</button></div>;
}
