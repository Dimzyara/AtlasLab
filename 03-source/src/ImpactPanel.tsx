import {useMemo,useState} from 'react';
import {safeImport} from './advanced-model';
import {certaintyLabels,type Project} from './domain';
import {missingRules,placementGaps,initial,rule,check,commonRisks,simulate,planned,requirement,states,type Rule,type Experiment,type Verdict} from './impact';
import './impact.css';

const modes={all:'Все обязательны',any:'Хотя бы один',quorum:'Кворум',optional:'Необязательные',queue:'Запас очереди'};
const yesNo={unknown:'Неизвестно',yes:'Да',no:'Нет'};
const options=(labels:Record<string,string>)=>Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>);
type Props={project:Project;preview:(labels:Map<string,string>)=>void};
export function ImpactPanel({project,preview}:Props){
  const [version,setVersion]=useState('');
  const model=useMemo(()=>{
    if(!version)return project;
    try{return safeImport(project.history!.find(v=>v.id===version)!.payload);}catch{return null;}
  },[project,version]);
  return <section className="impact registry">
    <label>Версия модели<select value={version} onChange={ev=>setVersion(ev.target.value)}>
      <option value="">Текущая модель</option>{project.history?.map(v=><option key={v.id} value={v.id}>{v.name} · {v.createdAt}</option>)}
    </select></label>
    {model?<ExperimentPanel key={version} project={model} preview={preview} historical={!!version}/>:<p role="alert">Версия недоступна.</p>}
  </section>;
}
async function storageKey(p:Project){
  const bytes=new TextEncoder().encode(JSON.stringify([p.name,p.objects,p.relations,p.decisions,p.instances,p.hosts]));
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return 'atlas.impact.v1.'+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
function ExperimentPanel({project:p,preview,historical}:Props&{historical:boolean}){
  const [e,set]=useState(()=>initial(p)),[editing,setEditing]=useState(!e.rules.length),[message,say]=useState(''),[selected,pick]=useState(0);
  const names=new Map(p.objects.map(o=>[o.id,o.name]));
  const name=(id:string)=>names.get(id)||id;
  const owners=new Map(p.objects.map(o=>[o.id,o.properties?.owner]));
  for(const d of p.decisions||[])if(d.field==='owner')owners.set(d.entityKey.slice(2),d.value);
  const result=useMemo(()=>{
    try{
      const current=simulate(p,e),withHyp=simulate(p,e,true),target=planned(e);
      return {current,withHyp,after:simulate(p,target),risks:commonRisks(p,e),remaining:e.move<0?[]:commonRisks(p,target)};
    }catch(error){return {error:(error as Error).message};}
  },[p,e]);
  const change=(patch:Partial<Experiment>)=>{say('');set({...e,...patch});};
  const r=e.rules[selected];
  const edit=(patch:Partial<Rule>)=>change({rules:e.rules.map((x,i)=>i===selected?{...x,...patch}:x),...(patch.resources||patch.consumer?{move:-1,from:'',to:''}:{})});
  const all=p.objects.map(o=><option key={o.id} value={o.id}>{o.name}</option>);
  const toggle=(items:string[],id:string)=>items.includes(id)?items.filter(x=>x!==id):[...items,id];
  const choices=(items:string[],onSelect:(ids:string[])=>void,except='')=><div className="impact-choices">{p.objects.filter(o=>o.id!==except).map(o=>
    <label key={o.id}><input type="checkbox" checked={items.includes(o.id)} onChange={()=>onSelect(toggle(items,o.id))}/>{o.name}</label>)}</div>;
  async function persist(save:boolean){
    try{
      const key=await storageKey(p);
      if(save){check(p,e);localStorage.setItem(key,JSON.stringify(e));say('Параметры сохранены на этом устройстве отдельно от проекта.');}
      else{
        const raw=localStorage.getItem(key);
        if(!raw){say('Для этой модели нет сохранённого эксперимента.');return;}
        const data=JSON.parse(raw);check(p,data);set(data);pick(0);say('Параметры восстановлены.');
      }
    }catch{say('Не удалось сохранить или прочитать параметры. Проверьте правила и доступ к локальному хранилищу.');}
  }
  function explanation(id:string,results:Map<string,Verdict>){
    const chain=new Set([id]),lines=[];
    for(const node of chain){
      if(e.failed.includes(node))continue;
      for(const rule of e.rules.filter(x=>x.consumer===node)){
        const conditions=[modes[rule.mode],rule.mode==='queue'?rule.buffer+' мин':requirement(rule)+' из '+rule.resources.length];
        if(requirement(rule)<rule.resources.length)conditions.push('переключение — '+yesNo[rule.switching],'мощность — '+yesNo[rule.capacity]);
        lines.push(<div className="impact-step" key={lines.length}>
          <b>{name(node)}</b> · {conditions.join(' · ')}
          <div>{rule.resources.map(x=>name(x)+' — '+states[results.get(x)!.state]).join(' / ')}</div>
          <small>{certaintyLabels[rule.certainty]} · {rule.source} · {rule.date||'Дата неизвестна'}</small>
        </div>);
        if(rule.certainty!=='hypothesis')for(const x of rule.resources)chain.add(x);
      }
    }
    return lines;
  }
  const changeRule=(i:number)=>{const a=e.rules[i];change({move:i,from:a?.resources[0]||'',to:''});};
  const consumerIds=new Set(e.rules.map(x=>x.consumer));
  const affected=p.objects.filter(o=>result.current?.get(o.id)?.state&&consumerIds.has(o.id));
  const gaps=placementGaps(p,e);
  const uncovered=missingRules(e);
  const visible=p.objects.filter(o=>consumerIds.has(o.id)||e.failed.includes(o.id)||gaps.has(o.id));
  return <>
    <p>Временный расчёт. Рабочая модель не меняется. Остальные ресурсы считаются исправными. Учитываются только заданные правила.</p>
    <div className="action-row"><button onClick={()=>void persist(true)}>Сохранить эксперимент</button><button onClick={()=>void persist(false)}>Загрузить эксперимент</button></div>
    {message&&<p role="status">{message}</p>}
    <h3>Отказ или технологическое окно</h3>
    {choices(e.failed,failed=>change({failed}))}
    {uncovered.map(id=><p key={id} role="status">Недостаточно данных · {p.objects.find(o=>o.id===id)?.name}. Укажите, кто использует ресурс, и подтвердите правило зависимости. Без него последствия отказа неизвестны.</p>)}
    {[...gaps].map(([id,v])=><p key={id}>{p.objects.find(o=>o.id===id)?.name} · {v.reason}. Откройте построение схемы и подтвердите ресурс.</p>)}
    <div className="action-row">
      <label>Период, мин<input type="number" min="0" value={e.minutes} onChange={ev=>change({minutes:+ev.target.value})}/></label>
      <button onClick={()=>change({failed:[]})}>Восстановить все узлы</button>
    </div>
    <details open={editing} onToggle={ev=>setEditing(ev.currentTarget.open)}>
      <summary>Правила зависимостей · {e.rules.length}</summary>
      <small>Выберите потребителя и его ресурсы. Каждый потребитель должен выполнить все свои правила. Связи без явного правила не участвуют.</small>
      <div className="action-row">
        {e.rules.length>0&&<select aria-label="Правило" value={selected} onChange={ev=>pick(+ev.target.value)}>{e.rules.map((x,i)=><option key={i} value={i}>{i+1} · {name(x.consumer)} · {modes[x.mode]}</option>)}</select>}
        <button disabled={p.objects.length<2} onClick={()=>{pick(e.rules.length);change({rules:[...e.rules,rule(p.objects[0].id,[])]});}}>Добавить правило</button>
      </div>
      {r&&<>
        <div className="registry-grid">
          <label>Потребитель<select value={r.consumer} onChange={ev=>edit({consumer:ev.target.value,resources:r.resources.filter(x=>x!==ev.target.value)})}>{all}</select></label>
          <label>Условие<select value={r.mode} onChange={ev=>edit({mode:ev.target.value as Rule['mode']})}>{options(modes)}</select></label>
          {r.mode==='quorum'&&<label>Минимум узлов<input type="number" min="1" value={r.k} onChange={ev=>edit({k:+ev.target.value})}/></label>}
          {r.mode==='queue'&&<label>Запас, мин<input type="number" min="0" value={r.buffer} onChange={ev=>edit({buffer:+ev.target.value})}/></label>}
          {(r.mode==='any'||r.mode==='quorum')&&<>
            <label>Переключение подтверждено<select value={r.switching} onChange={ev=>edit({switching:ev.target.value as Rule['switching']})}>{options(yesNo)}</select></label>
            <label>Мощности достаточно<select value={r.capacity} onChange={ev=>edit({capacity:ev.target.value as Rule['capacity']})}>{options(yesNo)}</select></label>
          </>}
          <label>Достоверность<select value={r.certainty} onChange={ev=>edit({certainty:ev.target.value as Rule['certainty']})}>{options(certaintyLabels)}</select></label>
          <label>Основание<input value={r.source} onChange={ev=>edit({source:ev.target.value})}/></label>
          <label>Дата основания<input type="date" value={r.date} onChange={ev=>edit({date:ev.target.value})}/></label>
        </div>
        <b>Ресурсы</b>{choices(r.resources,resources=>edit({resources}),r.consumer)}
        <button onClick={()=>{pick(0);change({rules:e.rules.filter((_,i)=>i!==selected),move:-1,from:'',to:''});}}>Удалить правило из эксперимента</button>
      </>}
    </details>
    <details><summary>Перенос ВМ или замена ресурса</summary>
      <div className="registry-grid">
        <label>Изменить зависимость<select value={e.move} onChange={ev=>changeRule(+ev.target.value)}><option value="-1">Без изменений</option>{e.rules.map((x,i)=><option key={i} value={i}>{name(x.consumer)} → {x.resources.map(name).join(', ')}</option>)}</select></label>
        {e.move>=0&&<>
          <label>Заменить<select value={e.from} onChange={ev=>change({from:ev.target.value})}>{e.rules[e.move].resources.map(x=><option key={x} value={x}>{name(x)}</option>)}</select></label>
          <label>Новый ресурс<select value={e.to} onChange={ev=>change({to:ev.target.value})}><option value="">Выберите ресурс</option>{all}</select></label>
        </>}
      </div>
    </details>
    {result.error&&<p role="alert">{result.error}</p>}
    {result.current&&<>
      <h3>Последствия · {e.minutes} мин</h3>
      <small>Дата эксперимента · {e.date}. Перед переходом на схему сохраните параметры, если хотите использовать их повторно.</small>
      {!e.rules.length&&<p>Добавьте правила зависимостей для расчёта последствий.</p>}
      <p>Затронуты · {affected.map(o=>o.name+(owners.get(o.id)?' ('+owners.get(o.id)+')':'')).join(', ')||(e.failed.length?'по известным правилам затронутые функции не выявлены. Это не гарантирует безопасность работ.':'выберите ресурс для расчёта')}</p>
      {result.risks.map(x=><p key={x.group+x.id}>Общая точка отказа · <b>{name(x.id)}</b> для {name(x.group)}. Разнесите резервные узлы по независимым ресурсам.{e.move>=0&&(result.remaining.some(y=>y.id===x.id&&y.group===x.group)?' В плане риск сохраняется.':' В плане эта точка устранена.')}</p>)}
      {result.remaining.filter(x=>!result.risks.some(y=>y.id===x.id&&y.group===x.group)).map(x=><p key={x.id+x.group}>Новая общая точка отказа в плане · {name(x.id)} для {name(x.group)}</p>)}
      {e.move>=0&&<p>План · {name(e.rules[e.move].consumer)} переносится с {name(e.from)} на {name(e.to)}. Отказы те же.</p>}
      <small>Основная оценка исключает гипотезы. Вторая колонка учитывает их. Раскройте строку для проверки цепочки.</small>
      <div className="impact-table"><div className="impact-row"><b>Функция</b><b>Сейчас</b><b>С гипотезами</b>{e.move>=0&&<b>По плану</b>}</div>
      {visible.map(o=>{
        const current=result.current.get(o.id)!;
        const cell=(x:Verdict)=><span data-state={x.state}>{x.state===0&&uncovered.length?'Недостаточно данных':states[x.state]}{x.reserve&&<small>Резерв · {x.reserve}</small>}</span>;
        return <details key={o.id}><summary><span className="impact-row"><b>{o.name}</b>{cell(current)}{cell(result.withHyp.get(o.id)!)}{e.move>=0&&cell(result.after.get(o.id)!)}</span></summary>
          <p>{current.state===0&&uncovered.length?'Отказ не связан с функцией подтверждёнными правилами. Проверьте цепочку потребления.':current.reason} · {owners.get(o.id)||'Владелец не указан'}</p>
          {explanation(o.id,result.current)}
          {result.withHyp.get(o.id)!.state!==current.state&&<p>С гипотезами · {result.withHyp.get(o.id)!.reason}</p>}
          {e.move>=0&&<p>По плану · {result.after.get(o.id)!.reason}</p>}
        </details>;
      })}</div>
      {!historical&&<button disabled={!e.failed.length} onClick={()=>preview(new Map([...result.current].filter(([,v])=>v.state||v.reserve==='Исчерпан').map(([id,v])=>[id,'Эксперимент · '+(v.state?states[v.state]:'Нет резерва')])))}>Показать на схеме</button>}
    </>}
  </>;
}
