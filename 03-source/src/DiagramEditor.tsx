import {useLayoutEffect,useRef} from 'react';
import {readDiagram,applyDiagram,ruleStatus,type Diagram} from './diagram-model';
import type {Project} from './domain';

type Props={
  project:Project;viewId:string;dirty:boolean;busy:boolean;canUndo:boolean;canRedo:boolean;
  selection:string;top:number;left:number;right:number;
  apply:(base:Project,next:Project,id:string)=>boolean;
  command:(name:string,value:string)=>void;
};
export function DiagramEditor(props:Props){
  const frame=useRef<HTMLIFrameElement>(null);
  const loaded=useRef(false);
  const current=useRef<Project|null>(null);
  const active=useRef('');
  const keys=useRef(new Map<string,number>());
  const selected=useRef('');
  const send=(type:string,data={})=>frame.current?.contentWindow?.postMessage({type,...data},'*');
  function state(){
    const r=props.selection.startsWith('r:')?props.project.relations.find(x=>x.id===props.selection.slice(2)):undefined;
    send('atlas-state',{rule:r?ruleStatus(props.project,r):'',dirty:props.dirty,busy:props.busy,undo:props.canUndo,redo:props.canRedo});
  }
  function refresh(){
    keys.current.clear();
    current.current=props.project;
    active.current=props.viewId;
    selected.current=props.selection;
    send('atlas-open',{project:readDiagram(props.project,props.viewId)});
    state();
  }
  useLayoutEffect(()=>{
    if(loaded.current){
      if(current.current!==props.project||active.current!==props.viewId)refresh();
      else if(selected.current!==props.selection){
        selected.current=props.selection;
        const id=props.selection.slice(2);
        send('atlas-select',{node:props.selection.startsWith('o:')?props.project.objects.findIndex(o=>o.id===id):-1,
          edge:props.selection.startsWith('r:')?props.project.relations.findIndex(r=>r.id===id):-1});
      }
      state();
    }
    function receive(event:MessageEvent){
      if(event.source!==frame.current?.contentWindow||!current.current)return;
      const msg=event.data,base=current.current;
      try{
        if(msg?.type==='atlas-change'){
          const end:Diagram=msg.project,start=readDiagram(base,active.current);
          // Local ids can have gaps after a deletion. Track new and reconnected
          // relations by their instance token until the next model refresh.
          for(const sheet of end.views)for(const edge of sheet.edges){
            if(edge.token&&keys.current.has(edge.token))edge.key=keys.current.get(edge.token);
          }
          const result=applyDiagram(base,start,end);
          if(!props.apply(base,result.project,result.viewId)){refresh();return}
          if(result.review.size)send('atlas-error',{message:'Связь изменилась. Проверьте основание и подтвердите зависимость заново.'});
          current.current=result.project;
          active.current=result.viewId;
          const normalized=readDiagram(result.project,result.viewId);
          for(const sheet of end.views)sheet.edges.forEach((edge,i)=>{
            if(edge.token)keys.current.set(edge.token,normalized.views[sheet.id].edges[i].key!);
          });
          if(keys.current.size)send('atlas-keys',{keys:keys.current});
        }else if(msg?.type==='atlas-command'){
          if(msg.name==='view'){
            const id=base.views.filter(v=>(!v.notation||v.notation==='architecture')&&!v.auto)[msg.value]?.id;
            if(id)props.command('view',id);
          }else if(msg.name==='select'||msg.name==='inspect'){
            const object=base.objects[msg.node],relation=base.relations[keys.current.get(msg.token)??msg.key];
            selected.current=object?'o:'+object.id:relation?'r:'+relation.id:'';
            props.command(msg.name,selected.current);
            if(relation)send('atlas-rule',{rule:ruleStatus(base,relation)});
          }else props.command(msg.name,'');
        }
      }catch(error){refresh();send('atlas-error',{message:(error as Error).message})}
    }
    window.addEventListener('message',receive);
    return ()=>window.removeEventListener('message',receive);
  });
  return <iframe ref={frame} title="Редактор схем B15" src="./diagram.html"
    style={{position:'absolute',pointerEvents:'auto',top:props.top,left:props.left,width:'calc(100% - '+(props.left+props.right)+'px)',
      height:'calc(100% - '+(props.top+42)+'px)',border:0,borderRadius:14,background:'#060f20'}}
    onLoad={()=>{loaded.current=true;refresh()}}/>;
}
