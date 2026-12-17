import type {Project,Certainty} from './domain';

export const states=['Доступна','Работает с ограничениями','Недостаточно данных','Недоступна'] as const;
export type State=0|1|2|3;
export type Rule={consumer:string;resources:string[];mode:'all'|'any'|'quorum'|'optional'|'queue';k:number;buffer:number;switching:'yes'|'no'|'unknown';capacity:'yes'|'no'|'unknown';certainty:Certainty;source:string;date:string};
export type Experiment={failed:string[];minutes:number;rules:Rule[];move:number;from:string;to:string;date:string};
export type Verdict={state:State;reserve:string;reason:string};
export function rule(consumer:string,resources:string[]):Rule{
  return {consumer,resources,mode:'all',k:1,buffer:30,switching:'unknown',capacity:'unknown',certainty:'confirmed',source:'Условие эксперимента',date:new Date().toISOString().slice(0,10)};
}
export function vmPlacement(p:Project){
  const map=new Map<string,{name:string;vm:string;host:boolean;storage:boolean}>();
  const names=new Map(p.objects.map(o=>[o.id,o.name]));
  for(const b of p.sourceBindings||[])if(b.externalType==='vmware.vm'){
    const id=b.entityKey.slice(2);
    map.set(id,{name:names.get(id)||id,vm:id,host:false,storage:false});
  }
  for(const r of p.relations){
    const row=map.get(r.from);
    if(!row||r.certainty!=='confirmed'||r.properties?.dependency!=='required')continue;
    if(r.properties.placement==='hypervisor')row.host=true;
    if(r.properties.placement==='datastore')row.storage=true;
  }
  return map;
}
export function initial(p:Project):Experiment{
  const rules:Rule[]=[];
  const groups=new Map<string,Project['relations']>();
  for(const r of p.relations){
    if(r.properties?.dependency!=='required')continue;
    const key=JSON.stringify(r.properties.group?[r.from,r.properties.group]:[r.id]);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key)!.push(r);
  }
  for(const members of groups.values()){
    const r=members[0],a=r.properties!,group=a.group;
    const entry=rule(r.from,members.map(x=>x.to));
    if(group)entry.mode='any';
    entry.switching=members.every(x=>x.properties?.switching==='yes')?'yes':'unknown';
    entry.capacity=members.every(x=>x.properties?.capacity==='yes')?'yes':'unknown';
    entry.source=members.map(x=>x.description||x.name).join(' · ');
    entry.date=a.checkedAt||'';
    entry.certainty=members.some(x=>x.certainty==='unknown')?'unknown':members.some(x=>x.certainty==='hypothesis')?'hypothesis':'confirmed';
    rules.push(entry);
  }
  return {rules,failed:[],minutes:60,move:-1,from:'',to:'',date:new Date().toISOString().slice(0,10)};
}

