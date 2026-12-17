import {uid,validate,kinds,type Project} from './domain';
import {withProvenance} from './provenance';
import {snapshot} from './advanced-model';

type Header={api:1;id:string;version:number;name:string};
type Match={id:string;pattern:string;team:string;category:string};
export type Profile=Header&{type:'profile';ttlDays:number;priority:string[];rules:Match[]};
export type Module=Header&{type:'module'}&(
  {operation:'classify';kinds:string[];match:'prefix'|'suffix'}|
  {operation:'import';columns:{id:string;category:string;team:string}}
);
export type Definition=Module|Profile;
export type Installation={current:Module;previous?:Module;enabled:boolean};
export type Library={modules:Installation[];profiles:Profile[];active:string};
export const empty=():Library=>({modules:[],profiles:[],active:''});
export const storage='service-atlas.extensions.1';
function ensure(ok:unknown,reason:string):asserts ok{if(!ok)throw Error(reason);}
function exact(x:unknown,keys:string[]){
  ensure(x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k)),'Проверьте обязательные поля. Лишние поля и команды запрещены.');
}
const text=(x:unknown):x is string=>typeof x==='string'&&!!x.trim()&&x===x.trim()&&x.length<=180&&!/[\x00-\x1f]/.test(x);
const key=(x:unknown)=>text(x)&&/^[a-z][a-z0-9.-]{0,62}$/.test(x);
const unique=(x:unknown):x is string[]=>Array.isArray(x)&&x.length<=100&&new Set(x).size===x.length;
const header=['api','id','version','name','type'];
export function definition(value:unknown):Definition{
  const x=value as Definition;
  ensure(x?.api===1,'Несовместимая версия API. Поддерживается версия 1.');
  ensure(key(x.id)&&text(x.name)&&Number.isSafeInteger(x.version)&&x.version>0,'Проверьте ID, название и версию.');
  if(x.type==='profile'){
    exact(x,[...header,'ttlDays','priority','rules']);
    ensure(Number.isInteger(x.ttlDays)&&x.ttlDays>=1&&x.ttlDays<=36500&&unique(x.priority)&&x.priority.every(key),'Проверьте срок актуальности и порядок источников.');
    ensure(Array.isArray(x.rules)&&x.rules.length>0&&x.rules.length<=100,'Допускается от 1 до 100 правил.');
    for(const r of x.rules){
      exact(r,['id','pattern','team','category']);
      ensure(key(r.id)&&text(r.pattern)&&text(r.team)&&text(r.category),'Проверьте условие и результат классификации.');
    }
    ensure(unique(x.rules.map(r=>r.id)),'Повтор ID правила.');
  }else{
    ensure(x.type==='module','Ожидается профиль или модуль.');
    if(x.operation==='classify'){
      exact(x,[...header,'operation','kinds','match']);
      ensure(unique(x.kinds)&&x.kinds.length&&x.kinds.every(k=>text(k)&&Object.hasOwn(kinds,k))&&['prefix','suffix'].includes(x.match),'Неизвестный вид объекта или способ отбора.');
    }else{
      ensure(x.operation==='import','Операция запрещена. Разрешены только import и classify.');
      exact(x,[...header,'operation','columns']);exact(x.columns,['id','category','team']);
      const cols=Object.values(x.columns);
      ensure(unique(cols)&&cols.every(text),'Укажите три разных столбца.');
    }
  }
  return x;
}
export function readLibrary(raw:string|null):Library{
  if(!raw)return empty();
  const data:Library=JSON.parse(raw);
  exact(data,['modules','profiles','active']);
  ensure(Array.isArray(data.modules)&&Array.isArray(data.profiles)&&data.modules.length<=100&&data.profiles.length<=100,'Проверьте локальный каталог.');
  for(const entry of data.modules){
    ensure(typeof entry.enabled==='boolean'&&definition(entry.current).type==='module','Некорректный модуль.');
    if(entry.previous)ensure(definition(entry.previous).type==='module'&&entry.previous.id===entry.current.id,'Ошибка предыдущей версии.');
  }
  ensure(data.profiles.every(x=>definition(x).type==='profile')&&unique(data.profiles.map(x=>x.id))&&unique(data.modules.map(x=>x.current.id))&&
    (data.active===''||data.profiles.some(x=>x.id===data.active)),'Ошибка локального каталога.');
  return data;
}
export function install(lib:Library,input:Definition):Library{
  const x=definition(input);
  if(x.type==='profile'){
    const old=lib.profiles.find(a=>a.id===x.id);
    ensure(!old||x.version>old.version,'Для замены профиля увеличьте версию.');
    return {...lib,profiles:[...lib.profiles.filter(a=>a.id!==x.id),x],active:x.id};
  }
  const old=lib.modules.find(a=>a.current.id===x.id);
  ensure(!old||x.version>old.current.version,'Для обновления увеличьте версию модуля.');
  return {...lib,modules:[...lib.modules.filter(a=>a!==old),{current:x,previous:old?.current,enabled:true}]};
}
export function rollback(entry:Installation):Installation{
  ensure(entry.previous,'Нет предыдущей версии.');
  return {current:entry.previous,previous:entry.current,enabled:entry.enabled};
}

