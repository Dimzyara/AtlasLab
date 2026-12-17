import type {Project} from '../src/domain.ts';

// Ожидаем один рабочий узел из двух источников и отдельный одноимённый тестовый.
// Новый реестр расходится с решением инженера. Запись API в БД остаётся гипотезой.
export function crmV1():Project {
  const base = {summary:'Учебный пример', description:'', certainty:'confirmed' as const, source:'Учебная модель CRM'};
  return {
    format:'service-atlas',version:1,name:'CRM · происхождение данных',
    passport:{purpose:'Проверить источники и ручное решение в разделе «Исследование».',owners:'Учебная команда',
      scope:'Вымышленные данные',notes:'Выберите SQL-01 · Основное, затем связь с API.',homeViewId:'crm'},
    environments:[{id:'prod',name:'Основное',description:''},{id:'test',name:'Тестовое',description:''}],
    hosts:[
      {id:'h1',name:'SQL-01',address:'192.0.2.10',environmentId:'prod',description:''},
      {id:'h2',name:'SQL-01',address:'192.0.2.11',environmentId:'test',description:''}
    ],
    objects:[
      {...base,id:'crm-api',kind:'app',name:'CRM API'},
      {...base,id:'sql',kind:'infrastructure',name:'SQL-01 · Основное',hostId:'h1',summary:'Два источника и решение инженера'},
      {...base,id:'test-sql',kind:'infrastructure',name:'SQL-01 · Тестовое',hostId:'h2',summary:'Тот же hostname, другое окружение'},
      {...base,id:'db',kind:'database',name:'База CRM'}
    ],
    instances:[{id:'db-1',objectId:'db',hostId:'h1',name:'CRM'}],
    relations:[{id:'writes',from:'crm-api',to:'db',name:'Записывает заявки',description:'Нужна проверка конфигурации.',certainty:'hypothesis'},
      {id:'runs',from:'db',to:'sql',name:'Размещена на',description:'Экземпляр CRM',certainty:'confirmed'}],
    views:[{id:'crm',name:'Архитектура CRM',purpose:'deployment',placements:[
      {objectId:'crm-api',x:60,y:70},{objectId:'db',x:430,y:70},{objectId:'sql',x:800,y:70,locked:true},
      {objectId:'test-sql',x:800,y:340}],relationIds:['writes','runs']}],
    scenarios:[{id:'flow',name:'Проверка размещения CRM',viewId:'crm',steps:[
      {id:'first',objectId:'crm-api',name:'API',description:'Начало маршрута'},
      {id:'second',relationId:'writes',name:'Проверить запись',description:'Связь требует подтверждения.'},
      {id:'third',objectId:'sql',name:'Сверить источники',description:'Откройте «Исследование» для основного SQL-01.'}]}]
  };
}

export function crmFacts() {
  const first='2026-12-10T09:00:00Z', latest='2026-12-15T08:30:00Z';
  return {
    factSources:[{id:'mon',name:'Мониторинг CRM'},{id:'reg',name:'Реестр сервисов'}],
    factSnapshots:[
      {id:'m1',sourceId:'mon',scope:'Два окружения CRM',observedAt:first,importedAt:'2026-12-10T09:05:00Z'},
      {id:'r1',sourceId:'reg',scope:'Основное',observedAt:first,importedAt:'2026-12-10T09:15:00Z'},
      {id:'r2',sourceId:'reg',scope:'Основное',observedAt:latest,importedAt:'2026-12-15T09:00:00Z'}
    ],
    sourceBindings:[
      {id:'mz',sourceId:'mon',externalType:'host',externalId:'101',entityKey:'o:sql'},
      {id:'rz',sourceId:'reg',externalType:'host',externalId:'101',entityKey:'o:sql'},
      {id:'mt',sourceId:'mon',externalType:'host',externalId:'102',entityKey:'o:test-sql'},
      {id:'rw',sourceId:'reg',externalType:'dependency',externalId:'101',entityKey:'r:writes'}
    ],
    fieldRules:[
      {id:'owner',name:'Владелец',priority:['reg','mon'],ttlDays:90},
      {id:'monitoring',name:'Мониторинг',priority:['mon'],ttlDays:7},
      {id:'operation',name:'Операция',priority:['reg'],ttlDays:30}
    ],
    observations:[
      {id:'tag',bindingId:'mz',snapshotId:'m1',field:'owner',value:'Команда БД',locator:'Хосты, строка 2, тег',certainty:'confirmed' as const},
      {id:'enabled',bindingId:'mz',snapshotId:'m1',field:'monitoring',value:'Включён',locator:'Хосты, строка 2',certainty:'confirmed' as const},
      {id:'test',bindingId:'mt',snapshotId:'m1',field:'monitoring',value:'Выключен',locator:'Хосты, строка 3',certainty:'confirmed' as const},
      {id:'initial',bindingId:'rz',snapshotId:'r1',field:'owner',value:'Команда CRM',locator:'Сервисы, строка 7',certainty:'confirmed' as const},
      {id:'later',bindingId:'rz',snapshotId:'r2',field:'owner',value:'Сопровождение CRM',locator:'Сервисы, строка 8',certainty:'confirmed' as const},
      {id:'write',bindingId:'rw',snapshotId:'r1',field:'operation',value:'Запись заявок',locator:'Связи, строка 4',certainty:'hypothesis' as const}
    ],
    decisions:[
      {id:'d1',entityKey:'o:sql',field:'owner',value:'Команда CRM',basis:['tag','initial'],
        reason:'Владелец сервиса подтверждён инженером по реестру. Тег описывает поддержку БД.',decidedAt:'2026-12-11T09:00:00Z'}
    ]
  };
}
