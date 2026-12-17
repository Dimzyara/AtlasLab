import {diagnosticHistory} from './project-tools';
import {useLayoutEffect,useRef,useState} from 'react';
import {uid,type Project,type DiagnosticSession,type DiagnosticObservation} from './domain';
type Props={project:Project;readOnly:boolean;update:(fn:(p:Project)=>Project)=>boolean;onOpen:(key:string)=>void;initialRunbookId?:string};
type RecordedOutcome=Exclude<DiagnosticObservation['outcome'],'pending'>;

function nextStepId(steps:DiagnosticSession['steps'], index:number, outcome:RecordedOutcome){
 const step=steps[index];
 return (outcome==='pass'?step.success:outcome==='fail'?step.failure:undefined)||steps[index+1]?.id;
}

function hasUnfinishedRoute(run:DiagnosticSession){
 const indices=new Map(run.steps.map((step,index)=>[step.id,index]));
 const outcomes=new Map(run.observations.map(observation=>[observation.stepId,observation.outcome]));
 const visited=new Set<string>();
 let id:string|undefined=run.steps[0]?.id;
 while(id&&!visited.has(id)){
  const outcome=outcomes.get(id);
  if(!outcome||outcome==='pending')return true;
  visited.add(id);
  id=nextStepId(run.steps,indices.get(id)!,outcome);
 }
 return false;
}

