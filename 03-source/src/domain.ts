export type Certainty = 'confirmed'|'hypothesis'|'unknown';
export type Kind = 'actor'|'system'|'app'|'database'|'table'|'procedure'|'queue'|'component'|'interface'|'store'|'infrastructure'|'artifact'|'message'|'view'|'function'|'sequence'|'activity'|'state';
export type ObjectModel = {diagramIcon?:number;id:string;name:string;kind:Kind;parentId?:string;summary:string;description:string;certainty:Certainty;source:string;properties?:Record<string,string>;tags?:string[];dataModel?:DataModel;external?:boolean;lifecycle?:Lifecycle;hostId?:string};
export type Lifecycle='live'|'future'|'deprecated'|'removed';
export type ViewPurpose='context'|'components'|'deployment'|'network'|'data'|'sequence'|'process'|'state';
export type GroupKind='logical'|'network'|'cluster'|'security';
export const lifecycleLabels:Record<Lifecycle,string>={live:'Эксплуатируется',future:'Планируется',deprecated:'Выводится из эксплуатации',removed:'Выведен из эксплуатации'};
export const viewPurposeLabels:Record<ViewPurpose,string>={context:'Контекст',components:'Компоненты',deployment:'Размещение',network:'Сеть',data:'Данные',sequence:'Последовательность взаимодействий',process:'Процесс',state:'Состояния'};
export const groupKindLabels:Record<GroupKind,string>={logical:'Логическая группа',network:'Сеть / подсеть',cluster:'Кластер',security:'Зона безопасности'};
export type DataModel={definition:string;returnType?:string;triggers?:{id:string;name:string;event:string;timing:string;definition:string}[];constraints?:{id:string;name:string;kind:'primary'|'foreign'|'unique'|'check'|'index';definition:string}[];columns?:{id:string;name:string;type:string;nullable:boolean;primary:boolean;references?:{objectId:string;column:string}}[];parameters?:{id:string;name:string;type:string;direction:'in'|'out'|'inout'}[]};
export type SavedFilter={id:string;name:string;query:string;category:string;tag:string;certainty:string};
export type Environment={id:string;name:string;description:string};
export type Host={id:string;name:string;address:string;environmentId?:string;description:string};
export type Instance={id:string;name:string;objectId:string;hostId:string;properties?:Record<string,string>};
export type ModelGroup={id:string;name:string;kind?:GroupKind;objectIds:string[];parentId?:string};
export type Evidence={id:string;entityKey:string;title:string;content:string;checkedAt:string;conclusion:string;attachmentId?:string};
export type Attachment={id:string;entityKey:string;name:string;mime:string;data:string;createdAt:string};
export type Question={id:string;entityKey:string;title:string;status:'open'|'resolved';answer:string};
export type RunbookStep={id:string;title:string;command:string;expected:string;entityKey:string;success?:string;failure?:string};
export type Runbook={id:string;name:string;objectId?:string;steps:RunbookStep[]};
export type DiagnosticObservation={stepId:string;actual:string;source:string;outcome:'pending'|'pass'|'fail'|'skipped';recordedAt:string};
export type DiagnosticAttempt=DiagnosticObservation&{id:string;parameters:string};
export type ProjectPassport={purpose:string;owners:string;scope:string;notes:string;homeViewId?:string};
export type DiagnosticSession={id:string;name:string;runbookName:string;startedAt:string;finishedAt?:string;status:'active'|'completed';parameters:string;currentStepId:string;steps:RunbookStep[];observations:DiagnosticObservation[];attempts?:DiagnosticAttempt[]};
export type ModelVersion={id:string;name:string;createdAt:string;payload:string};
export type StrokeStyle='solid'|'dashed'|'dotted';
export type CanvasPaint={fill?:string;opacity?:number;stroke?:string;strokeWidth?:number;strokeStyle?:StrokeStyle;textColor?:string;align?:'left'|'center'|'right';radius?:number};
export type FigureKind='rectangle'|'rounded'|'ellipse'|'diamond'|'line'|'arrow'|'text'|'area';
export const figureNames:Record<FigureKind,string>={rectangle:'Прямоугольник',rounded:'Скруглённый прямоугольник',ellipse:'Эллипс',diamond:'Ромб',line:'Линия',arrow:'Стрелка',text:'Текст',area:'Область'};
export type Figure={id:string;kind:FigureKind;x:number;y:number;width:number;height:number;text:string;paint:CanvasPaint;locked?:boolean;behind?:boolean;groupId?:string;angle?:number};
export type EdgeStyle={sourceSide?:Side;targetSide?:Side;sourceSlot?:PortSlot;targetSlot?:PortSlot;points?:{x:number;y:number}[];labelPosition?:number;labelOffset?:{x:number;y:number};hideLabel?:boolean;pointPolicy?:'follow'|'fixed'|'auto';color?:string;width?:number;strokeStyle?:StrokeStyle;opacity?:number;labelColor?:string;labelText?:string;arrows?:'end'|'start'|'both'|'none'};
export type Side='left'|'right'|'top'|'bottom';
export type PortSlot=0|1;
export type LinkDetails={v:number;protocol?:string;action?:string;label?:string;port?:number;purpose?:string;bidirectional?:boolean};
export type DiagramArea={name:string;color:string;collapsed?:boolean;members:string[]};
export type Relation = {details?:LinkDetails;id:string;from:string;to:string;name:string;description:string;certainty:Certainty;properties?:Record<string,string>;tags?:string[]};
export type Placement = {diagramGroup?:string;objectId:string;x:number;y:number;locked?:boolean;groupId?:string;paint?:CanvasPaint};
export type Notation='architecture'|'bpmn'|'idef0';
export type IdefEndpoint={boxId?:string;side?:Side;portId?:string};
export type IdefDocument={node:string;purpose:string;viewpoint:string;parent?:{viewId:string;boxId:string};boxes:{id:string;name:string;number:number;x:number;y:number;objectId?:string}[];ports:{id:string;name:string;side:Side;parentFlowId?:string;tunnel?:boolean}[];flows:{id:string;name:string;from:IdefEndpoint;to:IdefEndpoint}[]};
export type AutoSpec={root:string;mode:'service'|'deployment'|'apps'|'data'|'monitor';depth:number;direction:'both'|'in'|'out';environment:string;certainty:Certainty|'';relation:string;date:string;limit:number};
export type AutoView={spec:AutoSpec;nodes:string[];edges:string[];hidden:string[];hiddenEdges:string[]};
export type View = {areas?:DiagramArea[];auto?:AutoView;notation?:Notation;bpmn?:{xml:string};idef0?:IdefDocument;id:string;name:string;purpose?:ViewPurpose;parentId?:string;placements:Placement[];figures?:Figure[];relationIds:string[];camera?:{x:number;y:number;zoom:number};routes?:Record<string,{x:number;y:number}[]>;edgeStyles?:Record<string,EdgeStyle>};
export type Step = {id:string;name:string;description:string;objectId?:string;relationId?:string;scenarioId?:string;pathMode?:'alternate'|'parallel';reverse?:boolean;paths?:{id:string;name:string;steps:Step[]}[]};
export type Scenario = {id:string;name:string;viewId:string;steps:Step[]};
export type FactSource = {id:string; name:string};
export type InventorySelection={schema:string;area:string;complete:boolean;keys:string[];unknown?:boolean;lines?:number[];sheet?:string};
export type FactSnapshot = {inventory?:InventorySelection;id:string; sourceId:string; scope:string; observedAt:string|null; importedAt:string};
export type SourceBinding = {id:string; sourceId:string; externalType:string; externalId:string; entityKey:string};
export type FieldRule = {id:string; name:string; priority:string[]; ttlDays:number};
export type Observation = {id:string; bindingId:string; snapshotId:string; field:string; value:string; locator:string; certainty:Certainty};
export type FactDecision = {id:string; entityKey:string; field:string; value:string; basis:string[]; reason:string; decidedAt:string};
export type Provenance = {
  factSources:FactSource[]; factSnapshots:FactSnapshot[]; sourceBindings:SourceBinding[];
  fieldRules:FieldRule[]; observations:Observation[]; decisions:FactDecision[];
};
export type Project = Partial<Provenance> & {format:'service-atlas';version:1|2;name:string;objects:ObjectModel[];relations:Relation[];views:View[];scenarios:Scenario[];savedFilters?:SavedFilter[];environments?:Environment[];hosts?:Host[];instances?:Instance[];groups?:ModelGroup[];evidence?:Evidence[];attachments?:Attachment[];questions?:Question[];runbooks?:Runbook[];history?:ModelVersion[];passport?:ProjectPassport;diagnosticSessions?:DiagnosticSession[]};
export const kinds:Record<Kind,string>={actor:'Пользователь',system:'Система',app:'Приложение',database:'База данных',table:'Таблица',procedure:'Процедура',queue:'Очередь',component:'Компонент',interface:'Интерфейс',store:'Хранилище',infrastructure:'Инфраструктура',artifact:'Артефакт',message:'Сообщение',view:'Представление',function:'Функция',sequence:'Последовательность',activity:'Действие',state:'Состояние'};
export const certaintyLabels:Record<Certainty,string>={confirmed:'Подтверждено',hypothesis:'Гипотеза',unknown:'Не установлено'};
export const uid=()=>crypto.randomUUID();
export function demo():Project {
 const object=(id:string,name:string,kind:Kind,summary:string,parentId?:string):ObjectModel=>({id,name,kind,summary,parentId,description:'Учебный пример с вымышленными данными. Здесь можно изменять описание, достоверность и источник сведений.',certainty:'confirmed',source:'Учебная модель Atlas Lab'});
 return {format:'service-atlas',version:1,name:'Atlas Lab',objects:[
 object('user','Пользователь','actor','Создаёт заявку'),object('system','Сервис заявок','system','Принимает и обрабатывает заявки'),
 object('api','Приём заявок','app','Проверяет и записывает заявку','system'),object('queue','Очередь заявок','queue','Ожидает обработки','system'),object('worker','Обработчик','app','Получает заявку из очереди','system'),object('db','Хранилище','database','Заявки и результаты','system'),
 object('requests','Requests','table','Состояние учебных заявок','db'),object('results','Results','table','Результаты обработки','db'),object('getqueue','GetQueue','procedure','Выбирает подтверждённые заявки','db')],
 relations:[
 {id:'use',from:'user',to:'system',name:'Отправляет заявку',description:'Учебное взаимодействие пользователя с системой.',certainty:'confirmed'},
 {id:'enqueue',from:'api',to:'queue',name:'Добавляет заявку',description:'После проверки заявка помещается в очередь.',certainty:'confirmed'},
 {id:'dequeue',from:'queue',to:'worker',name:'Передаёт подтверждённые',description:'Выборка начинается после подтверждения. Это вымышленное правило примера.',certainty:'confirmed'},
 {id:'store',from:'worker',to:'db',name:'Записывает результат',description:'Точная реализация этого учебного соединения не исследована.',certainty:'hypothesis'},
 {id:'read',from:'getqueue',to:'requests',name:'Читает заявки',description:'Учебная связь процедуры и таблицы; не является подтверждением реального SQL.',certainty:'confirmed'},
 {id:'join',from:'requests',to:'results',name:'Сопоставляется с результатом',description:'Учебная логическая связь, не утверждение о внешнем ключе.',certainty:'hypothesis'}],
 views:[
 {id:'context',name:'Общая карта',placements:[{objectId:'user',x:60,y:170},{objectId:'system',x:430,y:170}],relationIds:['use']},
 {id:'service',name:'Устройство сервиса',parentId:'system',placements:[{objectId:'api',x:50,y:85},{objectId:'queue',x:390,y:85},{objectId:'worker',x:390,y:330},{objectId:'db',x:50,y:330}],relationIds:['enqueue','dequeue','store']},
 {id:'processing',name:'Обработка и хранение',parentId:'system',placements:[{objectId:'queue',x:40,y:130},{objectId:'worker',x:380,y:130},{objectId:'db',x:720,y:130}],relationIds:['dequeue','store']},
 {id:'data',name:'Модель данных',parentId:'db',placements:[{objectId:'getqueue',x:35,y:80},{objectId:'requests',x:400,y:80},{objectId:'results',x:400,y:335}],relationIds:['read','join']}],
 scenarios:[{id:'request',name:'Путь учебной заявки',viewId:'service',steps:[
 {id:'s1',name:'Приём заявки',description:'Приложение проверяет данные и помещает заявку в очередь.',relationId:'enqueue'},
 {id:'s2',name:'Есть подтверждение?',description:'Выберите один из двух учебных исходов.',objectId:'queue',paths:[
 {id:'yes',name:'Подтверждено',steps:[{id:'s3',name:'Начать обработку',description:'Обработчик получает подтверждённую заявку.',relationId:'dequeue'},{id:'s4',name:'Сохранить результат',description:'Это соединение пока отмечено как гипотеза.',relationId:'store'}]},
 {id:'no',name:'Подтверждения нет',steps:[{id:'s5',name:'Остаться в очереди',description:'Ожидание подтверждения. Обработка не начинается.',objectId:'queue'}]}]}]}]};
}
export const PROJECT_LIMIT_MIB = 64;
export const PROJECT_MAX_BYTES = PROJECT_LIMIT_MIB * 1024 * 1024;
export const IMPORT_MAX_BYTES = 80 * 1024 * 1024;