export function check(p:Project,e:Experiment){
  const ids=new Set(p.objects.map(o=>o.id));
  const valid=(list:string[])=>Array.isArray(list)&&new Set(list).size===list.length&&list.every(id=>ids.has(id));
  const duration=(n:number)=>Number.isSafeInteger(n)&&n>=0;
  if(!e||!valid(e.failed)||!Array.isArray(e.rules)||!duration(e.minutes)||!Number.isFinite(Date.parse(e.date)))throw Error('Проверьте параметры окна и выбранные объекты.');
  for(const r of e.rules){
    if(!ids.has(r.consumer)||!valid(r.resources)||!r.resources.length||r.resources.includes(r.consumer))throw Error('Выберите функцию и хотя бы один другой ресурс без повторов.');
    if(!['all','any','quorum','optional','queue'].includes(r.mode)||!['yes','no','unknown'].includes(r.switching)||!['yes','no','unknown'].includes(r.capacity)||!['confirmed','unknown','hypothesis'].includes(r.certainty)||!duration(r.buffer)||typeof r.source!=='string'||!r.source.trim()||typeof r.date!=='string')throw Error('Проверьте правило, источник и запас очереди.');
    if(r.mode==='quorum'&&(!Number.isSafeInteger(r.k)||r.k<1||r.k>r.resources.length))throw Error('Кворум должен быть от 1 до числа ресурсов.');
  }
  if(e.move!==-1){
    const r=e.rules[e.move];
    if(!r||!r.resources.includes(e.from)||!ids.has(e.to)||r.resources.includes(e.to)||e.to===r.consumer)throw Error('Выберите ресурс для замены и новое размещение.');
  }
}
export function planned(e:Experiment):Experiment{
  return {...e,rules:e.rules.map((r,i)=>i===e.move?{...r,resources:r.resources.map(id=>id===e.from?e.to:id),source:'План · '+r.source}:r),move:-1};
}
export function requirement(r:Rule){return r.mode==='any'?1:r.mode==='quorum'?r.k:r.resources.length;}
function assess(r:Rule,rows:Verdict[],minutes:number):Verdict{
  const verdict=(state:State,reason:string,reserve='')=>({state,reason,reserve});
  const n=rows.length,k=requirement(r),up=rows.filter(x=>x.state<2).length,unknown=rows.filter(x=>x.state===2).length;
  const degraded=rows.filter(x=>x.state===0).length<k;
  if(r.certainty==='unknown')return verdict(2,'Зависимость не подтверждена');
  if(r.mode==='optional')return verdict(degraded?1:0,degraded?'Необязательный ресурс ограничен':'Необязательный ресурс доступен');
  if(r.mode==='queue'&&up<k&&minutes<r.buffer)return verdict(1,'Запас очереди ещё не исчерпан');
  if(up<k)return unknown+up>=k?verdict(2,'Неизвестно, выполняется ли условие '+k+' из '+n):verdict(3,r.mode==='queue'?'Запас очереди исчерпан':'Доступно '+up+' из '+n+', нужно '+k,n>k?'Исчерпан':'');
  if(k<n){
    if(up<n&&(r.switching==='no'||r.capacity==='no'))return verdict(3,'Переключение или мощность недостаточны','Недоступен');
    if(up<n&&(r.switching!=='yes'||r.capacity!=='yes'))return verdict(2,'Нет подтверждения переключения или мощности','Не подтверждён');
    const reserve=r.switching!=='yes'||r.capacity!=='yes'?'Не подтверждён':up===k?(unknown?'Не подтверждён':'Исчерпан'):'Доступен · '+(up-k);
    return verdict(degraded?1:0,'Доступно '+up+' из '+n+', нужно '+k,reserve);
  }
  return verdict(degraded?1:0,'Все обязательные ресурсы доступны');
}
export function missingRules(e:Experiment){
  const used=new Set(e.rules.filter(r=>r.certainty==='confirmed').flatMap(r=>r.resources));
  return e.failed.filter(id=>!used.has(id));
}
export function placementGaps(p:Project,e:Experiment){
  const gaps=new Map<string,Verdict>();
  const failed=new Set(e.failed);
  if(!failed.size)return gaps;
  const types=new Set(p.relations.filter(r=>failed.has(r.to)).map(r=>r.properties?.placement).filter(Boolean));
  for(const o of p.objects)if(failed.has(o.id)&&o.kind==='store')types.add('datastore');
  for(const m of vmPlacement(p).values()){
    if(failed.has(m.vm))continue;
    const missing=[!m.host&&(!types.size||types.has('hypervisor'))?'хост':'',!m.storage&&(!types.size||types.has('datastore'))?'хранилище':''].filter(Boolean);
    if(missing.length)gaps.set(m.vm,{state:2,reserve:'Не подтверждён',reason:'Уточните размещение ВМ · '+missing.join(', ')});
  }
  return gaps;
}
export function simulate(p:Project,e:Experiment,hypotheses=false){
  check(p,e);
  const rules=e.rules.filter(r=>hypotheses||r.certainty!=='hypothesis');
  const consumers=new Map<string,Rule[]>(),parents=new Map<string,Set<string>>();
  for(const r of rules){
    if(!consumers.has(r.consumer))consumers.set(r.consumer,[]);
    consumers.get(r.consumer)!.push(r);
    for(const id of r.resources){
      if(!parents.has(id))parents.set(id,new Set());
      parents.get(id)!.add(r.consumer);
    }
  }
  const failed=new Set(e.failed),result=new Map<string,Verdict>();
  const gaps=placementGaps(p,e);
  const pending=new Map<string,Set<string>>(),queue:string[]=[];
  for(const o of p.objects){
    if(failed.has(o.id)||!consumers.has(o.id)){
      result.set(o.id,failed.has(o.id)?{state:3,reason:'Задан отказ',reserve:''}:gaps.get(o.id)??{state:0,reason:'Принято исправным в рамках расчёта',reserve:''});
      queue.push(o.id);
    }else pending.set(o.id,new Set(consumers.get(o.id)!.flatMap(r=>r.resources)));
  }
  const evaluate=(id:string)=>{
    const rows=consumers.get(id)!.map(r=>assess(r,r.resources.map(x=>result.get(x)!),e.minutes));
    const worst=rows.reduce((a,b)=>a.state>=b.state?a:b);
    const inherited=consumers.get(id)!.flatMap(r=>r.resources.map(x=>result.get(x)!.reserve));
    const reserves=[...rows.map(row=>row.reserve),...inherited].filter(Boolean);
    const reserve=reserves.find(x=>x==='Исчерпан'||x==='Недоступен')||reserves.find(x=>x==='Не подтверждён')||reserves[0]||'';
    result.set(id,worst.state<2&&gaps.has(id)?gaps.get(id)!:{...worst,reserve});
  };
  for(let i=0;i<queue.length;i++){
    const child=queue[i];
    for(const parent of parents.get(child)||[]){
      const deps=pending.get(parent);
      if(!deps||!deps.delete(child)||deps.size)continue;
      evaluate(parent);queue.push(parent);
    }
  }
  // An unresolved cycle cannot establish its own availability.
  for(const id of pending.keys())if(!result.has(id))result.set(id,{state:2,reserve:'Не подтверждён',reason:'Цикл или зависимость от цикла'});
  return result;
}
export function commonRisks(p:Project,e:Experiment){
  const graph=new Map<string,Set<string>>();
  for(const r of e.rules.filter(r=>r.certainty==='confirmed'&&r.mode!=='optional')){
    if(!graph.has(r.consumer))graph.set(r.consumer,new Set());
    for(const x of r.resources)graph.get(r.consumer)!.add(x);
  }
  const risks:{group:string;id:string}[]=[];
  for(const r of e.rules.filter(r=>r.certainty==='confirmed'&&requirement(r)<r.resources.length)){
    const count=new Map<string,number>();
    for(const start of r.resources){
      const seen=new Set([start]);
      for(const node of seen)for(const next of graph.get(node)||[])if(next!==r.consumer)seen.add(next);
      for(const node of seen)count.set(node,(count.get(node)||0)+1);
    }
    for(const [id,n] of count)if(n>r.resources.length-requirement(r)&&simulate(p,{...e,failed:[id]}).get(r.consumer)?.state===3)risks.push({group:r.consumer,id});
  }
  return risks;
}
