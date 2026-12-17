import {useState} from 'react';
import {confirmResource} from './auto-view';
import type {Project} from './domain';

export function ResourceQuestion({p,vm,field,update,readOnly}:{p:Project;vm:string;field:'hypervisor'|'datastore';update:(fn:(p:Project)=>Project)=>boolean;readOnly:boolean}){
  const b=p.sourceBindings!.find(x=>x.externalType==='vmware.vm'&&x.entityKey==='o:'+vm)!;
  const fact=p.observations?.filter(x=>x.bindingId===b.id&&x.field===field).at(-1);
  const [target,pick]=useState(''),[name,rename]=useState(fact?.value||''),[basis,explain]=useState(fact?fact.locator+' · '+fact.value:'');
  return <details><summary>{field==='hypervisor'?'На каком хосте работает ВМ?':'Какое хранилище требуется ВМ?'} {fact?'Предложение · '+fact.value:'Нет сведений'}</summary>
    <p>Проверьте один ресурс. Подтверждение добавит обязательную зависимость в модель. Для общего ресурса выберите существующую карточку.</p>
    <fieldset disabled={readOnly}>
    <label>Ресурс<select value={target} onChange={e=>pick(e.target.value)}><option value="">Создать карточку</option>
      {p.objects.filter(o=>o.id!==vm&&['store','infrastructure'].includes(o.kind)).map(o=><option key={o.id} value={o.id}>{o.name} · {o.id.slice(-6)}</option>)}</select></label>
    {!target&&<label>Имя ресурса<input value={name} onChange={e=>rename(e.target.value)}/></label>}
    <label>Основание<input value={basis} onChange={e=>explain(e.target.value)}/></label>
    <button disabled={!basis.trim()||(!target&&!name.trim())} onClick={()=>update(base=>confirmResource(base,vm,field,target,name,basis,b.id))}>Подтвердить зависимость</button>
    </fieldset></details>;
}
