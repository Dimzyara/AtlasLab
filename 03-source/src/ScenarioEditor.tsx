import {commandLetter} from './keyboard-shortcuts';
import {relationContext} from './large-model';
import {useEffect,useRef,useState} from 'react';
import {HelpTip} from './HelpTip';
import {uid,saveScenario,type Project,type Scenario,type Step} from './domain';

export function ScenarioEditor({project,initial,onApply,onClose,onDraftChange}:{project:Project;initial:Scenario;onApply:(s:Scenario)=>void;onClose:()=>void;onDraftChange:(v:boolean)=>void}){
 const [draft,setDraft]=useState<Scenario>(()=>structuredClone(initial));const [error,setError]=useState('');const box=useRef<HTMLElement>(null);const previous=useRef<HTMLElement|null>(document.activeElement as HTMLElement);
 const changed=JSON.stringify(draft)!==JSON.stringify(initial);
 useEffect(()=>onDraftChange(changed),[changed]);
 const [discardAsked,setDiscardAsked]=useState(false);
 const close=()=>{if(changed)setDiscardAsked(true);else onClose();};
 useEffect(()=>{if(discardAsked)box.current?.querySelector<HTMLButtonElement>('[data-discard-cancel]')?.focus();},[discardAsked]);
 useEffect(()=>{box.current?.querySelector<HTMLInputElement>('input')?.focus();return()=>previous.current?.focus();},[]);
 const view=project.views.find(v=>v.id===draft.viewId)!;
 const replace=(steps:Step[])=>setDraft({...draft,steps});
 const newStep=():Step=>({id:uid(),name:'Новый шаг',description:''});
 function list(steps:Step[],change:(steps:Step[])=>void,depth=0){return <div className="step-editor-list">{steps.map((step,index)=>{
 const patch=(p:Partial<Step>)=>change(steps.map(s=>s.id===step.id?{...s,...p}:s));
 const reorder=(offset:number)=>{const next=[...steps];[next[index],next[index+offset]]=[next[index+offset],next[index]];change(next);};
 return <article className="step-editor" key={step.id} data-step-id={step.id}>
 <div className="step-editor-header"><span>Шаг {index+1}</span><button aria-label="Переместить шаг выше" disabled={!index} onClick={()=>reorder(-1)}>↑</button><button aria-label="Переместить шаг ниже" disabled={index===steps.length-1} onClick={()=>reorder(1)}>↓</button><button onClick={()=>{const copy=(s:Step):Step=>({...structuredClone(s),id:uid(),paths:s.paths?.map(p=>({...p,id:uid(),steps:p.steps.map(copy)}))});change([...steps.slice(0,index+1),copy(step),...steps.slice(index+1)]);}}>Копия шага</button><button onClick={()=>change(steps.filter(s=>s.id!==step.id))}>Убрать шаг</button></div>
 <label>Название шага<input value={step.name} onChange={e=>patch({name:e.target.value})}/></label>
 <label>Элемент модели<select aria-label="Элемент шага" value={step.scenarioId?'s:'+step.scenarioId:step.relationId?'r:'+step.relationId:step.objectId?'o:'+step.objectId:''} onChange={e=>{const value=e.target.value;patch({objectId:value.startsWith('o:')?value.slice(2):undefined,relationId:value.startsWith('r:')?value.slice(2):undefined,scenarioId:value.startsWith('s:')?value.slice(2):undefined});}}><option value="">Информационный шаг</option><optgroup label="Объекты схемы">{view.placements.map(n=>{const o=project.objects.find(o=>o.id===n.objectId)!;return <option key={o.id} value={'o:'+o.id}>{o.name}</option>;})}</optgroup><optgroup label="Связи схемы">{view.relationIds.map(id=>{const r=project.relations.find(r=>r.id===id)!;return <option key={id} value={'r:'+id}>{relationContext(project,r).label}</option>;})}</optgroup><optgroup label="Другие сценарии">{project.scenarios.filter(s=>s.id!==draft.id).map(s=><option key={s.id} value={'s:'+s.id}>{s.name}</option>)}</optgroup></select></label>
 {step.relationId&&<label className="check-row"><input type="checkbox" checked={!!step.reverse} onChange={e=>patch({reverse:e.target.checked})}/>Показать ответ в обратном направлении</label>}
 {step.paths?.length? <label>Тип ветвления<select value={step.pathMode||'alternate'} onChange={e=>patch({pathMode:e.target.value as 'alternate'|'parallel'})}><option value="alternate">Альтернативные пути (ИЛИ)</option><option value="parallel">Параллельные пути (И)</option></select></label>:null}
 <label>Пояснение<textarea rows={2} value={step.description} onChange={e=>patch({description:e.target.value})}/></label>
 {step.paths?.map((path,pathIndex)=><section className="path-editor" key={path.id}><div className="path-editor-heading"><label>Название ветви<input value={path.name} onChange={e=>patch({paths:step.paths!.map(p=>p.id===path.id?{...p,name:e.target.value}:p)})}/></label><button onClick={()=>patch({paths:step.paths!.filter(p=>p.id!==path.id)})}>Убрать ветвь</button></div>{list(path.steps,next=>patch({paths:step.paths!.map(p=>p.id===path.id?{...p,steps:next}:p)}),depth+1)}</section>)}
 {depth<8&&<button onClick={()=>patch({paths:[...step.paths||[],{id:uid(),name:`Вариант ${(step.paths?.length||0)+1}`,steps:[newStep()]}]})}>＋ Добавить ветвь</button>}
 </article>;
 })}<button className="full" onClick={()=>change([...steps,newStep()])}>＋ Добавить шаг</button></div>;}
 return <div className="modal-backdrop"><section ref={box} className="modal scenario-editor-modal" role="dialog" aria-modal="true" aria-label="Редактор сценария" onKeyDown={e=>{if(['s','o'].includes(commandLetter(e))){e.preventDefault();e.stopPropagation();setError('Сначала примените сценарий или закройте редактор.');}if(e.key==='Escape'){e.stopPropagation();close();}if(e.key==='Tab'){const controls=Array.from(box.current!.querySelectorAll<HTMLElement>('button:not(:disabled),input,textarea,select'));const first=controls[0],last=controls.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}>
 <span className="overline">Сценарий · {view.name}</span><div className="inspector-help-caption"><h2>Шаги и альтернативные пути</h2><HelpTip label="Сохранение сценария">Изменения сначала применяются к модели. Затем сохраните проект в файл.</HelpTip></div><label>Название сценария<input value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
 {list(draft.steps,replace)}{error&&<p role="alert" className="editor-error">{error}</p>}
 {discardAsked?<div className="tip" role="alert"><p>Изменения сценария ещё не применены. Отбросить черновик?</p><div className="scenario-editor-actions"><button data-discard-cancel onClick={()=>setDiscardAsked(false)}>Продолжить редактирование</button><button onClick={onClose}>Отбросить черновик</button></div></div>:<div className="scenario-editor-actions"><button onClick={close}>Отмена</button><button className="primary" onClick={()=>{try{saveScenario(project,draft);onApply(draft);}catch(e){setError((e as Error).message);}}}>Применить сценарий</button></div>}
 </section></div>;
}