export function snapshot(p:Project,name:string):Project {if(!name.trim())throw Error('Укажите название версии.');if((p.history?.length||0)>=10)throw Error('Удалите одну из десяти сохранённых версий.');const {history,...model}=p;const version:ModelVersion={id:uid(),name:name.trim(),createdAt:new Date().toISOString(),payload:JSON.stringify(model)};const next={...p,history:[...(history||[]),version]};validate(next);if(new TextEncoder().encode(JSON.stringify(next)).byteLength>PROJECT_MAX_BYTES)throw Error('Версия превышает лимит файла. Экспортируйте проект отдельно.');return next;}

export function validate(p:Project):void {
 if(!p||p.format!=='service-atlas'||(p.version!==1&&p.version!==2)||!p.name?.trim())throw Error('Неподдерживаемый формат проекта.');
 if(!Array.isArray(p.objects)||!Array.isArray(p.relations)||!Array.isArray(p.views)||!Array.isArray(p.scenarios)||!p.views.length)throw Error('В проекте отсутствуют обязательные разделы.');
 const unique=(items:{id:string}[])=>{const ids=items.map(x=>x.id);if(ids.some(x=>typeof x!=='string'||!x)||new Set(ids).size!==ids.length)throw Error('Повторяющиеся или пустые идентификаторы.');};
 unique(p.objects);unique(p.relations);unique(p.views);unique(p.scenarios);validateExtensions(p);validateProvenance(p);
 const properties=(value:unknown)=>value===undefined||!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.values(value).every(item=>typeof item==='string');
 if(p.objects.some(o=>!properties(o.properties))||p.relations.some(r=>!properties(r.properties)))throw Error('Дополнительные свойства должны содержать текстовые значения.');
 if(p.views.some(v=>!v.name?.trim()||v.placements.some(n=>n.locked!==undefined&&typeof n.locked!=='boolean')))throw Error('Некорректное название схемы или закрепление карточки.');
 const objects=new Map(p.objects.map(o=>[o.id,o])); const relations=new Map(p.relations.map(r=>[r.id,r]));
 for(const o of p.objects){if(!o.name?.trim()||!Object.hasOwn(kinds,o.kind)||!(o.certainty in certaintyLabels))throw Error('Некорректная карточка объекта.');let q=o;const seen=new Set([q.id]);while(q.parentId){if(!objects.has(q.parentId)||seen.has(q.parentId))throw Error('Неверная или циклическая вложенность.');seen.add(q.parentId);q=objects.get(q.parentId)!;}}
 for(const r of p.relations)if(!objects.has(r.from)||!objects.has(r.to)||!r.name?.trim()||!(r.certainty in certaintyLabels))throw Error('Связь ссылается на отсутствующий объект.');
 for(const v of p.views){if(v.parentId&&!objects.has(v.parentId))throw Error('Неизвестный родитель схемы.');const ids=new Set(v.placements.map(n=>n.objectId));if(ids.size!==v.placements.length)throw Error('Дубликат объекта на схеме.');for(const n of v.placements)if(!objects.has(n.objectId)||!Number.isFinite(n.x)||!Number.isFinite(n.y))throw Error('Некорректное расположение объекта.');for(const id of v.relationIds){const r=relations.get(id);if(!r||!ids.has(r.from)||!ids.has(r.to))throw Error('У связи отсутствует участник на схеме.');}}
 for(const o of p.objects)if(o.diagramIcon!==undefined&&(!Number.isInteger(o.diagramIcon)||o.diagramIcon<0||o.diagramIcon>11))throw Error('Некорректный значок объекта.');
 for(const {details:d} of p.relations)if(d!==undefined&&(!d||![0,1,2].includes(d.v)||[d.protocol,d.action,d.label,d.purpose].some(t=>t!==undefined&&typeof t!=='string')||
   d.port!==undefined&&(!Number.isInteger(d.port)||d.port<1||d.port>65535)||d.bidirectional!==undefined&&typeof d.bidirectional!=='boolean'))throw Error('Некорректные свойства связи.');
 for(const view of p.views){
   if(view.placements.some(n=>n.diagramGroup!==undefined&&typeof n.diagramGroup!=='string'))throw Error('Некорректная группа схемы.');
   if(view.areas!==undefined&&(!Array.isArray(view.areas)||view.areas.some(a=>!a||typeof a.name!=='string'||!/^#[0-9a-f]{6}$/i.test(a.color)||!Array.isArray(a.members)||a.members.some(id=>typeof id!=='string')||a.collapsed!==undefined&&typeof a.collapsed!=='boolean')))throw Error('Некорректная область схемы.');
   validateCanvas(view);
 }
 const stepIds=new Set<string>();const visit=(s:Step,depth=0)=>{if(depth>20||stepIds.has(s.id)||!s.name?.trim())throw Error('Некорректный шаг сценария.');stepIds.add(s.id);if(s.objectId&&!objects.has(s.objectId)||s.relationId&&!relations.has(s.relationId))throw Error('Шаг ссылается на отсутствующий элемент.');for(const path of s.paths||[])for(const child of path.steps)visit(child,depth+1);};
 for(const scenario of p.scenarios){if(!p.views.some(v=>v.id===scenario.viewId))throw Error('Неизвестная схема сценария.');for(const s of scenario.steps)visit(s);}
}

// Источники ссылаются на общую карточку (o:) или связь (r:), а не на размещение на схеме.
function validateProvenance(p:Project){
  const sections=['factSources','factSnapshots','sourceBindings','fieldRules','observations','decisions'] as const;
  if(p.version===1){
    if(sections.some(key=>p[key]!==undefined))throw Error('Для сведений об источниках нужен формат проекта 2.');
    return;
  }
  const text=(s:unknown):s is string=>typeof s==='string' && !!s.trim();
  const date=(s:unknown)=>{
    if(!text(s)||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{3})?Z$/.test(s)||!Number.isFinite(Date.parse(s)))return false;
    return new Date(s).toISOString()===(s.includes('.')?s:s.slice(0,-1)+'.000Z');
  };
  function index<T extends {id:string}>(items:T[]|undefined,label:string){
    if(!Array.isArray(items))throw Error('Отсутствует раздел «'+label+'».');
    const map=new Map<string,T>();
    for(const row of items){
      if(!row||!text(row.id)||row.id!==row.id.trim()||map.has(row.id))throw Error('Проверьте идентификаторы раздела «'+label+'».');
      map.set(row.id,row);
    }
    return map;
  }
  const sources=index(p.factSources,'Источники'),snapshots=index(p.factSnapshots,'Снимки');
  const bindings=index(p.sourceBindings,'Привязки'),rules=index(p.fieldRules,'Правила полей');
  const facts=index(p.observations,'Наблюдения'),decisions=index(p.decisions,'Решения');
  const entities=new Set([...p.objects.map(o=>'o:'+o.id),...p.relations.map(r=>'r:'+r.id)]);
  const hosts=new Set<string>();
  for(const o of p.objects)if(o.hostId!==undefined){
    if(hosts.has(o.hostId))throw Error('Для узла уже есть карточка. Используйте её на другой схеме.');
    hosts.add(o.hostId);
  }
  for(const src of sources.values())if(!text(src.name))throw Error('Укажите название источника.');
  for(const snap of snapshots.values()){
    const inv=snap.inventory;
    if(inv!==undefined&&(!inv||!text(inv.schema)||!text(inv.area)||typeof inv.complete!=='boolean'||!Array.isArray(inv.keys)||!inv.keys.every(text)||
      (inv.unknown!==undefined&&typeof inv.unknown!=='boolean')||(inv.sheet!==undefined&&!text(inv.sheet))||
      (inv.lines!==undefined&&(!Array.isArray(inv.lines)||inv.lines.length!==inv.keys.length||inv.lines.some(n=>!Number.isSafeInteger(n)||n<1)))||new Set(inv.keys).size!==inv.keys.length))
      throw Error('Проверьте описание выборки и ключи записей.');
    if(!sources.has(snap.sourceId)||!text(snap.scope)||!date(snap.importedAt)||
      snap.observedAt!==null&&(!date(snap.observedAt)||Date.parse(snap.observedAt)>Date.parse(snap.importedAt)))
      throw Error('Проверьте источник, область выборки и даты снимка.');
  }
  const keys=new Set<string>();
  for(const link of bindings.values()){
    if(!sources.has(link.sourceId)||!entities.has(link.entityKey)||!text(link.externalType)||!text(link.externalId)||link.externalId!==link.externalId.trim()||link.externalType!==link.externalType.trim())
      throw Error('Привязка ссылается на неизвестную карточку, связь или источник.');
    const key=JSON.stringify([link.sourceId,link.externalType,link.externalId]);
    if(keys.has(key))throw Error('Внешняя запись уже привязана к модели.');
    keys.add(key);
  }
  for(const rule of rules.values()){
    if(!text(rule.name)||!Number.isSafeInteger(rule.ttlDays)||rule.ttlDays<1||rule.ttlDays>36500||
      !Array.isArray(rule.priority)||new Set(rule.priority).size!==rule.priority.length||rule.priority.some(id=>!sources.has(id)))
      throw Error('Проверьте срок актуальности и порядок источников поля.');
  }
  const seen=new Set<string>();
  for(const fact of facts.values()){
    const link=bindings.get(fact.bindingId),snap=snapshots.get(fact.snapshotId);
    if(!link||!snap||link.sourceId!==snap.sourceId||!rules.has(fact.field)||!text(fact.value)||
      !text(fact.locator)||!text(fact.certainty)||!Object.hasOwn(certaintyLabels,fact.certainty))
      throw Error('Проверьте привязку, снимок и основание наблюдения.');
    const key=JSON.stringify([fact.bindingId,fact.snapshotId,fact.field]);
    if(seen.has(key))throw Error('В снимке уже есть значение этого поля для записи.');
    seen.add(key);
  }
  const latest=new Map<string,number>();
  for(const decision of decisions.values()){
    if(!text(decision.value)||!text(decision.reason)||!date(decision.decidedAt)||!Array.isArray(decision.basis)||
      !decision.basis.length||new Set(decision.basis).size!==decision.basis.length)
      throw Error('Укажите значение, дату и основание решения.');
    const time=Date.parse(decision.decidedAt);
    for(const id of decision.basis){
      const fact=facts.get(id);
      if(!fact||fact.field!==decision.field||bindings.get(fact.bindingId)?.entityKey!==decision.entityKey||
        Date.parse(snapshots.get(fact.snapshotId)!.importedAt)>time)
        throw Error('Основание решения не соответствует объекту, полю или дате.');
    }
    const key=JSON.stringify([decision.entityKey,decision.field]);
    if(time<=(latest.get(key)??-Infinity))throw Error('Нарушена хронология решений по полю.');
    latest.set(key,time);
  }
}

function validateCanvas(view:View){
 const color=(v:unknown)=>v===undefined||typeof v==='string'&&/^#[\da-f]{6}$/i.test(v);
 const range=(v:unknown,min:number,max:number)=>v===undefined||typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
 const choice=(v:unknown,values:string[])=>v===undefined||typeof v==='string'&&values.includes(v);
 const flag=(v:unknown)=>v===undefined||typeof v==='boolean';
 const group=(v:unknown)=>v===undefined||typeof v==='string'&&v.length>0&&v.length<=128;
 const strokeStyles=['solid','dashed','dotted'];
 const paint=(p:CanvasPaint|undefined)=>p===undefined||!!p&&typeof p==='object'&&!Array.isArray(p)&&
  color(p.fill)&&color(p.stroke)&&color(p.textColor)&&range(p.opacity,0,1)&&range(p.strokeWidth,0,16)&&
  range(p.radius,0,160)&&choice(p.align,['left','center','right'])&&choice(p.strokeStyle,strokeStyles);
 if(view.placements.some(p=>!group(p.groupId)||!paint(p.paint)))throw Error('Некорректное оформление карточки.');
 if(view.figures!==undefined){
  if(!Array.isArray(view.figures)||view.figures.length>10000)throw Error('Некорректный список фигур.');
  const ids=new Set(view.placements.map(p=>p.objectId));
  for(const f of view.figures){
   if(!f||typeof f.id!=='string'||!f.id||f.id.length>128||ids.has('f:'+f.id)||!Object.hasOwn(figureNames,f.kind)||
    ![f.x,f.y,f.width,f.height].every(Number.isFinite)||f.width<16||f.height<16||f.width>12000||f.height>12000||
    typeof f.text!=='string'||f.text.length>2000||!f.paint||!paint(f.paint)||!flag(f.locked)||!flag(f.behind)||!group(f.groupId)||!range(f.angle,-360,360))throw Error('Некорректная фигура на схеме.');
   ids.add('f:'+f.id);
  }
 }
 for(const e of Object.values(view.edgeStyles||{}))if(!e||!color(e.color)||!color(e.labelColor)||!range(e.width,.5,16)||
  !range(e.opacity,0,1)||!range(e.labelPosition,0,1)||e.labelText!==undefined&&(typeof e.labelText!=='string'||e.labelText.length>200)||
  !choice(e.strokeStyle,strokeStyles)||!choice(e.arrows,['end','start','both','none']))throw Error('Некорректное оформление связи.');
}
export function updateObject(p:Project,id:string,patch:Partial<ObjectModel>):Project {const next={...p,objects:p.objects.map(o=>o.id===id?{...o,...patch,id}:o)};validate(next);return next;}
export function addExisting(p:Project,viewId:string,objectId:string):Project {
 const v=p.views.find(v=>v.id===viewId)!;if(v.placements.some(n=>n.objectId===objectId))return p;
 const width=244,height=162,gap=32,preferred={x:90+v.placements.length*45,y:120+v.placements.length*40};
 const clear=(point:{x:number;y:number})=>v.placements.every(n=>point.x>=n.x+width+gap||point.x+width+gap<=n.x||point.y>=n.y+height+gap||point.y+height+gap<=n.y);
 const candidates=[preferred,...v.placements.flatMap(n=>[{x:n.x+width+gap,y:n.y},{x:n.x-width-gap,y:n.y},{x:n.x,y:n.y+height+gap},{x:n.x,y:n.y-height-gap}])];
 candidates.sort((a,b)=>Math.hypot(a.x-preferred.x,a.y-preferred.y)-Math.hypot(b.x-preferred.x,b.y-preferred.y));
 const position=candidates.find(clear)||{x:preferred.x,y:Math.max(0,...v.placements.map(n=>n.y+height+gap))};
 const next={...p,views:p.views.map(x=>x.id===viewId?{...x,placements:[...x.placements,{objectId,...position}]}:x)};validate(next);return next;
}
export function removePlacement(p:Project,viewId:string,objectId:string):Project {const next={...p,views:p.views.map(v=>v.id===viewId?{...v,placements:v.placements.filter(n=>n.objectId!==objectId),relationIds:v.relationIds.filter(id=>{const r=p.relations.find(r=>r.id===id)!;return r.from!==objectId&&r.to!==objectId;})}:v)};validate(next);return next;}
export function scenarioSteps(s:Scenario,choices:Record<string,string>):Step[]{const flat:Step[]=[];const visit=(steps:Step[],prefix='')=>{for(const step of steps){flat.push(prefix?{...step,name:prefix+step.name}:step);if(step.paths?.length){if(step.pathMode==='parallel'){for(const path of step.paths)visit(path.steps,path.name+': ');}else{const path=step.paths.find(p=>p.id===choices[step.id])||step.paths[0];visit(path.steps,prefix);}}}};visit(s.steps);return flat;}

export function saveScenario(p:Project,scenario:Scenario):Project {
 if(!scenario.name.trim()||!scenario.steps.length)throw Error('Укажите название сценария и добавьте хотя бы один шаг.');
 const view=p.views.find(v=>v.id===scenario.viewId);if(!view)throw Error('Схема сценария не найдена.');
 const visit=(steps:Step[],depth=0)=>{if(depth>20)throw Error('Слишком много уровней сценария.');for(const s of steps){if(!s.name.trim())throw Error('У каждого шага должно быть название.');if(s.objectId&&s.relationId)throw Error('Выберите один элемент для шага.');if(s.objectId&&!view.placements.some(n=>n.objectId===s.objectId)||s.relationId&&!view.relationIds.includes(s.relationId))throw Error('Элемент шага отсутствует на схеме сценария.');const paths=s.paths||[];if(new Set(paths.map(p=>p.id)).size!==paths.length)throw Error('Повторяющийся идентификатор ветви.');for(const path of paths){if(!path.name.trim()||!path.steps.length)throw Error('Укажите название ветви и добавьте в неё шаг.');visit(path.steps,depth+1);}}};
 visit(scenario.steps);
 const clean=structuredClone({...scenario,name:scenario.name.trim()});
 const next={...p,scenarios:p.scenarios.some(s=>s.id===clean.id)?p.scenarios.map(s=>s.id===clean.id?clean:s):[...p.scenarios,clean]};validate(next);return next;
}

function validateExtensions(p:Project):void {
 const fail=(text:string):never=>{throw Error(text);};
 const text=(value:unknown)=>typeof value==='string';
 if(p.passport!==undefined){if(!p.passport||typeof p.passport!=='object'||Array.isArray(p.passport)||![p.passport.purpose,p.passport.owners,p.passport.scope,p.passport.notes].every(text)||p.passport.homeViewId!==undefined&&(!text(p.passport.homeViewId)||!p.views.some(v=>v.id===p.passport!.homeViewId)))fail('Некорректный паспорт проекта.');}
 for(const o of p.objects){if(o.external!==undefined&&typeof o.external!=='boolean'||o.lifecycle!==undefined&&!Object.hasOwn(lifecycleLabels,o.lifecycle))fail('Некорректная классификация объекта.');if(o.hostId!==undefined&&(o.kind!=='infrastructure'||!text(o.hostId)||!p.hosts?.some(h=>h.id===o.hostId)))fail('Неизвестный узел инфраструктуры.');const d=o.dataModel;if(d){if(d.returnType!==undefined&&!text(d.returnType))fail('Некорректный возвращаемый тип.');for(const field of ['triggers','constraints'] as const){const entries=d[field];if(entries!==undefined){if(!Array.isArray(entries)||entries.length>10000)fail('Некорректная структура БД.');const ids=new Set<string>();for(const entry of entries){if(!entry||![entry.id,entry.name,entry.definition].every(text)||!entry.id||ids.has(entry.id))fail('Некорректные элементы структуры БД.');ids.add(entry.id);if(field==='triggers'){const trigger=entry as NonNullable<DataModel['triggers']>[number];if(![trigger.event,trigger.timing].every(text))fail('Некорректный триггер.');}else if(!['primary','foreign','unique','check','index'].includes((entry as NonNullable<DataModel['constraints']>[number]).kind))fail('Некорректное ограничение.');}}}}}
 for(const v of p.views)if(v.purpose!==undefined&&!Object.hasOwn(viewPurposeLabels,v.purpose))fail('Некорректное назначение схемы.');
 for(const g of p.groups||[])if(g.kind!==undefined&&!Object.hasOwn(groupKindLabels,g.kind))fail('Некорректная граница группы.');
 for(const v of p.views){if(v.notation!==undefined&&!['architecture','bpmn','idef0'].includes(v.notation))fail('Неизвестная нотация схемы.');if(v.notation==='bpmn'){if(!v.bpmn||!text(v.bpmn.xml)||v.bpmn.xml.length>3000000||/<!DOCTYPE|<!ENTITY/i.test(v.bpmn.xml)||!/<(?:[\w.-]+:)?definitions\b/.test(v.bpmn.xml))fail('Некорректный документ BPMN.');}else if(v.bpmn!==undefined)fail('Документ BPMN у другой нотации.');if(v.notation==='idef0'){const d=v.idef0!;if(!d||![d.node,d.purpose,d.viewpoint].every(text)||!/^A(?:-0|0|[1-6][0-6]*)$/.test(d.node)||!Array.isArray(d.boxes)||!Array.isArray(d.ports)||!Array.isArray(d.flows)||d.boxes.length>6||d.ports.length>200||d.flows.length>1000)fail('Некорректный документ IDEF0.');const unique=(items:{id:string}[])=>{const ids=new Set<string>();for(const x of items){if(!x||!text(x.id)||!x.id||ids.has(x.id))fail('Повторяющийся элемент IDEF0.');ids.add(x.id);}};unique(d.boxes);unique(d.ports);unique(d.flows);const numbers=new Set<number>();for(const b of d.boxes){if(!text(b.name)||!b.name.trim()||!Number.isInteger(b.number)||b.number<0||b.number>6||numbers.has(b.number)||!Number.isFinite(b.x)||!Number.isFinite(b.y)||b.x<90||b.x>950||b.y<90||b.y>640||b.objectId!==undefined&&!text(b.objectId))fail('Некорректная функция IDEF0.');numbers.add(b.number);}for(const port of d.ports)if(!text(port.name)||!port.name.trim()||!['left','right','top','bottom'].includes(port.side)||port.parentFlowId!==undefined&&!text(port.parentFlowId)||port.tunnel!==undefined&&typeof port.tunnel!=='boolean')fail('Некорректная граница IDEF0.');const endpoint=(e:IdefEndpoint,source:boolean)=>{if(!e||typeof e!=='object'||!!e.boxId===!!e.portId)return false;if(e.boxId)return d.boxes.some(b=>b.id===e.boxId)&&(source?e.side==='right':['left','top','bottom'].includes(e.side||''));const port=d.ports.find(port=>port.id===e.portId);return !!port&&(source?port.side!=='right':port.side==='right');};for(const f of d.flows)if(!text(f.name)||!f.name.trim()||!endpoint(f.from,true)||!endpoint(f.to,false))fail('Некорректная стрелка IDEF0.');if(d.parent){const parent=p.views.find(view=>view.id===d.parent!.viewId);if(parent?.notation!=='idef0'||!parent.idef0?.boxes.some(b=>b.id===d.parent!.boxId)||parent.id===v.id)fail('Некорректная декомпозиция IDEF0.');let current=parent!;const seen=new Set([v.id]);while(current.idef0?.parent){if(seen.has(current.id))fail('Цикл декомпозиции IDEF0.');seen.add(current.id);const next=p.views.find(view=>view.id===current.idef0!.parent!.viewId);if(!next)fail('Неизвестный родитель IDEF0.');current=next!;}}}else if(v.idef0!==undefined)fail('Документ IDEF0 у другой нотации.');}
 const arrays=['savedFilters','environments','hosts','instances','groups','evidence','attachments','questions','runbooks','history','diagnosticSessions'] as const;
 for(const key of arrays){const items=p[key];if(items!==undefined){if(!Array.isArray(items)||items.length>10000)fail('Некорректный раздел '+key);const ids=new Set<string>();for(const item of items){if(!item||!text(item.id)||!item.id||ids.has(item.id))fail('Некорректные идентификаторы в '+key);ids.add(item.id);}}}
 const objectIds=new Set(p.objects.map(o=>o.id)),relationIds=new Set(p.relations.map(r=>r.id)),entity=(key:string)=>key===''||key.startsWith('o:')&&objectIds.has(key.slice(2))||key.startsWith('r:')&&relationIds.has(key.slice(2));
 for(const o of p.objects){if(![o.name,o.summary,o.description,o.source].every(text))fail('Некорректный текст объекта.');if(o.dataModel){const d=o.dataModel;if(!text(d.definition)||d.columns!==undefined&&!Array.isArray(d.columns)||d.parameters!==undefined&&!Array.isArray(d.parameters))fail('Некорректная модель данных.');for(const c of d.columns||[])if(!c||![c.id,c.name,c.type].every(text)||typeof c.nullable!=='boolean'||typeof c.primary!=='boolean'||c.references&&(!objectIds.has(c.references.objectId)||!text(c.references.column)))fail('Некорректная колонка.');for(const a of d.parameters||[])if(!a||![a.id,a.name,a.type].every(text)||!['in','out','inout'].includes(a.direction))fail('Некорректный параметр процедуры.');}}
 for(const r of p.relations)if(![r.name,r.description].every(text))fail('Некорректный текст связи.');
 for(const item of [...p.objects,...p.relations])if(item.tags!==undefined&&(!Array.isArray(item.tags)||item.tags.some(t=>!text(t)||t.length>100)))fail('Некорректные метки.');
 for(const f of p.savedFilters||[])if(![f.name,f.query,f.category,f.tag,f.certainty].every(text))fail('Некорректный фильтр.');
 for(const e of p.environments||[])if(![e.name,e.description].every(text)||!e.name.trim())fail('Некорректное окружение.');
 for(const h of p.hosts||[])if(![h.name,h.address,h.description].every(text)||!h.name.trim()||h.environmentId&&!p.environments?.some(e=>e.id===h.environmentId))fail('Некорректный узел размещения.');
 for(const i of p.instances||[])if(!text(i.name)||!i.name.trim()||!objectIds.has(i.objectId)||!p.hosts?.some(h=>h.id===i.hostId)||i.properties&&Object.values(i.properties).some(v=>!text(v)))fail('Некорректный экземпляр.');
 const groups=new Map((p.groups||[]).map(g=>[g.id,g]));for(const g of groups.values()){if(!text(g.name)||!g.name.trim()||!Array.isArray(g.objectIds)||g.objectIds.some(id=>!objectIds.has(id)))fail('Некорректная группа.');let parent=g.parentId;const seen=new Set([g.id]);while(parent){const owner=groups.get(parent);if(!owner||seen.has(parent))fail('Цикл или отсутствующий родитель группы.');seen.add(parent);parent=owner!.parentId;}}
 const mimes=['text/plain','text/markdown','application/json','application/pdf','image/png','image/jpeg','image/webp'];
 for(const a of p.attachments||[])if(![a.name,a.entityKey,a.mime,a.data,a.createdAt].every(text)||!entity(a.entityKey)||!mimes.includes(a.mime)||a.data.length>4200000||!/^data:[^;,]+;base64,[A-Za-z0-9+/=]*$/.test(a.data)||!a.data.startsWith('data:'+a.mime+';base64,'))fail('Некорректное или слишком большое вложение.');
 for(const e of p.evidence||[])if(![e.entityKey,e.title,e.content,e.checkedAt,e.conclusion].every(text)||!entity(e.entityKey)||e.attachmentId&&!p.attachments?.some(a=>a.id===e.attachmentId))fail('Некорректный источник.');
 for(const q of p.questions||[])if(![q.entityKey,q.title,q.answer].every(text)||!entity(q.entityKey)||!['open','resolved'].includes(q.status))fail('Некорректный вопрос.');
 for(const b of p.runbooks||[]){if(!text(b.name)||!b.name.trim()||b.objectId&&!objectIds.has(b.objectId)||!Array.isArray(b.steps))fail('Некорректная инструкция.');const ids=new Set(b.steps.map(s=>s.id));if(ids.size!==b.steps.length)fail('Повторяющиеся шаги инструкции.');for(const step of b.steps)if(![step.id,step.title,step.command,step.expected,step.entityKey].every(text)||!entity(step.entityKey)||step.success&&!ids.has(step.success)||step.failure&&!ids.has(step.failure))fail('Некорректный шаг инструкции.');}
 for(const r of p.diagnosticSessions||[]){
 if(![r.name,r.runbookName,r.startedAt,r.parameters,r.currentStepId].every(text)||!r.name.trim()||!['active','completed'].includes(r.status)||!Number.isFinite(Date.parse(r.startedAt))||r.finishedAt!==undefined&&(!text(r.finishedAt)||!Number.isFinite(Date.parse(r.finishedAt)))||!Array.isArray(r.steps)||!r.steps.length||r.steps.length>10000||!Array.isArray(r.observations))fail('Некорректный сеанс диагностики.');
 const ids=new Set(r.steps.map(s=>s.id));if(ids.size!==r.steps.length||!ids.has(r.currentStepId))fail('Некорректные шаги сеанса.');
 for(const s of r.steps)if(![s.id,s.title,s.command,s.expected,s.entityKey].every(text)||s.success&&!ids.has(s.success)||s.failure&&!ids.has(s.failure))fail('Некорректный снимок инструкции.');
 if(r.attempts!==undefined){if(!Array.isArray(r.attempts)||r.attempts.length>10000)fail('Слишком большая история проверок.');const attempts=new Set<string>();for(const a of r.attempts){if(!a||![a.id,a.stepId,a.actual,a.source,a.recordedAt,a.parameters].every(text)||!a.id||attempts.has(a.id)||!ids.has(a.stepId)||!['pass','fail','skipped'].includes(a.outcome)||!Number.isFinite(Date.parse(a.recordedAt))||a.outcome!=='skipped'&&!a.actual.trim())fail('Некорректная история проверок.');attempts.add(a.id);}}
 const seen=new Set<string>();for(const o of r.observations){if(!o||![o.stepId,o.actual,o.source,o.recordedAt].every(text)||!ids.has(o.stepId)||seen.has(o.stepId)||!['pending','pass','fail','skipped'].includes(o.outcome)||o.outcome!=='pending'&&(!Number.isFinite(Date.parse(o.recordedAt))||o.outcome!=='skipped'&&!o.actual.trim()))fail('Некорректное наблюдение диагностики.');seen.add(o.stepId);}
 }
 if((p.history?.length||0)>10)fail('Допустимо не более десяти версий.');for(const v of p.history||[])if(![v.name,v.createdAt,v.payload].every(text)||v.payload.length>PROJECT_MAX_BYTES)fail('Некорректная версия модели.');
 const finitePoint=(v:{x:number;y:number})=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y);
 for(const view of p.views){
  if(view.auto){
    const {spec,nodes,edges,hidden,hiddenEdges}=view.auto;
    if(!spec||![nodes,edges,hidden,hiddenEdges].every(a=>Array.isArray(a)&&a.every(x=>typeof x==='string'))||
      ![spec.root,spec.environment,spec.relation,spec.date].every(x=>typeof x==='string')||
      !['service','deployment','apps','data','monitor'].includes(spec.mode)||!['both','in','out'].includes(spec.direction)||
      !['','confirmed','hypothesis','unknown'].includes(spec.certainty)||!Number.isInteger(spec.depth)||spec.depth<1||spec.depth>8||
      !Number.isInteger(spec.limit)||spec.limit<1||spec.limit>500||!/^\d{4}-\d\d-\d\d$/.test(spec.date)||!Number.isFinite(Date.parse(spec.date)))fail('Проверьте параметры автоматической схемы.');
  }
  if(!text(view.name))fail('Некорректная схема.');for(const style of Object.values(view.edgeStyles||{})){if(style.sourceSide&&!['left','right','top','bottom'].includes(style.sourceSide)||style.targetSide&&!['left','right','top','bottom'].includes(style.targetSide)||style.sourceSlot!==undefined&&style.sourceSlot!==0&&style.sourceSlot!==1||style.targetSlot!==undefined&&style.targetSlot!==0&&style.targetSlot!==1||style.points&&(!Array.isArray(style.points)||style.points.length>100||!style.points.every(finitePoint))||style.labelOffset&&!finitePoint(style.labelOffset)||style.hideLabel!==undefined&&typeof style.hideLabel!=='boolean'||style.pointPolicy!==undefined&&!['follow','fixed','auto'].includes(style.pointPolicy))fail('Некорректный маршрут связи.');}}
 const calls=new Map<string,string[]>();for(const scenario of p.scenarios){const targets:string[]=[];const visit=(steps:Step[],depth=0)=>{if(depth>20)fail('Слишком глубокий сценарий.');for(const s of steps){if(!text(s.description)||s.pathMode&&!['alternate','parallel'].includes(s.pathMode)||s.reverse!==undefined&&typeof s.reverse!=='boolean')fail('Некорректный шаг сценария.');if(s.scenarioId){if(!p.scenarios.some(t=>t.id===s.scenarioId)||s.objectId||s.relationId)fail('Некорректный переход сценария.');targets.push(s.scenarioId);}for(const path of s.paths||[])visit(path.steps,depth+1);}};visit(scenario.steps);calls.set(scenario.id,targets);}
 const done=new Set<string>(),stack=new Set<string>();function walk(id:string){if(stack.has(id))fail('Переходы между сценариями образуют цикл.');if(done.has(id))return;stack.add(id);for(const target of calls.get(id)||[])walk(target);stack.delete(id);done.add(id);}for(const id of calls.keys())walk(id);
}
