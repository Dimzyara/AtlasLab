import type {Kind,Side,PortSlot} from './domain';
import {profileFor} from './model-catalog';
import {roleGlyphPath} from './role-glyphs';
// Approved architecture-object concept; geometry is shared by the renderer, ELK and exports.
export const SYMBOL_WIDTH=244,SYMBOL_HEIGHT=162,FIGURE_X=62;
export const symbolPalette={
 actor:{name:'Пользователь',icon:'actor',light:'#9a6249',dark:'#dfad92',neon:'#ffba8d'},
 app:{name:'Приложение',icon:'app',light:'#426fa9',dark:'#a6c7ed',neon:'#78baff'},
 system:{name:'Система',icon:'layers',light:'#6b6b89',dark:'#c1bedc',neon:'#c1adff'},
 database:{name:'База данных',icon:'database',light:'#367c70',dark:'#9acdbd',neon:'#76e1c0'},
 queue:{name:'Очередь',icon:'queue',light:'#9a7439',dark:'#e0c18d',neon:'#f3cb7e'},
 table:{name:'Таблица',icon:'table',light:'#427d79',dark:'#9bcac7',neon:'#81ded7'},
 procedure:{name:'Процедура',icon:'procedure',light:'#6473a0',dark:'#bac5e6',neon:'#a9bcff'},
 component:{name:'Компонент',icon:'component',light:'#69679b',dark:'#c0b9e2',neon:'#b7a5ff'},
 interface:{name:'Интерфейс',icon:'interface',light:'#3979aa',dark:'#a3d0ed',neon:'#78cfff'},
 store:{name:'Хранилище',icon:'store',light:'#427d69',dark:'#a5d6bd',neon:'#8ce1b3'},
 infrastructure:{name:'Инфраструктура',icon:'infrastructure',light:'#56768b',dark:'#b3cbdc',neon:'#9acfff'},
 artifact:{name:'Артефакт',icon:'artifact',light:'#947846',dark:'#dfcda1',neon:'#f1d394'},
 message:{name:'Сообщение',icon:'message',light:'#387e84',dark:'#99ced6',neon:'#7fdae8'},
 view:{name:'Представление',icon:'view',light:'#4a8175',dark:'#a4d4c4',neon:'#90e0cb'},
 function:{name:'Функция',icon:'function',light:'#78719b',dark:'#c9c2e4',neon:'#c3acff'},
 sequence:{name:'Последовательность',icon:'sequence',light:'#8a774d',dark:'#dbcba6',neon:'#ecd08a'},
 activity:{name:'Действие',icon:'activity',light:'#747b43',dark:'#c6d7a1',neon:'#cce790'},
 state:{name:'Состояние',icon:'state',light:'#9a676d',dark:'#dfb9c3',neon:'#f0a8c2'}
};
const geometry:Record<Kind,Record<Side,readonly [number,number]>>={
 actor:{left:[35,60],right:[85,60],top:[60,14],bottom:[60,84]},
 app:{left:[8,50],right:[112,50],top:[60,14],bottom:[60,86]},
 system:{left:[4,48],right:[116,48],top:[60,8],bottom:[60,88]},
 database:{left:[22,48],right:[98,48],top:[60,4],bottom:[60,88]},
 queue:{left:[12,57],right:[108,57],top:[60,10],bottom:[53,88]},
 table:{left:[8,48],right:[112,48],top:[60,12],bottom:[60,84]},
 procedure:{left:[24,48],right:[100,48],top:[60,6],bottom:[60,90]},
 component:{left:[12,48],right:[108,48],top:[60,12],bottom:[60,84]},
 interface:{left:[26,48],right:[94,48],top:[60,14],bottom:[60,82]},
 store:{left:[24,48],right:[96,48],top:[60,10],bottom:[60,86]},
 infrastructure:{left:[16,48],right:[104,48],top:[60,10],bottom:[60,86]},
 artifact:{left:[28,48],right:[94,48],top:[60,8],bottom:[60,88]},
 message:{left:[8,50],right:[112,50],top:[60,18],bottom:[60,82]},
 view:{left:[10,48],right:[110,48],top:[60,12],bottom:[60,84]},
 function:{left:[10,48],right:[110,48],top:[60,8],bottom:[60,88]},
 sequence:{left:[8,50],right:[112,50],top:[60,14],bottom:[60,86]},
 activity:{left:[8,48],right:[112,48],top:[60,22],bottom:[60,74]},
 state:{left:[16,48],right:[104,48],top:[60,18],bottom:[60,78]}
};
// Reuse the category outlines so ports stay put when a role changes.
const roleFrames = {
 actor: '<rect class="solid" x="35" y="14" width="50" height="70" rx="12"/>',
 app: '<rect class="solid" x="8" y="14" width="104" height="72" rx="14"/>',
 queue: '<rect class="behind" x="26" y="10" width="82" height="62" rx="12"/><rect class="behind" x="19" y="18" width="82" height="62" rx="12"/><rect class="solid" x="12" y="26" width="82" height="62" rx="12"/>',
 component: '<rect class="solid" x="20" y="12" width="88" height="72" rx="12"/><rect class="tile" x="12" y="26" width="20" height="15" rx="4"/><rect class="tile" x="12" y="54" width="20" height="15" rx="4"/>',
 interface: '<circle class="solid" cx="60" cy="48" r="34"/>',
 store: '<path class="solid" d="M20 18H100L90 86H30Z"/><ellipse class="cap" cx="60" cy="18" rx="40" ry="8"/>',
 infrastructure: '<rect class="solid" x="16" y="10" width="88" height="76" rx="10"/>',
 artifact: '<path class="solid" d="M38 8H74L94 28V78Q94 88 84 88H38Q28 88 28 78V18Q28 8 38 8Z"/><path class="cap" d="M74 8V28H94Z"/>',
 message: '<rect class="solid" x="8" y="18" width="104" height="64" rx="10"/>',
 activity: '<rect class="solid" x="8" y="22" width="104" height="52" rx="26"/>',
};

