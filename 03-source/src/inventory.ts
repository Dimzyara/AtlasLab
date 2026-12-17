import type {Sheet} from './xlsx';
import type {Mapping,RecordKind} from './registry';

type Profile={kind:RecordKind;sheet:string;columns:Mapping};
const profiles=new Map<string,Profile>([
  ['atlas.zabbix.v1',{kind:'host',sheet:'Хосты',columns:{
    key:'ID хоста',name:'Хост',address:'Адреса',monitoring:'Мониторинг включён'
  }}],
  ['atlas.cmdb.v1',{kind:'cmdb.ci',sheet:'Реестр',columns:{
    key:'ID записи',name:'Хост',owner:'Владелец',service:'Сервис'
  }}],
  ['atlas.grafana.v1',{kind:'grafana.panel',sheet:'Панели',columns:{
    key:'ID панели',name:'Хост',dashboard:'Дашборд',metric:'Метрика',datasource:'Источник данных'
  }}],
  ['atlas.config.v1',{kind:'config.reference',sheet:'Ссылки',columns:{
    key:'ID ссылки',name:'Хост',reference:'Кандидат связи',fragment:'Фрагмент',document:'Документ'
  }}],
  ['atlas.vmware.v1',{kind:'vmware.vm',sheet:'ВМ',columns:{
    key:'Instance UUID',name:'Имя ВМ',address:'IP',hypervisor:'Узел размещения',cluster:'Кластер',datastore:'Хранилища'
  }}],
  ['atlas.ad.v1',{kind:'ad.computer',sheet:'Компьютеры',columns:{
    key:'Object GUID',name:'DNS-имя',ou:'Подразделение',adGroups:'Группы AD'
  }}]
]);

export function inventoryProfile(book:{schema:string;coverage:string;sheets:Sheet[];source:string;scope:string;at:string}){
  if(!book.schema)return;
  const profile=profiles.get(book.schema);
  if(!profile)throw Error('Неизвестная схема книги «'+book.schema+'». Выберите поддерживаемую версию.');
  if(!book.source||!book.scope||!book.at||!['Полная','Частичная'].includes(book.coverage))
    throw Error('На листе «Выборка» нужны профиль, область, дата UTC и полнота (Полная или Частичная).');
  const sheet=book.sheets.find(s=>s.name===profile.sheet);
  if(!sheet)throw Error('Для этой схемы нужен лист «'+profile.sheet+'».');
  for(const name of Object.values(profile.columns)){
    if(sheet.headers.filter(h=>h===name).length!==1)throw Error('На листе «'+sheet.name+'» ожидается один столбец «'+name+'».');
  }
  return profile;
}
