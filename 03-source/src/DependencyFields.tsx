import type {Project,Relation} from './domain';
import {ruleStatus} from './diagram-model';

export function DependencyFields({project,value,onChange}:{project:Project;value:Relation;onChange:(r:Relation)=>void}){
  const a=value.properties??{},required=a.dependency==='required';
  function patch(changes:Record<string,string>){
    const properties={...a,...changes};
    for(const k of Object.keys(changes))if(!properties[k])delete properties[k];
    onChange({...value,properties});
  }
  const preview={...project,relations:project.relations.map(r=>r.id===value.id?value:r)};
  return <section className="canvas-inspector-section">
    <strong>Расчёт отказов</strong>
    <p role="status">{ruleStatus(preview,value)}</p>
    {!required&&value.certainty!=='confirmed'&&<small>Проверьте описание и выберите «Подтверждено», чтобы задать зависимость.</small>}
    <label><input type="checkbox" checked={required} disabled={!required&&value.certainty!=='confirmed'}
      onChange={e=>patch(e.target.checked?{dependency:'required'}:{dependency:'',group:'',capacity:'',switching:''})}/> Обязательная зависимость</label>
    {required&&<>
      <label>Группа взаимозаменяемых ресурсов<input value={a.group||''} onChange={e=>patch({group:e.target.value})}/></label>
      <small>Для резерва задайте одинаковую группу у зависимостей одного потребителя. Достаточно одного исправного ресурса.</small>
      {a.group&&<>
        <label><input type="checkbox" checked={a.switching==='yes'} onChange={e=>patch({switching:e.target.checked?'yes':''})}/> Переключение подтверждено</label>
        <label><input type="checkbox" checked={a.capacity==='yes'} onChange={e=>patch({capacity:e.target.checked?'yes':''})}/> Мощность подтверждена</label>
      </>}
    </>}
  </section>;
}