// Each box centres the role mark within the readable part of its category frame.
const roleBoxes: Partial<Record<Kind, readonly [x:number,y:number,size:number]>> = {
 actor:[42,31,36], app:[35,23,50], queue:[33,36,40], component:[45,27,43],
 interface:[38,26,44], store:[39,37,42], infrastructure:[33,21,54],
 artifact:[40,32,42], message:[37,27,46], activity:[43,31,34],
};

const shapes:Record<Kind,string>={
 actor:'<use class="solid" href="#icon-actor" x="12" y="-12" width="96" height="120"/>',
 app:roleFrames.app+'<path class="cap" d="M22 14H98Q112 14 112 28V35H8V28Q8 14 22 14Z"/><circle class="quiet" cx="22" cy="25" r="1.8"/><circle class="quiet" cx="31" cy="25" r="1.8"/><circle class="quiet" cx="40" cy="25" r="1.8"/><path class="glyph" d="M43 49L34 58L43 67M77 49L86 58L77 67M65 45L55 71"/>',
 system:'<rect class="solid dash" x="4" y="8" width="112" height="80" rx="16"/><rect class="tile" x="18" y="24" width="31" height="24" rx="6"/><rect class="tile" x="71" y="24" width="31" height="24" rx="6"/><rect class="tile" x="45" y="59" width="31" height="17" rx="5"/><path class="rule" d="M49 36H71M60 36V59"/>',
 database:'<path class="solid" d="M22 16V76C22 92 98 92 98 76V16Z"/><ellipse class="cap" cx="60" cy="16" rx="38" ry="12"/><path class="rule" d="M22 44C22 60 98 60 98 44M22 66C22 82 98 82 98 66"/>',
 queue:roleFrames.queue+'<use class="glyph" href="#icon-queue" x="30" y="36" width="46" height="42"/>',
 table:'<rect class="solid" x="8" y="12" width="104" height="72" rx="10"/><path class="cap" d="M18 12H102Q112 12 112 22V34H8V22Q8 12 18 12Z"/><path class="rule" d="M8 59H112M42 34V84M77 34V84"/>',
 procedure:'<path class="solid" d="M34 6H80L100 26V80Q100 90 90 90H34Q24 90 24 80V16Q24 6 34 6Z"/><path class="cap" d="M80 6V26H100Z"/><use class="glyph" href="#icon-procedure" x="38" y="33" width="44" height="43"/>',
 component:roleFrames.component+'<path class="glyph" d="M50 35H84V63H50ZM59 44H75M59 53H75"/>',
 interface:roleFrames.interface+'<circle class="rule" cx="60" cy="48" r="24"/><path class="glyph" d="M41 48H79M49 40L41 48L49 56M71 40L79 48L71 56"/>',
 store:roleFrames.store+'<path class="glyph" d="M43 38H77V66H43ZM43 47H77M55 47V66"/>',
 infrastructure:roleFrames.infrastructure+'<rect class="cap" x="25" y="21" width="70" height="15" rx="4"/><rect class="cap" x="25" y="41" width="70" height="15" rx="4"/><rect class="cap" x="25" y="61" width="70" height="15" rx="4"/><path class="glyph" d="M35 28H57M35 48H57M35 68H57"/><circle class="quiet" cx="84" cy="28" r="2"/><circle class="quiet" cx="84" cy="48" r="2"/><circle class="quiet" cx="84" cy="68" r="2"/>',
 artifact:roleFrames.artifact+'<path class="glyph" d="M43 44H78M43 55H78M43 66H67"/>',
 message:roleFrames.message+'<path class="glyph" d="M10 24L60 57L110 24M10 76L41 49M110 76L79 49"/>',
 view:"<rect class=\"solid\" x=\"10\" y=\"12\" width=\"100\" height=\"72\" rx=\"10\"/><path class=\"cap\" d=\"M20 12H100Q110 12 110 22V32H10V22Q10 12 20 12Z\"/><path class=\"glyph\" d=\"M34 57Q60 28 86 57Q60 86 34 57Z\"/><circle class=\"glyph\" cx=\"60\" cy=\"57\" r=\"8\"/>",
 function:"<path class=\"solid\" d=\"M30 8H90L110 48L90 88H30L10 48Z\"/><path class=\"glyph\" d=\"M65 26C50 21 50 32 47 48L44 66Q42 75 32 70M34 43H67M76 32Q65 48 76 66M84 32Q95 48 84 66\"/>",
 sequence:"<rect class=\"solid\" x=\"8\" y=\"14\" width=\"104\" height=\"72\" rx=\"12\"/><rect class=\"tile\" x=\"18\" y=\"27\" width=\"22\" height=\"24\" rx=\"5\"/><rect class=\"tile\" x=\"49\" y=\"39\" width=\"22\" height=\"24\" rx=\"5\"/><rect class=\"tile\" x=\"80\" y=\"51\" width=\"22\" height=\"24\" rx=\"5\"/><path class=\"glyph\" d=\"M29 33V45M55 45Q66 41 65 48L55 57H66M87 57H96L90 62Q99 63 95 69H87\"/><path class=\"rule\" d=\"M40 40H45V51H49M71 52H76V63H80\"/>",
 activity:roleFrames.activity+'<path class="glyph" d="M48 34L74 48L48 62Z"/>',
 state:"<rect class=\"solid\" x=\"16\" y=\"18\" width=\"88\" height=\"60\" rx=\"18\"/><path class=\"rule\" d=\"M16 40H104\"/><circle class=\"quiet\" cx=\"31\" cy=\"29\" r=\"3\"/><path class=\"glyph\" d=\"M44 29H83M37 56H84M37 65H71\"/>"
};
const glyphs:Record<string,string>={"actor":"<circle vector-effect=\"non-scaling-stroke\" cx=\"12\" cy=\"7\" r=\"3.5\"/><path vector-effect=\"non-scaling-stroke\" d=\"M5 21v-3a7 7 0 0 1 14 0v3\"/>","queue":"<path vector-effect=\"non-scaling-stroke\" d=\"M3 6h12M3 12h12M3 18h12m2-10 4 4-4 4\"/>","procedure":"<path vector-effect=\"non-scaling-stroke\" d=\"M15 4c-3-1-4 0-5 4l-2 9c-.5 3-2 4-5 3M6 10h10M17 13l4 4-4 4\"/>"};
function iconMotion(kind:Kind):string{
 const scenes={
  actor:'<use class="motion actor-trace" href="#icon-actor" x="12" y="-12" width="96" height="120"/>',
  app:'<circle class="motion lamp" cx="22" cy="25" r="1.8"/><circle class="motion lamp lamp-two" cx="31" cy="25" r="1.8"/><circle class="motion lamp lamp-three" cx="40" cy="25" r="1.8"/><path class="motion code-trace" d="M47 77H73"/>',
  system:'<path class="motion circuit" d="M49 36H71M60 36V59"/>',
  database:'<path class="motion data-trace" d="M22 44C22 60 98 60 98 44"/><path class="motion data-trace data-second" d="M22 66C22 82 98 82 98 66"/>',
  queue:'<path class="rule" opacity=".4" d="M26 80H80"/><rect class="motion packet" x="28" y="78" width="7" height="3" rx="1.5"/><rect class="motion packet packet-two" x="28" y="78" width="7" height="3" rx="1.5"/><rect class="motion packet packet-three" x="28" y="78" width="7" height="3" rx="1.5"/>',
  table:'<rect class="motion cell" x="10" y="36" width="30" height="21" rx="3"/><rect class="motion cell cell-two" x="44" y="36" width="31" height="21" rx="3"/><rect class="motion cell cell-three" x="79" y="36" width="31" height="21" rx="3"/>',
  procedure:'<path class="motion procedure-trace" d="M37 81H86"/>',
  component:"<path class=\"motion circuit\" d=\"M59 44H75M59 53H75\"/>",
  interface:"<path class=\"motion code-trace\" d=\"M41 48H79\"/>",
  store:"<path class=\"motion data-trace\" d=\"M35 77H85\"/>",
  infrastructure:"<circle class=\"motion lamp\" cx=\"84\" cy=\"28\" r=\"2\"/><circle class=\"motion lamp lamp-two\" cx=\"84\" cy=\"48\" r=\"2\"/><circle class=\"motion lamp lamp-three\" cx=\"84\" cy=\"68\" r=\"2\"/>",
  artifact:"<path class=\"motion procedure-trace\" d=\"M43 66H67\"/>",
  message:"<path class=\"motion code-trace\" d=\"M10 24L60 57L110 24\"/>",
  view:"<circle class=\"motion actor-trace\" cx=\"60\" cy=\"57\" r=\"8\"/>",
  function:"<path class=\"motion procedure-trace\" d=\"M32 77H84\"/>",
  sequence:"<path class=\"motion circuit\" d=\"M40 40H45V51H49M71 52H76V63H80\"/>",
  activity:"<path class=\"motion code-trace\" d=\"M48 34L74 48L48 62Z\"/>",
  state:"<circle class=\"motion lamp\" cx=\"31\" cy=\"29\" r=\"3\"/>"
 };
 return '<g class="icon-effects">'+scenes[kind]+'</g>';
}
export function symbolAnchor(kind:Kind,side:Side,slot:PortSlot=1){
 const [x,y]=geometry[kind][side],shift=slot===1?4:-4;
 return {x:FIGURE_X+x+(side==='top'||side==='bottom'?shift:0),y:y+(side==='left'||side==='right'?shift:0)};
}
export function portId(side:Side,slot:PortSlot){return 'port-'+side+'-'+slot;}
export function symbolPorts(kind:Kind){
 return (['left','right','top','bottom'] as const).flatMap(side=>([0,1] as const).map(slot=>({
  id:portId(side,slot),side,...symbolAnchor(kind,side,slot),
 })));
}
function inlineGlyphs(markup:string):string{return markup.replace(/<use([^>]*?) href="#icon-(actor|queue|procedure)"([^>]*?)\/>/g,(_all,before:string,name:string,after:string)=>'<svg'+before+after+' viewBox="0 0 24 24">'+glyphs[name]+'</svg>');}
// The gateway silhouette meets the same four port positions as infrastructure.
const gatewayShape = '<path class="solid" d="M32 10H88L104 26V70L88 86H32L16 70V26Z"/>' +
  '<rect class="tile" x="47" y="33" width="26" height="30" rx="6"/>' +
  '<path class="glyph" d="M24 48H47M40 41L47 48 40 55M55 44H65M55 52H65M73 48H82M82 48V32H95M82 48V64H95M90 27L95 32 90 37M90 59L95 64 90 69"/>';