export function DiagnosticSessions({project,readOnly,update,onOpen,initialRunbookId}:Props){
 const [viewing,setViewing]=useState<{run:string;step:string}|null>(null),[selected,setSelected]=useState(''),[bookId,setBookId]=useState(initialRunbookId||project.runbooks?.[0]?.id||''),[name,setName]=useState('');
 const [transition,setTransition]=useState<{runId:string;stepId:string;previousTitle:string}|null>(null);
 const stepHeading=useRef<HTMLHeadingElement>(null);
 const runs=project.diagnosticSessions||[],run=runs.find(r=>r.id===selected)||runs[0],step=run?.steps.find(s=>s.id===(viewing?.run===run.id?viewing.step:run.currentStepId))||run?.steps[0];
 const stepTransition=transition&&transition.runId===run?.id&&transition.stepId===step?.id?transition:null;
 useLayoutEffect(()=>{
  const heading=stepHeading.current;
  if(!stepTransition||!heading)return;
  heading.focus({preventScroll:true});
  heading.scrollIntoView({block:'start',behavior:'instant'});
 },[stepTransition]);
 const patch=(value:Partial<DiagnosticSession>)=>run&&update(p=>({...p,diagnosticSessions:p.diagnosticSessions?.map(r=>r.id===run.id?{...r,...value}:r)}));
 const observation=step&&run?.observations.find(o=>o.stepId===step.id);
 function write(value:Partial<DiagnosticObservation>){if(!run||!step)return;const next={stepId:step.id,actual:'',source:'',outcome:'pending' as const,recordedAt:'',...observation,...value};patch({attempts:diagnosticHistory(run),observations:[...run.observations.filter(o=>o.stepId!==step.id),next]});}
 function record(outcome:RecordedOutcome){
  if(!run||!step)return;
  const nextId=nextStepId(run.steps,run.steps.indexOf(step),outcome);
  const next={stepId:step.id,actual:observation?.actual||'',source:observation?.source||'',outcome,recordedAt:new Date().toISOString()};
  if(!patch({
   attempts:[...diagnosticHistory(run),{...next,id:uid(),parameters:run.parameters}],
   observations:[...run.observations.filter(o=>o.stepId!==step.id),next],
   currentStepId:nextId||step.id
  }))return;
  setViewing(null);
  setTransition(nextId&&nextId!==step.id?{runId:run.id,stepId:nextId,previousTitle:step.title}:null);
 }
 const validEntity=(key:string)=>key.startsWith('o:')?project.objects.some(o=>'o:'+o.id===key):project.relations.some(r=>'r:'+r.id===key);
 return <section className="diagnostic-sessions"><h3>Сеансы диагностики</h3><div className="compact-form"><label>Инструкция<select aria-label="Инструкция для сеанса" disabled={readOnly} value={bookId} onChange={e=>setBookId(e.target.value)}><option value="">Выберите инструкцию</option>{project.runbooks?.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label><label>Название сеанса<input disabled={readOnly} aria-label="Название сеанса" value={name} onChange={e=>setName(e.target.value)} placeholder="Например, заявка 123"/></label><button disabled={readOnly||!name.trim()||!project.runbooks?.find(b=>b.id===bookId)?.steps.length} onClick={()=>{const b=project.runbooks!.find(b=>b.id===bookId)!;const next:DiagnosticSession={id:uid(),name:name.trim(),runbookName:b.name,startedAt:new Date().toISOString(),status:'active',parameters:'',steps:structuredClone(b.steps),currentStepId:b.steps[0].id,observations:[]};if(update(p=>({...p,diagnosticSessions:[...(p.diagnosticSessions||[]),next]}))){setSelected(next.id);setName('');setTransition(null);}}}>Начать сеанс</button></div>
 {!runs.length?<p>Создайте инструкцию с шагами, затем начните сеанс. В нём сохраняются наблюдения; команды выполняете вы.</p>:<><label>Сохранённый сеанс<select aria-label="Сохранённый сеанс" value={run?.id||''} onChange={e=>{setSelected(e.target.value);setTransition(null);}}>{runs.map(r=><option key={r.id} value={r.id}>{r.name} · {r.status==='active'?'В работе':'Завершён'}</option>)}</select></label>{run&&<><p>{run.runbookName} · {new Date(run.startedAt).toLocaleString('ru-RU')} · Шагов с результатом: {run.observations.filter(o=>o.outcome!=='pending').length}</p><label>Параметры запроса и контекст<textarea aria-label="Параметры сеанса" disabled={readOnly||run.status==='completed'} value={run.parameters} onChange={e=>patch({parameters:e.target.value})}/></label><nav className="session-steps" aria-label="Шаги сеанса">{run.steps.map((s,i)=><button key={s.id} aria-pressed={step?.id===s.id} onClick={()=>{setViewing({run:run.id,step:s.id});setTransition(null);}}>{i+1}. {s.title} · {{pass:'Соответствует',fail:'Не соответствует',skipped:'Пропущен',pending:'Черновик'}[run.observations.find(o=>o.stepId===s.id)?.outcome||'pending']}</button>)}</nav>
 {step&&<article className="record">
 <h4 ref={stepHeading} tabIndex={-1} className="diagnostic-step-heading">{step.title}</h4>
 <div className="diagnostic-step-feedback" role="status">{stepTransition&&`Результат шага «${stepTransition.previousTitle}» записан.`}</div><details><summary>Действие и ожидаемый результат</summary><pre>{step.command}</pre><p>{step.expected}</p>{step.entityKey&&validEntity(step.entityKey)&&<button onClick={()=>onOpen(step.entityKey)}>Открыть элемент модели</button>}</details><fieldset disabled={readOnly||run.status==='completed'}><label>Фактический результат<textarea aria-label="Фактический результат" value={observation?.actual||''} onChange={e=>write({actual:e.target.value,outcome:'pending',recordedAt:''})}/></label><label>Источник / ссылка / путь к журналу<input aria-label="Источник наблюдения" value={observation?.source||''} onChange={e=>write({source:e.target.value,outcome:'pending',recordedAt:''})}/></label><button disabled={readOnly||run.status==='completed'||!observation||observation.outcome==='pending'} onClick={()=>write({actual:'',source:'',outcome:'pending',recordedAt:''})}>Повторить проверку</button><div className="action-row"><button disabled={!observation?.actual.trim()||observation.outcome!=='pending'} onClick={()=>record('pass')}>Соответствует</button><button disabled={!observation?.actual.trim()||observation.outcome!=='pending'} onClick={()=>record('fail')}>Не соответствует</button><button disabled={!!observation&&observation.outcome!=='pending'} onClick={()=>record('skipped')}>Пропустить</button></div></fieldset>{observation?.recordedAt&&<small>Результат записан: {new Date(observation.recordedAt).toLocaleString()}</small>}<details className="observation-history"><summary>История проверок этого шага ({diagnosticHistory(run).filter(a=>a.stepId===step.id).length})</summary>{diagnosticHistory(run).filter(a=>a.stepId===step.id).slice().reverse().map(a=><article className="record" key={a.id}><b>{new Date(a.recordedAt).toLocaleString('ru-RU')} · {{pass:'Соответствует',fail:'Не соответствует',skipped:'Пропущено',pending:'Черновик'}[a.outcome]}</b><p className="history-value">{a.actual}</p>{a.source&&<p>Источник: {a.source}</p>}{a.parameters&&<details><summary>Параметры этой попытки</summary><pre>{a.parameters}</pre></details>}</article>)}</details></article>}
 <div className="action-row"><button disabled={readOnly} onClick={()=>{if(run.status==='active'&&hasUnfinishedRoute(run)&&!window.confirm('В выбранной ветке остались шаги без результата. Завершить сеанс?'))return;patch(run.status==='active'?{status:'completed',finishedAt:new Date().toISOString()}:{status:'active',finishedAt:undefined});}}>{run.status==='active'?'Завершить сеанс':'Возобновить сеанс'}</button></div><small>Сеанс хранит копию шагов на момент старта. Изменение инструкции её не меняет.</small></>}</>}
 </section>;
}
