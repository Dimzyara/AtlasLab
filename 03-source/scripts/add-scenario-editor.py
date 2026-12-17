from pathlib import Path
p=Path(__file__).resolve().parents[1]/'src/main.tsx'
s=p.read_text(encoding='utf-8-sig')
s=s.replace("import './style.css';", "import './style.css';\nimport {ScenarioEditor} from './ScenarioEditor';")
s=s.replace('removePlacement,scenarioSteps,','removePlacement,scenarioSteps,saveScenario,type Scenario,')
s=s.replace("const [playing,setPlaying]", "const [scenarioDraft,setScenarioDraft]=useState<Scenario|null>(null);const [scenarioId,setScenarioId]=useState('');const [scenarioPending,setScenarioPending]=useState(false);\n const [playing,setPlaying]")
s=s.replace('const scenario=project.scenarios.find(s=>s.viewId===view.id);', 'const viewScenarios=project.scenarios.filter(s=>s.viewId===view.id);const scenario=viewScenarios.find(s=>s.id===scenarioId)||viewScenarios[0];')
s=s.replace('window.atlas?.dirty(dirty);},[dirty]', 'window.atlas?.dirty(dirty||scenarioPending);},[dirty,scenarioPending]')
s=s.replace("<strong>{scenario?.name||'Для этой схемы сценарий не задан'}</strong>", "{viewScenarios.length>1?<select aria-label=\"Текущий сценарий\" value={scenario?.id} onChange={e=>{setScenarioId(e.target.value);setPlaying(false);setStepIndex(0);setChoices({});}}>{viewScenarios.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>:<strong>{scenario?.name||'Для этой схемы сценарий не задан'}</strong>}")
s=s.replace('</div>{scenario&&<button className={playing?', '</div><button onClick={()=>{setScenarioDraft({id:uid(),viewId:view.id,name:\'\',steps:[]});setPlaying(false);}}>＋ Сценарий</button>{scenario&&<button onClick={()=>{setScenarioDraft(structuredClone(scenario));setPlaying(false);}}>Изменить</button>}{scenario&&<button className={playing?')
s=s.replace('{dialog&&<div className="modal-backdrop"', '{scenarioDraft&&<ScenarioEditor project={project} initial={scenarioDraft} onDraftChange={setScenarioPending} onClose={()=>{setScenarioDraft(null);setScenarioPending(false);}} onApply={s=>{commit(p=>saveScenario(p,s));setScenarioId(s.id);setScenarioDraft(null);setScenarioPending(false);setStepIndex(0);setChoices({});showMessage(\'Сценарий применён к модели. Сохраните проект в файл.\');}}/>}\n {dialog&&<div className="modal-backdrop"')
s=s.replace('ПРОТОТИП 0.2','ПРОТОТИП 0.3').replace('Прототип 0.2','Прототип 0.3').replace('В этой версии сценарий задан учебным профилем. Его создание и редактирование, вложения, история версий и совместная работа ещё не реализованы.', 'Создавайте и редактируйте сценарии с альтернативными ветвями. Вложения, история версий и совместная работа ещё не реализованы.')
p.write_text(s,encoding='utf-8')
