import {uid,validate,type Project} from './domain';
import {snapshot} from './advanced-model';

export function expirePlacement(p:Project,id:string,field?:string){
  for(const r of p.relations){
    const a=r.properties;
    if(a?.vmBinding!==id||field&&a.placement!==field)continue;
    delete a.dependency;
    delete a.vmBinding;
    a.expired='yes';
    r.certainty='unknown';
    r.name='Прежнее размещение · проверить';
  }
}

export function moveBinding(p:Project,id:string,target:string){
  const next=structuredClone(snapshot(p,'До изменения привязки'));
  const b=next.sourceBindings?.find(row=>row.id===id);
  if(!b)throw Error('Запись больше не доступна.');
  const old=next.objects.find(o=>'o:'+o.id===b.entityKey);
  const related=new Set(next.observations?.filter(f=>f.bindingId===id).map(f=>f.id));
  if(!old||next.decisions?.some(d=>d.basis.some(k=>related.has(k))))
    throw Error('Привязка служит основанием ручного решения. Проверьте решения в карточке.');
  const facts=next.observations!.filter(o=>o.bindingId===id);
  expirePlacement(next,id);
  if(target){
    const env=(key:string)=>next.observations?.filter(o=>o.bindingId===key&&o.field==='environment').at(-1)?.value.trim().toLowerCase();
    const own=env(id);
    if(own&&next.sourceBindings?.some(x=>x.entityKey==='o:'+target&&env(x.id)&&env(x.id)!==own))
      throw Error('Окружения различаются. Проверьте исходные строки.');
  }
  if(!target){
    const name=facts.filter(f=>f.field==='name').at(-1)?.value||b.externalId;
    const host={id:uid(),name,address:facts.filter(f=>f.field==='address').at(-1)?.value||'',description:''};
    (next.hosts??=[]).push(host);
    target=uid();
    next.objects.push({id:target,hostId:host.id,name,kind:'infrastructure',source:next.factSources!.find(s=>s.id===b.sourceId)!.name,description:'',summary:'',certainty:'confirmed'});
  }
  if(!next.objects.some(o=>o.id===target&&o.kind==='infrastructure'&&o.hostId))throw Error('Выберите узел размещения.');
  if(!['grafana.panel','config.reference'].includes(b.externalType)&&next.sourceBindings!.some(x=>
    x.externalType===b.externalType&&x.sourceId===b.sourceId&&x.entityKey==='o:'+target))throw Error('На этом узле уже есть запись источника.');
  const view=next.views.find(v=>v.id==='registry-'+b.sourceId+(b.externalType==='host'?'':'-'+b.externalType));
  b.entityKey='o:'+target;
  if(view){
    const stillUsed=next.sourceBindings!.some(x=>x.sourceId===b.sourceId&&x.externalType===b.externalType&&x.entityKey==='o:'+old.id);
    const placement=view.placements.find(x=>x.objectId===old.id);
    if(!stillUsed&&!view.relationIds.length)view.placements=view.placements.filter(x=>x.objectId!==old.id);
    if(!view.placements.some(x=>x.objectId===target)){
      const n=view.placements.length;
      view.placements.push(!stillUsed&&placement&&!view.relationIds.length?{...placement,objectId:target}:{objectId:target,x:60+(n%4)*340,y:70+Math.floor(n/4)*230});
    }
  }
  validate(next);
  return next;
}

export function compareVMs(p:Project,zabbix:string,now:number){
  const snapshots=p.factSnapshots||[],bindings=p.sourceBindings||[];
  const latest=(schema:string,id:string)=>snapshots.filter(s=>s.sourceId===id&&s.inventory?.schema===schema).at(-1);
  const z=latest('atlas.zabbix.v1',zabbix);
  const fresh=(s:typeof z)=>s?.observedAt&&Date.parse(s.observedAt)<=now&&now-Date.parse(s.observedAt)<=7*86400000;
  const monitored=new Set(z?.inventory?.keys);
  const links=new Map(bindings.filter(b=>b.sourceId===zabbix&&b.externalType==='host'&&monitored.has(b.externalId)).map(b=>[b.entityKey,b]));
  const names=new Map(p.objects.map(o=>['o:'+o.id,o.name]));
  const facts=new Map(p.observations?.filter(x=>x.field==='environment').map(x=>[x.bindingId,x.value.toLowerCase()]));
  function locate(s:typeof z,key?:string){
    if(!s?.inventory||!key)return;
    const i=s.inventory.keys.indexOf(key);
    if(i>=0)return s.inventory.lines?s.inventory.sheet+', строка '+s.inventory.lines[i]:'ID '+key;
  }
  const rows=[];
  for(const vm of bindings.filter(b=>b.externalType==='vmware.vm')){
    const v=latest('atlas.vmware.v1',vm.sourceId);
    const host=links.get(vm.entityKey),env=facts.get(vm.id),other=host&&facts.get(host.id);
    let reason='',state='Сравнение невозможно';
    if(!z||!v)reason='Загрузите обе выборки с указанием источника.';
    else if(!z.observedAt||!v.observedAt)reason='Дата неизвестна. Укажите время наблюдения.';
    else if(!fresh(z)||!fresh(v))reason='Устаревшая выборка. Обновите снимки за последние 7 дней.';
    else if(z.inventory!.area!==v.inventory!.area)reason='Разный охват. Выберите одну область для обеих выгрузок.';
    else if(!v.inventory!.keys.includes(vm.externalId))reason='ВМ вне последней выборки. Проверьте охват VMware.';
    else if(env&&other&&env!==other)reason='Разные окружения. Проверьте привязку.';
    else if(host){state='Найдена в выборке';reason='Обе записи привязаны к одной карточке.';}
    else if(z.inventory!.unknown||v.inventory!.unknown)reason='Полнота неизвестна. Проверьте фильтры и укажите полноту при импорте.';
    else if(!z.inventory!.complete||!v.inventory!.complete)reason='Неполная выборка. Проверьте пропущенные строки и фильтры.';
    else {state='Не найдена в сопоставимой выборке';reason='Нет привязки в полной выборке. Проверьте соответствие вручную.';}
    rows.push({id:vm.id,vm,v,z,host,vmLine:locate(v,vm.externalId),hostLine:locate(z,host?.externalId),env,name:names.get(vm.entityKey),state,reason,status:state+' · '+reason});
  }
  return rows;
}
export function missingVMs(p:Project,zabbix:string,now:number){
  return compareVMs(p,zabbix,now).filter(r=>r.state!=='Найдена в выборке');
}
