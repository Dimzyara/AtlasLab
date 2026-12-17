import {useState} from 'react';
import type {Project} from './domain';
import {compareVMs,moveBinding} from './inventory-match';
type Props={project:Project;readOnly:boolean;update:(fn:(p:Project)=>Project)=>boolean};
export function Reconcile({project:p,readOnly,update}:Props){
  const [node,setNode]=useState(''),[monitor,setMonitor]=useState(''),[choice,setChoice]=useState({id:'',target:''});
  const [opened,setOpened]=useState(false);
  const [filter,setFilter]=useState(''),[limit,setLimit]=useState(25);
  const links=p.sourceBindings||[];
  if(!links.length)return null;
  const nodes=p.objects.filter(o=>o.kind==='infrastructure'&&o.hostId);
  const sources=new Map(p.factSources?.map(s=>[s.id,s.name]));
  const snaps=new Map(p.factSnapshots?.map(s=>[s.id,s]));
  const rules=new Map(p.fieldRules?.map(r=>[r.id,r.name]));
  const monitors=[...new Set(p.factSnapshots?.filter(s=>s.inventory?.schema==='atlas.zabbix.v1').map(s=>s.sourceId))];
  const current=nodes.find(o=>o.id===node)||nodes[0];
  const items=links.filter(b=>b.entityKey==='o:'+current?.id);
  const selected=monitors.includes(monitor)?monitor:monitors[0]||'';
  const options=()=>nodes.map(o=><option key={o.id} value={o.id}>{o.name} · {o.id.slice(-6)}</option>);
  const values=new Map<string,Set<string>>();
  const groups=new Map<string,NonNullable<Project['observations']>>();
  if(opened){
    for(const f of p.observations||[]){
      if(!groups.has(f.bindingId))groups.set(f.bindingId,[]);
      groups.get(f.bindingId)!.push(f);
    }
    for(const b of items){
      const last=new Map(groups.get(b.id)?.map(f=>[f.field,f.value]));
      for(const [field,value] of last){
        if(!values.has(field))values.set(field,new Set());
        values.get(field)!.add(value);
      }
    }
  }
  const rows=opened?compareVMs(p,selected,Date.now()):[];
  const shown=rows.filter(r=>!filter||r.state===filter);
  const stamp=(s:typeof rows[number]['z'])=>s?[sources.get(s.sourceId),s.inventory?.area,s.observedAt||'Дата неизвестна',s.inventory?.unknown?'Полнота неизвестна':s.inventory?.complete?'Полная':'Частичная'].join(' · '):'Нет выборки';
  return <details onToggle={e=>setOpened(e.currentTarget.open)}>
    <summary>Сверка источников и размещение ВМ</summary>
    {opened&&<>
      <h3>Покрытие ВМ в Zabbix</h3>
      <small>Выберите источник и проверьте соответствия за последние 7 дней. Наличие записи не гарантирует, что мониторинг включён.</small>
      {selected?<label>Источник Zabbix<select value={selected} onChange={e=>setMonitor(e.target.value)}>{monitors.map(id=><option key={id} value={id}>{sources.get(id)}</option>)}</select></label>:<p>Загрузите таблицу хостов с типом «Zabbix». Для проекта прошлой версии повторите сверку и зафиксируйте выборку.</p>}
      {!rows.length?<p>Загрузите XLSX с типом «VMware · размещение ВМ». Укажите Instance UUID, имя и узел размещения.</p>:<>
        <div className="action-row">{['','Найдена в выборке','Не найдена в сопоставимой выборке','Сравнение невозможно'].map(s=><button key={s} aria-pressed={filter===s} onClick={()=>{setFilter(s);setLimit(25)}}>{s||'Все ВМ'} · {rows.filter(r=>!s||r.state===s).length}</button>)}</div>
        {shown.slice(0,limit).map(r=><article className="record" key={r.id}>
          <strong>{r.name} {r.env&&'· '+r.env} · {r.state}</strong>
          <div>{r.reason}</div>
          <small>{stamp(r.v)} · {r.vmLine||'Нет строки'}<br/>{stamp(r.z)} · {r.hostLine||'Нет сопоставленной строки'}</small>
          <button onClick={()=>{setNode(r.vm.entityKey.slice(2));setChoice({id:'',target:''});document.getElementById('vm-record')?.focus();}}>Проверить привязки и историю</button>
        </article>)}
        {!shown.length&&<p>Нет ВМ с выбранным результатом.</p>}
        {shown.length>limit&&<button onClick={()=>setLimit(limit+25)}>Показать ещё ВМ</button>}
      </>}
      <h3 id="vm-record" tabIndex={-1}>История узла · {current?.name}</h3>
      <label>Карточка узла<select value={current?.id||''} onChange={e=>{setNode(e.target.value);setChoice({id:'',target:''});}}>{options()}</select></label>
      <p>Привязок · {items.length}</p>
      {[...values].filter(([,v])=>v.size>1).map(([field,v])=><p key={field}>Расхождение · {rules.get(field)} · {[...v].join(' / ')}</p>)}
      {items.map(b=><article className="record" key={b.id}>
        <strong>{sources.get(b.sourceId)} · {b.externalType} · {b.externalId}</strong>
        {[...(groups.get(b.id)||[])].reverse().map(f=><div key={f.id}>
          {f.certainty==='hypothesis'?'Гипотеза · ':''}{rules.get(f.field)} · {f.value}
          <small>{snaps.get(f.snapshotId)?.observedAt||'Дата неизвестна'} · {f.locator}</small>
        </div>)}
        {!readOnly&&(choice.id===b.id?<div>
          <label>Перенести запись<select value={choice.target} onChange={e=>setChoice({id:b.id,target:e.target.value})}><option value="">Отделить в новый узел</option>{options()}</select></label>
          <small>История источника перейдёт с записью. Исходная карточка сохранится. Изменение можно отменить.</small>
          <button disabled={choice.target===current?.id} onClick={()=>{
            if(update(base=>moveBinding(base,b.id,choice.target)))setChoice({id:'',target:''});
          }}>Подтвердить перенос</button>
          <button onClick={()=>setChoice({id:'',target:''})}>Отмена</button>
        </div>:<button onClick={()=>setChoice({id:b.id,target:''})}>Изменить привязку</button>)}
      </article>)}
    </>}
  </details>;
}
