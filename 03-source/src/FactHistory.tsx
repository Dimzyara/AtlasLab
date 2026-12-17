import {useState} from 'react';
import {certaintyLabels, uid, type Project} from './domain';
import {traceEntity, recordDecision} from './provenance';

type Props={project:Project;entityKey:string;readOnly:boolean;update:(fn:(p:Project)=>Project)=>boolean};
const state={current:'Актуально',stale:'Срок истёк',undated:'Дата наблюдения неизвестна'};
const date=(s:string)=>new Date(s).toLocaleString('ru-RU');

function FieldHistory({data,entityKey,update,readOnly}:Omit<Props,'project'>&{data:ReturnType<typeof traceEntity>[number]}){
  const [value,setValue]=useState(''),[reason,setReason]=useState('');
  const {rule,decision,preferred,rows,history,conflict}=data;
  const basis=rows.filter(row=>!row.superseded).map(row=>row.observation.id);
  function apply(){
    const next={id:uid(),entityKey,field:rule.id,value:value.trim(),basis,reason:reason.trim(),decidedAt:new Date().toISOString()};
    if(update(p=>recordDecision(p,next))){setValue('');setReason('');}
  }
  return <details>
    <summary><strong>{rule.name} · {data.value??'Не установлено'}</strong>
      {conflict?' · Расхождение':''}{decision?' · Решение инженера':''}</summary>
    {decision?<p>{decision.reason}</p>:<p>{preferred?'По данным источника «'+preferred.source.name+'»':'Нет однозначного актуального подтверждения'}</p>}
    <small>Срок актуальности наблюдений в днях — {rule.ttlDays}</small>
    {rows.map(({observation:f,snapshot:s,binding:b,source,freshness,superseded})=>
      <article className="record" key={f.id}>
        <strong>{source.name} · {f.value}</strong>
        <small>{certaintyLabels[f.certainty]} · {superseded?'Предыдущее значение':state[freshness]}
          {decision?.basis.includes(f.id)?' · Основание решения':''}</small>
        <div>{s.scope} · {b.externalType} {b.externalId} · {f.locator}</div>
        <small>Наблюдение — {s.observedAt?date(s.observedAt):'дата неизвестна'} · Импорт — {date(s.importedAt)}</small>
      </article>)}
    {history.length>0&&<details><summary>История решений ({history.length})</summary>
      {history.slice().reverse().map(d=><article className="record" key={d.id}>
        <strong>{d.value} · {date(d.decidedAt)}</strong><div>{d.reason}</div>
        {rows.filter(r=>d.basis.includes(r.observation.id)).map(r=><small key={r.observation.id}>
          {r.source.name} · {r.observation.locator} · {r.observation.value} · {date(r.snapshot.importedAt)}
        </small>)}
      </article>)}
    </details>}
    {!readOnly&&<details><summary>Новое решение по полю «{rule.name}»</summary>
      <small>Основанием станут последние наблюдения по этому полю. Прежние решения останутся в истории.</small>
      <label>Принятое значение<input value={value} onChange={e=>setValue(e.target.value)}/></label>
      <label>Обоснование<textarea value={reason} onChange={e=>setReason(e.target.value)}/></label>
      <button type="button" disabled={!value.trim()||!reason.trim()} onClick={apply}>Применить решение</button>
    </details>}
  </details>;
}

export function FactHistory({project,entityKey,...props}:Props){
  if(project.version!==2||!entityKey)return null;
  const fields=traceEntity(project,entityKey,Date.now());
  return fields.length?<section className="fact-history" style={{overflowWrap:'anywhere'}}><h3>Происхождение данных</h3>
    {fields.map(data=><FieldHistory key={data.rule.id} data={data} entityKey={entityKey} {...props}/>)}
  </section>:null;
}
