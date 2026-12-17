import {createContext,useContext,type CSSProperties,type ReactNode} from 'react';
import {defaultAppearance,type Appearance} from './appearance';
const Context=createContext<Appearance>(defaultAppearance);
export function MaterialProvider({value,children}:{value:Appearance;children:ReactNode}){return <Context.Provider value={value}>{children}</Context.Provider>;}
export const useMaterial=()=>useContext(Context);
export type MaterialTarget={key:string;label:string;group:'Панели'|'Объекты схемы'};
export const objectMaterialKey=(scope:string,id:string)=>`object:${scope}:${id}`;
export function materialScope(file:string){let hash=2166136261;for(const character of file.toLowerCase()){hash^=character.charCodeAt(0);hash=Math.imul(hash,16777619);}return 'file-'+(hash>>>0).toString(36);}
export function effectiveDensity(value:Appearance,key:string){return value.materialOverrides[key]??(key.startsWith('object:')||key==='panel:breadcrumbs'?100:value.density);}
export function materialStyle(value:Appearance,key:string):CSSProperties{
 const density=value.solid?100:effectiveDensity(value,key),alpha=density/100;
 return {'--material-alpha':alpha,'--glass-alpha':alpha,'--glass-blur':`${density===100?0:Math.min(30,density*.42)}px`,'--material-ink-alpha':alpha} as CSSProperties;
}
export function remapObjectMaterials(value:Appearance,from:string,to:string):Appearance{
 if(from===to)return value;
 const prefix=`object:${from}:`,overrides={...value.materialOverrides};
 for(const [key,density] of Object.entries(value.materialOverrides))if(key.startsWith(prefix))overrides[`object:${to}:${key.slice(prefix.length)}`]=density;
 return {...value,materialOverrides:overrides};
}
