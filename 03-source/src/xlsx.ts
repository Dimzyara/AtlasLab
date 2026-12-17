// Read only the workbook, cell strings and worksheets. No formula evaluation or external relationships.
export type Row={line:number; cells:string[]; invalid:number[]};
export type Sheet={name:string; headers:string[]; rows:Row[]};
const invalid=()=>new Error('Не удалось прочитать XLSX. Сохраните книгу без пароля в формате .xlsx.');
const decode=new TextDecoder('utf-8',{fatal:true});
const elements=(item:Document|Element,name:string)=>Array.from(item.getElementsByTagNameNS('*',name));
async function archive(file:File){
  if(!/\.xlsx$/i.test(file.name)||file.size>16*1024*1024)throw Error('Выберите XLSX до 16 МиБ.');
  const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer);
  const u16=(p:number)=>view.getUint16(p,true),u32=(p:number)=>view.getUint32(p,true);
  let end=bytes.length-22;
  while(end>=Math.max(0,bytes.length-65557)&&u32(end)!==0x06054b50)end--;
  if(end<0||u32(end)!==0x06054b50||u16(end+10)>2048)throw invalid();
  const files=new Map<string,number>();
  for(let i=0,p=u32(end+16);i<u16(end+10);i++){
    if(u32(p)!==0x02014b50)throw invalid();
    const name=decode.decode(bytes.subarray(p+46,p+46+u16(p+28)));
    if(files.has(name))throw invalid();
    files.set(name,p);
    p+=46+u16(p+28)+u16(p+30)+u16(p+32);
  }
  let remaining=32*1024*1024;
  return async(name:string,optional=false)=>{
    const p=files.get(name);
    if(p===undefined&&optional)return null;
    if(p===undefined||u16(p+8)&1)throw invalid();
    const method=u16(p+10),len=u32(p+24),local=u32(p+42);
    if(u32(local)!==0x04034b50||![0,8].includes(method))throw invalid();
    if((remaining-=len)<0)throw Error('Слишком много данных в книге. Разделите её на части.');
    const start=local+30+u16(local+26)+u16(local+28);
    let stream=new Blob([bytes.subarray(start,start+u32(p+20))]).stream();
    if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
    const reader=stream.getReader(),out=new Uint8Array(len);
    let pos=0;
    for(;;){
      const part=await reader.read();
      if(part.done)break;
      if(pos+part.value.length>len){await reader.cancel();throw invalid();}
      out.set(part.value,pos);pos+=part.value.length;
    }
    const xml=decode.decode(out);
    if(pos!==len||/<!DOCTYPE|<!ENTITY/i.test(xml))throw invalid();
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    if(elements(doc,'parsererror').length)throw invalid();
    return doc;
  };
}
export async function readWorkbook(file:File){
  const read=await archive(file);
  const book=(await read('xl/workbook.xml'))!,rels=(await read('xl/_rels/workbook.xml.rels'))!;
  const strings=await read('xl/sharedStrings.xml',true);
  const text=(e:Element)=>elements(e,'t').map(t=>t.textContent).join('');
  const shared=strings?elements(strings,'si').map(text):[];
  const sheets:Sheet[]=[],meta=new Map<string,string>();
  for(const sheet of elements(book,'sheet')){
    const name=sheet.getAttribute('name')!;
    const id=Array.from(sheet.attributes).find(a=>a.localName==='id')?.value;
    const rel=elements(rels,'Relationship').find(r=>r.getAttribute('Id')===id);
    const target=rel?.getAttribute('Target')?.replace(/^\/?xl\//,'');
    if(!target||!/^worksheets\/[\w.-]+\.xml$/.test(target)||rel?.hasAttribute('TargetMode')&&rel.getAttribute('TargetMode')!=='Internal')continue;
    const doc=(await read('xl/'+target))!,rows:Row[]=[];
    for(const row of elements(doc,'row')){
      const cells:string[]=[],bad:number[]=[];
      for(const c of elements(row,'c')){
        const col=c.getAttribute('r')?.match(/^[A-Z]+/)?.[0];
        if(!col)throw invalid();
        const i=[...col].reduce((n,x)=>26*n+x.charCodeAt(0)-64,0)-1;
        if(i>255)continue;
        const t=c.getAttribute('t'),v=elements(c,'v')[0]?.textContent??'';
        if(elements(c,'f').length||t==='e'||(t==='s'&&shared[+v]===undefined)||(t==='b'&&!/^[01]$/.test(v)))bad.push(i);
        cells[i]=(t==='s'?shared[+v]??'':t==='inlineStr'?text(c):t==='b'?v==='1'?'Да':'Нет':v).trim();
      }
      if(!cells.some(Boolean)&&!bad.length)continue;
      if(name==='Выборка'){if(!bad.length&&cells[0])meta.set(cells[0],cells[1]||'');continue;}
      rows.push({cells,line:Number(row.getAttribute('r'))||rows.length+1,invalid:bad});
      if(rows.length>10001)throw Error('Лист содержит более 10 000 строк данных.');
    }
    if(rows.length)sheets.push({name,headers:rows[0].cells,rows:rows.slice(1)});
  }
  if(!sheets.length)throw Error('В книге нет листа с заголовками.');
  const studio=!meta.has('Схема')&&(meta.has('Снимок UTC')||meta.has('ID хостов'))&&sheets.some(s=>s.name==='Хосты'&&['ID хоста','Хост','Адреса','Мониторинг включён'].every(h=>s.headers.includes(h)));
  const snapshot=meta.get('Снимок UTC');
  const raw=studio?snapshot||'':meta.get('Сформировано UTC')||'';
  const base=elements(book,'workbookPr')[0]?.getAttribute('date1904');
  const date=raw&&Number.isFinite(+raw)?Math.round((+raw-(['1','true'].includes(base||'')?24107:25569))*86400)*1000:Date.parse(raw);
  return {sheets,studio,schema:meta.get('Схема')||'',coverage:meta.get('Полнота')||'',source:meta.get('Профиль')||'',scope:meta.get('Область')||'',
    at:Number.isFinite(date)&&Math.abs(date)<8e15?new Date(date).toISOString().slice(0,19):''};
}
