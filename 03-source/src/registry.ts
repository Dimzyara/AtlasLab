import {uid,validate,type Project,type InventorySelection,type ObjectModel} from './domain';
import {expirePlacement} from './inventory-match';
import {snapshot} from './advanced-model';
import {withProvenance} from './provenance';
import type {Sheet} from './xlsx';

export const hostLabels={key:'ID хоста',name:'Хост',title:'Название',address:'Адреса',monitoring:'Мониторинг включён',availability:'Доступность',groups:'Группы',templates:'Шаблоны',proxy:'Proxy',tags:'Теги',owner:'Владелец',environment:'Окружение'};
export const labels={...hostLabels,hypervisor:'Узел размещения',cluster:'Кластер',datastore:'Хранилища',ou:'Подразделение',adGroups:'Группы AD',service:'Сервис',dashboard:'Дашборд',metric:'Метрика',datasource:'Источник данных',reference:'Кандидат связи',fragment:'Фрагмент',document:'Документ'};
export type Field=keyof typeof labels;
export const fields=Object.keys(hostLabels) as Field[];
const allFields=Object.keys(labels) as Field[];
export type RecordKind='host'|'vmware.vm'|'ad.computer'|'cmdb.ci'|'grafana.panel'|'config.reference';
export type Mapping=Partial<Record<Field,string>>;
export type Action='accept'|'skip'|'later'|'create'|string;
type Change={field:Field;before:string;after:string;manual?:string};
export type Entry={line:number;key:string;name:string;status:string;reason:string;changes:Change[];target?:string;candidates:ObjectModel[];values:Mapping};
const norm=(value:string)=>value.trim().toLowerCase().replace(/\.$/,'');
export function inspect(p:Project,sheet:Sheet,map:Mapping,sourceId:string,at:string|null,kind:RecordKind="host"){
  const indices=new Map<Field,number>();
  for(const field of allFields){
    const header=map[field];
    if(!header)continue;
    const i=sheet.headers.indexOf(header);
    if(i<0||indicesHas(indices,i)||sheet.headers.lastIndexOf(header)!==i)throw Error('Проверьте повторяющийся столбец «'+header+'».');
    indices.set(field,i);
  }
  if(!indices.has('key')||!indices.has('name'))throw Error('Сопоставьте уникальный ID и имя хоста.');
  const guid=kind==='vmware.vm'||kind==='ad.computer';
  const normalizeId=(id:string)=>guid?id.toLowerCase():id;
  const counts=new Map<string,number>();
  for(const row of sheet.rows){
    const id=normalizeId(row.cells[indices.get('key')!]||'');
    counts.set(id,(counts.get(id)||0)+1);
  }
  const sources=p.sourceBindings?.filter(b=>b.sourceId===sourceId&&b.externalType===kind)||[];
  const byKey=new Map(sources.map(b=>[b.externalId,b]));
  const hosts=new Map(p.hosts?.map(h=>[h.id,h]));
  const objects=new Map(p.objects.map(o=>['o:'+o.id,o]));
  const snaps=new Map(p.factSnapshots?.map(s=>[s.id,s]));
  const prior=new Map<string,Map<string,{value:string;date:string}>>();
  for(const f of p.observations||[]){
    const data=prior.get(f.bindingId)??new Map();
    const date=snaps.get(f.snapshotId)?.observedAt||'';
    if(!data.has(f.field)||date>=data.get(f.field).date)data.set(f.field,{value:f.value,date});
    prior.set(f.bindingId,data);
  }
  const manual=new Map(p.decisions?.map(d=>[JSON.stringify([d.entityKey,d.field]),d.value]));
  const names=new Map<string,ObjectModel[]>();
  function add(name:string,o:ObjectModel){
    if(name)names.set(norm(name),[...(names.get(norm(name))||[]),o]);
  }
  for(const o of p.objects)if(o.kind==='infrastructure'){
    const h=hosts.get(o.hostId||'');add(o.name,o);if(h){add(h.name,o);add(h.address,o);}
  }
  const environments=new Map<string,string>();
  for(const b of p.sourceBindings||[]){
    const env=prior.get(b.id)?.get('environment')?.value;
    if(env)environments.set(b.entityKey,norm(env));
  }
  const seen=new Set<string>(),entries:Entry[]=[];
  for(const row of sheet.rows){
    const values:Mapping={};
    let error='';
    for(const [field,i] of indices){
      const value=row.cells[i];
      if(row.invalid.includes(i))error='Формула или ошибка в столбце «'+map[field]+'»';
      if(value)values[field]=value;
    }
    const key=normalizeId(values.key||''),name=values.name||'';
    if(!key||!name)error||='Нужны ID и имя хоста';
    else if(guid&&!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(key))error='Нужен идентификатор UUID в формате 8-4-4-4-12';
    else if(counts.get(key)!>1)error='Повтор ID в книге';
    if(key)seen.add(key);
    if(values.monitoring){
      const flag=norm(values.monitoring);
      if(['true','1','да','включён','включен'].includes(flag))values.monitoring='Включён';
      else if(['false','0','нет','выключен'].includes(flag))values.monitoring='Выключен';
      else error='Неизвестный статус мониторинга';
    }
    const link=byKey.get(key),obj=link&&objects.get(link.entityKey),host=hosts.get(obj?.hostId||'');
    if(link&&(!obj||!host))error='Привязка не ведёт к узлу размещения';
    const target=obj?.id,old=link&&prior.get(link.id);
    const candidates=link?[]:[...new Set([...(names.get(norm(name))||[]),...(names.get(norm(values.address||''))||[])])];
    const eligible=candidates.filter(o=>!values.environment||!environments.has('o:'+o.id)||environments.get('o:'+o.id)===norm(values.environment));
    const changes:Change[]=[];
    for(const field of allFields){
      const after=values[field];
      if(!after||field==='key')continue;
      const previous=old?.get(field);
      const before=previous?.value??(field==='name'?host?.name:field==='address'?host?.address:'')??'';
      if(!previous||before!==after){
        if(previous?.date&&(!at||at<previous.date))error='Нет даты или запись старее уже принятой';
        const current=field==='address'?host?.address:field==='name'?host?.name:undefined;
        const protectedValue=manual.get(JSON.stringify([link?.entityKey,field]))??
          (current!==undefined&&current!==before?current:undefined);
        changes.push({field,before,after,manual:protectedValue});
      }
    }
    const status=error?'Ошибка':link?changes.length?'Изменено':'Без изменений':candidates.length?'Спорно':'Новый';
    entries.push({line:row.line,key,name,status,reason:error||(link?'Совпал внешний ID':eligible.length!==candidates.length?'Разные окружения. Несовместимые карточки исключены.':candidates.length?'Совпадение имени или адреса требует проверки':'Новый внешний ID'),target,candidates:eligible,changes,values});
  }
  for(const b of sources)if(!seen.has(b.externalId))entries.push({line:0,key:b.externalId,name:objects.get(b.entityKey)?.name||'',status:'Отсутствует',reason:'Нет в выборке. Узел сохраняется.',changes:[],candidates:[],values:{}});
  return entries;
}
function indicesHas(map:Map<Field,number>,index:number){return [...map.values()].includes(index);}

