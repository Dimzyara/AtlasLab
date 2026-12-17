import {useMemo,useState} from 'react';
import {certaintyLabels,uid,type AutoSpec,type Project,type Relation} from './domain';
import {ResourceQuestion} from './ResourceQuestion';
import {vmPlacement} from './impact';
import {safeImport} from './advanced-model';
import {asOf,compareEdges,coverage,exclusions,generateView,initialSpec,modes,projectGraph} from './auto-view';

type Props={p:Project;viewId:string;entity:string;readOnly:boolean;update:(fn:(p:Project)=>Project)=>boolean;open:(key:string)=>void;research:(key:string)=>void};
export function AutoViews({p,viewId,entity,readOnly,update,open,research}:Props){
  const current=p.views.find(v=>v.id===viewId);
  const root=entity.startsWith('o:')?entity.slice(2):current?.placements[0]?.objectId||p.objects[0]?.id||'';
  const [id,setId]=useState(current?.auto?viewId:'');
  const view=p.views.find(v=>v.id===id);
  const [s,set]=useState<AutoSpec>(()=>view?.auto?.spec||initialSpec(root));
  const [name,rename]=useState(view?.name||''),[reset,restore]=useState(false),[version,compare]=useState('');
  const objects=useMemo(()=>new Map(p.objects.map(o=>[o.id,o])),[p.objects]);
  const {hidden,hiddenEdges}=useMemo(()=>exclusions(reset?undefined:view),[view,reset]);
  const graph=useMemo(()=>projectGraph(p,s,hidden,hiddenEdges),[p,s,hidden,hiddenEdges]);
  const placements=useMemo(()=>vmPlacement(p),[p]);
  const machines=graph.nodes.flatMap(id=>placements.has(id)?[placements.get(id)!]:[]);
  const title=name.trim()||modes[s.mode]+' · '+(objects.get(s.root)?.name||'');
  const history=useMemo(()=>{
    const item=p.history?.find(v=>v.id===version);
    if(!item)return;
    try{
      const prior=safeImport(item.payload);
      const old=projectGraph(prior,s,hidden,hiddenEdges);
      return {prior,changes:compareEdges(old.edges,graph.edges),limited:old.truncated||graph.truncated};
    }catch{return {error:'Не удалось прочитать сохранённую версию.'};}
  },[version,p.history,s,graph,hidden,hiddenEdges]);
  function change(patch:Partial<AutoSpec>){set({...s,...patch});}
  function apply(){
    const target=id||uid();
    if(update(base=>generateView(base,s,target,title,reset)))open('v:'+target);
  }
  const caption=(model:Project,r:Relation)=>[model.objects.find(o=>o.id===r.from)?.name,r.name,model.objects.find(o=>o.id===r.to)?.name].join(' → ');
  const inspect=(key:string,label:string)=><button key={key} onClick={()=>research(key)}>{label}</button>;
  return <section className="registry">
    <div className="registry-grid">
      <label>Схема<select value={id} onChange={e=>{
        const next=p.views.find(v=>v.id===e.target.value);
        setId(e.target.value);rename(next?.name||'');restore(false);
        if(next?.auto)set(next.auto.spec);
      }}><option value="">Новая схема</option>{p.views.filter(v=>v.auto).map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
      <label>Название<input value={name} placeholder={title} onChange={e=>rename(e.target.value)}/></label>
      <label>Начальный объект<select value={s.root} onChange={e=>change({root:e.target.value})}>
        {!objects.has(s.root)&&<option value={s.root}>Выберите объект</option>}
        {p.objects.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
      <label>Представление<select value={s.mode} onChange={e=>change({mode:e.target.value as AutoSpec['mode']})}>{Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label>Окружение<select value={s.environment} onChange={e=>change({environment:e.target.value})}><option value="">Все окружения</option>{p.environments?.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
      <label>Глубина<select value={s.depth} onChange={e=>change({depth:+e.target.value})}>{[1,2,3,4,5,6,7,8].map(n=><option key={n}>{n}</option>)}</select></label>
      <label>Направление обхода<select value={s.direction} onChange={e=>change({direction:e.target.value as AutoSpec['direction']})}><option value="both">В обе стороны</option><option value="out">По стрелкам</option><option value="in">Против стрелок</option></select></label>
      <label>Связь<select value={s.relation} onChange={e=>change({relation:e.target.value})}><option value="">Все связи</option>{[...new Set(p.relations.map(r=>r.name))].sort().map(n=><option key={n}>{n}</option>)}</select></label>
      <label>Достоверность<select value={s.certainty} onChange={e=>change({certainty:e.target.value as AutoSpec['certainty']})}><option value="">Все статусы</option>{Object.entries(certaintyLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label>Дата сведений (UTC)<input type="date" value={s.date} onChange={e=>{if(e.target.value)change({date:e.target.value});}}/></label>
    </div>
    <small>Дата ограничивает факты мониторинга и подтверждения. Структура берётся из текущей модели. Вложенность и размещение показаны точками без стрелок. Стрелки сохраняют направление из модели.</small>
    {!!(reset||hidden.length||hiddenEdges.length)&&<label><input type="checkbox" checked={reset} onChange={e=>restore(e.target.checked)}/> Вернуть убранные вручную элементы</label>}

    <div className="action-row"><button className="primary" disabled={readOnly||!graph.nodes.length} onClick={apply}>{id?'Обновить схему':'Создать схему'}</button>
    {graph.truncated&&s.limit<500&&<button onClick={()=>change({limit:Math.min(500,s.limit+40)})}>Раскрыть ещё 40</button>}</div>
    <p role="status">В выборке · {graph.nodes.length} объектов · {graph.edges.length} связей{graph.truncated?' · Показана часть модели':''}</p>
    {view&&<small>Закреплённые и добавленные вручную карточки сохранятся. Для просмотра оснований нажмите на строку ниже.</small>}
    {p.history?.length?<details><summary>Сравнить связи с версией</summary>
      <select aria-label="Версия для сравнения" value={version} onChange={e=>compare(e.target.value)}><option value="">Выберите версию</option>{p.history.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}</select>
      {history?.error&&<p role="alert">{history.error}</p>}
      {history?.limited&&<p>Сравнены только видимые окрестности. Отсутствие связи в срезе не означает её удаления.</p>}
      {history?.changes?.length===0&&<p>Изменений связей нет.</p>}
      {history?.changes?.map(c=><p key={c.id}>{c.status} · {c.from&&caption(history.prior!,c.from)}{c.from&&c.to?' / ':''}{c.to&&caption(p,c.to)}</p>)}
    </details>:null}
    <h3>Объекты и экземпляры</h3>
    {machines.length>0&&<p>ВМ на схеме · {machines.length}. Подтверждены хосты · {machines.filter(x=>x.host).length} из {machines.length}. Хранилища · {machines.filter(x=>x.storage).length} из {machines.length}. После проверки обновите схему.</p>}
    {graph.nodes.map(id=>{
      const o=objects.get(id)!;
      const instances=graph.instances.filter(i=>i.objectId===id);
      return <div key={id} className="record">{inspect('o:'+id,o.name+' · '+certaintyLabels[o.certainty])}
        {s.mode==='monitor'&&<small>{coverage(p,id,s)}</small>}
        {placements.has(id)&&(['hypervisor','datastore'] as const).map(field=>placements.get(id)![field==='hypervisor'?'host':'storage']?null:<ResourceQuestion key={id+field} vm={id} field={field} p={p} update={update} readOnly={readOnly}/>)}
        {instances.map(i=><small key={i.id}>{i.name} · {p.hosts?.find(h=>h.id===i.hostId)?.name}</small>)}
        {s.mode==='deployment'&&!instances.length&&!o.hostId&&<small>Нет сведений о размещении</small>}
      </div>;
    })}
    <h3>Связи и основания</h3>
    {!graph.edges.length&&<p>Связей по заданным условиям нет.</p>}
    {graph.edges.map(r=><div className="record" key={r.id}>{inspect('r:'+r.id,caption(p,r)+' · '+certaintyLabels[r.certainty])}
      <small>{r.properties?.dependency==='required'?'Обязательная зависимость':'Без правила отказа'} · {r.description}</small>
      <small>{p.evidence?.filter(e=>e.entityKey==='r:'+r.id&&Date.parse(e.checkedAt)<=asOf(s)).map(e=>e.title).join(', ')||'Нет датированного подтверждения'}</small></div>)}
  </section>;
}
