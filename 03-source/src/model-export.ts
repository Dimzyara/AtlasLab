import {idefSvg} from './process-model';
import {fieldLabels,objectTypeLabel} from './model-catalog';
import {visibleConnections,relationContext} from './large-model';
import {architectureRoutes,roundedRoutePath} from './route-model';
import {kinds,lifecycleLabels,viewPurposeLabels,groupKindLabels,certaintyLabels,type Figure,type Project,type View} from './domain';
import {dashPattern,figurePath,isLine} from './canvas-geometry';
import {staticSymbolMarkup,FIGURE_X} from './object-visuals';
import {groupMembers} from './advanced-model';
const escape=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
function figureSvg(f:Figure){
 const line=isLine(f.kind),p=f.paint,stroke=p.stroke||'#7296bd',dash=dashPattern(p.strokeStyle),align=p.align||(f.kind==='area'||f.kind==='text'?'left':'center');
 const anchor=align==='left'?'start':align==='right'?'end':'middle',x=align==='left'?12:align==='right'?f.width-12:f.width/2;
 const lines=f.text.split('\n'),y=f.kind==='area'?24:Math.max(14,f.height/2-(lines.length-1)*9+5);
 const outline=f.kind==='text'?'':`<g${line&&f.angle?` transform="rotate(${f.angle} ${f.width/2} ${f.height/2})"`:''}><path d="${figurePath(f)}" fill="${line?'none':p.fill||'none'}" fill-opacity="${p.opacity??1}" stroke="${stroke}" stroke-width="${p.strokeWidth??1}"${dash?` stroke-dasharray="${dash}"`:''}/>${f.kind==='arrow'?`<path d="M ${f.width-6} ${f.height/2} l -10 -5 v 10 Z" fill="${stroke}"/>`:''}</g>`;
 const label=f.text?`<svg width="${f.width}" height="${f.height}" overflow="hidden"><text x="${x}" y="${y}" text-anchor="${anchor}" font-size="15" fill="${p.textColor||'#24364a'}">${lines.map((text,i)=>`<tspan x="${x}" dy="${i?18:0}">${escape(text)}</tspan>`).join('')}</text></svg>`:'';
 return `<g transform="translate(${f.x} ${f.y})">${outline}${label}</g>`;
}
export function exportModel(p:Project,details:boolean):Project {if(details)return {...p,history:undefined,attachments:undefined};return {...p,version:1,factSources:undefined,factSnapshots:undefined,sourceBindings:undefined,fieldRules:undefined,observations:undefined,decisions:undefined,history:undefined,attachments:undefined,evidence:undefined,questions:undefined,runbooks:undefined,diagnosticSessions:undefined,hosts:undefined,instances:undefined,objects:p.objects.map(o=>({...o,source:'',properties:undefined,dataModel:undefined,hostId:undefined})),relations:p.relations.map(r=>({...r,properties:undefined}))};}
export function diagramSvg(p:Project,v:View):string {
 if(v.notation==='idef0')return idefSvg(v);
 if(v.notation==='bpmn')throw Error('Для BPMN требуется подготовка изображения редактором.');
 const nodes=v.placements.map(n=>({...n,object:p.objects.find(o=>o.id===n.objectId)!}));
 const links=visibleConnections(p,v).map(r=>({...r,label:r.projected?'Между уровнями · '+r.originalIds.length:v.edgeStyles?.[r.id]?.labelText||r.name}));
 const routes=architectureRoutes(p,v,links);
 let minX=Math.min(0,...nodes.map(n=>n.x-40)),minY=Math.min(0,...nodes.map(n=>n.y-70)),maxX=Math.max(500,...nodes.map(n=>n.x+300)),maxY=Math.max(300,...nodes.map(n=>n.y+220));
 for(const f of v.figures||[]){
  const w=isLine(f.kind)&&f.angle?Math.hypot(f.width,f.height):f.width,h=isLine(f.kind)&&f.angle?w:f.height;
  minX=Math.min(minX,f.x+(f.width-w)/2-20);minY=Math.min(minY,f.y+(f.height-h)/2-20);
  maxX=Math.max(maxX,f.x+(f.width+w)/2+20);maxY=Math.max(maxY,f.y+(f.height+h)/2+20);
 }
 for(const route of routes.values()){
  for(const point of [...route.points,route.label]){
   minX=Math.min(minX,point.x-75);minY=Math.min(minY,point.y-20);
   maxX=Math.max(maxX,point.x+75);maxY=Math.max(maxY,point.y+20);
  }
 }
 const width=maxX-minX,height=maxY-minY,parts:string[]=[];
 const colors=[...new Set(links.map(r=>v.edgeStyles?.[r.id]?.color||'#67809e'))];
 parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minX} ${minY} ${width} ${height}" role="img" aria-label="${escape(v.name)}"><title>${escape(v.name)}</title><defs>${colors.map((color,i)=>`<marker id="arrow-${i}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="${color}"/></marker>`).join('')}</defs><rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#edf2f8"/><g font-family="Segoe UI,Arial,sans-serif">`);
 for(const g of p.groups||[]){const members=new Set(groupMembers(p,g)),inside=nodes.filter(n=>members.has(n.objectId));if(!inside.length)continue;const x=Math.min(...inside.map(n=>n.x))-22,y=Math.min(...inside.map(n=>n.y))-40,w=Math.max(...inside.map(n=>n.x+244))-x+22,h=Math.max(...inside.map(n=>n.y+170))-y+22;parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="#6a91c108" stroke="#849fbd" stroke-dasharray="7 5"/><text x="${x+15}" y="${y+24}" font-size="12" fill="#536d8b">${escape((g.kind?groupKindLabels[g.kind]+' · ':'')+g.name)}</text>`);}
 for(const f of v.figures||[])if(f.behind)parts.push(figureSvg(f));
 for(const r of links){
  const route=routes.get(r.id);if(!route)continue;
  const id=r.id,style=v.edgeStyles?.[id],label=route.label;
  const path=roundedRoutePath(route.points);
  const color=style?.color||'#67809e',dash=style?.strokeStyle?dashPattern(style.strokeStyle):r.certainty==='confirmed'?undefined:'6 4';
  const marker=`url(#arrow-${colors.indexOf(color)})`,arrows=style?.arrows||'end',opacity=style?.opacity??1;
  parts.push(`<g opacity="${opacity}"><path data-relations="${escape(JSON.stringify(r.originalIds))}" d="${path}" fill="none" stroke="${color}" stroke-width="${style?.width??1.6}" ${dash?`stroke-dasharray="${dash}"`:''} ${arrows==='end'||arrows==='both'?`marker-end="${marker}"`:''} ${arrows==='start'||arrows==='both'?`marker-start="${marker}"`:''}/>`);
  if(route.labelAnchor&&!style?.hideLabel&&!route.labelHidden){
   const {x,y}=route.labelAnchor;
   parts.push(`<line x1="${x}" y1="${y}" x2="${label.x}" y2="${label.y}" stroke="${color}"/><circle cx="${x}" cy="${y}" r="2.5" fill="${color}"/>`);
  }
  if(!style?.hideLabel&&!route.labelHidden)parts.push(`<text x="${label.x}" y="${label.y-7}" text-anchor="middle" font-size="11" fill="${style?.labelColor||'#304a68'}" stroke="#edf2f8" stroke-width="4" paint-order="stroke">${escape(r.label)}</text>`);
  parts.push('</g>');
 }
 for(const n of nodes){
  const line=(text:string,length=29)=>text.length>length?text.slice(0,length-1)+'…':text;
  const mono=['table','view','procedure','function','sequence'].includes(n.object.kind),badge=n.object.certainty==='confirmed'?'':`<circle cx="${n.x+174}" cy="${n.y+9}" r="9" fill="#fcfdff" stroke="#bdcbd7"/><text x="${n.x+174}" y="${n.y+13}" text-anchor="middle" fill="#88652d" font-size="12">${n.object.certainty==='hypothesis'?'?':'…'}</text>`;
  const nested=p.objects.filter(o=>o.parentId===n.objectId).length;
  const paint=n.paint,align=paint?.align||'center',anchor=align==='left'?'start':align==='right'?'end':'middle',textX=n.x+(align==='left'?12:align==='right'?232:122);
  if(paint)parts.push(`<rect x="${n.x}" y="${n.y}" width="244" height="162" rx="${paint.radius??16}" fill="${paint.fill||'none'}" fill-opacity="${paint.opacity??1}" stroke="${paint.stroke||'none'}" stroke-width="${paint.strokeWidth??1}"${dashPattern(paint.strokeStyle)?` stroke-dasharray="${dashPattern(paint.strokeStyle)}"`:''}/>`);
  parts.push(`<g data-object="${escape(n.objectId)}" tabindex="0" role="button" aria-label="${escape(kinds[n.object.kind]+': '+n.object.name+'. '+certaintyLabels[n.object.certainty])}"><title>${escape(n.object.name+' — '+n.object.summary)}</title><svg x="${n.x+FIGURE_X}" y="${n.y}" width="120" height="96" viewBox="0 0 120 96" fill="none" stroke-linecap="round" stroke-linejoin="round">${staticSymbolMarkup(n.object.kind,n.object.properties?.profile)}</svg>${badge}<text x="${textX}" y="${n.y+124}" text-anchor="${anchor}" font-size="15" font-weight="600" fill="${paint?.textColor||'#24364a'}" ${mono?'font-family="Consolas,monospace"':''}>${escape(line(n.object.name))}</text><text x="${textX}" y="${n.y+145}" text-anchor="${anchor}" font-size="11" fill="${paint?.textColor||'#52667b'}">${escape(objectTypeLabel(n.object))}</text>${nested?`<rect x="${n.x+157}" y="${n.y+76}" width="24" height="20" rx="6" fill="#fcfdff" stroke="#bdcbd7"/><text x="${n.x+169}" y="${n.y+90}" text-anchor="middle" font-size="10" fill="#52667b">${nested}</text>`:''}</g>`);
 }

 for(const f of v.figures||[])if(!f.behind)parts.push(figureSvg(f));
 parts.push('</g></svg>');return parts.join('');
}
export async function svgPng(svg:string):Promise<string>{const image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);await image.decode();const scale=Math.min(2,8192/Math.max(image.width,image.height)),canvas=document.createElement('canvas');canvas.width=Math.ceil(image.width*scale);canvas.height=Math.ceil(image.height*scale);const ctx=canvas.getContext('2d');if(!ctx)throw Error('Не удалось подготовить изображение.');ctx.drawImage(image,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/png');}
export function objectFacts(p:Project,o:Project['objects'][number]):string{
 const host=p.hosts?.find(h=>h.id===o.hostId),lines=['Тип: '+kinds[o.kind],'Назначение: '+objectTypeLabel(o),'Достоверность: '+certaintyLabels[o.certainty]];
 if(o.external!==undefined)lines.push('Принадлежность: '+(o.external?'Внешний':'Внутренний'));
 if(o.lifecycle)lines.push('Состояние: '+lifecycleLabels[o.lifecycle]);
 if(host)lines.push('Узел: '+host.name,...[host.address,p.environments?.find(e=>e.id===host.environmentId)?.name].filter(Boolean) as string[]);
 for(const [key,value] of Object.entries(o.properties||{}))if(key!=='profile'&&value)lines.push((fieldLabels[key]||key)+': '+value);
 if(o.dataModel)lines.push('Структура БД: '+JSON.stringify(o.dataModel,null,2));return lines.join('\n');
}
export function markdownExport(p:Project):string{return ['# '+p.name,...p.objects.map(o=>'\n## '+o.name+'\n\n'+o.summary+'\n\n'+o.description+'\n\n'+objectFacts(p,o)+'\n\n'+(o.source?'Источник: '+o.source:'')),'\n## Схемы',...p.views.map(v=>'- '+v.name+(v.purpose?' — '+viewPurposeLabels[v.purpose]:'')),'\n## Связи',...p.relations.map(r=>'- '+p.objects.find(o=>o.id===r.from)?.name+' → '+p.objects.find(o=>o.id===r.to)?.name+': '+r.name+' ('+certaintyLabels[r.certainty]+')'),'\n## Инструкции',...(p.runbooks||[]).map(b=>'\n### '+b.name+'\n'+b.steps.map((s,i)=>'\n'+(i+1)+'. '+s.title+'\n\n'+(s.command?'~~~text\n'+s.command+'\n~~~\n':'')+'\nОжидается: '+s.expected).join('\n'))].join('\n');}
export function standaloneHtml(p:Project,preparedDiagrams?:string[]):string {
 const payload=JSON.stringify({...p,views:p.views.map(v=>({...v,bpmn:undefined}))}).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
 const facts=JSON.stringify(Object.fromEntries(p.objects.map(o=>[o.id,objectFacts(p,o)]))).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
 const diagrams=JSON.stringify(preparedDiagrams||p.views.map(v=>diagramSvg(p,v))).replace(/</g,'\\u003c');
 return `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';img-src data:;base-uri 'none';form-action 'none'"><title>${escape(p.name)}</title><style>body{margin:0;font:14px 'Segoe UI',sans-serif;color:#263e59;background:#edf2f8}header{padding:14px 20px;display:flex;align-items:center;gap:12px;border-bottom:1px solid #ccd7e5;background:#fff}header b{margin-right:auto}button,select,input{font:inherit;padding:7px 10px;border:1px solid #b8c9df;border-radius:9px;background:#fff}main{display:grid;grid-template-columns:minmax(0,1fr) 300px;height:calc(100vh - 65px)}#map{overflow:auto;cursor:grab;touch-action:none}#map svg{min-width:100%;display:block;transform-origin:0 0}#map [data-object]{cursor:pointer}aside{padding:20px;background:#fff;overflow:auto;border-left:1px solid #ccd7e5;white-space:pre-wrap}h2{font-size:20px;line-height:1.4}p{line-height:1.65}small{color:#637b95}#results{display:grid;gap:5px}#results button{text-align:left} @media(max-width:700px){main{grid-template-columns:1fr}aside{max-height:35vh}header{flex-wrap:wrap}}</style><header><b>${escape(p.name)}</b><small>Только просмотр</small><select id="views" aria-label="Схема"></select><button id="minus" aria-label="Уменьшить">−</button><button id="plus" aria-label="Увеличить">+</button><button id="fit">Сбросить масштаб</button></header><main><div id="map"></div><aside><input id="search" aria-label="Поиск объектов" placeholder="Найти объект"><div id="results"></div><h2 id="name">Выберите объект</h2><p id="description"></p><p id="properties"></p><small id="source"></small></aside></main><script>
const facts=${facts},model=${payload},diagrams=${diagrams},map=document.getElementById('map'),views=document.getElementById('views');let scale=1;
model.views.forEach((v,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=v.name;views.append(option)});
function zoom(){const svg=map.querySelector('svg');if(svg){svg.style.width=Number(svg.getAttribute('width'))*scale+'px';svg.style.height=Number(svg.getAttribute('height'))*scale+'px'}}
function draw(){map.replaceChildren(new DOMParser().parseFromString(diagrams[Number(views.value)||0],'image/svg+xml').documentElement);zoom()}
function show(id){const object=model.objects.find(o=>o.id===id);if(!object)return;document.getElementById('name').textContent=object.name;document.getElementById('description').textContent=object.summary+'\\n\\n'+object.description;document.getElementById('properties').textContent=facts[object.id]||'';document.getElementById('source').textContent=object.source||'';const index=model.views.findIndex(v=>v.placements.some(n=>n.objectId===id));if(index>=0&&index!==Number(views.value)){views.value=String(index);draw()}}
function showRelations(ids){const channels=model.relations.filter(r=>ids.includes(r.id)),name=id=>model.objects.find(o=>o.id===id)?.name||id;document.getElementById('name').textContent='Исходные связи';document.getElementById('description').textContent=channels.map(r=>r.name+' · '+name(r.from)+' → '+name(r.to)+' · '+[r.properties?.protocol,r.properties?.port,r.properties?.endpoint].filter(Boolean).join(' ')).join('\\n\\n');document.getElementById('properties').textContent='';document.getElementById('source').textContent='Проекция показывает связи вложенных компонентов.';}
views.onchange=draw;map.onclick=e=>{const edge=e.target.closest('[data-relations]');if(edge){showRelations(JSON.parse(edge.getAttribute('data-relations')));return;}const node=e.target.closest('[data-object]');if(node)show(node.getAttribute('data-object'))};map.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){const node=e.target.closest('[data-object]');if(node){e.preventDefault();show(node.getAttribute('data-object'))}}};document.getElementById('plus').onclick=()=>{scale=Math.min(3,scale*1.2);zoom()};document.getElementById('minus').onclick=()=>{scale=Math.max(.2,scale/1.2);zoom()};document.getElementById('fit').onclick=()=>{scale=1;zoom()};map.onwheel=e=>{if(e.ctrlKey){e.preventDefault();scale=Math.max(.2,Math.min(3,scale*(e.deltaY<0?1.1:.9)));zoom()}};let drag=null;map.onpointerdown=e=>{if(e.target.closest('[data-object]')||e.button!==0)return;drag={x:e.clientX,y:e.clientY,left:map.scrollLeft,top:map.scrollTop};map.setPointerCapture(e.pointerId)};map.onpointermove=e=>{if(drag){map.scrollLeft=drag.left+drag.x-e.clientX;map.scrollTop=drag.top+drag.y-e.clientY}};map.onpointerup=map.onpointercancel=()=>drag=null;
document.getElementById('search').oninput=e=>{const list=document.getElementById('results');list.replaceChildren();const query=e.target.value.trim().toLocaleLowerCase();if(!query)return;for(const object of model.objects.filter(o=>(o.name+' '+o.summary).toLocaleLowerCase().includes(query)).slice(0,100)){const button=document.createElement('button');button.textContent=object.name;button.onclick=()=>show(object.id);list.append(button)}};draw();
</script></html>`;
}
