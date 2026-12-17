import './start.css';

type Props={
  ready:boolean;busy:boolean;message:string;readOnly:boolean;
  create:()=>void;open:()=>void;load:()=>void;example:()=>void;edit:()=>void;
};
const paths={
  upload:'M4 16v4h16v-4M12 16V4m-6 6 6-6 6 6',
  folder:'M3 19V5h7l2 3h8v3M3 19h16l3-8H6z',
  new:'M12 5v14M5 12h14',
  next:'M4 12h16m-6-6 6 6-6 6'
};
function Mark({kind}:{kind:keyof typeof paths}){
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[kind]}/></svg>;
}
export function StartScreen({ready,busy,message,readOnly,create,open,load,example,edit}:Props){
  return <main className="atlas-start" aria-labelledby="start-title">
    <div className="start-content">
      <header><svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 5 5 25h22ZM5 25l11-7 11 7M16 18V5"/>{[[16,5],[5,25],[27,25],[16,18]].map(([x,y])=><circle key={x+'-'+y} cx={x} cy={y} r="3" fill="currentColor"/>)}</svg>Service Atlas</header>
      <h1 id="start-title">С чего начнём?</h1>
      <p>Соберите карту инфраструктуры и проверьте, от каких ресурсов зависят ваши сервисы.</p>
      {!ready?<p role="status">Проверяем файлы проекта…</p>:<>
        {readOnly&&<p>Включён режим просмотра. <button onClick={edit}>Разрешить редактирование</button></p>}
        <div className="start-grid">
          <div className="start-actions">
            <button disabled={busy||readOnly} onClick={load} className="start-upload"><Mark kind="upload"/><span>Загрузить выгрузку<small>Zabbix Studio, VMware или Excel · XLSX<br/>Проверить строки в новом проекте до записи</small></span><Mark kind="next"/></button>
            <button disabled={busy} onClick={open}><Mark kind="folder"/><span>Открыть проект<small>Продолжить работу с файлом .satlas</small></span><kbd>Ctrl O</kbd></button>
            <button disabled={busy||readOnly} onClick={create}><Mark kind="new"/><span>Новый проект<small>Начать с пустой схемы и добавить объекты вручную</small></span><kbd>Ctrl N</kbd></button>
          </div>
          <button className="start-example" onClick={example} disabled={busy}>
            <svg viewBox="0 0 300 125" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
              <g strokeDasharray="4 4"><path d="M69 62h50m62 0h50"/></g>
              <path d="m109 56 7 6-7 6m110-12 7 6-7 6"/>
              <g strokeLinecap="round"><rect x="17" y="40" width="52" height="44" rx="8"/><path d="M17 51h52M36 60l-6 7 6 7m14-14 6 7-6 7m-5-15-4 16"/>
              <rect x="124" y="40" width="52" height="44" rx="8"/><path d="M136 52h28m-28 10h28m-28 10h18"/>
              <ellipse cx="257" cy="45" rx="22" ry="8"/><path d="M235 45v35a22 8 0 0 0 44 0V45m-44 17a22 8 0 0 0 44 0"/></g>
            </svg>
            <span>Учебный пример<small>Проследите путь заявки от приложения до базы данных в Atlas Lab.</small></span>
            <strong>Посмотреть пример <Mark kind="next"/></strong>
          </button>
        </div>
        {message&&<p role="alert">{message}</p>}
      </>}
    </div>
  </main>;
}