export function importRows(p:Project,entries:Entry[],actions:Record<number,Action>,source:{id:string;name:string},scope:string,at:string|null,sheet:string,kind:RecordKind="host",selection?:InventorySelection){
  const selected=entries.filter(e=>['Новый','Изменено','Спорно'].includes(e.status)&&!['skip','later'].includes(actions[e.line]||'later'));
  if(!selected.length&&!selection)throw Error('Выберите записи для применения.');
  const stamp=new Date().toISOString();
  if(!source.name.trim()||!scope.trim()||(at&&at>stamp))throw Error('Укажите источник, область и дату не позже текущей.');
  const base=snapshot(p,'До импорта · '+source.name+' · '+stamp);
  const next=base.version===1?withProvenance(base,{factSources:[],factSnapshots:[],fieldRules:[],sourceBindings:[],observations:[],decisions:[]}):structuredClone(base);
  if(!next.factSources!.some(s=>s.id===source.id))next.factSources!.push(source);
  const snap=uid();
  if(selection){
    const unaccepted=entries.some(e=>e.line&&e.status!=='Без изменений'&&!selected.includes(e));
    const lines=new Map(entries.filter(e=>e.line).map(e=>[e.key,e.line]));
    selection={...selection,complete:selection.complete&&!unaccepted&&!selection.unknown,sheet,lines:selection.keys.map(k=>lines.get(k)!)};
  }
  next.factSnapshots!.push({...(selection?{inventory:selection}:{}),id:snap,sourceId:source.id,scope,observedAt:at,importedAt:stamp});
  const hosts=next.hosts??=[],objects=new Map(next.objects.map(o=>[o.id,o]));
  const hostIndex=new Map(hosts.map(h=>[h.id,h]));
  const bound=new Map(next.sourceBindings!.filter(b=>b.sourceId===source.id&&b.externalType===kind).map(b=>[b.externalId,b]));
  const used=new Set([...bound.values()].map(b=>b.entityKey));
  const viewId='registry-'+source.id+(kind==='host'?'':'-'+kind);
  let view=next.views.find(v=>v.id===viewId);
  if(!view){view={id:viewId,name:'Реестр · '+source.name,purpose:'deployment',placements:[],relationIds:[]};next.views.push(view);}
  const placed=new Set(view.placements.map(x=>x.objectId));
  for(const e of selected){
    const action=actions[e.line];
    const match=e.candidates.find(o=>'link:'+o.id===action);
    if(e.status==='Спорно'&&!match&&action!=='create')throw Error('Уточните совпадение в строке '+e.line);
    let obj=objects.get(e.target||match?.id||'');
    if(!obj){
      obj={id:uid(),kind:'infrastructure',name:e.name,summary:e.values.title||'',description:'',source:source.name,certainty:'confirmed'};
      next.objects.push(obj);objects.set(obj.id,obj);
    }
    let h=hostIndex.get(obj.hostId||'');
    if(!h){
      h={id:uid(),name:e.name,address:e.values.address||'',description:''};
      hosts.push(h);hostIndex.set(h.id,h);obj.hostId=h.id;
    }
    const entityKey='o:'+obj.id;
    let binding=bound.get(e.key);
    if(!binding){
      if(!['grafana.panel','config.reference'].includes(kind)&&used.has(entityKey))throw Error('Узел уже связан с другой записью этого источника. Строка '+e.line);
      binding={id:uid(),sourceId:source.id,externalType:kind,externalId:e.key,entityKey};
      next.sourceBindings!.push(binding);used.add(entityKey);
    }
    for(const c of e.changes){
      if(kind==='vmware.vm'&&(c.field==='hypervisor'||c.field==='datastore')&&c.before!==c.after)expirePlacement(next,binding.id,c.field);
      if(kind==='host'&&!match&&c.manual===undefined){
        if(c.field==='address'&&h.address===c.before)h.address=c.after;
        if(c.field==='name'&&h.name===c.before){h.name=c.after;if(obj.name===c.before)obj.name=c.after;}
      }
      let rule=next.fieldRules!.find(r=>r.id===c.field);
      if(!rule){
        rule={id:c.field,name:labels[c.field],priority:[source.id],ttlDays:c.field==='monitoring'?7:30};
        next.fieldRules!.push(rule);
      }
      next.observations!.push({id:uid(),bindingId:binding.id,snapshotId:snap,field:c.field,value:c.after,locator:sheet+', строка '+e.line+', '+labels[c.field],certainty:c.field==='reference'?'hypothesis':'confirmed'});
    }
    if(!placed.has(obj.id)){const n=placed.size;view.placements.push({objectId:obj.id,x:60+(n%4)*340,y:70+Math.floor(n/4)*230});placed.add(obj.id);}
  }
  validate(next);
  return next;
}
