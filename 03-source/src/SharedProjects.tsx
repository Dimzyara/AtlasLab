import {useEffect, useRef, useState, type FormEvent} from 'react';
import {blankProject} from './editor-model';
import {actionLabel, api, projectLink, roleLabel, type Audit, type Member, type ProjectInfo, type Revision} from './shared-api';
import './shared-projects.css';

const date = (value: string) => new Date(value).toLocaleString('ru-RU', {dateStyle: 'medium', timeStyle: 'short'});
const errorText = (error: unknown) => error instanceof Error ? error.message : 'Не удалось выполнить запрос.';

export function SharedProjects({loadError}: {loadError?: string}) {
  const [projects, setProjects] = useState<ProjectInfo[] | null>(null);
  const [session, setSession] = useState('');
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState(false);
  const gate = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);

  async function refresh(signal?: AbortSignal) {
    setError('');
    try {
      const [account, items] = await Promise.all([api<{name: string}>('session', {signal}), api<ProjectInfo[]>('projects', {signal})]);
      setSession(account.name);
      setProjects(items);
    } catch (err) { if (!signal?.aborted) setError(errorText(err)); }
  }

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, []);

  async function create(options: RequestInit, path: string) {
    if (gate.current) return;
    gate.current = true;
    setPending(true);
    setError('');
    try { location.href = projectLink((await api<ProjectInfo>(path, options)).id); }
    catch (err) { setError(errorText(err)); gate.current = false; setPending(false); }
  }

  function importFile(file?: File) {
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    void create({method: 'POST', body: form}, 'projects/import');
  }

  const filtered = projects?.filter(project => project.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return <main className="shared-home">
    <header className="shared-heading"><span>Service Atlas</span>{session && <span className="shared-account">{session}</span>}</header>
    <section className="shared-title">
      <h1>Проекты</h1>
      <p>Карты сервисов, доступные вашей учётной записи.</p>
    </section>
    {loadError && <p className="shared-error" role="alert">{loadError}</p>}
    {error && <p className="shared-error" role="alert">{error} {!projects && <button onClick={() => void refresh()}>Повторить</button>}</p>}
    {!projects && !error && <p role="status">Загрузка проектов…</p>}
    {projects && <>
      <section className="shared-actions" aria-label="Добавление проекта">
        <form onSubmit={event => {event.preventDefault(); if (name.trim()) void create({method: 'POST', body: JSON.stringify(blankProject(name))}, 'projects');}}>
          <label>Название нового проекта<input value={name} onChange={event => setName(event.target.value)} maxLength={240} placeholder="Например, Портал заявок" required /></label>
          <button className="primary" disabled={!name.trim() || pending}>Создать проект</button>
        </form>
        <button disabled={pending} onClick={() => fileInput.current?.click()}>Импорт .satlas или JSON</button>
        <input type="file" hidden ref={fileInput} accept=".satlas,.json" onChange={event => {importFile(event.target.files?.[0]); event.target.value = '';}} />
      </section>
      {pending && <p role="status">Подготовка проекта…</p>}
      {!!projects.length && <label className="shared-filter">Поиск проектов<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>}
      {filtered?.length ? <ul className="shared-list">{filtered.map(project => <li key={project.id}>
        <a href={projectLink(project.id)}><strong>{project.name}</strong><span>{roleLabel[project.role]} · Версия {project.revision} · {date(project.updatedAt)}</span></a>
      </li>)}</ul> : <p className="shared-empty">{projects.length ? 'Проекты с таким названием не найдены.' : 'У вас пока нет проектов. Создайте новый или импортируйте готовую карту.'}</p>}
    </>}
  </main>;
}

