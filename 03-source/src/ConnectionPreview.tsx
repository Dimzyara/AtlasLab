import {useCallback, useEffect, useId, useState} from 'react';
import type {LineStyle} from './appearance';
import {ConnectionSignal} from './CometFlow';

const previewPath='M26 24H254';

export function ConnectionPreview({style,speed,disabled}:{style:LineStyle;speed:number;disabled:boolean}){
 const [twoWay,setTwoWay]=useState(true);
 const [run,setRun]=useState<number|null>(null);
 const markerId=useId();
 const stop=useCallback(()=>setRun(null),[]);

 useEffect(stop,[style,speed,disabled,stop]);

 return <div className="connection-preview">
  <svg viewBox="0 0 280 48" role="img" aria-label={twoWay?'Пример двусторонней связи':'Пример односторонней связи'}>
   <defs>
    <marker id={markerId} viewBox="0 0 8 8" refX="8" refY="4" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
     <path d="M0 0L8 4L0 8Z" fill="currentColor"/>
    </marker>
   </defs>
   <path d={previewPath} fill="none" stroke="currentColor" strokeWidth="1.4"
    markerStart={twoWay?`url(#${markerId})`:undefined} markerEnd={`url(#${markerId})`}/>
   {run!==null&&!disabled&&<ConnectionSignal key={run} path={previewPath} style={style} speed={speed}
    active selected twoWay={twoWay} reverse={false} onComplete={stop}/>}
   <rect x="10" y="16" width="16" height="16" rx="5" className="connection-preview-node"/>
   <rect x="254" y="16" width="16" height="16" rx="5" className="connection-preview-node"/>
  </svg>
  <div className="connection-preview-actions">
   <select aria-label="Направление в предпросмотре" value={twoWay?'two-way':'one-way'} onChange={event=>{stop();setTwoWay(event.target.value==='two-way');}}>
    <option value="one-way">Односторонняя связь</option>
    <option value="two-way">Двусторонняя связь</option>
   </select>
   <button type="button" disabled={disabled} onClick={()=>setRun(previous=>(previous??0)+1)}>Воспроизвести</button>
  </div>
 </div>;
}
