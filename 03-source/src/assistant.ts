import {certaintyLabels,uid,type Project,type DiagnosticSession} from './domain';
import {dependencyPath,compareModels} from './advanced-model';
import {missingVMs} from './inventory-match';
import {missingRules,initial,simulate,states,requirement} from './impact';
import {traceEntity} from './provenance';

export const operations={dependencies:'Зависимости',monitor:'Покрытие мониторингом',impact:'Последствия отказа',path:'Путь между объектами',compare:'Сравнение версий',search:'Поиск сведений',incident:'Диагностика инцидента'};
export type Operation=keyof typeof operations;
export const formats={answer:'Вывод исследования',passport:'Паспорт системы',diagram:'Пояснения к схеме',support:'Инструкция поддержки',maintenance:'Регламент работ',compare:'Отчёт об изменениях',incident:'Отчёт об инциденте',obsidian:'Заметка Obsidian',confluence:'Страница Confluence'};
export type Format=keyof typeof formats;
export function recognize(q:string):Operation{
  const s=q.toLowerCase();
  if(/мониторинг|zabbix|заббикс/.test(s))return 'monitor';
  if(/отказ|отключ|недоступн.*если|выйдет из строя|падени/.test(s))return 'impact';
  if(/инцидент|симптом|не работает|ошибка|диагност/.test(s))return 'incident';
  if(/путь|между/.test(s))return 'path';
  if(/сравн|изменил|верси/.test(s))return 'compare';
  if(/завис|требуется/.test(s))return 'dependencies';
  return 'search';
}
export function identify(p:Project,q:string){
  const words=q.toLowerCase().replace(/ё/g,'е');
  const matches=p.objects.map(o=>({id:o.id,name:o.name.toLowerCase().replace(/ё/g,'е')}))
    .filter(x=>words.includes(x.name)).sort((a,b)=>words.indexOf(a.name)-words.indexOf(b.name)||b.name.length-a.name.length);
  const hits=matches.filter(x=>!matches.some(y=>y.name!==x.name&&y.name.includes(x.name)&&words.indexOf(y.name)===words.indexOf(x.name)));
  if(hits.length)return hits.map(x=>x.id);
  if(/хранилищ/.test(words)){
    const stores=p.objects.filter(o=>o.kind==='store'||/storage|хранилищ/i.test(o.name));
    const active=stores.filter(o=>p.relations.some(r=>r.to===o.id&&r.properties?.dependency==='required'));
    if(active.length===1)return [active[0].id];
    if(stores.length===1)return [stores[0].id];
  }
  return [];
}
export type Query={op:Operation;question:string;root:string;target:string;source:string;minutes:number;at:string;prior?:Project;priorName:string};
type Finding={text:string;ref:string;basis:string};
export function investigate(p:Project,q:Query){
  const rows:Finding[]=[],gaps:{id:string;text:string}[]=[];
  const names=new Map(p.objects.map(o=>[o.id,o.name])),byId=new Map(p.objects.map(o=>[o.id,o]));
  const name=(key:string)=>names.get(key)||key;
  const object=byId.get(q.root);
  const add=(text:string,ref:string,basis:string)=>rows.push({text,ref,basis});
  const evidence=(ref:string)=>p.evidence?.filter(e=>e.entityKey===ref).map(e=>e.title+' · '+(e.checkedAt||'дата неизвестна')).join(' / ');
  const origin=(ref:string)=>evidence(ref)||byId.get(ref.slice(2))?.source||'Модель проекта · дата наблюдения неизвестна';
  const describe=(r:Project['relations'][number])=>add(name(r.from)+' → '+name(r.to)+' · '+r.name+' · '+certaintyLabels[r.certainty],'r:'+r.id,
    evidence('r:'+r.id)||[r.description||'Связь модели',r.properties?.checkedAt||'дата неизвестна'].join(' · '));
  const exp=initial(p);
  let repeat='',summary='',checklist:string[]=[];
  if(['dependencies','impact','path','incident'].includes(q.op)&&!object)throw Error('Уточните объект в списке. Расчёт по догадке не выполняется.');
  if(q.op==='dependencies'||q.op==='incident'){
    const seen=new Set([q.root]);
    const outgoing=new Map<string,Project['relations']>();
    for(const r of p.relations){
      if(!outgoing.has(r.from))outgoing.set(r.from,[]);
      outgoing.get(r.from)!.push(r);
    }
    for(const id of seen){
      for(const r of outgoing.get(id)||[]){
        describe(r);
        if(r.certainty==='confirmed'&&r.properties?.dependency==='required')seen.add(r.to);
      }
    }
    for(const r of exp.rules.filter(r=>seen.has(r.consumer)&&requirement(r)<r.resources.length)){
      const desc='Нужно '+requirement(r)+' из '+r.resources.length+' · '+r.resources.map(name).join(', ');
      add(desc,'o:'+r.consumer,r.source+' · '+(r.date||'дата неизвестна'));
      if(r.switching==='unknown'||r.capacity==='unknown')gaps.push({id:r.consumer,text:'Как подтверждены переключение и достаточная мощность резерва для '+name(r.consumer)+'?'});
    }
    summary=rows.length?'Показаны исходящие связи. Обход продолжается только по подтверждённым обязательным зависимостям.':'Исходящие зависимости не описаны. Это не подтверждает независимость.';
    repeat='Зависимости → '+name(q.root)+' · сверить исходящие связи и правила в моделировании отказов.';
    if(q.op==='incident'){
      summary='Симптом связан с функцией «'+name(q.root)+'». Причина не установлена.';
      const candidates=p.relations.filter(r=>r.from===q.root&&r.certainty!=='unknown').slice(0,100);
      checklist=['Зафиксировать проявление и время для '+name(q.root),...candidates.map(r=>'Сверить доступные наблюдения для '+name(r.to)+' · '+r.name),'Сопоставить время симптома и последнюю успешную проверку'];
      for(const r of candidates)add('Гипотеза · нарушение взаимодействия с '+name(r.to),'r:'+r.id,'Проверить наблюдения. Связь сама по себе не доказывает причину.');
      repeat='Исследование → Инструкции диагностики → сеансы. Сверить результаты шагов.';
    }
  }else if(q.op==='path'){
    if(!names.has(q.target)||q.target===q.root)throw Error('Укажите два разных объекта.');
    const path=dependencyPath(p,q.root,q.target);
    for(const id of path||[])describe(p.relations.find(r=>r.id===id)!);
    summary=path?'Путь по направлению стрелок. Работоспособность резерва этим не подтверждается.':'Направленный путь не найден.';
    repeat='Зависимости → '+name(q.root)+' → '+name(q.target)+' · по направлению стрелок.';
  }else if(q.op==='monitor'){
    const snaps=p.factSnapshots||[];
    const snap=snaps.filter(s=>s.sourceId===q.source&&s.inventory?.schema==='atlas.zabbix.v1').at(-1);
    const vm=p.sourceBindings?.filter(b=>b.externalType==='vmware.vm')||[];
    const source=p.factSources?.find(s=>s.id===q.source)?.name;
    if(!vm.length||!snap)summary='Недостаточно данных. Нужны привязки VMware и выборка Zabbix с датой и полнотой.';
    else{
      const missing=missingVMs(p,q.source,Date.parse(q.at));
      for(const row of missing){
        const link=vm.find(x=>x.id===row.id)!;
        const v=snaps.filter(s=>s.sourceId===link.sourceId&&s.inventory?.schema==='atlas.vmware.v1').at(-1);
        add(row.name+' · '+row.status,link.entityKey,[source,snap.id,snap.observedAt,link.externalId,v?.id,v?.observedAt].join(' · '));
      }
      summary=missing.length?'Проверьте статус каждой выборки. Отсутствие привязки не доказывает отсутствие мониторинга.':'У всех ВМ есть соответствие.';
    }
    repeat='Импорт и экспорт → Сверка источников → Покрытие ВМ в Zabbix · '+(source||'источник не выбран');
  }else if(q.op==='impact'){
    exp.failed=[q.root];exp.minutes=q.minutes;
    const before=simulate(p,{...exp,failed:[]}),after=simulate(p,exp),hyp=simulate(p,exp,true);
    for(const id of missingRules(exp))gaps.push({id,text:'Недостаточно данных. Уточните, какие функции зависят от '+name(id)+'.'});
    const touched=new Set([q.root]);
    for(const [id,v] of after){
      const old=before.get(id)!,possible=hyp.get(id)!;
      if(id!==q.root&&v.state===old.state&&v.reserve===old.reserve&&v.state!==2&&possible.state===v.state)continue;
      touched.add(id);
      add(name(id)+' · '+states[old.state]+' → '+states[v.state]+(v.reserve?' · Резерв · '+v.reserve:'')+(possible.state!==v.state?' · С гипотезами · '+states[possible.state]:''),'o:'+id,v.reason+' · '+origin('o:'+id));
    }
    for(const r of exp.rules.filter(r=>touched.has(r.consumer)&&requirement(r)<r.resources.length&&(r.switching==='unknown'||r.capacity==='unknown')))
      gaps.push({id:r.consumer,text:'Как подтверждены переключение и достаточная мощность резерва для '+name(r.consumer)+'?'});
    for(const r of p.relations.filter(r=>r.properties?.dependency==='required'&&touched.has(r.from)))describe(r);
    summary=exp.rules.some(r=>r.resources.includes(q.root))?'Отказ · '+name(q.root)+' · '+q.minutes+' мин. Остальные ресурсы исходно исправны. Использованы исходные правила версии без локальных экспериментов.':'Не хватает правил потребления этого ресурса. Влияние на другие функции не установлено.';
    repeat='Моделирование отказов → исходные правила → '+name(q.root)+' · '+q.minutes+' мин.';
  }else if(q.op==='compare'){
    if(!q.prior)throw Error('Выберите исходную сохранённую версию.');
    for(const c of compareModels(q.prior,p))add(c.change+' · '+c.name,c.category,q.priorName);
    summary=rows.length?'Изменения относительно версии «'+q.priorName+'».':'Различий в сравниваемых разделах нет.';
    repeat='Версии → сравнить с «'+q.priorName+'».';
  }else{
    const terms=q.question.toLowerCase().split(/\s+/).map(x=>x.replace(/[?.,!]/g,'')).filter(x=>x.length>1&&!['найди','найти','покажи','про','для','по','что','где','есть','данные','сведения'].includes(x));
    if(!terms.length)throw Error('Укажите слова для поиска.');
    const matches=(value:string)=>terms.every(t=>value.toLowerCase().includes(t));
    for(const o of p.objects)if(matches([o.name,o.summary,o.description,o.source].join(' ')))add(o.name+' · '+(o.summary||o.description).slice(0,320),'o:'+o.id,origin('o:'+o.id));
    for(const e of p.evidence||[])if(matches([e.title,e.content,e.conclusion].join(' ')))add(e.title+' · '+(e.conclusion||e.content).slice(0,320),e.entityKey,e.id+' · '+e.checkedAt);
    for(const r of p.relations)if(matches(r.name+' '+r.description))describe(r);
    for(const f of p.observations||[])if(matches(f.value+' '+f.locator)){
      const b=p.sourceBindings?.find(b=>b.id===f.bindingId),s=p.factSnapshots?.find(s=>s.id===f.snapshotId);
      if(b)add(name(b.entityKey.slice(2))+' · '+f.value,b.entityKey,f.locator+' · '+(s?.observedAt||'дата неизвестна'));
    }
    summary=rows.length?'Совпадения в текущем срезе, включая историю наблюдений.':'Нет совпадений в доступных текстовых полях.';
    repeat='Каталог и поиск → Исследование → сверить записи по ID. Вложения не открываются.';
  }
  return {rows,summary,repeat,checklist,gaps};
}
export function incident(p:Project,q:Query,steps:string[],actual:string,source:string,outcome:'pass'|'fail'){
  if(q.op!=='incident'||!steps.length||!actual.trim()||!source.trim()||!p.objects.some(o=>o.id===q.root))throw Error('Нужны функция, наблюдение и источник.');
  const at=new Date().toISOString();
  const items=steps.map(title=>({id:uid(),title,command:'',entityKey:'o:'+q.root,expected:'Подтверждение из доступных данных'}));
  const session:DiagnosticSession={id:uid(),name:q.question,runbookName:'Исследование инцидента',startedAt:at,status:'active',parameters:q.question,currentStepId:items[0].id,steps:items,
    observations:items.map((s,i)=>i?{stepId:s.id,actual:'',source:'',recordedAt:'',outcome:'pending'}:{stepId:s.id,actual,source,recordedAt:at,outcome})};
  return {...p,diagnosticSessions:[...(p.diagnosticSessions||[]),session]};
}
export function lastPoint(p:Project,id:string){
  const checks=(p.diagnosticSessions||[]).flatMap(s=>s.observations.map(o=>({o,step:s.steps.find(t=>t.id===o.stepId)})))
    .filter(x=>x.step?.entityKey==='o:'+id&&x.o.outcome==='pass').sort((a,b)=>Date.parse(b.o.recordedAt)-Date.parse(a.o.recordedAt));
  const x=checks[0];return x?x.o.actual+' · '+x.o.source+' · '+x.o.recordedAt:'Успешные проверки не зафиксированы';
}
export function draft(p:Project,q:Query,a:ReturnType<typeof investigate>,version:string,format:Format,viewId:string){
  const clean=(v:string)=>v.replace(/[\u0000-\u001f]/g,' ').replace(/[<>\[\]{}|*_!#~`\\]/g,c=>'\\'+c);
  const title=clean(formats[format]+' · '+p.name);
  const lines=['# '+title,'','Черновик · '+clean(version)+' · '+q.at,'','## '+clean(q.question),'',clean(a.summary),'',clean(a.repeat),''];
  const name=(id:string)=>p.objects.find(x=>x.id===id)?.name||id;
  const section=(title:string,values:string[])=>lines.push('## '+title,'',...(values.length?values:['Сведения отсутствуют']).map(v=>'- '+clean(v)),'');
  if(format==='passport'){
    const o=p.objects.find(o=>o.id===q.root);
    section('Назначение и ответственность',[o?.name,o?.summary,o?.description,p.passport?.purpose,p.passport?.scope,p.passport?.owners,o?.properties?.owner].filter((x):x is string=>!!x));
    if(o&&p.version===2)section('Сведения об объекте',traceEntity(p,'o:'+o.id,Date.parse(q.at)).map(f=>f.rule.name+' · '+(f.value||'требует проверки')+' · '+(f.preferred?.observation.locator||f.decision?.reason||'нет основания')));
  }
  if(format==='diagram'){
    const view=p.views.find(v=>v.id===viewId)||p.views[0];
    section('Схема · '+clean(view.name),view.placements.map(n=>name(n.objectId)+' · '+n.objectId));
    const diagram=p.relations.filter(r=>view.relationIds.includes(r.id));
    if(diagram.length){
      const ids=new Map(view.placements.map((x,i)=>[x.objectId,'N'+i]));
      const label=(s:string)=>s.replace(/[^\p{L}\p{N} ._-]/gu,' ').slice(0,100)||'Элемент';
      lines.push('```mermaid','flowchart LR');
      for(const [id,key] of ids)lines.push('  '+key+'["'+label(name(id))+'"]');
      for(const r of diagram)lines.push('  '+ids.get(r.from)+(r.certainty==='confirmed'?' -->':' -.->')+'|'+label(r.name)+'| '+ids.get(r.to));
      lines.push('```','');
    }
    section('Направления связей',p.relations.filter(r=>view.relationIds.includes(r.id)).map(r=>name(r.from)+' → '+name(r.to)+' · '+r.name+' · '+certaintyLabels[r.certainty]+' · '+r.id));
  }
  if(format==='support')section('Проверки поддержки',[...a.checklist,...(p.runbooks||[]).filter(r=>!q.root||!r.objectId||r.objectId===q.root).flatMap(r=>r.steps.map(s=>r.name+' · '+s.title+' · Ожидается '+s.expected))]);
  if(format==='maintenance')section('План работ',['Согласовать окно '+q.minutes+' мин и владельцев для '+name(q.root),'Проверить переключение и доступную мощность резерва','До начала зафиксировать состояние зависимых функций','При ухудшении согласованных показателей остановить работы и вернуться к исходному размещению','После восстановления сопоставить результаты с исходным состоянием']);
  if(format==='incident')section('Хронология',[lastPoint(p,q.root),...(p.diagnosticSessions||[]).flatMap(s=>s.observations.filter(o=>o.outcome!=='pending'&&s.steps.some(t=>t.id===o.stepId&&t.entityKey==='o:'+q.root)).map(o=>[o.recordedAt,o.source,o.outcome,o.actual].join(' · '))),...a.checklist]);
  if(format==='obsidian')lines.push('#service-atlas #исследование','');
  if(format==='confluence')section('Контекст страницы',[p.passport?.purpose||p.name,p.passport?.owners||'Владелец требует уточнения']);
  lines.push('## '+operations[q.op],'');
  a.rows.forEach((r,i)=>lines.push('- '+clean(r.text)+' [Основание '+(i+1)+'](#ref-'+(i+1)+')'));
  lines.push('');
  if(a.gaps.length)section('Вопросы для проверки',a.gaps.map(g=>g.text));
  lines.push('## Основания','');
  a.rows.forEach((r,i)=>lines.push('### ref-'+(i+1),'',clean(version+' · '+r.ref+' · '+r.basis),''));
  return lines.join('\n');
}