const gatewayMotion = '<g class="icon-effects"><path class="motion code-trace" d="M24 48H47M73 48H82V32H95M82 48V64H95"/></g>';

export function symbolMarkup(kind:Kind,motion=true,profile?:string):string{
 const role = profileFor(kind,profile);
 if (role.id==='api-gateway') return gatewayShape+(motion?gatewayMotion:'');
 const glyph = roleGlyphPath(role.icon);
 const box = roleBoxes[kind];
 if (glyph && box) {
  const [x,y,size] = box;
  const path = `vector-effect="non-scaling-stroke" transform="translate(${x} ${y}) scale(${size/24})" d="${glyph}"`;
  const trace = motion ? `<g class="icon-effects"><path class="motion actor-trace" ${path}/></g>` : '';
  return roleFrames[kind as keyof typeof roleFrames]+`<path class="glyph" ${path}/>`+trace;
 }
 return inlineGlyphs(shapes[kind]+(motion?iconMotion(kind):''));
}
function mix(a:string,b:string,weight:number){const rgb=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));const first=rgb(a),second=rgb(b);return '#'+first.map((n,i)=>Math.round(n*weight+second[i]*(1-weight)).toString(16).padStart(2,'0')).join('');}
export function staticSymbolMarkup(kind:Kind,profile?:string):string{
 const color=symbolPalette[kind].light,paper='#fcfdff',edge=mix(color,'#bdcbd7',.6),ink=mix(color,'#24364a',.85);
 const paints:Record<string,string>={solid:'fill:'+mix(color,paper,.1)+';stroke:'+edge+';stroke-width:1.5',cap:'fill:'+mix(color,paper,.2)+';stroke:'+edge+';stroke-width:1.5',behind:'fill:'+mix(color,paper,.14)+';stroke:'+edge+';stroke-width:1.25',rule:'fill:none;stroke:'+edge+';stroke-width:1.4',glyph:'fill:none;stroke:'+ink+';stroke-width:1.7',tile:'fill:'+paper+';stroke:'+edge+';stroke-width:1.3',quiet:'fill:'+ink+';stroke:none;opacity:.5',dash:'stroke-dasharray:4 4'};
 return symbolMarkup(kind,false,profile).replace(/class="([^"]+)"/g,(_all,classes:string)=>'style="'+classes.split(' ').map(name=>paints[name]||'').filter(Boolean).join(';')+'"');
}
