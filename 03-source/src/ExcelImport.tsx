import {useMemo,useRef,useState} from 'react';
import {uid,type Project} from './domain';
import {readWorkbook} from './xlsx';
import {fields,inspect,importRows,labels,type Entry,type Mapping} from './registry';
import {Reconcile} from './Reconcile';
import {inventoryProfile} from './inventory';
import './registry.css';

const key=(headers:string[])=>'atlas.excel.v1.'+JSON.stringify(headers);
function mapping(headers:string[]):Mapping{
  try{
    const saved=JSON.parse(localStorage.getItem(key(headers))||'null');
    if(saved&&typeof saved==='object')return saved;
  }catch{}
  return Object.fromEntries(fields.map(f=>[f,headers.find(h=>h?.toLowerCase()===labels[f].toLowerCase())||'']));
}
const vmFields=['key','name','address','hypervisor','cluster','datastore','environment'] as const;
const vmLabels={...labels,key:'Instance UUID',name:'Имя ВМ',address:'IP'};
function vmMapping(headers:string[]):Mapping{
  const aliases={key:['Instance UUID','VM Instance UUID'],name:['VM','Имя ВМ','Name'],address:['IP','Primary IP Address','IP Address'],hypervisor:['Host','ESX Host','Узел размещения'],cluster:['Cluster','Кластер'],datastore:['Datastore','Хранилища'],environment:['Environment','Окружение']};
  try{const saved=localStorage.getItem('vm.'+key(headers));if(saved)return JSON.parse(saved);}catch{}
  return Object.fromEntries(vmFields.map(f=>[f,headers.find(h=>h&&aliases[f].some(x=>x.toLowerCase()===h.toLowerCase()))||'']));
}
type Book=Awaited<ReturnType<typeof readWorkbook>>;
type Props={onOpen:(key:string)=>void;onUndo:()=>void;project:Project;generation:number;readOnly:boolean;update:(fn:(p:Project)=>Project)=>boolean};
const statuses=['Новый','Изменено','Без изменений','Отсутствует','Спорно','Ошибка'];
function RecentImport({project,onOpen}:Pick<Props,'project'|'onOpen'>){
  const [limit,more]=useState(20);
  const snap=project.factSnapshots?.at(-1);
  const changes=useMemo(()=>{
    const rows=new Map<string,{entity:string;name:string;line:string;values:string[]}>();
    if(!snap)return [];
    const bindings=new Map(project.sourceBindings?.map(b=>[b.id,b]));
    const names=new Map(project.objects.map(o=>['o:'+o.id,o.name]));
    const before=new Map<string,string>();
    for(const o of project.observations||[]){
      const field=JSON.stringify([o.bindingId,o.field]);
      if(o.snapshotId!==snap.id){before.set(field,o.value);continue;}
      const b=bindings.get(o.bindingId);
      if(!b||!names.has(b.entityKey))continue;
      if(!rows.has(b.id))rows.set(b.id,{entity:b.entityKey,name:names.get(b.entityKey)!,line:o.locator.replace(/, [^,]+$/,''),values:[]});
      const old=before.get(field);
      rows.get(b.id)!.values.push((labels[o.field as keyof typeof labels]||o.field)+' · '+(old?old+' → ':'')+o.value);
    }
    return [...rows.values()];
  },[project,snap]);
  if(!snap||!changes.length)return null;
  return <section aria-label="Последние изменения">
    <h3>Последние изменения · {changes.length}</h3>
    <small>{project.factSources?.find(s=>s.id===snap.sourceId)?.name} · {snap.scope} · загружено {new Date(snap.importedAt).toLocaleString('ru')}</small>
    {changes.slice(0,limit).map(row=><article className="record" key={row.entity+row.line}>
      <div><button onClick={()=>onOpen(row.entity)}>{row.name}</button> · {row.line}</div>
      <details><summary>Данные источника · {row.values.length}</summary>{row.values.map(v=><div key={v}>{v}</div>)}</details>
    </article>)}
    {changes.length>limit&&<button onClick={()=>more(limit+40)}>Показать ещё</button>}
  </section>;
}
export function ExcelImport({project,generation,readOnly,update,onOpen,onUndo}:Props){
  const [applied,setApplied]=useState<Project>();
  const [filename,setFilename]=useState('');
  const [book,setBook]=useState<Book>(),[index,setIndex]=useState(0),[map,setMap]=useState<Mapping>({});
  const [source,setSource]=useState(''),[scope,setScope]=useState(''),[when,setWhen]=useState('');
  const [plan,setPlan]=useState<{base:Project;generation:number;entries:Entry[];id:string}>(),[actions,setActions]=useState<Record<number,string>>({});
  const [filter,setFilter]=useState(''),[message,setMessage]=useState(''),[limit,setLimit]=useState(40);
  const ticket=useRef(0),sheet=book?.sheets[index];
  const profile=book&&inventoryProfile(book);
  const [mode,setMode]=useState('excel'),[coverage,setCoverage]=useState('Неизвестна');
  const vm=mode==='vmware',columns=vm?vmFields:fields,titles=vm?vmLabels:labels;
  const schema=profile?book!.schema:vm?'atlas.vmware.v1':mode==='zabbix'?'atlas.zabbix.v1':'';
  const extent=profile?book!.coverage:coverage;
  const kind=profile?.kind??(vm?'vmware.vm':'host');
  const stale=plan&&(plan.base!==project||generation!==plan.generation);
  function reset(){setPlan(undefined);setMessage('');setFilter('');setLimit(40);}
  function choose(b:Book,i:number){reset();setIndex(i);
    const s=b.sheets[i],isVM=s.name.toLowerCase()==='vinfo'||!!vmMapping(s.headers).key;
    setMode(isVM?'vmware':b.studio&&s.name==='Хосты'?'zabbix':'excel');
    setMap(isVM?vmMapping(s.headers):mapping(s.headers));setCoverage('Неизвестна');}
  async function load(file:File){
    const job=++ticket.current;
    reset();setApplied(undefined);setFilename(file.name);setBook(undefined);setMessage('Чтение книги…');
    try{
      const data=await readWorkbook(file);
      if(job!==ticket.current)return;
      const format=inventoryProfile(data);
      setBook(data);setMode("excel");
      if(format){
        setIndex(data.sheets.findIndex(s=>s.name===format.sheet));
        setMap(format.columns);
      }else choose(data,Math.max(0,data.sheets.findIndex(s=>s.name==='Хосты'||s.name.toLowerCase()==='vinfo')));
      setSource(data.source);setScope(data.scope);setWhen(data.at);
    }catch(e){if(job===ticket.current)setMessage(e instanceof Error&&/[а-я]/i.test(e.message)?e.message:'Не удалось прочитать книгу XLSX. Проверьте формат файла.');}
  }
  const timestamp=()=>when?new Date(when+'Z').toISOString():null;
  function preview(){
    reset();if(!sheet)return;
    try{
      if(!source.trim()||!scope.trim())throw Error('Заполните источник и область выборки.');
      if(when&&Date.parse(when+'Z')>Date.now())throw Error('Дата наблюдения ещё не наступила.');
      const matches=project.factSources?.filter(x=>x.name.trim().toLowerCase()===source.trim().toLowerCase())||[];
      if(matches.length>1)throw Error('У источников одинаковые названия. Укажите уникальное имя.');
      const id=matches[0]?.id||uid();
      if(vm&&!map.hypervisor)throw Error('Выберите столбец узла размещения ВМ.');
      if(profile&&!when)throw Error('Укажите дату наблюдения.');
      if(schema&&when&&project.factSnapshots?.some(s=>s.sourceId===id&&s.inventory?.schema===schema&&s.observedAt&&s.observedAt>timestamp()!))
        throw Error('Уже принята более свежая выборка этого источника.');
      const entries=inspect(project,sheet,map,id,timestamp(),kind);
      setActions(Object.fromEntries(entries.map(e=>[e.line,['Новый','Изменено'].includes(e.status)?'accept':'later'])));
      setPlan({base:project,generation,entries,id});
      if(!profile)try{localStorage.setItem((vm?"vm.":"")+key(sheet.headers),JSON.stringify(map));}catch{setMessage('Профиль столбцов не сохранён.');}
    }catch(e){setMessage((e as Error).message);}
  }
  const rows=plan?.entries.filter(e=>!filter||e.status===filter)??[];
  const accepted=plan?.entries.filter(e=>e.line&&!['later','skip'].includes(actions[e.line])).length||0;
  const keys=[...new Set(plan?.entries.filter(e=>e.line&&e.key).map(e=>e.key))];
  const last=project.factSnapshots?.filter(s=>s.sourceId===plan?.id&&s.inventory?.schema===schema).at(-1);
  const refresh=!!(schema&&plan&&!accepted&&plan.entries.every(e=>!e.line||e.status==='Без изменений')&&
    (!last||last.observedAt!==timestamp()||last.inventory?.area!==scope.trim()||
     last.inventory?.complete!==(extent==='Полная')||!!last.inventory?.unknown!==(extent==='Неизвестна')||
     JSON.stringify(last.inventory?.keys)!==JSON.stringify(keys)));
  function apply(){
    if(!plan||stale||!sheet||(!accepted&&!refresh))return;
    let result:Project|undefined;
    if(update(p=>{
      if(p!==plan.base)throw Error('Модель изменилась. Повторите сверку.');
      return result=importRows(p,plan.entries,actions,{name:source.trim(),id:plan.id},schema?scope.trim()+' · '+extent:scope.trim(),timestamp(),sheet.name,kind,schema?{
        schema,area:scope.trim(),complete:extent==='Полная',unknown:extent==='Неизвестна',keys
      }:undefined);
    })){
      setApplied(result);setBook(undefined);reset();
      setMessage('Применено записей — '+accepted+'. Схема «Реестр · '+source.trim()+'».');
    }
  }
  if(readOnly)return <Reconcile project={project} update={update} readOnly/>;
  return <section className="registry">
    <Reconcile project={project} update={update} readOnly={false}/>
    <h3>Загрузить выгрузку</h3>
    <small>Загрузите Zabbix Studio и размещение ВМ по очереди в один проект. Затем откройте «Сверка источников и размещение ВМ». До применения проект не изменится.</small>
    <label className="file-picker">Выбрать XLSX<input type="file" accept=".xlsx" onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void load(f);}}/></label>
    {book&&sheet&&<>
      <p><strong>{filename}</strong> · {sheet.rows.length} строк</p>
      {!profile&&<small>{book.studio&&sheet.name==='Хосты'?'Zabbix Studio · время по полю «Снимок UTC»':'Excel'} · Отсутствующие объекты сохранятся.</small>}
      <div className="registry-grid" onChange={reset}>
        <label>Лист<select disabled={!!profile} value={index} onChange={e=>choose(book,+e.target.value)}>{book.sheets.map((s,i)=><option key={i} value={i}>{s.name}</option>)}</select></label>
        {!profile&&<label>Тип данных<select value={mode} onChange={e=>{setMode(e.target.value);setMap(e.target.value==='vmware'?vmMapping(sheet.headers):mapping(sheet.headers));setCoverage('Неизвестна');}}>
          <option value="excel">Обычный реестр</option><option value="zabbix">Zabbix · хосты</option><option value="vmware">VMware · размещение ВМ</option>
        </select></label>}
        {!profile&&schema&&<label>Полнота выборки<select value={coverage} onChange={e=>setCoverage(e.target.value)}>{['Неизвестна','Частичная','Полная'].map(x=><option key={x}>{x}</option>)}</select></label>}
        <label>Источник<input list="registry-sources" value={source} onChange={e=>setSource(e.target.value)}/></label>
        <datalist id="registry-sources">{project.factSources?.map(s=><option key={s.id}>{s.name}</option>)}</datalist>
        <label>Область выборки<input value={scope} onChange={e=>setScope(e.target.value)}/></label>
        <label>Наблюдение (UTC)<input type="datetime-local" step="1" value={when} onChange={e=>setWhen(e.target.value)}/></label>
      </div>
      {schema&&!profile&&<small>Назовите источники по-разному. Для сравнения задайте одинаковую область, например «Продажи». Выбирайте «Полная», только если выгружены все записи этой области. {vm&&'Ключ ВМ — Instance UUID. Имя и IP дают только подсказку.'}</small>}
      <small>При повторной загрузке сохраните имя источника. Без даты актуальность останется неизвестной. Пустые ячейки не очищают данные.</small>
      {profile?<p>Учебная схема Atlas · {book.schema} · {book.coverage} выборка. Ключ — {profile.columns.key}. Совпадения требуют подтверждения.</p>:<details key={sheet.name} open={!sheet.headers.includes(labels.key)||!sheet.headers.includes(labels.name)}><summary>Распознано полей · {columns.filter(f=>map[f]).length} · ID — {map.key||'не выбран'} · Хост — {map.name||'не выбран'}</summary>
        {(!map.key||!map.name)&&<p role="alert">Выберите столбцы ID и имени или другой лист. Нужен постоянный идентификатор объекта.</p>}
        <div className="registry-grid">{columns.map(f=><label key={f}>{titles[f]}<select aria-label={titles[f]} value={map[f]||''} onChange={e=>{reset();setMap({...map,[f]:e.target.value});}}>
          <option value="">Не загружать</option>{sheet.headers.map((h,i)=>h&&<option key={i}>{h}</option>)}</select></label>)}</div>
        <small>Профиль сопоставления сохраняется на этом устройстве при сверке.</small>
      </details>}
      <button onClick={preview}>Сверить с проектом</button>
    </>}
    {!book&&!applied&&project.factSnapshots?.length?<small>Последний принятый снимок · {project.factSnapshots.at(-1)?.scope} · {project.factSnapshots.at(-1)?.importedAt}</small>:null}
    {message&&<p role="status">{message}</p>}
    {!book&&applied===project&&<button onClick={()=>{onUndo();setApplied(undefined);reset();setMessage('Импорт отменён. Чтобы записать отмену в файл, сохраните проект.');}}>Отменить импорт</button>}
    {!book&&!plan&&(!message||applied===project)&&<RecentImport project={project} onOpen={onOpen}/>}
    {stale?<p role="alert">Проект изменился. Повторите сверку.</p>:plan&&<>
      <h3>Предпросмотр импорта</h3>
      <p>К применению · {accepted} из {sheet?.rows.length}. Не применяются · {(sheet?.rows.length||0)-accepted}. Защищено полей проекта · {plan.entries.reduce((n,e)=>n+e.changes.filter(c=>c.manual!==undefined).length,0)}.</p>
      <div className="action-row">{['',...statuses].map(s=><button key={s} aria-pressed={filter===s} onClick={()=>{setFilter(s);setLimit(40);}}>{s||'Все'} · {plan.entries.filter(e=>!s||e.status===s).length}</button>)}</div>
      <p>Применение затронет все выбранные строки, включая скрытые фильтром. Для спорных совпадений выберите узел вручную.</p>
      <div className="action-row"><button className="primary" disabled={!accepted&&!refresh} onClick={apply}>{refresh?'Зафиксировать выборку':'Применить импорт · '+accepted}</button><button onClick={reset}>Отменить просмотр</button></div>
      {!rows.length&&<p>Записей нет.</p>}
      {rows.slice(0,limit).map(e=><article className="record" key={e.line+':'+e.key}>
        <strong>{e.status} · {e.name||'Без имени'} · {e.key||'Нет ID'}</strong>
        <small>{e.line?sheet?.name+', строка '+e.line+' · ':''}{e.reason}</small>
        {e.changes.map(c=><div key={c.field}>{labels[c.field]} · {c.before||'—'} → {c.after}{c.manual!==undefined&&' · Сохранится значение проекта — '+(c.manual||'пусто')}</div>)}
        {['Новый','Изменено','Спорно'].includes(e.status)&&<label>Решение для строки {e.line}
          <select value={actions[e.line]} onChange={ev=>setActions({...actions,[e.line]:ev.target.value})}>
            {e.status==='Спорно'?<><option value="create">Создать отдельно</option>{e.candidates.map(o=><option key={o.id} value={'link:'+o.id}>Связать с {o.name} · {o.source} · {project.hosts?.find(h=>h.id===o.hostId)?.address||o.id}</option>)}</>:<option value="accept">Принять</option>}
            <option value="skip">Отклонить</option><option value="later">Отложить</option>
          </select></label>}
      </article>)}
      {limit<rows.length&&<button onClick={()=>setLimit(limit+40)}>Показать ещё</button>}
    </>}
  </section>;
}
