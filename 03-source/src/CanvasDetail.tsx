import {useStore} from '@xyflow/react';
export function CanvasDetail({enabled,count}:{enabled:boolean;count:number}){const small=useStore(s=>s.transform[2]<.55);return <span hidden className={'canvas-detail '+(enabled&&count>120&&small?'coarse':'full')}/>;}