type Panel = 'history' | 'access' | 'audit';
export function ProjectSharing({info, account, viewedVersion, dirty, onRestore}: {
  info: ProjectInfo; account: string; viewedVersion?: number; dirty: boolean; onRestore: (info: ProjectInfo) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [panel, setPanel] = useState<Panel>('history');
  const [versions, setVersions] = useState<Revision[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [audit, setAudit] = useState<Audit[]>([]);
  const [more, setMore] = useState(false);
  const [target, setTarget] = useState('');
  const [role, setRole] = useState('reader');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const gate = useRef(false);
  const path = `projects/${info.id}`;

  async function operate(action: () => Promise<void>) {
    if (gate.current) return;
    gate.current = true;
    setPending(true);
    setError('');
    setNotice('');
    try { await action(); }
    catch (err) { setError(errorText(err)); }
    finally { gate.current = false; setPending(false); }
  }

  async function load(tab: Panel, before?: number) {
    if (tab === 'history') {
      const next = await api<Revision[]>(`${path}/versions${before ? `?before=${before}` : ''}`);
      setVersions(old => before ? [...old, ...next] : next);
      setMore(next.length === 50);
    } else if (tab === 'access') setMembers(await api<Member[]>(`${path}/members`));
    else setAudit(await api<Audit[]>(`${path}/audit`));
  }

  function show(tab: Panel) {
    if (gate.current) return;
    setPanel(tab);
    if (!dialog.current?.open) dialog.current?.showModal();
    void operate(() => load(tab));
  }

  function grant(event: FormEvent) {
    event.preventDefault();
    if (!target.trim()) return;
    void operate(async () => {
      await api(`${path}/members`, {method: 'PUT', body: JSON.stringify({account: target.trim(), role})});
      setTarget('');
      await load('access');
      setNotice('Права обновлены.');
    });
  }

  return <>
    <div className="shared-toolbar" role="group" aria-label="Общий проект">
      <a href="./">Все проекты</a>
      <button onClick={() => show('history')}>Версии</button>
      {info.role === 'owner' && <button onClick={() => show('access')}>Доступ</button>}
      {viewedVersion && <a href={projectLink(info.id)}>К текущей версии</a>}
      <span title={account}>{roleLabel[info.role]} · {viewedVersion ? `Просмотр версии ${viewedVersion}` : `Версия ${info.revision}`}</span>
    </div>
    <dialog className="shared-dialog" ref={dialog} aria-labelledby="shared-dialog-title" onCancel={event => {if (pending) event.preventDefault();}}>
      <div className="shared-dialog-heading"><h2 id="shared-dialog-title">{panel === 'history' ? 'Версии проекта' : panel === 'access' ? 'Доступ к проекту' : 'Журнал изменений'}</h2><button disabled={pending} onClick={() => dialog.current?.close()}>Закрыть</button></div>
      {info.role === 'owner' && <nav className="shared-tabs" aria-label="Управление проектом">
        <button aria-pressed={panel === 'history'} disabled={pending} onClick={() => show('history')}>Версии</button>
        <button aria-pressed={panel === 'access'} disabled={pending} onClick={() => show('access')}>Доступ</button>
        <button aria-pressed={panel === 'audit'} disabled={pending} onClick={() => show('audit')}>Журнал</button>
      </nav>}
      {error && <p className="shared-error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}{pending && <p role="status">Выполняется запрос…</p>}
      {panel === 'history' && <>
        <ul className="shared-records">{versions.map(item => <li key={item.number}><div><b>Версия {item.number}</b><small>{item.author} · {date(item.createdAt)} · {actionLabel[item.operation] ?? item.operation}{item.restoredFrom ? ` из версии ${item.restoredFrom}` : ''}</small></div>
          <a href={projectLink(info.id, item.number)}>Открыть</a>
          {info.role === 'owner' && item.number < info.revision && <button disabled={pending || dirty || !!viewedVersion} onClick={() => {
            if (window.confirm(`Восстановить версию ${item.number} как новую текущую?`)) void operate(async () => {
              const next = await api<ProjectInfo>(`${path}/versions/${item.number}/restore`, {method: 'POST', headers: {'If-Match': `"${info.revision}"`}});
              onRestore(next);
            });
          }}>Восстановить</button>}
        </li>)}</ul>
        {(dirty || viewedVersion) && info.role === 'owner' && <p>Для восстановления откройте текущую версию и завершите редактирование.</p>}
        {more && <button disabled={pending} onClick={() => void operate(() => load('history', versions.at(-1)?.number))}>Более ранние версии</button>}
      </>}
      {panel === 'access' && <>
        <form className="shared-grant" onSubmit={grant}>
          <label>Учётная запись Windows<input placeholder="ДОМЕН\пользователь" value={target} maxLength={256} onChange={event => setTarget(event.target.value)} required /></label>
          <label>Роль<select value={role} onChange={event => setRole(event.target.value)}><option value="reader">Читатель</option><option value="editor">Редактор</option></select></label>
          <button className="primary" disabled={pending || !target.trim()}>Сохранить права</button>
        </form>
        <ul className="shared-records">{members.map(member => <li key={member.sid}><div><b>{member.name}</b><small>{roleLabel[member.role]}</small></div>{member.role !== 'owner' && <button disabled={pending} onClick={() => {
          if (window.confirm(`Отозвать доступ у ${member.name}?`)) void operate(async () => {
            await api(`${path}/members/${encodeURIComponent(member.sid)}`, {method: 'DELETE'});
            await load('access');
            setNotice('Доступ отозван.');
          });
        }}>Отозвать</button>}</li>)}</ul>
      </>}
      {panel === 'audit' && <ul className="shared-records">{audit.map((item, index) => <li key={index}><div><b>{actionLabel[item.action] ?? item.action} · {item.target}</b><small>{item.author} · {date(item.createdAt)}</small></div></li>)}</ul>}
    </dialog>
  </>;
}
