import {useMemo,useRef,useState} from 'react';
import {uid,type Project} from './domain';
import {safeImport} from './advanced-model';
import {draft,formats,identify,incident,investigate,lastPoint,operations,recognize,type Format,type Operation,type Query} from './assistant';
import './assistant.css';

type Props={revision?:string;project:Project;generation:number;readOnly:boolean;update:(fn:(p:Project)=>Project)=>boolean;research:(key:string)=>void};
const examples=['От чего зависит CRM?','Каких ВМ нет в выборке мониторинга?','Что изменится при отказе хранилища?'];
const options=(items:Record<string,string>)=>Object.entries(items).map(([id,name])=><option key={id} value={id}>{name}</option>);
function versionOf(p:Project,id:string){
  if(!id)return p;
  try{return safeImport(p.history!.find(v=>v.id===id)!.payload);}catch{return null;}
}
export function AssistantPanel(props:Props){
  const [id,select]=useState('');
  const p=useMemo(()=>versionOf(props.project,id),[props.project,id]);
  const v=props.project.history?.find(x=>x.id===id);
  return <section className="registry assistant">
    <label>Версия для исследования<select aria-label="Версия для исследования" value={id} onChange={ev=>select(ev.target.value)}>
      <option value="">Текущая модель</option>{props.project.history?.map(v=><option key={v.id} value={v.id}>{v.name} · {v.createdAt}</option>)}
    </select></label>
    {p?<Workbench {...props} key={id} p={p} version={v?[v.name,v.id,v.createdAt].join(' · '):''}/>:<p role="alert">Сохранённая версия недоступна.</p>}
  </section>;
}
type Answer={model:Project;generation:number;q:Query;report:ReturnType<typeof investigate>;label:string};
function Workbench({project,p,version,revision,generation,readOnly,update,research}:Props&{p:Project;version:string}){
  const [text,setText]=useState(''),[op,setOp]=useState<Operation>('dependencies'),[root,setRoot]=useState(''),[target,setTarget]=useState('');
  const [baseline,setBaseline]=useState(''),[source,setSource]=useState(''),[minutes,setMinutes]=useState(60);
  const [model,setModel]=useState('qwen3-1.7b'),[waiting,busy]=useState(false),[message,say]=useState('');
  const [answer,setAnswer]=useState<Answer>(),[format,setFormat]=useState<Format>('answer'),[view,setView]=useState(p.views[0].id);
  const [actual,observe]=useState(''),[origin,record]=useState(''),[pass,mark]=useState(false),[review,confirm]=useState('');
  const [limit,more]=useState(30);
  const job=useRef(0);
  const monitors=p.factSources?.filter(x=>p.factSnapshots?.some(s=>s.sourceId===x.id&&s.inventory?.schema==='atlas.zabbix.v1'))||[];
  const active=answer?.model===p&&answer.generation===generation?answer:undefined;
  const refs=p.objects.map(o=><option key={o.id} value={o.id}>{o.name} · {o.id}</option>);
  const doc=useMemo(()=>active?draft(p,active.q,active.report,active.label,format,view):'',[p,active,format,view]);
  function reset(){
    job.current++;busy(false);setAnswer(undefined);say('');confirm('');more(30);setFormat('answer');observe('');record('');mark(false);
  }
  function ask(value:string){
    reset();setText(value);const kind=recognize(value);setOp(kind);
    const matches=identify(p,value);
    setRoot(matches.length===1||kind==='path'&&matches.length===2?matches[0]:'');
    setTarget(kind==='path'&&matches.length===2?matches[1]:'');
  }
  async function suggest(){
    reset();const token=job.current;busy(true);
    try{
      const value=await window.atlas!.suggestIntent!(text,model);
      if(token!==job.current)return;
      if(!Object.hasOwn(operations,value))throw Error();
      setOp(value as Operation);say('Предложение модели · '+operations[value as Operation]+'. Проверьте параметры перед расчётом.');
    }catch{if(token===job.current)say('Нет допустимого ответа локальной модели. Выберите операцию вручную.');}
    finally{if(token===job.current)busy(false);}
  }
  async function run(){
    reset();const token=job.current;
    try{
      const prior=project.history?.find(v=>v.id===baseline);
      const q:Query={question:text.trim()||operations[op],op,root,target,source:source||monitors[0]?.id||'',minutes,at:new Date().toISOString(),
        prior:op==='compare'&&prior?safeImport(prior.payload):undefined,priorName:prior?[prior.name,prior.id,prior.createdAt].join(' · '):''};
      const report=investigate(p,q);
      let label=version;
      if(!label){
        label=(revision||'Текущая модель')+' · '+q.at;
        if(crypto.subtle){
          const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(p)));
          label+=' · SHA-256 '+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
        }
      }
      if(token===job.current)setAnswer({q,model:p,generation,report,label});
    }catch(e){if(token===job.current)say((e as Error).message);}
  }
  async function save(){
    try{
      if(!window.atlas||!active)throw Error();
      const ok=await window.atlas.exportFile({extension:'md',name:'Atlas — '+formats[format]+'.md',content:doc,encoding:'text'});
      say(ok?'Черновик сохранён.':'Сохранение отменено.');
    }catch{say('Не удалось записать черновик.');}
  }
  const editable=!readOnly&&!version;
  return <>
    <p>Вопросы по выбранной модели. Расчёты выполняются в Atlas. Документы и примечания используются только как данные.</p>
    <div className="action-row">{examples.map(x=><button key={x} onClick={()=>ask(x)}>{x}</button>)}</div>
    <label>Вопрос<input value={text} placeholder="Введите вопрос или выберите пример" maxLength={600} onChange={e=>ask(e.target.value)}/></label>
    {window.atlas?.suggestIntent&&<details><summary>Локальная языковая модель · по запросу</summary>
      <small>Только кнопка ниже отправляет текст вопроса службе на 127.0.0.1:1234. Используйте локальную модель без пересылки запросов. Проект и документы остаются в Atlas.</small>
      <label>ID модели<input value={model} onChange={e=>{reset();setModel(e.target.value);}}/></label>
      <button disabled={waiting||!text.trim()} onClick={()=>void suggest()}>{waiting?'Ожидание модели…':'Предложить операцию с ИИ'}</button>
    </details>}
    <div className="registry-grid" onChange={reset}>
      <label>Операция<select aria-label="Операция" value={op} onChange={e=>setOp(e.target.value as Operation)}>{options(operations)}</select></label>
      {!['monitor','compare'].includes(op)&&<label>Объект<select aria-label="Объект" value={root} onChange={e=>setRoot(e.target.value)}><option value="">Уточните объект</option>{refs}</select></label>}
      {op==='path'&&<label>Конечный объект<select aria-label="Конечный объект" value={target} onChange={e=>setTarget(e.target.value)}><option value="">Выберите объект</option>{refs}</select></label>}
      {op==='impact'&&<label>Период, мин<input type="number" min="0" value={minutes} onChange={e=>setMinutes(+e.target.value)}/></label>}
      {op==='monitor'&&<label>Выборка Zabbix<select aria-label="Выборка Zabbix" value={source||monitors[0]?.id||''} onChange={e=>setSource(e.target.value)}>{monitors.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
      {op==='compare'&&<label>Сравнить с версией<select aria-label="Сравнить с версией" value={baseline} onChange={e=>setBaseline(e.target.value)}><option value="">Выберите версию</option>{project.history?.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
    </div>
    <button className="primary" onClick={()=>void run()} disabled={waiting}>Получить ответ</button>
    {message&&<p role="status">{message}</p>}
    {answer&&!active&&<p role="status">Модель изменилась. Повторите расчёт.</p>}
    {active&&<>
      <h3>{active.report.summary}</h3>
      <small>{active.label} · {active.q.at}</small>
      <p>Как проверить · {active.report.repeat}</p>
      {active.report.rows.slice(0,limit).map((row,i)=><div className="record" key={i}>
        <strong>{row.text}</strong>
        <small>{row.ref} · {row.basis}</small>
        {!version&&/^[or]:/.test(row.ref)&&<button onClick={()=>research(row.ref)}>Открыть основание · {i+1}</button>}
      </div>)}
      {active.report.rows.length>limit&&<button onClick={()=>more(limit+30)}>Показать ещё</button>}
      {active.report.gaps.map((g,index)=><div key={index}><p>{g.text}</p>
        <small>Добавьте подтверждение в «Исследование», уточните условия группы в «Моделировании отказов» и повторите расчёт.</small>
        {editable&&<button onClick={()=>confirm(g.id)}>Подготовить вопрос</button>}
        {editable&&review===g.id&&<button onClick={()=>{if(update(base=>({...base,questions:[...(base.questions||[]),{id:uid(),entityKey:'o:'+g.id,title:g.text,status:'open',answer:''}]})))say('Вопрос добавлен. Сохраните проект.');}}>Подтвердить добавление вопроса</button>}</div>)}
      {op==='incident'&&<>
        <p>Последняя успешная проверка · {lastPoint(p,root)}</p>
        <ol>{active.report.checklist.map((x,i)=><li key={i}>{x}</li>)}</ol>
        {editable&&<fieldset onChange={()=>confirm('')}>
          <legend>Наблюдение по первому шагу</legend>
          <label>Фактический результат<input value={actual} onChange={e=>observe(e.target.value)}/></label>
          <label>Источник наблюдения<input value={origin} onChange={e=>record(e.target.value)}/></label>
          <label>Итог<select aria-label="Итог" value={pass?'pass':'fail'} onChange={e=>mark(e.target.value==='pass')}><option value="fail">Проверка не пройдена</option><option value="pass">Проверка пройдена</option></select></label>
          {review!=='incident'?<button disabled={!actual.trim()||!origin.trim()} onClick={()=>confirm('incident')}>Просмотреть сеанс</button>:<>
            <p>{text} · {actual} · {origin} · {pass?'Успешно':'Не пройдена'}</p>
            <button onClick={()=>{if(update(base=>incident(base,active.q,active.report.checklist,actual,origin,pass?'pass':'fail')))say('Сеанс добавлен в диагностику. Сохраните проект.');}}>Подтвердить создание сеанса</button>
          </>}
        </fieldset>}
      </>}
      <h3>Документация</h3>
      <label>Вид черновика<select aria-label="Вид черновика" value={format} onChange={e=>setFormat(e.target.value as Format)}>{Object.entries(formats).filter(([id])=>id==='compare'?op==='compare':id==='incident'?op==='incident':id==='maintenance'?op==='impact':true).map(([id,x])=><option key={id} value={id}>{x}</option>)}</select></label>
      {format==='diagram'&&<label>Схема<select aria-label="Схема" value={view} onChange={e=>setView(e.target.value)}>{p.views.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>}
      <details><summary>Просмотреть Markdown</summary><pre>{doc}</pre></details>
      <small>Проверьте описания и источники перед передачей. Публикация выполняется отдельно.</small>
      <button onClick={()=>void save()}>Сохранить черновик Markdown</button>
    </>}
  </>;
}