type Input={id:string;name:string;kind:string};
type RecordRow={id:string;category:string;team:string;reason:string};
function execute(m:Module,profile:Profile,objects:Input[],source:unknown){
  const rows:RecordRow[]=[];
  if(m.operation==='classify'){
    for(const o of objects){
      if(!m.kinds.includes(o.kind))continue;
      const name=o.name.trim().toLowerCase();
      const rule=profile.rules.find(r=>m.match==='prefix'?name.startsWith(r.pattern.toLowerCase()):name.endsWith(r.pattern.toLowerCase()));
      if(rule)rows.push({id:o.id,category:rule.category,team:rule.team,reason:rule.id+' · '+(m.match==='prefix'?'начало':'конец')+' имени «'+rule.pattern+'»'});
    }
  }else{
    ensure(Array.isArray(source)&&source.length>0&&source.length<=5000,'Выберите JSON с массивом от 1 до 5000 строк.');
    const {id,category,team}=m.columns;
    for(const [index,row] of source.entries()){
      exact(row,[id,category,team]);
      rows.push({id:row[id],category:row[category],team:row[team],reason:'Строка '+(index+1)+' · '+category+', '+team});
    }
  }
  return rows;
}
const sourceId=(id:string)=>'a7.'+id;
export function preview(p:Project,lib:Library,id:string,data:unknown,observedAt:string){
  const module=lib.modules.find(x=>x.enabled&&x.current.id===id)?.current;
  const profile=lib.profiles.find(x=>x.id===lib.active);
  ensure(module&&profile,'Подключите модуль и выберите профиль.');
  definition(module);definition(profile);
  ensure(Number.isFinite(Date.parse(observedAt))&&Date.parse(observedAt)<=Date.now()&&new Date(observedAt).toISOString()===observedAt,'Укажите дату наблюдения не позже текущей.');
  const source=sourceId(id);
  ensure(!p.factSnapshots?.some(s=>s.sourceId===source&&s.observedAt&&Date.parse(s.observedAt)>=Date.parse(observedAt)),'Уже принят снимок с такой же или более поздней датой.');
  const objects=p.objects.map(({id,name,kind})=>({id,name,kind}));
  const rows=execute(module,profile,module.operation==='classify'?objects:[],data);
  ensure(rows.length<=5000,'Сократите выборку до 5000 записей.');
  const allowed=new Set(objects.map(o=>o.id)),seen=new Set<string>();
  for(const row of rows){
    ensure(text(row.id)&&allowed.has(row.id)&&!seen.has(row.id)&&text(row.category)&&text(row.team)&&text(row.reason),'Неизвестный или повторный ID, пустое либо слишком длинное значение. Весь пакет отклонён.');
    seen.add(row.id);
  }
  return {base:p,module,profile,source,rows,observedAt,stamp:JSON.stringify([module,profile,rows])};
}
export function accept(p:Project,lib:Library,plan:ReturnType<typeof preview>,data:unknown){
  ensure(plan.base===p,'Модель изменилась. Повторите проверку.');
  const fresh=preview(p,lib,plan.module.id,data,plan.observedAt);
  ensure(fresh.stamp===plan.stamp&&fresh.rows.length,'Результат устарел или пуст. Повторите проверку.');
  const {module:m,profile,source,rows,observedAt}=fresh;
  const origin=m.id+' v'+m.version+' · '+profile.id+' v'+profile.version;
  const base=snapshot(p,'До применения · '+origin);
  const next=base.version===1?withProvenance(base,{factSources:[],factSnapshots:[],fieldRules:[],sourceBindings:[],observations:[],decisions:[]}):structuredClone(base);
  const existing=next.factSources!.find(s=>s.id===source);
  if(existing)ensure(existing.name==='Модуль · '+m.id,'ID источника уже используется.');
  else next.factSources!.push({id:source,name:'Модуль · '+m.id});
  const snap=uid();
  next.factSnapshots!.push({id:snap,sourceId:source,observedAt,importedAt:new Date().toISOString(),scope:origin});
  const ids=new Set(next.factSources!.map(s=>s.id));
  const priority=profile.priority.map(sourceId).filter(x=>ids.has(x));
  const fields={category:'Класс сервиса',team:'Команда профиля'};
  for(const [key,name] of Object.entries(fields)){
    const id='a7.'+key;
    const field=next.fieldRules!.find(x=>x.id===id);
    const policy={id,name,priority,ttlDays:profile.ttlDays};
    if(field){ensure(field.name===name,'Конфликт имён полей.');Object.assign(field,policy);}
    else next.fieldRules!.push(policy);
  }
  const links=new Map(next.sourceBindings!.filter(b=>b.sourceId===source&&b.externalType==='a7.object').map(b=>[b.externalId,b]));
  for(const row of rows){
    const link=links.get(row.id)??{id:uid(),entityKey:'o:'+row.id,sourceId:source,externalType:'a7.object',externalId:row.id};
    ensure(link.entityKey==='o:'+row.id,'Привязка изменилась.');
    if(!links.has(row.id))next.sourceBindings!.push(link);
    for(const field of ['category','team'] as const)next.observations!.push({
      id:uid(),bindingId:link.id,snapshotId:snap,field:'a7.'+field,value:row[field],
      locator:origin+' · '+row.reason,certainty:'confirmed'
    });
  }
  validate(next);
  return next;
}
