import type {Project,Relation} from './domain';
import {certaintyLabels} from './domain';
import {EditorDialog} from './EditorFeatures';
import {relationContext,type ProjectedConnection} from './large-model';
export function RelationCaption({project,relation}:{project:Project;relation:Relation}){const context=relationContext(project,relation),duplicate=project.relations.some(r=>r.id!==relation.id&&r.name===relation.name&&r.from===relation.from&&r.to===relation.to&&r.properties?.protocol===relation.properties?.protocol&&r.properties?.endpoint===relation.properties?.endpoint&&r.properties?.port===relation.properties?.port);return <span className="relation-caption" title={context.path+' · '+relation.id}><b>{relation.name}</b><small>{context.endpoints}</small><small>{[context.channel||'Протокол не указан',context.endpoint].filter(Boolean).join(' · ')}</small><small className="relation-model-path">{context.path}</small>{duplicate&&<small>Канал {relation.id.slice(0,12)}</small>}</span>;}
export function ProjectionDialog({project,connection,onOpen,onClose}:{project:Project;connection:ProjectedConnection;onOpen:(key:string)=>void;onClose:()=>void}){
 const source=project.objects.find(o=>o.id===connection.from),target=project.objects.find(o=>o.id===connection.to);
 return <EditorDialog title="Связи между уровнями" onClose={onClose}><p>{source?.name} → {target?.name}</p><p className="help-text">Показаны исходные связи вложенных компонентов. Проекция не создаёт отдельную связь в модели.</p><div className="projection-connections">{connection.relations.map(r=><article key={r.id}><RelationCaption project={project} relation={r}/><small>{certaintyLabels[r.certainty]}</small><button onClick={()=>onOpen('r:'+r.id)}>Открыть исходную связь</button></article>)}</div></EditorDialog>;
}
