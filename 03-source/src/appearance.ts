export const lineStyles = {
 comet:'Комета',
 merge:'Точка слияния',
 wave:'Расходящаяся волна',
 dash:'Бегущий штрих',
} as const;
export type LineStyle = keyof typeof lineStyles;
export function normalizeLineStyle(value:unknown):LineStyle {
 return typeof value==='string'&&Object.hasOwn(lineStyles,value) ? value as LineStyle : 'comet';
}
export type Appearance={theme:'light'|'dark'|'system';adaptiveDetail:boolean;neonIcons:boolean;showProjections:boolean;iconMotion:boolean;iconMotionOverride:boolean;objectSummaries:boolean;density:number;solid:boolean;reduceMotion:boolean;lineMotion:boolean;lineMotionOverride:boolean;lines:'all'|'scenario';lineStyle:LineStyle;lineSpeed:number;stepSeconds:number;materialOverrides:Record<string,number>};
export const defaultAppearance:Appearance={theme:'dark',adaptiveDetail:true,neonIcons:true,showProjections:true,iconMotion:true,iconMotionOverride:false,objectSummaries:false,density:62,solid:false,reduceMotion:false,lineMotion:true,lineMotionOverride:false,lines:'all',lineStyle:'comet',lineSpeed:1,stepSeconds:4,materialOverrides:{}};
export function normalizeAppearance(value:unknown):Appearance{
 const p=value&&typeof value==='object'?value as Partial<Omit<Appearance,'lines'> & {lines:Appearance['lines']|'off'}>:{};
 const number=(n:unknown,min:number,max:number,fallback:number)=>typeof n==='number'&&Number.isFinite(n)?Math.min(max,Math.max(min,n)):fallback;
 const materialOverrides:Record<string,number>={};
 if(p.materialOverrides&&typeof p.materialOverrides==='object'&&!Array.isArray(p.materialOverrides))for(const [key,value] of Object.entries(p.materialOverrides).slice(0,5000))if(key.length<256&&(key.startsWith('panel:')||key.startsWith('object:'))&&typeof value==='number'&&Number.isFinite(value))materialOverrides[key]=number(value,0,100,62);
 return {
  theme:['light','dark','system'].includes(String(p.theme))?p.theme as Appearance['theme']:'dark',
  adaptiveDetail:p.adaptiveDetail!==false,neonIcons:p.neonIcons!==false,showProjections:p.showProjections!==false,
  iconMotion:p.iconMotion!==false,iconMotionOverride:p.iconMotionOverride===true,objectSummaries:p.objectSummaries===true,
  density:number(p.density,0,100,62),solid:p.solid===true,reduceMotion:p.reduceMotion===true,
  lineMotion:typeof p.lineMotion==='boolean'?p.lineMotion:p.lines!=='off',
  lineMotionOverride:p.lineMotionOverride===true,lines:p.lines==='scenario'?'scenario':'all',
  lineStyle:normalizeLineStyle(p.lineStyle),lineSpeed:number(p.lineSpeed,.5,2,1),
  stepSeconds:number(p.stepSeconds,2,10,4),materialOverrides,
 };
}
export function readAppearance():Appearance{try{return normalizeAppearance(JSON.parse(localStorage.getItem('service-atlas:appearance:v1')||'null'));}catch{return {...defaultAppearance};}}
export function writeAppearance(p:Appearance):boolean{try{localStorage.setItem('service-atlas:appearance:v1',JSON.stringify(normalizeAppearance(p)));return true;}catch{return false;}}
