import {validate, type Project, type Provenance, type FactDecision, type Observation,
  type FactSnapshot, type SourceBinding, type FactSource, type FieldRule} from './domain';

// v1 остаётся v1 до первого принятого набора. Преобразование не изменяет оригинал.
export function withProvenance(project:Project, data:Provenance):Project {
  if(project.version!==1)throw Error('Для проекта уже ведётся история источников.');
  validate(project);
  const next:Project={...project,...structuredClone(data),version:2};
  validate(next);
  return next;
}

export function recordDecision(project:Project, decision:FactDecision):Project {
  const next={...project,decisions:[...(project.decisions??[]),structuredClone(decision)]};
  validate(next);
  return next;
}

export function sourceTarget(p:Project,sourceId:string,externalType:string,externalId:string){
  return p.sourceBindings?.find(b=>b.sourceId===sourceId&&b.externalType===externalType&&b.externalId===externalId)?.entityKey;
}

export type FactRow={
  observation:Observation; snapshot:FactSnapshot; binding:SourceBinding; source:FactSource;
  freshness:'current'|'stale'|'undated'; superseded:boolean;
};

function resolveField(rule:FieldRule, rows:FactRow[], history:FactDecision[]){
  const rank=(row:FactRow)=>{
    const priority=rule.priority.indexOf(row.source.id);
    return priority<0?rule.priority.length:priority;
  };
  // Время импорта не подменяет дату наблюдения. Храним и показываем все прежние значения.
  const newest=new Map<string,number>();
  for(const row of rows){
    if(row.snapshot.observedAt===null)continue;
    const id=row.binding.id;
    newest.set(id,Math.max(newest.get(id)??-Infinity,Date.parse(row.snapshot.observedAt)));
  }
  for(const row of rows)row.superseded=row.snapshot.observedAt!==null&&
    Date.parse(row.snapshot.observedAt)<newest.get(row.binding.id)!;
  rows.sort((a,b)=>Number(a.superseded)-Number(b.superseded)||rank(a)-rank(b)||
    Date.parse(b.snapshot.importedAt)-Date.parse(a.snapshot.importedAt));
  const decision=history.at(-1);
  const active=rows.filter(row=>!row.superseded);
  const eligible=active.filter(row=>row.freshness==='current'&&row.observation.certainty==='confirmed');
  const top=eligible.filter(row=>rank(row)===rank(eligible[0]));
  const agreed=new Set(top.map(row=>row.observation.value)).size===1;
  const preferred=agreed?top[0]:undefined;
  const value=decision?.value??preferred?.observation.value;
  const conflict=new Set([...active.map(row=>row.observation.value),...(decision?[decision.value]:[])]).size>1;
  return {rule,value,decision,preferred,conflict,history,rows};
}

// Требует проверенную модель. Дата задаётся явно для воспроизводимого исторического среза.
export function traceEntity(p:Project,entityKey:string,asOf:number){
  if(p.version===1)return [];
  const bindings=new Map(p.sourceBindings!.filter(b=>b.entityKey===entityKey).map(b=>[b.id,b]));
  const snapshots=new Map(p.factSnapshots!.map(s=>[s.id,s]));
  const sources=new Map(p.factSources!.map(s=>[s.id,s]));
  const rules=new Map(p.fieldRules!.map(r=>[r.id,r]));
  const groups=new Map<string,FactRow[]>();
  for(const observation of p.observations!){
    const binding=bindings.get(observation.bindingId);
    if(!binding)continue;
    const snapshot=snapshots.get(observation.snapshotId)!;
    if(Date.parse(snapshot.importedAt)>asOf)continue;
    const source=sources.get(binding.sourceId)!;
    const observed=snapshot.observedAt;
    const freshness=observed===null?'undated':
      asOf-Date.parse(observed)>=rules.get(observation.field)!.ttlDays*86400000?'stale':'current';
    const rows=groups.get(observation.field)??[];
    rows.push({observation,binding,snapshot,source,freshness,superseded:false});
    groups.set(observation.field,rows);
  }
  const history=new Map<string,FactDecision[]>();
  for(const d of p.decisions!)if(d.entityKey===entityKey&&Date.parse(d.decidedAt)<=asOf){
    const list=history.get(d.field)??[];
    list.push(d);
    history.set(d.field,list);
  }
  return [...groups].map(([id,rows])=>resolveField(rules.get(id)!,rows,history.get(id)??[]));
}
