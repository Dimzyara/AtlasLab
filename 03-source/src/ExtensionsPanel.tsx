import {useRef,useState} from 'react';
import {kinds,type Project} from './domain';
import {accept,definition,empty,install,preview,readLibrary,rollback,storage,type Definition,type Library,type Installation} from './extensions';
import {traceEntity} from './provenance';

type Props={project:Project;generation:number;readOnly:boolean;update:(fn:(p:Project)=>Project)=>boolean};
function load(){
  try{return {lib:readLibrary(localStorage.getItem(storage)),error:''};}
  catch{return {lib:empty(),error:'Каталог устройства недоступен или повреждён. Новое подключение заменит локальный каталог.'};}
}
const message=(error:unknown)=>error instanceof SyntaxError?'Не удалось прочитать JSON. Проверьте формат файла.':error instanceof Error?error.message:'Операция отменена.';
export function ExtensionsPanel({project:p,generation,readOnly,update}:Props){
  const [initial]=useState(load);
  const [lib,setLib]=useState(initial.lib),[notice,say]=useState(initial.error);
  const [pending,setPending]=useState<Definition>(),[id,choose]=useState('');
  const [data,setData]=useState<unknown>(),[file,setFile]=useState(''),[date,setDate]=useState('');
  const [plan,show]=useState<{generation:number;result:ReturnType<typeof preview>}>();
  const [limit,more]=useState(25),[entity,inspect]=useState('');
  const job=useRef(0);
  const enabled=lib.modules.filter(x=>x.enabled);
  const current=(enabled.find(x=>x.current.id===id)||enabled[0])?.current;
  const profile=lib.profiles.find(x=>x.id===lib.active);
  const names=new Map(p.objects.map(o=>[o.id,o.name]));
  const keys=[...new Set(p.sourceBindings?.filter(b=>b.externalType==='a7.object').map(b=>b.entityKey.slice(2)))];
  const selected=keys.includes(entity)?entity:keys[0];
  const facts=selected?traceEntity(p,'o:'+selected,Date.now()).filter(f=>f.rule.id.startsWith('a7.')):[];
  const stale=plan&&(plan.result.base!==p||generation!==plan.generation);
  function reset(){
    job.current++;show(undefined);setData(undefined);setPending(undefined);setFile('');setDate('');say('');more(25);
  }
  function change(fn:()=>Library){
    try{
      const next=fn(),raw=JSON.stringify(next);
      readLibrary(raw);localStorage.setItem(storage,raw);
      reset();setLib(next);
    }catch(error){say(message(error));}
  }
  function replace(entry:Installation,next?:Installation){
    change(()=>({...lib,modules:lib.modules.flatMap(x=>x===entry?(next?[next]:[]):[x])}));
  }
  async function pick(f:File,manifest:boolean){
    reset();const ticket=job.current;
    try{
      if(!/\.json$/i.test(f.name)||f.size>(manifest?65536:2097152))throw Error(manifest?'Выберите JSON до 64 КиБ.':'Выберите JSON до 2 МиБ.');
      const raw=await f.text();
      if(ticket!==job.current)return;
      const parsed=JSON.parse(raw);
      if(manifest)setPending(definition(parsed));
      else {setData(parsed);setFile(f.name);}
    }catch(error){if(ticket===job.current)say(message(error));}
  }
  function run(){
    show(undefined);say('');more(25);
    try{
      if(!current)return;
      if(current.operation==='import'&&!date)throw Error('Укажите дату наблюдения из выгрузки.');
      const at=current.operation==='import'?new Date(date+'Z'):new Date();
      show({generation,result:preview(p,lib,current.id,data,at.toISOString())});
    }catch(error){say(message(error));}
  }
  function apply(){
    if(!plan||stale||readOnly)return;
    try{
      const registered=readLibrary(localStorage.getItem(storage));
      if(update(base=>accept(base,registered,plan.result,data))){
        inspect(plan.result.rows[0].id);reset();say('Пакет принят. Сохраните проект.');
      }
    }catch(error){say(message(error));}
  }
  return <section className="registry">
    <p>Каталог хранится на этом устройстве. Проект содержит только принятые значения и их происхождение. Файлы модулей не запускают сторонний код.</p>
    <label className="file-picker">Выбрать модуль или профиль<input type="file" accept=".json" onChange={ev=>{const f=ev.target.files?.[0];ev.target.value='';if(f)void pick(f,true);}}/></label>
    {pending&&<article className="record">
      <strong>{pending.name} · {pending.id} v{pending.version}</strong>
      {pending.type==='profile'?<p>Профиль · правил {pending.rules.length} · срок {pending.ttlDays} дн. · {pending.priority.join(' → ')}</p>:
        <p>{pending.operation==='classify'?'Читает ID, имя и тип объекта. Отбор по '+(pending.match==='prefix'?'началу':'концу')+' имени.':'Читает три столбца выбранного JSON · '+Object.values(pending.columns).join(', ')} Результат · класс сервиса и команда.</p>}
      <div className="action-row"><button className="primary" onClick={()=>{change(()=>install(lib,pending));if(pending.type==='module')choose(pending.id);}}>{pending.type==='profile'?'Использовать профиль':'Доверять и подключить'}</button><button onClick={reset}>Отмена</button></div>
    </article>}
    {notice&&<p role="status">{notice}</p>}
    {lib.profiles.length>0&&<div className="registry-grid"><label>Профиль организации<select value={lib.active} onChange={ev=>change(()=>({...lib,active:ev.target.value}))}>
      {lib.profiles.map(x=><option key={x.id} value={x.id}>{x.name} · v{x.version}</option>)}</select></label>
      <button onClick={()=>change(()=>{const profiles=lib.profiles.filter(x=>x.id!==lib.active);return {...lib,profiles,active:profiles[0]?.id||''};})}>Убрать профиль с устройства</button></div>}
    {profile&&<details><summary>Правила · {profile.rules.length} · срок {profile.ttlDays} дн.</summary>
      <p>Приоритет · {profile.priority.join(' → ')||'Источники равноправны'}</p>
      {profile.rules.map(r=><p key={r.id}>{r.id} · «{r.pattern}» → {r.category} · {r.team}</p>)}</details>}
    {lib.modules.map(entry=><article key={entry.current.id} className="record">
      <b>{entry.current.name} · {entry.current.id} v{entry.current.version} · {entry.enabled?'Подключён':'Отключён'}</b>
      <div className="action-row">
        <button onClick={()=>replace(entry,{...entry,enabled:!entry.enabled})}>{entry.enabled?'Отключить':'Подключить'}</button>
        {entry.previous&&<button onClick={()=>replace(entry,rollback(entry))}>Вернуть v{entry.previous.version}</button>}
        <button onClick={()=>replace(entry)}>Удалить с устройства</button>
      </div>
    </article>)}
    {!current||!profile?<p>Для обновления нужны активный профиль и подключённый модуль.</p>:<>
      <h3>Проверка данных</h3>
      <label>Модуль<select value={current.id} onChange={ev=>{reset();choose(ev.target.value);}}>{enabled.map(({current:x})=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      {current.operation==='import'?<>
        <label className="file-picker">Выбрать реестр JSON<input type="file" accept=".json" onChange={ev=>{const f=ev.target.files?.[0];ev.target.value='';if(f)void pick(f,false);}}/></label>
        <small>{file||'Нужны столбцы · '+Object.values(current.columns).join(', ')}</small>
        <label>Дата наблюдения (UTC)<input type="datetime-local" step="1" value={date} onChange={ev=>{show(undefined);setDate(ev.target.value);}}/></label>
      </>:<small>Типы · {current.kinds.map(k=>kinds[k as keyof typeof kinds]).join(', ')}. Применяется первое совпавшее правило.</small>}
      <button onClick={run}>Проверить данные</button>
    </>}
    {stale?<p role="alert">Проект изменился. Повторите проверку.</p>:plan&&<article className="record">
      <strong>Предпросмотр · {plan.result.rows.length}</strong>
      <small>При принятии обновятся срок и приоритет источников обоих полей A7 для всего проекта. Ручные решения сохраняются.</small>
      {plan.result.rows.slice(0,limit).map(row=><div key={row.id}><b>{names.get(row.id)}</b> · {row.category} · {row.team}<small>{row.id} · {row.reason}</small></div>)}
      {plan.result.rows.length>limit&&<button onClick={()=>more(limit+25)}>Показать ещё</button>}
      <div className="action-row"><button className="primary" disabled={readOnly||!plan.result.rows.length} onClick={apply}>Принять весь пакет</button><button onClick={()=>show(undefined)}>Отменить просмотр</button></div>
    </article>}
    {selected&&<>
      <h3>Принятые значения</h3>
      <label>Объект<select value={selected} onChange={ev=>inspect(ev.target.value)}>{keys.map(k=><option key={k} value={k}>{names.get(k)} · {k}</option>)}</select></label>
      {facts.map(f=><article key={f.rule.id} className="record">
        <b>{f.rule.name} · {f.value||'Нет однозначного актуального значения'}</b>
        {f.conflict&&<small>Расхождение источников</small>}
        {f.rows.map(row=>{
          const available=profile&&enabled.some(x=>'a7.'+x.current.id===row.source.id);
          return <div key={row.observation.id}>{row.observation.value} · {row.observation.locator}
            <small>{row.snapshot.observedAt} · {row.superseded?'Архив':row.freshness==='current'?'Актуально':'Требует сверки'}{!available?' · Обновление недоступно':''}</small></div>;
        })}
      </article>)}
    </>}
  </section>;
}
