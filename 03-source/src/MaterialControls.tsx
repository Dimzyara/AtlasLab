import {useEffect,useState} from 'react';
import {HelpCaption} from './HelpTip';
import type {Appearance} from './appearance';
import {effectiveDensity,type MaterialTarget} from './Material';

export function MaterialControls({value,onChange,targets,preferredKey,revealKey,revealToken}:{value:Appearance;onChange:(value:Appearance)=>void;targets:MaterialTarget[];preferredKey?:string;revealKey?:string;revealToken?:number}){
 const [mode,setMode]=useState<'panels'|'selected'>('panels'),[selected,setSelected]=useState<string[]>([]),[query,setQuery]=useState('');
 useEffect(()=>{if(revealKey){setSelected([revealKey]);setMode('selected');}},[revealKey,revealToken]);
 const chosen=selected.filter(key=>targets.some(target=>target.key===key));
 const densities=chosen.map(key=>effectiveDensity(value,key));
 const mixed=new Set(densities).size>1,density=mode==='panels'?value.density:densities[0]??value.density;
 const selectedTargets=targets.filter(target=>chosen.includes(target.key));
 const hasOverrides=chosen.some(key=>Object.hasOwn(value.materialOverrides,key));
 function apply(next:number){
  if(mode==='panels'){onChange({...value,density:next});return;}
  const materialOverrides={...value.materialOverrides};for(const key of chosen)materialOverrides[key]=next;
  onChange({...value,materialOverrides});
 }
 function restore(){const materialOverrides={...value.materialOverrides};for(const key of chosen)delete materialOverrides[key];onChange({...value,materialOverrides});}
 return <div className="material-controls">
  <h3>Прозрачность</h3>
  <div className="material-scope" role="group" aria-label="Область настройки прозрачности">
   <button aria-pressed={mode==='panels'} onClick={()=>setMode('panels')}>Все панели</button>
   <button aria-pressed={mode==='selected'} onClick={()=>{if(!chosen.length)setSelected([preferredKey||'panel:context']);setMode('selected');}}>Выбранные</button>
  </div>
  {mode==='selected'&&<>
   <details className="material-targets"><summary>Выбрать элементы <span>{chosen.length}</span></summary>
    <input aria-label="Найти элемент для настройки прозрачности" placeholder="Найти элемент" value={query} onChange={e=>setQuery(e.target.value)}/>
    <div className="material-target-list">{(['Панели','Объекты схемы'] as const).map(group=><div key={group} role="group" aria-label={group}><p>{group}</p>{targets.filter(target=>target.group===group&&target.label.toLowerCase().includes(query.toLowerCase())).map(target=><label key={target.key}><input type="checkbox" checked={chosen.includes(target.key)} onChange={e=>setSelected(previous=>e.target.checked?[...previous.filter(key=>key!==target.key),target.key]:previous.filter(key=>key!==target.key))}/><span>{target.label}</span>{Object.hasOwn(value.materialOverrides,target.key)&&<small>своё</small>}</label>)}</div>)}</div>
   </details>
   <p className="material-selection-label" title={selectedTargets.map(target=>target.label).join(', ')}>{selectedTargets.length?selectedTargets.map(target=>target.label).join(', '):'Выберите панели или объекты схемы'}</p>
  </>}
  <div className="material-density-caption"><HelpCaption label="Плотность подложки" htmlFor="material-density-range" help={<>{value.solid&&<p>Включено «Без прозрачности». Отключите его, чтобы изменить материал.</p>}{mode==='panels'?<p>Общее значение для панелей без персональной настройки. Карточки объектов остаются плотными, пока вы не выберете их отдельно.</p>:<p>{mixed?'Переместите ползунок, чтобы задать выбранным элементам одно значение.':'Плотность меняется только у выбранных панелей и объектов.'}</p>}{chosen.includes('panel:breadcrumbs')&&<p>У навигационного пути нет подложки: меняется прозрачность текста.</p>}</>}/><output>{mixed&&mode==='selected'?'Разные значения':`${density}%`}</output></div>
   <input id="material-density-range" aria-label="Плотность выбранного материала" type="range" min={0} max={100} value={density} disabled={value.solid||mode==='selected'&&!chosen.length} onChange={e=>apply(Number(e.target.value))}/>
  <div className="range-labels"><span>Прозрачный</span><span>Непрозрачный</span></div>
  {mode==='selected'&&<>
   
   <button className="material-reset" disabled={!hasOverrides} onClick={restore}>Убрать персональную настройку</button>
   
  </>}
  
 </div>;
}
